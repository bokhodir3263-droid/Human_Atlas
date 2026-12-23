// Collects the files for the public website: node pipeline/build-site.mjs <empty folder>
// GitHub Pages allows about 1 GB. The 1 mm CT slabs do not fit next to the rest, so the site asks the
// repository for one when a visitor moves to it. Everything else is served from the site itself.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { listDownloads } from './lib/downloads.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.argv[2] || '_site');
const limit = 1e9;
if (fs.existsSync(out) && fs.readdirSync(out).length) throw Error(out + ' is not empty');
const repository = JSON.parse(fs.readFileSync(path.join(root, 'plugins/human-atlas/package.json'), 'utf8')).repository;
const [, name] = (repository.url || repository).match(/github\.com\/([^/]+\/[^/.]+)/);
const slab = /^data\/sections\/[fm]-\d{4}\.gz$/;
const elsewhere = /^(plugins|pipeline|tests|\.[^/]+)(\/|$)/;
let bytes = 0,
  left = 0;
for (const file of execFileSync('git', ['ls-files', '-z'], { cwd: root, maxBuffer: 1e8 }).toString().split('\0').filter(Boolean)) {
  if (elsewhere.test(file)) continue;
  const from = path.join(root, file);
  if (slab.test(file)) {
    left += fs.statSync(from).size;
    continue;
  }
  const to = path.join(out, file);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to, fs.constants.COPYFILE_FICLONE);
  bytes += fs.statSync(from).size;
}
const catalog = path.join(out, 'data/catalog/sections.json');
const sections = JSON.parse(fs.readFileSync(catalog, 'utf8'));
for (const { native } of Object.values(sections.records))
  for (const { file } of native) if (!slab.test('data/sections/' + file)) throw Error('Unexpected slab ' + file);
// The same version of the slabs as the site, when the build knows which one that is.
const version = process.env.GITHUB_SHA || 'main';
sections.slabs = `https://raw.githubusercontent.com/${name}/${version}/data/sections/`;
fs.writeFileSync(catalog, JSON.stringify(sections));
// Here the list of downloads also holds the app, so a visitor can keep a working copy without internet.
fs.writeFileSync(path.join(out, 'data/catalog/downloads.json'), JSON.stringify(listDownloads(root, { from: out, site: true, slabs: sections.slabs })));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
if (bytes > limit) throw Error('The site has ' + Math.round(bytes / 1e6) + ' MB, which is over the limit of GitHub Pages');
console.log(Math.round(bytes / 1e6) + ' MB in ' + out + ', ' + Math.round(left / 1e6) + ' MB of CT slabs stay in the repository');
