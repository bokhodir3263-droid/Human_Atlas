// Opens the atlas in headless Chrome and loads each level.
// Usage: serve the repo root (python3 -m http.server 8000), then
//   CHROME_PATH=/path/to/chrome node tests/check-app.mjs [http://localhost:8000/]
// Without CHROME_PATH it tries the optional package @sparticuz/chromium (Linux).
// The molecule level is only checked up to its request to RCSB PDB; if that host
// cannot be reached, the check reports it as "not checked", not as passed.
import puppeteer from 'puppeteer-core';

const base = process.argv[2] || 'http://localhost:8000/';
let executablePath = process.env.CHROME_PATH, extra = [];
if (!executablePath) {
  try { const c = (await import('@sparticuz/chromium')).default; executablePath = await c.executablePath(); extra = c.args; }
  catch { console.error('Set CHROME_PATH to a Chrome or Chromium binary.'); process.exit(2); }
}
// software rendering can take minutes for one pick of a 7-million-triangle body late in a long run
const browser = await puppeteer.launch({ executablePath, headless: 'shell', defaultViewport: { width: 1400, height: 860 }, protocolTimeout: 900000,
  args: [...extra, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const only = process.env.ATLAS_ONLY ? new RegExp(process.env.ATLAS_ONLY) : null; // run a subset while developing
const check = async (name, fn) => {
  if (only && !only.test(name)) return;
  try { const r = await fn(); console.log(r === 'skip' ? 'not checked' : 'ok', '-', name); }
  catch (e) { failed++; console.log('FAIL -', name, '-', e.message); }
};
const bodyReady = (sex, min) => page.waitForFunction((s, m) => window.__atlas?.state.sex === s && window.__atlas.body?.sex === s && document.querySelector('#body-loading').hidden && window.__atlas.body?.meshes.size >= m, { timeout: 300000 }, sex, min);

if (only) { await page.goto(base + 'app/', { waitUntil: 'domcontentloaded' }); await sleep(1500); }
await check('root page redirects to app/', async () => { await page.goto(base, { waitUntil: 'domcontentloaded' }); await sleep(1500); if (!new URL(page.url()).pathname.endsWith('/app/')) throw new Error(page.url()); });
await check('male body loads every part named in the catalog', async () => {
  await page.goto(base + 'app/#/body/male'); await bodyReady('male', 1);
  const r = await page.evaluate(() => [window.__atlas.body.meshes.size, Object.values(window.__atlas.catalog.nodes).filter((n) => n.m).length]);
  if (r[0] !== r[1]) throw new Error(`${r[0]} loaded, ${r[1]} in catalog`);
});
await check('a part can be selected and shows a sourced definition', async () => {
  const text = await page.evaluate(() => { const a = window.__atlas; a.select(Object.keys(a.catalog.nodes).find((k) => a.catalog.nodes[k].o === 'UBERON:0002113')); return document.querySelector('#info').innerText; });
  if (!/UBERON:0002113/.test(text) || !/Definition: Uberon/.test(text) || !/CC BY 4\.0/.test(text)) throw new Error('info panel incomplete');
});
await check('picking returns a named part under the pointer', async () => {
  await page.evaluate(() => { window.__atlas.select(null); window.__atlas.body.resetView(0); }); await sleep(500);
  const hit = await page.evaluate(() => { const c = document.querySelector('#body-canvas').getBoundingClientRect(); return window.__atlas.body.pick(c.left + c.width / 2, c.top + c.height * 0.35); });
  if (!hit) throw new Error('nothing picked at the chest');
});
await check('Back returns to the part and camera that were on screen', async () => {
  const snap = () => page.evaluate(() => ({ hash: location.hash, sel: window.__atlas.state.selected, cam: window.__atlas.body.getView().join(',') }));
  const [k1, k2] = await page.evaluate(() => { const n = window.__atlas.catalog.nodes; const ks = Object.keys(n).filter((k) => n[k].t); return [ks[10], ks[200]]; });
  const settled = () => page.waitForFunction(() => !window.__atlas.body.tween, { timeout: 120000 });
  await page.evaluate((k) => window.__atlas.select(k, { fly: true }), k1); await settled(); await sleep(400); const a = await snap();
  await page.evaluate((k) => window.__atlas.select(k, { fly: true }), k2); await settled(); await sleep(400);
  await page.goBack(); await sleep(600); await settled(); const b = await snap();
  if (!a.hash.endsWith(encodeURIComponent(k1)) || a.hash !== b.hash || a.sel !== b.sel || a.cam !== b.cam) throw new Error(JSON.stringify({ a, b }));
});
await check('a link with a camera reopens exactly that view', async () => {
  const cam = [0.31, 0.22, 0.57, 0.02, 0.11, 0.03];
  await page.evaluate((c) => { const k = Object.keys(window.__atlas.catalog.nodes).find((x) => window.__atlas.catalog.nodes[x].o === 'UBERON:0002113'); location.hash = `#/body/male/${k}/@${c.join(',')}`; }, cam); await sleep(600); await page.waitForFunction(() => !window.__atlas.body.tween, { timeout: 120000 });
  const got = await page.evaluate(() => ({ view: window.__atlas.body.getView(), o: window.__atlas.catalog.nodes[window.__atlas.state.selected]?.o }));
  if (got.o !== 'UBERON:0002113' || got.view.some((n, i) => Math.abs(n - cam[i]) > 2e-3)) throw new Error(JSON.stringify(got));
});
await check('female body loads every part named in the catalog', async () => {
  await page.evaluate(() => document.querySelector('.seg button[data-sex="female"]').click()); await bodyReady('female', 1);
  const r = await page.evaluate(() => [window.__atlas.body.meshes.size, Object.values(window.__atlas.catalog.nodes).filter((n) => n.m).length]);
  if (r[0] !== r[1]) throw new Error(`${r[0]} loaded, ${r[1]} in catalog`);
});
await check('every tissue illustration opens with its legend', async () => {
  const ids = await page.evaluate(() => window.__atlas.data.tissue.items.map((t) => t.id));
  for (const id of ids) {
    await page.evaluate((i) => { location.hash = '#/tissue/' + i; }, id);
    await page.waitForFunction((i) => location.hash.endsWith(i) && document.querySelector('#tissue-svg svg') && document.querySelector('#tissue-loading').hidden && document.querySelectorAll('#tissue-legend li').length > 0, { timeout: 60000 }, id);
  }
});
await check('a tissue link selects the named group, and Back returns to the group before', async () => {
  const [id, g1, g2] = await page.evaluate(() => { const t = window.__atlas.data.tissue.items.find((x) => x.id === '2d-ftu-kidney-nephron'); const gs = t.cells.filter((c) => c.inSvg > 0).map((c) => c.group); return [t.id, gs[0], gs[1]]; });
  const state = () => page.evaluate(() => ({ hash: location.hash, on: document.querySelectorAll('#tissue-legend li.on').length, sel: document.querySelectorAll('#tissue-svg .sel').length }));
  await page.evaluate((i, g) => { location.hash = `#/tissue/${i}/${encodeURIComponent(g)}`; }, id, g1);
  await page.waitForFunction(() => document.querySelector('#tissue-legend li.on'), { timeout: 60000 });
  const a = await state(); if (a.on !== 1 || !a.sel) throw new Error('group not selected from the link');
  await page.evaluate((g) => { const t = window.__atlas.data.tissue.items.find((x) => x.id === '2d-ftu-kidney-nephron'); const i = t.cells.findIndex((c) => c.group === g); document.querySelectorAll('#tissue-legend li')[i].click(); }, g2); await sleep(400);
  const b = await state(); if (!b.hash.endsWith(encodeURIComponent(g2))) throw new Error('address did not follow the selection: ' + b.hash);
  await page.goBack(); await sleep(600);
  const c = await state(); if (c.hash !== a.hash || c.sel !== a.sel) throw new Error(JSON.stringify({ a, c }));
});
await check('cell level lists the outside libraries', async () => {
  await page.evaluate(() => { location.hash = '#/cell'; });
  await page.waitForFunction(() => document.querySelectorAll('#cell-content .card.static').length >= 1, { timeout: 10000 });
});
await check('scan level shows a measured piece with donor, DOI, license and a calibrated scale bar', async () => {
  await page.evaluate(() => { location.hash = '#/scan/kidney-s-20-28-voi04-10um'; });
  await page.waitForFunction(() => document.querySelectorAll('#scan-host canvas').length === 3 && document.querySelector('#scan-loading').hidden, { timeout: 60000 });
  const r = await page.evaluate(() => {
    const c = document.querySelector('#scan-host canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let lo = 255, hi = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i] < lo) lo = d[i]; if (d[i] > hi) hi = d[i]; }
    return { info: document.querySelector('#scan-info').innerText, bars: [...document.querySelectorAll('#scan-host .scalebar span')].map((x) => x.textContent), spread: hi - lo,
      boxes: document.querySelectorAll('#scan-host .within:not([hidden])').length, label: c.getAttribute('aria-label') || '' };
  });
  if (!/MEASURED SCAN/i.test(r.info) || !/S-20-28/.test(r.info) || !/10\.15151\/ESRF-DC-2191835557/.test(r.info) || !/CC BY 4\.0/.test(r.info) || !/same specimen/.test(r.info)) throw new Error('info panel incomplete: ' + r.info.slice(0, 200));
  if (r.bars.length !== 3 || r.bars[0] !== '500 µm') throw new Error('scale bars: ' + r.bars.join(', '));
  if (r.spread < 50) throw new Error('the slice is flat: grey spread ' + r.spread);
  if (r.boxes !== 3) throw new Error('the 2.5 µm piece should be boxed in all three slices at the start, got ' + r.boxes);
  if (!/slice at z = /.test(r.label)) throw new Error('no text alternative on the slice');
  // the whole-kidney piece must not show a box: the transform that would place the zoom is unverified
  await page.evaluate(() => { location.hash = '#/scan/kidney-s-20-28-whole'; });
  await page.waitForFunction(() => /Whole kidney/.test(document.querySelector('#scan-info .title')?.textContent || '') && document.querySelectorAll('#scan-host canvas').length === 3 && document.querySelector('#scan-loading').hidden, { timeout: 60000 });
  const w = await page.evaluate(() => ({ boxes: document.querySelectorAll('#scan-host .within').length, info: document.querySelector('#scan-info').innerText }));
  if (w.boxes) throw new Error('a location box is drawn on the whole kidney');
  if (!/different specimen, same anatomy/.test(w.info)) throw new Error('whole scan does not say it is another specimen');
});
await check('a kidney cell type lists its table markers and links to a measured structure', async () => {
  await page.evaluate(() => { location.hash = '#/tissue/2d-ftu-kidney-cortical-collecting-duct/Cortical_Collecting_Duct_Principal_Cell'; });
  await page.waitForFunction(() => /AQP2/.test(document.querySelector('#tissue-info')?.innerText || ''), { timeout: 20000 });
  const t = await page.evaluate(() => ({ text: document.querySelector('#tissue-info').innerText, link: document.querySelector('#tissue-info .markers a')?.getAttribute('href') }));
  if (!/PUBLISHED TABLE/i.test(t.text) || !/predicted markers/.test(t.text) || !/HGNC:634/.test(t.text) || t.link !== '#/molecule/4NEF') throw new Error('marker block incomplete: ' + t.link);
  await page.evaluate(() => { location.hash = '#/molecule/4NEF'; });
  await page.waitForFunction(() => /P41181/.test(document.querySelector('#mol-info')?.innerText || ''), { timeout: 20000 });
  const m = await page.evaluate(() => document.querySelector('#mol-info').innerText);
  if (!/related molecular example/.test(m) || !/CL:1000714/.test(m) || !/Komagataella/.test(m)) throw new Error('molecule panel does not explain the link');
});
await check('journey runs body, scan, drawing, cell, molecule, labels every transition and ends by naming what is missing', async () => {
  await page.evaluate(() => { location.hash = '#/body/male'; }); await bodyReady('male', 1);
  await page.evaluate(()=>document.querySelector('#btn-tour').click()); await sleep(1500);
  const seen = [];
  for (let i = 0; i < 14; i++) {
    const s = await page.evaluate(() => ({ title: document.querySelector('#tour-title').textContent, rel: document.querySelector('#tour-rel').hidden ? '' : document.querySelector('#tour-rel').textContent, src: document.querySelector('#tour-src').textContent,
      hash: location.hash, last: document.querySelector('#tour-next').textContent === 'Finish', body: document.querySelector('#tour-body').textContent, trail: document.querySelectorAll('#tour-trail button').length }));
    seen.push(s); if (s.last) break;
    await page.click('#tour-next'); await sleep(2500);
  }
  const levels = seen.map((s) => s.hash.split('/')[1]).join(' ');
  if (levels !== 'body body body scan scan scan tissue tissue molecule molecule') throw new Error('unexpected route: ' + levels);
  const labels = ['different specimen, same anatomy', 'same specimen', 'same specimen', 'illustration', 'illustration', 'related molecular example'];
  seen.slice(3, 9).forEach((s, i) => { if (!s.rel.toLowerCase().startsWith(labels[i])) throw new Error(`step ${i + 4} is labelled "${s.rel.slice(0, 50)}", expected "${labels[i]}"`); if (!s.src) throw new Error(`step ${i + 4} names no source`); });
  const end = seen[seen.length - 1];
  if (!end.last || !/ends here/.test(end.title) || !/Still missing/.test(end.body) || !/Microscopy/.test(end.body) || end.trail !== 10) throw new Error('unexpected last step: ' + JSON.stringify(end).slice(0, 300));
  await page.click('#tour-next');
});
await check('viewing aids: cut plane hides and unpicks parts, keyboard turns the model, part size and synonym search work', async () => {
  await page.evaluate(() => { location.hash = '#/body/male'; }); await bodyReady('male', 1);
  await page.evaluate(() => { window.__atlas.select(null); window.__atlas.body.showAll(); window.__atlas.body.isolate(null); window.__atlas.body.resetView(0); }); await sleep(600);
  const r = await page.evaluate(async () => {
    const a = window.__atlas, out = {}, pause = (ms) => new Promise((f) => setTimeout(f, ms));
    const cv = document.querySelector('#body-canvas').getBoundingClientRect(), at = [cv.left + cv.width / 2, cv.top + cv.height * 0.3];
    out.before = a.body.pick(...at);
    const sel = document.querySelector('#cut-axis'), sl = document.querySelector('#cut');
    sel.value = 'y'; sel.dispatchEvent(new Event('change')); sl.value = 30; sl.dispatchEvent(new Event('input')); await pause(400);
    out.after = a.body.pick(...at); out.badge = document.querySelector('#body-badge').textContent;
    sel.value = ''; sel.dispatchEvent(new Event('change')); await pause(300);
    out.restored = a.body.pick(...at); out.badgeOff = document.querySelector('#body-badge').hidden || !/Cut open/.test(document.querySelector('#body-badge').textContent);
    const v0 = JSON.stringify(a.body.getView()); const c = document.querySelector('#body-canvas'); c.focus();
    c.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); out.turned = v0 !== JSON.stringify(a.body.getView());
    out.label = c.getAttribute('aria-label') || '';
    a.select(Object.keys(a.catalog.nodes).find((k) => a.catalog.nodes[k].o === 'UBERON:0002113')); await a.body.refine('urinary-system'); await pause(100); out.size = /Box around .* mm/.test(document.querySelector('#info').innerText);
    const s = document.querySelector('#search'); s.value = 'vertebrate heart'; s.dispatchEvent(new Event('input'));
    out.search = [...document.querySelectorAll('#search-results li')].map((x) => x.innerText).join(' / '); s.value = ''; s.dispatchEvent(new Event('input'));
    return out;
  });
  if (!r.before) throw new Error('nothing under the pointer before the cut');
  if (r.after !== null || !/Cut open/.test(r.badge)) throw new Error(`after the cut the pointer still hits ${r.after}; badge "${r.badge}"`);
  if (r.restored !== r.before || !r.badgeOff) throw new Error('the cut did not go away');
  if (!r.turned) throw new Error('arrow key did not turn the model'); if (!/keyboard/.test(r.label)) throw new Error('canvas has no text alternative');
  if (!r.size) throw new Error('no size line for the kidney'); if (!/heart/.test(r.search) || !/Uberon/.test(r.search)) throw new Error('synonym search found: ' + r.search);
});
await check('molecule level draws a structure from RCSB PDB', async () => {
  await page.evaluate(() => { location.hash = '#/molecule/1BNA'; });
  await page.waitForFunction(() => !document.querySelector('#mol-loading') || document.querySelector('#mol-loading').hidden, { timeout: 60000 }); await sleep(500);
  const bundled = await page.evaluate(() => !!window.__atlas.data.moleculeFiles?.files?.['1BNA']);
  if (await page.evaluate(() => !!document.querySelector('#mol-host .msg'))) { if (bundled) throw new Error('1BNA is bundled but did not draw'); return 'skip'; }
  if (!(await page.evaluate(() => !!document.querySelector('#mol-host canvas')))) throw new Error('no canvas');
});
await check('BodyParts3D body loads its default groups, names its source, and fetches a hidden group on demand', async () => {
  await page.evaluate(() => { location.hash = '#/body/bp3d'; }); await bodyReady('bp3d', 1);
  const r = await page.evaluate(() => { const a = window.__atlas; return [a.body.meshes.size, a.catalog.systems.filter((s) => s.default === 'on').reduce((n, s) => n + s.meshes, 0)]; });
  if (r[0] !== r[1]) throw new Error(`${r[0]} loaded, ${r[1]} in the groups shown at first`);
  await sleep(1500); if (process.env.ATLAS_SHOT) await page.screenshot({ path: process.env.ATLAS_SHOT });
  const badge = await page.evaluate(() => { const b = document.querySelector('#body-badge'); return b.hidden ? '' : b.textContent; });
  if (/Isolated/.test(badge)) throw new Error('badge still names a part of the body shown before: ' + badge);
  const text = await page.evaluate(() => { window.__atlas.select('FMA7148'); return document.querySelector('#info').innerText; });
  if (!/stomach/i.test(text) || !/FMA:7148/.test(text) || !/Share Alike 2\.1 Japan/.test(text) || !/not one of the two HuBMAP donors/.test(text)) throw new Error('info panel incomplete: ' + text.slice(0, 300));
  const k = await page.evaluate(() => { const a = window.__atlas; const key = Object.keys(a.catalog.nodes).find((x) => a.catalog.nodes[x].p === 'BP3D_muscular_system_neck'); if (a.body.meshes.has(key)) throw new Error('hidden group was loaded up front'); a.select(key); return key; });
  await page.waitForFunction((key) => window.__atlas.body.meshes.has(key) && window.__atlas.state.selected === key, { timeout: 120000 }, k);
});
if (errors.length) { failed++; console.log('FAIL - page errors:', errors.slice(0, 5).join(' | ')); }
await browser.close();
console.log(failed ? `${failed} check(s) failed` : 'OK');
process.exit(failed ? 1 : 0);
