// Offline numerical and integrity checks shared with check-squat.mjs.
// The two cases have separate source controls, biomechanical models and poses.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (name) => readFileSync(new URL('../' + name, import.meta.url));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const registry = JSON.parse(read('research/sources.json')).sources;
const core = '7e60ab548bd77562a78d1fdac1447a7bec64c17f';
const add = (a, b) => a.map((x, i) => x + b[i]);
const minus = (a, b) => a.map((x, i) => x - b[i]);
const scale = (a, k) => a.map((x) => x * k);
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const distance = (a, b) => Math.hypot(...minus(a, b));
const finite = (x, n = 3) => assert(x.length === n && x.every(Number.isFinite));
export function close(a, b, tolerance = 0.000002) {
  assert(Math.abs(a - b) <= tolerance, String(a) + ' vs ' + b);
}

function checkSource(record) {
  const registered = registry.find((s) => s.id === record.source);
  assert(registered.license_verified);
  assert.equal(record.version, registered.version);
  assert.equal(record.license, 'Apache-2.0');
  assert.equal(record.license, registered.license);
  assert.equal(record.url, registered.url);
  assert(record.inputBase.endsWith('/' + record.version + '/'));
  for (const source of Object.values(record.inputs)) {
    assert.match(source.sha256, /^[0-9a-f]{64}$/);
    assert(source.bytes > 0);
  }
}

function checkVisuals(cat, bytes, pin) {
  const { bodies, geometry } = cat;
  const display = cat.displaySource ?? cat;
  assert.equal(display.version, core);
  const rows = bodies.flatMap((b) =>
    b.meshes.map((m) => {
      const item = display.inputs['Bindings/Java/Matlab/OpenSenseExample/Geometry/' + m.file];
      return item.sha256 + '  ' + m.file + '\n';
    }),
  );
  assert.equal(hash(rows.sort().join('')), pin);
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const end = 20 + bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.toString('utf8', 20, end));
  assert.equal(doc.buffers[0].byteLength, bytes.length - end - 8);
  assert.equal(bytes.toString('ascii', end + 4, end + 8), 'BIN\0');
  assert.match(doc.asset.copyright, /Stanford.*Apache-2.0/);
  assert.deepEqual(
    doc.scenes[doc.scene].nodes,
    bodies.map((_, i) => i),
  );
  assert.equal(doc.meshes.length, geometry.meshes);
  assert.equal(doc.nodes.length, bodies.length + geometry.meshes);
  const total = { vertices: 0, triangles: 0, polygons: 0, normalDisagreements: 0 };
  const used = new Set();
  for (const [i, b] of bodies.entries()) {
    const root = doc.nodes[i];
    assert.equal(root.name, b.id);
    assert(!root.translation && !root.rotation && !root.scale && !root.matrix);
    assert.equal(root.children?.length ?? 0, b.meshes.length);
    for (const [j, mesh] of b.meshes.entries()) {
      const child = doc.nodes[root.children[j]];
      assert.equal(child.name, mesh.id);
      assert.equal(child.extras.body, b.id);
      assert.equal(child.extras.file, mesh.file);
      const [p] = doc.meshes[child.mesh].primitives;
      assert(!used.has(child.mesh));
      used.add(child.mesh);
      const v = doc.accessors[p.attributes.POSITION];
      const n = doc.accessors[p.attributes.NORMAL];
      const t = doc.accessors[p.indices];
      assert.equal(p.mode, 4);
      assert.equal(v.count, mesh.vertices);
      assert.equal(v.count, n.count);
      assert.equal(t.count, 3 * mesh.triangles);
      assert(mesh.scale.every((k) => k > 0));
      const offset = (a) => end + 8 + doc.bufferViews[a.bufferView].byteOffset;
      for (let k = 0; k < t.count; k++) assert(bytes.readUInt16LE(offset(t) + 2 * k) < v.count);
      for (let k = 0; k < n.count; k++) {
        const vector = (a) => [0, 1, 2].map((c) => bytes.readFloatLE(offset(a) + k * 12 + c * 4));
        close(Math.hypot(...vector(n)), 1, 1e-6);
        finite(vector(v));
      }
      for (const key in total) total[key] += mesh[key];
    }
  }
  assert.equal(used.size, geometry.meshes);
  for (const key in total) assert.equal(total[key], geometry[key]);
}

