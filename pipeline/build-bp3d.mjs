// Builds the BodyParts3D whole body (a third body, kept apart from the two HuBMAP donors):
// one Draco-compressed GLB per group and data/catalog/body-bp3d.json.
//
// Input: the folder assets/BodyParts3D_data of github.com/Kevin-Mattheus-Moerman/BodyParts3D,
// a copy of BodyParts3D 3.0 (the source's own "polygon reduction rate 95%" set) with the
// meshes converted from OBJ to binary STL by the owner of that repository.
//
// What this script does to the shapes, and nothing more:
//   * every triangle is kept (no simplification), except triangles that have two identical
//     corners in the source: the codec drops those, and the catalog counts them;
//   * corners with identical coordinates are merged (STL repeats every corner);
//   * coordinates are turned from the source's frame (millimetres; +x left, +y back, +z up)
//     into the atlas frame (metres; +x left, +y up, +z front): (x, y, z) -> (x, z, -y) / 1000;
//   * positions are quantised to 14 bits per part by the Draco codec.
// STL carries no colour. The colour of each group is a display choice of this project.
//
// Names and grouping come only from the source's own tables (parts_list_e.txt and
// conventional_part_of.txt). See GROUP RULE below.
//
// Usage: node build-bp3d.mjs <BodyParts3D_data dir> <outDir(data/)> [--commit <sha of the copy>]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';

const [, , srcDir, outRoot, ...rest] = process.argv;
if (!srcDir || !outRoot) {
  console.error('Usage: node build-bp3d.mjs <BodyParts3D_data dir> <outDir> [--commit <sha>]');
  process.exit(1);
}
const commit = rest[0] === '--commit' ? rest[1] : null;

const QUANT_POSITION_BITS = 14;
const ROOT_ID = 'FMA20394'; // "human body" in conventional_part_of.txt
// Two entries directly under "human body" are not organ systems: one is the tree of body
// regions, the other a set of surface regions. They are not used to pick a part's system.
const REGION_TREE = 'FMA7153'; // cardinal body part
const NOT_SYSTEMS = new Set([REGION_TREE, 'FMA71917']); // + set of immaterial anatomical entities
const MUSCULAR = 'FMA72954';
// The source lists "muscle of upper limb" and "muscle of lower limb" beside "upper limb" and
// "lower limb" in its region tree. They are counted as the limb they name.
const REGION_ALIAS = { FMA9621: 'FMA7183', FMA9622: 'FMA7184' };
// Display colours (this project's choice; the source files carry none).
const COLORS = { skeletal: '#ecf0f1', muscular: '#c0392b', nervous: '#f4d35e', integumentary: '#e8b796', cardiovascular: '#e74c3c', respiratory: '#7fb3d5', alimentary: '#c98b5e', lymphoid: '#58d68d', urinary: '#e0a030', endocrine: '#b388eb', sense: '#5dade2', genital: '#d291bc', several: '#9aa5b1' };
// Groups hidden until asked for: they cover the rest, and the muscles alone are 17.8 million triangles.
const OFF_BY_DEFAULT = (id) => id.startsWith('muscular-system') || id === 'integumentary-system';

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const table = (file) => fs.readFileSync(path.join(srcDir, file), 'utf8').split(/\r?\n/).slice(1).filter(Boolean)
  .map((l) => l.split('\t').map((s) => s.replace(/^"|"$/g, '')));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const names = new Map(table('parts_list_e.txt'));
const parents = new Map();
for (const [a, , b] of table('conventional_part_of.txt')) (parents.get(b) || parents.set(b, []).get(b)).push(a);
// Entries directly under `top` that the part lies below, following every "part of" line upward.
function under(id, top) {
  const out = new Set(); const seen = new Set();
  const walk = (x) => { if (seen.has(x)) return; seen.add(x); for (const p of parents.get(x) || []) { if (p === top) out.add(x); else walk(p); } };
  walk(id); return [...out];
}

