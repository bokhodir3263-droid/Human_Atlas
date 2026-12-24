// Downloads the PDB entries named in data/catalog/molecules.json so the molecule level works offline.
// Usage: node pipeline/fetch-molecules.mjs [--missing] [--from <url with {id}>]
// --missing fetches only the entries that are not bundled yet or differ from their checksum.
// Needs Node.js 18 or newer and access to files.rcsb.org. No packages.
// Writes data/molecule/<ID>.pdb (unchanged bytes) and data/catalog/molecule-files.json (size, checksum, date).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const data = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const catalog = JSON.parse(fs.readFileSync(path.join(data, 'catalog', 'molecules.json'), 'utf8'));
const at = process.argv.indexOf('--from');
const unknown = process.argv.slice(2).filter((x, i, all) => !['--missing', '--from'].includes(x) && all[i - 1] !== '--from');
if (unknown.length) {
  console.error(`Unknown option ${unknown.join(' ')}. Usage: node pipeline/fetch-molecules.mjs [--missing] [--from <url with {id}>]`);
  process.exit(2);
}
const template = at > 0 ? process.argv[at + 1] : catalog.files;
if (!template || !template.includes('{id}')) {
  console.error('The address must contain {id}.');
  process.exit(2);
}

// A PDB-format file names its own entry in columns 63 to 66 of the HEADER line. Anything else is refused.
function problem(id, text) {
  const first = text.slice(0, text.indexOf('\n'));
  if (!first.startsWith('HEADER')) return 'does not start with a HEADER line';
  if (first.slice(62, 66).toUpperCase() !== id) return `HEADER names entry "${first.slice(62, 66)}", not ${id}`;
  if (!/^END *$/m.test(text)) return 'missing END record';
  if (!/^(ATOM  |HETATM)/m.test(text)) return 'holds no atoms';
  return null;
}

const outDir = path.join(data, 'molecule');
fs.mkdirSync(outDir, { recursive: true });
const listFile = path.join(data, 'catalog', 'molecule-files.json');
const list = fs.existsSync(listFile) ? JSON.parse(fs.readFileSync(listFile, 'utf8')) : {};
list.files ||= {};
let failed = 0;
for (const it of catalog.items) {
  const url = template.replace('{id}', it.id);
  const prior = list.files[it.id];
  if (
    process.argv.includes('--missing') &&
    prior &&
    fs.existsSync(path.join(data, prior.file)) &&
    crypto
      .createHash('sha256')
      .update(fs.readFileSync(path.join(data, prior.file)))
      .digest('hex') === prior.sha256
  )
    continue;
  for (let attempt = 1; attempt <= 3; attempt++)
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(45000) });
      if (!r.ok) throw new Error(`answered ${r.status}`);
      const bytes = Buffer.from(await r.arrayBuffer());
      const why = problem(it.id, bytes.toString('latin1'));
      if (why) throw new Error(why);
      fs.writeFileSync(path.join(outDir, `${it.id}.pdb`), bytes);
      list.files[it.id] = {
        file: `molecule/${it.id}.pdb`,
        bytes: bytes.length,
        sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
        from: url,
        fetched: new Date().toISOString().slice(0, 10),
      };
      console.log(`ok   ${it.id}  ${bytes.length} bytes`);
      break;
    } catch (e) {
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 1200 * attempt));
        continue;
      }
      failed++;
      console.error(`FAIL ${it.id}  ${url}: ${e.message}`);
    }
}
list.about =
  'Bundled copies of PDB entries, byte-identical to the download. Written by pipeline/fetch-molecules.mjs. An entry not listed here is loaded live from RCSB PDB.';
fs.writeFileSync(listFile, JSON.stringify({ about: list.about, files: list.files }, null, 1) + '\n');
console.log(
  failed
    ? `${failed} entr${failed > 1 ? 'ies' : 'y'} not fetched; the app loads those live.`
    : 'All entries bundled. Commit data/molecule/ and data/catalog/molecule-files.json.',
);
process.exit(failed ? 1 : 0);
