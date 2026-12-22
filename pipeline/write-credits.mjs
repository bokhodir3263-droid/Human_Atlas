// Rewrites the generated blocks of ATTRIBUTION.md and data/PROVENANCE.md from the catalogs,
// so credits and checksums in the docs can never drift from the data. Text outside the
// <!-- generated:NAME --> ... <!-- /generated --> markers is left alone.
//
// Usage: node write-credits.mjs   (after build-body.mjs, build-bp3d.mjs and build-catalog.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cat = (f) => JSON.parse(fs.readFileSync(path.join(root, 'data', 'catalog', f), 'utf8'));
const organs = cat('organs.json'), tissue = cat('tissue.json'), hra = cat('hra-sources.json'), terms = cat('terms.json');
const body = { male: cat('body-male.json'), female: cat('body-female.json') };
const bp3dFile = path.join(root, 'data', 'catalog', 'body-bp3d.json');
if (fs.existsSync(bp3dFile)) body.bp3d = cat('body-bp3d.json');
const scansFile = path.join(root, 'data', 'catalog', 'scans.json');
const scans = fs.existsSync(scansFile) ? cat('scans.json') : null;
const wholeScans = cat('organ-scans.json');
const cell = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim();
const num = (n) => n.toLocaleString('en-US');
const short = (h) => '`' + h.slice(0, 16) + '…`';

function fill(file, name, text) {
  const p = path.join(root, file);
  const src = fs.readFileSync(p, 'utf8');
  const re = new RegExp(`(<!-- generated:${name} -->)[\\s\\S]*?(<!-- /generated -->)`);
  if (!re.test(src)) throw new Error(`${file}: no generated block "${name}"`);
  fs.writeFileSync(p, src.replace(re, (_, a, b) => `${a}\n${text.trim()}\n${b}`));
}

// ---- ATTRIBUTION.md -------------------------------------------------------------------
const seen = new Set();
const organRows = [];
for (const o of Object.values(organs).sort((a, b) => a.object.localeCompare(b.object))) {
  if (seen.has(o.object) || /united-/.test(o.object)) continue;
  seen.add(o.object);
  organRows.push(`| ${cell(o.title)}, ${o.version} | ${cell(o.creators)} | ${cell(o.citation)} |`);
}
const tissueRows = tissue.items.map((t) => `| ${cell(t.title)}, ${t.version} | ${cell(t.creators)} | ${cell(t.citation)} |`);
fill('ATTRIBUTION.md', 'hra-credits', `
Whole-body models:

- ${cell(organs['3d-vh-m-united'].citation)}
- ${cell(organs['3d-vh-f-united'].citation)}

Part table (3D), ${hra.tables['3d'].version}: ${cell(hra.tables['3d'].citation)}

Tissue table (2D), ${hra.tables['2d'].version}: ${cell(hra.tables['2d'].citation)}

Single organs (creators and citation as given by HuBMAP):

| Object | Creators | Citation |
|---|---|---|
${organRows.join('\n')}

Tissue illustrations (creators and citation as given by HuBMAP):

| Illustration | Creators | Citation |
|---|---|---|
${tissueRows.join('\n')}
`);

// ---- data/PROVENANCE.md ---------------------------------------------------------------
function bp3dText() {
  const b = body.bp3d; if (!b) return '';
  const s = b.source;
  return `
BodyParts3D body (${num(Object.keys(b.nodes).length)} parts, ${tri('bp3d')} triangles, largest position rounding step ${b.compression.worstPositionStepMillimetres} mm), built by \`pipeline/build-bp3d.mjs\` from ${s.name} ${s.version}, set ${s.set}. Read from ${s.copy.repository} at commit \`${s.copy.commit}\`, folder \`${s.copy.path}\` (${s.copy.note}): ${num(s.files)} STL files, ${num(s.bytes)} bytes; each file's SHA-256 is in \`catalog/bp3d-files.json\`, and the SHA-256 of that list (lines of "checksum, two spaces, file name") is \`${s.sha256OfFileList}\`. Tables read: ${s.tables.map((t) => `\`${t.file}\` (\`${t.sha256.slice(0, 16)}…\`)`).join(', ')}. ${num(b.compression.zeroAreaTrianglesDropped)} source triangles have two identical corners; the codec drops them and the catalog counts them per group and per part.

| File | Group | Shown at first | Parts | Triangles | Zero-area, dropped | Bytes | SHA-256 |
|---|---|---|---|---|---|---|---|
${b.systems.map((x) => `| \`${x.file}\` | ${x.label} | ${x.default === 'on' ? 'yes' : 'no'} | ${x.meshes} | ${num(x.triangles)} | ${x.zeroAreaTrianglesDropped || 0} | ${num(x.bytes)} | ${short(x.sha256)} |`).join('\n')}
`.trim();
}

function scanText() {
  if (!scans) return '';
  return `
Measured scan pieces, built by \`pipeline/build-scan.mjs\` from the ${scans.source}. Each piece is a box of voxels read from one resolution level of a public N5 store, not resampled; 16-bit values are mapped to 8 bits through the display window the source's own viewer link uses.

| File | Dataset DOI | Store and level | Box origin, size (voxels) | Voxel | Window | Clipped low, high | Source blocks | SHA-256 of source blocks | Bytes | SHA-256 |
|---|---|---|---|---|---|---|---|---|---|---|
${scans.scans.map((s) => `| \`${s.file}\` | ${s.doi} | \`${s.store.replace(/^n5:\/\/gs:\/\/[^/]+\//, '')}\` s${s.level} | ${s.origin.join(', ')}; ${s.size.join(' × ')} | ${s.voxelMicrometres[0]} µm | ${s.window.join(' to ')} | ${(s.clippedLow * 100).toFixed(1)}%, ${(s.clippedHigh * 100).toFixed(1)}% | ${s.sourceBlocks} | ${short(s.sourceSha256)} | ${num(s.bytes)} | ${short(s.sha256)} |`).join('\n')}
`.trim();
}

function wholeText() {
  return `
