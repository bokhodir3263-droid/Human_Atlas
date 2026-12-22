// The menu structure, the retry after a dropped connection and the scan thumbnails. Needs only Node.js.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { sections, sectionById, pages, pageById, locate } from '../app/js/site-map.mjs';
import { paths } from '../app/vendor/icons/icons.js';
import { steadyFetch, reloadOnce } from '../app/js/steady-fetch.mjs';

const at = (path) => new URL('../' + path, import.meta.url);
const read = (path) => readFileSync(at(path));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');

// Every page has its own name, a section and an address that leads back to it.
assert.equal(new Set(pages.map((p) => p.id)).size, pages.length);
assert.equal(new Set(pages.map((p) => p.title)).size, pages.length);
for (const { id, section, title, route, note, glyph, bar } of pages) {
  assert(sectionById.has(section), id + ' has no section');
  assert(title.length <= 18 && note && !/[.!]$/.test(note), id + ' needs a short title and a plain note');
  assert(Object.hasOwn(paths, glyph), id + ' uses an unknown icon ' + glyph);
  const parts = route.split('?')[0].split('/');
  // The list of studies and the cut tool open inside another page.
  if (bar && id !== 'motion') assert.equal(locate(parts[0], parts), id, route);
}
for (const { id } of sections) assert(pages.filter((p) => p.section === id && p.bar).length >= 5, id);
for (const [route, id] of [
  ['organ/squat', 'gait'],
  ['organ/scope-heart', 'beat'],
  ['organ/shoulder-reach', 'shoulder'],
  ['organ/sio-liver', 'heart'],
  ['organ/regional/hand', 'organ'],
  ['organ/ct-atlas/ct-atlas-kidney-left', 'torso'],
  ['molecule/4NEF/494', 'atom'],
  ['molecule/4NEF', 'molecule'],
  ['somewhere/else', 'organ'],
])
  assert.equal(locate(route.split('/')[0], route.split('/')), id, route);
for (const [, file] of read('app/index.html').toString().matchAll(/<link rel="stylesheet" href="([^"]+)"/g))
  assert(existsSync(at('app/' + file)), 'Missing stylesheet ' + file);

// Two dropped connections are bridged. A third is reported. A server answer is never repeated.
const real = globalThis.fetch;
let calls = 0;
const serve = (failures) => {
  calls = 0;
  globalThis.fetch = async () => {
    if (++calls <= failures) throw new TypeError('Failed to fetch');
    return { status: 404 };
  };
};
serve(2);
assert.equal((await steadyFetch('x')).status, 404);
assert.equal(calls, 3);
serve(0);
await steadyFetch('x');
assert.equal(calls, 1);
const stop = new AbortController();
stop.abort();
serve(9);
await assert.rejects(steadyFetch('x', { signal: stop.signal }));
assert.equal(calls, 1);
globalThis.fetch = real;
let reloads = 0;
const stored = new Map();
globalThis.sessionStorage = { getItem: (k) => stored.get(k) ?? null, setItem: (k, v) => stored.set(k, v) };
globalThis.location = { reload: () => reloads++ };
assert.equal(reloadOnce(Error('Unknown model')), false);
assert.equal(reloadOnce(TypeError('Failed to fetch dynamically imported module: x')), true);
assert.equal(reloadOnce(TypeError('Failed to fetch dynamically imported module: x')), false);
assert.equal(reloads, 1);

// Each thumbnail belongs to the scan that is in the repository now.
const scans = JSON.parse(read('data/catalog/organ-scans.json')).scans;
const previews = JSON.parse(read('data/catalog/scan-previews.json'));
const shots = Array.isArray(previews) ? previews : Object.entries(previews).map(([id, p]) => ({ id, ...p }));
assert.deepEqual(shots.map((p) => p.id).sort(), scans.map((s) => s.id).sort());
for (const p of shots) {
  assert.equal(p.input, scans.find((s) => s.id === p.id).sha256, p.id + ' preview is older than its scan');
  assert.equal(p.sha256, hash(read('data/scan-previews/' + p.id + '.webp')), p.id);
}
console.log(`${pages.length} pages in ${sections.length} sections, connection retries and ${shots.length} scan thumbnails verified`);
