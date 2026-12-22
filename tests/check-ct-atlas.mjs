import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkVolume } from './check-ct-atlas-volume.mjs';

const read = (name) => fs.readFileSync(new URL('../' + name, import.meta.url));
const cat = JSON.parse(read('data/catalog/ct-atlas.json'));
const [model] = cat.models;
const upstream = cat.upstream;
assert.equal(model.id, 'ct-atlas');
assert.equal(model.source, 'totalsegmentator');
assert.deepEqual(
  cat.sources[model.source],
  JSON.parse(read('research/sources.json')).sources.find((s) => s.id === model.source),
);
assert.equal(upstream.case, 's1111');
assert.equal(upstream.version, '2.0.1');
assert.equal(upstream.license, 'CC BY 4.0');
assert.equal(upstream.record, 'https://zenodo.org/records/10047292');
assert.equal(upstream.archive.sha256, 'f98542be74d553000235131ee42d613b7059e6115e547f0033fb9d2025400ed5');
assert.equal(upstream.sha256, 'd95e08cc619b845a46002ca4c761e6121cf6e727cab7366f07a08a92f7fce518');
assert.equal(upstream.comparison.exactVoxelAndAffineMatch, true);
assert.equal(upstream.units, 'unknown');
assert.match(upstream.ethics, /waiver/);
assert.deepEqual(upstream.affine, [
  [1.5, 0, 0, -162.662109375],
  [0, 1.5, 0, -25.162109375],
  [0, 0, 1.5, 51],
  [0, 0, 0, 1],
]);
assert.deepEqual(model.grid, {
  shape: [419, 231, 231],
  zero: { x: -172.5, y: -313.5, z: -172.5 },
  step: { x: 1.5, y: 1.5, z: 1.5 },
});
assert.equal(model.voxelMm3, 1.5 ** 3);
assert.equal(model.parts.length, 109);
assert.equal(model.parts.filter((p) => p.touchesEdge).length, 20);
const labels = [...model.parts, ...model.emptyLabels];
assert.equal(new Set(labels.map((p) => p.labels[0])).size, 117);
assert.deepEqual(
  new Set(model.emptyLabels.map((p) => p.labels[0])),
  new Set([
    'brain',
    'skull',
    'kidney_cyst_left',
    'kidney_cyst_right',
    'vertebrae_C4',
    'vertebrae_C3',
    'vertebrae_C2',
    'vertebrae_C1',
  ]),
);
for (const p of labels) {
  assert.match(p.inputSha256, /^[0-9a-f]{64}$/);
  assert.equal(p.file, 's1111/segmentations/' + p.labels[0] + '.nii.gz');
}
for (const name of [
  'adrenal_gland_left',
  'adrenal_gland_right',
  'pancreas',
  'gallbladder',
  'stomach',
  'duodenum',
  'small_bowel',
  'colon',
  'kidney_left',
  'kidney_right',
  'liver',
  'spleen',
  'urinary_bladder',
]) {
  assert(model.parts.some((p) => p.labels[0] === name && !p.touchesEdge));
}
const trace = model.parts.find((p) => p.labels[0] === 'vertebrae_C5');
assert.equal(trace.voxels, 1);
assert.match(trace.title, /1 voxel/);
assert.match(trace.caveat, /unavailable/);
assert.deepEqual(model.image.shape, [406, 231, 231]);
for (const part of model.parts)
  assert.equal(part.key, 'ct-atlas-' + part.labels[0].toLowerCase().replaceAll('_', '-'));
const { vertices, triangles, pixels, matched } = await checkVolume(cat, 'ctSha256');
assert.equal(vertices, 1420628);
assert.equal(triangles, 2842148);
assert.equal(pixels, 4487345);
assert.equal(matched, 4424858);
console.log(
  'Torso CT checked · 109 surfaces,',
  vertices,
  'vertex samples,',
  matched,
  'matching CT context pixels',
);
