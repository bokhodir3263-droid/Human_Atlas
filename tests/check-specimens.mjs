import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { regionalTree, modelTree, bodyIndex, bodyModels, specimenItems } from '../app/js/organ-index.mjs';
const read = (file) => fs.readFileSync(new URL('../' + file, import.meta.url));
const json = (file) => JSON.parse(read(file));
const cat = json('data/catalog/specimens.json');
const hash = (b) => createHash('sha256').update(b).digest('hex');
const files = new Set();
function asset(file, metadata) {
  assert(!files.has(file));
  files.add(file);
  const b = read('data/' + file);
  assert.equal(hash(b), metadata.sha256);
  assert.equal(b.length, metadata.bytes);
  return b;
}
function gltf(b) {
  assert.equal(b.toString('ascii', 0, 4), 'glTF');
  assert.equal(b.readUInt32LE(8), b.length);
  return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
}
for (const s of Object.values(cat.sources)) {
  assert.deepEqual(
    s,
    json('research/sources.json').sources.find((t) => t.id === s.id),
  );
  assert(s.license_verified && ['CC BY', 'CC BY 4.0'].includes(s.license));
}
for (const input of Object.values(cat.inputs)) {
  assert.match(input.sha256, /^[0-9a-f]{64}$/);
  assert(input.bytes > 0);
  assert.match(input.url, /^https:\/\//);
}
const models = specimenItems(cat);
assert.equal(new Set(models.map((m) => m.id)).size, 260);
assert.equal(cat.models.length, 201);
for (const m of cat.models) {
  assert(cat.sources[m.source] && m.method);
  for (const f of m.frames?.flatMap((f) => [f, f.native]) || [m]) {
    const g = gltf(asset(f.asset, f));
    assert.equal(g.nodes.length, f.parts.length);
    for (const [i, p] of f.parts.entries()) {
      const node = g.nodes[i],
        mesh = g.meshes[node.mesh];
      assert(p.title && p.labels.length > 0);
      assert.equal(p.key, node.name);
      assert.equal(node.extras.name, p.key);
      assert.equal(mesh.primitives.length, 1);
      assert.equal(g.accessors[mesh.primitives[0].indices].count, p.triangles * 3);
      if (p.voxels != null) assert(p.voxels > 0);
    }
  }
}
const sio = cat.models.filter((x) => x.source === 'sio').flatMap((x) => x.parts);
assert.equal(sio.length, 191);
assert.equal(new Set(sio.flatMap((x) => x.labels)).size, 317);
const ct = cat.models.find((m) => m.id === 'ct-heart');
assert.equal(
  ct.parts.reduce((a, p) => a + p.tetrahedra, 0),
  2477866,
);
assert.equal(
  ct.parts.reduce((a, p) => a + p.triangles, 0),
  409900,
);
const beat = cat.models.find((m) => m.id === 'beat');
assert.deepEqual(
  beat.frames.map((f) => f.phase),
  [0, 10, 20, 30, 40, 50, 60, 70, 80, 90],
);
for (const f of beat.frames) {
  assert.deepEqual(
    f.parts.map((p) => p.key),
    ['beat-1', 'beat-2', 'beat-3', 'beat-4', 'beat-5'],
  );
  assert(f.voxelMm3 > 0);
  for (const [i, part] of f.native.parts.entries()) {
    assert.equal(part.key, f.parts[i].key);
    assert.equal(part.voxels, f.parts[i].voxels);
    assert(part.triangles > f.parts[i].triangles);
  }
  assert.match(f.inputSha256, /^[a-f0-9]{64}$/);
}
assert.equal(beat.frames[0].parts[0].voxels, 2373684);
assert.equal(beat.frames[4].parts[0].voxels, 944031);
for (let i = 1; i <= 10; i++)
  assert.deepEqual(
    cat.models.filter((m) => +m.case === i).map((m) => m.observer),
    ['1', '2', '3'],
  );
const flow = JSON.parse(asset(cat.flow.file, cat.flow));
for (const key of ['AV', 'MV', 'TV', 'PV', 'LV', 'RV', 'RA', 'LA']) {
  assert.equal(flow[key].length, 984);
  for (const [x, y] of flow[key]) {
    assert(Number.isFinite(x));
    if (['AV', 'MV', 'TV', 'PV'].includes(key)) assert(['open', 'closed'].includes(y));
    else assert(Number.isFinite(y));
  }
}
assert.deepEqual(flow.AV[0], [-0.005, 'closed']);
assert.equal(Math.max(...flow.AV.map((x) => x[0])), 454.263);
assert.equal(files.size, 221);
for (const sex of Object.keys(bodyModels)) {
  const body = json('data/catalog/body-' + sex + '.json'),
    index = bodyIndex(sex, body);
  const keys = new Map();
  for (const system of body.systems) {
    const g = gltf(read('data/' + system.file));
    keys.set(system.file, new Set(g.nodes.filter((n) => n.mesh != null).map((n) => n.name)));
  }
  for (const item of index.values()) {
    assert(item.parts.length);
    for (const p of item.parts) assert(keys.get(p.asset).has(p.key), p.key);
  }
}
const z = json('app/vendor/regional/source/src/data/generated/body-manifest.json');
const sets = new Map();
for (const { tier, layer, originalName } of z.structures) {
  const file = 'data/body/z-anatomy/' + tier + '/' + layer + '.glb';
  if (!sets.has(file)) sets.set(file, new Set(gltf(read(file)).nodes.map((n) => n.extras?.originalName)));
  assert(sets.get(file).has(originalName));
}
console.log(
  'All source model IDs, 220 GLBs, 10 CT phases, 30 valve reconstructions and 984 simulation samples verified.',
);

// Reconstruct every root, including nodes that own both a mesh and children.
// Traversing children must partition the parent, with no duplicated surfaces.
const universe = [...models, ...regionalTree(z, json('data/catalog/regional.json').parts)];
for (const sex of Object.keys(bodyModels))
  universe.push(...bodyIndex(sex, json('data/catalog/body-' + sex + '.json')).values());
const seenIds = new Set();
for (const root of universe.filter((m) => !m.parent)) {
  const tree = modelTree(universe, root);
  for (const node of tree.nodes.values()) {
    assert(!seenIds.has(node.id), node.id);
    seenIds.add(node.id);
    if (!node.children.length) {
      assert.equal(node.indices.length, 1);
      continue;
    }
    const actual = node.children.flatMap((child) => child.indices).sort((a, b) => a - b);
    assert.deepEqual(
      actual,
      [...node.indices].sort((a, b) => a - b),
      node.id,
    );
  }
}
for (const item of universe) assert(seenIds.has(item.id), item.id);
console.log('Every catalog tree checked, including ' + seenIds.size + ' distinct branch and mesh targets.');
