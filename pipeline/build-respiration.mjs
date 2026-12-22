// npm ci in pipeline/, then node pipeline/build-respiration.mjs from the repo root.
// Keep the published surface topology. All frames use the same physical coordinate system.
import { Document, NodeIO } from '@gltf-transform/core';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { inflateRawSync } from 'node:zlib';

const root = new URL('../', import.meta.url);
const cache = new URL('pipeline/.cache/respiration/', root);
const out = new URL('data/respiration/', root);
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const sourceId = 'psi-lungs';
const source = JSON.parse(fs.readFileSync(new URL('research/sources.json', root))).sources.find(
  (s) => s.id === sourceId,
);
assert(source?.license_verified && source.license === 'CC BY 4.0' && source.version === 'v1.0.0');
const prefix = '4DMRI_moving_lung_meshes-v1.0.0/';
const archive = 'https://zenodo.org/records/5016294/files/' + prefix.slice(0, -1) + '.zip';
// Inclusive byte ranges of complete local ZIP entries from this immutable version.
// Use only ~526 kB of the 687 MB archive. Verify every range before decompression.
const ranges = [
  [682817414, 682819672, 'd179d2a5edac1abab776c0c8e1a7e22c08c5001c171b4fc516a207dbddee15fc'], // README
  [252019449, 252111903, 'b0ad140323fe3dd3c54877f5d4664c5116547d6334688035890f15b38b64aacd'], // EE reference
  [603140054, 603171363, 'f93b4fb3f960fe16dfb97d55a9c72cbb278d7a31d3fb4f710f89ba56140abcf1'], // EI masks
  [197791455, 197984626, 'ef0617adbf2a826d603e1ea6e1195467680b96ef832451b82f0ae1e702d74468'], // left
  [224122477, 224329105, '94e5a5dcb50dbb4d653911147e1dae0178450eb4a9a3bdf940e04624b99aae2a'], // right
].map(([start, end, sha256]) => ({ start, end, sha256 }));

function download({ start, end, sha256 }) {
  const file = new URL(start + '-' + end + '.bin', cache);
  if (fs.existsSync(file)) {
    const local = fs.readFileSync(file);
    if (sha(local) === sha256) return local;
  }
  const bytes = execFileSync('curl', [
    '--fail',
    '--silent',
    '--show-error',
    '--location',
    '--retry',
    '3',
    '--max-time',
    '90',
    '--range',
    start + '-' + end,
    '--max-filesize',
    String(end - start + 1),
    archive,
  ]);
  assert.equal(sha(bytes), sha256, 'Unexpected ZIP bytes at ' + start);
  fs.writeFileSync(file, bytes);
  return bytes;
}

// These pinned ranges have unencrypted local headers, known sizes and no data descriptors.
function readRange(bytes, entries) {
  let i = 0;
  while (i < bytes.length) {
    assert.equal(bytes.readUInt32LE(i), 0x04034b50);
    assert.equal(bytes.readUInt16LE(i + 6), 0);
    const method = bytes.readUInt16LE(i + 8);
    const size = bytes.readUInt32LE(i + 18);
    const unpacked = bytes.readUInt32LE(i + 22);
    const nameLength = bytes.readUInt16LE(i + 26);
    const extraLength = bytes.readUInt16LE(i + 28);
    const name = bytes.toString('utf8', i + 30, i + 30 + nameLength);
    i += 30 + nameLength + extraLength;
    assert([0, 8].includes(method) && !entries.has(name) && name.startsWith(prefix));
    const data = bytes.subarray(i, i + size);
    i += size;
    const result = method === 8 ? inflateRawSync(data) : data;
    assert.equal(result.length, unpacked);
    entries.set(name, result);
  }
  assert.equal(i, bytes.length);
}

fs.mkdirSync(cache, { recursive: true });
const entries = new Map();
for (const range of ranges) readRange(download(range), entries);
const readme = entries.get(prefix + 'README.md').toString();
const fps = 2.25;
const start = 13,
  peak = 18,
  count = 11;
