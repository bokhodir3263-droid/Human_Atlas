// Build study lists from intact, registered VOXEL-MAN components only.
// The same source ID may appear in several scenes. No geometry is rewritten.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const data = new URL('../data/', import.meta.url);
const read = (path) => readFileSync(new URL(path, data));
const hash = (b) => createHash('sha256').update(b).digest('hex');
const specs = read('catalog/specimens.json'),
  layers = read('catalog/textures.json');
const source = JSON.parse(specs).models.filter((m) => m.source === 'sio');
const textures = JSON.parse(layers);
assert.equal(source.length, 169);
assert.deepEqual(textures.shape, [774, 330, 573]);
const idOf = (m) => m.id.slice(4);
const index = new Map(source.map((m) => [idOf(m), m]));
const matching = (re) =>
  [...index.keys()].filter((s) => re.test(s)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const paired = (...stems) => stems.flatMap((s) => ['left-' + s, 'right-' + s]);
const all = [];
function scene(key, title, icon, groups) {
  const parts = [],
    members = [],
    branches = [];
  for (const [group, glyph, names] of groups) {
    const included = Array.isArray(names) ? names : names.split(' ');
    branches.push({ group, icon: glyph });
    for (const id of included) {
      const m = index.get(id);
      assert(m, 'Missing source model ' + id);
      assert(!members.includes(m.id), m.id);
      members.push(m.id);
      const tex = textures.models[m.id];
      assert.equal(tex.geometrySha256, m.sha256);
      assert.deepEqual(
        tex.parts.map((p) => p.key),
        m.parts.map((p) => p.key),
      );
      for (const p of m.parts)
        parts.push({ ...p, asset: m.asset, specimen: m.id, geometrySha256: m.sha256, group });
    }
  }
  const assets = members.map((id) => index.get(id.slice(4)));
  const triangles = parts.reduce((a, p) => a + p.triangles, 0);
  const voxels = parts.reduce((a, p) => a + p.voxels, 0);
  const bytes = assets.reduce((a, m) => a + m.bytes + textures.models[m.id].bytes, 0);
  const ctBytes = members.reduce((a, k) => a + textures.models[k].ct.bytes, 0);
  assert.equal(new Set(parts.map((p) => p.key)).size, parts.length);
  const prefix = 'sio-set-' + key;
  all.push({
    id: prefix,
    title,
    icon,
    source: 'sio',
    assembly: true,
    subtitle: 'Frozen specimen · 1 mm',
    parts,
    branches,
    triangles,
    voxels,
    bytes,
    ctBytes,
    members,
    method:
      'One frozen donor. Original VOXEL-MAN labels and surfaces in their common 1 mm grid. Only listed structures are present. Display groups and scene titles organize these selections. They do not add anatomical relationships.',
  });
}
scene('chest', 'Heart and lungs', 'lung', [
  ['Heart and pericardium', 'heartOrgan', 'heart-and-pericardium'],
  ['Lungs', 'lung', 'lungs'],
  ['Airway', 'wind', 'trachea bronchi'],
  ['Pulmonary vessels', 'flow', 'pulmonary-trunk pulmonary-arteries pulmonary-veins'],
]);
scene('heart', 'Heart and great vessels', 'heartOrgan', [
  ['Heart and pericardium', 'heartOrgan', 'heart-and-pericardium'],
  ['Aorta', 'flow', 'aorta'],
  ['Pulmonary vessels', 'flow', 'pulmonary-trunk pulmonary-arteries pulmonary-veins'],
  ['Veins', 'veins', 'superior-vena-cava inferior-vena-cava brachiocephalic-vein azygos-vein'],
]);
scene('breath', 'Lungs and diaphragm', 'wind', [
  ['Lungs', 'lung', 'lungs'],
  ['Diaphragm', 'muscles', 'diaphragm'],
  ['Airway', 'wind', 'larynx trachea bronchi'],
]);
scene('neck', 'Neck and upper airway', 'wind', [
  ['Airway', 'wind', 'larynx trachea'],
  ['Thyroid', 'organs', 'thyroid-gland'],
  [
    'Veins',
    'flow',
    [...paired('jugular-vein', 'subclavian-vein'), 'brachiocephalic-vein', 'superior-vena-cava'],
  ],
  ['Spine', 'skeleton', matching(/^(cervical-vertebra|intervertebral-disc-c)/)],
]);
scene('abdomen', 'Upper abdominal organs', 'organs', [
  ['Liver and gallbladder', 'organs', 'liver gallbladder cystic-duct'],
  ['Stomach', 'stomach', 'stomach'],
  ['Pancreas and duodenum', 'organs', 'pancreas duodenum-retroperitoneal-part ampulla'],
  ['Spleen', 'organs', 'spleen'],
  ['Veins', 'flow', 'portal-vein splenic-vein hepatic-veins'],
]);
scene('gut', 'Bowel and mesenteric veins', 'stomach', [
  ['Small intestine', 'organs', 'small-intestine duodenum-retroperitoneal-part'],
  ['Colon', 'organs', 'colon'],
  ['Caecum and rectum', 'organs', 'caecum rectum'],
  ['Veins', 'flow', 'superior-mesenteric-vein inferior-mesenteric-vein portal-vein'],
]);
scene('kidneys', 'Kidneys and vessels', 'kidney', [
  ['Left kidney', 'kidney', 'left-kidney'],
  ['Right kidney', 'kidney', 'right-kidney'],
  ['Veins', 'flow', 'left-renal-vein right-renal-vein inferior-vena-cava'],
  ['Aorta', 'flow', 'aorta'],
  ['Psoas', 'muscles', paired('psoas')],
]);
scene('veins', 'Abdominal veins', 'flow', [
  [
    'Veins',
    'flow',
    'portal-vein splenic-vein superior-mesenteric-vein inferior-mesenteric-vein hepatic-veins inferior-vena-cava left-renal-vein right-renal-vein',
  ],
  ['Liver and spleen', 'organs', 'liver spleen'],
  ['Pancreas', 'organs', 'pancreas'],
]);
scene('pelvis', 'Pelvic organs and floor', 'organs', [
  ['Bladder and prostate', 'organs', 'urinary-bladder prostate'],
  ['Rectum', 'organs', 'rectum'],
  [
    'Reproductive structures',
    'organs',
    'seminal-gland testis penis scrotum corpus-cavernosum-penis corpus-spongiosum-penis',
  ],
  [
    'Muscles',
    'muscles',
    'pelvic-diaphragm ischiocavernosus left-obturator-internus right-obturator-internus',
  ],
  ['Bones', 'skeleton', 'sacrum coccyx left-hip-bone right-hip-bone'],
]);
scene('spine', 'Spine and cord labels', 'skeleton', [
  ['Vertebrae', 'skeleton', matching(/-vertebra-/)],
  ['Discs', 'layers', matching(/^intervertebral-disc-/)],
  ['Grey and white matter', 'nerves', 'grey-matter white-matter'],
  ['Sacrum and coccyx', 'bone', 'sacrum coccyx'],
]);
scene('ribs', 'Ribs and sternum', 'torso', [
  ['Left ribs', 'bone', matching(/^left-rib-/)],
  ['Right ribs', 'bone', matching(/^right-rib-/)],
  ['Cartilage', 'layers', matching(/-costal-cartilage-/)],
  ['Sternum and clavicles', 'skeleton', ['sternum', ...paired('clavicle', 'clavicular-cartilage')]],
  ['Thoracic vertebrae', 'bone', matching(/^thoracic-vertebra-/)],
]);
scene('wall', 'Abdominal wall', 'muscles', [
  ['External obliques', 'muscles', paired('external-oblique')],
  ['Internal obliques', 'muscles', paired('internal-oblique')],
  ['Transversus abdominis', 'muscles', paired('transversus-abdominis')],
  ['Rectus and sheath', 'layers', [...paired('rectus-abdominis'), 'rectus-sheath']],
]);
scene('hips', 'Hip bones and muscles', 'bone', [
  ['Pelvis', 'skeleton', 'sacrum coccyx left-hip-bone right-hip-bone'],
  ['Femurs', 'bone', paired('femur')],
  ['Muscles', 'muscles', paired('iliacus', 'psoas', 'obturator-internus')],
]);
for (const side of ['left', 'right']) {
  scene(side + '-arm', side === 'left' ? 'Left arm layers' : 'Right arm layers', 'layers', [
    ['Skin', 'layers', 'skin-of-the-' + side + '-arm'],
    ['Muscles', 'muscles', 'muscles-of-the-' + side + '-arm'],
    [
      'Arm and hand bones',
      'bone',
      [side + '-humerus', side + '-radius', side + '-ulna', 'bones-of-the-' + side + '-hand'],
    ],
    ['Shoulder', 'skeleton', [side + '-scapula', side + '-clavicle', side + '-clavicular-cartilage']],
  ]);
}
scene('fat', 'Visceral fat and pancreas', 'layers', [
  ['Fat', 'layers', 'visceral-fat'],
  ['Pancreas', 'organs', 'pancreas'],
]);
const unique = new Set(all.flatMap((m) => m.members));
const labels = new Set(all.flatMap((m) => m.parts.map((p) => p.key)));
assert.deepEqual([...unique].sort(), source.map((m) => m.id).sort());
assert.equal(labels.size, 191);
const out = {
  source: 'sio',
  inputs: { specimens: hash(specs), textures: hash(layers) },
  uniqueModels: unique.size,
  uniqueParts: labels.size,
  models: all,
};
const encoded = JSON.stringify(out) + '\n';
if (process.argv.includes('--check')) assert.equal(read('catalog/assemblies.json').toString(), encoded);
else writeFileSync(new URL('catalog/assemblies.json', data), encoded);
console.log('Registered collections', all.length, unique.size, labels.size);
for (const m of all)
  console.log(m.id, m.parts.length, (m.triangles / 1e6).toFixed(2) + 'M', (m.bytes / 1e6).toFixed(2) + ' MB');
