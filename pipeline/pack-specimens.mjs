// Convert indexed arrays written by build-specimens.py. Decode each output before accepting it.
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression as Draco } from '@gltf-transform/extensions';
import draco from 'draco3dgltf';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)),
  cache = root + 'pipeline/.cache/sio/';
const catalog = JSON.parse(fs.readFileSync(cache + 'models.json'));
const io = new NodeIO().registerExtensions([Draco]).registerDependencies({
  'draco3d.decoder': await draco.createDecoderModule(),
  'draco3d.encoder': await draco.createEncoderModule(),
});
catalog.compression =
  'Indexed boundary triangles, Draco 18-bit positions per mesh. Positions divided by 1000 (metres for calibrated inputs, display units for STL). Normals derived on display.';
const array = (name, Type) => new Type(Uint8Array.from(fs.readFileSync(cache + name)).buffer);
async function pack(model, frame, suffix = '') {
  const doc = new Document(),
    buffer = doc.createBuffer(),
    scene = doc.createScene();
  for (const part of frame.parts) {
    const pos = array(part.key + '.xyz', Float32Array),
      tri = array(part.key + '.tri', Uint32Array);
    if (pos.length % 3 || tri.length !== part.triangles * 3) throw Error(part.key);
    const xyz = doc.createAccessor().setBuffer(buffer).setType('VEC3').setArray(pos);
    const index = doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(tri);
    const mesh = doc
      .createMesh()
      .addPrimitive(doc.createPrimitive().setAttribute('POSITION', xyz).setIndices(index));
    if (model.frames) part.key = 'beat-' + part.labels[0];
    scene.addChild(doc.createNode(part.key).setMesh(mesh).setExtras({ name: part.key }));
  }
  doc
    .createExtension(Draco)
    .setRequired(true)
    .setEncoderOptions({
      method: Draco.EncoderMethod.EDGEBREAKER,
      encodeSpeed: 3,
      decodeSpeed: 5,
      quantizationBits: { POSITION: 18 },
      quantizationVolume: 'mesh',
    });
  const b = await io.writeBinary(doc);
  const decoded = await io.readBinary(b);
  const nodes = decoded.getRoot().listNodes();
  if (nodes.length !== frame.parts.length) throw Error('Lost nodes');
  for (const [i, node] of nodes.entries()) {
    const p = node.getMesh().listPrimitives()[0],
      part = frame.parts[i];
    if (node.getName() !== part.key || p.getIndices().getCount() !== part.triangles * 3)
      throw Error('Lost triangles ' + part.key);
  }
  frame.asset = 'specimens/' + model.id + suffix + (model.frames ? '-' + frame.phase : '') + '.glb';
  fs.writeFileSync(root + 'data/' + frame.asset, b);
  frame.bytes = b.length;
  frame.sha256 = createHash('sha256').update(b).digest('hex');
}
for (const model of catalog.models)
  for (const frame of model.frames || [model]) {
    await pack(model, frame);
    if (frame.native) await pack(model, frame.native, '-native');
  }
fs.writeFileSync(root + 'data/catalog/specimens.json', JSON.stringify(catalog, null, 1) + '\n');
console.log('Verified', catalog.models.length, 'independent model views.');
