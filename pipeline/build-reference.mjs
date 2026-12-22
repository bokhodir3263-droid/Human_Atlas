// One-based logical CSV records survive embedded newlines, blank rows and sparse fields.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { parseCsv } from './lib/csv.mjs';
const root = fileURLToPath(new URL('../', import.meta.url)),
  cache = root + 'pipeline/.cache/reference/',
  out = root + 'data/reference/';
const read = (p) => fs.readFileSync(p, 'utf8'),
  sha = (s) => createHash('sha256').update(s).digest('hex');
const pin = JSON.parse(read(root + 'data/catalog/hra-sources.json'));
const registry = JSON.parse(read(root + 'research/sources.json')).sources.find((s) => s.id === 'hra-asctb');
if (!registry?.version.includes(pin.hraKgCommit) || !registry.license_verified) throw Error('Verify source first');
if (sha(read(cache + 'release.yaml')) !== '98a498d315e39b6324312b4969416ef15f5c7197cefa472d1287636e07427581')
  throw Error('Unrecognized HRA release manifest');
const release = read(cache + 'release.yaml'),
  tables = [],
  ids = new Set(),
  structures = new Set(),
  cellTypes = new Set();
const output = new Map();
const gaps = new Map();
function inventoryGap(table, number, scope, code, label) {
  const valid = /^[A-Z]+:\d+$/.test(code);
  if (valid && (scope === 'AS' ? geometry : drawings).has(code)) return;
  if (!code && !label) return;
  const category = valid ? (scope === 'AS' ? 'surface' : 'drawing') : 'identifier';
  const key = scope + '|' + (valid ? code : [code, label].join('|'));
  if (!gaps.has(key)) gaps.set(key, { scope, category, code, names: [], examples: {} });
  const gap = gaps.get(key);
  if (label && !gap.names.includes(label)) gap.names.push(label);
  gap.examples[table] ??= number;
}
const geometry = new Set(
  ['male', 'female', 'bp3d'].flatMap((s) =>
    Object.values(JSON.parse(read(root + 'data/catalog/body-' + s + '.json')).nodes)
      .filter((n) => n.m && n.o)
      .map((n) => n.o),
  ),
);
const drawings = new Set(
  JSON.parse(read(root + 'data/catalog/tissue.json')).items.flatMap((t) =>
    t.cells.filter((c) => c.inSvg && c.type === 'CT').map((c) => c.id),
  ),
);
function compare(as, ct) {
  return {
    structureIds: as.size,
    matchedSurfaceIds: [...as].filter((x) => geometry.has(x)).length,
    cellIds: ct.size,
    matchedDrawingIds: [...ct].filter((x) => drawings.has(x)).length,
  };
}
for (const [, id, version] of release.matchAll(/^\s*- asct-b\/([\w-]+)\/(v[\d.]+)\s*$/gm)) {
  const folder = cache + id + '/' + version + '/',
    manifest = read(folder + 'raw.manifest.csv'),
    files = parseCsv(manifest).slice(1);
  function verified(name) {
    const b = fs.readFileSync(folder + name),
      row = files.find(([f]) => f === name);
    if (!row || +row[1] !== b.length || row[2] !== sha(b) || row[3] !== 'git')
      throw Error('Release mismatch ' + folder + name);
    return b.toString('utf8');
  }
  const meta = YAML.parse(verified('metadata.yaml'));
  if (
    !meta.license.includes('https://creativecommons.org/licenses/by/4.0/') ||
    meta.datatable.length !== 1 ||
    !/^https:\/\/doi.org\//.test(meta.doi)
  )
    throw Error('Verify ' + id);
  const csv = meta.datatable[0],
    parsed = parseCsv(verified(csv));
  const head = parsed.findIndex((r) => r[0] === 'AS/1' || r.includes('Relationship')),
    header = parsed[head].map((x) => x.trim());
  const crosswalk = header.includes('Relationship');
  if (head !== 10 || crosswalk !== id.endsWith('-crosswalk')) throw Error(id + ' format');
  const terms = [],
    map = new Map(),
    rows = [],
    tableIds = new Set(),
    tableAs = new Set(),
    tableCt = new Set();
  let cited = 0,
    markers = 0,
    missing = 0;
  for (let i = head + 1; i < parsed.length; i++) {
    const r = parsed[i],
      row = [i + 1];
    let hasRef = false,
      hasMarker = false;
    for (const [j, cell] of r.entries()) {
      const value = cell.trim();
      if (!value) continue;
      const h = header[j];
      if (h === undefined) throw Error(id + ' column ' + j);
      if (!map.has(value)) {
        map.set(value, terms.length);
        terms.push(value);
      }
      row.push(j, map.get(value));
      if (/^REF\/\d+(\/(ID|DOI))?$/.test(h)) hasRef = true;
      if (/^B\w+\/\d+$/.test(h)) hasMarker = true;
      if (/ID$/.test(h) && /^[A-Z]+:\d+$/.test(value)) {
        ids.add(value);
        tableIds.add(value);
        if (/^AS\//.test(h)) {
          structures.add(value);
          tableAs.add(value);
        }
        if (/^CT\//.test(h)) {
          cellTypes.add(value);
          tableCt.add(value);
        }
      }
      if (/^(AS|CT)\/\d+$/.test(h) && !r[header.indexOf(h + '/ID')]?.trim()) missing++;
    }
    for (const [k, h] of header.entries())
      if (/^(AS|CT)\/\d+$/.test(h)) {
        const code = r[header.indexOf(h + '/ID')]?.trim() || '',
          name = r[k]?.trim() || r[header.indexOf(h + '/LABEL')]?.trim() || '';
        if (name || code) inventoryGap(id, i + 1, h.split('/')[0], code, name);
      }
    if (row.length > 1) {
      rows.push(row);
      if (hasRef) cited++;
      if (hasMarker) markers++;
    }
  }
  const content = JSON.stringify({ id, version, header, terms, rows }) + '\n';
  output.set(id, content);
  const raw =
    'https://raw.githubusercontent.com/hubmapconsortium/hra-kg/' +
    pin.hraKgCommit +
    '/digital-objects/asct-b/' +
    id +
    '/' +
    version +
    '/raw/';
  const name = id
    .replaceAll('-', ' ')
    .replace(/^./, (s) => s.toUpperCase())
    .replace('Allen brain', 'Allen brain');
  tables.push({
    id,
    name,
    version,
    title: meta.title,
    description: meta.description,
    citation: meta.citation,
    doi: meta.doi,
    license: registry.license,
    crosswalk,
    rows: rows.length,
    withReferences: cited,
    withMarkers: markers,
    uniqueIds: tableIds.size,
    missingIds: missing,
    ...compare(tableAs, tableCt),
    raw: raw + csv,
    manifest: raw + 'raw.manifest.csv',
    inputSha256: sha(verified(csv)),
    metadataSha256: sha(verified('metadata.yaml')),
    manifestSha256: sha(manifest),
    sha256: sha(content),
  });
}
if (tables.length !== 42 || new Set(tables.map((t) => t.id)).size !== 42) throw Error('Review changed release');
tables.sort((a, b) => (a.id < b.id ? -1 : 1));
const inventory = JSON.stringify([...gaps.values()]) + '\n';
const index = {
  gapsSha256: sha(inventory),
  release: pin.release,
  commit: pin.hraKgCommit,
  releaseSha256: sha(release),
  source: registry.url,
  license: registry.license,
  tableCount: tables.length,
  rowCount: tables.reduce((n, t) => n + t.rows, 0),
  identifiers: ids.size,
  ...compare(structures, cellTypes),
  tables,
};
fs.mkdirSync(out, { recursive: true });
for (const [id, content] of output) fs.writeFileSync(out + id + '.json', content);
fs.writeFileSync(root + 'data/catalog/gaps.json', inventory);
fs.writeFileSync(root + 'data/catalog/reference.json', JSON.stringify(index, null, 1) + '\n');
console.log(
  index.rowCount,
  'records,',
  structures.size,
  'AS IDs,',
  cellTypes.size,
  'CT IDs,',
  tables.reduce((n, t) => n + t.missingIds, 0),
  'AS/CT names without IDs',
);

