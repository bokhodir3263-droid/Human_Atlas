// Offline verification with the same vendored Draco decoder the browser uses.
// Neither the source CT files nor the pipeline packages are required.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import createDraco from '../app/vendor/three/draco/draco_wasm_wrapper.js';
import { modelTree, specimenItems } from '../app/js/organ-index.mjs';

const read = (name) => fs.readFileSync(new URL('../' + name, import.meta.url));
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const cat = JSON.parse(read('data/catalog/breath-images.json'));
const [model] = cat.models;
const pins = read(cat.upstream.files);
assert.equal(sha(pins), cat.upstream.inputSha256);
const manifest = JSON.parse(pins);
assert.equal(manifest.study, cat.upstream.study);
assert.deepEqual(
  cat.sources[model.source],
  JSON.parse(read('research/sources.json')).sources.find((s) => s.id === model.source),
);
assert.equal(cat.upstream.license, 'CC BY 3.0');
assert.match(
  cat.upstream.citation,
  /The Cancer Imaging Archive. https:\/\/doi.org\/10.7937\/K9\/TCIA.2016.ELN8YGLE/,
);
assert.match(model.method, /lung cancer/i);
assert.match(model.timing, /illustrative/);
assert.deepEqual(cat.upstream.affineMm, [
  [0.9766, 0, 0, -269.7],
  [0, 0.9766, 0, -267.118],
  [0, 0, 3, -262.5],
  [0, 0, 0, 1],
]);
assert.deepEqual(model.grid, {
  shape: [142, 512, 512],
  zero: { x: -269.7, y: -262.5, z: -231.9246 },
  step: { x: 0.9766, y: 3, z: 0.9766 },
});
assert.equal(model.voxelMm3, 0.9766 * 0.9766 * 3);
const items = specimenItems(cat);
const keys = ['left', 'right', 'heart', 'trachea', 'esophagus', 'tumor'].map((k) => 'ct-breath-' + k);
const names = ['LLung', 'RLung', 'Heart', 'Trachea', 'Esophagus', 'Tumor'];
assert.equal(items[0].route, '#/organ/ct-breath');
assert.deepEqual([...modelTree(items, items[0]).leaves.keys()], keys);
for (const [i, key] of keys.entries()) assert.equal(items[1 + i].route, items[0].route + '/' + key);
assert.deepEqual(
  model.frames.map((f) => f.volumeMl),
  [5052, 4881, 4606, 4424, 4304, 4216, 4243, 4408, 4646, 4939],
);
const draco = await createDraco({ wasmBinary: read('app/vendor/three/draco/draco_decoder.wasm') });
const linear = Uint16Array.from({ length: 256 }, (_, i) => {
  const x = i / 255;
  return Math.round((x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4) * 65535);
});

function asset(meta) {
  const bytes = read('data/' + (meta.file || meta.asset));
  assert.equal(bytes.length, meta.bytes);
  assert.equal(sha(bytes), meta.sha256);
  if (meta.rawBytes === undefined) return bytes;
  const raw = gunzipSync(bytes);
  assert.equal(raw.length, meta.rawBytes);
  assert.equal(sha(raw), meta.rawSha256);
  return raw;
}

