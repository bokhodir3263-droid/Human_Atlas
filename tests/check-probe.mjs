import { displayLevels, detailRegion } from '../app/js/scan-probe.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { run } from '../plugins/human-atlas/atlas.mjs';
import { createViewer } from '../plugins/human-atlas/viewer.mjs';
import { fromPlane, project, parseVoxel } from '../app/js/scan-probe.mjs';

for (const axis of ['x', 'y', 'z'])
  for (const sUp of [true, false]) {
    const rect = { c0: 12, r0: 20, s0: 80, cols: 5, rows: 7, slices: 6 };
    for (let x = 12; x < 17; x++)
      for (let y = 80; y < 86; y++)
        for (let z = 20; z < 27; z++) {
          const p = { x, y, z },
            slice = { rect, axis, index: p[axis], sUp };
          assert.deepEqual(fromPlane(slice, ...project(slice, p)), p);
        }
  }
for (const field of ['', '1.2,2,3', '1,-1,1', '1,,1', '1,2,3,4', '1,2,10', '4,0,0', '1,5,0'])
  assert.equal(parseVoxel(field, [5, 10, 4]), null);
const original = new Uint8ClampedArray([
  54, 54, 54, 255, 154, 154, 154, 255, 104, 104, 104, 255, 62, 221, 218, 255, 54, 54, 54, 0,
]);
assert.deepEqual(
  [...displayLevels(original, 54, 154)],
  [0, 0, 0, 255, 255, 255, 255, 255, 128, 128, 128, 255, 62, 221, 218, 255, 54, 54, 54, 0],
);
assert.equal(original[0], 54);
for (const width of [1, 3, 96, 231, 256, 512])
  for (const height of [1, 36, 142, 419])
    for (const zoom of [1, 2, 4, 8])
      for (const t of [0, 0.01, 0.5, 0.95, 1]) {
        const bounds = detailRegion({ width, height, cross: [t, t] }, zoom);
        assert(bounds.x >= 0 && bounds.y >= 0 && bounds.cols >= 1 && bounds.rows >= 1);
        assert(bounds.x + bounds.cols <= width && bounds.y + bounds.rows <= height);
      }
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const errors = [];
page.on('pageerror', (e) => {
  errors.push(String(e));
  console.error(e);
});
const viewer = createViewer(async (url) => {
  await page.goto(url);
});
const send = async (args) => (await viewer.request(run('view', args))).state;
const status = async () => (await viewer.request(run('view_state'))).state;
const control = async (action, id) =>
  (await viewer.request(run('control', { action, ...(id ? { id } : {}) }))).state;
