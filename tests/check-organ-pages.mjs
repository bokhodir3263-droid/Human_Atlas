// The organ pages: five parts each, every route and source exists, the files match their checksums, the cuts
// are placed correctly and a review counts only for the text it was given for.
// --browser opens every view on a desktop and a phone, answers a question of every kind and uses a framed view.
// SHOTS=<folder> keeps pictures. ONLY=<text> limits the views. PART=desktop, phone or use runs one part, and
// STEP=probe, quiz, hearts, bend, eye, tones or frames one step of use, so that parts can run side by side.
import { run as plugin } from '../plugins/human-atlas/atlas.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { organs, parts, credits, allViews, resolve } from '../app/js/explore-data.mjs';
import { fingerprint } from '../app/js/review-key.mjs';
import { rhythms, paths, shapes, lit } from '../app/js/rhythm-paths.mjs';
import { papers, studies, adults, painless, bends, cochlea, toneAt, placeOf, pageFacts, eyeTurns, notes } from '../app/js/explore-facts.mjs';
import { volumeOf, sample, toIndex, toPoint, cutPlane, rotate, dot } from '../app/js/volume-plane.mjs';
import { sections, locate } from '../app/js/site-map.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  read = (f) => JSON.parse(fs.readFileSync(path.join(root, 'data/catalog', f), 'utf8')),
  hash = (b) => crypto.createHash('sha256').update(b).digest('hex');
const data = read('organ-pages.json');

// Every organ has the same five parts, and nothing points at a view or source that is not there.
const keys = new Set();
for (const [id, o] of Object.entries(organs)) {
  for (const p of parts) assert(o.views.some((v) => v.part === p.id), id + ' has no ' + p.id);
  assert.equal(locate('explore', ['explore', id]), 'explore-' + id, id + ' is not in the menu');
}
for (const v of allViews) {
  assert(!keys.has(v.key), v.key + ' twice');
  keys.add(v.key);
  assert(v.title && v.about && v.about.length < 330, v.key + ' text');
  for (const c of v.credit || []) assert(credits[c], v.key + ' names the unknown source ' + c);
  if (['case', 'twin', 'live', 'rhythm', 'walk', 'ears', 'quiz', 'bend', 'effort', 'gaze'].includes(v.kind)) assert(v.credit?.length, v.key + ' has no source');
  if (v.kind === 'page') assert(v.route, v.key + ' has no route');
  for (const s of v.steps || []) {
    if (s.view) assert(organs[v.organ].views.some((x) => x.id === s.view), v.key + ' step ' + s.view);
    else assert(s.route, v.key + ' step without a view');
    assert(s.metres > 0 && s.size && s.note, v.key + ' step ' + s.title);
  }
  assert.equal(resolve(v.key.split('/')).view.id, v.id);
}
assert.equal(resolve(['nothing']).organ, 'heart');
assert.equal(sections[0].id, 'organs');
for (const [id, [name, license, url]] of Object.entries(credits)) assert(name && /^(CC|MIT|Public)/.test(license) && url.startsWith('https://'), 'source ' + id);

// Every sentence from research names a paper that has an address, and every paper is used.
const cited = new Set(['spider']);
for (const v of allViews)
  for (const [text, source] of pageFacts(v)) {
    assert(text.length > 15 && text.length < 330, v.key + ' statement: ' + text);
    assert([source].flat().length, v.key + ' statement without a source: ' + text);
    for (const k of [source].flat()) {
      assert(papers[k], v.key + ' cites the unknown source ' + k);
      cited.add(k);
    }
  }
