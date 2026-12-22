// Offline validation. No dependency on the builder, node_modules or its source cache.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { specimenItems, modelTree } from '../app/js/organ-index.mjs';

const read = (name) => fs.readFileSync(new URL('../' + name, import.meta.url));
const catalog = JSON.parse(read('data/catalog/respiration.json'));
const [model] = catalog.models;
const source = JSON.parse(read('research/sources.json')).sources.find((s) => s.id === model.source);
assert.deepEqual(catalog.sources['psi-lungs'], source);
assert(source.license_verified && source.license === 'CC BY 4.0');
assert.equal(catalog.upstream.record, 'https://doi.org/10.5281/zenodo.5016294');
assert.equal(catalog.upstream.paper, 'https://doi.org/10.1002/mp.15591');
for (const r of catalog.upstream.ranges) assert.match(r.sha256, /^[0-9a-f]{64}$/);
const items = specimenItems(catalog);
const keys = ['breath-left', 'breath-right'];
assert.equal(items[0].route, '#/organ/breath');
assert.deepEqual([...modelTree(items, items[0]).leaves.keys()], keys);
for (const [i, key] of keys.entries()) {
  assert.equal(items[1 + i].route, '#/organ/breath/' + key);
  assert.deepEqual(
    items[1 + i].parts.map((p) => p.key),
    [key],
  );
}

assert.equal(model.frames.length, 11);
assert.equal(model.fps, 2.25);
assert.equal(model.frameMs, 1000 / 2.25);
assert.deepEqual(
  model.masks.map((m) => m.state),
  [13, 18],
);
assert.deepEqual(
  model.masks.map((m) => m.parts.map((p) => p.volumeMl)),
  [
    [1291, 1446],
    [1612, 1795],
  ],
);
for (const mask of model.masks) {
  for (const p of mask.parts) {
    assert.match(p.inputSha256, /^[0-9a-f]{64}$/);
    assert.equal(Math.round((p.voxels * 3.125 ** 3) / 1000), p.volumeMl);
  }
}

// Read exactly the unsigned-short triangle lists and float32 positions that the
// app receives. The two accessors can share a buffer view at different offsets.
function inspectFrame(f) {
  const b = read('data/' + f.asset);
  assert.equal(createHash('sha256').update(b).digest('hex'), f.sha256);
  assert.equal(b.length, f.bytes);
  assert.equal(b.toString('ascii', 0, 4), 'glTF');
  assert.equal(b.readUInt32LE(4), 2);
  assert.equal(b.readUInt32LE(8), b.length);
  const end = 20 + b.readUInt32LE(12);
  const doc = JSON.parse(b.toString('utf8', 20, end));
  assert.match(doc.asset.copyright, /CC BY 4.0/);
  assert.equal(b.toString('ascii', end + 4, end + 8), 'BIN\0');
  assert.deepEqual(doc.scenes[doc.scene].nodes, [0, 1]);
  function values(id, component, type, width) {
    const a = doc.accessors[id],
      v = doc.bufferViews[a.bufferView];
    assert.equal(a.componentType, component);
    assert.equal(a.type, type);
    const step = component === 5126 ? 4 : 2;
    if (v.byteStride) assert.equal(v.byteStride, width * step);
    const start = end + 8 + (v.byteOffset || 0) + (a.byteOffset || 0);
    assert((a.byteOffset || 0) + a.count * width * step <= v.byteLength);
    return Array.from({ length: a.count * width }, (_, i) =>
      step === 4 ? b.readFloatLE(start + 4 * i) : b.readUInt16LE(start + 2 * i),
    );
  }
  return doc.nodes.map((node, i) => {
    assert.equal(node.name, keys[i]);
    assert.equal(node.extras.name, keys[i]);
    assert(!node.matrix && !node.translation && !node.rotation && !node.scale);
    const [primitive] = doc.meshes[node.mesh].primitives;
    assert.equal(primitive.mode, 4);
    return {
      xyz: values(primitive.attributes.POSITION, 5126, 'VEC3', 3),
      faces: values(primitive.indices, 5123, 'SCALAR', 1),
    };
  });
}

