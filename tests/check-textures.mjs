// Offline consistency and byte-for-byte colour round trip. No network or optional packages.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
const read = (file) => readFileSync(new URL('../' + file, import.meta.url));
const json = (file) => JSON.parse(read(file));
const sha = (b) => createHash('sha256').update(b).digest('hex');

const source = json('data/catalog/specimens.json');
const catalog = json('data/catalog/textures.json');
assert.equal(catalog.format, 'sio-rgb-1');
assert.deepEqual(catalog.source, source.sources.sio);
assert.deepEqual(
  catalog.source,
  json('research/sources.json').sources.find((s) => s.id === 'sio'),
);
assert.equal(catalog.source.license, 'CC BY 4.0');
assert(catalog.source.license_verified);
assert.deepEqual(catalog.input, source.inputs['sio.zip']);
assert.deepEqual(catalog.shape, [774, 330, 573]);
assert.equal(catalog.firstSlice, 1256);
assert.equal(catalog.gridMm, 1);
assert.deepEqual(catalog.displayMm, ['column - 286', '387 - slice', 'row - 165']);
const models = source.models.filter((m) => m.source === 'sio');
assert.deepEqual(
  Object.keys(catalog.models),
  models.map((m) => m.id),
);
const [slices, rows, cols] = catalog.shape;
const mask = new Uint8Array(Math.ceil((slices * rows * cols) / 8));
const labels = new Set();
let parts = 0,
  total = 0;
for (const model of models) {
  const entry = catalog.models[model.id];
  assert.equal(entry.geometrySha256, model.sha256);
  assert.equal(entry.file, 'textures/' + model.id + '.gz');
  const file = read('data/' + entry.file);
  assert.equal(file.length, entry.bytes);
  assert.equal(sha(file), entry.sha256);
  const ct = read('data/' + entry.ct.file);
  assert.equal(ct.length, entry.ct.bytes);
  assert.equal(sha(ct), entry.ct.sha256);
  const grey = gunzipSync(ct);
  assert.equal(grey.length, entry.ct.rawBytes);
  let ctAt = 0;
  const raw = gunzipSync(file);
  assert.equal(raw.length, entry.rawBytes);
  assert.equal(entry.parts.length, model.parts.length);
  let start = 0;
  for (const [i, part] of entry.parts.entries()) {
    const { key, runs, voxels, origin, size } = part;
    assert.equal(sha(grey.subarray(ctAt, ctAt + voxels)), part.ctSha256);
    ctAt += voxels;
    for (const field of ['key', 'labels', 'voxels']) assert.deepEqual(part[field], model.parts[i][field]);
    for (const id of part.labels) {
      assert(!labels.has(id));
      labels.add(id);
    }
    assert(runs > 0 && runs <= voxels);
    let previous = -1,
      count = 0,
      at = 0;
    const min = [slices, rows, cols],
      max = [-1, -1, -1];
    for (let j = 0; j < runs; j++) {
      at += raw.readUInt32LE(start + 4 * j);
      const length = raw.readUInt16LE(start + 4 * runs + 2 * j);
      const c = at % cols,
        s = Math.floor(at / (rows * cols)),
        r = Math.floor(at / cols) % rows;
      assert(at >= previous && s < slices && length > 0 && c + length <= cols, key);
      min[0] = Math.min(min[0], s);
      min[1] = Math.min(min[1], r);
      min[2] = Math.min(min[2], c);
      max[0] = Math.max(max[0], s);
      max[1] = Math.max(max[1], r);
      max[2] = Math.max(max[2], c + length - 1);
      for (let p = at; p < at + length; p++) {
        const bit = 1 << (p & 7);
        if (mask[p >>> 3] & bit) assert.fail('Overlapping specimen labels at ' + p);
        mask[p >>> 3] |= bit;
      }
      previous = at + length;
      count += length;
    }
    assert.deepEqual(origin, min);
    assert.deepEqual(
      size,
      max.map((v, j) => v - min[j] + 1),
    );
    assert.equal(count, voxels);
    // Independent decode. The builder hashes each original TIFF sample stream.
    start += 6 * runs;
    const rgb = Buffer.alloc(3 * voxels);
    let g = 0,
      rg = 0,
      bg = 0;
    for (let j = 0; j < voxels; j++) {
      g = (g + raw[start + j]) & 255;
      rg = (rg + raw[start + voxels + j]) & 255;
      bg = (bg + raw[start + 2 * voxels + j]) & 255;
      rgb[3 * j] = (g + rg) & 255;
      rgb[3 * j + 1] = g;
      rgb[3 * j + 2] = (g + bg) & 255;
    }
    assert.equal(sha(rgb), part.rgbSha256, key);
    start += 3 * voxels;
    parts++;
    total += voxels;
  }
  assert.equal(start, raw.length, model.id);
  assert.equal(ctAt, grey.length);
}
assert.deepEqual([models.length, parts, labels.size, total], [169, 191, 317, 27141327]);
console.log(
  models.length + ' SIO models, ' + parts + ' parts, ' + total + ' matched RGB and CT samples checked',
);

