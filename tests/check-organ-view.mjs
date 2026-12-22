// Whole-organ scans and the shoulder study in a real Chrome tab. Serve the checkout on port 8000.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const base = process.env.ATLAS_URL || 'http://127.0.0.1:8000/';
const json = (path) => JSON.parse(readFileSync(new URL('../data/' + path, import.meta.url)));
const { scans } = json('catalog/organ-scans.json');
const shoulder = json('catalog/shoulder.json');
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()));
page.on('request', (r) => {
  if (!r.url().startsWith(base) && !/^(blob:|data:)/.test(r.url())) errors.push('External ' + r.url());
});
const shot = (name) =>
  process.env.SHOTS && page.screenshot({ path: process.env.SHOTS + '/' + name + '.png' });
const go = (route) => page.evaluate((r) => (location.hash = r), route);
const control = (action) =>
  page.evaluate((a) => window.__atlas.scan.control(a && { action: a }), action);
async function scan(id, tail = '') {
  await go('#/scan/' + id + tail);
  await page.waitForFunction(
    (id) =>
      window.__atlas?.scan?.posOf === id &&
      document.querySelector('#scan-loading').hidden &&
      (document.querySelector('.projection[data-ready]') || !document.querySelector('.planes').hidden),
    id,
    { timeout: 45000 },
  );
}
// Range of brightness and share of bright pixels in a picture of the 3D view
async function drawn() {
  const png = await page.locator('.scan-stage canvas').screenshot();
  return page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const c = new OffscreenCanvas(120, 80).getContext('2d');
    c.drawImage(image, 0, 0, 120, 80);
    const { data } = c.getImageData(0, 0, 120, 80);
    let filled = 0,
      low = 255,
      high = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 70) filled++;
      low = Math.min(low, data[i]);
      high = Math.max(high, data[i]);
    }
    return { filled: filled / 9600, range: high - low };
  }, 'data:image/png;base64,' + png.toString('base64'));
}
try {
  await page.goto(base + 'app/#/scan');
  await scan('eye-ladaf-2024-39');
  assert.equal(await page.locator('#scan-list .mol-list > li').count(), 12);
  let state = await control();
  assert(state.rendered && state.volume);
  assert.equal(state.id, 'scan:eye-ladaf-2024-39');
  assert.equal(state.license, 'CC BY 4.0');
  const info = await page.locator('#scan-info').innerText();
  for (const text of ['LADAF-2024-39', '10.15151/ESRF-DC-2378105380', 'CC BY 4.0']) assert(info.includes(text), text);
  await shot('scan-eye');

  // The cut moves, and one key press or saved link restores the same view
  await page.locator('.projection input[type=range]').first().fill('30');
  state = await control();
  assert.equal(state.cut, 30);
  await page.getByRole('button', { name: 'Copy link' }).click();
  const saved = await page.evaluate(() => location.hash);
  assert.match(saved, /\/model,-?\d+,-?\d+,\d+,x,30,\d+/);
  await page.locator('#scan-model').click();
  assert.equal(await page.locator('.plane-img').first().isVisible(), true);

  // Three slices show the exact stored bytes
  const item = scans.find((s) => s.organ === 'eye');
  const raw = gunzipSync(readFileSync(new URL('../data/' + item.file, import.meta.url)));
  const at = [90, 110, 100];
  await go('#/scan/' + item.id + '/' + at.join(','));
  await page.waitForFunction((p) => window.__atlas.scan.pos.join() === p, at.join());
  const seen = await page.evaluate(([x, y, z]) => {
    const { buf, item } = window.__atlas.scan;
    return buf[x + item.size[0] * (y + item.size[1] * z)];
  }, at);
  let value = 0;
  const line = item.size[0] * (at[1] + item.size[1] * at[2]);
  for (let k = 0; k <= at[0]; k++) value = (value + raw[line + k]) & 255;
  assert.equal(seen, value);
  await scan(item.id, saved.split(item.id)[1]);
  assert.equal((await control()).cut, 30);

  // Playing moves the cut, pausing holds it
  const before = (await control('play')).cut;
  await page.waitForFunction((c) => window.__atlas.scan.control().then((s) => s.cut !== c), before);
  await control('pause');
  const held = (await control()).cut;
  await page.waitForTimeout(250);
  assert.equal((await control()).cut, held);
  await assert.rejects(control('separate'));

  // Every other small organ opens, draws and states its donor. The two largest are covered by the data check.
  for (const s of scans.filter((s) => s.rawBytes < 45e6 && s.organ !== 'eye')) {
    await scan(s.id);
    if (s.organ === 'lung') {
      assert.equal((await control()).view, 'three slices');
      assert.equal(await page.locator('.plane-img').first().isVisible(), true);
      continue;
    }
    const picture = await drawn();
    assert(picture.filled > 0.03 && picture.range > 60, s.id + ' ' + JSON.stringify(picture));
    assert((await page.locator('#scan-info').innerText()).includes(s.donor.id));
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert(wide <= 0, 'The scan page is wider than a phone');
  await shot('scan-phone');
  await page.setViewportSize({ width: 1000, height: 700 });

  // Shoulder: sample, signal, layers, comparison and movement tabs
  const study = () =>
    page.evaluate(async () => (await document.querySelector('#view-organ .studio-page').viewerReady)());
  const open = async (route, id) => {
    await go(route);
    await page.waitForSelector('.motion-lab[data-ready][data-study="' + id + '"]');
  };
  await open('#/organ/shoulder?frame=149&metric=upward', 'shoulder');
  let motion = await study();
  assert.equal(motion.frame, 149);
  assert.equal(motion.value, 49.61);
  assert.equal(motion.elevationDeg, 154.36);
  assert.equal(motion.participantsCompared, 20);
  assert.equal(await page.locator('.shoulder-crowd svg path').count(), 20);
  await page.getByRole('button', { name: /^Joint/ }).click();
  assert.equal((await study()).value, 107.86);
  await shot('shoulder');
  for (const m of shoulder.models.slice(1)) {
    await open('#/organ/' + m.id + '?frame=10&metric=gap&layers=bones,distance', m.id);
    motion = await study();
    assert.equal(motion.trial, m.trial);
    assert.equal(motion.value, m.traces.find((t) => t.id === 'gap').values[10]);
    assert.equal(await page.locator('.shoulder-scale').isVisible(), true);
  }
  assert.equal(await page.locator('.motion-tabs a').count(), 5);
  assert.deepEqual(errors, []);
  console.log('Whole-organ 3D cuts, exact slice values, saved views, playback and five shoulder movements passed.');
} finally {
  await browser.close();
}
