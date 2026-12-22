// Obtain source tables only into the ignored staging area. Verify the release's own file digests.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { parseCsv } from './lib/csv.mjs';
const cache = fileURLToPath(new URL('./.cache/reference/', import.meta.url));
const pin = JSON.parse(fs.readFileSync(new URL('../data/catalog/hra-sources.json', import.meta.url)));
const git = `https://raw.githubusercontent.com/hubmapconsortium/hra-kg/` + pin.hraKgCommit + '/digital-objects/';
const s3 = 'https://human-reference-atlas.s3.us-east-2.amazonaws.com/source/digital-objects/';
async function get(url, local, hash, bytes) {
  let b = fs.existsSync(local) ? fs.readFileSync(local) : null;
  const valid = () =>
    b && (!hash || (b.length === +bytes && createHash('sha256').update(b).digest('hex') === hash));
  if (!valid()) {
    if (process.argv.includes('--offline')) throw Error('Absent or corrupt: ' + local);
    ({ stdout: b } = await promisify(execFile)('curl', ['-fsSL', '--max-time', '100', '--retry', '3', url], {
      encoding: 'buffer',
      maxBuffer: 64 * 1024 * 1024,
    }));
    if (!valid()) throw Error('Release mismatch: ' + url);
    fs.mkdirSync(path.dirname(local), { recursive: true });
    fs.writeFileSync(local, b);
  }
  return b.toString('utf8');
}
const release = await get(
  git + 'collection/hra/' + pin.release + '/raw/digital-objects.yaml',
  cache + 'release.yaml',
);
const todo = Array.from(release.matchAll(/^\s*- asct-b\/([\w-]+)\/(v[\d.]+)\s*$/gm));
let count = 0;
await Promise.all(
  Array.from({ length: 6 }, async () => {
    while (todo.length) {
      const [, name, version] = todo.shift(),
        dir = cache + name + '/' + version + '/',
        base = 'asct-b/' + name + '/' + version + '/raw/';
      try {
        const files = parseCsv(await get(git + base + 'raw.manifest.csv', dir + 'raw.manifest.csv')).slice(1);
        for (const [file, n, digest, where] of files) {
          if (!/^[A-Za-z0-9_.-]+$/.test(file)) throw Error('Unexpected name ' + file);
          if (file === 'metadata.yaml' || file.endsWith('.csv'))
            await get((where === 's3' ? s3 : git) + base + file, dir + file, digest, n);
        }
        count++;
      } catch (e) {
        process.exitCode = 1;
        console.error(name, e.message);
      }
    }
  }),
);
console.log(count, 'tables staged and verified against HRA', pin.release);
