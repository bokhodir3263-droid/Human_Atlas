// Every local link in the documents opens a file, and a heading if it names one.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8', maxBuffer: 1e8 })
  .split('\n')
  .filter((f) => /\.md$/.test(f) && !/vendor|^\.claude\//.test(f) && fs.existsSync(f));
// GitHub makes the address of a heading this way.
const slug = (h) =>
  h
    .toLowerCase()
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/g, '-');
const broken = [];
let links = 0;
for (const f of files)
  for (const [, link] of fs.readFileSync(f, 'utf8').matchAll(/\]\(<?([^)\s>]+)>?\)/g)) {
    if (/^\w+:/.test(link)) continue;
    links++;
    const [to, heading] = decodeURIComponent(link).split('#'),
      at = to ? path.join(path.dirname(f), to) : f;
    if (!fs.existsSync(at)) broken.push(f + ' -> ' + link);
    else if (heading && at.endsWith('.md') && !fs.readFileSync(at, 'utf8').split('\n').some((l) => /^#+ /.test(l) && slug(l.replace(/^#+ /, '')) === heading))
      broken.push(f + ' -> ' + link + ' (no such heading)');
  }
assert.deepEqual(broken, []);
console.log(links, 'links in', files.length, 'documents open');