// Optional live check of both sources inside the atlas's actual Three.js scene.
// Serve the checkout, install tests dependencies and pass --browser.
if (process.argv.includes('--browser')) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 740, height: 650 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const url = new URL('test-sections', process.env.ATLAS_URL || 'http://127.0.0.1:8000/');
    await page.route(url.href, (r) =>
      r.fulfill({
        contentType: 'text/html',
        body:
          '<!doctype html><style>body{margin:0}canvas{width:740px;height:650px}</style>' +
          '<script type=importmap>{"imports":{"three":"./app/vendor/three/three.module.min.js","three/addons/":"./app/vendor/three/addons/"}}</script>',
      }),
    );
    await page.goto(url.href);
    const cases = [
      { id: 'sio-heart-and-pericardium' },
      { id: 'sio-lungs' },
      { id: 'sio-left-kidney' },
      { id: 'sio-stomach' },
      { id: 'sio-liver' },
      { id: 'sio-heart-and-pericardium:sio-11007' },
      { id: 'beat', phases: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] },
      { id: 'beat', native: true, phases: [0, 7] },
      { id: 'beat:beat-1', native: true, phases: [3] },
    ];
    for (const study of cases) {
      const result = await page.evaluate(async ({ id, native, phases = [0] }) => {
        const T = await import('three');
        const { organScene } = await import('./app/js/organ-scene.js');
        const { specimenItems } = await import('./app/js/organ-index.mjs');
        const catalog = await (await fetch('./data/catalog/specimens.json')).json();
        const item = specimenItems(catalog).find((m) => m.id === 'organ:' + id);
        if (native) item.frames = item.frames.map((f) => ({ ...f, ...f.native }));
        const isRGB = item.source === 'sio';
        const canvas = document.createElement('canvas');
        document.body.replaceChildren(canvas);
        const ac = new AbortController();
        const scene = organScene(
          canvas,
          item,
          ac.signal,
          () => {},
          () => {},
          () => {},
        );
        const check = (ok, message) => {
          if (!ok) throw Error(id + ' ' + message);
        };
        const settings = {
          axis: 'z',
          cut: 50,
          visible: item.parts.map(() => true),
          active: new Set(),
          spread: 0,
          texture: true,
        };
        let hits = 0;
        for (const phase of phases) {
          const list = await scene.load(phase);
          // Independently sliced from the source TIFFs / NIfTI. The SIO
          // fixture uses RGBA, Duke uses one byte per original label.
          if (!phase && (id === 'sio-heart-and-pericardium' || id === 'beat')) {
            const expected = isRGB
              ? {
                  x: '6540eb31e0cb8fd68e4588e39c2c206bd828d2e0a0a81bef1f70e03b866bfde2',
                  y: '190d4ee8a46d714c296b8244624dc802409b85cb42948a0984488cb8d5574607',
                  z: '232b43fc3db25fdf43e60c23f130ad70eda4b709633052c3b06f3cdc864ee1cd',
                }
              : {
                  x: '85064fae87c32a9b2666ad188d29ba647b80bef8abcf4a44278acc2ae6bc50f2',
                  y: 'adbf0ce664431d3930d59c8c9338a0f06c9559f3c5a73ef25a05878ae03c0d68',
                  z: '3ad7d2e8c2ad9d7b371ab6f952f6fbd54ce6761b7bc0b2d262f75b2ae14287a8',
                };
            scene.update(phase, { ...settings, axis: '' });
            const palette = new Map(
              list.map((m, i) => [m.material.color.getHex(T.SRGBColorSpace), item.parts[i].labels[0]]),
            );
            for (const { axis, pixels, width, height } of scene.slices()) {
              let bytes = pixels;
              if (!isRGB) {
                bytes = new Uint8Array(width * height);
                for (let i = 0; i < bytes.length; i++) {
                  const j = 4 * i;
                  if (pixels[j + 3])
                    bytes[i] = palette.get((pixels[j] << 16) | (pixels[j + 1] << 8) | pixels[j + 2]);
                }
              }
              const digest = await crypto.subtle.digest('SHA-256', bytes);
              const hash = Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, '0')).join(
                '',
              );
              check(hash === expected[axis], axis + ' orientation or sample mismatch ' + hash);
            }
          }
          for (const axis of ['x', 'y', 'z']) {
            settings.axis = axis;
            scene.update(phase, settings);
            const report = scene.section();
            const panels = scene.slices();
            check(panels.length === 3, 'orthogonal panels');
            const cut = panels.find((s) => s.axis === axis);
            check(
              cut.index === report.sectionIndex && cut.voxels === report.sectionVoxels,
              '3D / 2D mismatch',
            );
            check(
              isRGB ? report.specimenRGB : report.sectionLabels && report.sectionPhase === phase * 10,
              'wrong data type',
            );
            for (const { pixels, width, height, aspect, cross, voxels } of panels) {
              check(aspect > 0 && cross.every((t) => t >= 0 && t <= 1), 'panel dimensions');
              check(pixels.length === width * height * 4, 'panel size');
              let alpha = 0;
              for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) alpha++;
              check(alpha === voxels, 'overlapping opaque samples');
            }
            // Aim a ray through an opaque section texel. It must identify
            // its parent, even if another surface lies behind that pixel.
            const parent = list.find((m) => m.children[0]?.visible);
            if (!parent) continue;
            parent.updateMatrixWorld(true);
            const plane = parent.children[0];
            const { data, width, height } = plane.material.map.image;
            let i = 3;
            while (i < data.length && !data[i]) i += 4;
            check(i < data.length, 'empty visible cap');
            const n = (i - 3) / 4,
              x = ((n % width) + 0.5) / width - 0.5,
              y = (Math.floor(n / width) + 0.5) / height - 0.5;
            const target = plane.localToWorld(new T.Vector3(x, y, 0));
            const direction = new T.Vector3();
            direction[axis] = -1;
            const ray = new T.Raycaster(target.clone().addScaledVector(direction, -0.3), direction);
            check(
              ray
                .intersectObject(parent, false)
                .some((h) => h.object === parent && h.point.distanceTo(target) < 1e-8),
              'section pick',
            );
            hits++;
          }
          check(scene.report().triangles > 0, 'empty render');
        }
        const last = phases.at(-1);
        if (isRGB) {
          settings.texture = false;
          scene.update(last, settings);
          check(!scene.section().specimenRGB, 'palette toggle');
        }
        if (item.parts.length > 1) {
          settings.visible = settings.visible.map((_, i) => i === 0);
          scene.update(last, settings);
          check(scene.report().visible === 1 && scene.slices().length === 3, 'isolation');
          settings.visible.fill(true);
          settings.spread = 100;
          scene.update(last, settings);
          check(
            scene.slices().length === 0 && scene.section().sectionIndex === null,
            'translated coordinates',
          );
        }
        ac.abort();
        return hits;
      }, study);
      assert(result > 0, study.id);
      console.log(study.id, study.native ? 'native' : '', result, 'section picks');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
