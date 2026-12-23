// The Downloads page: the list is complete, a ZIP holds exactly the chosen files, a lost connection costs nothing,
// and files kept for offline use open the atlas after the server is gone.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { listDownloads } from '../pipeline/lib/downloads.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
execFileSync('node', ['pipeline/build-downloads.mjs', '--check'], { cwd: root });
// The website's list, with the app in it, served from this checkout.
const site = listDownloads(root, { site: true }),
  items = new Map(site.groups.flatMap((g) => g.items).map((i) => [i.id, i]));
assert(items.has('app') && items.size > 30);
const total = [...items.values()].reduce((n, i) => n + i.bytes, 0);
assert(total < 4e9, 'A ZIP without the 64-bit extension holds 4 GB');
for (const i of items.values()) assert(i.files.length && i.licenses.length && (i.credits.length || i.id === 'app') && i.kinds.length + i.files.length, i.id);

const type = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', wasm: 'application/wasm', woff2: 'font/woff2' };
const asked = [];
let cut = 0,
  slow = 0,
  list = JSON.stringify(site);
const server = http.createServer(async (req, res) => {
  let file = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1);
  if (!file || file.endsWith('/')) file += 'index.html';
  asked.push([file, req.headers.range]);
  const at = path.join(root, file);
  if (file !== 'data/catalog/downloads.json' && (!at.startsWith(root) || !fs.existsSync(at) || !fs.statSync(at).isFile())) return res.writeHead(404).end();
  if (slow && file.startsWith('data/')) await new Promise((r) => setTimeout(r, slow));
  let body = file === 'data/catalog/downloads.json' ? Buffer.from(list) : fs.readFileSync(at);
  const headers = { 'content-type': type[file.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' },
    from = Number(req.headers.range?.match(/bytes=(\d+)-/)?.[1] || 0);
  if (from) headers['content-range'] = `bytes ${from}-${body.length - 1}/${body.length}`;
  body = body.subarray(from);
  res.writeHead(from ? 206 : 200, { ...headers, 'content-length': body.length });
  // Now and then the connection breaks in the middle of a file.
  if (cut > 0 && body.length > 2e5 && /\.(glb|gz|bin)$/.test(file)) {
    cut--;
    res.write(body.subarray(0, body.length >> 1), () => setTimeout(() => res.destroy(), 30));
  } else res.end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://localhost:${server.address().port}/app/`,
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-downloads-'));
const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 800 } });
const page = await context.newPage(),
  faults = [];
page.setDefaultTimeout(15000);
page.on('pageerror', (e) => faults.push(e.message));
const state = (name) => page.locator(`.dl-job[data-state="${name}"]`).waitFor({ timeout: 20000 });
const choose = async (...ids) => {
  for (const id of ids) await page.locator(`[data-item="${id}"] input`).check();
};

