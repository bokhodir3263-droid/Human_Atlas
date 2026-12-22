// Splits one HuBMAP HRA "united" whole-body GLB into one Draco-compressed GLB per
// organ system and writes the structure tree used by the app.
//
// Geometry is NOT simplified: every triangle of the source is kept. Only unused
// attributes (UV, tangents, vertex colours) are dropped and positions are quantised
// to 14 bits per mesh (see data/PROVENANCE.md for the resulting precision).
//
// Usage: node build-body.mjs <united.glb> <male|female> <crosswalk.csv> <outDir(data/)>
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import { weld, getBounds } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { parseCsv, crosswalkRows } from './lib/csv.mjs';

const [, , inFile, sex, crosswalkFile, outRoot] = process.argv;
if (!inFile || !['male', 'female'].includes(sex) || !crosswalkFile || !outRoot) {
  console.error('Usage: node build-body.mjs <united.glb> <male|female> <crosswalk.csv> <outDir>');
  process.exit(1);
}

const QUANT_POSITION_BITS = 14;
const QUANT_NORMAL_BITS = 10;

const io = new NodeIO()
  .registerExtensions([KHRDracoMeshCompression])
  .registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'draco3d.encoder': await draco3d.createEncoderModule(),
  });

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

console.log(`Reading ${inFile} ...`);
const srcDoc = await io.read(inFile);
const srcScene = srcDoc.getRoot().listScenes()[0];
const top = srcScene.listChildren()[0];

// --- crosswalk: GLB node name -> label / ontology id / single-organ file ---------
const cw = new Map();
for (const r of crosswalkRows(parseCsv(fs.readFileSync(crosswalkFile, 'utf8')))) {
  if (!cw.has(r.node_name)) cw.set(r.node_name, r);
}

const outDir = path.join(outRoot, 'body', sex);
fs.mkdirSync(outDir, { recursive: true });

const nodes = {}; // nodeName -> { p, l, o, g, m, t }
const systems = [];
let worstStep = 0;
const notInTable = []; // GLB nodes the crosswalk does not list

function copySubtree(srcNode, dstDoc, dstParent, buffer, matCache, parentName, stats) {
  const name = srcNode.getName();
  const dst = dstDoc
    .createNode(name)
    .setTranslation(srcNode.getTranslation())
    .setRotation(srcNode.getRotation())
    .setScale(srcNode.getScale());
  dstParent.addChild(dst);

  const row = cw.get(name);
  const entry = { p: parentName };
  if (row && row.label && row.label !== '-') entry.l = row.label;
  if (row && row.OntologyID && row.OntologyID !== '-') entry.o = row.OntologyID;
  if (row && row.organ_file && row.organ_file !== '-') entry.g = row.organ_file;
  if (row && row.type && row.type !== 'mesh') entry.k = row.type[0]; // 'o' organizational, 's' surface (HRA v2.6 tables)
  if (!row) notInTable.push(name);
  if (nodes[name]) throw new Error(`Duplicate node name: ${name}`);
  nodes[name] = entry;

  const srcMesh = srcNode.getMesh();
  if (srcMesh) {
    const mesh = dstDoc.createMesh(name);
    let tris = 0;
    for (const sp of srcMesh.listPrimitives()) {
      if (sp.getMode() !== 4) throw new Error(`Non-triangle primitive in ${name}`);
      const pos = sp.getAttribute('POSITION');
      const nor = sp.getAttribute('NORMAL');
      const idx = sp.getIndices();
      const prim = dstDoc.createPrimitive();
      prim.setAttribute(
        'POSITION',
        dstDoc.createAccessor().setType('VEC3').setArray(new Float32Array(pos.getArray())).setBuffer(buffer),
      );
      if (nor) {
        prim.setAttribute(
          'NORMAL',
          dstDoc.createAccessor().setType('VEC3').setArray(new Float32Array(nor.getArray())).setBuffer(buffer),
        );
      }
      if (idx) {
        prim.setIndices(
          dstDoc.createAccessor().setType('SCALAR').setArray(new Uint32Array(idx.getArray())).setBuffer(buffer),
        );
      }
      tris += (idx ? idx.getCount() : pos.getCount()) / 3;

      // quantisation step for this primitive (largest bbox side / 2^bits)
      const mn = pos.getMin([0, 0, 0]);
      const mx = pos.getMax([0, 0, 0]);
      const side = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
      worstStep = Math.max(worstStep, side / (2 ** QUANT_POSITION_BITS - 1));

      const sm = sp.getMaterial();
      if (sm) {
        const c = sm.getBaseColorFactor();
        const key = [...c.map((x) => x.toFixed(4)), sm.getAlphaMode(), sm.getRoughnessFactor().toFixed(3)].join('|');
        if (!matCache.has(key)) {
          matCache.set(
            key,
            dstDoc
              .createMaterial(sm.getName())
              .setBaseColorFactor(c)
              .setAlphaMode(sm.getAlphaMode())
              .setMetallicFactor(sm.getMetallicFactor())
              .setRoughnessFactor(sm.getRoughnessFactor())
              .setDoubleSided(true),
          );
        }
        prim.setMaterial(matCache.get(key));
      }
      mesh.addPrimitive(prim);
    }
    dst.setMesh(mesh);
    entry.m = 1;
    entry.t = tris;
    stats.meshes += 1;
    stats.tris += tris;
  }
  for (const child of srcNode.listChildren()) {
    copySubtree(child, dstDoc, dst, buffer, matCache, name, stats);
  }
}

