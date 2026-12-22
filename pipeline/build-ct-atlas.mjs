// Packing stage shared by build-ct-atlas.py and build-brain-mri.py. Preserve every input triangle
// and the pairing between each sampled intensity and its geometric position.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression as Draco } from '@gltf-transform/extensions';
import draco from 'draco3dgltf';

const root = new URL('../', import.meta.url);
const id = process.argv[2] || 'ct-atlas';
const study = {
  'ct-atlas': { type: 'CT', subject: 's1111', cache: 'ct-atlas' },
  'brain-mri': { type: 'MRI', subject: 'sub-01_ses-01', cache: 'brain-study' },
};
assert(Object.hasOwn(study, id));
const { type, subject, cache: directory } = study[id];
const cache = new URL('pipeline/.cache/' + directory + '/', root);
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
assert.equal(catalog.upstream.case, subject);
assert.equal(model.id, id);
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

function packPart(doc, scene, buffer, part) {
  const stem = part.key;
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
  return { pos, color, tri };
}

// Draco can reorder vertices. Verify the decoded values on the half-voxel lattice.
function verify(node, part, source) {
  const { zero, step } = model.grid;
  function key(array, i) {
    const x = Math.round(((array[i] * 1000 - zero.x) * 2) / step.x);
    const y = Math.round(((array[i + 1] * 1000 - zero.y) * 2) / step.y);
    const z = Math.round(((array[i + 2] * 1000 - zero.z) * 2) / step.z);
    return (x * 1024 + y) * 1024 + z;
  }
  assert.equal(node.getName(), part.key);
  const [p] = node.getMesh().listPrimitives();
  const xyz = p.getAttribute('POSITION').getArray();
  const rgb = p.getAttribute('COLOR_0').getArray();
  assert.equal(p.getIndices().getCount(), part.triangles * 3);
  assert.equal(rgb.length, xyz.length);
  assert.equal(xyz.length, source.pos.length);
  const original = new Map();
  const order = new Uint32Array(part.vertices);
  for (let i = 0; i < source.pos.length; i += 3) original.set(key(source.pos, i), i);
  assert.equal(original.size, part.vertices);
  for (let i = 0; i < xyz.length; i += 3) {
    const k = key(xyz, i);
    const j = original.get(k);
    assert(original.delete(k));
    order[i / 3] = j / 3;
    for (let d = 0; d < 3; d++) {
      assert(Math.abs(xyz[i + d] - source.pos[j + d]) < 0.000003);
      assert.equal(rgb[i + d], source.color[j + d]);
    }
  }
  assert.equal(original.size, 0);
  // Compare oriented triangle sets. Cyclic permutation is harmless, reversal isn't.
  const n = part.vertices;
  const numeric = Number.isSafeInteger(n ** 3);
  const index = (a, b, c) => (numeric ? (a * n + b) * n + c : a + ',' + b + ',' + c);
  function id(a, b, c) {
    if (a < b && a < c) return index(a, b, c);
    if (b < c) return index(b, c, a);
    return index(c, a, b);
  }
  const triangles = new Set();
  for (let i = 0; i < source.tri.length; i += 3) {
    triangles.add(id(source.tri[i], source.tri[i + 1], source.tri[i + 2]));
  }
  assert.equal(triangles.size, part.triangles);
  const tri = p.getIndices().getArray();
  for (let i = 0; i < tri.length; i += 3)
    assert(triangles.delete(id(order[tri[i]], order[tri[i + 1]], order[tri[i + 2]])));
  assert.equal(triangles.size, 0);
}

async function encode(part, method) {
  const doc = new Document(),
    scene = doc.createScene(),
    buffer = doc.createBuffer();
  doc.getRoot().setDefaultScene(scene);
  doc.getRoot().getAsset().copyright =
    catalog.upstream.citation + ' CC BY 4.0. Adapted ' + type + ' and segmentation.';
  const original = packPart(doc, scene, buffer, part);
  doc
    .createExtension(Draco)
    .setRequired(true)
    .setEncoderOptions({
      method: Draco.EncoderMethod[method],
      encodeSpeed: 4,
      decodeSpeed: 5,
      quantizationBits: { POSITION: 18, COLOR: 16 },
      quantizationVolume: 'mesh',
    });
  const data = await io.writeBinary(doc);
  const nodes = (await io.readBinary(data)).getRoot().listNodes();
  assert.equal(nodes.length, 1);
  // EdgeBreaker can split vertices on complex boundaries. Fall back to
  // sequential coding for those parts to preserve connectivity one for one.
  if (
    method === 'EDGEBREAKER' &&
    nodes[0].getMesh().listPrimitives()[0].getAttribute('POSITION').getCount() !== part.vertices
  ) {
    return encode(part, 'SEQUENTIAL');
  }
  verify(nodes[0], part, original);
  part.dracoMethod = method;
  return data;
}

const files = new Map();
for (const [index, part] of model.parts.entries()) {
  const data = await encode(part, 'EDGEBREAKER');
  assert(part.key.startsWith(id + '-'));
  part.asset = id + '/' + part.key.slice(id.length + 1) + '.glb';
  part.bytes = data.length;
  part.sha256 = sha(data);
  const descriptor = model.sections.parts[index];
  assert.equal(descriptor.key, part.key);
  descriptor.geometrySha256 = part.sha256;
  assert(!files.has(part.asset));
  files.set(part.asset, data);
}
for (const entry of [model.sections, model.image]) {
  const bytes = read(entry.file.split('/').pop());
  assert.equal(sha(bytes), entry.sha256);
  assert.equal(sha(gunzipSync(bytes)), entry.rawSha256);
  files.set(entry.file, bytes);
}
const bytes = [...files.values()].reduce((sum, b) => sum + b.length, 0);
assert(bytes < 45_000_000);
fs.mkdirSync(new URL('data/' + id + '/', root), { recursive: true });
for (const [name, data] of files) fs.writeFileSync(new URL('data/' + name, root), data);
fs.writeFileSync(new URL('data/catalog/' + id + '.json', root), JSON.stringify(catalog, null, 1) + '\n');
console.log(
  model.parts.length,
  'separate ' + type + ' meshes,',
  bytes,
  'bytes including both grayscale volumes.',
);
