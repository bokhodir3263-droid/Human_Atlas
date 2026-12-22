// Offline consistency, provenance and numerical checks. No network, renderer
// or OpenSim installation is needed to test the published data package.
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const cat = JSON.parse(read('data/catalog/gait.json'));
const { geometry, bodies, joints, markers, muscles, traces, inputs } = cat;
const registry = JSON.parse(read('research/sources.json')).sources.find((s) => s.id === cat.source);
assert.equal(cat.id, 'gait');
assert.equal(cat.source, 'opensim-walk');
assert.equal(cat.version, '7e60ab548bd77562a78d1fdac1447a7bec64c17f');
assert.equal(cat.version, registry.version);
assert.equal(cat.url, registry.url);
assert.equal(cat.license, registry.license);
assert.equal(cat.license, 'Apache-2.0');
assert(registry.license_verified);
assert(cat.inputBase.endsWith('/' + cat.version + '/'));
assert.equal(Object.keys(inputs).length, 93);
for (const entry of Object.values(inputs)) {
  assert.match(entry.sha256, /^[a-f0-9]{64}$/);
  assert(entry.bytes > 0);
}
for (const file of ['LICENSE.txt', 'NOTICE']) {
  assert.equal(hash(read('data/gait/' + file)), inputs[file].sha256);
}
const input = (name) => Object.entries(inputs).find(([k]) => k.endsWith('/' + name))?.[1];
const geoRows = bodies.flatMap((b) => b.meshes.map((m) => input(m.file).sha256 + '  ' + m.file + '\n'));
assert.equal(hash(geoRows.sort().join('')), '731906d76408a692875c8b727e7a7762b2606cb138c6816ed31f7bdbe986aac0');
assert.equal(
  input('coordinates.sto').sha256,
  '981e94b5d7bb6fcae403a381fee8c3011533d8c683b17460096b400d20044cdb',
);
assert.equal(
  input('subject_walk_scaled.osim').sha256,
  '806ad1b248c6b2bc48ab43b58865915d1664e144b4ff6846457d80adacc23ce5',
);
function load(asset) {
  assert.match(asset.asset, /^gait\/[\w-]+\.(glb|json)$/);
  const data = read('data/' + asset.asset);
  assert.equal(data.length, asset.bytes);
  assert.equal(hash(data), asset.sha256);
  return data;
}
function close(actual, expected, tolerance = 0.000002) {
  assert(Math.abs(actual - expected) <= tolerance, String(actual) + ' vs ' + expected);
}
const minus = (a, b) => a.map((x, i) => x - b[i]);
const add = (a, b) => a.map((x, i) => x + b[i]);
const scale = (a, r) => a.map((x) => x * r);
const distance = (a, b) => Math.hypot(...minus(a, b));
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const finite = (v, n = 3) => assert(v.length === n && v.every(Number.isFinite));

