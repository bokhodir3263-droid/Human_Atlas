// Offline. Recover the selected CSV rows, the padded source SEG volume and
// every original float64 CMR component. Reference hashes were taken directly
// from the published records, independently of the browser packing order.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const read = (name) => readFileSync(new URL('../' + name, import.meta.url));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const near = (a, b, epsilon = 1e-9) => assert(Math.abs(a - b) < epsilon, `${a} differs from ${b}`);
const { sources, upstream, models } = JSON.parse(read('data/catalog/flow.json'));
const registry = JSON.parse(read('research/sources.json')).sources;
assert.deepEqual(models.map((m) => m.id), ['inlet-flow', 'cmr-flow']);
const [inlet, cmr] = models;
const plane = upstream[inlet.id], volume = upstream[cmr.id];
for (const model of models) {
  const source = sources[model.source], meta = upstream[model.source];
  assert.equal(model.id, model.source);
  assert.deepEqual(source, registry.find((s) => s.id === model.id));
  assert(source.license_verified && source.used_in_atlas === 'bundled');
  assert.equal(source.license, 'CC BY 4.0');
  assert.equal(meta.record, source.url);
  assert.equal(meta.version, source.version);
  assert.equal(meta.license, source.license);
  assert.equal(model.positionUnit, 'mm');
  assert.equal(model.maxSpeed, Math.max(...model.frames.map((f) => f.maxSpeed)));
  for (const r of meta.ranges) {
    assert(r.start >= 0 && r.end >= r.start && r.end < meta.archiveBytes);
    assert.match(r.sha256, /^[a-f0-9]{64}$/);
  }
}

function payload(p, file, format) {
  assert.equal(p.file, 'data/flow/' + file);
  assert.equal(p.format, format);
  const bytes = read(p.file);
  assert.equal(bytes.length, p.bytes);
  assert.equal(hash(bytes), p.sha256);
  const data = format === 'json' ? bytes : gunzipSync(bytes, { maxOutputLength: 3000000 });
  assert.equal(data.length, p.rawBytes);
  assert.equal(hash(data), p.rawSha256);
  return data;
}

assert.equal(plane.record, 'https://doi.org/10.5281/zenodo.14826188');
assert.equal(plane.paper, 'https://doi.org/10.1371/journal.pcbi.1012467');
assert.equal(plane.case, 'H-25');
assert.equal(plane.members[0].file, 'H-25/transient_inlet_profile.csv');
assert.equal(plane.members[0].sha256, 'e431240dd5d4847f51306cf7a2e61991e0ab2f9469939f119b84bd2e3f99d689');
assert.deepEqual(plane.selectedIndices, [16, 31]);
assert.deepEqual(plane.missing, { timeS: 1.044625, xyMm: [13.28125, 4.6875] });
assert.equal(plane.sourceProfiles, 48);
assert.equal(plane.sourceRows, 48 * 254 - 1);
assert.equal(inlet.points, 254);
assert.equal(inlet.frames.length, 16);
assert.equal(inlet.frameMs, 44.625);
assert.equal(inlet.nominalTiming, false);
assert.equal(inlet.speedUnit, 'mm/s');
assert.deepEqual(inlet.axes, ['x', 'y']);
assert.deepEqual(inlet.components, ['u', 'v', 'w']);
const { xy, frames } = JSON.parse(payload(inlet.payload, 'inlet.json', 'json'));
assert.equal(frames.length, 16);
assert.equal(xy.length, 254);
assert.equal(new Set(xy.map((point) => point.join())).size, 254);
assert.deepEqual(xy[0], [13.28125, 4.6875]);
assert.deepEqual(xy.at(-1), [-13.28125, -6.25]);
assert.equal(inlet.pitchMm, 1.5625);
const rows = Buffer.alloc(8 * 6 * 16 * 254);
let cursor = 0, maxAbsW = 0;
for (const [i, frame] of inlet.frames.entries()) {
  assert.equal(frame.phase, i);
  assert.equal(frame.timeS, (1758625 + i * 44625) / 1e6);
  assert.equal(frames[i].length, 254);
  let sum = 0, peak = 0, sumW = 0;
  for (const [j, v] of frames[i].entries()) {
    const [x, y] = xy[j];
    assert(Number.isInteger((x + 13.28125) / inlet.pitchMm) && Number.isInteger(y / inlet.pitchMm));
    assert.equal(v.length, 3);
    const speed = Math.hypot(...v);
    peak = Math.max(peak, speed);
    sum += speed;
    sumW += v[2];
    maxAbsW = Math.max(maxAbsW, Math.abs(v[2]));
    for (const number of [x, y, frame.timeS, ...v]) cursor = rows.writeDoubleLE(number, cursor);
  }
  near(sum / inlet.points, frame.meanSpeed);
  near(peak, frame.maxSpeed);
  near(sumW / inlet.points, frame.meanW);
}
assert.equal(inlet.maxAbsW, maxAbsW);
assert.equal(cursor, rows.length);
assert.equal(hash(rows), plane.selectedRowsSha256);
assert.equal(hash(rows), '63f23ac8ebe99bec3c10e9389f8ab24d9c438088f90bea077f2ece68c220504e');

