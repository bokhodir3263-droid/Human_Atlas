// Offline checks. The builder additionally decodes all 17 Draco meshes,
// validates directed boundaries and checks the intersections at each surface.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { modelTree, specimenItems } from '../app/js/organ-index.mjs';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url));
const hash = (b) => createHash('sha256').update(b).digest('hex');
const cat = JSON.parse(read('data/catalog/eye.json'));
const [eye] = cat.models;
const { optics, frames } = eye;
const reg = JSON.parse(read('research/sources.json')).sources;
const keys = ['eye-cornea', 'eye-iris', 'eye-lens', 'eye-retina'];
const items = specimenItems(cat);
assert.equal(items.length, 5);
assert.equal(items[0].route, '#/organ/eye');
assert.deepEqual([...modelTree(items, items[0]).leaves.keys()], keys);
for (const [i, key] of keys.entries()) {
  assert.equal(items[i + 1].route, '#/organ/eye/' + key);
  assert.deepEqual(
    items[i + 1].parts.map((p) => p.key),
    [key],
  );
}
for (const id of ['gka-eye', 'ylem-iris']) {
  assert.deepEqual(
    cat.sources[id],
    reg.find((s) => s.id === id),
  );
  assert(cat.sources[id].license_verified);
}
assert.equal(cat.sources[eye.source].license, 'MIT');
assert.equal(cat.sources[eye.source].version, eye.revision);
assert.equal(cat.sources[eye.photo.source].license, 'Public domain');
for (const sha of Object.values(cat.inputs)) assert.match(sha, /^[a-f0-9]{64}$/);
assert.equal(hash(read('data/eye/LICENSE.md')), cat.inputs.LICENSE);
assert.equal(hash(read('data/' + eye.photo.asset)), eye.photo.sha256);
assert.equal(read('data/' + eye.photo.asset).length, eye.photo.bytes);
assert.equal(optics.age, 18);
assert.equal(optics.wavelengthNm, 555);
assert.equal(optics.axialLengthMm, 23.58);
assert.equal(optics.irisDepthMm, 3.9);
assert.equal(optics.irisRadiusMm, 5.55);
assert.equal(frames.length, 17);
assert.equal(new Set(frames.map((f) => f.sha256)).size, 17);
const close = (a, b, tolerance = 0.00001) => assert(Math.abs(a - b) < tolerance, a + ' vs ' + b);
const { axialLengthMm: depth, retina, media } = optics;
assert(media.air < media.aqueous && media.aqueous < media.cornea && media.edge < media.core);
for (const [i, frame] of frames.entries()) {
  const bytes = read('data/' + frame.asset);
  assert.equal(bytes.length, frame.bytes);
  assert.equal(hash(bytes), frame.sha256);
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  assert.match(gltf.asset.copyright, /Geoffrey Karl Aguirre.*MIT/);
  assert.deepEqual(
    gltf.nodes.map((n) => n.name),
    keys,
  );
  assert.deepEqual(
    frame.parts.map((p) => p.key),
    keys,
  );
  assert.equal(frame.phase, i * 6.25);
  assert.equal(frame.accommodationD, i / 4);
  if (i) close(frame.targetMm * frame.accommodationD, 1000);
  else assert.equal(frame.targetMm, null);
  close(frame.pupilDiameterMm, 6 - 0.25 * frame.accommodationD);
  close(frame.lensThicknessMm, 2.93 + 0.0236 * 18 + (0.058 - 0.0005 * 18) * frame.navarroD);
  assert(frame.lensMm[0][1] > optics.irisDepthMm);
  assert.equal(frame.lensMm.at(-1)[0], 5);
  for (const [j, node] of gltf.nodes.entries()) {
    assert.equal(node.extras.name, keys[j]);
    const primitive = gltf.meshes[node.mesh].primitives[0];
    const position = gltf.accessors[primitive.attributes.POSITION];
    assert.equal(gltf.accessors[primitive.indices].count, frame.parts[j].triangles * 3);
    assert.equal(position.type, 'VEC3');
    assert(position.count > 1000);
    const front = depth / 2 - position.max[2] * 1000;
    const back = depth / 2 - position.min[2] * 1000;
    if (j === 0) close(front, 0);
    if (j === 1) {
      close(front, optics.irisDepthMm);
      close(back, front);
      assert.equal(gltf.accessors[primitive.attributes.TEXCOORD_0].count, position.count);
    }
    if (j === 2) {
      close(front, frame.lensMm[0][1]);
      close(back, frame.lensMm[0][2]);
      close(back - front, frame.lensThicknessMm);
    }
    if (j === 3) {
      close(front, retina.start);
      close(back, depth);
    }
  }
  const { far, near, track } = frame.rays;
  close(track.focusMm, depth);
  assert.equal(track.demandD, frame.accommodationD);
  assert.equal(far.demandD, 0);
  assert.equal(near.demandD, 4);
  if (i) {
    const previous = frames[i - 1];
    assert(previous.lensThicknessMm < frame.lensThicknessMm);
    assert(previous.pupilRadiusHorizontalMm > frame.pupilRadiusHorizontalMm);
    assert(previous.rays.far.focusMm > far.focusMm);
    assert(previous.rays.near.focusMm > near.focusMm);
  }
  for (const { focusMm, demandD, paths } of Object.values(frame.rays)) {
    assert.equal(paths.length, 3);
    for (const [k, points] of paths.entries()) {
      let last = -Infinity;
      for (const [x, y] of points) {
        assert(Number.isFinite(x) && Number.isFinite(y) && x >= last);
        last = x;
      }
      const [[x0, y0], [x1, y1], , [xa, ya], [xb, yb]] = points;
      close((y1 - y0) / (x1 - x0), ([0.25, 0.95, 1.75][k] * demandD) / 1000);
      const apertureHeight = ya + ((yb - ya) * (optics.irisDepthMm - xa)) / (xb - xa);
      assert(Math.abs(apertureHeight) < frame.pupilRadiusHorizontalMm);
      const [[x2, y2], [x3, y3]] = points.slice(-2);
      close(((x3 - depth + retina.axial) / retina.axial) ** 2 + (y3 / retina.horizontal) ** 2, 1);
      if (k === 0) close(x2 - (y2 * (x3 - x2)) / (y3 - y2), focusMm, 0.0001);
    }
  }
}
assert.deepEqual(frames[0].rays.far, frames[0].rays.track);
assert.deepEqual(frames.at(-1).rays.near, frames.at(-1).rays.track);
assert(frames[0].rays.near.focusMm > depth + 1);
assert(frames.at(-1).rays.far.focusMm < depth - 1);
console.log('Eye verified · 17 model states, 4 parts, 51 optical bundles, registered sources and iris photo');
