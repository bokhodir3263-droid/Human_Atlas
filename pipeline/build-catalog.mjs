// Builds data/catalog/{organs,tissue,terms}.json and copies the 2D tissue (FTU)
// illustrations, all from pinned upstream files staged by fetch-hra.mjs. No text is
// authored here: labels, ids, definitions and descriptions are copied from the sources
// named in each record.
//
// Usage: node build-catalog.mjs <stage dir from fetch-hra.mjs> <uberon-edit.obo> <cl.obo> <outDir(data/)>
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import YAML from 'yaml';
import { parseCsv, crosswalkMeta, ftuRows } from './lib/csv.mjs';
import { readObo, readFmaXrefs, stripMd } from './lib/sources.mjs';

const [, , stageDir, uberonFile, clFile, outRoot] = process.argv;
if (!stageDir || !uberonFile || !clFile || !outRoot) {
  console.error('Usage: node build-catalog.mjs <stage dir> <uberon-edit.obo> <cl.obo> <outDir>');
  process.exit(1);
}
const catDir = path.join(outRoot, 'catalog');
fs.mkdirSync(catDir, { recursive: true });
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const staged = readJson(path.join(stageDir, 'sources.json'));
const objects = (type) => staged.objects.filter((o) => o.type === type);

// HRA object metadata.yaml -> the credit fields the app shows. Text is the upstream authors' own.
function credits(type, name) {
  const m = YAML.parse(fs.readFileSync(path.join(stageDir, type, name, 'metadata.yaml'), 'utf8'));
  const people = (list) => (list || []).map((p) => p.fullName).filter(Boolean).join('; ') || undefined;
  return {
    title: m.title,
    description: String(m.description || '').split(/\n\s*\n|\n(?=\s*\* )/).map((p) => stripMd(p.replace(/^\s*\* /, ''))).filter(Boolean).join('\n\n'),
    creators: people(m.creators),
    reviewers: people(m.reviewers),
    date: m.creation_date,
    license: m.license ? stripMd(m.license) : undefined,
    publisher: m.publisher,
    funder: (m.funders || []).map((f) => `${f.funder} (${f.awardNumber})`).join('; ') || undefined,
    hubmapId: m.hubmapId,
    doi: m.doi ? String(m.doi).replace(/^https?:\/\/doi\.org\//, '') : undefined,
    citation: m.citation,
  };
}

// ---- organs: the single-organ models the body is assembled from --------------------
// The whole-body table names each part's organ file in several spellings ("VH_M_Kidney_L",
// "3d-vh-m-lung", "Allen_M_Brain"). A value is joined to an HRA object only when, after
// lower-casing, "_" -> "-" and dropping a leading "3d-", it equals the name of that object's
// GLB file. Values that differ by more than that are listed here by hand, each checked
// against the object list of the release; anything else stays without an organ record.
const ORGAN_FILE_ALIAS = {
  'sbu-f-intestine-large': 'sbu-f-large-intestine',
  'sbu-m-intestine-large': 'sbu-m-large-intestine',
  'vh-f-placenta': 'vh-f-placenta-full-term',
};
const norm = (s) => s.toLowerCase().replace(/_/g, '-').replace(/\.glb$/, '').replace(/^3d-/, '');
const byGlb = new Map();
for (const o of objects('ref-organ')) for (const f of o.files) if (f.file.endsWith('.glb')) byGlb.set(norm(f.file), o);

const organs = {};
const organFilesUsed = new Set();
const termIds = new Set();
for (const sex of ['male', 'female']) {
  const tree = readJson(path.join(catDir, `body-${sex}.json`));
  for (const n of Object.values(tree.nodes)) {
    if (n.g) organFilesUsed.add(n.g);
    if (n.o) termIds.add(n.o);
  }
}
// The BodyParts3D body (pipeline/build-bp3d.mjs) names its parts by FMA id only.
const bp3dFile = path.join(catDir, 'body-bp3d.json');
if (fs.existsSync(bp3dFile)) for (const n of Object.values(readJson(bp3dFile).nodes)) if (n.o) termIds.add(n.o);
const unmapped = [];
for (const organFile of [...organFilesUsed].sort()) {
  const key = norm(organFile);
  const o = byGlb.get(key) || byGlb.get(ORGAN_FILE_ALIAS[key]);
  if (!o) {
    unmapped.push(organFile);
    continue;
  }
  organs[organFile] = { object: `ref-organ/${o.name}`, version: o.version, ...credits('ref-organ', o.name) };
}

// ---- tissue: 2D functional tissue unit illustrations ------------------------------
const tissueOut = path.join(outRoot, 'tissue');
fs.mkdirSync(tissueOut, { recursive: true });
const cwFile = path.join(stageDir, '2d-ftu', 'asct-b-2d-models-crosswalk', 'asct-b-2d-models-crosswalk.csv');
const cwObject = objects('2d-ftu').find((o) => o.name === 'asct-b-2d-models-crosswalk');
const cwRows = parseCsv(fs.readFileSync(cwFile, 'utf8'));
const cwMeta = crosswalkMeta(cwRows, 'organ_label');
const byFile = new Map();
for (const r of ftuRows(cwRows)) {
  const f = r['svg file of single 2DFTU'];
  if (!byFile.has(f)) byFile.set(f, []);
  byFile.get(f).push(r);
}
const svgObject = new Map(); // "2d-ftu-kidney-nephron" -> staged object
for (const o of objects('2d-ftu')) for (const f of o.files) if (f.file.endsWith('.svg')) svgObject.set(f.file.replace(/\.svg$/, ''), o);
const tissueNotes = JSON.parse(fs.readFileSync(new URL('./tissue-notes.json', import.meta.url), 'utf8')).notes;
const usedNotes = new Set();
const tissue = [];
const tableOnly = []; // drawings the table names but the release does not hold
const keep = new Set();
for (const [file, rows] of [...byFile].sort()) {
  const o = svgObject.get(file);
  if (!o) {
    tableOnly.push({ id: file, rows: rows.length });
    continue;
  }
  const svg = path.join(stageDir, '2d-ftu', o.name, `${file}.svg`);
  fs.copyFileSync(svg, path.join(tissueOut, `${file}.svg`)); // byte-identical copy
  keep.add(`${file}.svg`);
  const svgText = fs.readFileSync(svg, 'utf8');
  // Illustrator escapes characters in ids as _xHH_ (for example _x5F_ for "_"); decode before matching.
  const svgIds = new Set(
    [...svgText.matchAll(/\sid="([^"]*)"/g)].map((m) => m[1].replace(/_x([0-9A-Fa-f]{2,4})_/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))),
  );
  const svgLower = new Map([...svgIds].map((i) => [i.toLowerCase(), i]));
  const groups = new Map();
  let missingIds = 0;
  for (const r of rows) {
    if (!groups.has(r.node_group)) {
      groups.set(r.node_group, { group: r.node_group, label: r.label, id: r.OntologyID, type: r.type, nodes: [] });
      if (r.OntologyID) termIds.add(r.OntologyID);
    }
    groups.get(r.node_group).nodes.push(r.node_name);
    if (!svgIds.has(r.node_name)) missingIds++;
  }
  termIds.add(rows[0].organ_id);
  tissue.push({
    id: file,
    file: `tissue/${file}.svg`,
    bytes: fs.statSync(svg).size,
    sha256: sha256(svg),
    object: `2d-ftu/${o.name}`,
    version: o.version,
    organ: rows[0].organ_label,
    organId: rows[0].organ_id,
    ftu: rows[0].anatomical_structure_of,
    ...credits('2d-ftu', o.name),
    // Names are matched exactly. A name that differs from an id in the drawing only by letter case is
    // recorded as such (with both spellings), never silently treated as the same; anything else is "none".
    cells: [...groups.values()].map((g) => {
      const caseOnly = [g.group, ...g.nodes].filter((n) => !svgIds.has(n) && svgLower.has(n.toLowerCase())).map((n) => ({ table: n, drawing: svgLower.get(n.toLowerCase()) }));
      const inSvg = g.nodes.filter((n) => svgIds.has(n)).length, groupInSvg = svgIds.has(g.group);
      const match = inSvg || groupInSvg ? 'exact' : caseOnly.length ? 'case-only' : 'none';
      const key = `${file}/${g.group}`;
      const seen = tissueNotes[key];
      if (match === 'none' && seen) usedNotes.add(key);
      // A row that matches nothing always carries a reason. Where nobody has looked at the drawing yet,
      // the reason is the bare fact, and the near names are found by one stated rule, not by judgement.
      const auto = () => {
        const words = g.group.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3);
        const near = [...svgIds].filter((i) => { const l = i.toLowerCase(); return words.length && words.every((w) => l.includes(w)); }).slice(0, 6);
        return { note: `The table lists ${g.nodes.length} name(s) for this row. None of them, and not the row name "${g.group}", is an id in the drawing. Not looked at by a person yet.`, nearInDrawing: near, nearRule: 'ids in the drawing that contain every word of the row name longer than three letters' };
      };
      return { ...g, count: g.nodes.length, inSvg, groupInSvg, match, ...(caseOnly.length ? { caseOnly } : {}), ...(match === 'none' ? (seen ? { note: seen.note, nearInDrawing: seen.nearInDrawing } : auto()) : {}) };
    }),
    crosswalkIdsMissingInSvg: missingIds,
  });
}
for (const f of fs.readdirSync(tissueOut)) if (f.endsWith('.svg') && !keep.has(f)) fs.unlinkSync(path.join(tissueOut, f)); // drawings no longer in the release
const staleNotes = Object.keys(tissueNotes).filter((k) => !usedNotes.has(k));
const drawingsWithoutRows = [...svgObject.keys()].filter((f) => !byFile.has(f));

