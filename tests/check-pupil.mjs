// Offline checks of relative time, detector scores and all ten flash labels.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const read = (name) => JSON.parse(readFileSync(new URL('../' + name, import.meta.url), 'utf8'));
const p = read('data/catalog/pupil.json');
const { input, clock, flashes, traces, quality, frameCount } = p;
const record = read('research/sources.json').sources.find((s) => s.id === p.source);
assert.equal(p.id, 'pupil');
assert.equal(p.source, 'meyelens');
assert(record.license_verified);
assert.equal(record.url, p.url);
assert.equal(record.version, p.version);
assert.equal(record.license, p.license);
assert.equal(p.license, 'CC BY 4.0');
assert.equal(p.url, 'https://doi.org/10.5281/zenodo.18429496');
assert.equal(p.paper, 'https://doi.org/10.3758/s13428-026-03157-z');
assert(p.method && p.timing && p.limits.length && p.consent);
assert.equal(input.file, 'data/single_plr/05.csv');
assert.equal(input.range.end - input.range.start + 1, 50011);
assert(input.range.end < input.archiveBytes);
assert.equal(input.range.sha256, '824d08f5db6feb331476f0749d65a539fb7f6f461fb77fe9e194e9339fffd586');
assert.equal(input.bytes, 214928);
assert.equal(input.sha256, 'b76cd7bf7466303670d21e23c6a6ca8b67fecd85b4467f5a7bebd9d8b77b2d1d');

assert.equal(frameCount, 1200);
assert.equal(clock.length, frameCount);
assert.equal(p.fps, 20);
assert.equal(p.start, 0);
assert.equal(p.end, 59.9608642);
assert.equal(clock[0], p.start);
assert.equal(clock.at(-1), p.end);
const ticks = clock.map((seconds) => Math.round(seconds * 1e7));
const gaps = ticks.slice(1).map((tick, i) => tick - ticks[i]);
assert.equal(Math.min(...gaps), 302380);
assert.equal(Math.max(...gaps), 686540);
assert.equal(p.intervalSeconds.min, Math.min(...gaps) / 1e7);
assert.equal(p.intervalSeconds.max, Math.max(...gaps) / 1e7);
assert(clock.every((t, i) => Number.isFinite(t) && t === ticks[i] / 1e7));

assert.deepEqual(
  traces.map((t) => t.id),
  ['area', 'flash', 'eye', 'blink'],
);
assert.deepEqual(
  traces.map((t) => t.column),
  ['pupilSize', 'color', 'eyeProb', 'blinkProb'],
);
assert.deepEqual(
  traces.map((t) => t.kind),
  ['area', 'stimulus', 'quality', 'quality'],
);
for (const t of traces) {
  assert(t.title && t.unit && t.method);
  assert.equal(t.file, input.file);
  assert.equal(t.values.length, frameCount);
  assert(t.values.every(Number.isFinite));
  assert.equal(t.min, Math.min(...t.values));
  assert.equal(t.max, Math.max(...t.values));
}
const [area, flash, eye, blink] = traces.map((t) => t.values);
assert.equal(traces[0].unit, 'px²');
assert(area.every((x) => Number.isInteger(x) && x >= 0));
assert.equal(Math.min(...area), 687);
assert.equal(Math.max(...area), 1606);
assert(flash.every((x) => x === 0 || x === 1));
assert(eye.concat(blink).every((x) => x >= 0 && x <= 1));
assert.equal(Math.min(...eye), quality.minEyeScore);
assert.equal(Math.max(...blink), quality.maxBlinkScore);
const indices = clock.map((_, i) => i);
assert.deepEqual(
  quality.zeroAreaIndices,
  indices.filter((i) => area[i] === 0),
);
assert.deepEqual(
  quality.blinkAtLeastEyeIndices,
  indices.filter((i) => blink[i] >= eye[i]),
);
assert.equal(quality.minEyeScore, 0.9995368);
assert.equal(quality.maxBlinkScore, 0.04199576);

// The stimulus label is discrete. Its last marked frame precedes the first
// posttrial frame, whose timestamp is the exclusive end of this interval.
assert.equal(flashes.length, 10);
assert.equal(
  flash.reduce((a, b) => a + b, 0),
  100,
);
for (const [j, event] of flashes.entries()) {
  const { first, last, start, end } = event;
  assert.equal(event.trial, j);
  assert.equal(event.number, j + 1);
  assert.equal(first, 100 + 110 * j);
  assert.equal(last, first + 9);
  assert.equal(start, clock[first]);
  assert.equal(end, clock[last + 1]);
  assert.equal(flash[first - 1], 0);
  assert.equal(flash[last + 1], 0);
  assert(flash.slice(first, last + 1).every((x) => x === 1));
}
for (const [i, t, value, light, e, b] of [
  [0, 0, 1224, 0, 0.9999124, 0.003459668],
  [100, 5.0148313, 1381, 1, 0.9999363, 0.004373065],
  [109, 5.4443112, 1064, 1, 0.99995875, 0.004894113],
  [110, 5.5099272, 943, 0, 0.9999907, 0.00304518],
  [1090, 54.5147102, 1243, 1, 0.99978346, 0.0018164892],
  [1199, 59.9608642, 1146, 0, 0.99984837, 0.004097482],
])
  assert.deepEqual([clock[i], area[i], flash[i], eye[i], blink[i]], [t, value, light, e, b]);
assert.equal(area[118], 759);
assert.equal(clock[118], 5.9059904);
assert.equal(Math.min(...area.slice(flashes[0].first, flashes[1].first)), area[118]);

// Pin every numerical export, including score precision and irregular times.
const encoded = JSON.stringify([clock, area, flash, eye, blink]);
assert.equal(
  createHash('sha256').update(encoded).digest('hex'),
  '4d2c58e0b5eea0ebf3b507834a03f2e6fb9d2d631165c1cc8989d36505d32c79',
);
assert.doesNotMatch(
  JSON.stringify(p),
  /"(?:timestamp|pupCntr_x|pupCntr_y|subject|participant|patient|image|video)"\s*:|tf\.Tensor\(/i,
);
console.log(
  'Pupil verified · 1,200 time-stamped area samples, 10 light presentations, both detector scores',
);
