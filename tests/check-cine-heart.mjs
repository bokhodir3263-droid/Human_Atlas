// Offline. Recover the original NIfTI voxel order and verify every sampled
// surface colour against the measured image and the corresponding label.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { specimenItems, modelTree } from '../app/js/organ-index.mjs';

const read = (name) => readFileSync(new URL('../' + name, import.meta.url));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const catalog = JSON.parse(read('data/catalog/cine-heart.json'));
const [m] = catalog.models;
const { upstream } = catalog;
const source = JSON.parse(read('research/sources.json')).sources.find((s) => s.id === 'cine-heart');
assert.deepEqual(catalog.sources[m.source], source);
assert(source.license_verified && source.license === 'CC BY 4.0');
assert.equal(upstream.record, 'https://doi.org/10.5281/zenodo.13645121');
assert.equal(upstream.record, source.url);
assert.equal(upstream.paper, 'https://doi.org/10.1109/TMI.2025.3526364');
assert.deepEqual(upstream.ranges, [
  { start: 0, end: 3720662, sha256: '729f0d76f60b42831d90b9c2cc2b15525d7332b7d88eaa9dd2f510ea7c8ba362' },
]);
assert.equal(upstream.case, 'HLTH01');
assert.equal(upstream.label, 1);
assert.deepEqual(upstream.sourceShape, [96, 96, 36]);
const items = specimenItems(catalog);
assert.equal(items[0].route, '#/organ/cine-heart');
assert.deepEqual([...modelTree(items, items[0]).leaves.keys()], ['cine-la']);
assert.equal(m.frames.length, 20);
assert.equal(m.frameMs, 110);
assert.deepEqual(m.grid.shape, [36, 96, 96]);
assert.deepEqual(m.grid.axes, ['k', '95-j', 'i']);
assert.equal(m.grid.units, 'mm');
const [slices, rows, cols] = m.grid.shape;
const size = slices * rows * cols;
const step = Math.fround(1.72);
assert.deepEqual(upstream.niftiAffineMm, [
  [-step, 0, 0, 8],
  [0, -step, 0, -0],
  [0, 0, 2, 6],
  [0, 0, 0, 1],
]);
assert.deepEqual(m.grid.step, { x: step, y: 2, z: step });
assert.deepEqual(m.grid.zero, { x: -47.5 * step, y: -35, z: -47.5 * step });
assert(Math.abs(m.voxelMm3 - step * step * 2) < 1e-12);
assert.equal(m.imageValues.length, 252);
assert(m.imageValues.every((v, i, a) => Number.isFinite(v) && v >= 0 && v <= 1 && (!i || v > a[i - 1])));
assert.equal(m.displayWindow.black, 0);
assert.equal(m.displayWindow.upperPercentile, 99.5);
assert.deepEqual(
  m.imageGray,
  m.imageValues.map((v) => Math.round(255 * Math.min(1, v / m.displayWindow.white))),
);
const counts = [
  7648, 8999, 9681, 10645, 11641, 13499, 15066, 16114, 16389, 14541, 11915, 9995, 9639, 9859, 10309, 10427,
  10098, 9548, 7923, 7466,
];
const distribution = new Uint32Array(m.imageValues.length);
let vertices = 0,
  triangles = 0,
  voxels = 0;

function file(meta) {
  const b = read('data/' + (meta.file || meta.asset));
  assert.equal(b.length, meta.bytes);
  assert.equal(hash(b), meta.sha256);
  if (meta.rawBytes === undefined) return b;
  const raw = gunzipSync(b);
  assert.equal(raw.length, meta.rawBytes);
  assert.equal(hash(raw), meta.rawSha256);
  return raw;
}