function inspectGLB(data) {
  assert.equal(data.toString('ascii', 0, 4), 'glTF');
  assert.equal(data.readUInt32LE(4), 2);
  assert.equal(data.readUInt32LE(8), data.length);
  assert.equal(data.toString('ascii', 16, 20), 'JSON');
  const end = 20 + data.readUInt32LE(12);
  const doc = JSON.parse(data.toString('utf8', 20, end));
  assert.equal(data.toString('ascii', end + 4, end + 8), 'BIN\0');
  assert.equal(data.readUInt32LE(end), data.length - end - 8);
  assert.equal(doc.buffers[0].byteLength, data.length - end - 8);
  assert(!doc.buffers[0].uri);
  assert.match(doc.asset.copyright, /Stanford.*Apache-2.0/);
  assert.deepEqual(
    doc.scenes[doc.scene].nodes,
    bodies.map((_, i) => i),
  );
  assert.equal(doc.nodes.length, bodies.length + geometry.meshes);
  assert.equal(doc.meshes.length, 81);
  assert(doc.materials[0].doubleSided);
  const used = new Set();
  const counts = { vertices: 0, triangles: 0, normalDisagreements: 0, polygons: 0 };
  function access(i, indices = false) {
    const a = doc.accessors[i];
    const v = doc.bufferViews[a.bufferView];
    assert.equal(a.componentType, indices ? 5123 : 5126);
    assert.equal(a.type, indices ? 'SCALAR' : 'VEC3');
    assert.equal(v.byteLength, a.count * (indices ? 2 : 12));
    assert.equal(v.byteOffset % 4, 0);
    const start = end + 8 + v.byteOffset;
    assert(start + v.byteLength <= data.length);
    if (indices) return Array.from({ length: a.count }, (_, k) => data.readUInt16LE(start + 2 * k));
    return Array.from({ length: a.count }, (_, k) =>
      [0, 1, 2].map((j) => data.readFloatLE(start + 12 * k + 4 * j)),
    );
  }
  for (const [i, b] of bodies.entries()) {
    const root = doc.nodes[i];
    assert.equal(root.name, b.id);
    assert(!root.rotation && !root.scale && !root.translation && !root.matrix);
    assert.equal(root.children.length, b.meshes.length);
    assert(root.children.length);
    for (const [j, id] of root.children.entries()) {
      const node = doc.nodes[id],
        meta = b.meshes[j];
      assert(!used.has(id));
      used.add(id);
      assert.equal(node.name, meta.id);
      assert.equal(node.extras.file, meta.file);
      assert.equal(node.extras.body, b.id);
      const [primitive] = doc.meshes[node.mesh].primitives;
      assert.equal(primitive.mode, 4);
      const pos = access(primitive.attributes.POSITION),
        normal = access(primitive.attributes.NORMAL);
      const indices = access(primitive.indices, true);
      assert.equal(pos.length, normal.length);
      assert.equal(pos.length, meta.vertices);
      assert.equal(indices.length, meta.triangles * 3);
      assert(meta.scale.every((x) => x > 0));
      counts.vertices += pos.length;
      counts.triangles += indices.length / 3;
      counts.polygons += meta.polygons;
      for (const p of pos) {
        finite(p);
        assert(Math.hypot(...p) < 1);
      }
      for (const n of normal) close(Math.hypot(...n), 1, 1e-6);
      let reverse = 0;
      for (let k = 0; k < indices.length; k += 3) {
        const [s, t, u] = indices.slice(k, k + 3);
        assert(Math.max(s, t, u) < pos.length);
        const axis = cross(minus(pos[t], pos[s]), minus(pos[u], pos[s]));
        assert(Math.hypot(...axis) > 0);
        if (dot(axis, add(add(normal[s], normal[t]), normal[u])) < 0) reverse++;
      }
      assert.equal(reverse, meta.normalDisagreements);
      counts.normalDisagreements += reverse;
    }
  }
  assert.equal(used.size, 81);
  assert.deepEqual(counts, { vertices: 30999, triangles: 61283, normalDisagreements: 511, polygons: 52997 });
  for (const [name, n] of Object.entries(counts)) assert.equal(geometry[name], n);
}
inspectGLB(load(geometry));
const { frames } = JSON.parse(load(cat));
assert.equal(cat.fps, 100);
assert.equal(cat.start, 0.48);
assert.equal(cat.end, 1.61);
assert.equal(frames.length, cat.frameCount);
assert.equal(frames.length, 114);
for (const [rows, n] of [
  [bodies, 22],
  [joints, 22],
  [markers, 41],
  [muscles, 80],
]) {
  assert.equal(rows.length, n);
  assert.equal(new Set(rows.map((row) => row.id)).size, n);
  assert(rows.every((row) => row.title));
}
const bodyIndex = new Map(bodies.map((b, i) => [b.id, i]));
const byJoint = new Map(joints.map((j) => [j.id, j]));
const bySeries = new Map(traces.map((t, i) => [t.id, i]));
const trace = (f, k) => f.values[bySeries.get(k)];
assert.equal(bySeries.size, traces.length);
assert.equal(new Set(joints.map((j) => j.child)).size, bodies.length);
assert.equal(joints.filter((j) => j.type === 'WeldJoint').length, 6);
for (const j of joints) {
  assert(bodyIndex.has(j.child));
  assert(j.parent === 'ground' || bodyIndex.has(j.parent));
}
function project(f, body, offset) {
  const transform = f.bodies[bodyIndex.get(body)];
  const position = transform.slice(0, 3),
    q = transform.slice(3, 6),
    w = transform[6];
  const u = cross(q, offset);
  return add(position, add(offset, scale(add(scale(u, w), cross(q, u)), 2)));
}

