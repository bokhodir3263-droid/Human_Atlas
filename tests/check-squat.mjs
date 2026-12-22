import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { close, verifyTrial } from './check-running.mjs';

const { cat, frames, value } = verifyTrial(
  'squat',
  '731906d76408a692875c8b727e7a7762b2606cb138c6816ed31f7bdbe986aac0',
  { angle: 30, translation: 3, length: 80, momentArm: 66 },
);
assert.equal(cat.source, 'opencap-squat');
assert.equal(cat.version, '72b5416bf6172fe3d9b42b01e1a02252362b20fc');
assert.equal(cat.displaySource.source, 'opensim-walk');
const license = readFileSync(new URL('../data/squat/LICENSE.md', import.meta.url));
assert.equal(createHash('sha256').update(license).digest('hex'), cat.inputs['LICENSE.md'].sha256);
assert.equal(cat.frameCount, 151);
assert.equal(cat.start, 1.7);
assert.equal(cat.end, 3.2);
assert.equal(cat.fps, 100);
close(cat.modelMassKg, 78.2);
assert.equal(cat.bodies.length, 22);
assert.equal(cat.geometry.meshes, 81);
assert.equal(cat.geometry.vertices, 30999);
assert.equal(cat.geometry.triangles, 61283);
assert.deepEqual(cat.lockedCoordinates, []);
assert.deepEqual(cat.dependentCoordinates, ['knee_angle_r_beta', 'knee_angle_l_beta']);
assert(cat.bodies.every((b) => b.meshes.length));
assert.equal(cat.traces.length, 179);
for (const f of frames) {
  assert.equal(f.ground, null);
  assert(value(f, 'soleus_r__ankle_angle_r_arm') < 0);
  assert(value(f, 'tibant_r__ankle_angle_r_arm') > 0);
}
// Rows at the upstream script's two standing times and peak right flexion.
for (const [i, r, l, hip, arm] of [
  [0, 2.89195097, 4.93072737, -0.02697742, -3.36852622],
  [76, 79.51904551, 79.48511761, 97.97630898, 107.52939828],
  [150, 5.88571732, 8.49819311, 2.1717357, -3.63409095],
]) {
  close(value(frames[i], 'knee_angle_r'), r, 0.00000051);
  close(value(frames[i], 'knee_angle_l'), l, 0.00000051);
  close(value(frames[i], 'hip_flexion_r'), hip, 0.00000051);
  close(value(frames[i], 'arm_flex_r'), arm, 0.00000051);
}
assert.equal(Math.max(...frames.map((f) => value(f, 'knee_angle_r'))), value(frames[76], 'knee_angle_r'));
assert(frames[0].centerOfMass[1] > frames[76].centerOfMass[1] + 0.3);
console.log('Squat verified · 151 frames, 22 bodies, 81 visuals, 80 paths and 179 signals');
