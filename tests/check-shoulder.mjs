// Offline checks of the recorded shoulder motion. Angles and bone distances are worked out
// again here from the stored poses and surfaces, without the Python builder.
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { motionRecords, motionDataset, motionCatalog } from '../app/js/motion-records.mjs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const cat = JSON.parse(read('data/catalog/shoulder.json'));
const source = JSON.parse(read('research/sources.json')).sources.find((s) => s.id === cat.source);
assert.equal(source.url, 'https://doi.org/' + cat.input.doi);
assert.equal(source.license, 'CC BY 4.0');
assert(source.license_verified);
assert.equal(cat.input.md5, '75788589583bdbab5834faee328db247');
assert.match(cat.input.sha256, /^[0-9a-f]{64}$/);

const mesh = read('data/' + cat.geometry.asset);
const distance = read('data/' + cat.distance.asset);
assert.equal(hash(mesh), cat.geometry.sha256);
assert.equal(mesh.length, cat.geometry.bytes);
assert.equal(hash(distance), cat.distance.sha256);
assert.equal(distance.length, cat.distance.bytes);

// Bone surfaces from the GLB, in metres
assert.equal(mesh.toString('latin1', 0, 4), 'glTF');
const jsonLength = mesh.readUInt32LE(12);
const doc = JSON.parse(mesh.toString('utf8', 20, 20 + jsonLength));
const body = 28 + jsonLength;
function numbers(index) {
  const a = doc.accessors[index],
    v = doc.bufferViews[a.bufferView];
  const size = a.count * (a.type === 'VEC3' ? 3 : 1),
    at = body + v.byteOffset;
  const bytes = mesh.buffer.slice(mesh.byteOffset + at, mesh.byteOffset + at + v.byteLength);
  return a.componentType === 5126 ? new Float32Array(bytes, 0, size) : new Uint16Array(bytes, 0, size);
}
const bones = {};
for (const node of doc.nodes) {
  const { attributes, indices } = doc.meshes[node.mesh].primitives[0];
  const points = numbers(attributes.POSITION),
    faces = numbers(indices);
  const expected = cat.geometry[node.name];
  assert.equal(points.length / 3, expected.vertices);
  assert.equal(faces.length / 3, expected.triangles);
  assert(faces.every((i) => i < expected.vertices));
  bones[node.name] = { points, faces };
}
assert.deepEqual(Object.keys(bones).sort(), ['humerus', 'scapula']);

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => Math.hypot(...a);
function turn([x, y, z, w], v) {
  const t = cross([x, y, z], v).map((n) => 2 * n),
    u = cross([x, y, z], t);
  return v.map((n, k) => n + w * t[k] + u[k]);
}
const place = (p, v) => turn(p.slice(3), v).map((n, k) => n + p[k]);
const degrees = (r) => (r * 180) / Math.PI;
const between = (a, b) => degrees(Math.acos(Math.max(-1, Math.min(1, dot(a, b)))));
const inverse = ([x, y, z, w]) => [-x, -y, -z, w];
const times = ([a, b, c, d], [e, f, g, h]) => [
  d * e + a * h + b * g - c * f,
  d * f - a * g + b * h + c * e,
  d * g + a * f - b * e + c * h,
  d * h - a * e - b * f - c * g,
];
function toSegment(p, a, b) {
  const d = sub(b, a),
    t = Math.max(0, Math.min(1, dot(sub(p, a), d) / Math.max(dot(d, d), 1e-20)));
  return norm(sub(p, a.map((n, k) => n + t * d[k])));
}
function toTriangle(p, a, b, c) {
  const n = cross(sub(b, a), sub(c, a)),
    size = dot(n, n);
  if (size > 0) {
    const inside = [
      [a, b],
      [b, c],
      [c, a],
    ].every(([u, v]) => dot(cross(sub(v, u), sub(p, u)), n) >= 0);
    if (inside) return Math.abs(dot(sub(p, a), n)) / Math.sqrt(size);
  }
  return Math.min(toSegment(p, a, b), toSegment(p, b, c), toSegment(p, c, a));
}
const corner = (points, i) => [points[3 * i], points[3 * i + 1], points[3 * i + 2]];

const { vertices, stepMm } = cat.distance;
assert(vertices.every((i) => i < cat.geometry.scapula.vertices));
let offset = 0,
  checked = 0,
  worst = 0;