// ---- terms: ontology names and definitions for every id used -----------------------
const uberon = readObo(uberonFile, [...termIds].filter((i) => i.startsWith('UBERON:')));
const cl = readObo(clFile, [...termIds].filter((i) => i.startsWith('CL:')));
const terms = {};
let withDef = 0;
for (const id of [...termIds].sort()) {
  const t = id.startsWith('UBERON:') ? uberon.get(id) : id.startsWith('CL:') ? cl.get(id) : null;
  if (!t) continue;
  terms[id] = { n: t.name };
  if (t.def) {
    terms[id].d = t.def;
    terms[id].r = t.refs;
    withDef++;
  }
  if (t.obsolete) terms[id].x = 1;
  if (t.syn) terms[id].s = t.syn;
}
// FMA ids: HRA gives the id and a label, and FMA text is not bundled. Uberon publishes its own
// cross-references to FMA. Where exactly one live Uberon term cross-references an FMA id, that
// term's name and definition are stored under the FMA id with `via` naming the Uberon term, so
// the app can say whose text it is. More than one candidate: nothing is stored (no choosing).
const fmaIds = [...termIds].filter((i) => /^FMA:\d+$/.test(i));
const fmaX = readFmaXrefs(uberonFile);
const viaTerms = readObo(uberonFile, fmaIds.flatMap((i) => fmaX.get(i) || []));
const fma = { ids: fmaIds.length, one: 0, withDef: 0, several: [], none: 0 };
for (const id of fmaIds.sort()) {
  const c = fmaX.get(id) || [];
  if (!c.length) { fma.none++; continue; }
  if (c.length > 1) { fma.several.push(`${id} <- ${c.join(' ')}`); continue; }
  const t = viaTerms.get(c[0]);
  fma.one++;
  terms[id] = { n: t.name, via: c[0] };
  if (t.def) { terms[id].d = t.def; terms[id].r = t.refs; fma.withDef++; }
}