// Check opposite directed edges and integrate x * normal.x over the boundary.
// This is independent of the tetrahedral volume calculation in the builder.
function envelope({ xyz, faces }) {
  assert(xyz.every(Number.isFinite));
  assert(faces.every((i) => i * 3 < xyz.length));
  assert.equal(new Set(faces).size, xyz.length / 3);
  const edges = new Set();
  let flux = 0;
  for (let j = 0; j < faces.length; j += 3) {
    const a = 3 * faces[j],
      b = 3 * faces[j + 1],
      c = 3 * faces[j + 2];
    for (const [v, w] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      assert(v !== w);
      const edge = v * xyz.length + w;
      assert(!edges.has(edge));
      edges.add(edge);
    }
    const cross = (u, v) =>
      (xyz[b + u] - xyz[a + u]) * (xyz[c + v] - xyz[a + v]) -
      (xyz[b + v] - xyz[a + v]) * (xyz[c + u] - xyz[a + u]);
    assert(Math.hypot(cross(1, 2), cross(2, 0), cross(0, 1)) > 0);
    flux += ((xyz[a] + xyz[b] + xyz[c]) * cross(1, 2)) / 6;
  }
  for (const edge of edges)
    assert(edges.has((edge % xyz.length) * xyz.length + Math.floor(edge / xyz.length)), 'Open boundary');
  assert.equal(xyz.length / 3 - edges.size / 2 + faces.length / 3, 2);
  return flux * 1e6;
}

const initial = inspectFrame(model.frames[0]);
const expectedVolumes = [2691, 2730, 2853, 3076, 3240, 3281, 3151, 2996, 2868, 2781, 2745];
for (const [i, f] of model.frames.entries()) {
  assert.equal(f.phase, i);
  assert.equal(f.state, 13 + i);
  assert.equal(f.timeMs, Math.round(i * model.frameMs));
  assert.equal(
    f.caption,
    i === 0 ? 'End exhalation' : i === 5 ? 'End inhalation' : i < 5 ? 'Inhaling' : 'Exhaling',
  );
  assert.equal(f.volumeMl, expectedVolumes[i]);
  assert.deepEqual(
    f.parts.map((p) => p.key),
    keys,
  );
  let total = 0;
  for (const [s, mesh] of inspectFrame(f).entries()) {
    const p = f.parts[s],
      first = initial[s],
      { xyz, faces } = mesh;
    assert(p.file.endsWith('/' + p.labels[0] + '/state_00' + f.state + '.vtk'));
    assert.match(p.inputSha256, /^[0-9a-f]{64}$/);
    assert.deepEqual(faces, first.faces);
    assert.equal(faces.length, 3 * p.triangles);
    assert.equal(xyz.length, 3 * p.vertices);
    assert.equal(p.omittedGridPoints, s === 0 ? 369 : 408);
    const sideX = xyz.filter((_, j) => j % 3 === 0);
    assert.equal(Math.sign(sideX.reduce((a, b) => a + b)), s === 0 ? 1 : -1);
    const volume = envelope(mesh);
    assert.equal(Math.round(volume), p.volumeMl);
    total += volume;
    const offsets = xyz.map((x, j) => x - first.xyz[j]);
    let distance = 0;
    for (let j = 0; j < offsets.length; j += 3)
      distance = Math.max(distance, Math.hypot(...offsets.slice(j, j + 3)));
    assert.equal(p.maxDisplacementMm, Math.round(distance * 10000) / 10);
    if (i === 5) {
      assert.equal(p.maxDisplacementMm, s === 0 ? 25.5 : 20.7);
      assert(Math.min(...offsets.filter((_, j) => j % 3 === 1)) < -0.02);
    }
  }
  assert.equal(Math.round(total), f.volumeMl);
}
console.log('Respiration verified · 11 MRI states, 22 closed surfaces, timing, displacement and volumes');