assert.equal(volume.record, 'https://doi.org/10.5281/zenodo.23161312');
assert.equal(volume.case, '20');
assert.deepEqual(volume.members.map((m) => m.sha256), [
  '8df6b015c0e2fc3881ff829a16837c56a6905131961a4b26b9443419cada368e',
  'e393975ef877c4b56c4cb96637013c6c8d4c39356318ffc9f7578d535ebd9afe',
]);
assert.deepEqual(volume.maskShape, [98, 98, 68]);
assert.deepEqual(volume.sourceShape, [96, 96, 66, 20]);
assert.equal(volume.trimPerFace, 1);
assert.match(volume.alignment, /unverified/);
assert.equal(volume.sensitivity.testedOffsets, 27);
assert.equal(volume.sensitivity.fullMaskOffsets, 18);
near(volume.sensitivity.peakMeanSpeedRangeCmS[0], 30.0720557133);
near(volume.sensitivity.peakMeanSpeedRangeCmS[1], 33.4907707720);
assert.equal(cmr.points, 10578);
assert.equal(cmr.frames.length, 20);
assert.equal(cmr.nominalTiming, true);
assert.equal(cmr.heartRateBpm, 88);
assert.equal(cmr.frameMs, 60000 / 88 / 20);
assert.equal(cmr.venc, 135);
assert.equal(cmr.speedUnit, 'cm/s');
assert.deepEqual(cmr.components, ['MR_PCA_RL', 'MR_PCA_AP', 'MR_PCA_FH']);
assert.deepEqual(cmr.grid.axes, ['row', 'column', 'slice']);
assert.deepEqual(cmr.grid.shape, [96, 96, 66]);
assert.deepEqual(cmr.grid.step, [2.08333325386047, 2.08333325386047, 2]);
assert.deepEqual(cmr.grid.zero, [0, 0, 0]);
const raw = payload(cmr.payload, 'cmr.f32.gz', 'gzip-f32le');
assert.equal(raw.length, 12 * cmr.points * 21);
const seg = Buffer.alloc(98 * 98 * 68);
let coordinateError = 0, previous = -1;
for (let n = 0; n < cmr.points; n++) {
  const [i, j, k] = cmr.grid.step.map((step, axis) => {
    const mm = raw.readFloatLE(12 * n + 4 * axis);
    const index = Math.round(mm / step);
    assert(index >= 0 && index < cmr.grid.shape[axis]);
    assert.equal(mm, Math.fround(step * index));
    coordinateError = Math.max(coordinateError, Math.abs(mm - step * index));
    return index + 1;
  });
  const pos = (i * 98 + j) * 68 + k;
  assert(pos > previous);
  seg[pos] = 1;
  previous = pos;
}
assert.equal(coordinateError, volume.maxCoordinateErrorMm);
assert.equal(hash(seg), volume.maskSha256);
assert.equal(hash(seg), 'f8bb7931be974ed9153cef889003995333a81f5814cab3b01724d8be1a4ec6a7');

const dictionary = payload(volume.dictionary, 'cmr-values.f64.gz', 'gzip-f64le');
const lookup = new Map();
for (let p = 0; p < dictionary.length; p += 8) {
  const value = dictionary.readDoubleLE(p);
  assert(Number.isFinite(value) && !lookup.has(Math.fround(value)));
  lookup.set(Math.fround(value), value);
}
assert.equal(lookup.size, 1407);
const original = Buffer.alloc(24 * cmr.points * cmr.frames.length);
let componentError = 0, speedError = 0;
for (const [phase, frame] of cmr.frames.entries()) {
  assert.equal(frame.phase, phase);
  assert(!('timeS' in frame || 'meanW' in frame));
  let total = 0, peak = 0;
  for (let n = 0; n < cmr.points; n++) {
    const index = phase * cmr.points + n;
    const pos = 12 * (cmr.points + index);
    const vector = [raw.readFloatLE(pos), raw.readFloatLE(pos + 4), raw.readFloatLE(pos + 8)];
    const source = vector.map((v, axis) => {
      const d = lookup.get(v);
      assert(Number.isFinite(d));
      componentError = Math.max(componentError, Math.abs(v - d));
      original.writeDoubleLE(d, 24 * index + 8 * axis);
      return d;
    });
    const speed = Math.hypot(...vector);
    total += speed;
    peak = Math.max(peak, speed);
    speedError = Math.max(speedError, Math.abs(speed - Math.hypot(...source)));
  }
  near(total / cmr.points, frame.meanSpeed);
  near(peak, frame.maxSpeed);
}
assert.equal(componentError, volume.maxComponentErrorCmS);
near(speedError, volume.maxSpeedErrorCmS, 1e-12);
assert.equal(hash(original), volume.selectedValuesSha256);
assert.equal(hash(original), '5f7b72055a9ea4de20675757b761d437541806311d0ce6e5a91b758a1b067902');
console.log('Verified 4,064 aortic inlet rows, 10,578 ROI voxels, 211,560 CMR vectors and all 36 phase summaries.');
