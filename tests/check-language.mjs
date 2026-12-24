// The word list must agree with the English text, and every page must work in each language.
// Without --browser only the list is read. The browser part starts its own local server.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
Object.assign(globalThis, {
  location: { search: '' },
  localStorage: { getItem: () => null, setItem() {} },
  document: { documentElement: {}, addEventListener() {} },
});
const { translator, languages } = await import('../app/js/language.js');
const { allViews, organList, parts } = await import('../app/js/explore-data.mjs');
const { rhythms } = await import('../app/js/rhythm-paths.mjs');
const { notes, grades, actions, studies, painless, bends, adults, eyeTurns } = await import('../app/js/explore-facts.mjs');
const failures = [];
const numbers = (s) => (s.match(/\d+(?:[.,]\d+)*/g) || []).map((n) => n.replace(/,/g, '')).sort().join(' ');
const slots = (s) => (s.match(/\{n\}|\{\*\}/g) || []).join(' ');
for (const [code, name] of languages.slice(1)) {
  const list = fs.readFileSync(path.join(root, 'app/lang', code + '.txt'), 'utf8');
  const seen = new Set();
  let entries = 0;
  for (const [i, line] of list.split('\n').entries()) {
    if (!line.trim() || line[0] === '#') continue;
    const [from, to, more] = line.split(' => ');
    const where = 'app/lang/' + code + '.txt:' + (i + 1) + ' ';
    entries++;
    if (!from || !to || more !== undefined) failures.push(where + 'needs one " => " with text on both sides');
    else {
      if (seen.has(from)) failures.push(where + 'repeats ' + from);
      // A translation may not change, add or lose a measured value.
      if (numbers(from) !== numbers(to)) failures.push(where + 'numbers differ: ' + numbers(from) + ' and ' + numbers(to));
      if (slots(from).split(' ').sort().join() !== slots(to).split(' ').sort().join()) failures.push(where + 'slots differ');
      // Slots are filled in order, so different kinds may not trade places.
      else if (slots(from) !== slots(to)) failures.push(where + 'slots change their order');
    }
    seen.add(from);
  }
  const t = translator(list);
  assert.equal(t('A sentence nobody has translated yet'), null);
  assert.equal(t('  Settings '), '  ' + t('Settings') + ' ', 'Spaces around a text stay');
  assert.equal(t.english(t('Settings')), 'Settings', 'Words are found the other way round');
  const guides = fs.readFileSync(path.join(root, 'app/js/guides.js'), 'utf8');
  const tours = new Function(guides.slice(guides.indexOf('const guidePaths'), guides.indexOf('const ext =')) + ';return guidePaths')();
  for (const { name: tour, subtitle, steps, quiz } of Object.values(tours))
    for (const text of [tour, subtitle, ...steps.flatMap((s) => s.slice(1)), quiz[0], ...quiz[1], quiz[3]])
      if (!t(text)) failures.push(name + ' tour lacks: ' + text);
  // Every title, text and step of the organ pages
  const pageTexts = [...parts.flatMap((p) => [p.title, p.note]), ...organList.flatMap((o) => [o.title, o.note])];
  for (const v of allViews) pageTexts.push(v.title, v.about, ...(v.gap ? [v.gap] : []), ...(v.steps || []).flatMap((s) => [s.title, s.note]));
  for (const r of Object.values(rhythms)) pageTexts.push(r.title, ...[r.also, r.drawn].filter(Boolean), ...r.steps.map((s) => s.text));
  pageTexts.push(...allViews.flatMap((v) => studies[v.key] || []).map(([text]) => text));
  for (const group of [notes, grades, { actions }]) for (const list of Object.values(group)) pageTexts.push(...Object.values(list).map(([text]) => text));
  pageTexts.push(...Object.values(eyeTurns).map((m) => m.text), ...bends.flatMap((b) => [b.title, b.note]), ...painless.rows.map(([text]) => text), ...adults.rows.map((r) => r.title));
  for (const text of new Set(pageTexts)) if (!t(text)) failures.push(name + ' organ pages lack: ' + text);
  console.log(name + ':', entries, 'texts');
}

