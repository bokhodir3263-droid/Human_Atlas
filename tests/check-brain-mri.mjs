// Validate all packaged MRI samples in the browser format and in the native
// left/inferior/anterior ordering of the independently checked MGH payloads.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { checkVolume } from './check-ct-atlas-volume.mjs';

const read = (name) => JSON.parse(fs.readFileSync(new URL('../' + name, import.meta.url)));
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const cat = read('data/catalog/brain-mri.json');
const [model] = cat.models;
const { upstream } = cat;
assert.equal(model.id, 'brain-mri');
assert.equal(model.source, 'chuv-brain');
assert.deepEqual(
  cat.sources[model.source],
  read('research/sources.json').sources.find((s) => s.id === model.source),
);
assert.equal(upstream.case, 'sub-01_ses-01');
assert.equal(upstream.license, 'CC BY 4.0');
assert.equal(upstream.version, '2.1');
assert.equal(upstream.record, 'https://zenodo.org/records/5790821');
assert.equal(upstream.archive.sha256, 'a11f85b26b3737db2492292ec951156d7695a78ef8e7cffddd93a45d70bec02d');
assert.equal(upstream.archive.md5, '92fae82be027845d5da61f4329877cf6');
assert.equal(upstream.sha256, '5b265b066edebea4545ec35f37467514bcbad6e043f7c29a4ff1829eb85130b0');
assert.equal(upstream.file, 'freesurfer/sub-01_ses-01/mri/brain.mgz');
assert.equal(upstream.labelFile, 'freesurfer/sub-01_ses-01/mri/aparc.a2009s+aseg.mgz');
assert.equal(upstream.inputs.length, 5);
const labelHash = 'a7b65c8e0075bf6fd64dc5a8f827c8d974165a5b4cdf74b15f8f9b2848735070';
assert.equal(upstream.inputs.find((x) => x.file === upstream.labelFile).sha256, labelHash);
assert.equal(upstream.inputs.find((x) => x.file === upstream.file).sha256, upstream.sha256);
assert.match(upstream.software, /v6\.0\.1/);
assert.equal(upstream.units, 'mm');
assert.equal(upstream.axes, 'LIA');
assert.deepEqual(upstream.affine, [
  [-1.0000001192092896, 2.3283064365386963e-10, 0, 130.64710998535156],
  [-8.149072527885437e-10, 0, 1, -108.98052978515625],
  [2.3283064365386963e-10, -1, 2.9802322387695312e-8, 120.77413177490234],
  [0, 0, 0, 1],
]);
assert.deepEqual(model.grid, {
  shape: [256, 256, 256],
  zero: { x: -127.5, y: -127.5, z: -127.5 },
  step: { x: 1, y: 1, z: 1 },
});
assert.equal(model.voxelMm3, 1);
assert.equal(model.overlappingVoxels, 0);
assert.equal(model.image.maskedOnly, true);
assert.deepEqual(model.image.shape, model.grid.shape);
assert.equal(model.image.rawSha256, '2f588ff53e3245be7df1031acf133076564a6f89a4efca0329c3dff8f88a21e2');
assert.equal(model.sections.rawSha256, '6c7ed489472d9d8b475a61d2f36bf664afc95b5c861d7b05746038aee88c4f7c');
assert.match(model.method, /automatically/);
assert.match(model.measurement, /arbitrary MRI/);
assert.equal(model.parts.length, 193);
const byID = new Map(model.parts.map((p) => [p.labelId, p]));
assert.equal(byID.size, 193);
const noncortical = [
  2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 24, 26, 28, 30, 31, 41, 42, 43, 44, 46, 47, 49, 50,
  51, 52, 53, 54, 58, 60, 62, 63, 77, 85, 251, 252, 253, 254, 255, 1000, 2000,
];
assert.equal(noncortical.length, 45);
for (const id of noncortical) assert(byID.has(id));
for (let index = 1; index <= 75; index++) {
  if (index === 42) continue; // FreeSurfer medial wall has no voxel labels here.
  const left = byID.get(11100 + index),
    right = byID.get(12100 + index);
  assert.equal(left.ctabIndex, index);
  assert.equal(right.ctabIndex, index);
  assert.equal(left.side, 'left');
  assert.equal(right.side, 'right');
  assert.equal(left.group, 'Left cortex');
  assert.equal(right.group, 'Right cortex');
  assert.equal(left.title.slice(5), right.title.slice(6));
  assert.deepEqual(left.labels, right.labels);
}
assert.equal(byID.get(11129).key, 'brain-mri-left-precentral-gyrus');
assert.equal(byID.get(12143).key, 'brain-mri-right-occipital-pole');
assert.equal(byID.get(11146).key, 'brain-mri-left-central-sulcus');
assert.equal(byID.get(12175).labels[0], 'S_temporal_transverse');
assert.equal(byID.get(17).key, 'brain-mri-left-hippocampus');
assert.equal(byID.get(54).key, 'brain-mri-right-amygdala');
assert.equal(byID.get(16).key, 'brain-mri-brainstem');
assert.equal(byID.get(30).voxels, 10);
assert.equal(byID.get(62).voxels, 4);
assert.equal(model.parts.filter((p) => p.components26 > 1).length, 75);
assert.equal(model.parts.filter((p) => p.voxels < 100).length, 5);
for (const p of model.parts) {
  assert(!p.touchesEdge);
  assert.equal(p.file, upstream.labelFile);
  assert.equal(p.inputSha256, labelHash);
  if (p.voxels < 100) assert(p.title.includes(p.voxels + ' voxels') && p.caveat);
  if (p.group === 'Other labels') assert(p.caveat);
}

// FreeSurfer MGH data start after a 284-byte header. There are 256^3
// big-endian int32 labels and 256^3 uint8 MRI samples, first index fastest.
const native = Buffer.alloc(256 ** 3 * 4),
  grayscale = Buffer.alloc(256 ** 3);
function voxel(part, s, r, c, value) {
  const at = c + 256 * (255 - s + 256 * r);
  native.writeInt32BE(part.labelId, at * 4);
  grayscale[at] = value;
  assert(value >= 12 && value <= 144);
}
const { vertices, triangles, pixels, matched, covered, image } = await checkVolume(
  cat,
  'intensitySha256',
  voxel,
);
assert.equal(vertices, 1249100);
assert.equal(triangles, 2514224);
assert.equal(pixels, 1494006);
assert.equal(matched, pixels);
// Independently sampled from the two raw MGH byte streams in native order.
// The grayscale reference explicitly zeros every voxel with source label 0.
assert.equal(sha(native), 'e956763f6cf37aefeb44f9c2d51ab6c53e6947257c5824047e560a27e9048d9e');
assert.equal(sha(grayscale), '80382fa0b5bd6bafc38fef0c2621f590dacb2b56177d22635275d873a0a506dd');
for (let i = 0; i < image.length; i++) assert(covered[i] === (image[i] > 0 ? 1 : 0));
console.log(
  'Brain MRI checked · 193 labels,',
  vertices,
  'vertex samples,',
  pixels,
  'intracranial voxels in source order',
);