fs.writeFileSync(path.join(catDir, 'organs.json'), JSON.stringify(organs, null, 1));
fs.writeFileSync(
  path.join(catDir, 'tissue.json'),
  JSON.stringify({ release: staged.release, crosswalk: { title: cwRows[1]?.[0] || cwMeta.title, doi: (cwMeta['Data DOI'] || '').replace(/^https?:\/\/doi\.org\//, ''), version: cwMeta['Version Number'] || cwObject.version, date: cwMeta.Date, authors: cwMeta['Author Name(s)'], sha256: sha256(cwFile) }, tableOnly, drawingsWithoutRows, items: tissue }, null, 1),
);
fs.writeFileSync(path.join(catDir, 'terms.json'), JSON.stringify(terms));
// Which upstream objects and files this build read, with the checksums fetch-hra.mjs verified.
const usedObjects = new Set([...Object.values(organs).map((o) => o.object), ...tissue.map((t) => t.object), 'ref-organ/united-male', 'ref-organ/united-female', 'ref-organ/asct-b-3d-models-crosswalk', '2d-ftu/asct-b-2d-models-crosswalk']);
fs.writeFileSync(
  path.join(catDir, 'hra-sources.json'),
  JSON.stringify({
    release: staged.release,
    listedIn: 'https://github.com/hubmapconsortium/hra-kg',
    hraKgCommit: staged.hraKgCommit,
    fetched: staged.fetched,
    tables: { '3d': { version: objects('ref-organ').find((o) => o.name === 'asct-b-3d-models-crosswalk').version, ...credits('ref-organ', 'asct-b-3d-models-crosswalk') }, '2d': { version: cwObject.version, ...credits('2d-ftu', 'asct-b-2d-models-crosswalk') } },
    objects: staged.objects.filter((o) => usedObjects.has(`${o.type}/${o.name}`)).map((o) => ({ object: `${o.type}/${o.name}`, version: o.version, files: o.files.filter((f) => f.used).map(({ file, bytes, sha256: h, where }) => ({ file, bytes, sha256: h, where })) })),
  }, null, 1),
);

console.log(`organs: ${Object.keys(organs).length} organ files joined to an HRA object; not joined: ${unmapped.join(', ') || '-'}`);
console.log(`tissue: ${tissue.length} illustrations, ${tissue.reduce((a, t) => a + t.cells.length, 0)} labelled groups, ids missing in SVG: ${tissue.reduce((a, t) => a + t.crosswalkIdsMissingInSvg, 0)}`);
if (tableOnly.length) console.log(`  table names drawings the release does not hold: ${tableOnly.map((t) => `${t.id} (${t.rows} rows)`).join(', ')}`);
if (drawingsWithoutRows.length) console.log(`  drawings with no table rows: ${drawingsWithoutRows.join(', ')}`);
if (staleNotes.length) console.log(`  notes in tissue-notes.json that no longer apply: ${staleNotes.join(', ')}`);
console.log(`terms: ${termIds.size} ids referenced, ${Object.keys(terms).length} found in Uberon/CL, ${withDef} with a definition`);
console.log(`  FMA ids: ${fma.ids}; cross-referenced by exactly one Uberon term: ${fma.one} (${fma.withDef} with a definition); by several, left empty: ${fma.several.length}; by none: ${fma.none}`);
for (const x of fma.several) console.log(`    ${x}`);
const notFound = [...termIds].filter((i) => /^(UBERON|CL):/.test(i) && !terms[i]);
if (notFound.length) console.log(`  not found: ${notFound.join(', ')}`);