function glb(frame) {
  const bytes = asset(frame);
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const end = 20 + bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.toString('utf8', 20, end));
  assert.deepEqual(
    doc.nodes.map((n) => n.name),
    keys,
  );
  assert.match(doc.asset.copyright, /CC BY 3.0/);
  return (i) => {
    const node = doc.nodes[i];
    assert.equal(node.extras.name, keys[i]);
    assert(!node.rotation && !node.translation && !node.scale && !node.matrix);
    const [p] = doc.meshes[node.mesh].primitives;
    assert.equal(p.mode, 4);
    const color = doc.accessors[p.attributes.COLOR_0];
    assert(color.normalized && color.componentType === 5123 && color.type === 'VEC3');
    const ext = p.extensions.KHR_draco_mesh_compression;
    const v = doc.bufferViews[ext.bufferView];
    const input = new Int8Array(bytes.buffer, bytes.byteOffset + end + 8 + (v.byteOffset || 0), v.byteLength);
    const decoder = new draco.Decoder(),
      mesh = new draco.Mesh();
    try {
      assert(decoder.DecodeArrayToMesh(input, input.length, mesh).ok());
      assert.equal(mesh.num_points(), frame.parts[i].vertices);
      assert.equal(mesh.num_faces(), frame.parts[i].triangles);
      function values(id, Type, format) {
        const attr = decoder.GetAttributeByUniqueId(mesh, id);
        assert.equal(attr.num_components(), 3);
        const n = mesh.num_points() * 3,
          size = n * Type.BYTES_PER_ELEMENT,
          ptr = draco._malloc(size);
        try {
          assert(decoder.GetAttributeDataArrayForAllPoints(mesh, attr, format, size, ptr));
          return new Type(draco.HEAPF32.buffer, ptr, n).slice();
        } finally {
          draco._free(ptr);
        }
      }
      return {
        xyz: values(ext.attributes.POSITION, Float32Array, draco.DT_FLOAT32),
        rgb: values(ext.attributes.COLOR_0, Uint16Array, draco.DT_UINT16),
      };
    } finally {
      draco.destroy(mesh);
      draco.destroy(decoder);
    }
  };
}

// Each decoded surface vertex must be on the CT half-grid, next to the
// source region. Resolve ties between labelled corners in source order.
function checkVertices({ xyz, rgb }, mask, part) {
  const [s0, r0, c0] = part.origin;
  const [, rows, cols] = part.size;
  const { zero, step } = model.grid;
  function coord(metres, origin, spacing, offset) {
    const v = (metres * 1000 - origin) / spacing - offset;
    const snapped = Math.round(v * 2) / 2;
    assert(Math.abs(v - snapped) * spacing < 0.002);
    return snapped;
  }
  let min = 65536,
    max = -1;
  for (let j = 0; j < xyz.length; j += 3) {
    const x = coord(xyz[j], zero.x, step.x, c0);
    const y = coord(xyz[j + 1], zero.y, step.y, s0);
    const z = coord(xyz[j + 2], zero.z, step.z, r0);
    let sample = -1;
    for (let s = Math.floor(y); s <= Math.ceil(y) && sample < 0; s++)
      for (let r = Math.floor(z); r <= Math.ceil(z) && sample < 0; r++)
        for (let c = Math.floor(x); c <= Math.ceil(x) && sample < 0; c++)
          sample = mask[((s + 1) * (rows + 2) + r + 1) * (cols + 2) + c + 1];
    assert(sample >= 0 && rgb[j] === linear[sample] && rgb[j + 1] === rgb[j] && rgb[j + 2] === rgb[j]);
    min = Math.min(min, sample);
    max = Math.max(max, sample);
  }
  assert(max - min > 20);
}

const used = new Set();
let vertices = 0,
  voxels = 0,
  matched = 0;
