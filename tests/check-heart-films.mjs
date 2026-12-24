// The 15 healthy hearts: files match their checksums, the outlines give back the published volumes, and the surfaces
// that the browser builds are closed and hold as much as the outlines. Usage: node tests/check-heart-films.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { chamber, wall, ringOf, millilitres, fill } from '../app/js/heart-rings.mjs';
import { effortOf, average, measures } from '../app/js/heart-numbers.mjs';

const read = (name) => readFileSync(new URL('../' + name, import.meta.url)),
  sha = (b) => createHash('sha256').update(b).digest('hex');
const c = JSON.parse(read('data/catalog/heart-films.json')),
  source = JSON.parse(read('research/sources.json')).sources.find((s) => s.id === 'heart-films');
assert.equal(c.source, source.url);
assert(source.license === 'CC BY 4.0' && source.license_verified && source.used_in_atlas === 'bundled');
assert.deepEqual(c.people.map((p) => p.id), Array.from({ length: 15 }, (_, i) => String(i + 1).padStart(2, '0')));

const known = new Set(['README.md']);
const open = (entry) => {
  const bytes = read('data/' + entry.file);
  known.add(entry.file.split('/')[1]);
  assert.deepEqual([bytes.length, sha(bytes)], [entry.bytes, entry.sha256], entry.file);
  if (entry.encoding !== 'gzip') return bytes;
  const raw = gunzipSync(bytes);
  assert.deepEqual([raw.length, sha(raw)], [entry.rawBytes, entry.rawSha256], entry.file);
  return raw;
};
// Every edge of a closed surface is used once in each direction.
function closed({ position, index }) {
  const name = new Map(),
    of = Array.from({ length: position.length / 3 }, (_, i) => {
      const k = [0, 1, 2].map((d) => Math.round(position[3 * i + d] * 1e7)).join();
      if (!name.has(k)) name.set(k, name.size);
      return name.get(k);
    }),
    edges = new Map();
  for (let i = 0; i < index.length; i += 3) {
    const t = [of[index[i]], of[index[i + 1]], of[index[i + 2]]];
    if (new Set(t).size < 3) continue; // flat triangle
    for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
      const back = b * name.size + a,
        there = a * name.size + b;
      if (edges.get(back)) edges.set(back, edges.get(back) - 1);
      else edges.set(there, (edges.get(there) || 0) + 1);
    }
  }
  return [...edges.values()].every((n) => !n);
}

let worst = 0;
for (const p of c.people) {
  const raw = open(p.rings),
    [moments, kinds, slices, points] = p.rings.shape,
    store = { data: new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2), shape: p.rings.shape, empty: c.empty, unit: c.unitMm, step: c.stepMm };
  assert.deepEqual([moments, kinds, slices, points], [c.moments, 3, p.slices[1] - p.slices[0] + 1, c.points], p.id);
  assert.equal(p.volumes.length, c.moments);
  open(p.film);
  assert.equal(p.film.count, p.film.slices * p.film.moments, p.id);
  assert(p.slices[1] < p.film.slices && p.film.moments === c.moments, p.id);
  const [right, wrongOrder, mirrored] = p.film.fit;
  assert(right > 1.4 && right > wrongOrder + 0.1 && right > mirrored + 0.1, p.id + ' outlines do not lie on the film');
  for (let f = 0; f < c.moments; f++) {
    const [inner, outer, rightSide] = p.volumes[f];
    for (const [surface, ml] of [[chamber(store, f, 0), inner], [chamber(store, f, 2), rightSide], [wall(store, f, 1, 0), outer - inner]]) {
      const gap = Math.abs(millilitres(surface) - ml);
      worst = Math.max(worst, gap / ml);
      assert(gap < 0.03 * ml, `${p.id} moment ${f}: ${millilitres(surface)} ml instead of ${ml}`);
      if (f % 12 === 0) assert(closed(surface), `${p.id} moment ${f} is open`);
    }
  }
  // The outlines painted for the flat cut cover the area of the ring.
  const at = Math.floor(slices / 2),
    ring = ringOf(store, 0, 0, at),
    room = 120,
    out = new Uint8Array(room * room);
  fill(out, 0, room, ring, { unit: c.unitMm, left: (-room / 2) * c.pixelMm, top: (-room / 2) * c.pixelMm, pixel: c.pixelMm }, 1);
  let twice = 0;
  for (let i = 0; i < points; i++) {
    const j = (i + 1) % points;
    twice += ring[2 * i] * ring[2 * j + 1] - ring[2 * j] * ring[2 * i + 1];
  }
  const area = Math.abs(twice / 2) * c.unitMm ** 2;
  assert(Math.abs(out.reduce((a, b) => a + b, 0) * c.pixelMm ** 2 - area) < 0.04 * area, p.id + ' painted area');
  // Films in real time
  assert.deepEqual(p.levels.map((l) => l.level), ['rest', 'exercise', 'most']);
  for (const l of p.levels) {
    open(l);
    assert.equal(l.count, c.real.count);
    assert.equal(l.outlined, Boolean(l.edges && l.areas && l.rate), p.id + ' ' + l.level);
    if (!l.outlined) continue;
    const mask = open(l.edges),
      each = l.room * l.room;
    assert.equal(l.areas.length, l.count);
    l.areas.forEach((cm2, i) => {
      let n = 0;
      for (let k = i * each; k < (i + 1) * each; k++) n += mask[k];
      assert(Math.abs((n * c.real.pixelMm ** 2) / 100 - cm2) < 0.06, `${p.id} ${l.level} picture ${i}`);
    });
    assert(l.agree[0] > 0.85, p.id + ' ' + l.level);
  }
  for (const side of ['lv', 'rv']) assert(p.corrected[side].full[1] > p.corrected[side].empty[1]);
}
assert.deepEqual(c.people.filter((p) => !p.levels[2].outlined).map((p) => p.id), ['05', '11', '13']);
for (const f of readdirSync(new URL('../data/heart-films', import.meta.url))) assert(known.has(f), f + ' is in no catalog');
assert(c.largestGapMl < 2.5, 'difference from the published volumes');

// The averages that the page and the notes state
const people = c.people.map(effortOf),
  mean = (level, id) => +average(people.map((p) => p[level][id])).toFixed(1);
assert.deepEqual([mean('rest', 'rate'), mean('exercise', 'rate')], [66.7, 112.7]);
assert.deepEqual([mean('rest', 'stroke'), mean('exercise', 'stroke')], [78.5, 90]);
assert.deepEqual([mean('rest', 'output'), mean('exercise', 'output')], [5.1, 10.1]);
for (const m of measures) for (const p of people) for (const level of ['rest', 'exercise']) assert(p[level][m.id] > m.scale[0] && p[level][m.id] < m.scale[1], m.title + ' leaves its scale');
console.log(`heart films: 15 people, ${known.size - 1} files, surfaces within ${(100 * worst).toFixed(1)}% of the outlines`);
