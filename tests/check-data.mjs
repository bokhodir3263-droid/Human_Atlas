// Checks that data/ is complete and matches its catalogs. Usage: node tests/check-data.mjs
import './check-specimens.mjs';
import './check-dissection.mjs';
import './check-trajectory.mjs';
import './check-respiration.mjs';
import './check-eye.mjs';
import './check-textures.mjs';
import './check-cardiac-sections.mjs';
import './check-cine-heart.mjs';
import './check-heart-films.mjs';
import './check-breath-images.mjs';
import './check-gait.mjs';
import './check-running.mjs';
import './check-squat.mjs';
import './check-pupil.mjs';
import './check-ct-atlas.mjs';
import './check-brain-mri.mjs';
import './check-airway.mjs';
import './check-voice.mjs';
import './check-scope-heart.mjs';
import './check-flow.mjs';
import './check-shoulder.mjs';
import './check-organ-scans.mjs';
import './check-site.mjs';
import { motionRecords, motionCatalog, motionDataset } from '../app/js/motion-records.mjs';
import './check-field.mjs';
import './check-records.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const data = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const json = (f) => JSON.parse(fs.readFileSync(path.join(data, f), 'utf8'));
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
let errors = 0;
const fail = (m) => { errors++; console.error('FAIL ' + m); };