assert.equal(cat.models.length, 5);
for (const m of cat.models) {
  assert.equal(motionCatalog(m.id), 'shoulder');
  assert(motionRecords[m.id].recorded);
  assert.equal(motionDataset(m.id, cat).frameCount, m.frameCount);
  assert.equal(m.fps, 100);
  assert.equal(m.distanceOffset, offset);
  const values = Object.fromEntries(m.traces.map((t) => [t.id, t.values]));
  for (const t of m.traces) {
    assert.equal(t.values.length, m.frameCount);
    assert(t.values.every(Number.isFinite));
    assert.equal(Math.min(...t.values), t.min);
    assert.equal(Math.max(...t.values), t.max);
    assert.match(t.method, /^Derived/);
  }
  let axial = 0,
    before = null;
  for (let i = 0; i < m.frameCount; i++) {
    const h = m.humerus[i],
      s = m.scapula[i];
    for (const p of [h, s]) {
      assert.equal(p.length, 7);
      assert(Math.abs(norm(p.slice(3)) - 1) < 3e-6);
    }
    const shaft = turn(h.slice(3), [0, 1, 0]),
      blade = turn(s.slice(3), [0, 1, 0]);
    assert(Math.abs(between(shaft, blade) - values.glenohumeral[i]) < 0.02, m.id + ' joint angle ' + i);
    const joint = times(inverse(s.slice(3)), h.slice(3));
    if (before) {
      let q = times(joint, inverse(before));
      if (q[3] < 0) q = q.map((n) => -n);
      const size = norm(q.slice(0, 3)),
        mid = turn(joint, [0, 1, 0]).map((n, k) => n + turn(before, [0, 1, 0])[k]);
      if (size > 1e-12)
        axial -= (degrees(2 * Math.atan2(size, q[3])) * dot(q.slice(0, 3), mid)) / size / norm(mid);
    }
    before = joint;
    assert(Math.abs(axial - values.axial[i]) < 0.1, m.id + ' outward turn ' + i);
    let least = 255;
    for (let k = 0; k < vertices.length; k++) least = Math.min(least, distance[offset + i * vertices.length + k]);
    assert(Math.abs(least * stepMm - values.gap[i]) <= stepMm / 2 + 0.006, m.id + ' closest distance ' + i);
  }
  // The first torso axes are upright in the display, so sample zero can be worked out alone.
  const first = turn(m.humerus[0].slice(3), [0, 1, 0]);
  assert(Math.abs(between(first, [0, 1, 0]) - values.elevation[0]) < 0.05, m.id + ' first elevation');
  const z = turn(m.scapula[0].slice(3), [0, 0, 1]);
  assert(Math.abs(degrees(Math.asin(z[1])) - values.upward[0]) < 0.05, m.id + ' first upward rotation');

  // Closest point on every humerus triangle for a spread of socket points, one sample per movement
  const i = m.frameCount >> 1,
    { points, faces } = bones.humerus;
  const world = Array.from({ length: points.length / 3 }, (_, k) => place(m.humerus[i], corner(points, k)));
  for (let k = 0; k < vertices.length; k += 15) {
    const p = place(m.scapula[i], corner(bones.scapula.points, vertices[k]));
    let best = Infinity;
    for (let f = 0; f < faces.length; f += 3)
      best = Math.min(best, toTriangle(p, world[faces[f]], world[faces[f + 1]], world[faces[f + 2]]));
    const stored = distance[offset + i * vertices.length + k] * stepMm,
      mm = Math.min(best * 1000, 255 * stepMm);
    worst = Math.max(worst, Math.abs(stored - mm));
    checked++;
  }
  offset += m.frameCount * vertices.length;
}
assert.equal(offset, distance.length);
assert(worst < stepMm / 2 + 0.02, 'Bone distance differs by ' + worst + ' mm');

const { people } = cat;
assert.equal(people.list.length, 20);
assert.equal(new Set(people.list.map((p) => p.id)).size, 20);
for (const p of people.list) {
  assert.equal(p.elevation.length, p.upward.length);
  assert(p.elevation.length > 10);
}
const own = people.list.find((p) => p.id === cat.person.id),
  shown = Object.fromEntries(cat.models[0].traces.map((t) => [t.id, t.values]));
for (let k = 0; k < own.elevation.length - 1; k++) {
  assert(Math.abs(own.elevation[k] - shown.elevation[k * people.every]) < 0.06);
  assert(Math.abs(own.upward[k] - shown.upward[k * people.every]) < 0.06);
}
console.log(
  `shoulder: ${cat.models.length} movements, ${offset / vertices.length} samples; joint angles rebuilt; ${checked} bone distances rebuilt, largest difference ${worst.toFixed(3)} mm`,
);
