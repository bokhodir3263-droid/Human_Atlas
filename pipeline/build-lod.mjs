// Browser navigation derivatives only. Originals stay untouched and are used for close inspection.
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import { simplifyPrimitive } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import draco from 'draco3dgltf';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../data/', import.meta.url));
const io = new NodeIO()
  .registerExtensions([KHRDracoMeshCompression])
  .registerDependencies({
    'draco3d.decoder': await draco.createDecoderModule(),
    'draco3d.encoder': await draco.createEncoderModule(),
  });
await MeshoptSimplifier.ready;
const output = {
  method:
    'Navigation LOD. meshoptimizer 0.24.0, per primitive, target 4%, minimum target 100 triangles, nominal relative error bound 0.007. Draco position 14 bits, normals 10 bits. Triangle totals count the decoded file after compression. No measurements on derivatives.',
  systems: {},
};
for (const sex of ['bp3d', 'female', 'male']) {
  const c = JSON.parse(fs.readFileSync(root + 'catalog/body-' + sex + '.json'));
  let bytes = 0,
    total = 0;
  for (const s of c.systems) {
    const doc = await io.read(root + s.file);
    const primitives = doc
      .getRoot()
      .listMeshes()
      .flatMap((m) => m.listPrimitives());
    let count = 0;
    for (const prim of primitives) {
      const triangles = prim.getIndices().getCount() / 3;
      if (triangles > 110)
        simplifyPrimitive(prim, {
          simplifier: MeshoptSimplifier,
          ratio: Math.max(100 / triangles, 0.04),
          error: 0.007,
        });
      if (!prim.getIndices()?.getCount()) throw Error(s.file);
      count += prim.getIndices().getCount() / 3;
    }
    doc
      .createExtension(KHRDracoMeshCompression)
      .setRequired(true)
      .setEncoderOptions({
        method: KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER,
        encodeSpeed: 3,
        decodeSpeed: 5,
        quantizationBits: { POSITION: 14, NORMAL: 10 },
        quantizationVolume: 'mesh',
      });
    const file = s.file.replace('.glb', '.overview.glb');
    const buffer = await io.writeBinary(doc);
    const check = await io.readBinary(buffer);
    if (check.getRoot().listMeshes().length !== doc.getRoot().listMeshes().length)
      throw Error('mesh loss: ' + file);
    const beforeEncoding = count;
    count = 0;
    for (const mesh of check.getRoot().listMeshes())
      for (const prim of mesh.listPrimitives()) {
        const n = prim.getIndices()?.getCount();
        if (!n || n % 3 !== 0) throw Error('Empty or invalid primitive: ' + file);
        count += n / 3;
      }
    fs.writeFileSync(root + file, buffer);
    output.systems[s.file] = {
      file,
      sourceHash: s.sha256,
      license: sex === 'bp3d' ? 'CC BY-SA 2.1 Japan' : 'CC BY 4.0',
      bytes: buffer.length,
      sha256: createHash('sha256').update(buffer).digest('hex'),
      trianglesBeforeEncoding: beforeEncoding,
      triangles: count,
    };
    if (s.default !== 'off') {
      bytes += buffer.length;
      total += count;
    }
  }
  console.log(sex, bytes, total);
}
fs.writeFileSync(root + 'catalog/detail.json', JSON.stringify(output, null, 2) + '\n');
