import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const manifestPath = path.join(root, 'src', 'data', 'generated', 'body-manifest.json');
const structureFiles = [
  'upper-limb-bones.json',
  'upper-limb-muscles.json',
  'upper-limb-nerves.json',
  'upper-limb-vessels-lymph.json',
  'lower-limb-structures.json',
  'head-neck-structures.json',
  'thorax-structures.json',
  'abdomen-pelvis-structures.json',
  'brain-spine-structures.json',
].map((f) => path.join(root, 'src', 'data', 'structures', f));

if (!fs.existsSync(manifestPath)) {
  console.error(`FAIL: Export manifest missing at ${manifestPath}. Run npm run export:whole-body first.`);
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

const records = [];
for (const filePath of structureFiles) {
  const arr = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  for (const item of arr) records.push({ ...item, _file: path.basename(filePath) });
}

const exportedBaseNames = new Set(manifest.structures.map((s) => s.baseName));
const exportedOriginalNames = new Set(manifest.structures.map((s) => s.originalName));
const recordIds = new Set();

const errors = [];

for (const rec of records) {
  if (recordIds.has(rec.id)) {
    errors.push(`Duplicate record id "${rec.id}" in ${rec._file}`);
  }
  recordIds.add(rec.id);
}

let totalFacts = 0;
let reviewedFacts = 0;

for (const rec of records) {
  if (!rec.id || !rec.name || !rec.type || !Array.isArray(rec.meshes) || rec.meshes.length === 0) {
    errors.push(`Record missing required fields: ${JSON.stringify(rec.id)} (${rec._file})`);
    continue;
  }

  for (const meshName of rec.meshes) {
    if (!exportedBaseNames.has(meshName) && !exportedOriginalNames.has(meshName)) {
      errors.push(`Record "${rec.id}" (${rec._file}) references missing exported mesh "${meshName}"`);
    }
  }

  for (const fact of rec.facts || []) {
    totalFacts++;
    if (fact.status === 'reviewed') reviewedFacts++;
    if (!recordIds.has(fact.target)) {
      errors.push(`Record "${rec.id}" fact "${fact.relation}" points to unknown target "${fact.target}"`);
    }
    if (!fact.source || typeof fact.source !== 'string' || !fact.source.trim()) {
      errors.push(`Record "${rec.id}" fact "${fact.relation}" -> "${fact.target}" is missing a source`);
    }
    if (fact.status !== 'draft' && fact.status !== 'reviewed') {
      errors.push(`Record "${rec.id}" fact has invalid status "${fact.status}"`);
    }
    if (fact.status === 'reviewed' && !fact.reviewed_by) {
      errors.push(`Record "${rec.id}" fact marked reviewed without reviewed_by`);
    }
  }

  for (const detail of rec.details || []) {
    totalFacts++;
    if (detail.status === 'reviewed') reviewedFacts++;
    if (!detail.source || !detail.source.trim()) {
      errors.push(`Record "${rec.id}" detail "${detail.field}" is missing a source`);
    }
    if (detail.status === 'reviewed' && !detail.reviewed_by) {
      errors.push(`Record "${rec.id}" detail "${detail.field}" marked reviewed without reviewed_by`);
    }
    const matches = detail.text.matchAll(/\[\[([a-z0-9-]+)\|([^\]]+)\]\]/g);
    for (const m of matches) {
      const targetId = m[1];
      if (!recordIds.has(targetId)) {
        errors.push(`Record "${rec.id}" detail "${detail.field}" links to unknown structure "${targetId}"`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error('Anatomy data validation FAILED:');
  for (const err of errors) console.error('  -', err);
  process.exit(1);
}

console.log(
  `Anatomy data validated OK: ${records.length} MRCS records (${totalFacts} facts: ${reviewedFacts} reviewed, ${totalFacts - reviewedFacts} draft) matched against ${manifest.structures.length} exported whole-body meshes + ${manifest.attachments.count} muscle attachments.`
);
