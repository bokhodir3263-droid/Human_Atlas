import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base = process.argv[2] || 'http://localhost:8000/app/';
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 1370, height: 850 }, reducedMotion: 'reduce' });
  p.setDefaultTimeout(35000);
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  p.on('console', (m) => {
    if (m.type() === 'warning' || m.type() === 'error') console.log(m.text().slice(0, 165));
  });
  await p.route('**/*', (r) => {
    if (new URL(r.request().url()).origin === new URL(base).origin) return r.continue();
    errors.push(r.request().url());
    return r.abort();
  });
  async function shot(name) {
    const overflow = await p.evaluate(() =>
      [...document.querySelectorAll('.top, .view:not([hidden]) .studio-page, .lab-grid, .ref-layout')]
        .filter((x) => x.scrollWidth > x.clientWidth + 3)
        .map((x) => x.className),
    );
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + name + '.png' });
    assert.deepEqual(overflow, []);
    console.log('ok', name);
  }
  const loaded = () => p.waitForSelector('.lab-view output[data-ready=true]');
  await p.goto(base + '#/lab/left-foot');
  await loaded();
  await shot('lab');
  // The middle of the picture always lies on the model
  await p.locator('.lab-render canvas').click();
  await p.waitForSelector('.lab-info .lab-actions');
  await p.locator('.lab-tools button:text("Reset")').click();
  await p.locator('.lab-layers [value=bones]').click();
  assert.equal(await p.locator('.lab-layers [value=bones]').getAttribute('aria-pressed'), 'false');
  await p.locator('.lab-tools button:text("Reset")').click();
  await p.getByRole('searchbox', { name: 'Search this region' }).fill('abductor hallucis');
  await p.locator('.lab-list button').first().click();
  await p.getByRole('button', { name: 'Show only this', exact: true }).click();
  await p.waitForSelector('.lab-caption:text("Only the picked part is shown")');
  await shot('isolated');
  await p.locator('.lab-claim').first().click();
  await p.waitForSelector('#check-abductor-hallucis');
  await shot('checks');
  await p.locator('#check-abductor-hallucis a[href$="/286"]').click();
  await p.waitForSelector('.ref-article h2:text("abductor hallucis")');
  await shot('crosswalk');
  await p.goto(base + '#/reference/peripheral-nervous-system-organ-crosswalk/304');
  await p.waitForSelector('.ref-article .unresolved');
  await p.goto(base + '#/reference/all/UBERON%3A0002113');
  await p.waitForSelector('.ref-results button');
  assert.match(await p.locator('.ref-detail').innerText(), /UBERON:0002113/);
  await p.locator('.ref-search select').selectOption('kidney');
  await p.waitForSelector('.ref-article .ref-kicker:text("Kidney")');
  await p.locator('.ref-search input').fill('AQP2');
  await p.waitForSelector('.ref-article dd:has-text("AQP2")');
  await p.setViewportSize({ width: 390, height: 844 });
  await shot('ref-phone');
  await p.goto(base + '#/lab/right-foot');
  await loaded();
  await shot('lab-phone');
  await p.locator('.lab-title select').selectOption('left-hand');
  await p.waitForFunction(
    () =>
      document.querySelector('.lab-title select')?.value === 'left-hand' &&
      document.querySelector('.lab-view output')?.dataset.ready === 'true' &&
      document.querySelector('.lab-title small')?.textContent.includes('110'),
  );
  await shot('hand-phone');
  await p.goto(base + '#/reference/gaps');
  await p.waitForSelector('.gap-results a');
  await p.locator('[aria-label="Coverage table"]').selectOption('skeleton');
  await p.locator('[aria-label="Filter gaps"]').fill('metatarsal');
  await p.waitForSelector('.gap-results a');
  await shot('gaps-phone');
  await p.locator('.gap-results a').first().click();
  await p.waitForSelector('.ref-article h2');
  await p.setViewportSize({ width: 1240, height: 812 });
  await p.goto(base + '#/lab/brain');
  await loaded();
  await shot('brain');
  await p.goto(base + '#/lab/thorax');
  await p.waitForFunction(
    () =>
      document.querySelector('.lab-title small')?.textContent.includes('380') &&
      document.querySelector('.lab-view output')?.dataset.ready === 'true',
  );
  await shot('thorax');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