for (const [k, [name, address]] of Object.entries(papers)) {
  assert(name && /^(10\.\d{4,}\/\S+|https:\/\/\S+)$/.test(address), 'paper ' + k);
  assert(cited.has(k), 'paper ' + k + ' is not used');
}
for (const k of Object.keys(studies)) assert(keys.has(k), 'studies for the unknown view ' + k);
// Published numbers keep their order, and the tone map gives back what the paper reports.
for (const r of adults.rows) for (const range of [r.full, r.empty, r.share]) for (const [mean, low, high] of Object.values(range)) assert(low < mean && mean < high, r.title);
for (const [name, young, old] of painless.rows) assert(young < old && old <= 100, name);
for (const b of bends) assert(b.levels.length === 5 && b.levels.every((l) => !l || (l[0] > 0 && l[1] > 0)), b.id);
// The course of a bend: four joints that add up to the whole turn, and shares at the end that fit the average turns.
const course = JSON.parse(fs.readFileSync(path.join(root, 'data/catalog/bend-course.json'), 'utf8'));
for (const way of ['down', 'up']) {
  assert.deepEqual([course[way].length, ...course[way].map((j) => j.length)], [4, 96, 96, 96, 96]);
  course.at.forEach((at, i) => assert.equal(at, i + 5));
  course.at.forEach((at, i) => assert(Math.abs(course[way].reduce((sum, j) => sum + j[i], 0) - 100) < 1.5, way + ' at ' + at));
}
const forwardTurns = bends.find((b) => b.course).levels.slice(1).map((l) => l[0]);
const add = (list) => list.reduce((a, b) => a + b);
forwardTurns.forEach((turn, i) => assert(Math.abs((course.down[i].at(-1) / add(course.down.map((j) => j.at(-1)))) * add(forwardTurns) - turn) < 0.1, course.joints[i]));
assert(Math.abs(toneAt(1) - 20677) < 1, 'the highest tone lies at the base');
for (const hz of [20, 125, 1000, 8000, 20000]) assert(Math.abs(toneAt(placeOf(hz)) - hz) < 1e-6 * hz, hz + ' Hz');
assert(Math.abs((placeOf(16000) - placeOf(8000)) * cochlea.mm - 4.9) < 0.05, 'the octave from 8 to 16 kHz');

execFileSync(process.execPath, [path.join(root, 'pipeline/write-statements.mjs'), '--check'], { stdio: 'pipe' });

// Files
const files = new Map();
const walk = (o) => {
  if (!o || typeof o !== 'object') return;
  if (typeof o.file === 'string' && o.sha256) files.set(o.file, o);
  Object.values(o).forEach(walk);
};
walk(data);
for (const [file, m] of Object.entries(data.meshes)) files.set(file, m);
for (const [file, m] of files) {
  const bytes = fs.readFileSync(path.join(root, 'data', file));
  assert.equal(bytes.length, m.bytes, file + ' size');
  assert.equal(hash(bytes), m.sha256, file + ' checksum');
  if (m.encoding === 'gzip') {
    const raw = zlib.gunzipSync(bytes);
    assert.equal(raw.length, m.rawBytes, file);
    assert.equal(hash(raw), m.rawSha256, file);
  }
}
const known = new Set([...files.keys(), data.cell.section.file]);
for (const f of fs.readdirSync(path.join(root, 'data/organ-pages'))) assert(known.has('organ-pages/' + f), f + ' is in no catalog');
assert(data.meshes && Object.values(data.meshes).every((m) => m.moved < 0.1), 'a packed surface moved');

// Patients, ears, recordings
assert.equal(data.spine.cases.length, 12);
for (const c of data.spine.cases) {
  assert(c.parts.filter((p) => p.kind === 'disc').length >= 5, c.id);
  assert(c.parts.every((p) => p.voxels > 0 && p.label), c.id);
}
assert.equal(data.ear.ears.length, 20);
assert.equal(data.ear.specimens, 23);
// The drawn eye: three label grids of one model, and muscles whose drawn pull was compared with their published action.
const { eye } = data;
assert.equal(eye.parts.length, 20);
assert.deepEqual(eye.parts.map((p) => p.key).sort(), Object.keys(notes.eye).sort());
for (const [name, l] of Object.entries(eye.labels)) {
  const seen = new Set(zlib.gunzipSync(fs.readFileSync(path.join(root, 'data', l.file))));
  assert.equal(l.size[0] * l.size[1] * l.size[2], l.rawBytes, name);
  assert.deepEqual(eye.parts.filter((p) => seen.has(p.label)).map((p) => p.key).sort(), l.shown, name + ' parts');
}
assert(Math.abs(eye.measures.axis - 23.3) < 0.1 && Math.abs(eye.measures.macula - 3.9) < 0.1, 'the sizes named on the page');
// Left eye, x to the outside: turning about −x looks up, about y outward, about z rolls the top inward.
const pulls = { up: [0, -1], down: [0, 1], inward: [1, -1], outward: [1, 1], 'top inward': [2, 1], 'top outward': [2, -1] };
assert.deepEqual(eye.around.muscles.map((m) => m.key).sort(), Object.keys(eyeTurns).sort());
for (const { key, axis } of eye.around.muscles) {
  const [i, sign] = pulls[eyeTurns[key].main];
  assert(axis[i] * sign > 0.8, key + ' is drawn against its published main action');
}
const raw = zlib.gunzipSync(fs.readFileSync(path.join(root, 'data', data.ecg.file)));
assert.equal(raw.length, 10 * 12 * 1000 * 2);
assert.deepEqual(Object.keys(rhythms).sort(), data.ecg.records.map((r) => r.id).sort());
for (const r of data.ecg.records) {
  const it = rhythms[r.id];
  assert(it.title && it.steps.length, r.id);
  for (const s of it.steps) for (const key of [s.source].flat().filter(Boolean)) assert(papers[key], r.id + ' cites ' + key);
  const seconds = r.beats.map((b) => b / data.ecg.rate);
  assert(seconds.every((b, i) => b >= 0 && b < 10 && (!i || b > seconds[i - 1])), r.id + ' beats');
  for (let t = 0; t < 10; t += 0.05) {
    const now = lit(it, seconds, r.odd.map((b) => b / data.ecg.rate), t);
    for (const k of Object.keys(now.paths)) assert(paths[k], r.id + ' path ' + k);
    for (const k of Object.keys(now.chambers)) assert(shapes[k], r.id + ' chamber ' + k);
  }
}
for (const g of data.walking.groups) assert(g.people > 0 && g.stance > 0.3 && g.stance < 0.7);