const [S, R, C] = model.grid.shape;
const coverage = new Uint8Array(S * R * C);
for (const [i, f] of model.frames.entries()) {
  const pin = manifest.phases[i];
  assert.equal(f.phase, i);
  assert.equal(f.percent, 10 * i);
  assert.equal(f.percent, pin.percent);
  assert.equal(f.ctSeries, pin.ct);
  assert.equal(f.rtSeries, pin.rt);
  assert.equal(pin.ctSha256.length, S);
  for (const digest of [...pin.ctSha256, pin.rtSha256]) {
    assert.match(digest, /^[a-f0-9]{64}$/);
    assert(!used.has(digest));
    used.add(digest);
  }
  const decode = glb(f);
  const ct = asset(f.sections),
    image = asset(f.image);
  assert.deepEqual(f.image.origin, [6, 99, 75]);
  assert.deepEqual(f.image.shape, [122, 100, 132]);
  assert.deepEqual(f.image.stride, [1, 3, 3]);
  assert.equal(image.length, 122 * 100 * 132);
  coverage.fill(0);
  let offset = 0,
    overlap = 0;
  assert.deepEqual(
    f.sections.parts.map((p) => p.key),
    keys,
  );
  assert.deepEqual(
    f.parts.map((p) => p.key),
    keys,
  );
  for (const [j, p] of f.sections.parts.entries()) {
    const part = f.parts[j];
    assert.deepEqual(part.labels, [names[j] + '_c' + String(f.percent).padStart(2, '0')]);
    assert.equal(part.generationAlgorithm, 'SEMIAUTOMATIC');
    assert.equal(part.touchesEdge, j === 3);
    assert.equal(part.voxels, p.voxels);
    assert.equal(part.volumeMl, Math.round((p.voxels * model.voxelMm3) / 100) / 10);
    const [s0, r0, c0] = p.origin,
      [ns, nr, nc] = p.size;
    assert(s0 >= 0 && r0 >= 0 && c0 >= 0 && s0 + ns <= S && r0 + nr <= R && c0 + nc <= C);
    const gray = ct.subarray(offset + 6 * p.runs, offset + 6 * p.runs + p.voxels);
    assert.equal(sha(gray), p.ctSha256);
    const mask = new Int16Array((ns + 2) * (nr + 2) * (nc + 2)).fill(-1);
    let at = 0,
      last = 0,
      k = 0,
      columnSum = 0,
      hits = 0;
    for (let q = 0; q < p.runs; q++) {
      at += ct.readUInt32LE(offset + 4 * q);
      const count = ct.readUInt16LE(offset + 4 * p.runs + 2 * q);
      const c = at % C,
        r = Math.floor(at / C) % R,
        s = Math.floor(at / (R * C));
      assert(
        at >= last &&
          count > 0 &&
          c >= c0 &&
          c + count <= c0 + nc &&
          r >= r0 &&
          r < r0 + nr &&
          s >= s0 &&
          s < s0 + ns,
      );
      last = at + count;
      columnSum += count * (c + (count - 1) / 2);
      const base = ((s - s0 + 1) * (nr + 2) + r - r0 + 1) * (nc + 2) + c - c0 + 1;
      for (let x = 0; x < count; x++) {
        const value = gray[k++];
        mask[base + x] = value;
        if (coverage[at + x]++ === 1) overlap++;
        // Every context pixel coincident with a region voxel is the same measurement.
        if (
          s < 6 ||
          s > 127 ||
          r < 99 ||
          r > 396 ||
          (r - 99) % 3 ||
          c + x < 75 ||
          c + x > 468 ||
          (c + x - 75) % 3
        )
          continue;
        const index = ((s - 6) * 100 + (r - 99) / 3) * 132 + (c + x - 75) / 3;
        assert.equal(image[index], value);
        hits++;
      }
    }
    assert.equal(k, p.voxels);
    if (j < 2) {
      const meanX = model.grid.zero.x + model.grid.step.x * columnSum / k;
      assert(j === 0 ? meanX > 0 : meanX < 0);
      assert.equal(overlap, 0, 'The two lung regions must be disjoint for this volume calculation.');
    }
    assert(hits > p.voxels * 0.05);
    checkVertices(decode(j), mask, p);
    vertices += part.vertices;
    voxels += k;
    matched += hits;
    offset += 6 * p.runs + p.voxels;
  }
  assert.equal(offset, ct.length);
  assert.equal(overlap, f.overlappingVoxels);
  assert.equal(f.volumeMl, Math.round(((f.parts[0].voxels + f.parts[1].voxels) * model.voxelMm3) / 1000));
}
assert.equal(used.size, 1430);
assert.equal(vertices, 2891056);
assert.equal(voxels, 20301000);
assert.equal(matched, 2251774);
console.log(
  '4D-Lung verified · 60 textured surfaces,',
  vertices,
  'vertices,',
  matched,
  'matching context samples',
);