nodes[top.getName()] = { p: null, l: sex === 'male' ? 'Visible Human Male' : 'Visible Human Female' };

for (const sysNode of top.listChildren()) {
  const sysName = sysNode.getName();
  const id = sysName.replace(/^VH_[MF]_/, '').replace(/_/g, '-');
  const doc = new Document();
  doc.getRoot().getAsset().generator = 'Human_Atlas pipeline/build-body.mjs (gltf-transform)';
  const buffer = doc.createBuffer();
  const scene = doc.createScene(sysName);
  const stats = { meshes: 0, tris: 0 };
  const holder = { addChild: (n) => scene.addChild(n) };
  copySubtree(sysNode, doc, holder, buffer, new Map(), top.getName(), stats);
  const bounds = getBounds(scene);

  await doc.transform(weld());
  doc
    .createExtension(KHRDracoMeshCompression)
    .setRequired(true)
    .setEncoderOptions({
      method: KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER,
      encodeSpeed: 3,
      decodeSpeed: 5,
      quantizationBits: { POSITION: QUANT_POSITION_BITS, NORMAL: QUANT_NORMAL_BITS },
      quantizationVolume: 'mesh',
    });

  const file = `${id}.glb`;
  await io.write(path.join(outDir, file), doc);
  const bytes = fs.statSync(path.join(outDir, file)).size;
  systems.push({
    id,
    node: sysName,
    file: `body/${sex}/${file}`,
    bytes,
    meshes: stats.meshes,
    triangles: stats.tris,
    bounds: { min: bounds.min.map((v) => +v.toFixed(5)), max: bounds.max.map((v) => +v.toFixed(5)) },
    sha256: sha256(path.join(outDir, file)),
  });
  console.log(`  ${file}: ${stats.meshes} meshes, ${stats.tris} triangles, ${(bytes / 1e6).toFixed(2)} MB`);
}

const total = getBounds(srcScene);
const tree = {
  sex,
  root: top.getName(),
  units: 'metre',
  upAxis: '+Y',
  source: {
    file: path.basename(inFile),
    sha256: sha256(inFile),
    bytes: fs.statSync(inFile).size,
  },
  compression: {
    codec: 'KHR_draco_mesh_compression',
    simplified: false,
    positionBits: QUANT_POSITION_BITS,
    normalBits: QUANT_NORMAL_BITS,
    worstPositionStepMillimetres: +(worstStep * 1000).toFixed(4),
  },
  bounds: { min: total.min.map((v) => +v.toFixed(5)), max: total.max.map((v) => +v.toFixed(5)) },
  systems,
  nodes,
};
const inGlb = new Set(Object.keys(nodes));
const notInGlb = [...cw.keys()].filter((n) => !inGlb.has(n));
tree.crosswalk = { file: path.basename(crosswalkFile), sha256: sha256(crosswalkFile), rows: cw.size, nodesNotInTable: notInTable, rowsNotInModel: notInGlb };
const treeFile = path.join(outRoot, 'catalog', `body-${sex}.json`);
fs.mkdirSync(path.dirname(treeFile), { recursive: true });
fs.writeFileSync(treeFile, JSON.stringify(tree));
console.log(`  model parts missing from the table: ${notInTable.length}; table rows with no part in the model: ${notInGlb.length}`);
console.log(`Wrote ${treeFile} (${Object.keys(nodes).length} nodes, worst quantisation step ${(worstStep * 1000).toFixed(3)} mm)`);