const shot = async (name) => {
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/probe-' + name + '.png' });
};
const label = 'organ:brain-mri:brain-mri-left-hippocampus';
const big = page.locator('.org-big-plane canvas');
try {
  const brain = await send({
    id: 'organ:brain-mri',
    part: label,
    voxel: 'label',
    panel: 'detail',
    fromVoxel: '157,139,114',
  });
  assert.equal(brain.sectionIndex, 114);
  assert.equal(brain.voxel.gray8, 74);
  assert.deepEqual(brain.voxel.indices, { x: 160, y: 143, z: 114 });
  assert.deepEqual(brain.voxel.labels, ['brain-mri-left-hippocampus']);
  assert.equal(brain.voxel.distanceMm, 5);
  assert.equal(brain.studyPanel, 'sections');
  assert.equal(brain.enlarged, true);
  const sceneCanvas = page.locator('.org-stage > canvas:not(.ruler)');
  assert.equal(await sceneCanvas.count(), 1);
  assert.equal(await sceneCanvas.isVisible(), false);
  assert(!brain.route.includes('cut='));
  await shot('hippocampus');
  await page.getByLabel('Zoom into section').click();
  await page.getByLabel('Zoom into section').click();
  await page.getByLabel('Adjust grayscale display').click();
  await page.getByLabel('White level').fill('125');
  await page.getByLabel('Black level').fill('20');
  const detail = await status();
  assert.equal(detail.sectionZoom, 4);
  assert.deepEqual(detail.displayRange, [20, 125]);
  assert.deepEqual(detail.voxel, brain.voxel);
  assert.deepEqual(detail.sectionRegion, { x: 128, y: 80, cols: 64, rows: 64 });
  await shot('levels');
  await page.getByLabel('Close levels').click();
  const saved = await browser.newPage();
  try {
    await saved.goto(page.url());
    await saved.waitForSelector('.org-reading output');
    const restored = await saved.evaluate(
      async () => await (await document.querySelector('#view-organ .studio-page').viewerReady)(),
    );
    assert.deepEqual(restored.voxel, brain.voxel);
    assert.equal(restored.enlarged, true);
    assert.deepEqual(restored.displayRange, detail.displayRange);
    assert.deepEqual(restored.sectionRegion, detail.sectionRegion);
  } finally {
    await saved.close();
  }

  const cropBox = await big.boundingBox();
  await page.mouse.click(cropBox.x + (cropBox.width * 32.5) / 64, cropBox.y + (cropBox.height * 32.5) / 64);
  assert.deepEqual((await status()).voxel.indices, brain.voxel.indices);
  await page.getByLabel('Fit entire section').click();
  await big.press('ArrowRight');
  assert.equal((await status()).voxel.indices.x, 161);
  await big.press('PageUp');
  assert.equal((await status()).sectionIndex, 115);
  const box = await big.boundingBox();
  await page.mouse.click(box.x + (box.width * 89.5) / 256, box.y + (box.height * 81.5) / 256);
  assert.deepEqual((await status()).voxel.indices, { x: 89, y: 174, z: 115 });
  await page.locator('[aria-label="Cut position"]').fill('62');
  const white = (await status()).voxel;
  assert.equal(white.gray8, 110);
  assert.deepEqual(white.labels, ['brain-mri-right-cerebral-white-matter']);
  assert.deepEqual(white.from, brain.voxel.from);
  await page.locator('.org-reading button').click();
  assert.equal((await status()).voxel.from, undefined);
  await page.locator('.org-reading button').click();
  assert.deepEqual((await status()).voxel.from, white.indices);
  await page.locator('.org-plane').nth(1).locator('span').click();
  const sagittal = await status();
  assert.equal(sagittal.sectionIndex, 89);
  assert.equal(sagittal.sectionAxis, 'x');
  assert.deepEqual(sagittal.voxel.indices, white.indices);
  await big.press('ArrowRight');
  assert.equal((await status()).voxel.indices.z, 61);
  const hidden = await control('hide', 'organ:brain-mri:brain-mri-right-cerebral-white-matter');
  assert(!hidden.voxel.labels.includes('brain-mri-right-cerebral-white-matter'));
  assert.equal((await control('reset')).voxel, undefined);
  assert.equal(await sceneCanvas.isVisible(), true);
  const exterior = await send({
    id: 'organ:brain-mri',
    voxel: '0,0,0',
    sectionZoom: 8,
    black: 10,
    white: 180,
  });
  assert.deepEqual(exterior.sectionRegion, { x: 0, y: 224, cols: 32, rows: 32 });
  assert.deepEqual(exterior.displayRange, [10, 180]);
  assert.equal(exterior.voxel.gray8, null);
  assert.deepEqual(exterior.voxel.labels, []);
  const torso = await send({ id: 'organ:ct-atlas', voxel: '130,299,146', fromVoxel: '127,295,146' });
  assert.equal(torso.voxel.gray8, 138);
  assert.deepEqual(torso.voxel.labels, ['ct-atlas-heart']);
  assert.equal(torso.voxel.distanceMm, 7.5);
  assert(await page.locator('.org-scan-target').isVisible());
  await shot('heart');
  const crop = await send({ id: 'organ:ct-atlas', voxel: '1,418,1' });
  assert.equal(crop.voxel.gray8, null);
  const edge = await send({ id: 'organ:ct-atlas:ct-atlas-vertebrae-c5', voxel: 'label' });
  assert.deepEqual(edge.voxel.labels, ['ct-atlas-vertebrae-c5']);
  const lungs = await send({
    id: 'organ:ct-breath',
    voxel: '304,64,290',
    fromVoxel: '304,63,290',
    axis: 'y',
  });
  assert.equal(lungs.voxel.distanceMm, 3);
  assert.equal(lungs.voxel.gray8, 174);
  assert(lungs.voxel.labels.includes('ct-breath-heart'));
  assert.deepEqual((await control('step')).voxel.indices, lungs.voxel.indices);
  const subsampled = await send({ id: 'organ:ct-breath', voxel: '76,6,100' });
  assert.equal(subsampled.voxel.gray8, null);
  const cine = await send({ id: 'organ:cine-heart', voxel: 'label', panel: 'detail', fromVoxel: '39,17,53' });
  assert.equal(cine.voxel.gray8, 128);
  assert.equal(cine.voxel.distanceMm, 1.72);
  assert.deepEqual(cine.voxel.indices, { x: 40, y: 17, z: 53 });
  await page.setViewportSize({ width: 390, height: 844 });
  const heart = await send({
    id: 'organ:sio-heart-and-pericardium',
    voxel: '360,196,189',
    panel: 'ct',
    fromVoxel: '360,192,186',
  });
  assert.equal(heart.voxel.distanceMm, 5);
  assert.deepEqual(heart.voxel.rgb, [97, 53, 40]);
  assert.equal(heart.voxel.ct8, 79);
  await page.locator('.org-maximize').click();
  await page.getByLabel('Zoom into section').click();
  await page.getByLabel('Adjust grayscale display').click();
  await page.getByLabel('White level').fill('145');
  assert.equal((await status()).voxel.ct8, 79);
  await shot('levels-390');
  await page.getByLabel('Close levels').click();
  await big.press('ArrowUp');
  assert.equal((await status()).voxel.indices.y, 195);
  await big.press('ArrowDown');
  await page.getByRole('button', { name: 'Specimen color' }).click();
  await shot('specimen');
  assert.match(await page.locator('.org-reading').innerText(), /RGB 97 53 40/);
  await page.locator('.org-probe').click();
  assert.equal((await status()).voxel, undefined);
  await page.locator('.org-probe').click();
  assert((await status()).voxel.labels.length);
  await page.locator('.org-instruments').getByText('Three planes').click();
  assert.equal((await status()).voxel, undefined);
  await page.locator('.org-probe').click();
  assert.equal((await status()).studyPanel, 'sections');
  for (const width of [320, 390, 810, 1024]) {
    await page.setViewportSize({ width, height: 780 });
    await page.waitForTimeout(130);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert(
      await page
        .locator('.org-reading button')
        .evaluate((b) => b.getBoundingClientRect().right <= innerWidth),
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    'Probe verified · native CT, MRI, RGB, frozen CT, motion, real controls, same-grid measures, crop limits and masking',
  );
} finally {
  viewer.close();
  await browser.close();
}
