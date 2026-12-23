// Records that an expert has checked one view of an organ page. Run it only after the person has read the page
// and agreed to be named. Afterwards rebuild the downloads list, because the catalog has changed.
//   node pipeline/add-review.mjs explore/heart/cut/probe --reviewer "Full name" --qualification "Cardiologist, hospital" \
//     --scope "Names of the chambers and the three views" [--link https://…] [--date 2026-12-23] [--check]
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { allViews } from '../app/js/explore-data.mjs';
import { fingerprint } from '../app/js/review-key.mjs';

const file = new URL('../data/catalog/reviews.json', import.meta.url);
const { values: v, positionals } = parseArgs({
  allowPositionals: true,
  options: { reviewer: { type: 'string' }, qualification: { type: 'string' }, scope: { type: 'string' }, link: { type: 'string' }, date: { type: 'string' }, check: { type: 'boolean' }, help: { type: 'boolean' } },
});
const stop = (words) => {
  console.error(words);
  process.exit(1);
};
const list = JSON.parse(fs.readFileSync(file, 'utf8'));
if (v.help || !positionals.length) {
  for (const x of allViews) {
    const now = fingerprint(x),
      own = list.reviews.filter((r) => r.key === x.key);
    console.log((own.some((r) => r.text === now) ? 'checked   ' : own.length ? 'changed   ' : 'open      ') + x.address);
  }
  process.exit(0);
}
const key = positionals[0].replace(/^#?\/?explore\//, ''),
  view = allViews.find((x) => x.key === key);
if (!view) stop('Unknown view: ' + positionals[0] + '\nRun the script without arguments for the list.');
for (const k of ['reviewer', 'qualification', 'scope']) if (!v[k]?.trim()) stop('Missing --' + k);
if (v.link && !/^https:\/\/[^\s"<>]+$/.test(v.link)) stop('The link has to start with https://');
const date = v.date || new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date))) stop('The date has to look like 2026-12-23');
const entry = { key, reviewer: v.reviewer.trim(), qualification: v.qualification.trim(), scope: v.scope.trim(), date, text: fingerprint(view) };
if (v.link) entry.link = v.link;
console.log(JSON.stringify(entry, null, 1));
if (!v.check) {
  list.reviews = [...list.reviews.filter((r) => !(r.key === key && r.reviewer === entry.reviewer)), entry].sort((a, b) => a.key.localeCompare(b.key) || a.reviewer.localeCompare(b.reviewer));
  fs.writeFileSync(file, JSON.stringify(list, null, 2) + '\n');
  console.log('Written to data/catalog/reviews.json. Now run node pipeline/build-downloads.mjs.');
}
