import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || 'playwright');
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const errors = [];
  p.setDefaultTimeout(120000);
  p.on('pageerror', (e) => {
    console.error(e);
    errors.push(e.message);
  });
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 240));
  });
  const base = process.argv[2] || 'http://localhost:8000/app/';
  await p.route('**/*', (r) =>
    new URL(r.request().url()).origin === new URL(base).origin ? r.continue() : r.abort(),
  );
  const shot = async (name) => {
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + name + '.png' });
    console.log(name);
  };
  const hash = async (h) => p.evaluate((h) => (location.hash = '#/' + h), h);
  await p.goto(base + '#/body/bp3d');
  await p.waitForFunction(
    () => window.__atlas?.body?.meshes.size && document.querySelector('#body-loading').hidden,
  );
  await p.waitForSelector('.landmark');
  await shot('overview');
  await p.click('[data-action=study]');
  await p.waitForSelector('.landmark:has-text("Reveal 1")');
  await p.locator('.landmark span').first().click();
  assert.match(await p.locator('.landmark').first().innerText(), /mandible/i);
  await p.click('[data-action=study]');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(900);
  await shot('mobile');
  await p.click('#search-button');
  await p.fill('#search', 'stomach');
  await shot('search');
  await p.press('#search', 'Enter');
  await p.waitForFunction(() => window.__atlas.state.selected === 'FMA7148');
  await p.click('#open-info');
  await shot('stomach');
  await hash('molecule/4HHB/4431');
  await p.waitForSelector('.atom-id', { state: 'attached' });
  await p.click('#open-info');
  await shot('mobile-atom');
  await p.setViewportSize({ width: 1400, height: 850 });
  await p.waitForSelector('.atom-id');
  await p.waitForTimeout(750);
  await shot('iron');
  assert.match(await p.innerText('.atom-box'), /18.362/);
  await p.click('.atom-actions button');
  await p.fill('.atom-box input', '4432');
  await p.press('.atom-box input', 'Enter');
  await p.waitForFunction(() => document.querySelector('.atom-box')?.innerText.includes('Distance in model'));
  await shot('measure');
  await hash('molecule/4NEF/494');
  await p.waitForFunction(() => document.querySelector('.atom-box')?.innerText.includes('41.121'));
  await shot('carbon');
  for (const { id } of await p.evaluate(() => window.__atlas.data.molecules.items)) {
    await hash('molecule/' + id);
    await p.waitForFunction(
      (id) =>
        window.__atlas.molecule.loaded === id &&
        window.__atlas.molecule.atoms.size > 0 &&
        document.querySelector('#mol-loading').hidden,
      id,
    );
    console.log('Coordinates loaded', id);
  }
  await hash('tissue');
  await p.waitForSelector('#tissue-grid img');
  await shot('tissues');
  await hash('scan');
  await p.waitForSelector('.projection.model[data-ready] canvas');
  await shot('scan-model');
  await p.click('#scan-model');
  await p.waitForSelector('.plane-img');
  await shot('scan');
  await p.click('#projection');
  await p.waitForSelector('.projection canvas');
  await p.locator('.projection input').first().press('ArrowRight');
  await shot('projection');
  await p.click('#projection');
  await p.waitForSelector('.plane-img');
  await hash('scan/kidney-s-20-28-voi04-10um/11,22,33/volume,45,70');
  await p.waitForFunction(() => document.querySelector('.projection .idline')?.innerText.includes('45°'));
  assert.deepEqual(await p.evaluate(() => window.__atlas.scan.pos), [11, 22, 33]);
  await hash('cell');
  await p.waitForSelector('#cell-content .card');
  await p.click('.filter-row [value=AQP2]');
  await p.waitForSelector('.matrix a[href="#/molecule/4NEF"]');
  await shot('cells');
  await p.fill('#search', 'vertebrate heart');
  assert.match(await p.innerText('#search-results'), /Uberon/);
  await p.fill('#search', 'stomach');
  await p.press('#search', 'Enter');
  await p.waitForFunction(
    () => window.__atlas.state.selected === 'FMA7148' && window.__atlas.state.level === 'body',
  );
  assert.deepEqual(errors, []);
  console.log('PASS');
} finally {
  await browser.close();
}
