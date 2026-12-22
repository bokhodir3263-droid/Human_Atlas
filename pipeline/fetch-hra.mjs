// Downloads the HuBMAP Human Reference Atlas files the atlas is built from, for one
// HRA release, into a staging folder. Nothing is changed: every file is checked against
// the size and SHA-256 in the release's own manifest.
//
// Small files come from the hra-kg git repository at a pinned commit; files over 1 MiB
// come from the HRA open-data storage the repository names (aws/README.md there).
//
// Usage: node fetch-hra.mjs <stage dir> [--release v2.6] [--commit <hra-kg commit>]
// Needs Node.js 18 or newer, no packages. About 750 MB for v2.6.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';

const args = process.argv.slice(2);
const opt = (name, def) => (args.includes(name) ? args[args.indexOf(name) + 1] : def);
const stage = args[0];
if (!stage || stage.startsWith('--')) {
  console.error('Usage: node fetch-hra.mjs <stage dir> [--release v2.6] [--commit <hra-kg commit>]');
  process.exit(1);
}
const RELEASE = opt('--release', 'v2.6');
const COMMIT = opt('--commit', '7950003fff8a837f252551eb777055cfd8186e6d');
const GIT = `https://raw.githubusercontent.com/hubmapconsortium/hra-kg/${COMMIT}/digital-objects/`;
const BIG = 'https://human-reference-atlas.s3.us-east-2.amazonaws.com/source/digital-objects/';
// Objects whose files are downloaded. Every other 3D organ object contributes its
// metadata.yaml only (credits shown beside the organ).
const WHOLE_BODIES = ['ref-organ/united-male', 'ref-organ/united-female'];
const TABLES = ['ref-organ/asct-b-3d-models-crosswalk', '2d-ftu/asct-b-2d-models-crosswalk'];

const sha256 = (file) =>
  new Promise((res, rej) => {
    const h = crypto.createHash('sha256');
    fs.createReadStream(file).on('data', (d) => h.update(d)).on('end', () => res(h.digest('hex'))).on('error', rej);
  });
async function text(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} for ${url}`);
  return r.text();
}
async function download(url, file, bytes, sum) {
  if (fs.existsSync(file) && fs.statSync(file).size === bytes && (await sha256(file)) === sum) return 'kept';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} for ${url}`);
  await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(file + '.part'));
  const got = await sha256(file + '.part');
  if (got !== sum) throw new Error(`checksum mismatch for ${url}: manifest ${sum}, got ${got}`);
  fs.renameSync(file + '.part', file);
  return 'downloaded';
}

const list = (await text(`${GIT}collection/hra/${RELEASE}/raw/digital-objects.yaml`))
  .split('\n')
  .map((l) => l.match(/^\s*-\s+(\S+)\/(\S+)\/(v[\d.]+)\s*$/))
  .filter(Boolean)
  .map((m) => ({ type: m[1], name: m[2], version: m[3] }))
  .filter((o) => ['ref-organ', '2d-ftu', '3d-ftu'].includes(o.type));
console.log(`HRA ${RELEASE} at hra-kg ${COMMIT.slice(0, 7)}: ${list.length} 3D and 2D objects`);

const record = { release: RELEASE, hraKgCommit: COMMIT, fetched: new Date().toISOString().slice(0, 10), objects: [] };
for (const o of list) {
  const key = `${o.type}/${o.name}`;
  const base = `${key}/${o.version}/raw/`;
  const manifest = (await text(GIT + base + 'raw.manifest.csv'))
    .trim()
    .split('\n')
    .slice(1)
    .map((l) => l.split(','))
    .map(([file, bytes, sum, where]) => ({ file, bytes: +bytes, sha256: sum, where: (where || '').trim() }));
  const want = (f) =>
    f.file === 'metadata.yaml' ||
    (o.type === '2d-ftu' && /\.(svg|csv)$/.test(f.file)) ||
    (WHOLE_BODIES.includes(key) && /\.glb$/.test(f.file)) ||
    (TABLES.includes(key) && /\.csv$/.test(f.file));
  const files = [];
  for (const f of manifest) {
    const rec = { ...f, used: want(f) };
    if (rec.used) {
      const local = path.join(stage, o.type, o.name, f.file);
      const url = (f.where === 's3' ? BIG : GIT) + base + f.file;
      const how = await download(url, local, f.bytes, f.sha256);
      if (how === 'downloaded' && f.bytes > 5e6) console.log(`  ${key} ${o.version} ${f.file} ${(f.bytes / 1e6).toFixed(0)} MB`);
    }
    files.push(rec);
  }
  record.objects.push({ ...o, files });
}
fs.writeFileSync(path.join(stage, 'sources.json'), JSON.stringify(record, null, 1));
const used = record.objects.flatMap((o) => o.files).filter((f) => f.used);
console.log(`OK: ${used.length} files, ${(used.reduce((a, f) => a + f.bytes, 0) / 1e6).toFixed(0)} MB, every checksum matches its manifest. Listed in ${path.join(stage, 'sources.json')}`);