// ---- GROUP RULE ------------------------------------------------------------------
// A part goes to the one system the source's table puts it under. A part the table puts
// under several systems goes to "several systems"; the systems are named on the part.
// The muscular system is split by the source's body regions only because it is too large
// for one file; a muscle listed under several regions goes to "several regions".
const stlDir = path.join(srcDir, 'stl');
const files = fs.readdirSync(stlDir).filter((f) => f.endsWith('.stl')).sort();
const groups = new Map(); // id -> { id, label, o, color, parts: [] }
const group = (id, label, o, color) => groups.get(id) || groups.set(id, { id, label, o, color, parts: [] }).get(id);
const fileList = [];
for (const f of files) {
  const id = f.slice(0, -4);
  if (!names.has(id)) throw new Error(`${id} is not in parts_list_e.txt`);
  const systems = under(id, ROOT_ID).filter((x) => !NOT_SYSTEMS.has(x)).sort();
  const part = { id, file: f, systems };
  if (systems.length === 1 && systems[0] === MUSCULAR) {
    const regions = [...new Set(under(id, REGION_TREE).map((r) => REGION_ALIAS[r] || r))].sort();
    part.regions = regions;
    if (regions.length === 1) group(`muscular-system-${slug(names.get(regions[0]))}`, `muscular system: ${names.get(regions[0])}`, null, COLORS.muscular).parts.push(part);
    else group('muscular-system-several-regions', regions.length ? 'muscular system: several regions' : 'muscular system: no region listed', null, COLORS.muscular).parts.push(part);
  } else if (systems.length === 1) {
    const n = names.get(systems[0]);
    group(slug(n), n, systems[0], COLORS[Object.keys(COLORS).find((k) => n.includes(k))] || COLORS.several).parts.push(part);
  } else if (systems.length > 1) group('several-systems', 'parts listed under several systems', null, COLORS.several).parts.push(part);
  else group('no-system', 'parts listed under no system', null, COLORS.several).parts.push(part);
}

// ---- STL -> merged corners, atlas frame ----------------------------------------------
const f32 = new Float32Array(3); const u32 = new Uint32Array(f32.buffer);
function readStl(file) {
  const buf = fs.readFileSync(file);
  const n = buf.readUInt32LE(80);
  if (buf.length !== 84 + n * 50) throw new Error(`${file}: not a binary STL of ${n} triangles`);
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let cap = 1; while (cap < n * 3) cap <<= 1; const mask = cap - 1;
  const slots = new Int32Array(cap).fill(-1);
  const pos = new Float32Array(n * 9); const bits = new Uint32Array(pos.buffer);
  const idx = new Uint32Array(n * 3);
  let count = 0; let flat = 0; // flat: triangles with two identical corners in the source
  const min = [Infinity, Infinity, Infinity]; const max = [-Infinity, -Infinity, -Infinity];
  for (let t = 0; t < n; t++) {
    const base = 84 + t * 50 + 12;
    for (let c = 0; c < 3; c++) {
      const o = base + c * 12;
      f32[0] = dv.getFloat32(o, true) * 0.001;
      f32[1] = dv.getFloat32(o + 8, true) * 0.001;
      f32[2] = -dv.getFloat32(o + 4, true) * 0.001;
      let h = (Math.imul(u32[0], 73856093) ^ Math.imul(u32[1], 19349663) ^ Math.imul(u32[2], 83492791)) & mask;
      let v;
      for (;;) {
        v = slots[h];
        if (v === -1) { v = count++; slots[h] = v; bits[v * 3] = u32[0]; bits[v * 3 + 1] = u32[1]; bits[v * 3 + 2] = u32[2];
          for (let k = 0; k < 3; k++) { if (f32[k] < min[k]) min[k] = f32[k]; if (f32[k] > max[k]) max[k] = f32[k]; }
          break; }
        if (bits[v * 3] === u32[0] && bits[v * 3 + 1] === u32[1] && bits[v * 3 + 2] === u32[2]) break;
        h = (h + 1) & mask;
      }
      idx[t * 3 + c] = v;
    }
    if (idx[t * 3] === idx[t * 3 + 1] || idx[t * 3] === idx[t * 3 + 2] || idx[t * 3 + 1] === idx[t * 3 + 2]) flat++;
  }
  return { triangles: n, zeroArea: flat, positions: pos.slice(0, count * 3), indices: idx, min, max, sha256: sha256(buf), bytes: buf.length };
}