assert(readme.includes('framerate of 2.25 Hz'));
assert(readme.includes('| **MRI4** | 13 | 18 | 1291 | 1446 | 1612 | 1795 |'));

const base = prefix + 'EndExhalation/MRI4/MovingMRmesh/';
const sides = ['Left', 'Right'];
function readSurface(file) {
  const data = entries.get(file);
  const vtk = data.toString('ascii');
  const points = /POINTS (\d+) float\n([\s\S]*?)POLYGONS (\d+) (\d+)\n/.exec(vtk);
  const xyz = points[2].trim().split(/\s+/).map(Number);
  assert(xyz.length === Number(points[1]) * 3 && xyz.every(Number.isFinite));
  const polys = vtk
    .slice(points.index + points[0].length)
    .trim()
    .split(/\s+/)
    .map(Number);
  assert.equal(polys.length, Number(points[3]) * 4);
  assert.equal(polys.length, Number(points[4]));
  const indices = [];
  for (let i = 0; i < polys.length; i += 4) {
    assert.equal(polys[i], 3);
    indices.push(polys[i + 1], polys[i + 2], polys[i + 3]);
  }
  // Moving VTKs append regular interior control points. Only the reference surface
  // vertices appear in faces, in the same order and with the same indices throughout.
  const n = new Set(indices).size;
  assert(n < 65536 && n * 3 <= xyz.length && indices.every((i) => Number.isInteger(i) && i >= 0 && i < n));
  const positions = new Float32Array(3 * n);
  for (let i = 0; i < n * 3; i += 3) {
    positions[i] = xyz[i] / 1000;
    positions[i + 1] = xyz[i + 2] / 1000;
    positions[i + 2] = -xyz[i + 1] / 1000;
  }
  return {
    file,
    inputSha256: sha(data),
    positions,
    indices: Uint16Array.from(indices),
    omitted: xyz.length / 3 - n,
  };
}

// Signed tetrahedral sum of a closed surface. Convert m³ to mL.
function volume(positions, indices) {
  let sum = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = 3 * indices[i],
      b = 3 * indices[i + 1],
      c = 3 * indices[i + 2];
    const p = positions;
    sum +=
      p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) +
      p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) +
      p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  assert(sum > 0);
  return (sum * 1e6) / 6;
}

// Check the two source reference masks against the values in README Table 1.
function reference(state, label, expected) {
  const parts = sides.map((side, i) => {
    const file = prefix + label + '/MRI4/structures/lungs_' + side.toLowerCase() + '.mha';
    const input = entries.get(file);
    const end = input.indexOf('ElementDataFile = LOCAL\n') + 'ElementDataFile = LOCAL\n'.length;
    const header = input.toString('ascii', 0, end);
    for (const line of [
      'TransformMatrix = 1 0 0 0 1 0 0 0 1',
      'ElementSpacing = 3.125 3.125 3.125',
      'DimSize = 160 88 128',
      'ElementType = MET_UCHAR',
      'CompressedData = False',
    ])
      assert(header.includes(line));
    const mask = input.subarray(end);
    assert.equal(mask.length, 160 * 88 * 128);
    let voxels = 0;
    for (const value of mask) {
      if (value === 255) voxels++;
      else assert.equal(value, 0);
    }
    const volumeMl = Math.round((voxels * 3.125 ** 3) / 1000);
    assert.equal(volumeMl, expected[i]);
    return { side, file, inputSha256: sha(input), voxels, volumeMl };
  });
  return { state, parts };
}

