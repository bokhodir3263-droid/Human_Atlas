// Use the offline browser decoder. No downloaded scans or pipeline dependencies needed.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import createDraco from '../app/vendor/three/draco/draco_wasm_wrapper.js';
import { modelTree, specimenItems } from '../app/js/organ-index.mjs';

const read = (name) => fs.readFileSync(new URL('../' + name, import.meta.url));
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

// The CT and MRI studies have different sources and native orientations, but
// use the same atlas-side coordinate, mesh, section and grayscale formats.
export async function checkVolume(cat, sampleDigest, onSample) {
  const [model] = cat.models;
  const keys = model.parts.map((p) => p.key);
  const items = specimenItems(cat);
  assert.equal(items[0].route, '#/organ/' + model.id);
  assert.deepEqual(new Set(modelTree(items, items[0]).leaves.keys()), new Set(keys));
  for (const key of keys)
    assert(items.some((i) => i.route === '#/organ/' + model.id + '/' + key && i.parts.length === 1));
  const draco = await createDraco({ wasmBinary: read('app/vendor/three/draco/draco_decoder.wasm') });
  const linear = Uint16Array.from({ length: 256 }, (_, i) => {
    const x = i / 255;
    return Math.round((x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4) * 65535);
  });

  function asset(meta) {
    const bytes = read('data/' + (meta.asset || meta.file));
    assert.equal(bytes.length, meta.bytes);
    assert.equal(sha(bytes), meta.sha256);
    if (meta.rawBytes === undefined) return bytes;
    const raw = gunzipSync(bytes);
    assert.equal(raw.length, meta.rawBytes);
    assert.equal(sha(raw), meta.rawSha256);
    return raw;
  }

  function glb(part) {
    const bytes = asset(part);
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    const end = 20 + bytes.readUInt32LE(12);
    const doc = JSON.parse(bytes.toString('utf8', 20, end));
    assert.deepEqual(
      doc.nodes.map((n) => n.name),
      [part.key],
    );
    assert.match(doc.asset.copyright, /CC BY 4.0/);

    const node = doc.nodes[0];
    assert.equal(node.extras.name, part.key);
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
      assert.equal(mesh.num_points(), part.vertices);
      assert.equal(mesh.num_faces(), part.triangles);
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
  }

  // Each decoded surface vertex must be on the image half-grid, next to the
  // source region. Resolve ties between labelled corners in source order.
  function checkVertices({ xyz, rgb }, mask, part) {
    const [s0, r0, c0] = part.origin;
    const [, rows, cols] = part.size;
    const { zero, step } = model.grid;
    function coord(metres, origin, spacing, offset) {
      const v = (metres * 1000 - origin) / spacing - offset;
      const snapped = Math.round(v * 2) / 2;
      assert(Math.abs(v - snapped) * spacing < 0.003);
      return snapped;
    }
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
    }
  }

  const gray = asset(model.sections),
    image = asset(model.image);

  assert.deepEqual(model.image.origin, [0, 0, 0]);
  assert.deepEqual(model.image.stride, [1, 1, 1]);
  const [depth, rows, cols] = model.image.shape;
  assert.equal(image.length, depth * rows * cols);
  assert(depth <= model.grid.shape[0]);
  assert.deepEqual([rows, cols], model.grid.shape.slice(1));
  assert.deepEqual(
    model.sections.parts.map((p) => p.key),
    keys,
  );
  const [S, R, C] = model.grid.shape;
  const covered = new Uint8Array(S * R * C);
  const assets = new Set();
  let offset = 0,
    overlap = 0,
    vertices = 0,
    triangles = 0,
    pixels = 0,
    matched = 0;
  for (const [i, entry] of model.sections.parts.entries()) {
    const part = model.parts[i];
    assert(part.title && part.group && part.key.startsWith(model.id + '-'));
    assert.equal(part.asset, model.id + '/' + part.key.slice(model.id.length + 1) + '.glb');
    assert(!assets.has(part.asset));
    assets.add(part.asset);
    assert.equal(entry.geometrySha256, part.sha256);
    assert.equal(entry.voxels, part.voxels);
    assert.equal(part.volumeMl, +((part.voxels * model.voxelMm3) / 1000).toFixed(6));
    const [s0, r0, c0] = entry.origin,
      [ns, nr, nc] = entry.size;
    assert(s0 >= 0 && r0 >= 0 && c0 >= 0 && s0 + ns <= S && r0 + nr <= R && c0 + nc <= C);
    assert.equal(
      part.touchesEdge,
      s0 === 0 || r0 === 0 || c0 === 0 || s0 + ns === S || r0 + nr === R || c0 + nc === C,
    );
    assert.equal(part.edgeFaces.length > 0, part.touchesEdge);
    if (part.touchesEdge) assert(part.caveat);
    const count = entry.runs;
    const block = gray.subarray(offset, offset + count * 6 + entry.voxels);
    const samples = block.subarray(count * 6);
    assert.equal(sha(block), entry.sha256);
    assert.equal(sha(samples), entry[sampleDigest]);
    const mask = new Int16Array((ns + 2) * (nr + 2) * (nc + 2)).fill(-1);
    let k = 0,
      at = 0,
      end = 0,
      columnSum = 0;
    for (let j = 0; j < count; j++) {
      at += block.readUInt32LE(j * 4);
      const length = block.readUInt16LE(count * 4 + j * 2);
      const c = at % C,
        r = Math.floor(at / C) % R,
        s = Math.floor(at / (R * C));
      assert(
        at >= end &&
          length > 0 &&
          c >= c0 &&
          c + length <= c0 + nc &&
          r >= r0 &&
          r < r0 + nr &&
          s >= s0 &&
          s < s0 + ns,
      );
      end = at + length;
      const base = ((s - s0 + 1) * (nr + 2) + r - r0 + 1) * (nc + 2) + c - c0 + 1;
      for (let x = 0; x < length; x++) {
        const sample = samples[k++];
        if (onSample) onSample(part, s, r, c + x, sample);
        columnSum += c + x;
        mask[base + x] = sample;
        if (covered[at + x]++ === 1) overlap++;
        if (at + x < image.length) {
          assert.equal(sample, image[at + x]);
          matched++;
        }
      }
    }
    assert.equal(k, part.voxels);
    const side = part.side || part.labels[0].match(/_(left|right)(?:_|$)/)?.[1];
    if (side) assert.equal(columnSum / k > (C - 1) / 2, side === 'left', part.key);
    checkVertices(glb(part), mask, entry);
    vertices += part.vertices;
    triangles += part.triangles;
    pixels += k;
    offset += block.length;
  }
  assert.equal(offset, gray.length);
  assert.equal(overlap, model.overlappingVoxels);
  return { vertices, triangles, pixels, matched, covered, image };
}
