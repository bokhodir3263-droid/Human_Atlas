import fs from 'node:fs';
import assert from 'node:assert/strict';
import { motionDataset, sampleValue, sitePosition, markerOffset } from '../app/js/motion-records.mjs';
const read = (f) => JSON.parse(fs.readFileSync(new URL('../data/' + f, import.meta.url)));
const close = (a, b, tolerance = 1e-8) => assert(Math.abs(a - b) < tolerance, a + ' ≠ ' + b);
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const count = { gait: 465, running: 278, squat: 248 };
let total = 0,
  observed = 0;
for (const id of Object.keys(count)) {
  const base = read('catalog/' + id + '.json'),
    m = motionDataset(id, base);
  assert.equal(m.traces.length, count[id]);
  assert.equal(new Set(m.traces.map((t) => t.id)).size, m.traces.length);
  const frames = read(base.asset).frames;
  assert.deepEqual(m.traces.slice(0, base.traces.length), base.traces);
  let sum = 0;
  for (const [index, t] of m.traces.entries()) {
    if (!t.site) continue;
    for (const [k, f] of frames.entries()) {
      const measured = sampleValue(m, frames, k, index);
      const { type, name } = t.site;
      assert(Number.isFinite(measured));
      if (t.kind === 'fit') {
        const marker = m.markers.find((e) => e.id === name);
        const pos = f.bodies[m.bodies.findIndex((e) => e.id === marker.body)];
        const p = pos.slice(0, 3),
          q = pos.slice(3, 6),
          w = pos[6];
        const u = cross(q, marker.offset),
          v = cross(q, u);
        const match = p.map((x, k) => x + marker.offset[k] + 2 * (w * u[k] + v[k]));
        const fit = markerOffset(f, t.site);
        match.forEach((x, k) => close(fit.fitted[k], x));
        const actual = f.markers[m.markers.indexOf(marker)];
        close(measured, 1000 * Math.hypot(...actual.map((x, k) => x - match[k])));
        sum += measured ** 2;
        observed++;
      } else {
        const actual =
          type === 'mass'
            ? f.centerOfMass
            : type === 'marker'
              ? f.markers[m.markers.findIndex((e) => e.title === name)]
              : f.joints[m.joints.findIndex((e) => e.id === t.joint)];
        assert.deepEqual(sitePosition(f, t.site), actual);
        assert.equal(measured, actual['xyz'.indexOf(t.id.at(-1))]);
      }
      total++;
    }
  }
  if (id === 'gait') close(Math.sqrt(sum / (frames.length * m.markers.length)), m.checks.markerRmsMm, 0.001);
}
assert.equal(observed, 4674);
assert.equal(total, 233 * 114 + 63 * 684 + 69 * 151);
console.log('Trajectory checks ·', total, 'added values including', observed, 'measured-to-model distances');
