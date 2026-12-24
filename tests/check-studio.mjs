// All specimens must work without any remote API.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = process.argv[2] || 'http://localhost:8000/app/';
const browser = await chromium.launch({
  channel: 'chrome',
  // GPU=1 draws on the graphics chip of a Mac, which leaves the processor free.
  args: process.env.GPU ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 1380, height: 860 }, reducedMotion: 'reduce' });
  p.setDefaultTimeout(40000);
  const errors = [],
    blocked = [];
  p.on('pageerror', (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 200));
  });
  await p.route('**/*', (r) => {
    if (new URL(r.request().url()).origin === new URL(base).origin) return r.continue();
    blocked.push(r.request().url());
    return r.abort();
  });
  const wait = async (fn, arg) => p.waitForFunction(fn, arg, { timeout: 120000 });
  const goto = async (path, sel) => {
    await p.evaluate((path) => (location.hash = '#/' + path), path);
    await wait((l) => window.__atlas.state.level === l, path.split('/')[0]);
    await p.waitForSelector(sel);
    await p.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    );
  };
  async function shot(name) {
    const over = await p.evaluate(() =>
      [...document.querySelectorAll('.top,.view:not([hidden]) .studio-page,.view:not([hidden]) .reader')]
        .filter((e) => e.scrollWidth > e.clientWidth + 4)
        .map((e) => [e.className, e.clientWidth, e.scrollWidth]),
    );
    console.log(name, over.length ? over : '');
    if (over.length) errors.push(name + ' overflow ' + JSON.stringify(over));
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + name + '.png' });
  }
  const open = async (id) => {
    await p.click('#modes');
    await p.click('[data-mode=' + id + ']');
  };
  await p.goto(base+'#/body/bp3d');
  await wait(() => window.__atlas?.body?.meshes.size > 0 && document.querySelector('#body-loading').hidden);
  console.log(
    'Opening',
    await p.evaluate(() => ({
      ms: Math.round(performance.now()),
      geometry: performance
        .getEntriesByType('resource')
        .filter((r) => r.name.endsWith('.glb'))
        .reduce((s, r) => s + r.encodedBodySize, 0),
    })),
  );
  await p.click('#modes');
  await shot('mode-chooser');
  assert.equal(await p.locator('.mode-grid a').count(), 38);
  await p.click('[data-mode=dissect]');
  await p.waitForSelector('#cut-axis');
  await p.selectOption('#cut-axis', 'y');
  await wait(() => window.__atlas.body.cutState?.axis === 'y');
  await shot('dissection');
  await p.click('#clear-cut');
  await p.click('.presets button:has-text("Muscles")');
  await wait(
    () => [...window.__atlas.body.systems.values()].filter((s) => s.state === 'on' && s.loaded).length === 6,
  );
  await shot('muscles');
  await p.click('.presets button:has-text("Overview")');
  await goto('body/bp3d/FMA7148', '#info .title');
  await wait(() => document.querySelector('#info').innerText.includes('Box around'));
  assert.equal(await p.evaluate(() => window.__atlas.body.meshes.get('FMA7148').userData.overview), false);
  await shot('detail');
  await open('radiology');
  await wait(() => document.querySelector('.reader .coords')?.textContent.includes('inside kidney left'));
  await shot('ct');
  await p.click('button:has-text("3D mask")');
  await p.waitForSelector('.mask-stage canvas');
  await p.waitForFunction(() => document.querySelector('.surface .coords')?.textContent.includes('file units'));
  await shot('ct-surface');
  await p.click('button:has-text("Back to sections")');
  await p.selectOption('[aria-label=Segmentation]', 'stomach');
  await wait(() => document.querySelector('.reader .coords').textContent.includes('inside stomach'));
  await p.selectOption('[aria-label="View plane"]', '0');
  await p.locator('[aria-label="Section"]').press('ArrowRight');
  await p.click('.reader button:has-text("3D projection")');
  await p.waitForSelector('.reader .projection canvas');
  await shot('ct-mip');
  await p.selectOption('[aria-label="Choose record"]', 'mr');
  await wait(() => document.querySelector('.reader canvas')?.width === 120);
  await shot('mr');
  await goto('microscope/em/er', '.reader .slice-frame canvas');
  await wait(() => document.querySelector('.reader .coords').textContent.includes('inside Endoplasmic'));
  await shot('em');
  await p.click('button:has-text("3D mask")');
  await p.waitForSelector('.mask-stage canvas');
  await p.waitForFunction(() => document.querySelector('.surface .coords')?.textContent.includes('nm'));
  await p.click('.surface button:has-text("Turn")');
  await shot('er-surface');
  await p.click('button:has-text("Back to sections")');
  await p.selectOption('[aria-label=Segmentation]', 'mito');
  await wait(() => document.querySelector('.reader .coords').textContent.includes('inside Mitochondria'));
  await goto('microscope/kidney', '.slide-frame img');
  await wait(() => document.querySelector('.slide-frame img').naturalWidth > 0);
  await p.locator('.slide-frame').press('+');
  assert.equal(await p.innerText('.reader output'), '1.3×');
  await shot('kidney-slide');
  await open('compare');
  await wait(() => [...document.querySelectorAll('.reader img')].filter((e) => e.naturalWidth).length === 2);
  await shot('compare');
  await p.selectOption('[aria-label="Record B"]', 'ct');
  await p.waitForSelector('.slice-frame canvas');
  await shot('compare-ct');
  await open('physiology');
  await p.waitForSelector('.trace canvas');
  await shot('ecg');
  await p.click('.lead-switch button:has-text("V3")');
  await p.click('.reader button:has-text("Play")');
  await wait(() => Number(document.querySelector('[aria-label="ECG sample"]').value) > 5);
  await p.click('.reader button:has-text("Pause")');
  assert.match(await p.innerText('.reader .coords'), /Lead V3.*mV/);
  await p.click('#modes');
  await p.click('button:has-text("Add view to presentation")');
  await p.click('[data-mode=present]');
  await p.waitForSelector('.deck-row');
  assert.equal(await p.locator('.deck-row').count(), 6);
  await p.locator('.deck-row [aria-label="Move up"]').last().click();
  await shot('presentation');
  await p.click('.section-head button:has-text("Present")');
  await p.waitForSelector('#sequence');
  await p.click('#sequence button:has-text("Next")');
  await p.waitForSelector('.reader canvas');
  await p.click('#sequence button:has-text("End")');
  await open('research');
  await p.waitForSelector('.records article');
  await shot('research');
  await p.fill('.section-head input', '4HHB');
  assert.ok(await p.locator('.records article').count());
  await p.click('#preferences');
  await p.selectOption('[aria-label="Open on launch"]', 'compare');
  await p.selectOption('[aria-label="Anatomy labels"]', 'off');
  await shot('settings');
  await p.click('.settings .accent');
  await p.goto(base + '?launch=1');
  await p.waitForSelector('#view-compare .slide-frame');
  assert.equal(await p.isHidden('#labels'), true);
  for (const [route, n, serial] of [
    ['pancreas', 8, 2],
    ['kidney', 11, 494],
    ['blood', 3, 4475],
  ]) {
    await goto('learn/' + route, '.field-guide');
    await shot('guide-' + route);
    await p.click('.field-guide .tools .accent');
    for (let i = 0; i < n; i++) {
      await wait((i) => document.querySelector('#sequence select')?.value === String(i), i);
      await wait(() => window.__atlas.state.level === location.hash.split('/')[1]);
      const level = await p.evaluate(() => window.__atlas.state.level);
      if (level === 'body')
        await wait(
          () =>
            document.querySelector('#body-loading').hidden &&
            window.__atlas.state.sex === location.hash.split('/')[2],
        );
      if (level === 'microscope') await wait(() => document.querySelector('.slide-frame img')?.naturalWidth > 0);
      if (level === 'radiology')
        await wait(() => document.querySelector('.coords')?.innerText.includes('inside pancreas'));
      if (level === 'scan')
        await wait(() => document.querySelector('#scan-loading').hidden && document.querySelector('.plane-img'));
      if (level === 'tissue')
        await wait(
          () => document.querySelector('#tissue-loading').hidden && document.querySelector('#tissue-svg svg'),
        );
      if (level === 'molecule')
        await wait(
          () =>
            window.__atlas.molecule.loaded === location.hash.split('/')[2] &&
            document.querySelector('#mol-loading').hidden,
        );
      if (i === n - 1) {
        await p.waitForSelector('.atom-id');
        assert.match(p.url(), new RegExp('/' + serial + '$'));
        await shot('guided-' + serial);
      }
      await p.click('#sequence .accent');
    }
    await p.waitForSelector('.field-guide h2');
    await p.locator('.field-guide article>.btn').first().click();
    await p.waitForSelector('.field-guide [role=status] a');
    console.log(route, 'all steps passed');
  }
  for (const [width, height] of [
    [390, 844],
    [320, 658],
    [1024, 768],
  ]) {
    await p.setViewportSize({ width, height });
    for (const [path, sel] of [
      ['learn/pancreas', '.field-guide'],
      ['compare', '.slide-frame'],
      ['radiology/ct', '.slice-frame'],
      ['physiology', '.trace'],
      ['research', '.records article'],
      ['present', '.deck-row'],
      ['body/bp3d', '#body-canvas'],
    ]) {
      await goto(path, sel);
      await shot(path.split('/')[0] + '-' + width);
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await goto('learn/kidney', '.field-guide');
  await p.click('.field-guide .tools .accent');
  await p.waitForSelector('.scale-track input');
  await p.locator('.scale-track input').press('End');
  await p.waitForSelector('#view-molecule:not([hidden])');
  await wait(() => document.querySelector('.atom-box')?.innerText.includes('41.121'));
  await shot('mobile-journey');
  assert.deepEqual(errors, []);
  assert.deepEqual(blocked, []);
  console.log('PASS');
} finally {
  await browser.close();
}
