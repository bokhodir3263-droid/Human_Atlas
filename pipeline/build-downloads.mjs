// Writes data/catalog/downloads.json, the list behind the Downloads page: node pipeline/build-downloads.mjs
// With --check nothing is written, and the command fails when the list is out of date.
// The website gets a longer list that also holds the app itself. build-site.mjs writes that one.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { listDownloads } from './lib/downloads.mjs';

const root = fileURLToPath(new URL('../', import.meta.url)),
  at = root + 'data/catalog/downloads.json',
  list = listDownloads(root),
  text = JSON.stringify(list) + '\n';
if (process.argv.includes('--check')) {
  if (!fs.existsSync(at) || fs.readFileSync(at, 'utf8') !== text) throw Error('The list of downloads is out of date. Run node pipeline/build-downloads.mjs');
} else fs.writeFileSync(at, text);
const items = list.groups.flatMap((g) => g.items);
console.log(items.length + ' downloads, ' + items.reduce((n, i) => n + i.files.length, 0) + ' files, ' + Math.round(items.reduce((n, i) => n + i.bytes, 0) / 1e6) + ' MB');
