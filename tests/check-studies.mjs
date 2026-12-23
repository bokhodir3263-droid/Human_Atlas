// Smoke tests for the complete UI with actual WebGL canvas, independent of the agent transport.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
const read = (path) => readFileSync(new URL('../data/' + path, import.meta.url));
const manifests = [
  'specimens',
  'respiration',
  'eye',
  'cine-heart',
  'breath-images',
  'ct-atlas',
  'brain-mri',
].flatMap((n) => JSON.parse(read('catalog/' + n + '.json')).models);
for (const [id, entry] of Object.entries(JSON.parse(read('catalog/organ-previews.json')))) {
  const m = manifests.find((x) => x.id === id);
  assert.deepEqual(entry.input, (m.frames?.[0] || m).sha256 ?? m.parts.map((p) => p.sha256));
  assert.equal(entry.source, m.source);
  assert.equal(
    createHash('sha256')
      .update(read('organ-previews/' + id + '.webp'))
      .digest('hex'),
    entry.sha256,
  );
}
const base = process.env.ATLAS_URL || 'http://127.0.0.1:8000/';
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => {
  console.log(e.message);
  errors.push(e.message);
});
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
});
page.on('request', (r) => {
  if (!r.url().startsWith(base) && !/^(blob:|data:)/.test(r.url())) errors.push(r.url());
});
const report = () =>
  page.evaluate(async () => (await document.querySelector('#view-organ .studio-page').viewerReady)());