const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'draco3d.encoder': await draco3d.createEncoderModule(),
});
const outDir = path.join(outRoot, 'body', 'bp3d');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const ROOT = 'BodyParts3D';
const nodes = { [ROOT]: { p: null, l: 'BodyParts3D whole body' } };
const systems = [];
let worstStep = 0;
const total = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
const grow = (b, min, max) => { for (let k = 0; k < 3; k++) { b.min[k] = Math.min(b.min[k], min[k]); b.max[k] = Math.max(b.max[k], max[k]); } };
const hex = (c) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2);
const round = (b) => ({ min: b.min.map((v) => +v.toFixed(5)), max: b.max.map((v) => +v.toFixed(5)) });

const order = [...groups.values()].sort((a, b) => a.id.localeCompare(b.id));
for (const g of order) {
  const doc = new Document();
  doc.getRoot().getAsset().generator = 'Human_Atlas pipeline/build-bp3d.mjs (gltf-transform)';
  const buffer = doc.createBuffer();
  const node = `BP3D_${g.id.replace(/-/g, '_')}`;
  const scene = doc.createScene(node);
  const top = doc.createNode(node); scene.addChild(top);
  const material = doc.createMaterial(g.id).setBaseColorFactor([...hex(g.color), 1]).setMetallicFactor(0).setRoughnessFactor(0.7).setDoubleSided(true);
  nodes[node] = { p: ROOT, l: g.label };
  if (g.o) nodes[node].o = g.o.replace(/^FMA/, 'FMA:');
  const bounds = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  let tris = 0; let flat = 0;
  for (const part of g.parts) {
    const stl = readStl(path.join(stlDir, part.file));
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(stl.positions).setBuffer(buffer))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(stl.indices).setBuffer(buffer))
      .setMaterial(material);
    top.addChild(doc.createNode(part.id).setMesh(doc.createMesh(part.id).addPrimitive(prim)));
    const entry = { p: node, l: names.get(part.id), m: 1, t: stl.triangles };
    if (/^FMA\d+$/.test(part.id)) entry.o = part.id.replace(/^FMA/, 'FMA:');
    // what the source's table lists this part directly under
    entry.c = (parents.get(part.id) || []).map((p) => names.get(p) || p);
    if (part.systems.length > 1) entry.s = part.systems.map((s) => names.get(s));
    if (part.regions && part.regions.length !== 1) entry.r = part.regions.map((s) => names.get(s));
    if (nodes[part.id]) throw new Error(`Duplicate part ${part.id}`);
    nodes[part.id] = entry;
    tris += stl.triangles; flat += stl.zeroArea;
    if (stl.zeroArea) entry.z = stl.zeroArea;
    grow(bounds, stl.min, stl.max); grow(total, stl.min, stl.max);
    worstStep = Math.max(worstStep, Math.max(stl.max[0] - stl.min[0], stl.max[1] - stl.min[1], stl.max[2] - stl.min[2]) / (2 ** QUANT_POSITION_BITS - 1));
    fileList.push({ file: part.file, bytes: stl.bytes, sha256: stl.sha256, triangles: stl.triangles, zeroAreaTriangles: stl.zeroArea });
  }
  doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({
    method: KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER, encodeSpeed: 3, decodeSpeed: 5,
    quantizationBits: { POSITION: QUANT_POSITION_BITS }, quantizationVolume: 'mesh',
  });
  const file = `${g.id}.glb`;
  await io.write(path.join(outDir, file), doc);
  // Read the written file back. The codec drops triangles that have two identical corners
  // (zero area, nothing to draw); it must not drop any other.
  const back = await io.read(path.join(outDir, file));
  let kept = 0; for (const m of back.getRoot().listMeshes()) for (const p of m.listPrimitives()) kept += p.getIndices().getCount() / 3;
  const out = fs.readFileSync(path.join(outDir, file));
  const sys = { id: g.id, node, label: g.label, color: g.color, default: OFF_BY_DEFAULT(g.id) ? 'off' : 'on', file: `body/bp3d/${file}`, bytes: out.length, meshes: g.parts.length, triangles: tris, bounds: round(bounds), sha256: sha256(out) };
  if (kept !== tris - flat) throw new Error(`${file}: ${tris} triangles in, ${flat} of zero area, ${kept} out`);
  if (flat) sys.zeroAreaTrianglesDropped = flat;
  systems.push(sys);
  console.log(`  ${file}: ${g.parts.length} parts, ${tris} triangles${flat ? ` (${flat} of zero area dropped by the codec)` : ''}, ${(out.length / 1e6).toFixed(2)} MB`);
}