// Independently transform every joint origin and every muscle endpoint.
// Rigid parent and child frame anchors coincide except at the free pelvis,
// the knees and patellofemoral couplers, which also permit translation.
const markerErrors = [];
let worstLengthDifference = 0;
const mass = bodies.reduce((n, b) => n + b.massKg, 0);
close(mass, cat.modelMassKg);
for (const [index, f] of frames.entries()) {
  close(f.time, 0.48 + index / 100, 1e-12);
  assert.equal(f.bodies.length, bodies.length);
  assert.equal(f.joints.length, joints.length);
  assert.equal(f.muscles.length, muscles.length);
  assert.equal(f.markers.length, markers.length);
  finite(f.values, traces.length);
  finite(f.centerOfMass);
  let com = [0, 0, 0];
  for (const [i, b] of bodies.entries()) {
    const pose = f.bodies[i];
    finite(pose, 7);
    close(Math.hypot(...pose.slice(3)), 1, 2e-8);
    const center = project(f, b.id, b.massCenterOffset);
    com = add(com, scale(center, b.massKg / mass));
  }
  close(distance(com, f.centerOfMass), 0);
  for (const [i, j] of joints.entries()) {
    finite(f.joints[i]);
    close(distance(project(f, j.child, j.childOffset), f.joints[i]), 0);
    if (!/^(ground_pelvis|walker_knee_|patellofemoral_)/.test(j.id))
      close(distance(project(f, j.parent, j.parentOffset), f.joints[i]), 0);
  }
  for (const [i, m] of markers.entries()) {
    finite(f.markers[i]);
    markerErrors.push(1000 * distance(project(f, m.body, m.offset), f.markers[i]));
  }
  for (const [i, m] of muscles.entries()) {
    const points = f.muscles[i];
    assert(points.length >= 2);
    let length = 0;
    for (const [k, p] of points.entries()) {
      finite(p);
      if (k) length += distance(p, points[k - 1]);
    }
    close(distance(project(f, m.origin, m.originOffset), points[0]), 0);
    close(distance(project(f, m.insertion, m.insertionOffset), points.at(-1)), 0);
    const lengthMm = trace(f, m.trace);
    assert(lengthMm > 0);
    worstLengthDifference = Math.max(worstLengthDifference, Math.abs(1000 * length - lengthMm));
  }
  for (const s of ['r', 'l']) {
    const { force, point, torque } = f.ground[s];
    finite(force);
    finite(torque);
    if (force[1] === 0) {
      assert.equal(point, null);
      assert(force.concat(torque).every((n) => n === 0));
    } else {
      assert(force[1] > 0);
      finite(point);
      assert.equal(point[1], 0);
    }
    for (const [j, axis] of [...'xyz'].entries()) {
      assert.equal(force[j], trace(f, 'ground_force_' + s + '_v' + axis));
      assert.equal(torque[j], trace(f, 'ground_torque_' + s + '_' + axis));
    }
  }
  for (const [j, axis] of [...'xyz'].entries()) close(f.bodies[0][j], trace(f, 'pelvis_t' + axis));
}
assert.equal(markerErrors.length, cat.checks.markerObservations);
close(1000 * 0.0307547, cat.checks.markerRmsMm, 0.001);
close(Math.hypot(...markerErrors) / Math.sqrt(markerErrors.length), cat.checks.markerRmsMm, 0.001);
close(Math.max(...markerErrors), cat.checks.markerMaxMm, 0.001);
close(worstLengthDifference, cat.checks.maxDisplayPathLengthDifferenceMm, 0.0002);
assert(cat.checks.maxAssemblyChange < 1e-7);