const review = JSON.parse(read(root + 'research/evidence.json')),
  sources = Object.fromEntries(JSON.parse(read(root + 'research/sources.json')).sources.map((s) => [s.id, s]));
const demo = sources['humanoit-feet'].url.replace('/tree/', '/blob/') + '/';
for (const [id, path] of Object.entries({
  'foot-animation': 'src/extremities/foot-anatomy.js',
  'foot-controls': 'src/extremities/foot-response.js',
  'foot-package': 'docs/packages.md#footsie-2',
}))
  sources[id] = { name: 'Humanoit · ' + path.split('/').at(-1), url: demo + path };
sources['upper-table'] = sources['ttuhsc-muscles'];
sources['ttuhsc-muscles'] = {
  ...sources['upper-table'],
  url: sources['upper-table'].url.replace('upperlimb', 'lowerlimb'),
};
sources['kidney-table'] = {
  name: 'HuBMAP · kidney v1.9 caveat',
  url: tables.find((x) => x.id === 'kidney').doi,
  license: 'CC BY 4.0',
};
const regional = JSON.parse(read(root + 'data/catalog/regional.json'));
for (const claim of review.claims) {
  claim.sources = claim.sources.map((key) => {
    const { name, url, license } = sources[key];
    return { name, url, license: license || 'Link only.' };
  });
  if (claim.table) {
    const t = tables.find((t) => t.id === claim.table);
    if (!JSON.parse(output.get(t.id)).rows.some((r) => r[0] === claim.row))
      throw Error('Missing reference ' + claim.id);
    claim.sources.push({
      name: 'HuBMAP · ' + t.name + ' ' + t.version + ' · record ' + claim.row,
      url: t.doi,
      license: t.license,
    });
  }
  if (claim.part && !regional.parts.some(([p]) => p === claim.part)) throw Error(claim.part);
}
fs.writeFileSync(root + 'data/catalog/evidence.json', JSON.stringify(review, null, 1) + '\n');
