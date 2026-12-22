// Every file has a license, and the license list agrees with the records of the agent tools.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('../', import.meta.url)),
  read = (p) => fs.readFileSync(root + p),
  json = (p) => JSON.parse(p.endsWith('.gz') ? gunzipSync(read(p)) : read(p));
const git = (...a) => execFileSync('git', a, { cwd: root, maxBuffer: 1e8, encoding: 'utf8' }).split('\0').filter(Boolean);
const files = [...new Set(git('ls-files', '-z', '--cached', '--others', '--exclude-standard'))].filter((f) => fs.existsSync(root + f) && !f.startsWith('.claude/'));

// The few lines of TOML that REUSE.toml uses.
const rules = read('REUSE.toml')
  .toString()
  .split('[[annotations]]')
  .slice(1)
  .map((block) => {
    const value = (key) => block.match(new RegExp('^' + key + ' = (\\[[^\\]]*\\]|"[^"]*")', 'm'))?.[1];
    const strings = (s) => [...s.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    const paths = strings(value('path')),
      [license] = strings(value('SPDX-License-Identifier')),
      [owner] = strings(value('SPDX-FileCopyrightText'));
    assert(paths.length && license && owner && value('precedence') === '"override"');
    const patterns = paths.map(
      (p) => new RegExp('^' + p.split(/(\*\*|\*)/).map((x) => (x === '**' ? '.*' : x === '*' ? '[^/]*' : x.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))).join('') + '$'),
    );
    return { paths, patterns, license, owner, used: paths.map(() => 0) };
  });
const licenseOf = (file) => {
  let found;
  for (const r of rules) for (const p of r.patterns) if (p.test(file)) found = r;
  return found?.license;
};
const table = read('LICENSES/README.md').toString();
const count = {};
for (const f of files) {
  for (const r of rules) r.patterns.forEach((p, i) => (r.used[i] += p.test(f)));
  const id = licenseOf(f);
  assert(id, 'No license for ' + f);
  count[id] = (count[id] || 0) + 1;
  // Data never falls through to the rule for our own code.
  if (f.startsWith('data/') && /\.(glb|gz|bin|webp|png|jpg|svg|pdb|mp4)$/.test(f)) assert(rules.slice(1).some((r) => r.patterns.some((p) => p.test(f))), 'Data without its own license: ' + f);
  // The atlas promises commercial use and changes for every file.
  assert(!/-N[CD]\b/.test(id), f);
}
for (const r of rules) r.used.forEach((n, i) => assert(n, 'REUSE.toml names a path that does not exist: ' + r.paths[i]));
for (const id of new Set(rules.flatMap((r) => r.license.split(' AND ')))) assert(fs.existsSync(root + 'LICENSES/' + id + '.txt') || (/^(CC-BY|PDDL|LicenseRef)/.test(id) && table.includes('http')), 'No text or link for ' + id);

// Two independent records of the same fact: the asset index and this list.
let compared = 0;
for (const at of ['index', 'share-alike']) {
  const a = json('plugins/human-atlas/' + at + '/assets.json.gz');
  const expect = (file, source) => {
    assert.equal(licenseOf('data/' + file), a.sources[source].license.spdx, file);
    compared++;
  };
  for (const p of Object.values(a.parts)) expect(p.file, p.source);
  for (const t of Object.values(a.textures)) expect(t.file, 'sio');
  for (const s of Object.entries(a.series)) for (const p of s[1].phases) expect(p.file, Object.values(a.parts).find((x) => x.series === s[0]).source);
  for (const v of Object.values(a.volumes)) for (const f of [v.labels, v.image]) expect(f, v.source);
  for (const m of Object.values(a.motion)) for (const f of [m.bones, m.poses]) if (!f.startsWith('catalog/')) expect(f, m.source);
}
// The open package holds nothing under a share-alike license.
for (const f of files.filter((f) => f.startsWith('plugins/human-atlas/') && !f.startsWith('plugins/human-atlas/share-alike/'))) assert(!/-SA-|GPL/.test(licenseOf(f)), f);
// People and agents read the limits wherever they enter.
for (const f of ['README.md', 'llms.txt', 'docs/agents.md', 'app/index.html', 'plugins/human-atlas/README.md', 'plugins/human-atlas/kit.mjs'])
  assert.match(fs.readFileSync(root + f, 'utf8'), /Free for commercial and non-commercial use with credit[\s\S]{0,620}diagnosis/, f + ' states what is allowed and what the atlas is not for');
// Our own code asks for credit through NOTICE, which only this license protects.
for (const at of ['', 'plugins/human-atlas/']) {
  assert(read(at + 'LICENSE').equals(read('LICENSES/Apache-2.0.txt')));
  assert.match(read(at + 'NOTICE').toString(), /^Human Atlas\nCopyright 2026 Human Atlas contributors\nhttps:\/\/github\.com\/\S+\/Human_Atlas\n/);
}
assert(read('plugins/human-atlas/NOTICE').toString().endsWith(read('data/gait/NOTICE').toString()), 'The notice of OpenSim is complete');
console.log(files.length, 'files,', compared, 'compared with the asset index');
console.log(Object.entries(count).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ' ' + n).join('\n'));