async function shot(path) {
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + path + '.png' });
}
async function load(id, query = '') {
  const t = Date.now();
  await page.goto(base + 'app/#/organ/' + id + query);
  await page.waitForSelector('.org-layout[data-model="' + id + '"]:not([inert])');
  const state = await report();
  assert.equal(state.id, 'organ:' + id);
  assert(state.triangles > 0);
  console.log(id, 'first rendered state', Date.now() - t + ' ms');
}
try {
  await load('sio-heart-and-pericardium', '?axis=z&cut=44&sections=1');
  await shot('photo');
  // A nested contour must preserve its hole. An open strip must not
  // acquire a fictitious wall. The render module uses the pinned Three.js.
  const areas = await page.evaluate(async () => {
    const T = await import('three');
    const { sectionGeometry } = await import('/app/js/contour-sections.js');
    function face(g) {
      g.computeBoundingBox();
      const cut = sectionGeometry(g, 'z', 0);
      if (!cut) return null;
      const p = cut.attributes.position,
        t = cut.index.array;
      let area = 0;
      for (let j = 0; j < t.length; j += 3) {
        const [a, b, c] = [0, 1, 2].map((i) => new T.Vector3().fromBufferAttribute(p, t[j + i]));
        area += new T.Triangle(a, b, c).getArea();
      }
      return area;
    }
    const outer = new T.BoxGeometry(2, 2, 2),
      inner = new T.BoxGeometry(1, 1, 1);
    const merged = new T.BufferGeometry();
    merged.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [...outer.attributes.position.array, ...inner.attributes.position.array],
        3,
      ),
    );
    merged.setIndex([
      ...outer.index.array,
      ...inner.index.array.map((i) => i + outer.attributes.position.count),
    ]);
    // BoxGeometry duplicates corners for face normals. Weld only the test fixture.
    const positions = [],
      remap = [],
      keys = new Map();
    for (let i = 0; i < merged.attributes.position.count; i++) {
      const a = new T.Vector3().fromBufferAttribute(merged.attributes.position, i).toArray();
      const key = a.join();
      if (!keys.has(key)) {
        keys.set(key, positions.length / 3);
        positions.push(...a);
      }
      remap.push(keys.get(key));
    }
    const welded = new T.BufferGeometry();
    welded.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    welded.setIndex([...merged.index.array].map((i) => remap[i]));
    return [face(welded), face(new T.PlaneGeometry(2, 2).rotateY(Math.PI / 2))];
  });
  assert(Math.abs(areas[0] - 3) < 1e-10);
  assert.equal(areas[1], null);
  const original = await report();
  const samples = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('.org-plane canvas')].map((c) => {
        const r = c.getBoundingClientRect(),
          ratio = Number(c.style.getPropertyValue('--ratio'));
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let color = 0,
          opaque = 0;
        for (let k = 0; k < d.length; k += 4)
          if (d[k + 3] === 255) {
            opaque++;
            if (d[k] !== d[k + 1] || d[k] !== d[k + 2]) color++;
          }
        return { ratioError: Math.abs(r.width / r.height - ratio), color, opaque };
      }),
    );
  const photometry = await samples();
  assert(photometry.every((c) => c.color > 100 && c.ratioError < 0.01));
  assert(
    !(await page.evaluate(() =>
      performance.getEntriesByType('resource').some((r) => r.name.endsWith('-ct.gz')),
    )),
  );
  await page.getByRole('button', { name: 'Frozen CT' }).click();
  await page.waitForSelector('.org-instruments button[aria-pressed=true]:has-text("Frozen CT")');
  const ct = await report();
  assert(ct.sectionCT && ct.sectionIndex === original.sectionIndex);
  const mono = await samples();
  assert(mono.every((c) => c.color === 0 && c.opaque > 100));
  await shot('ct');
  await page.reload();
  await page.waitForSelector('.org-layout:not([inert])');
  assert((await report()).sectionCT);
  await page.getByRole('button', { name: 'Specimen color' }).click();
  assert.deepEqual(await samples(), photometry);
  await page.locator('.org-cover').click();
  assert.equal((await report()).visible, 5);
  await page.getByText('Whole', { exact: true }).click();
  assert.equal((await report()).visible, 6);
  await page.locator('.org-cover').click();
  await shot('photo-open');
  await page.getByText('Browse models', { exact: true }).click();
  await page.locator('.org-filters button').getByText('Specimens').click();
  await page.locator('.org-picker input').fill('kidney');
  assert((await page.locator('.org-matches a').count()) >= 2);
  await shot('library');
  await page.keyboard.press('Escape');
  for (const [id, query] of [
    ['eye', '?rays=1&phase=50'],
    ['breath', '?displacement=1&phase=5'],
    ['beat', '?sections=1&phase=20'],
    ['sio-lungs', '?sections=1&ct=1'],
  ]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await load(id, query);
    await shot('study-' + id);
    if (id !== 'sio-lungs') {
      const v = await report();
      await page.locator('.org-play').click();
      await page.waitForSelector('.org-play[aria-label=Pause]');
      await page.waitForFunction(
        (i) => Number(document.querySelector('.org-phase input').value) !== i,
        v.sample,
      );
      await page.locator('.org-play').click();
      assert(!(await report()).playing);
    }
    for (const [width, height] of [
      [320, 680],
      [390, 844],
      [768, 1024],
      [820, 760],
      [1080, 760],
      [1250, 820],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      const issues = await page.evaluate(() =>
        [...document.querySelectorAll('.top,.org-head,.org-layout,.org-phase,.org-middle,.org-slices')]
          .filter((e) => !e.hidden && e.scrollWidth > e.clientWidth + 3)
          .map((e) => [e.className, e.scrollWidth, e.clientWidth]),
      );
      if (issues.length) console.log('Overflow', id, width, issues);
      const box = await page.locator('.org-stage > canvas:not(.ruler)').boundingBox();
      if (box?.height < 200 || !box) console.log('Small canvas', id, width, box?.height);
      if (width === 390 || width === 320) await shot('study-' + id + '-' + width);
      if (id === 'beat' || id === 'sio-lungs') {
        const slices = await samples();
        assert.equal(slices.length, 3);
        assert(
          slices.every((c) => c.ratioError < 0.01),
          'Section proportions at ' + width,
        );
      }
      assert.deepEqual(issues, []);
      assert(box?.height >= 200);
    }
  }
  assert.deepEqual(errors, []);
  console.log('Photos, CT, playback, filters and responsive layouts passed.');
} finally {
  await browser.close();
}
