// Geometry integrity, not clinical validation. Run inspect-regional.py in Blender first.
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import draco from 'draco3dgltf';
const url = (name) => new URL(name, import.meta.url);
const read = (name) => JSON.parse(fs.readFileSync(url(name)));
const source = read('./.cache/regional/reference-bounds.json');
const catalog = read('../data/catalog/regional.json');
const io = new NodeIO()
  .registerExtensions([KHRDracoMeshCompression])
  .registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule() });
const deltas = [];
for (const path of Object.keys(catalog.files)) {
  const doc = await io.read(url('../' + path).pathname);
  for (const node of doc.getRoot().listNodes()) {
    const { originalName: name } = node.getExtras();
    const ref = source[name],
      m = node.getWorldMatrix();
    const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    const attr = node.getMesh().listPrimitives()[0].getAttribute('POSITION');
    const v = [];
    for (let i = 0; i < attr.getCount(); i++) {
      attr.getElement(i, v);
      for (let j = 0; j < 3; j++) {
        const x = m[j] * v[0] + m[j + 4] * v[1] + m[j + 8] * v[2] + m[j + 12];
        bounds[j] = Math.min(bounds[j], x);
        bounds[j + 3] = Math.max(bounds[j + 3], x);
      }
    }
    const diff = Math.max(...ref.map((x, j) => Math.abs(x - bounds[j])));
    if (
      diff > 0.015 ||
      bounds[1] < -0.02 ||
      bounds[4] > 2 ||
      Math.max(...[bounds[0], bounds[3], bounds[2], bounds[5]].map(Math.abs)) > 0.68
    )
      console.log(name, ref.map((v) => v.toFixed(3)).join(','), bounds.map((v) => v.toFixed(3)).join(','));
    if (!Number.isFinite(diff)) throw Error(name);
    deltas.push([name, Math.round(diff * 1e6) / 1000]);
  }
}
if (new Set(deltas.map((d) => d[0])).size !== Object.keys(source).length) throw Error('Missing meshes');
deltas.sort((a, b) => b[1] - a[1]);
console.log(
  deltas.length,
  'objects, largest absolute bounding limit differences in model mm',
  deltas.slice(0, 12),
);
console.log(
  'p50',
  deltas[Math.floor(deltas.length / 2)][1],
  'p95',
  deltas[Math.floor(deltas.length * 0.05)][1],
  'above 1mm',
  deltas.filter((d) => d[1] > 1).length,
);