if (process.argv.includes('--browser')) {
  const { chromium } = await import(process.env.PLAYWRIGHT_PATH || 'playwright');
  const types = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', wasm: 'application/wasm', txt: 'text/plain; charset=utf-8', woff2: 'font/woff2' };
  const server = http.createServer((q, r) => {
    let file = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!file.startsWith(root + path.sep)) return r.writeHead(403).end();
    if (file.endsWith(path.sep)) file += 'index.html';
    if (!fs.existsSync(file)) return r.writeHead(404).end();
    r.writeHead(200, { 'Content-Type': types[path.extname(file).slice(1)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(r);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const base = 'http://127.0.0.1:' + server.address().port + '/app/';
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pages = ['explore/heart/cut/probe', 'explore/heart/move/rhythm', 'explore/spine/practise/herniated?q=3', 'explore/lung/zoom/drug', 'explore/spine/look/painless', 'explore/spine/move/bend', 'explore/ear/move/tones', 'explore/eye/look/inside', 'explore/eye/move/gaze', 'body/bp3d', 'anatomy', 'organ/beat', 'organ/sio-liver', 'organ/gait', 'sections/F/chest', 'scan', 'tissue', 'cell', 'molecule/4HHB', 'microscope/kidney', 'physiology', 'radiology/ct', 'learn/kidney', 'learn/kidney/quiz', 'reference', 'research', 'present', 'downloads', 'downloads/storage'];
  const open = async (language, width, height) => {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', locale: 'en-US' });
    const p = await context.newPage();
    const asked = [];
    p.on('pageerror', (e) => failures.push(language + ' ' + width + ' ' + e.message));
    p.on('request', (r) => asked.push(r.url()));
    await p.goto(base + (language === 'en' ? '' : '?lang=' + language) + '#/' + pages[0]);
    await p.waitForFunction(() => window.__atlas?.state?.level);
    return { p, context, asked };
  };
  const show = async (p, hash) => {
    await p.evaluate((hash) => (location.hash = '#/' + hash), hash);
    await p.waitForFunction((level) => window.__atlas.state.level === level, hash.split('/')[0]);
    await p.waitForTimeout(700);
  };
  // Controls that leave the window or cut their own words. English is the yardstick.
  const crowded = (p) =>
    p.evaluate(() =>
      [...document.querySelectorAll('.top, .top button, .top a, .studio-page, .reader, button, select, label, h1, h2, h3')]
        .filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest('.spoken,[hidden]'))
        .filter((e) => {
          const box = e.getBoundingClientRect(), style = getComputedStyle(e);
          if (!box.width || box.bottom < 0 || box.top > innerHeight) return false;
          if (style.textOverflow === 'ellipsis' || e.closest('nav,[role=tree],[role=tablist]')?.scrollWidth > innerWidth) return false;
          let frame = e.parentElement;
          while (frame && !/auto|scroll/.test(getComputedStyle(frame).overflowX)) frame = frame.parentElement;
          if (!frame && e.matches('button, select, a') && box.left < innerWidth && box.right > innerWidth + 1) return true;
          return (e.closest('.top') && (box.right > innerWidth + 1 || box.left < -1)) || (e.childElementCount === 0 && e.scrollWidth > e.clientWidth + 2 && style.display !== 'inline' && style.overflowX !== 'auto');
        })
        .map((e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + '.' + e.className),
    );
  const sizes = [[320, 640], [390, 844], [1024, 768], [1380, 860]];
  async function layout([width, height]) {
    const found = {};
    for (const language of languages.map(([code]) => code)) {
      const { p, context, asked } = await open(language, width, height);
      for (const hash of pages) {
        await show(p, hash);
        const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        const list = await crowded(p);
        if (language === 'en') found[hash] = list;
        else {
          if (wide > 1) failures.push([language, width, hash, 'is', wide, 'px too wide'].join(' '));
          const extra = list.filter((name) => !found[hash].includes(name));
          if (extra.length) failures.push([language, width, hash, 'cuts', ...extra].join(' '));
        }
        if (process.env.SHOTS && language !== 'en') await p.screenshot({ path: path.join(process.env.SHOTS, language + '-' + width + '-' + hash.replace(/\W+/g, '-') + '.png') });
      }
      if (language === 'en') assert.ok(!asked.some((url) => url.includes('/lang/')), 'English loads no word list');
      await context.close();
    }
    console.log(width, 'px:', pages.length, 'pages in', languages.length, 'languages');
  }
  // The controls of the header may not cover each other, in English either.
  const covered = (p) =>
    p.evaluate(() => {
      const items = [...document.querySelectorAll('.top a, .top button, .top input[type=search], .top .search')].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 2);
      const name = (e) => '"' + (e.innerText?.trim() || e.id || e.className) + '"';
      const found = [];
      for (const [i, a] of items.entries())
        for (const b of items.slice(i + 1)) {
          if (a.contains(b) || b.contains(a)) continue;
          const [x, y] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
          if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1 && !a.closest('.search')?.contains(b)) found.push(name(a) + ' and ' + name(b));
        }
      const wide = items.filter((e) => e.getBoundingClientRect().right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2 && e.tagName !== 'INPUT' && getComputedStyle(e).display !== 'inline');
      return [...found.map((f) => f + ' overlap'), ...wide.map((e) => name(e) + ' does not fit')];
    });
  async function header() {
    const widths = [320, 360, 390, 414, 480, 560, 640, 700, 768, 860, 921, 980, 1024, 1100, 1220, 1280, 1380, 1440, 1600];
    for (const [language] of languages) {
      const { p, context } = await open(language, widths[0], 800);
      for (const hash of ['body/bp3d', 'organ/beat', 'molecule/4HHB'])
        for (const width of widths) {
          if (width === widths[0]) await show(p, hash);
          await p.setViewportSize({ width, height: 800 });
          await p.waitForTimeout(120);
          for (const problem of await covered(p)) failures.push([language, width, hash, 'header:', problem].join(' '));
          if (width === widths.at(-1)) await p.setViewportSize({ width: widths[0], height: 800 });
        }
      await context.close();
    }
    console.log('header at', widths.length, 'widths');
  }
  async function use() {
    const { p, context } = await open('en', 1380, 860);
    p.setDefaultTimeout(20000);
    assert.equal(await p.getAttribute('html', 'lang'), 'en');
    await p.click('#language');
    await p.waitForFunction(() => document.documentElement.lang === 'uz' && document.querySelector('#preferences')?.title !== 'Settings');
    // The choice stays after a new visit, without a word in the address.
    await p.goto(base + '#/tissue');
    await p.reload();
    await p.waitForFunction(() => document.documentElement.lang === 'uz' && document.querySelectorAll('.cards .card').length > 5);
    // Filters compare names in the data, so they must work in both languages.
    const kinds = await p.$$eval('.cards .k', (all) => new Set(all.map((e) => e.textContent)).size);
    const menu = p.locator('select').filter({ has: p.locator('option') }).first();
    const before = await p.locator('.cards .card:visible').count();
    const option = await p.evaluate(() => document.querySelector('.cards .card:last-child').dataset.organ);
    for (const s of await p.$$('select')) {
      const has = await s.evaluate((s, option) => [...s.options].some((o) => o.value === option), option);
      if (has) await s.selectOption(option);
    }
    const after = await p.locator('.cards .card:visible').count();
    assert.ok(kinds > 3 && after > 0 && after < before, 'The organ filter works: ' + before + ' to ' + after);
    await menu.count();
    await show(p, 'organ/sio-liver');
    // Search takes words in the chosen language and names in English.
    for (const [typed, name] of [['yurak', 'yurak'], ['buyrak', 'buyrak'], ['liver', 'jigar']]) {
      await p.keyboard.press('/');
      await p.locator('#search').fill(typed);
      await p.waitForFunction((name) => document.querySelector('#search-results li')?.innerText.toLowerCase().includes(name), name);
      await p.keyboard.press('Escape');
    }
    await p.click('#language');
    await p.waitForFunction(() => document.documentElement.lang === 'en' && document.querySelector('#preferences')?.title === 'Settings');
    await context.close();
    console.log('switch, filter and search work');
  }
  try {
    const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
    const parts = { use: [use], header: [header], layout: sizes.map((size) => () => layout(size)) };
    // One size can run on its own, for example --only=390.
    for (const size of sizes) parts[size[0]] = [() => layout(size)];
    const jobs = [...(parts[only] || [...parts.use, ...parts.header, ...parts.layout])];
    const work = async () => {
      for (let job; (job = jobs.shift()); ) await job().catch((e) => failures.push(e.message.split('\n').slice(0, 3).join(' ')));
    };
    await Promise.all([work(), work(), work()]);
  } finally {
    await Promise.race([browser.close(), new Promise((done) => setTimeout(done, 5000))]);
    server.closeAllConnections();
    server.close();
  }
}
for (const failure of failures) console.log('FAIL', failure);
console.log(failures.length ? failures.length + ' problems' : 'language checks passed');
process.exit(failures.length ? 1 : 0);
