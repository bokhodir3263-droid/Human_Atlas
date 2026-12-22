// Final packing stage of build-breath-images.py. Preserve every input triangle
// and the pairing between each sampled CT value and its geometric position.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression as Draco } from '@gltf-transform/extensions';
import draco from 'draco3dgltf';

const root = new URL('../', import.meta.url);
const cache = new URL('pipeline/.cache/breath-images/', root);
const read = (name) => fs.readFileSync(new URL(name, cache));
const sha = (b) => createHash('sha256').update(b).digest('hex');
const catalog = JSON.parse(read('models.json'));
const [model] = catalog.models;
assert.deepEqual(
  catalog.sources[model.source],
  JSON.parse(fs.readFileSync(new URL('research/sources.json', root))).sources.find(
    (s) => s.id === model.source,
  ),
);
assert.equal(sha(fs.readFileSync(new URL(catalog.upstream.files, root))), catalog.upstream.inputSha256);
const io = new NodeIO().registerExtensions([Draco]).registerDependencies({
  'draco3d.encoder': await draco.createEncoderModule(),
  'draco3d.decoder': await draco.createDecoderModule(),
});
const toLinear = Uint16Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return Math.round(65535 * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
});

function typed(stem, Type) {
  const b = read(stem);
  return new Type(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

function packPart(doc, scene, buffer, frame, part) {
  const stem = frame.phase + '-' + part.key;
  const pos = typed(stem + '.xyz', Float32Array);
  const tri = typed(stem + '.tri', Uint32Array);
  const samples = read(stem + '.gray');
  assert.equal(pos.length, part.vertices * 3);
  assert.equal(tri.length, part.triangles * 3);
  assert.equal(samples.length, part.vertices);
  const color = new Uint16Array(pos.length);
  for (let i = 0; i < samples.length; i++) color.fill(toLinear[samples[i]], i * 3, i * 3 + 3);
  const vec = (arr) => doc.createAccessor().setBuffer(buffer).setType('VEC3').setArray(arr);
  const indices = doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(tri);
  const primitive = doc
    .createPrimitive()
    .setIndices(indices)
    .setAttribute('POSITION', vec(pos))
    .setAttribute('COLOR_0', vec(color).setNormalized(true));
  const mesh = doc.createMesh().addPrimitive(primitive);
  scene.addChild(doc.createNode(part.key).setMesh(mesh).setExtras({ name: part.key }));
  return { pos, color };
}

// Draco can reorder vertices. Verify the decoded values on the half-voxel lattice.
function verify(node, part, source) {
  const { zero, step } = model.grid;
  function key(array, i) {
    const x = Math.round(((array[i] * 1000 - zero.x) * 2) / step.x);
    const y = Math.round(((array[i + 1] * 1000 - zero.y) * 2) / step.y);
    const z = Math.round(((array[i + 2] * 1000 - zero.z) * 2) / step.z);
    return (x * 512 + y) * 2048 + z;
  }
  assert.equal(node.getName(), part.key);
  const [p] = node.getMesh().listPrimitives();
  const xyz = p.getAttribute('POSITION').getArray();
  const rgb = p.getAttribute('COLOR_0').getArray();
  assert.equal(p.getIndices().getCount(), part.triangles * 3);
  assert.equal(rgb.length, xyz.length);
  assert.equal(xyz.length, source.pos.length);
  const original = new Map();
  for (let i = 0; i < source.pos.length; i += 3) original.set(key(source.pos, i), i);
  assert.equal(original.size, part.vertices);
  for (let i = 0; i < xyz.length; i += 3) {
    const k = key(xyz, i);
    const j = original.get(k);
    assert(original.delete(k));
    for (let d = 0; d < 3; d++) {
      assert(Math.abs(xyz[i + d] - source.pos[j + d]) < 0.000002);
      assert.equal(rgb[i + d], source.color[j + d]);
    }
  }
  assert.equal(original.size, 0);
}

const files = new Map();
for (const frame of model.frames) {
  const doc = new Document(),
    scene = doc.createScene(),
    buffer = doc.createBuffer();
  doc.getRoot().setDefaultScene(scene);
  doc.getRoot().getAsset().copyright = catalog.upstream.citation + ' CC BY 3.0. Adapted CT and contours.';
  const sources = frame.parts.map((part) => packPart(doc, scene, buffer, frame, part));
  doc
    .createExtension(Draco)
    .setRequired(true)
    .setEncoderOptions({
      method: Draco.EncoderMethod.EDGEBREAKER,
      encodeSpeed: 4,
      decodeSpeed: 5,
      quantizationBits: { POSITION: 18, COLOR: 16 },
      quantizationVolume: 'mesh',
    });
  const data = await io.writeBinary(doc);
  const nodes = (await io.readBinary(data)).getRoot().listNodes();
  assert.equal(nodes.length, frame.parts.length);
  for (const [i, node] of nodes.entries()) verify(node, frame.parts[i], sources[i]);
  for (const entry of [frame.sections, frame.image]) {
    const ct = read(entry.file.split('/').pop());
    assert.equal(sha(ct), entry.sha256);
    assert.equal(sha(gunzipSync(ct)), entry.rawSha256);
    files.set(entry.file, ct);
  }
  frame.asset = 'breath-images/ct-breath-' + frame.phase + '.glb';
  frame.bytes = data.length;
  frame.sha256 = sha(data);
  files.set(frame.asset, data);
  console.log(frame.caption, data.length, 'mesh bytes');
}

fs.mkdirSync(new URL('data/breath-images/', root), { recursive: true });
for (const [name, b] of files) fs.writeFileSync(new URL('data/' + name, root), b);
fs.writeFileSync(new URL('data/catalog/breath-images.json', root), JSON.stringify(catalog, null, 1) + '\n');
console.log(
  files.size,
  'respiratory motion assets,',
  [...files.values()].reduce((a, b) => a + b.length, 0),
  'bytes.',
);