Whole-organ scans, built by \`pipeline/build-organ-scans.py\` from the ${wholeScans.source}. Each file is one box of voxels from one of the source's own resolution levels, not resampled. 16-bit values are mapped to 8 bits over a range taken from percentiles of the box. The files hold differences along x, compressed with gzip. Undoing both steps restores the 8-bit values that the raw SHA-256 describes. Donor and scan fields come from the source's metadata files at revision \`${wholeScans.metadataRevision}\`; each metadata file's SHA-256 is in \`catalog/organ-scans.json\`.

| File | Dataset DOI | Store and level | Box origin, size (voxels) | Voxel | Window | Below, above window | SHA-256 of 16-bit box | Raw SHA-256 | Bytes | SHA-256 |
|---|---|---|---|---|---|---|---|---|---|---|
${wholeScans.scans.map((s) => `| \`${s.file}\` | ${s.doi} | \`${s.store.replace(/^(\w+):\/\/gs:\/\/[^/]+\//, '$1: ')}\` level ${s.level} | ${s.origin.join(', ')}; ${s.size.join(' × ')} | ${s.voxelMicrometres[0]} µm | ${s.window.join(' to ')} | ${(s.clippedLow * 100).toFixed(1)}%, ${(s.clippedHigh * 100).toFixed(1)}% | ${short(s.sourceSha256)} | ${short(s.rawSha256)} | ${num(s.bytes)} | ${short(s.sha256)} |`).join('\n')}
`.trim();
}

const up = [];
for (const o of hra.objects) {
  if (!/united-|crosswalk/.test(o.object)) continue;
  for (const f of o.files) if (!/metadata\.yaml$/.test(f.file)) up.push(`| \`${o.object}/${o.version}/raw/${f.file}\` | ${f.where === 's3' ? 'HRA open-data storage' : 'hra-kg git'} | \`${f.sha256}\` | ${num(f.bytes)} |`);
}
const sysTable = (sex) => ['| File | Root node | Meshes | Triangles | Bytes | SHA-256 |', '|---|---|---|---|---|---|',
  ...body[sex].systems.map((s) => `| \`${s.file}\` | ${s.node} | ${s.meshes} | ${num(s.triangles)} | ${num(s.bytes)} | ${short(s.sha256)} |`)].join('\n');
const tri = (sex) => num(body[sex].systems.reduce((a, s) => a + s.triangles, 0));
const rows = tissue.items.flatMap((t) => t.cells);
const count = (m) => rows.filter((r) => r.match === m).length;
fill('data/PROVENANCE.md', 'build', `
Release ${hra.release}, as listed in ${hra.listedIn} at commit \`${hra.hraKgCommit}\`, fetched ${hra.fetched.slice(0, 10)} by \`pipeline/fetch-hra.mjs\`, which checks every file against the size and SHA-256 in the release's own manifest. Checksums of all ${hra.objects.reduce((a, o) => a + o.files.length, 0)} files read from ${hra.objects.length} HRA objects are in \`catalog/hra-sources.json\`.

| Upstream file | From | SHA-256 | Bytes |
|---|---|---|---|
${up.join('\n')}

Body models, male (${num(Object.keys(body.male.nodes).length)} parts, ${tri('male')} triangles, largest position rounding step ${body.male.compression.worstPositionStepMillimetres} mm):

${sysTable('male')}

Body models, female (${num(Object.keys(body.female.nodes).length)} parts, ${tri('female')} triangles, largest position rounding step ${body.female.compression.worstPositionStepMillimetres} mm):

${sysTable('female')}

Tissue illustrations: byte-identical copies of ${tissue.items.length} upstream SVG files. ${rows.length} table rows: ${count('exact')} matched by exact name, ${count('case-only')} by letter case only, ${count('none')} unmatched.${tissue.tableOnly.length ? ' The table also names drawings the release does not hold: ' + tissue.tableOnly.map((t) => `\`${t.id}\` (${t.rows} rows)`).join(', ') + '.' : ''}

Catalogs: \`organs.json\` ${Object.keys(organs).length} organ files joined to ${seen.size + 2} HRA objects; \`terms.json\` ${Object.keys(terms).length} terms, ${Object.values(terms).filter((t) => t.d).length} with a definition.${body.female.crosswalk.rowsNotInModel.length ? ' Female table rows with no part in the model: ' + body.female.crosswalk.rowsNotInModel.map((n) => '`' + n + '`').join(', ') + '.' : ''}${body.male.crosswalk.rowsNotInModel.length ? ' Male table rows with no part in the model: ' + body.male.crosswalk.rowsNotInModel.map((n) => '`' + n + '`').join(', ') + '.' : ''}
${bp3dText()}

${scanText()}

${wholeText()}
`);
fill('ATTRIBUTION.md', 'whole-scans', wholeScans.scans.map((s) => `- ${s.title.split(',')[0]}, donor ${s.donor.id}: "${cell(s.dataset)}" https://doi.org/${s.doi}`).join('\n'));
console.log('ATTRIBUTION.md and data/PROVENANCE.md updated');