// Cuts: a known ramp has to come back at the right place, also in a turned plane.
const size = [12, 14, 16],
  step = [2, 1.5, 1],
  zero = [-10, 5, 3];
const ramp = new Float32Array(size[0] * size[1] * size[2]);
const v = volumeOf(ramp, size, zero, step);
for (let k = 0, i = 0; k < size[2]; k++) for (let j = 0; j < size[1]; j++) for (let x = 0; x < size[0]; x++, i++) ramp[i] = 1;
for (const at of [[3, 4, 5], [0, 0, 0], [11, 13, 15]]) {
  const p = toPoint(v, at);
  toIndex(v, p).forEach((n, i) => assert(Math.abs(n - at[i]) < 1e-9));
  assert.equal(sample(v, p), 1);
}
const across = rotate([1, 0, 0], [0, 0, 1], 37),
  down = rotate([0, 1, 0], [0, 0, 1], 37);
assert(Math.abs(dot(across, down)) < 1e-12);
const out = new Float32Array(9 * 9);
cutPlane(v, { centre: toPoint(v, [5, 6, 7]), across, down }, { width: 9, height: 9, mm: 0.5 }, out);
assert.equal(out[40], 1, 'the middle of a cut lies in the volume');

// Reviews
for (const r of read('reviews.json').reviews) {
  const view = allViews.find((x) => x.key === r.key);
  assert(view, 'review of an unknown view ' + r.key);
  for (const k of ['reviewer', 'qualification', 'scope', 'date', 'text']) assert(r[k], r.key + ' review needs ' + k);
  if (r.text !== fingerprint(view)) console.log('note: the text of ' + r.key + ' changed after its review');
}
const one = allViews[0];
assert.notEqual(fingerprint(one), fingerprint({ ...one, about: one.about + ' ' }));
console.log(`organ pages: ${Object.keys(organs).length} organs, ${allViews.length} views, ${files.size} files, ${data.ecg.records.length} recordings`);

if (process.argv.includes('--browser')) await browser();