fileList.sort((a, b) => a.file.localeCompare(b.file));
const tablesUsed = ['parts_list_e.txt', 'conventional_part_of.txt'].map((f) => ({ file: f, sha256: sha256(fs.readFileSync(path.join(srcDir, f))) }));
const tree = {
  sex: 'bp3d',
  model: 'bodyparts3d',
  root: ROOT,
  units: 'metre',
  upAxis: '+Y',
  lazy: true,
  source: {
    name: 'BodyParts3D',
    version: '3.0 (2011-09-15)',
    set: 'BodyParts3D_3.0_obj_95: the set the source publishes with "polygon reduction rate 95%"',
    copy: { repository: 'https://github.com/Kevin-Mattheus-Moerman/BodyParts3D', commit, path: 'assets/BodyParts3D_data', note: 'meshes converted from OBJ to binary STL by the owner of that repository' },
    files: fileList.length,
    bytes: fileList.reduce((a, f) => a + f.bytes, 0),
    sha256OfFileList: sha256(fileList.map((f) => `${f.sha256}  ${f.file}\n`).join('')),
    tables: tablesUsed,
    license: 'CC BY-SA 2.1 Japan',
    credit: 'BodyParts3D, Copyright© The Database Center for Life Science licensed by CC Attribution-Share Alike 2.1 Japan',
  },
  frame: { from: 'millimetres; +x left, +y back, +z up', to: 'metres; +x left, +y up, +z front', rule: '(x, y, z) -> (x, z, -y) / 1000' },
  compression: { codec: 'KHR_draco_mesh_compression', simplified: false, zeroAreaTrianglesDropped: systems.reduce((a, s) => a + (s.zeroAreaTrianglesDropped || 0), 0), cornersMerged: 'identical coordinates only', positionBits: QUANT_POSITION_BITS, normals: 'none in the source files; none stored', worstPositionStepMillimetres: +(worstStep * 1000).toFixed(4) },
  grouping: {
    table: 'conventional_part_of.txt',
    rule: 'A part belongs to the one system the table puts it under. Parts under several systems form their own group. The muscular system is split by the table\'s body regions because of its size; "muscle of upper limb" and "muscle of lower limb" count as that limb.',
    notSystems: [...NOT_SYSTEMS].map((i) => names.get(i)),
  },
  bounds: round(total),
  systems,
  nodes,
};
fs.mkdirSync(path.join(outRoot, 'catalog'), { recursive: true });
fs.writeFileSync(path.join(outRoot, 'catalog', 'body-bp3d.json'), JSON.stringify(tree));
fs.writeFileSync(path.join(outRoot, 'catalog', 'bp3d-files.json'), JSON.stringify({ about: 'Every BodyParts3D source file read by pipeline/build-bp3d.mjs, with its checksum.', copy: tree.source.copy, files: fileList }));
const all = systems.reduce((a, s) => a + s.triangles, 0);
console.log(`Wrote body-bp3d.json: ${fileList.length} parts in ${systems.length} groups, ${all} triangles, ${(systems.reduce((a, s) => a + s.bytes, 0) / 1e6).toFixed(1)} MB, worst quantisation step ${(worstStep * 1000).toFixed(3)} mm`);