// Signed angles, moments and measured values sampled independently from
// the four upstream tables at the same timestamps. Keep both movement
// endpoints even though the horizontal positions differ across playback.
for (const [i, rad, moment, vertical, emg] of [
  [0, 0.3877680244306144, -64.68162466, 916.1850397139613, 0.11822147199324949],
  [62, 1.258693611516942, -9.57674903, 0, 0.0670793215178756],
  [113, 0.3608661289838815, -63.35769781, 908.9295799637786, 0.07234853790125056],
]) {
  close(trace(frames[i], 'knee_angle_r'), (rad * 180) / Math.PI, 0.00000051);
  close(trace(frames[i], 'knee_angle_r_moment'), moment, 0.00000051);
  close(trace(frames[i], 'ground_force_r_vy'), vertical, 0.00000051);
  close(trace(frames[i], 'soleus'), emg, 0.00000051);
}
assert.equal(markers[0].id, 'R.Shoulder');
assert.deepEqual(frames[0].markers[0], [-0.031046, 1.50444, -0.046542]);
assert.deepEqual(frames.at(-1).markers[0], [1.384627, 1.499562, -0.061093]);
assert(frames[0].centerOfMass[0] + 1 < frames.at(-1).centerOfMass[0]);

// Recalculate each stored worst-case comparison using the two perturbed
// lengths and the declared radian step. This checks the sign independently
// of the reported error. The builder performs both checks at every sample.
const counts = {};
assert.equal(cat.momentArms.bilateralCandidates, 41);
assert.deepEqual(cat.momentArms.stepsRad, [0.0001, 0.00005]);
assert.equal(cat.momentArms.maxAllowedDifferenceMm, 0.1);
for (const t of traces) {
  counts[t.kind] = (counts[t.kind] || 0) + 1;
  assert(t.title && t.method && t.unit && input(t.file));
  const values = frames.map((f) => trace(f, t.id));
  assert.equal(Math.min(...values), t.min);
  assert.equal(Math.max(...values), t.max);
  if (t.joint) assert(byJoint.has(t.joint));
  if (t.coordinate) assert(byJoint.get(t.joint).coordinates.includes(t.coordinate));
  if (t.kind === 'emg') assert(!t.side && t.unit === 'normalized');
  if (t.kind === 'moment') assert(t.unit === 'N·m' && t.file === 'id_walk.sto');
  if (t.kind === 'momentArm') {
    assert.equal(t.unit, 'mm');
    assert(muscles.some((m) => m.id === t.muscle && m.side === t.side));
    const { maxErrorMm, rmsErrorMm, worstSample, stepRad, minusLengthMm, plusLengthMm } = t.validation;
    assert(cat.momentArms.stepsRad.includes(stepRad));
    const check = (minusLengthMm - plusLengthMm) / (2 * stepRad);
    close(Math.abs(check - values[worstSample]), maxErrorMm, 0.00000055);
    assert(maxErrorMm <= 0.1 && rmsErrorMm >= 0 && rmsErrorMm <= maxErrorMm);
    assert(bySeries.has(t.id.replaceAll('_' + t.side + '_', t.side === 'r' ? '_l_' : '_r_')));
  }
}
assert.deepEqual(counts, {
  angle: 26,
  translation: 3,
  moment: 23,
  residual: 6,
  force: 6,
  torque: 6,
  emg: 10,
  length: 80,
  momentArm: 72,
});
for (const { coordinate, muscle, maxErrorMm } of cat.momentArms.omittedBilateralPairs) {
  assert(maxErrorMm > 0.1);
  for (const side of ['l', 'r'])
    assert(!bySeries.has(muscle + '_' + side + '__' + coordinate + '_' + side + '_arm'));
}
assert.equal(
  2 * (cat.momentArms.bilateralCandidates - cat.momentArms.omittedBilateralPairs.length),
  counts.momentArm,
);
assert(traces[bySeries.get('soleus_r__ankle_angle_r_arm')].max < 0);
assert(traces[bySeries.get('tibant_r__ankle_angle_r_arm')].min > 0);
console.log(
  'Walking verified · 114 time-aligned frames, 22 bodies, 81 visuals, 41 markers, 80 paths and 232 signals',
);