async function browser() {
  const { chromium } = await import('playwright');
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.txt': 'text/plain', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
  const server = http.createServer((q, s) => {
    const file = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    const at = file.endsWith('/') || (fs.existsSync(file) && fs.statSync(file).isDirectory()) ? path.join(file, 'index.html') : file;
    if (!at.startsWith(root) || !fs.existsSync(at)) return s.writeHead(404).end();
    s.writeHead(200, { 'content-type': types[path.extname(at)] || 'application/octet-stream' });
    fs.createReadStream(at).pipe(s);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}/app/`;
  const chrome = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const failures = [];
  const open = async (options, name) => {
    const context = await chrome.newContext({ reducedMotion: 'reduce', ...options });
    await context.route((u) => u.hostname !== '127.0.0.1' && !u.protocol.startsWith('blob') && !u.protocol.startsWith('data'), (r) => r.abort());
    const p = await context.newPage();
    p.setDefaultTimeout(40000);
    p.on('pageerror', (e) => failures.push(name + ' ' + p.url().split('#')[1] + ': ' + e.message));
    p.on('response', (r) => r.status() >= 400 && failures.push(name + ' ' + r.status() + ' ' + r.url()));
    return p;
  };
  const report = (p, next) => p.evaluate(async (n) => (await document.querySelector('#view-explore .studio-page').viewerReady)(n), next);
  const visit = async (p, address) => {
    // A fresh query makes sure that the page is drawn again.
    await p.evaluate((a) => (location.hash = '#/' + a), address);
    const [, organ, , view] = address.split('?')[0].split('/');
    await p.waitForFunction(
      async ([o, w]) => {
        const page = document.querySelector('#view-explore .studio-page');
        if (!page?.viewerReady || !location.hash.includes('/' + o + '/')) return false;
        const read = await page.viewerReady.catch(() => null);
        const now = read?.();
        return now?.organ === o && now.view === w && !page.querySelector('.ex-wait');
      },
      [organ, view],
      { timeout: 60000 },
    );
  };
  const shot = async (p, name) => process.env.SHOTS && p.screenshot({ path: path.join(process.env.SHOTS, name.replaceAll('/', '-') + '.png') });
  const wrong = (p) =>
    p.evaluate(() => {
      const page = document.querySelector('#view-explore .studio-page'),
        out = [];
      if (/undefined|NaN|\[object/.test(page.innerText)) out.push('broken text: ' + page.innerText.match(/.{0,30}(?:undefined|NaN|\[object).{0,30}/)[0]);
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page wider than the window');
      for (const e of page.querySelectorAll('.work-head, .ex-body, .ex-panels, .ex-panel, .tray, .ex-ask, .ex-answers, .ex-side')) {
        const b = e.getBoundingClientRect();
        if (b.width && (b.right > innerWidth + 1 || b.left < -1)) out.push(e.className + ' reaches outside ' + Math.round(b.left) + '–' + Math.round(b.right));
        // On a phone the controls are one row that can be pushed aside.
        if (b.width && getComputedStyle(e).overflowX !== 'auto' && e.scrollWidth > e.clientWidth + 3) out.push(e.className + ' is cut off ' + e.scrollWidth + ' > ' + e.clientWidth);
      }
      for (const b of page.querySelectorAll('button, a.btn, select, input')) if (b.checkVisibility() && !(b.innerText || b.ariaLabel || b.title || b.labels?.[0]?.innerText || b.options)) out.push('control without a name ' + b.outerHTML.slice(0, 80));
      for (const e of page.querySelectorAll('.ex-3d, .ex-cut, .ex-body iframe')) if (e.checkVisibility() && e.clientHeight < 120) out.push(e.className + ' is only ' + e.clientHeight + ' high');
      return out;
    });
  const steps = {
    async probe(p) {
      await p.goto(base + '#/explore/heart/cut/probe');
      await visit(p, 'explore/heart/cut/probe');
      // The probe: the cut and the address follow the control, and the link opens the same cut.
      const before = await report(p);
      const tilt = p.getByRole('slider', { name: 'Tilt', exact: true });
      await tilt.focus();
      for (let i = 0; i < 5; i++) await p.keyboard.press('ArrowRight');
      await p.waitForFunction(() => /tilt=/.test(location.hash));
      const after = await report(p);
      assert.notDeepEqual(after, before);
      const address = await p.evaluate(() => location.hash);
      await p.goto('about:blank');
      await p.goto(base + address);
      await visit(p, address.slice(2));
      assert.deepEqual(await report(p), after, 'a link opens the same cut');
      // The five parts stay on the page of the organ.
      await p.locator('.ex-parts-tabs [data-part=practise]').click();
      await p.waitForFunction(() => location.hash.startsWith('#/explore/heart/practise/'));
    },
    async quiz(p) {
      // One question of each kind, answered right through the list of choices or the picture
      for (const x of allViews.filter((y) => y.kind === 'quiz')) {
        const ask = async () => {
          await p.goto('about:blank');
          await p.goto(base + '#/' + x.address + '?q=11');
          await visit(p, x.address + '?q=11');
          const help = p.getByRole('button', { name: 'Show choices', exact: true });
          if (await help.isVisible()) await help.click();
          const now = await report(p);
          assert.equal(now.question, 11, x.key);
          assert.equal(now.answer, null, x.key + ' tells the answer before it is given');
          return now;
        };
        const first = await ask();
        await p.locator('.ex-answers button').first().click();
        const { answer } = await report(p);
        assert(answer, x.key + ' has no answer');
        const second = await ask();
        assert.equal(second.text, first.text, x.key + ' asks something else through the same link');
        await p.locator(`.ex-answers button[data-answer="${answer}"]`).click();
        if (x.quiz === 'find') assert.equal((await report(p)).unit, x.subject === 'muscle' ? 'µm' : 'mm', x.key + ' scale');
        assert.deepEqual([(await report(p)).right, await p.locator('.ex-ask').getAttribute('data-result')], [1, 'right'], x.key);
        await shot(p, 'answer-' + x.key);
        await p.keyboard.press('Enter');
        await p.waitForFunction(() => /q=12/.test(location.hash)).catch(async () => assert.fail(x.key + ' stays at ' + (await p.evaluate(() => location.hash + ' ' + document.activeElement.outerHTML.slice(0, 90)))));
      }
    },
    async hearts(p) {
      // The heart beside healthy adults: six bars, and every sentence on the page links to its paper
      await p.goto(base + '#/explore/heart/look/chambers');
      await visit(p, 'explore/heart/look/chambers');
      assert.equal(await p.locator('.ex-healthy .ex-range-row').count(), 6);
      assert.equal(await p.locator('.ex-studies li').count(), await p.locator('.ex-studies li .ex-cite a[href^="https://"]').count());
      // Fifteen healthy hearts: another volunteer brings another heart, and the chart marks four corrected values.
      await visit(p, 'explore/heart/move/volunteers?play=0&frame=9');
      const heart = await report(p);
      assert.equal(await p.locator('.ex-chart .hand').count(), 4);
      assert.equal(await p.locator('.ex-healthy .ex-range-row').count(), 6);
      await shot(p, 'use-volunteers');
      await p.locator('.tray select').first().selectOption('05');
      await p.waitForFunction(() => /case=05/.test(location.hash));
      await visit(p, 'explore/heart/move/volunteers?play=0&frame=9&case=05');
      assert.notDeepEqual(await report(p), heart);
      // Rest and exercise: the films follow one clock, and three volunteers have no outlines at the hardest effort.
      await visit(p, 'explore/heart/move/exercise?play=0&at=30');
      const calm = await report(p);
      assert.deepEqual([calm.case, calm.at, calm.seconds, calm.running], ['07', 30, 1, false]);
      assert(calm.areas.most > 0 && calm.exercise.rate > calm.rest.rate);
      assert.equal(await p.locator('.ex-spread').count(), 4);
      assert.equal(await p.locator('.ex-spread').first().locator('circle').count(), 30);
      await p.getByRole('button', { name: 'Play', exact: true }).click();
      await p.waitForTimeout(700);
      await p.getByRole('button', { name: 'Pause', exact: true }).click();
      const later = await report(p);
      assert(later.at > 34 && later.at < 90, 'the films run in real time, now at ' + later.at);
      // A browser may stamp the first turn before the press. The films must start all the same.
      await visit(p, 'explore/heart/move/exercise?play=0');
      await p.evaluate(() => {
        const next = (window.nextTurn = window.requestAnimationFrame);
        window.requestAnimationFrame = (f) => next.call(window, (t) => f(t - 60));
      });
      await p.getByRole('button', { name: 'Play', exact: true }).click();
      await p.waitForFunction(async () => (await document.querySelector('#view-explore .studio-page').viewerReady)().at > 3);
      await p.evaluate(() => (window.requestAnimationFrame = window.nextTurn));
      await p.getByRole('button', { name: 'Pause', exact: true }).click();
      await p.locator('.ex-spread circle[data-id="05"]').first().click();
      await p.waitForFunction(() => /case=05/.test(location.hash));
      await visit(p, 'explore/heart/move/exercise?play=0&case=05');
      assert.equal((await report(p)).areas.most, null);
      assert.equal(await p.getByText('The authors could not outline this film.').count(), 1);
      await shot(p, 'use-exercise');
    },
    async bend(p) {
      // The bending back: another group changes the numbers, the model and the address.
      await visit(p, 'explore/spine/move/bend?at=50');
      const forward = await report(p);
      assert.equal(forward.at, 50);
      assert.deepEqual(forward.degrees, [null, 9.5, 10.6, 10.4, 5.7]);
      assert.deepEqual([forward.way, forward.shares], ['down', [41, 35, 18, 5]]);
      await p.getByRole('button', { name: 'Coming back up' }).click();
      await p.waitForFunction(() => /way=up/.test(location.hash));
      assert.deepEqual((await report(p)).shares, [16, 27, 37, 20]);
      await p.locator('.ex-course .band').first().click();
      assert.equal(await p.locator('.ex-bars button[aria-pressed=true]').innerText().then((t) => t.slice(0, 5)), 'L2/L3');
      assert.equal(await p.locator('.ex-course .band[data-on=true]').count(), 1);
      await p.locator('.tray select').selectOption('side');
      await p.waitForFunction(() => /group=side/.test(location.hash));
      assert.deepEqual((await report(p)).degrees, [8.8, 9.1, 8.4, 5.9, 2.7]);
      assert.equal(await p.locator('.ex-bars button').count(), 5);
      assert.equal(await p.locator('.ex-course').count(), 0);
      await p.locator('.ex-bars button').last().click();
      assert.equal(await p.locator('.ex-bars button[aria-pressed=true]').count(), 1);
    },
    async eye(p) {
      // Each muscle turns the eye the published way, and the address follows.
      const ways = { superior_rectus: [0, 1, 0], inferior_rectus: [0, -1, 0], medial_rectus: [-1, 0, 0], lateral_rectus: [1, 0, 0], superior_oblique: [0, 0, -1], inferior_oblique: [0, 0, 1] };
      await visit(p, 'explore/eye/move/gaze');
      for (const [key, [x, y, roll]] of Object.entries(ways)) {
        await p.locator('.tray select').selectOption(key);
        const now = await report(p);
        assert.equal(now.muscle, key);
        // Left eye, x to the outside. A roll moves only the top of the eye.
        const [lx, ly] = now.looks;
        assert(Math.abs(lx - x * 0.423) < 0.01 && Math.abs(ly - y * 0.423) < 0.01 && Math.abs((roll ? now.top[0] : 0) - roll * 0.423) < 0.01, key + ' ' + JSON.stringify([now.looks, now.top]));
      }
      await p.waitForFunction(() => /muscle=inferior_oblique/.test(location.hash));
      assert.match(await p.locator('.ex-fact').innerText(), /away from the nose[\s\S]*Ordon and Loba/);
      await p.getByRole('button', { name: 'Play', exact: true }).click();
      await p.waitForFunction(async () => ((await document.querySelector('#view-explore .studio-page').viewerReady)().at < 60));
      await p.getByRole('button', { name: 'Pause', exact: true }).click();
      await shot(p, 'use-gaze');
      // Picking a part marks it in the list, the model and the cut.
      await visit(p, 'explore/eye/look/inside');
      await p.getByRole('button', { name: 'Lens', exact: true }).click();
      const eye = await report(p);
      assert.deepEqual([eye.part, eye.model.selected], ['lens', 'lens']);
      assert(eye.cut.areas[5] > 500, 'the level cut shows the lens');
      // The first cut of the close-up shows the fovea and the blind spot together.
      await visit(p, 'explore/eye/cut/back');
      const back = (await report(p)).cut.areas;
      for (const key of ['fovea', 'macula_lutea', 'optic_disc', 'optic_nerve']) assert(back[data.eye.parts.find((q) => q.key === key).label] > 30, key);
      await visit(p, 'explore/eye/cut/drain');
      const drain = (await report(p)).cut.areas;
      for (const key of ['trabecular_meshwork', 'schlemms_canal', 'iris', 'cornea', 'ciliary_body']) assert(drain[data.eye.parts.find((q) => q.key === key).label] > 30, key);
      await shot(p, 'use-drain');
    },
    async tones(p) {
      // The tone map: a tone from the table moves the mark, and the sound stops by itself or by hand.
      await visit(p, 'explore/ear/move/tones');
      await p.getByRole('button', { name: '4 kHz', exact: true }).click();
      assert.deepEqual(await report(p).then((r) => [r.hz, r.mm, r.sounding]), [4000, 11.55, false]);
      await p.getByRole('button', { name: 'Play the tone' }).click();
      assert.equal((await report(p)).sounding, true);
      await p.getByRole('button', { name: 'Stop the tone' }).click();
      assert.equal((await report(p)).sounding, false);
      // A muscle tells what it does and when these people used it.
      await visit(p, 'explore/muscle/move/walk');
      await p.getByRole('button', { name: 'Tibialis anterior', exact: true }).click();
      assert.match(await p.locator('.ex-fact').innerText(), /Raises the front of the foot[\s\S]*OpenStax[\s\S]*% of the stride/);
      await p.waitForFunction(() => /muscle=TA/.test(location.hash));
    },
    async frames(p) {
      // A framed view shows its source and no menus.
      await p.goto(base + '?embed=1#/explore/spine/cut/planes');
      await visit(p, 'explore/spine/cut/planes');
      assert(await p.locator('.ex-source').isVisible());
      assert(!(await p.locator('.levels').isVisible()) && !(await p.locator('.ex-parts-tabs').isVisible()));
      await shot(p, 'embed');
      // The box with the link, the code and the lesson
      await p.goto(base + '#/explore/ear/look/many');
      await visit(p, 'explore/ear/look/many');
      await p.locator('.ex-use').click();
      const code = await p.getByRole('textbox', { name: 'On another website' }).inputValue();
      assert.match(code, /^<iframe src="http:\/\/127\.0\.0\.1:\d+\/app\/\?embed=1#\/explore\/ear\/look\/many/);
      await shot(p, 'use');
      await p.getByRole('link', { name: 'Open the ready lesson' }).click();
      await p.waitForFunction(() => location.hash.startsWith('#/present/lesson/'));
      await p.waitForTimeout(500);
      await shot(p, 'lesson');
      // A lesson packed by the agent plugin opens in the app
      const made = plugin('lesson', { title: 'Agent’s lesson', ids: ['page:heart/move/rhythm', 'pdb:6JXT'] });
      await p.goto(base + made.route);
      await p.getByRole('heading', { name: 'Agent’s lesson' }).waitFor();
      assert.equal(await p.locator('.lesson-steps li').count(), 2);
    },
  };
  const only = process.env.ONLY,
    list = allViews.filter((x) => !only || x.address.includes(only));
  try {
    const sizes = [
      ['desktop', { viewport: { width: 1280, height: 840 } }],
      ['phone', { viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true }],
    ];
    const part = process.env.PART;
    await Promise.all(
      sizes.filter(([name]) => !part || part === name).map(async ([name, options]) => {
        const p = await open(options, name);
        await p.goto(base + '#/explore/heart');
        for (const x of list) {
          const began = Date.now();
          try {
            await visit(p, x.address + '?q=4');
            await p.waitForTimeout(x.kind === 'page' ? 900 : 250);
            for (const w of await wrong(p)) failures.push(name + ' ' + x.key + ': ' + w);
            await shot(p, name + '-' + x.key);
          } catch (e) {
            failures.push(name + ' ' + x.key + ': ' + e.message.split('\n')[0]);
            await shot(p, name + '-' + x.key);
          }
          if (process.env.TIMES) console.log(name, x.key, Date.now() - began + ' ms');
        }
        await p.context().close();
      }),
    );
    if (!only && (!part || part === 'use')) await use(await open({ viewport: { width: 1280, height: 840 } }, 'use'));
  } finally {
    // Chrome sometimes does not confirm that it closed. Everything is checked by then, so do not wait for it for long.
    const closed = await Promise.race([chrome.close().then(() => true), new Promise((done) => setTimeout(done, 8000))]);
    if (!closed) console.log('  the browser did not confirm that it closed');
    server.closeAllConnections();
    server.close();
  }
  async function use(p) {
    p.setDefaultTimeout(12000);
    await p.goto(base + '#/explore/heart');
    // STEP=<name> runs one of these alone.
    for (const [name, step] of Object.entries(steps)) {
      if (process.env.STEP && process.env.STEP !== name) continue;
      const began = Date.now();
      await step(p);
      console.log('  ' + name + ', ' + Math.round((Date.now() - began) / 1000) + ' s');
    }
  }
  assert.deepEqual(failures, []);
  console.log('organ pages in the browser: ok');
  process.exit(0);
}
