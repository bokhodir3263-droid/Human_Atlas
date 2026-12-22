// Reads the kidney ASCT+B table of the HRA release and writes, for every cell type in it,
// the biomarkers the table lists. Nothing is added: symbols, names, ids and references are
// the table's own cells. A cell type that occurs in several rows gets the union of its rows,
// in table order, and each row is also kept as it is.
//
// The table itself says what these markers are (see "caveat" in the output): predicted
// markers used to recognise a cell type in data. They are not measurements made on the
// tissue drawings or on any donor shown in the atlas.
//
// Usage: node build-markers.mjs <data dir> [--file <asct-b-vh-kidney.csv>]
// Without --file the table is downloaded from the pinned hra-kg commit. Needs Node.js 18+.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parseCsv } from './lib/csv.mjs';

const out = process.argv[2];
if (!out) { console.error('Usage: node build-markers.mjs <data dir> [--file <csv>]'); process.exit(1); }
const hra = JSON.parse(fs.readFileSync(path.join(out, 'catalog', 'hra-sources.json'), 'utf8'));
const TABLE = { object: 'asct-b/kidney', version: 'v1.9', file: 'asct-b-vh-kidney.csv',
  // the checksum the release's own manifest gives for this file
  sha256: '0f3a4537c2ea3b7ee3e57a75b44dc74e3517679e0424b8fac520745c988ffc7c',
  license: 'CC BY 4.0', hubmapId: 'HBM743.MJQV.789',
  citation: 'Jain, Sanjay, M. Todd Valerius, Yongqun He, Tarek El-Achkar, Michael Eadon, and Jeffrey Spraggins. 2026. "HuBMAP ASCT+B Tables. Kidney v1.9." https://doi.org/10.48539/HBM743.MJQV.789. Accessed December 15, 2026.',
  // copied from the description in the table's metadata.yaml
  caveat: 'Most of the markers listed are observed in more than one study or orthogonally validated. Note that these are predicted markers and a single marker to annotate a cell type is not likely sufficient or specific. Therefore, these are just a guide; more accurate annotation should be done using the entire set of enriched genes in a cluster.' };
const url = `https://raw.githubusercontent.com/hubmapconsortium/hra-kg/${hra.hraKgCommit}/digital-objects/${TABLE.object}/${TABLE.version}/raw/${TABLE.file}`;
const at = process.argv.indexOf('--file');
let buf;
if (at > 0) buf = fs.readFileSync(process.argv[at + 1]);
else { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); buf = Buffer.from(await r.arrayBuffer()); }
const sha = crypto.createHash('sha256').update(buf).digest('hex');
if (sha !== TABLE.sha256) throw new Error(`table checksum ${sha} is not the one in the release manifest`);

const rows = parseCsv(buf.toString('utf8'));
const h = rows.findIndex((r) => r[0] === 'AS/1');
if (h < 0) throw new Error('no header row');
const meta = {}; for (const r of rows.slice(0, h)) if (r[0] && r[0].endsWith(':')) meta[r[0].slice(0, -1)] = r[1].trim();
const H = rows[h]; const col = (r, name) => { const i = H.indexOf(name); return i < 0 ? '' : (r[i] || '').trim(); };
const count = (prefix) => Math.max(0, ...H.filter((c) => new RegExp(`^${prefix}/\\d+$`).test(c)).map((c) => +c.split('/')[1]));
const N = { AS: count('AS'), CT: count('CT'), G: count('BGene'), P: count('BProtein'), REF: count('REF') };

const cells = {}; let dataRows = 0, noId = 0;
for (const r of rows.slice(h + 1)) {
  if (!r.some((c) => c && c.trim())) continue;
  dataRows++;
  // the most specific cell type of the row is the last CT column that is filled
  let ct = null; for (let i = 1; i <= N.CT; i++) if (col(r, `CT/${i}`) || col(r, `CT/${i}/ID`)) ct = { name: col(r, `CT/${i}`), label: col(r, `CT/${i}/LABEL`), id: col(r, `CT/${i}/ID`) };
  if (!ct) continue;
  if (!/^CL:\d+$/.test(ct.id)) { noId++; continue; }
  const list = (prefix, n) => { const o = []; for (let i = 1; i <= n; i++) if (col(r, `${prefix}/${i}`)) o.push({ symbol: col(r, `${prefix}/${i}`), name: col(r, `${prefix}/${i}/LABEL`), id: col(r, `${prefix}/${i}/ID`) }); return o; };
  const structures = []; for (let i = 1; i <= N.AS; i++) if (col(r, `AS/${i}`)) structures.push({ name: col(r, `AS/${i}`), label: col(r, `AS/${i}/LABEL`), id: col(r, `AS/${i}/ID`) });
  const refs = []; for (let i = 1; i <= N.REF; i++) { const d = col(r, `REF/${i}/ID`); if (d && !refs.includes(d)) refs.push(d); }
  const row = { name: ct.name, structures, genes: list('BGene', N.G), proteins: list('BProtein', N.P), refs };
  const c = (cells[ct.id] ||= { label: ct.label, names: [], genes: [], proteins: [], refs: [], rows: [] });
  if (ct.label !== c.label) throw new Error(`${ct.id}: two labels in the table`);
  if (!c.names.includes(ct.name)) c.names.push(ct.name);
  for (const k of ['genes', 'proteins']) for (const b of row[k]) if (!c[k].some((x) => x.symbol === b.symbol && x.id === b.id)) c[k].push(b);
  for (const d of refs) if (!c.refs.includes(d)) c.refs.push(d);
  c.rows.push(row);
}
const result = {
  source: { title: rows[0][0], release: hra.release, object: `${TABLE.object}/${TABLE.version}`, file: TABLE.file, url, sha256: sha, bytes: buf.length,
    version: meta['Version Number'], date: meta['Date'], doi: meta['Data DOI'], authors: meta['Author Name(s)'], reviewers: meta['Reviewer(s)'],
    license: TABLE.license, hubmapId: TABLE.hubmapId, citation: TABLE.citation },
  caveat: TABLE.caveat,
  note: 'Symbols, names and ids are copied from the table. In its protein columns the table gives a UniProt accession in some rows and an HGNC gene id in others; both are copied as they are. A marker says how a cell type is recognised in data; it is not a measurement on a tissue drawing or donor of this atlas.',
  counts: { rows: dataRows, rowsWithoutCellOntologyId: noId, cellTypes: Object.keys(cells).length },
  cells,
};
fs.writeFileSync(path.join(out, 'catalog', 'markers.json'), JSON.stringify(result));
console.log(`markers.json: ${dataRows} rows, ${Object.keys(cells).length} cell types with a Cell Ontology id, ${noId} rows without one`);