function recover(frame) {
  const codes = file(frame.image);
  const packed = file(frame.sections);
  const [p] = frame.sections.parts;
  const {
    runs,
    origin: [s0, r0, c0],
    size: [ns, nr, nc],
  } = p;
  assert.equal(p.key, 'cine-la');
  assert.deepEqual(p.labels, [1]);
  assert.equal(p.voxels, counts[frame.phase]);
  assert.equal(codes.length, size);
  assert.equal(packed.length, runs * 6 + p.voxels);
  assert.equal(hash(packed.subarray(6 * runs)), p.graySha256);
  const label = Buffer.alloc(size);
  let address = 0,
    end = 0,
    n = 0;
  for (let j = 0; j < runs; j++) {
    address += packed.readUInt32LE(4 * j);
    const length = packed.readUInt16LE(runs * 4 + j * 2);
    const s = Math.floor(address / (rows * cols)),
      r = Math.floor(address / cols) % rows,
      c = address % cols;
    assert(address >= end && length > 0);
    assert(s >= s0 && s < s0 + ns && r >= r0 && r < r0 + nr && c >= c0 && c + length <= c0 + nc);
    assert(s > 0 && s < slices - 1 && r > 0 && r < rows - 1 && c > 0 && c + length < cols);
    end = address + length;
    for (let k = address; k < end; k++) {
      label[k] = 1;
      assert.equal(packed[runs * 6 + n++], m.imageGray[codes[k]]);
    }
  }
  assert.equal(n, p.voxels);
  voxels += n;
  const original = Buffer.alloc(size * 8),
    binary = Buffer.alloc(size);
  // Reverse the storage row flip and write column-contiguous NIfTI samples.
  for (let k = 0; k < slices; k++)
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const to = (k * rows + j) * cols + i;
        const from = (k * rows + rows - 1 - j) * cols + i;
        const index = codes[from];
        distribution[index]++;
        original.writeDoubleLE(m.imageValues[index], to * 8);
        binary[to] = label[from];
      }
  assert.equal(hash(original), frame.inputs.images.float64Sha256);
  assert.equal(hash(binary), frame.inputs.segmentations.binarySha256);
  return { label, codes };
}

function geometry(frame, { label, codes }) {
  const b = file(frame);
  assert.equal(b.toString('ascii', 0, 4), 'glTF');
  assert.equal(b.readUInt32LE(4), 2);
  assert.equal(b.readUInt32LE(8), b.length);
  const end = b.readUInt32LE(12) + 20;
  const doc = JSON.parse(b.toString('utf8', 20, end));
  assert.match(doc.asset.copyright, /CC BY 4.0/);
  assert(doc.asset.copyright.includes(upstream.record));
  assert.equal(b.toString('ascii', end + 4, end + 8), 'BIN\0');
  assert.equal(b.readUInt32LE(end), b.length - end - 8);
  assert.equal(doc.buffers[0].byteLength, b.length - end - 8);
  assert.deepEqual(doc.scenes[doc.scene].nodes, [0]);
  const [node] = doc.nodes;
  assert.equal(node.name, 'cine-la');
  assert.equal(node.extras.name, node.name);
  assert.equal(node.extras.phase, frame.phase);
  assert.equal(node.extras.subject, upstream.case);
  assert(!node.matrix && !node.translation && !node.rotation && !node.scale);
  const [prim] = doc.meshes[node.mesh].primitives;
  assert.equal(prim.mode, 4);
  const [part] = frame.parts;
  function stream(index, count, component, type, stride) {
    const a = doc.accessors[index],
      v = doc.bufferViews[a.bufferView];
    assert.equal(a.count, count);
    assert.equal(a.componentType, component);
    assert.equal(a.type, type);
    assert.equal(v.byteLength, stride * count);
    assert.equal(v.byteOffset % 4, 0);
    const start = end + 8 + v.byteOffset;
    assert(start + v.byteLength <= b.length);
    return b.subarray(start, start + v.byteLength);
  }
  const positions = stream(prim.attributes.POSITION, part.vertices, 5126, 'VEC3', 12);
  const colors = stream(prim.attributes.COLOR_0, part.vertices, 5126, 'VEC3', 12);
  const indices = stream(prim.indices, part.triangles * 3, 5123, 'SCALAR', 2);
  const coordinates = [];
  for (let v = 0; v < part.vertices; v++) {
    const xyz = ['x', 'y', 'z'].map((axis, j) => positions.readFloatLE(12 * v + 4 * j) * 1000);
    coordinates.push(xyz);
    // Every vertex lies between labelled and unlabelled source corners.
    // Recover (column,slice,row) using the release affine and fixed centre.
    const [c, s, r] = [xyz[0] / step + 47.5, xyz[1] / 2 + 17.5, xyz[2] / step + 47.5].map((x) => {
      const half = Math.round(2 * x) / 2;
      assert(Math.abs(x - half) < 1e-4);
      return half;
    });
    let outside = false,
      distance = Infinity,
      shade;
    for (let k = Math.floor(s); k <= Math.ceil(s); k++)
      for (let j = Math.floor(r); j <= Math.ceil(r); j++)
        for (let i = Math.floor(c); i <= Math.ceil(c); i++) {
          const at = (k * rows + j) * cols + i;
          if (!label[at]) {
            outside = true;
            continue;
          }
          const d = 4 * (k - s) ** 2 + step ** 2 * ((j - r) ** 2 + (i - c) ** 2);
          if (d < distance) {
            distance = d;
            shade = m.imageGray[codes[at]];
          }
        }
    assert(outside && Number.isFinite(shade));
    const u = shade / 255;
    const target = u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4;
    for (let i = 0; i < 3; i++) assert(Math.abs(colors.readFloatLE(12 * v + 4 * i) - target) < 1e-7);
  }
  // Verify that the displayed boundary is closed, consistently oriented and
  // faces outward. The reported volumes are taken from voxels, not triangles.
  const edges = new Set();
  let flux = 0;
  for (let i = 0; i < indices.length; i += 6) {
    const [a, b, c] = [0, 2, 4].map((j) => indices.readUInt16LE(i + j));
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      assert(u !== v && u < part.vertices);
      const edge = u * part.vertices + v;
      assert(!edges.has(edge));
      edges.add(edge);
    }
    const [p, q, r] = [coordinates[a], coordinates[b], coordinates[c]];
    flux += ((p[0] + q[0] + r[0]) * ((q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]))) / 6;
  }
  for (const edge of edges)
    assert(edges.has((edge % part.vertices) * part.vertices + Math.floor(edge / part.vertices)));
  assert(flux > 0);
  vertices += part.vertices;
  triangles += part.triangles;
}

