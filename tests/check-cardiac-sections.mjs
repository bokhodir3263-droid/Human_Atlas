// Reconstruct each complete source grid, including background, then compare
// against hashes of the original NIfTI after retaining labels 1–5.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
const read = (file) => readFileSync(new URL('../' + file, import.meta.url));
const json = (file) => JSON.parse(read(file));
const sha = (b) => createHash('sha256').update(b).digest('hex');
const source = json('data/catalog/specimens.json');
const catalog = json('data/catalog/cardiac-sections.json');
assert.equal(catalog.format, 'duke-label-1');
assert.deepEqual(catalog.source, source.sources['duke-heart']);
assert.deepEqual(
  catalog.source,
  json('research/sources.json').sources.find((s) => s.id === 'duke-heart'),
);
assert.equal(catalog.source.license, 'CC BY');
assert(catalog.source.license_verified);
assert.deepEqual(catalog.input, source.inputs['duke.zip']);
assert.deepEqual(catalog.shape, [392, 512, 512]);
assert.deepEqual(catalog.axes, ['k', 'j', 'i']);
assert.equal(catalog.frames.length, 10);
const model = source.models.find((m) => m.id === 'beat');
assert.equal(catalog.model, model.id);
const [slices, rows, cols] = catalog.shape;
const grid = Buffer.alloc(slices * rows * cols);
const [dx, dy, dz] = catalog.affine.map((row, i) => row[i]);
assert.deepEqual(catalog.displayMm, [
  [-dx, 0, 0, (dx * cols) / 2],
  [0, 0, dz, (-dz * slices) / 2],
  [0, dy, 0, (-dy * rows) / 2],
  [0, 0, 0, 1],
]);
let total = 0;
for (const [idx, frame] of catalog.frames.entries()) {
  const original = model.frames[idx];
  assert.deepEqual(original.affine, catalog.affine);
  assert.equal(frame.phase, 10 * idx);
  assert.equal(frame.phase, original.phase);
  assert.equal(frame.sourceFile, original.file);
  assert.equal(frame.inputSha256, original.inputSha256);
  assert.equal(frame.geometrySha256, original.sha256);
  assert.equal(frame.nativeGeometrySha256, original.native.sha256);
  assert.equal(frame.file, 'cardiac-sections/pm0027-' + frame.phase + '.gz');
  const file = read('data/' + frame.file);
  assert.equal(file.length, frame.bytes);
  assert.equal(sha(file), frame.sha256);
  const raw = gunzipSync(file);
  assert.equal(raw.length, frame.rawBytes);
  assert.equal(frame.parts.length, 5);
  grid.fill(0);
  let offset = 0;
  for (const [i, part] of frame.parts.entries()) {
    const {
      key,
      runs,
      voxels,
      origin: [s0, r0, c0],
      size: [ns, nr, nc],
    } = part;
    for (const p of [original.parts[i], original.native.parts[i]])
      for (const field of ['key', 'labels', 'voxels']) assert.deepEqual(part[field], p[field]);
    assert.deepEqual(part.labels, [i + 1]);
    assert(s0 + ns <= slices && r0 + nr <= rows && c0 + nc <= cols);
    let at = 0,
      count = 0;
    for (let j = 0; j < runs; j++) {
      at += raw.readUInt32LE(offset + 4 * j);
      const length = raw.readUInt16LE(offset + 4 * runs + 2 * j);
      const c = at % cols,
        s = Math.floor(at / (rows * cols)),
        r = Math.floor(at / cols) % rows;
      assert(
        length > 0 && c >= c0 && c + length <= c0 + nc && r >= r0 && r < r0 + nr && s >= s0 && s < s0 + ns,
        key,
      );
      for (let pos = at; pos < at + length; pos++) {
        if (grid[pos]) assert.fail('Overlapping Duke labels at ' + pos);
        grid[pos] = i + 1;
      }
      count += length;
    }
    assert.equal(count, voxels);
    total += count;
    offset += 6 * runs;
  }
  assert.equal(offset, raw.length);
  assert.equal(sha(grid), frame.gridSha256);
}
console.log(catalog.frames.length + ' Duke full label grids checked across ' + total + ' retained voxels');
