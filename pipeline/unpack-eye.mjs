// Take the left eye, its muscles, nerve and vessels out of the female reference body, for build-organ-pages.py eye.
// Usage: node pipeline/unpack-eye.mjs
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression as Draco } from '@gltf-transform/extensions';
import draco from 'draco3dgltf';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)),
  out = root + 'pipeline/.cache/organ-pages/eye/';
const io = new NodeIO().registerExtensions([Draco]).registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule() });
const { nodes, systems } = JSON.parse(fs.readFileSync(root + 'data/catalog/body-female.json'));
const inside = (key, parent) => key && (key === parent || inside(nodes[key]?.p, parent));
const wanted = Object.keys(nodes).filter(
  (k) => nodes[k].m && (inside(k, 'VH_F_eye_L') || /extraocular_muscle_L$|_left_optic_nerve$|(ophthalmic|central_retinal|ciliary)_(vein|artery)_L$/.test(k)),
);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const parts = {};
for (const s of systems.filter((s) => ['integumentary-system', 'nervous-system', 'muscular-system', 'circulatory-system'].includes(s.id))) {
  const bytes = fs.readFileSync(root + 'data/' + s.file);
  if (createHash('sha256').update(bytes).digest('hex') !== s.sha256) throw Error('Changed: ' + s.file);
  for (const node of (await io.readBinary(bytes)).getRoot().listNodes()) {
    const key = node.getName();
    if (!wanted.includes(key) || !node.getMesh()) continue;
    const m = node.getWorldMatrix(),
      xyz = [],
      tri = [];
    for (const p of node.getMesh().listPrimitives()) {
      const at = p.getAttribute('POSITION'),
        first = xyz.length / 3,
        v = [];
      for (let i = 0; i < at.getCount(); i++) {
        at.getElement(i, v);
        for (let r = 0; r < 3; r++) xyz.push(m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]);
      }
      for (const i of p.getIndices().getArray()) tri.push(i + first);
    }
    const short = key.replace(/^VH_F_|(_extraocular_muscle)?_L$/g, '').replace('left_', '');
    fs.writeFileSync(out + short + '.xyz', Buffer.from(new Float32Array(xyz).buffer));
    fs.writeFileSync(out + short + '.tri', Buffer.from(new Uint32Array(tri).buffer));
    parts[short] = { node: key, title: nodes[key].l, id: nodes[key].o, triangles: tri.length / 3 };
  }
}
const missing = wanted.filter((k) => !Object.values(parts).some((p) => p.node === k));
if (missing.length) throw Error('Missing: ' + missing);
fs.writeFileSync(out + 'parts.json', JSON.stringify(parts, null, 1));
console.log(Object.keys(parts).length, 'parts');