for (const [phase, f] of m.frames.entries()) {
  assert.equal(f.phase, phase);
  assert.equal(f.percent, phase * 5);
  assert.equal(f.caption, phase * 5 + '% R–R');
  assert.equal(f.parts.length, 1);
  const [part] = f.parts;
  assert.equal(part.key, 'cine-la');
  assert.deepEqual(part.labels, [1]);
  assert.equal(part.voxels, counts[phase]);
  assert.equal(part.volumeMl, f.volumeMl);
  assert.equal(f.volumeMl, Math.round(counts[phase] * step * step * 2) / 1000);
  for (const folder of ['images', 'segmentations']) {
    const input = f.inputs[folder];
    assert.equal(input.file, 'data/train/HLTH01/' + folder + '/' + String(phase).padStart(2, '0') + '.nii.gz');
    assert.match(input.sha256, /^[0-9a-f]{64}$/);
    assert(input.bytes > 0);
  }
  assert.deepEqual(f.inputs.segmentations.otherLabelVoxels, phase ? {} : { 2: 4035, 3: 4328 });
  geometry(f, recover(f));
}
let count = 0;
const percentile = distribution.findIndex((n) => (count += n) >= size * m.frames.length * 0.995);
assert.equal(m.imageValues[percentile], m.displayWindow.white);
assert.equal(
  distribution.reduce((a, b) => a + b, 0),
  size * m.frames.length,
);
assert.deepEqual([vertices, triangles, voxels], [85996, 171912, 221402]);
console.log(
  m.frames.length +
    ' cine MRI phases, ' +
    size * m.frames.length +
    ' original signal samples, ' +
    vertices +
    ' matched surface vertices checked',
);

