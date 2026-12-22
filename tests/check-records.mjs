import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { parseCsv } from '../pipeline/lib/csv.mjs';
import { decode } from '../app/js/reference-rows.mjs';
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url));
const json = (p) => JSON.parse(read(p)),
  sha = (b) => createHash('sha256').update(b).digest('hex');
const ref = json('data/catalog/reference.json'),
  review = json('data/catalog/evidence.json'),
  regional = json('data/catalog/regional.json'),
  gaps = json('data/catalog/gaps.json');
const checkRaw = process.argv.includes('--upstream');
assert.equal(ref.commit, json('data/catalog/hra-sources.json').hraKgCommit);
assert.equal(ref.tables.length, 42);
assert.equal(ref.tables.filter((t) => t.crosswalk).length, 5);
assert.equal(ref.gapsSha256, sha(read('data/catalog/gaps.json')));
const ids = new Set(),
  rows = new Map();
let n = 0,
  values = 0;
for (const t of ref.tables) {
  const b = read('data/reference/' + t.id + '.json');
  assert.equal(sha(b), t.sha256);
  const file = JSON.parse(b);
  assert.equal(file.id, t.id);
  assert.equal(file.version, t.version);
  assert.equal(t.license, 'CC BY 4.0');
  assert.ok(t.raw.startsWith('https://raw.githubusercontent.com/hubmapconsortium/hra-kg/' + ref.commit + '/'));
  assert.ok(t.doi.startsWith('https://doi.org/'));
  assert.ok(t.citation);
  assert.equal(t.rows, file.rows.length);
  let original;
  if (checkRaw) {
    const dir = 'pipeline/.cache/reference/' + t.id + '/' + t.version + '/';
    const raw = read(dir + t.raw.split('/').at(-1));
    assert.equal(sha(raw), t.inputSha256);
    assert.equal(sha(read(dir + 'metadata.yaml')), t.metadataSha256);
    assert.equal(sha(read(dir + 'raw.manifest.csv')), t.manifestSha256);
    original = parseCsv(raw.toString());
    assert.deepEqual(
      original[10].map((c) => c.trim()),
      file.header,
    );
    assert.deepEqual(
      original.map((r, i) => (i >= 11 && r.some((x) => x.trim()) ? i + 1 : 0)).filter(Boolean),
      file.rows.map((r) => r[0]),
    );
  }
  let last = 11;
  for (const r of file.rows) {
    assert(r[0] > last);
    last = r[0];
    const fields = decode(file, r);
    assert(fields.length && fields.every(([k, v]) => k !== undefined && v));
    if (original)
      assert.deepEqual(
        fields,
        original[r[0] - 1].map((v, j) => [file.header[j], v.trim()]).filter((x) => x[1]),
      );
    n++;
    values += fields.length;
    rows.set(t.id + ':' + r[0], fields);
  }
}
assert.equal(n, 14174);
assert.equal(n, ref.rowCount);
for (const g of gaps) {
  for (const [table, row] of Object.entries(g.examples)) {
    const fields = rows.get(table + ':' + row);
    assert(
      fields &&
        fields.some(([k, v]) => k.startsWith(g.scope + '/') && (g.code ? g.code === v : g.names.includes(v))),
    );
  }
}
assert.equal(gaps.filter((g) => g.category === 'surface').length, ref.structureIds - ref.matchedSurfaceIds);
assert.equal(gaps.filter((g) => g.category === 'drawing').length, ref.cellIds - ref.matchedDrawingIds);
const original = json('research/evidence.json');
for (const [i, c] of review.claims.entries()) {
  assert(!ids.has(c.id));
  ids.add(c.id);
  assert(review.levels[c.status] && c.sources.length);
  for (const k of ['id', 'title', 'finding', 'status', 'part', 'row', 'table'])
    assert.equal(c[k], original.claims[i][k]);
  if (c.part) assert(regional.parts.some(([k]) => k === c.part));
  if (c.row) assert(rows.has(c.table + ':' + c.row));
  assert(c.sources.every((s) => s.url.startsWith('https://') && s.license));
}
const nerve = (i) => Object.fromEntries(rows.get('peripheral-nervous-system-organ-crosswalk:' + i));
assert.equal(nerve(247).Nerve, 'inferior gluteal nerve');
assert.equal(nerve(286).BodySubPart, 'abductor hallucis muscle');
assert.equal(nerve(304).Nerve, 'deep fibular nerve');
assert.equal(review.claims.find((c) => c.row === 304).status, 'unresolved');
console.log(
  n,
  'HRA rows,',
  values,
  'fields,',
  gaps.length,
  'gap records,',
  ids.size,
  'claim checks.',
  checkRaw ? 'All original CSV fields compared.' : 'All output hashes verified.',
);