const studies = json('catalog/motion-previews.json');
for (const id of Object.keys(motionRecords).filter(id=>!motionRecords[id].disclosure)){
 const entry=studies[id];
 const m=motionDataset(id,json('catalog/'+motionCatalog(id)+'.json'));
 if(!entry||entry.source!==m.source||entry.input!==(m.sha256??m.input?.sha256??m.payload.sha256)||entry.geometry!==m.geometry?.sha256||entry.sha256!==sha(path.join(data,'organ-previews',id+'.webp'))) fail('Stale motion preview '+id);
}
const previews=json('catalog/previews.json');
for(const id of ['male','female','bp3d',...json('catalog/tissue.json').items.map(t=>t.id)]){
  const manifest=previews[id];
  if(!manifest){fail('Missing preview '+id);continue;}
  for(const f of [manifest,...manifest.inputs]){
    const file=path.join(data,f.file);
    if(!fs.existsSync(file)||sha(file)!==f.sha256)fail('Preview or input mismatch '+f.file);
  }
}
console.log(Object.keys(previews).length+' previews and source hashes checked');
const organs = json('catalog/organs.json');
const terms = json('catalog/terms.json');
// male and female: the two HuBMAP donors. bp3d: the BodyParts3D model, a separate body.
for (const sex of ['male', 'female', 'bp3d']) {
  const body = json(`catalog/body-${sex}.json`);
  for (const s of body.systems) {
    const f = path.join(data, s.file);
    if (!fs.existsSync(f)) { fail(`${s.file} missing`); continue; }
    if (fs.statSync(f).size !== s.bytes) fail(`${s.file} size differs`);
    if (sha(f) !== s.sha256) fail(`${s.file} checksum differs`);
    if (!body.nodes[s.node]) fail(`${s.node} not in node tree`);
  }
  // Each gap is counted on its own, so one number can never hide another.
  const c = { all: 0, mesh: 0, noLabel: 0, noLabelMesh: 0, noId: 0, noRecord: 0, noDefinition: 0, noOrgan: 0, own: 0, via: 0 };
  const family = {};
  let tris = 0;
  for (const [name, n] of Object.entries(body.nodes)) {
    if (n.p !== null && !body.nodes[n.p]) fail(`${name}: parent ${n.p} missing`);
    const mesh = (n.t || 0) > 0;
    c.all++; if (mesh) c.mesh++;
    if (!n.l) { c.noLabel++; if (mesh) c.noLabelMesh++; }
    if (!n.o) c.noId++;
    else if (!terms[n.o]) { c.noRecord++; const f = /^[A-Za-z]+:\d+$/.test(n.o) ? n.o.split(':')[0] : `malformed (${n.o})`; family[f] = (family[f] || 0) + 1; }
    else if (!terms[n.o].d) c.noDefinition++;
    else if (terms[n.o].via) c.via++;
    else c.own++;
    if (n.o && terms[n.o]?.via && !/^FMA:\d+$/.test(n.o)) fail(`${name}: only FMA ids may borrow a definition`);
    if (n.o && terms[n.o]?.via && !/^UBERON:\d+$/.test(terms[n.o].via)) fail(`${name}: borrowed definition does not name its Uberon term`);
    if (n.g && !organs[n.g]) c.noOrgan++;
    tris += n.t || 0;
  }
  const sysTris = body.systems.reduce((a, s) => a + s.triangles, 0);
  if (tris !== sysTris) fail(`${sex}: triangles in tree ${tris} != systems ${sysTris}`);
  console.log(`${sex}: ${c.all} parts (${c.mesh} with a shape), ${sysTris} triangles`);
  console.log(`  no label from the source: ${c.noLabel} parts, of them ${c.noLabelMesh} with a shape`);
  console.log(`  definition of the part's own Uberon id: ${c.own}`);
  console.log(`  FMA id, definition taken from the one Uberon term that cross-references it (said so in the app): ${c.via}`);
  console.log(`  no ontology id: ${c.noId}`);
  console.log(`  id given, but no term record bundled: ${c.noRecord} (${Object.entries(family).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'})`);
  console.log(`  term record bundled, but it has no definition text: ${c.noDefinition}`);
  if (sex !== 'bp3d') { console.log(`  no organ page of its own: ${c.noOrgan}`); continue; }
  const src = json('catalog/bp3d-files.json').files;
  if (src.length !== c.mesh) fail(`bp3d: ${src.length} source files, ${c.mesh} parts`);
  for (const f of src) { const n = body.nodes[f.file.replace(/\.stl$/, '')]; if (!n || n.t !== f.triangles) fail(`bp3d: ${f.file} does not match its part`); }
  const flat = body.systems.reduce((a, s) => a + (s.zeroAreaTrianglesDropped || 0), 0);
  if (flat !== body.compression.zeroAreaTrianglesDropped || flat !== src.reduce((a, f) => a + f.zeroAreaTriangles, 0)) fail('bp3d: zero-area triangle counts disagree');
  console.log(`  source triangles with two identical corners, not drawn: ${flat}`);
  console.log(`  groups: ${body.systems.length}, of them shown at first: ${body.systems.filter((s) => s.default === 'on').length} (${body.systems.filter((s) => s.default === 'on').reduce((a, s) => a + s.triangles, 0)} triangles)`);
  console.log(`  parts the source table puts under several systems: ${Object.values(body.nodes).filter((n) => n.s).length}`);
}
const tissue = json('catalog/tissue.json');
for (const it of tissue.items) {
  const f = path.join(data, it.file);
  if (!fs.existsSync(f)) { fail(`${it.file} missing`); continue; }
  if (sha(f) !== it.sha256) fail(`${it.file} checksum differs`);
  if (!it.cells.length) fail(`${it.id}: no cell types`);
}
const rows = tissue.items.flatMap((t) => t.cells.map((x) => ({ t: t.id, ...x })));
const unmatched = rows.filter((x) => x.match === 'none');
for (const x of rows) if (!['exact', 'case-only', 'none'].includes(x.match)) fail(`${x.t}/${x.group}: no match type recorded`);
for (const x of unmatched) if (!x.note) fail(`${x.t}/${x.group}: matches nothing and has no note saying why`);
console.log(`tissue: ${tissue.items.length} illustrations, ${rows.length} mapping rows`);
console.log(`  rows matched by exact name: ${rows.filter((x) => x.match === 'exact').length}`);
console.log(`  rows matched only when letter case is ignored (flagged in the app): ${rows.filter((x) => x.match === 'case-only').length}`);
console.log(`  rows that match nothing in the drawing (not highlighted, reason recorded): ${unmatched.length}`);
for (const x of unmatched) console.log(`    ${x.t}: ${x.group} (${x.id || 'no id'})`);
console.log(`  rows with no ontology id: ${rows.filter((x) => !x.id).length}`);
const mol = json('catalog/molecules.json');
for (const m of mol.items) if (!/^[0-9][A-Z0-9]{3}$/.test(m.id) || !m.citation || !m.title) fail(`molecule ${m.id} incomplete`);
const molFiles = json('catalog/molecule-files.json').files;
for (const [id, f] of Object.entries(molFiles)) {
  const p = path.join(data, f.file);
  if (!mol.items.some((m) => m.id === id)) fail(`bundled molecule ${id} is not in molecules.json`);
  if (!fs.existsSync(p)) { fail(`${f.file} missing`); continue; }
  if (fs.statSync(p).size !== f.bytes || sha(p) !== f.sha256) fail(`${f.file} differs from its record`);
  if (fs.readFileSync(p, 'latin1').slice(62, 66).toUpperCase() !== id) fail(`${f.file} is not PDB entry ${id}`);
}
for (const m of mol.items) if (!Array.isArray(m.entities) || !m.entities.length) fail(`molecule ${m.id}: no per-chain records`);
const bundled = mol.items.filter((m) => molFiles[m.id]).length;
console.log(`molecules: ${mol.items.length} entries, ${bundled} bundled for offline use, ${mol.items.length - bundled} loaded live from RCSB PDB`);
const markers = json('catalog/markers.json');
const kidneyCells = new Set(tissue.items.filter((t) => t.organId === 'UBERON:0002113').flatMap((t) => t.cells).filter((x) => /^CL:/.test(x.id || '')).map((x) => x.id));
const withMarkers = [...kidneyCells].filter((id) => markers.cells[id]);
if (!/^[0-9a-f]{64}$/.test(markers.source.sha256) || !markers.source.doi || !markers.caveat) fail('markers: table checksum, DOI or caveat missing');
for (const [id, c] of Object.entries(markers.cells)) for (const b of [...c.genes, ...c.proteins]) if (!b.symbol) fail(`markers ${id}: a marker without a symbol`);
const markerMols = mol.items.filter((m) => m.set === 'marker');
for (const m of markerMols) {
  const k = m.marker || {};
  if (!k.symbol || !/^HGNC:\d+$/.test(k.hgnc || '') || !k.uniprot || !k.checked) { fail(`molecule ${m.id}: marker link incomplete`); continue; }
  const cited = Object.values(markers.cells).some((c) => [...c.genes, ...c.proteins].some((b) => b.symbol === k.symbol && b.id === k.hgnc));
  if (!cited) fail(`molecule ${m.id}: ${k.symbol} ${k.hgnc} is not a marker in the HRA kidney table`);
  if (m.human !== true || m.entities.some((e) => e.organism !== 'Homo sapiens')) fail(`molecule ${m.id}: a marker structure must be human in every listed chain`);
}
console.log(`markers: HRA kidney table ${markers.source.version}, ${markers.counts.rows} rows, ${markers.counts.cellTypes} cell types with a Cell Ontology id; ${withMarkers.length} of the ${kidneyCells.size} cell types in the kidney drawings have marker rows`);
console.log(`  measured human structures linked to a marker by checked ids: ${markerMols.length} (${markerMols.map((m) => m.marker.symbol + ' ' + m.id).join(', ')})`);
const journey = json('catalog/journey.json');
{
  const ids = new Set(journey.steps.map((s) => s.id)); const tissueItems = json('catalog/tissue.json').items;
  journey.steps.forEach((s, i) => { if (i && !journey.transitions.some((t) => t.from === journey.steps[i - 1].id && t.to === s.id)) fail(`journey: no transition leads to step ${s.id}`); });
  for (const t of journey.transitions) {
    if (!ids.has(t.from) || !ids.has(t.to)) fail(`journey: transition ${t.from} to ${t.to} names an unknown step`);
    if (!journey.relationships[t.relationship]) fail(`journey: ${t.from} to ${t.to} has no known relationship label`);
    if (!t.basis || !t.source || !t.sourceVersion || !/^https:\/\/doi\.org\//.test(t.record || '')) fail(`journey: ${t.from} to ${t.to} lacks basis, source, version or record`);
    if (!Array.isArray(t.specimens) || !('reviewer' in t) || !('reviewDate' in t)) fail(`journey: ${t.from} to ${t.to} lacks specimen or review fields`);
    if (t.relationship === 'same specimen' && t.specimens.length !== 1) fail(`journey: ${t.from} to ${t.to} claims one specimen but lists ${t.specimens.length}`);
  }
  for (const s of journey.steps) {
    if (s.scanId && !json('catalog/scans.json').scans.some((x) => x.id === s.scanId)) fail(`journey: scan ${s.scanId} is not in the catalog`);
    if (s.tissueId) { const it = tissueItems.find((x) => x.id === s.tissueId); if (!it) fail(`journey: drawing ${s.tissueId} is not in the catalog`); else if (s.group && !it.cells.some((c) => c.group === s.group && c.id === s.cellId)) fail(`journey: ${s.group} with ${s.cellId} is not in the table of ${s.tissueId}`); }
    if (s.moleculeId) { const m = mol.items.find((x) => x.id === s.moleculeId); if (!m || m.set !== 'marker' || m.marker.symbol !== s.marker || m.marker.hgnc !== s.markerId) fail(`journey: molecule ${s.moleculeId} is not a checked marker structure for ${s.marker}`);
      const cell = journey.steps.find((x) => x.cellId); if (!markers.cells[cell.cellId]?.proteins.some((b) => b.symbol === s.marker && b.id === s.markerId)) fail(`journey: the table does not list ${s.marker} as a protein marker of ${cell.cellId}`); }
  }
  // a same-specimen step between scans must be backed by one donor id in the scan catalog
  if (new Set(json('catalog/scans.json').scans.map((x) => x.donor.id)).size !== 1) fail('journey: the scan pieces are not all from one donor');
  console.log(`journey: ${journey.steps.length} steps, ${journey.transitions.length} transitions (${[...new Set(journey.transitions.map((t) => t.relationship))].join('; ')}); reviewed by: ${journey.review.reviewer || 'nobody yet'}`);
}
const scans = json('catalog/scans.json');
for (const s of scans.scans) {
  const p = path.join(data, s.file);
  if (!fs.existsSync(p)) { fail(`${s.file} missing`); continue; }
  if (fs.statSync(p).size !== s.bytes || s.bytes !== s.size[0] * s.size[1] * s.size[2]) fail(`${s.file}: size does not match its box`);
  if (sha(p) !== s.sha256) fail(`${s.file} checksum differs`);
  if (s.kind !== 'measured' || !s.doi || !s.donor?.id || !s.license || !s.datasetPage) fail(`${s.id}: donor, DOI, license or page missing`);
  if (s.sourceBlocksMissing) fail(`${s.id}: ${s.sourceBlocksMissing} source blocks were absent`);
  if (s.within) { const o = scans.scans.find((x) => x.id === s.within.piece); if (!o || o.store !== s.store) fail(`${s.id}: placed inside a piece of another dataset`); }
}
if (scans.publishedTransform?.usedByAtlas !== false) fail('scans: the unverified transform must stay unused');
console.log(`scans: ${scans.scans.length} measured pieces of one kidney (donor ${[...new Set(scans.scans.map((s) => s.donor.id))].join(', ')}), ${scans.scans.reduce((a, s) => a + s.bytes, 0).toLocaleString('en-US')} bytes; the largest share of clipped values is ${(Math.max(...scans.scans.map((s) => s.clippedHigh + s.clippedLow)) * 100).toFixed(1)}%`);
console.log(`cells: ${json('catalog/cells.json').items.length} outside libraries, 1 bundled cell-line subvolume`);
// the coverage table is generated; it must match the catalogs it was made from
{ const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [path.join(data, '..', 'pipeline', 'write-coverage.mjs'), data, '--check'], { encoding: 'utf8' });
  if (r.status !== 0) fail('research/coverage.md does not match the catalogs: run node pipeline/write-coverage.mjs'); else console.log('coverage: research/coverage.md matches the catalogs'); }
await import('./check-sections.mjs');
console.log(errors ? `${errors} problem(s)` : 'OK');
process.exit(errors ? 1 : 0);
