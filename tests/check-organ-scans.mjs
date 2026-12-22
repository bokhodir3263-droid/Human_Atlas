// Whole-organ scans: source records, file integrity, stored values and opening views.
import { strict as assert } from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { scanOpening, scanFor } from '../app/js/scan-views.mjs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const cat = JSON.parse(read('data/catalog/organ-scans.json'));
const kidney = JSON.parse(read('data/catalog/scans.json'));
const provenance = read('data/PROVENANCE.md').toString();
const credits = read('ATTRIBUTION.md').toString();
const source = JSON.parse(read('research/sources.json')).sources.find((s) => s.id === 'human-organ-atlas');
assert(source.license_verified && source.version.includes(cat.metadataRevision));
assert.equal(cat.scans.length, 9);
assert.deepEqual(cat.scans.map((s) => s.organ).sort(), Object.keys(scanOpening).sort());
for (const key of ['id', 'doi', 'organ', 'file'])
  assert.equal(new Set(cat.scans.map((s) => s[key])).size, cat.scans.length, 'Repeated ' + key);

let total = 0;
for (const s of cat.scans) {
  const name = s.id;
  assert.equal(s.kind, 'measured');
  assert.equal(s.license, 'CC BY 4.0');
  assert.match(s.doi, /^10\.15151\/ESRF-DC-\d+$/);
  assert.equal(s.datasetPage, 'https://doi.org/' + s.doi);
  assert(s.metadata.file.includes(cat.metadataRevision) && /^[0-9a-f]{64}$/.test(s.metadata.sha256));
  assert.match(s.organId, /^UBERON:\d{7}$/);
  assert(s.donor.id && s.method.includes('HiP-CT') && s.dataset && s.cite.includes(s.doi));
  assert(provenance.includes(s.file) && credits.includes(s.doi), name + ' is not credited');
  for (let k = 0; k < 3; k++) {
    assert(s.origin[k] >= 0 && s.origin[k] + s.size[k] <= s.levelDimensions[k], name + ' box');
    assert(s.voxelMicrometres[k] > 0);
  }
  const packed = read('data/' + s.file);
  assert.equal(packed.length, s.bytes);
  assert.equal(hash(packed), s.sha256);
  const raw = gunzipSync(packed),
    [w] = s.size;
  assert.equal(raw.length, s.rawBytes);
  assert.equal(raw.length, s.size[0] * s.size[1] * s.size[2]);
  const count = new Uint32Array(256);
  for (let i = 0; i < raw.length; i += w) {
    let v = 0;
    for (let k = i; k < i + w; k++) count[(raw[k] = v = (v + raw[k]) & 255)]++;
  }
  assert.equal(hash(raw), s.rawSha256, name + ' values');
  // Clipped source values are part of the darkest and brightest stored values.
  assert(count[0] / raw.length >= s.clippedLow - 1e-4 && count[255] / raw.length >= s.clippedHigh - 1e-4);
  // The stated percentiles and the clipped shares must agree.
  const high = Number(s.windowFrom.match(/^percentiles [\d.]+ and ([\d.]+) of/)[1]);
  assert(high >= 95 && s.clippedHigh <= (100 - high) / 100 + 0.001, name + ' bright values');
  assert(s.window[0] < s.window[1] && s.surfaceLevel > 0 && s.surfaceLevel < 255);
  assert.equal(scanFor(s.organ), s.id);
  const view = scanOpening[s.organ];
  assert(['x', 'y', 'z'].includes(view.axis) && view.cut >= 0 && view.cut <= 100);
  assert(Math.abs(view.yaw) <= 180 && Math.abs(view.pitch) <= 89);
  total += packed.length;
}
assert.equal(scanFor('Heart and pericardium'), 'heart-s-20-28');
assert.equal(scanFor('Lungs'), 'lung-ladaf-2020-27');
assert.equal(scanFor('Heart valve planes'), null);
assert.equal(scanFor('Constructor'), null);
const named = [...cat.scans, ...kidney.scans].map((s) => s.file.split('/')[1]).sort();
assert.deepEqual(readdirSync(new URL('../data/scan/', import.meta.url)).sort(), named, 'Unlisted scan file');
console.log(
  `organ scans: ${cat.scans.length} organs from ${new Set(cat.scans.map((s) => s.donor.id)).size} donors, ${total.toLocaleString('en-US')} bytes, every stored value checked`,
);