export function verifyTrial(id, pin, counts) {
  const cat = JSON.parse(read('data/catalog/' + id + '.json'));
  const { traces, bodies, joints, muscles, checks } = cat;
  const display = cat.displaySource ?? cat;
  assert.equal(cat.id, id);
  checkSource(cat);
  if (cat.displaySource) checkSource(display);
  for (const file of ['LICENSE.txt', 'NOTICE'])
    assert.equal(hash(read('data/' + id + '/' + file)), display.inputs[file].sha256);
  const load = (entry) => {
    assert(entry.asset.startsWith(id + '/'));
    const data = read('data/' + entry.asset);
    assert.equal(data.length, entry.bytes);
    assert.equal(hash(data), entry.sha256);
    return data;
  };
  checkVisuals(cat, load(cat.geometry), pin);
  const { frames } = JSON.parse(load(cat));
  assert.equal(frames.length, cat.frameCount);
  assert.equal(frames.at(-1).time, cat.end);
  assert.deepEqual(cat.markers, []);
  assert.equal(checks.markerObservations, 0);
  const indices = (rows) => new Map(rows.map((r, i) => [r.id, i]));
  for (const rows of [traces, bodies, joints, muscles]) {
    assert.equal(indices(rows).size, rows.length);
    assert(rows.every((x) => x.title));
  }
  const bodyIndex = indices(bodies);
  const byTrace = indices(traces);
  const value = (f, key) => f.values[byTrace.get(key)];
  const mass = bodies.reduce((sum, b) => sum + b.massKg, 0);
  close(mass, cat.modelMassKg);
  assert.equal(new Set(joints.map((j) => j.child)).size, bodies.length);
  assert.deepEqual(
    new Set(joints.flatMap((j) => j.coordinates)),
    new Set([
      ...traces.filter((t) => ['angle', 'translation'].includes(t.kind)).map((t) => t.id),
      ...cat.lockedCoordinates,
      ...cat.dependentCoordinates,
    ]),
  );
  let worstLength = 0;
  for (const [i, f] of frames.entries()) {
    close(f.time, cat.start + i / cat.fps, 1e-12);
    finite(f.values, traces.length);
    finite(f.centerOfMass);
    assert.deepEqual(f.markers, []);
    for (const name of ['joints', 'bodies', 'muscles']) assert.equal(f[name].length, cat[name].length);
    const project = (body, p) => {
      const t = f.bodies[bodyIndex.get(body)];
      const q = t.slice(3, 6),
        u = cross(q, p);
      return add(t.slice(0, 3), add(p, scale(add(scale(u, t[6]), cross(q, u)), 2)));
    };
    let com = [0, 0, 0];
    for (const [j, b] of bodies.entries()) {
      finite(f.bodies[j], 7);
      close(Math.hypot(...f.bodies[j].slice(3)), 1, 2e-8);
      com = add(com, scale(project(b.id, b.massCenterOffset), b.massKg / mass));
    }
    close(distance(com, f.centerOfMass), 0);
    for (const [j, axis] of [...'xyz'].entries()) close(f.bodies[0][j], value(f, 'pelvis_t' + axis));
    for (const [j, joint] of joints.entries()) {
      finite(f.joints[j]);
      close(distance(project(joint.child, joint.childOffset), f.joints[j]), 0);
      if (!/^(ground_pelvis|knee_|walker_knee_|patellofemoral_)/.test(joint.id))
        close(distance(project(joint.parent, joint.parentOffset), f.joints[j]), 0);
    }
    for (const [k, m] of muscles.entries()) {
      const path = f.muscles[k];
      assert(path.length >= 2);
      let length = 0;
      for (const [j, p] of path.entries()) {
        finite(p);
        if (j) length += distance(path[j - 1], p);
      }
      close(distance(project(m.origin, m.originOffset), path[0]), 0);
      if (m.insertionType === 'MovingPathPoint') {
        assert.equal(m.insertionOffset, null);
        assert.equal(m.insertion, 'tibia_' + m.side);
      } else close(distance(project(m.insertion, m.insertionOffset), path.at(-1)), 0);
      const lengthMm = value(f, m.trace);
      assert(lengthMm > 0);
      worstLength = Math.max(worstLength, Math.abs(1000 * length - lengthMm));
    }
  }
  close(worstLength, checks.maxDisplayPathLengthDifferenceMm, 0.0002);
  const actual = {};
  for (const t of traces) {
    actual[t.kind] = (actual[t.kind] ?? 0) + 1;
    assert(t.method && t.unit && Object.keys(cat.inputs).some((file) => file.endsWith('/' + t.file)));
    const samples = frames.map((f) => value(f, t.id));
    assert.equal(t.min, Math.min(...samples));
    assert.equal(t.max, Math.max(...samples));
    if (t.joint)
      assert(joints.some((j) => j.id === t.joint && j.coordinates.includes(t.coordinate ?? t.id)));
    if (t.muscle) assert(muscles.some((m) => m.id === t.muscle && m.side === t.side));
    if (t.kind === 'momentArm') {
      const { maxErrorMm, rmsErrorMm, worstSample, stepRad, minusLengthMm, plusLengthMm } = t.validation;
      const numerical = (minusLengthMm - plusLengthMm) / (2 * stepRad);
      assert(cat.momentArms.stepsRad.includes(stepRad));
      close(Math.abs(numerical - samples[worstSample]), maxErrorMm, 0.00000055);
      assert(maxErrorMm <= 0.1 && rmsErrorMm >= 0 && rmsErrorMm <= maxErrorMm);
      assert(byTrace.has(t.id.replaceAll('_' + t.side + '_', t.side === 'r' ? '_l_' : '_r_')));
    }
  }
  assert.deepEqual(actual, counts);
  const arms = cat.momentArms;
  assert.equal(2 * (arms.bilateralCandidates - arms.omittedBilateralPairs.length), counts.momentArm);
  assert.deepEqual(arms.stepsRad, [0.0001, 0.00005]);
  for (const x of arms.omittedBilateralPairs) {
    assert(x.maxErrorMm > arms.maxAllowedDifferenceMm);
    for (const s of ['r', 'l'])
      assert(!byTrace.has(x.muscle + '_' + s + '__' + x.coordinate + '_' + s + '_arm'));
  }
  return { cat, frames, value };
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const { cat, frames, value } = verifyTrial(
    'running',
    '96e03cb5e81f57cb7e57c06802d1bdd416df59d900b96eb9dbd168b52d6a5613',
    { angle: 26, translation: 3, force: 6, torque: 6, length: 92, momentArm: 82 },
  );
  assert.equal(cat.source, 'opensim-run');
  assert.equal(cat.frameCount, 684);
  assert.equal(cat.start, 0.862);
  assert.equal(cat.end, 1.545);
  assert.equal(cat.fps, 1000);
  close(cat.modelMassKg, 72.84);
  assert.equal(cat.bodies.length, 20);
  assert.equal(cat.geometry.meshes, 77);
  assert.equal(cat.geometry.vertices, 30657);
  assert.equal(cat.geometry.triangles, 60615);
  assert.equal(cat.lockedCoordinates.length, 8);
  assert.deepEqual(cat.dependentCoordinates, []);
  const missing = cat.bodies.filter((b) => !b.meshes.length).map((b) => b.id);
  assert.deepEqual(missing, ['talus_r', 'talus_l']);
  assert.deepEqual(
    cat.omittedMeshes.map((m) => m.body),
    missing,
  );
  assert(!cat.bodies.some((b) => b.id.includes('patella')));
  assert.equal(
    cat.bodies.flatMap((b) => b.meshes).filter((m) => m.modelFile && m.vertexSetSha256).length,
    5,
  );
  assert.equal(cat.muscles.filter((m) => m.insertionType === 'MovingPathPoint').length, 8);
  assert.equal(cat.traces.length, 215);
  for (const f of frames)
    for (const side of ['r', 'l']) {
      const { force, torque, point } = f.ground[side];
      finite(force);
      finite(torque);
      if (force[1] === 0) {
        assert.equal(point, null);
        assert([...force, ...torque].every((n) => n === 0));
      } else {
        assert(force[1] > 0);
        finite(point);
        assert.equal(point[1], 0);
      }
      for (const [i, axis] of [...'xyz'].entries()) {
        assert.equal(force[i], value(f, 'ground_force_' + side + '_v' + axis));
        assert.equal(torque[i], value(f, 'ground_torque_' + side + '_' + axis));
      }
    }
  // Independent sample anchors from both input tables, including the ends.
  for (const [i, knee, r, l] of [
    [0, -6.16391701, 0, 0],
    [110, -44.01101228, 1977.164551, 0],
    [453, -113.60339703, 0, 1950.942871],
    [463, -114.04936873, 0, 1919.832397],
    [683, -6.34820401, 0, 0],
  ]) {
    close(value(frames[i], 'knee_angle_r'), knee, 0.00000051);
    close(value(frames[i], 'ground_force_r_vy'), r);
    close(value(frames[i], 'ground_force_l_vy'), l);
  }
  assert.deepEqual(frames[110].ground.r.point, [0.977104, 0, -0.32984]);
  assert.equal(value(frames[110], 'ground_torque_r_y'), -0.601252);
  assert.equal(value(frames[453], 'ground_torque_l_y'), 3.345796);
  assert(
    frames.every(
      (f) => value(f, 'soleus_r__ankle_angle_r_arm') < 0 && value(f, 'tib_ant_r__ankle_angle_r_arm') > 0,
    ),
  );
  console.log(
    'Running verified · 684 frames, 20 bodies, 77 visuals, bilateral loads, 92 paths and 215 signals',
  );
}
