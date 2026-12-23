// Full browser pass without network data. Run from the repository root.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base = process.argv[2] || 'http://localhost:8000/app/';
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  p.setDefaultTimeout(65000);
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.log('error', e.message.slice(0, 130));
  });
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await p.route('**/*', (r) => {
    if (new URL(r.request().url()).origin !== new URL(base).origin) {
      errors.push(r.request().url());
      return r.abort();
    }
    return r.continue();
  });
  const shot = async (name) => {
    const overflow = await p.evaluate(() =>
      [...document.querySelectorAll('.top, .view:not([hidden]) .studio-page, .ct-work, .ct-pane:not([hidden])')]
        .filter((el) => el.scrollWidth > el.clientWidth + 3)
        .map((el) => el.className),
    );
    if (overflow.length) errors.push(name + ' overflow ' + overflow);
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + name + '.png' });
    console.log(name, overflow.join(','));
  };
  const go = async (path) => p.evaluate((path) => (location.hash = '#/' + path), path);
  // Wait for a committed render at the requested z, including when both slabs are cached.
  const native = (z) =>
    p.waitForFunction(
      (z) =>
        document.querySelector('.ct-voxel')?.textContent.endsWith('Z ' + z + ' mm') &&
        document.querySelector('.ct-native')?.textContent.includes('HU'),
      z,
    );
  const waitFull = () =>
    p.waitForFunction(() => document.querySelector('[data-plane=coronal] .ct-meta')?.textContent.includes('2 mm'));
  await p.goto(base + '#/sections/F/feet');
  await native(68);
  await waitFull();
  await shot('foot');
  const first = await p.locator('.ct-native').textContent();
  assert.equal(first, '328 HU · native voxel');
  await p.locator('.ct-work [data-region=chest]').click();
  await native(1360);
  await shot('three-planes');
  assert.equal(await p.locator('.ct-native').textContent(), '7 HU · native voxel');
  const z = await p.locator('[aria-label="Axial slice"]').inputValue();
  await p.locator('[data-plane=axial] canvas').click({ position: { x: 101, y: 100 } });
  assert.equal(await p.locator('[aria-label="Axial slice"]').inputValue(), z);
  await p.locator('[data-plane=coronal] button:has-text("Brightest")').click();
  await p.locator('.ct-window button:has-text("Bone")').click();
  await shot('mip');
  await p.locator('[data-plane=axial] [aria-label^="Expand"]').click();
  assert.equal(await p.locator('.ct-pane:visible').count(), 1);
  await p.locator('.ct-head button:has-text("Reset")').click();
  assert.equal(await p.locator('.ct-pane:visible').count(), 3);
  await p.locator('.ct-work [data-region=feet]').click();
  await native(68);
  assert.equal(await p.locator('.ct-native').textContent(), first);
  await p.locator('[aria-label="CT series"]').selectOption('M');
  await p.waitForSelector('[aria-label="CT series"] option[value=M]:checked', { state: 'attached' });
  await p.waitForFunction(() => document.querySelector('.ct-coverage')?.textContent.includes('1,245'));
  await waitFull();
  await native(161);
  assert.equal(await p.locator('.ct-native').textContent(), '-103 HU · native voxel');
  await p.setViewportSize({ width: 390, height: 844 });
  await shot('phone-ct');
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto(base+'#/anatomy');
  const f = p.frameLocator('#regional');
  const ready = () => f.locator('canvas').waitFor();
  await ready();
  await f.locator('#region-view-select').waitFor();
  await p.waitForTimeout(2600);
  await shot('regional');
  const act = (name) => f.getByRole('button', { name, exact: true }).first().click();
  await p.locator('#search').fill('right median nerve');
  await p.locator('#search').press('Enter');
  await p.waitForURL('**/#/anatomy/part/**');
  await f.getByRole('heading', { name: 'Median nerve', exact: true }).first().waitFor();
  await go('anatomy/part/' + encodeURIComponent('Lateral temporomandibular ligament.l'));
  await f
    .locator('aside:visible')
    .getByText(/The source suffix conflicts/)
    .waitFor();
  console.log('Flagged side in profile');
  await act('Individual parts');
  await f.locator('select[aria-label=System]').selectOption('nerves');
  await f.locator('select[aria-label=Side]').selectOption('right');
  await f.locator('#anatomy-search').fill('median nerve');
  await f.locator('.parts button').first().click();
  await f.getByRole('button', { name: 'Show only this', exact: true }).first().waitFor();
  await act('Show only this');
  await f.getByText('Only the picked part is shown').waitFor();
  await p.waitForTimeout(1100);
  await shot('single');
  assert.match(await f.locator('aside').last().innerText(), /right/i);
  await f.locator('.part-actions:visible').getByRole('button', { name: 'Show all', exact: true }).click();
  await f.locator('.part-actions:visible').getByRole('button', { name: 'Hide', exact: true }).click();
  await f.locator('aside').first().getByRole('button', { name: /Undo/ }).click();
  await act('Layers');
  await act('Show only Nerves');
  assert.equal(await f.locator('aside input[type=range]').count(), 1);
  await f.locator('.solo[aria-pressed=true]:visible').click();
  await f.locator('#region-view-select').selectOption('upper-limb');
  assert.equal(await f.locator('#region-view-select option').count(), 11);
  await p.locator('#search').fill('Biceps brachii');
  await p.locator('#search').press('Enter');
  await f.getByRole('heading', { name: 'Biceps brachii' }).first().waitFor();
  await f
    .getByRole('button', { name: /Show sites on left arm/ })
    .first()
    .click();
  await f.locator('#opacity-bones').evaluate((el) => {
    el.focus();
  });
  await p.keyboard.press('ArrowLeft');
  await p.waitForTimeout(1200);
  const before = await f.locator('#opacity-bones').inputValue();
  await shot('attachments');
  await act('Share view');
  await p.waitForURL('**/#/anatomy/view/**');
  const shared = p.url();
  assert(shared.includes('opacity') && shared.includes('att'));
  await p.reload();
  await ready();
  assert.equal(await f.locator('#opacity-bones').inputValue(), before);
  await f.getByRole('button', { name: 'Musculocutaneous nerve', exact: true }).first().click();
  await f.getByRole('heading', { name: 'Musculocutaneous nerve' }).first().waitFor();
  await f.getByRole('tab', { name: 'Nerve map' }).click();
  await shot('nerve-map');
  const map = f.locator('#nerve-map-region-select:visible');
  const regions = await map.locator('option').evaluateAll((o) => o.map((el) => el.value));
  assert.equal(regions.length, 6);
  for (const region of regions) {
    await map.selectOption(region);
    assert.equal(await map.inputValue(), region);
    console.log('map', region);
    await f.locator('svg[aria-label^="Interactive"]:visible').first().waitFor();
  }
  await f.getByRole('tab', { name: 'Quiz' }).click();
  await shot('quiz');
  const quiz = f.locator('#quiz-mode-filter:visible');
  const modes = await quiz.locator('option').evaluateAll((o) => o.map((el) => el.value));
  assert.equal(modes.length, 5);
  for (const mode of modes.slice(1)) {
    await quiz.selectOption(mode);
    assert.equal(await quiz.inputValue(), mode);
    console.log('quiz', mode);
  }
  await f.getByRole('tab', { name: 'Facts' }).click();
  await go('anatomy/pancreas');
  await f.getByRole('heading', { name: 'Pancreas' }).first().waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1200);
  await shot('phone-profile');
  await f
    .getByRole('link', { name: /Insulin/ })
    .first()
    .click();
  await p.waitForURL('**/#/molecule/3I40/2');
  await p.waitForFunction(() => window.__atlas.molecule.loaded === '3I40');
  assert.deepEqual(errors, []);
  console.log('Regional and CT checks passed');
} finally {
  await browser.close();
}