const masks = [
  reference(start, 'EndExhalation', [1291, 1446]),
  reference(peak, 'EndInhalation', [1612, 1795]),
];
const topology = sides.map((side) => readSurface(base + 'lungs_' + side.toLowerCase() + '_surface.vtk'));
const initial = [];
function maxMotion(xyz, origin) {
  let distance = 0;
  for (let i = 0; i < xyz.length; i += 3) {
    distance = Math.max(
      distance,
      Math.hypot(xyz[i] - origin[i], xyz[i + 1] - origin[i + 1], xyz[i + 2] - origin[i + 2]),
    );
  }
  return Math.round(distance * 10000) / 10;
}
const io = new NodeIO();
const frames = [];
const buffers = [];
for (let phase = 0; phase < count; phase++) {
  const state = start + phase;
  const doc = new Document(),
    scene = doc.createScene(),
    buffer = doc.createBuffer();
  doc.getRoot().setDefaultScene(scene);
  doc.getRoot().getAsset().copyright = 'Duetschler et al. (2021), CC BY 4.0, doi:10.5281/zenodo.5016294';
  let total = 0;
  const parts = sides.map((side, i) => {
    const key = 'breath-' + side.toLowerCase();
    const input = readSurface(base + side + '/state_' + String(state).padStart(4, '0') + '.vtk');
    const { file, inputSha256, positions, indices, omitted } = input;
    assert.deepEqual(indices, topology[i].indices, file);
    assert.equal(positions.length, topology[i].positions.length);
    if (phase === 0) initial.push(positions);
    const xyz = doc.createAccessor().setBuffer(buffer).setType('VEC3').setArray(positions);
    const tri = doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(indices);
    const primitive = doc.createPrimitive().setAttribute('POSITION', xyz).setIndices(tri);
    const mesh = doc.createMesh().addPrimitive(primitive);
    scene.addChild(doc.createNode(key).setMesh(mesh).setExtras({ name: key }));
    const ml = volume(positions, indices);
    total += ml;
    return {
      key,
      title: side + ' lung',
      labels: [side],
      vertices: positions.length / 3,
      triangles: indices.length / 3,
      volumeMl: Math.round(ml),
      maxDisplacementMm: maxMotion(positions, initial[i]),
      omittedGridPoints: omitted,
      file,
      inputSha256,
    };
  });
  const data = await io.writeBinary(doc);
  const caption =
    state === start
      ? 'End exhalation'
      : state === peak
        ? 'End inhalation'
        : state < peak
          ? 'Inhaling'
          : 'Exhaling';
  frames.push({
    phase,
    state,
    timeMs: Math.round((phase * 1000) / fps),
    caption,
    volumeMl: Math.round(total),
    parts,
    asset: 'respiration/breath-' + phase + '.glb',
    bytes: data.length,
    sha256: sha(data),
  });
  buffers.push(data);
}

const catalog = {
  sources: { [sourceId]: source },
  upstream: {
    record: source.url,
    license: source.license,
    version: source.version,
    archive,
    archiveMd5: 'cf8bd55aa528dbfa511ef6cb28f14bdb',
    ranges,
    paper: 'https://doi.org/10.1002/mp.15591',
    readmeSha256: sha(entries.get(prefix + 'README.md')),
  },
  models: [
    {
      id: 'breath',
      title: 'Lungs',
      source: sourceId,
      subtitle: '4D MRI · Volunteer 4',
      method:
        'One volunteer at 2.25 frames/s. A segmented surface follows motion estimated from 4D MRI. Volumes approximate the enclosed shape. Airflow and gas exchange were not measured here.',
      timing:
        'The loop repeats states 13–23. Times are relative to state 13. Only states 13 and 18 have source phase labels. Other captions follow the direction of volume change.',
      transform:
        'VTK mm to GLB metres (x, z, −y) / 1000, fixed for all states. Left and Right become breath-left and breath-right. Surface triangles retained. Unreferenced interior grid points omitted.',
      measurement:
        'Volume is computed from the moving mesh. The manual reference masks on a 3.125 mm isotropic grid give different volumes. Maximum displacement compares corresponding surface vertices to state 13.',
      fps,
      frameMs: 1000 / fps,
      masks,
      frames,
    },
  ],
};
fs.mkdirSync(out, { recursive: true });
for (const [i, data] of buffers.entries()) fs.writeFileSync(new URL('data/' + frames[i].asset, root), data);
fs.writeFileSync(new URL('data/catalog/respiration.json', root), JSON.stringify(catalog, null, 1) + '\n');
console.log(
  frames.length,
  'MRI-derived lung states,',
  buffers.reduce((n, b) => n + b.length, 0),
  'bytes.',
);
