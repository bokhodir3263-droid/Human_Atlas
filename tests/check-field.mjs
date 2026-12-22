// Runs with standard Node. Check every derived asset, each named region and all guide atoms.
import fs from 'node:fs';
import { voxelFaces } from '../app/js/voxel-faces.mjs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
const data = new URL('../data/', import.meta.url);
const load = (file) => fs.readFileSync(new URL(file, data));
const json = (file) => JSON.parse(load('catalog/' + file + '.json'));
const digest = (b) => createHash('sha256').update(b).digest('hex');
const verify = (f) => {
  const b = load(f.file);
  assert.equal(b.length, f.bytes, f.file);
  assert.equal(digest(b), f.sha256, f.file);
  return b;
};
const field = json('field');
for (const row of Object.values(field.files)) {
  verify(row);
  for (const key of row.inputs) {
    const input = field.inputs[key];
    assert.match(input.sha256, /^[0-9a-f]{64}$/);
    assert.match(input.url, /^https:\/\//);
    if (input.byteRange) assert.equal(input.bytes, input.byteRange[1] - input.byteRange[0] + 1);
  }
}
for (const v of Object.values(field.volumes)) {
  const [w, h, d] = v.size,
    len = w * h * d;
  assert.equal(load('field/' + v.file).length, len);
  assert.ok(v.spacing.every((n) => n > 0));
  for (const [name, m] of Object.entries(v.masks || {})) {
    const a = gunzipSync(load('field/' + m.file));
    const [x, y, z] = m.at;
    assert.equal(a.length, len, name);
    assert.equal(a[x + w * (y + h * z)], 1, name);
    let count = 0;
    for (let j = 0; j < len; j++) {
      if (a[j] > 1) throw Error('Non-binary mask ' + name);
      count += a[j];
    }
    assert.equal(count, m.count, name);
  }
}
assert.equal(Object.keys(field.volumes.ct.masks).length, 66);
assert.deepEqual(Object.keys(field.volumes.em.masks).sort(), ['er', 'mito']);
assert.equal(field.ecg.leads.length, 12);
assert.equal(load('field/ecg.bin').length, field.ecg.hz * 10 * 12 * 2);
for (const s of Object.values(field.slides)) {
  const b = load('field/' + s.file);
  assert.equal(b.readUInt16BE(0), 0xffd8);
  assert.equal(digest(b), field.inputs[s.file].sha256);
  assert.ok(json('molecule-files').files[s.related]);
}
console.log(
  Object.keys(field.files).length +
    ' field files verified, including 68 aligned binary masks, 4 JPEGs and the ECG',
);
const glb = (b) => JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
const detail = json('detail');
let total = 0;
for (const id of ['bp3d', 'male', 'female']) {
  const cat = json('body-' + id);
  let navBytes = 0,
    bytes = 0;
  for (const sys of cat.systems) {
    const record = detail.systems[sys.file];
    const source = load(sys.file),
      original = glb(source);
    assert.equal(record.sourceHash, digest(source));
    const derived = glb(verify(record));
    const names = (g) =>
      g.nodes
        .filter((n) => n.mesh !== undefined)
        .map((n) => n.name)
        .sort();
    assert.deepEqual(names(derived), names(original), sys.file);
    assert.equal(derived.meshes.length, original.meshes.length);
    let triangles = 0;
    for (const mesh of derived.meshes)
      for (const primitive of mesh.primitives) {
        const n = derived.accessors[primitive.indices].count;
        assert.ok(n > 0 && n % 3 === 0);
        triangles += n / 3;
      }
    assert.equal(triangles, record.triangles);
    total++;
    if (sys.default !== 'off') {
      navBytes += record.bytes;
      bytes += sys.bytes;
    }
  }
  console.log(id + ' default layers · ' + navBytes + ' navigation bytes / ' + bytes + ' source bytes');
}
assert.equal(total, Object.keys(detail.systems).length);
for (const [pdb, serial, atom] of [
  ['4NEF', 494, 'CA  ASN A  68'],
  ['3I40', 2, 'CA  GLY A   1'],
  ['4HHB', 4475, 'FE   HEM B 148'],
  ['4HHB', 4431, 'FE   HEM A 142'],
]) {
  const line = load('molecule/' + pdb + '.pdb')
    .toString()
    .split('\n')
    .find((s) => /^(ATOM  |HETATM)/.test(s) && +s.slice(6, 11) === serial);
  assert.equal(line.slice(12, 26).trim(), atom, pdb + ' ' + serial);
}
console.log(total + ' navigation models, all mesh names, triangle counts and 4 named atom serials verified');

// Every rendered triangle contributes to a signed volume. An omitted face,
// reversed winding or ignored Z spacing changes this independently known value.
function checkSurface(mask, size, spacing, count, expectedFaces) {
  const { positions: p, faces } = voxelFaces(mask, size, spacing);
  if (expectedFaces) assert.equal(faces, expectedFaces);
  let volume = 0;
  for (let i = 0; i < p.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.subarray(i, i + 9);
    volume += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  const expected = spacing.reduce((v, d) => v * d, count);
  assert.ok(Math.abs(volume / 6 - expected) < 1e-5 * expected);
}
checkSurface(new Uint8Array([1, 1]), [2, 1, 1], [2, 3, 4], 2, 10);
checkSurface(new Uint8Array([1, 0, 0, 1]), [2, 2, 1], [2, 3, 4], 2, 12);
for (const [v, key] of [
  [field.volumes.ct, 'kidney_left'],
  [field.volumes.em, 'er'],
  [field.volumes.em, 'mito'],
]) {
  const mask = v.masks[key];
  checkSurface(gunzipSync(load('field/' + mask.file)), v.size, v.spacing, mask.count);
}
console.log('Voxel boundaries agree with marked volumes in 2 fixtures and 3 real masks');
