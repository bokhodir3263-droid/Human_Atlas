// Local navigation, keyboard and view persistence. Run behind the static server.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const p = await browser.newPage({ viewport: { width: 1440, height: 890 }, reducedMotion: 'reduce' });
// Software rendering needs several seconds for the first model, more on a busy computer.
p.setDefaultTimeout(25000);
const errors = [];
p.on('pageerror', (e) => {
  console.error(e);
  errors.push(e.message);
});
p.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
});
const base = process.env.ATLAS_URL || 'http://127.0.0.1:8000';
const shot = async (name) => {
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/nav-' + name + '.png' });
};
const button = (name) => p.getByRole('button', { name, exact: true });
const key = (k) => p.keyboard.press(k);
const state = () =>
  p.evaluate(async () => await (await document.querySelector('#view-organ .studio-page').viewerReady)());
const openModel = async (name) => {
  await p.goto(base + '/app/#/organ/' + name);
  await p.waitForSelector('.org-layout:not([inert])');
};
async function layout(width, height) {
  await p.setViewportSize({ width, height });
  await p.waitForTimeout(80);
  const issues = await p.evaluate(() =>
    [
      ...document.querySelectorAll(
        '.top,.levels,.contents,.section-menu,dialog[open],.org-layout,.org-middle,.org-toolbar,.tray,.search-results:not([hidden]),.motion-head,.top-tools',
      ),
    ]
      .filter((e) => {
        const b = e.getBoundingClientRect();
        // On wide windows the open section reaches into the contents beside the bar.
        const reaches = innerWidth > 920 && e.matches('.levels');
        return (
          b.width > 0 &&
          (b.left < -1 || b.right > innerWidth + 1 || (!reaches && e.scrollWidth > e.clientWidth + 3))
        );
      })
      .map((e) => [e.className, e.clientWidth, e.scrollWidth]),
  );
  assert.deepEqual(issues, [], width + ' width ' + JSON.stringify(issues));
}
try {
  await openModel('ct-heart?spread=36&yaw=-15');
  const initial = await state();
  const grip = p.getByRole('separator', { name: 'Resize the contents' });
  await grip.focus();
  await key('Shift+ArrowRight');
  assert.equal(await grip.getAttribute('aria-valuenow'), '320');
  // Focus leaves the model alone in the window, Escape brings the lists back.
  const stage = async () => (await p.locator('.org-stage').boundingBox()).width;
  const beside = await stage();
  await key('F');
  await p.waitForSelector('body.immersed');
  assert(await p.locator('.contents').isHidden());
  assert((await stage()) > beside + 300);
  await key('Escape');
  await p.waitForSelector('body:not(.immersed)');
  await key('[');
  assert(await p.locator('.org-sidebar').isHidden());
  assert(await p.locator('.contents').isHidden());
  await button('Show the contents').click();
  assert(await p.locator('.org-sidebar').isVisible());
  await button('Saved views').click();
  await p.getByLabel('View name').fill('A closer look');
  await button('Save view').click();
  await shot('saved');
  await key('Escape');
  await p.click('#modes');
  await shot('modes');
  const filter = p.getByLabel('Find a page or study');
  const query = async (q) => filter.fill(q);
  const searchY = (await filter.boundingBox()).y;
  await query('blood flow');
  assert.equal((await filter.boundingBox()).y, searchY);
  const options = p.locator('dialog .mode-grid [data-study]');
  assert.deepEqual(await options.evaluateAll((a) => a.map((v) => v.dataset.study)), [
    'cmr-flow',
    'inlet-flow',
  ]);
  await shot('study-options');
  await key('ArrowDown');
  assert(await options.first().evaluate((a) => a === document.activeElement));
  await key('ArrowDown');
  assert(await options.last().evaluate((a) => a === document.activeElement));
  await key('ArrowUp');
  await key('ArrowUp');
  assert(await filter.evaluate((a) => a === document.activeElement));
  await query('CT breathing');
  assert.equal(await options.first().getAttribute('href'), '#/organ/ct-breath?play=1&sections=1');
  await query('beating heart');
  assert.equal(await options.first().getAttribute('data-study'), 'beat');
  await query('torso');
  assert.equal(await p.locator('dialog .mode-grid a:visible').count(), 1);
  await query('');
  await p.click('[data-mode=specimen]');
  await p.waitForFunction(() => location.hash.startsWith('#/organ/sio-set-heart'));
  await p.waitForSelector('.contents a[data-page=specimen][aria-current=page]');
  assert.equal(await p.locator('dialog[open]').count(), 0);
  await p.goBack();
  await p.waitForSelector('.org-layout[data-model="ct-heart"]:not([inert])');
  await p.click('#modes');
  await p.click('[data-mode=motion]');
  await p.waitForSelector('.org-study-dialog[open]');
  assert.equal(await p.locator('dialog[open]').count(), 1);
  await key('Escape');
  assert.equal((await state()).id, initial.id);
  await p.click('#preferences');
  await shot('settings');
  await button('Pinned pages').click();
  await shot('custom');
  for (const name of ['Tissue units', 'Walking', 'Microscope']) await button('Pin ' + name).click();
  await button('Unpin Tissue units').click();
  await button('Move Microscope up').click();
  await button('Done').click();
  assert.equal(await p.locator('.levels button:visible').count(), 5);
  assert.deepEqual(await p.locator('.pins a').allInnerTexts(), ['Microscope', 'Walking']);
  // Looking into another section must leave the open page alone until a page is chosen.
  const open = p.url();
  await p.locator('.levels [data-section=motion]').click();
  await p.waitForSelector('#section-menu a[data-page=beat]');
  assert.equal(p.url(), open);
  assert(await p.locator('.org-stage').isVisible());
  await shot('section');
  await p.locator('#section-menu .still-open button').click();
  assert.equal(await p.locator('#section-menu').count(), 0);
  assert.equal(p.url(), open);
  await p.locator('.levels [data-section=motion]').click();
  await p.locator('#section-menu a[data-page=beat]').click();
  await p.waitForSelector('.contents a[data-page=beat][aria-current=page]');
  assert(await p.locator('#return').isHidden());
  // A link inside a page that leads into another section offers the way back to the same view.
  await p.waitForSelector('.org-layout:not([inert])');
  const from = await p.evaluate(() => location.hash);
  await p.evaluate(() => {
    const a = Object.assign(document.createElement('a'), { href: '#/research', textContent: 'Research' });
    a.id = 'leave';
    document.querySelector('#view-organ').append(a);
  });
  await p.waitForSelector('#leave[data-goes]');
  await p.evaluate(() => document.querySelector('#leave').click());
  await p.waitForSelector('.records article');
  assert(await p.locator('#return').isVisible());
  await shot('return');
  await p.locator('#return').click();
  await p.waitForSelector('.org-layout:not([inert])');
  assert.equal(await p.evaluate(() => location.hash), from);
  assert(await p.locator('#return').isHidden());
  await p.locator('.contents .pages a[data-page=motion]').click();
  await shot('motion');
  await p.locator('.org-study-dialog a[href*="organ/running"]').click();
  await p.waitForSelector('.motion-lab[data-ready]');
  await button('Saved views').click();
  await p.locator('.nav-views a').click();
  await p.waitForSelector('.org-layout:not([inert])');
  const reopened = await state();
  assert.equal(reopened.id, initial.id);
  assert.equal(reopened.spread, 36);
  assert.equal(reopened.yaw, initial.yaw);
  await p.reload();
  await p.waitForSelector('.org-layout:not([inert])');
  assert.equal(await grip.getAttribute('aria-valuenow'), '320');
  assert.deepEqual(await p.locator('.pins a').allInnerTexts(), ['Microscope', 'Walking']);
  await button('Saved views').click();
  await button('Remove A closer look').click();
  await p.locator('.nav-note button').click();
  assert.equal(await p.locator('.nav-views a').count(), 1);
  await key('Escape');
  await p.keyboard.press('Control+k');
  await p.fill('#search', 'left kidney ct');
  await p.locator('.search-scopes button', { hasText: 'Scans' }).click();
  await shot('search');
  assert.match(await p.locator('#search-results').innerText(), /Left kidney/i);
  await key('Enter');
  await p.waitForFunction(() => location.hash.startsWith('#/organ/ct-atlas/ct-atlas-kidney-left'));
  await p.waitForSelector('.org-layout:not([inert])');
  for (const width of [
    1440, 1280, 1152, 1100, 1080, 1024, 960, 921, 920, 820, 768, 690, 600, 510, 450, 390, 375, 320,
  ]) {
    await layout(width, 800);
    if (width === 390 || width === 320 || width === 1024 || width === 1440) await shot('model-' + width);
  }
  await button('Search').click();
  await p.fill('#search', 'blood');
  await p.locator('.search-scopes button', { hasText: 'Motion' }).click();
  await layout(320, 660);
  await shot('phone-search');
  await key('Escape');
  await p.click('#modes');
  await layout(320, 660);
  await shot('phone-modes');
  await query('squat');
  await layout(320, 660);
  await shot('phone-study-options');
  await key('Enter');
  await p.waitForSelector('.motion-lab[data-ready]');
  assert.match(p.url(), /organ\/squat/);
  assert.equal(await p.locator('dialog[open]').count(), 0);
  await p.click('#preferences');
  await layout(320, 660);
  await shot('phone-settings');
  await key('Escape');
  await p.locator('.levels [data-section=motion]').click();
  await p.waitForSelector('#section-menu a[data-page=gait][aria-current=page]');
  await layout(320, 660);
  await key('Escape');
  assert.equal(await p.locator('#section-menu').count(), 0);
  await p.locator('.levels [data-section=motion]').click();
  await p.locator('#section-menu a[data-page=motion]').click();
  await p.waitForSelector('.org-study-dialog[open]');
  await layout(320, 660);
  await shot('phone-motion');
  await key('Escape');
  await key('?');
  await p.waitForSelector('.nav-help');
  await key('Escape');
  assert.deepEqual(errors, []);
  // Drop one file once, first an early script, then one that opens later, then a stylesheet. The page must recover alone.
  for (const file of ['js/navigation.js', 'js/organ.js', 'css/organ.css']) {
    const q = await browser.newPage();
    let dropped = 0;
    await q.route('**/app/' + file + '*', (r) => (dropped++ ? r.continue() : r.abort('connectionreset')));
    await q.goto(base + '/app/#/organ/ct-heart');
    await q.waitForSelector('.org-layout:not([inert])', { timeout: 40000 });
    assert(dropped >= 2, file + ' was not requested again');
    await q.close();
  }
  console.log(
    'Navigation, sections, the way back, preferences, shortcuts, saved routes, focus, scope filters and 320–1440 px layouts passed.',
  );
} finally {
  await browser.close();
}
