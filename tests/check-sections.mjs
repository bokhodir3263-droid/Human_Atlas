// Check every packaged native and overview slab and the GPL/model boundary, offline.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const file = (path) => readFileSync(new URL('../' + path, import.meta.url));
const load = (path) => JSON.parse(file(path));
const data = load('data/catalog/sections.json');
const hash = (b) => createHash('sha256').update(b).digest('hex');
assert.equal(data.license, 'CC0 1.0');
const seen = new Set();
let bytes = 0;
function unpack(entry, len) {
  const encoded = file('data/sections/' + entry.file);
  assert.equal(encoded.length, entry.bytes);
  assert.equal(hash(encoded), entry.sha256);
  bytes += encoded.length;
  const raw = gunzipSync(encoded);
  assert.equal(raw.length, len);
  return raw;
}
for (const [sex, count] of [
  ['F', 1734],
  ['M', 1245],
]) {
  const record = data.records[sex];
  assert.equal(record.count, count);
  const sources = load('data/sections/' + record.inputs);
  assert.equal(sources.length, count);
  for (const s of sources) {
    assert.match(s.md5, /^[a-f0-9]{32}$/);
    assert(s.name.startsWith('VH' + sex + 'CT1mm-'));
    assert(!seen.has(s.id));
    seen.add(s.id);
  }
  for (const [k, v] of [
    ['preview', 4],
    ['detail', 2],
  ])
    unpack(record[k], (512 / v) ** 2 * Math.ceil(count / v));
  assert.equal(record.native.length, Math.ceil(count / data.slab));
  let pos = 0;
  for (const entry of record.native) {
    const n = Math.min(data.slab, count - pos);
    const raw = unpack(entry, n * 512 * 512 * 2);
    if (sex === 'F')
      for (const [x, y, z, hu] of [
        [200, 250, 68, 328],
        [256, 251, 1360, 7],
        [249, 256, 1620, 58],
      ]) {
        if (z < pos || z >= pos + n) continue;
        let value = 0;
        for (let i = 0; i <= x; i++) value += raw.readInt16LE(((z - pos) * 512 * 512 + y * 512 + i) * 2);
        assert.equal((value << 16) >> 16, hu);
      }
    pos += n;
  }
  assert.equal(pos, count);
}
console.log(seen.size + ' DICOM inputs, ' + bytes + ' compressed bytes verified');
const cat = load('data/catalog/regional.json');
const dir = 'app/vendor/regional/';
const manifest = load(dir + 'source/src/data/generated/body-manifest.json');
const names = new Set();
let count = 0;
for (const [path, entry] of Object.entries(cat.files)) {
  const blob = file(path);
  assert.equal(hash(blob), entry.sha256);
  const gltf = JSON.parse(blob.subarray(20, 20 + blob.readUInt32LE(12)));
  assert.equal(gltf.nodes.length, entry.count);
  assert.equal(gltf.nodes.length, gltf.meshes.length);
  assert.equal(gltf.nodes.length, gltf.bufferViews.length);
  for (const obj of gltf.nodes) {
    const name = obj.extras.originalName;
    assert(!names.has(name));
    names.add(name);
    count++;
    assert(!cat.excluded.includes(name) && !cat.quarantined.includes(name));
  }
}
assert.equal(count, 2695 + 96);
assert.equal(cat.records.length, 273);
assert.equal(cat.parts.length, 2695);
assert.equal(cat.counts.relations, 201);
for (const s of [...manifest.structures, ...manifest.attachments.items]) assert(names.has(s.originalName));
for (const a of manifest.misparentedAttachments) assert(!names.has(a.name));
assert(!cat.records.some((s) => s.id === 'kidney'));
const gluteus = load(dir + 'source/src/data/structures/lower-limb-structures.json').find(
  (s) => s.id === 'gluteus-maximus',
);
assert(!gluteus.facts.some((f) => f.target === 'sciatic-nerve'));
assert(gluteus.details.some((s) => s.text.includes('inferior gluteal nerve')));
assert(file(dir + 'source.zip').length > 1e5);
console.log(count + ' independent mesh and marker IDs verified');