try {
  await page.goto(url + '#/downloads');
  await page.getByRole('heading', { name: 'Downloads' }).waitFor();
  assert.equal(await page.locator('[data-item]').count(), items.size);
  assert(await page.getByRole('button', { name: 'Download ZIP' }).isDisabled());
  await page.getByLabel('Choose all in Motion').check();
  assert.equal(await page.locator('.dl-group .chosen').count(), site.groups.find((g) => g.id === 'motion').items.length);
  await page.getByLabel('Choose all in Motion').uncheck();
  await page.locator('.dl-every input').check();
  assert.equal(await page.locator('.dl-count').innerText().then((t) => t.split('\n')[0].trim().startsWith(`${items.size} of ${items.size} chosen`)), true);
  await page.locator('.dl-every input').uncheck();

  // Some items, with a connection that breaks four times
  await choose('shoulder', 'heart-model');
  cut = 4;
  const saved = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download ZIP' }).click();
  const file = path.join(folder, 'some.zip');
  const download = await saved;
  assert.equal(download.suggestedFilename(), 'human-atlas-2-parts.zip');
  await download.saveAs(file);
  await state('done');
  assert.equal(cut, 0);
  assert(asked.some(([f, range]) => /\.(glb|gz|bin)$/.test(f) && range), 'A broken file goes on where it stopped');
  execFileSync('unzip', ['-q', file, '-d', folder]);
  const wanted = [...site.always, ...items.get('shoulder').files, ...items.get('heart-model').files].map(([f]) => f);
  for (const f of wanted) assert(fs.readFileSync(path.join(folder, 'human-atlas', f)).equals(fs.readFileSync(path.join(root, f))), f);
  const names = execFileSync('unzip', ['-Z1', file], { encoding: 'utf8' }).trim().split('\n');
  assert.equal(names.length, wanted.length + 1);
  assert.match(fs.readFileSync(path.join(folder, 'human-atlas/CREDITS.md'), 'utf8'), /Rodero et al\.[\s\S]*Shoulder[\s\S]*Aliaj/);
  await page.getByRole('button', { name: 'Close' }).click();
  assert.equal(await page.evaluate(async () => (await (await caches.open('human-atlas-files')).keys()).length), 0, 'Nothing stays behind after a ZIP');
  await page.locator('.dl-every input').check();
  await page.locator('.dl-every input').uncheck();

  // Pause, close the page, come back and go on. What had arrived is not asked for again.
  await choose('atrium', 'male');
  slow = 150;
  await page.getByRole('button', { name: 'Download ZIP' }).click();
  await page.waitForFunction(() => parseInt(document.querySelector('.dl-percent')?.textContent) > 3);
  await page.getByRole('button', { name: 'Pause' }).click();
  await state('paused');
  slow = 0;
  await page.goto('about:blank');
  const before = asked.length;
  await page.goto(url + '#/downloads');
  await state('paused');
  assert.equal(await page.locator('#downloads-link').getAttribute('data-state'), 'paused');
  const have = new Set(await page.evaluate(async () => (await (await caches.open('human-atlas-files')).keys()).map((r) => decodeURIComponent(new URL(r.url).pathname.slice(1)))));
  assert(have.size > 0);
  const second = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Continue' }).click();
  await (await second).delete();
  await state('done');
  assert(!asked.slice(before).some(([f]) => have.has(f) && f.endsWith('.glb') && f.startsWith('data/cine-heart')), 'Files that had arrived are used');
  await page.getByRole('button', { name: 'Close' }).click();

  // Keep one study, lose the server, and open the atlas again
  await page.locator('[data-item="male"] input').uncheck().catch(() => {});
  for (const box of await page.locator('[data-item] input:checked').all()) await box.uncheck();
  await choose('shoulder');
  await page.getByRole('button', { name: 'Keep for offline use' }).click();
  await state('done');
  await page.getByRole('button', { name: 'Close' }).click();
  await page.locator('[data-item="shoulder"] .dl-state', { hasText: 'Offline' }).waitFor();
  await new Promise((r) => (server.close(r), server.closeAllConnections()));
  await page.goto('about:blank');
  await page.goto(url + '#/organ/shoulder');
  await page.locator('#view-organ canvas').first().waitFor({ timeout: 15000 });
  assert.match(await page.title(), /^Arm raise · Motion/);
  assert.equal(await page.locator('.load-fault').count(), 0);
  await page.goto(url + '#/downloads/storage');
  await page.getByText('Kept offline').first().waitFor();

  // Back online with a newer file: the kept one is no longer used
  const [name] = items.get('shoulder').files.find(([f]) => f.endsWith('.glb'));
  const newer = structuredClone(site);
  newer.groups.flatMap((g) => g.items).find((i) => i.id === 'shoulder').files.find(([f]) => f === name)[2] = '00000000';
  list = JSON.stringify(newer);
  await new Promise((r) => server.listen(Number(new URL(url).port), '127.0.0.1', r));
  await page.goto('about:blank');
  await page.goto(url + '#/downloads');
  await page.locator('[data-item="shoulder"] .dl-state', { hasText: 'Update available' }).waitFor();
  asked.length = 0;
  await page.evaluate((f) => fetch('../' + f).then((r) => r.arrayBuffer()), name);
  assert(asked.some(([f]) => f === name), 'A changed file comes from the server');

  // The storage tab: sizes, triangles and volumes of the models, and a way to remove everything
  await page.goto(url + '#/downloads/storage');
  await page.getByLabel('Find a model').fill('torso');
  const torso = page.locator('.st-models tbody tr', { hasText: 'CT · 109 segmented regions' });
  await torso.waitFor();
  assert.match(await torso.innerText(), /109[\s\S]*2,842,148[\s\S]*mL[\s\S]*MB/);
  page.on('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Remove everything' }).click();
  await page.getByText('No models are kept for offline use').waitFor();
  assert.deepEqual(await page.evaluate(async () => [(await navigator.serviceWorker.getRegistrations()).length, (await (await caches.open('human-atlas-files')).keys()).length]), [0, 0]);
  assert.deepEqual(faults, []);
  console.log(items.size, 'downloads,', Math.round(total / 1e6), 'MB. ZIP, broken connection, pause, offline use and removal work.');
} finally {
  await browser.close();
  server.close();
  server.closeAllConnections();
  fs.rmSync(folder, { recursive: true, force: true });
}
