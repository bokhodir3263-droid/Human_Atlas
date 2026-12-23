// Real WebGL covers the two gated, source-matched grayscale studies.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const root = process.env.ATLAS_URL || 'http://127.0.0.1:8000/';
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const issues = [];
page.on('pageerror', (e) => {
  console.error(e);
  issues.push(e.message);
});
page.on('request', (r) => {
  if (!r.url().startsWith(root) && !/^(blob:|data:)/.test(r.url())) issues.push(r.url());
});
page.on('response', (r) => {
  if (r.status() >= 400) issues.push(r.status() + ' ' + r.url());
});
const report = (action) =>
  page.evaluate(
    async (action) =>
      (await document.querySelector('#view-organ .studio-page').viewerReady)(action ? { action } : undefined),
    action,
  );
const shot = async (name) => {
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/scan-' + name + '.png' });
};
try {
  for (const [id, modality, last] of [
    ['cine-heart', 'MRI', 19],
    ['ct-breath', 'CT', 9],
  ]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    const t = Date.now();
    await page.goto(root + 'app/#/organ/' + id + '?phase=' + last + '&sections=1');
    await page.waitForSelector('.org-layout[data-model="' + id + '"]:not([inert])', { timeout: 15000 });
    const s = await report();
    console.log(
      id,
      Date.now() - t + ' ms to initial render',
      s.triangles,
      'triangles',
      s.sectionVoxels,
      'visible section voxels',
    );
    assert.equal(s.scan, modality);
    assert(s.sectionVoxels > 0 && s.studyPanel === 'sections' && s.scanTexture);
    assert.equal(s.scanContext, true);
    assert.equal(s.phase, last);
    assert.equal(s.phasePercent, id === 'cine-heart' ? 95 : 90);
    const canvases = page.locator('.org-plane canvas');
    assert.equal(await canvases.count(), 3);
    const planeSig = () => canvases.evaluateAll((all) => all.map((c) => c.toDataURL()));
    const sig = await planeSig();
    await shot(id);
    const next = await report('step');
    assert.equal(next.phase, 0);
    assert(next.scanTexture);
    assert.equal(next.sectionIndex, s.sectionIndex);
    assert.notDeepEqual(await planeSig(), sig);
    const color = page.getByRole('button', {
      name: id === 'cine-heart' ? 'MRI signal' : 'CT intensity',
      exact: true,
    });
    await color.click();
    assert.equal((await report()).scanTexture, false);
    assert.equal((await report()).scanContext, false);
    await color.click();
    for (const axis of ['x', 'y', 'z']) {
      await page.locator('.org-plane').nth({ x: 1, y: 2, z: 0 }[axis]).click();
      const cut = await report();
      assert.equal(cut.sectionAxis, axis);
      assert(cut.scanTexture && cut.sectionVoxels > 0);
    }
    await page.getByRole('button', { name: 'Enlarge active plane' }).click();
    assert((await report()).enlarged);
    await shot(id + '-detail');
    await page.getByRole('button', { name: 'Return to 3D', exact: true }).click();
    assert(!(await report()).enlarged);
    const before = Date.now();
    assert((await report('play')).playing);
    console.log(id, Date.now() - before + ' ms to preload');
    await page.waitForFunction(
      () => document.querySelector('.org-phase input').value !== '0',
      {},
      { timeout: 4000 },
    );
    assert(!(await report('pause')).playing);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(180);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot(id + '-phone');
    await page.locator('.levels [data-section=motion]').click();
    await page.locator('#section-menu a[data-page=motion]').click();
    await page.getByRole('dialog', { name: 'All motion studies' }).waitFor();
    await shot('list');
    await page.keyboard.press('Escape');
  }
  await page.goto(root + 'app/#/organ/ct-breath/ct-breath-left?phase=3&axis=y&cut=43');
  await page.waitForFunction(
    () =>
      location.hash.includes('ct-breath-left') &&
      document.querySelector('.org-layout:not([inert]) .org-heading')?.innerText.includes('Left lung'),
  );
  const left = await report();
  assert.equal(left.parts, 1);
  assert.equal(left.phase, 3);
  assert(left.scanTexture && left.sectionVoxels > 0);
  assert.deepEqual(issues, []);
  console.log('Gated scan views passed.');
} finally {
  await browser.close();
}