// Optional. Verify the atlas's actual GLB loader and all 60 cut/phase
// combinations in a browser. The 2D outline may use any accent colour.
if (process.argv.includes('--browser')) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const base = new URL('test-cine', process.env.ATLAS_URL || 'http://127.0.0.1:8000/');
    await page.route(base.href, (r) =>
      r.fulfill({
        contentType: 'text/html',
        body:
          '<!doctype html><canvas style="width:480px;height:400px"></canvas>' +
          '<script type=importmap>{"imports":{"three":"./app/vendor/three/three.module.min.js","three/addons/":"./app/vendor/three/addons/"}}</script>',
      }),
    );
    await page.goto(base.href);
    const views = await page.evaluate(async () => {
      const { organScene } = await import('./app/js/organ-scene.js');
      const { specimenItems } = await import('./app/js/organ-index.mjs');
      const [item] = specimenItems(await (await fetch('./data/catalog/cine-heart.json')).json());
      const ac = new AbortController(),
        noop = () => {};
      const scene = organScene(document.querySelector('canvas'), item, ac.signal, noop, noop, noop);
      const settings = { axis: 'z', cut: 50, visible: [true], active: new Set(), spread: 0, texture: true };
      const result = [];
      for (const f of item.frames) {
        const [part] = await scene.load(f.phase);
        for (const axis of ['x', 'y', 'z']) {
          scene.update(f.phase, { ...settings, axis });
          const info = scene.section();
          const slice = scene.slices().find((s) => s.axis === axis);
          if (
            info.scan !== 'MRI' ||
            !info.scanTexture ||
            !info.scanContext ||
            info.sectionPhase !== f.phase ||
            info.sectionVoxels !== slice.voxels ||
            info.sectionIndex !== slice.index ||
            !part.material.vertexColors
          )
            throw Error('Mismatched scan ' + f.phase + ' ' + axis);
          const pixels = slice.pixels;
          const bytes = new Uint8Array(pixels.length / 2);
          for (let n = 0; n < pixels.length; n += 4) {
            if (pixels[n + 3] !== 255) throw Error('Missing context');
            if (pixels[n] === pixels[n + 1] && pixels[n] === pixels[n + 2]) bytes[n / 2] = pixels[n];
            else bytes[n / 2 + 1] = 1;
          }
          const digest = await crypto.subtle.digest('SHA-256', bytes);
          const sha = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('');
          result.push({
            phase: f.phase,
            axis,
            index: slice.index,
            aspect: slice.aspect,
            count: slice.voxels,
            sha,
          });
        }
        if (scene.report().triangles < f.parts[0].triangles) throw Error('No visible cine surface');
        scene.update(f.phase, { ...settings, texture: false });
        if (part.material.vertexColors || scene.section().scanTexture) throw Error('Palette did not switch');
      }
      ac.abort();
      return result;
    });
    assert.equal(views.length, 60);
    assert.deepEqual(errors, []);
    for (const f of m.frames) {
      const { codes, label } = recover(f);
      for (const view of views.filter((p) => p.phase === f.phase)) {
        const { axis, index } = view;
        const h = axis === 'y' ? rows : slices,
          w = axis === 'x' ? rows : cols;
        const projected = Buffer.alloc(w * h * 2);
        const inside = Buffer.alloc(w * h);
        assert(Math.abs(view.aspect - (w * step) / (h * (axis === 'y' ? step : 2))) < 1e-8);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const i = axis === 'x' ? index : x;
            const j = axis === 'x' ? x : axis === 'y' ? rows - 1 - y : rows - 1 - index;
            const k = axis === 'y' ? index : slices - 1 - y;
            const at = (k * rows + (rows - 1 - j)) * cols + i;
            inside[y * w + x] = label[at];
            projected[(y * w + x) * 2] = m.imageGray[codes[at]];
          }
        for (let n = 0; n < inside.length; n++)
          if (inside[n] && (!inside[n - 1] || !inside[n + 1] || !inside[n - w] || !inside[n + w]))
            projected.writeUInt16LE(256, n * 2);
        assert.equal(
          view.count,
          inside.reduce((a, b) => a + b, 0),
        );
        assert.equal(view.sha, hash(projected), 'Projected MRI ' + axis + ' ' + f.phase);
      }
    }
    console.log('60 registered MRI sections with matching context and outlines checked');
  } finally {
    await browser.close();
  }
}
