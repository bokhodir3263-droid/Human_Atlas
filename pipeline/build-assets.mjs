// Index every surface, recording and labelled scan that another project can reuse.
// Decoding each mesh here also proves that the export code reads the whole library.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { bodyIndex, regionalTree, specimenItems } from '../app/js/organ-index.mjs';
import { motionRecords, motionCatalog } from '../app/js/motion-records.mjs';
import { readParts, bounds } from '../plugins/human-atlas/mesh.mjs';

const root = new URL('../', import.meta.url),
  read = (p) => fs.readFileSync(new URL(p, root)),
  json = (p) => JSON.parse(read(p)),
  catalog = (k) => json('data/catalog/' + k + '.json');
const by4 = { spdx: 'CC-BY-4.0', name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  apache = { spdx: 'Apache-2.0', name: 'Apache 2.0', url: 'https://www.apache.org/licenses/LICENSE-2.0' };
const reshaped = 'Split into surfaces, reoriented and compressed for Human Atlas.';
const hraCredit = (sex, version, doi) => ({
  credit: `Browne and Schlehlein, 3D Reference Organ Set for ${sex}, ${version} (2026), HuBMAP Human Reference Atlas`,
  url: 'https://doi.org/10.48539/' + doi,
  license: by4,
  changes: 'Split by body system, vertices joined and compressed for Human Atlas.',
});
export const assetSources = {
  'hra-female': hraCredit('Female', 'v1.10', 'HBM637.DWBM.744'),
  'hra-male': hraCredit('Male', 'v1.10', 'HBM833.WZWN.425'),
  sio: {
    credit: 'Höhne, Pflesser, Pommert, Riemer, Schiemann, Schubert, Schumacher and Tiede, Segmented Internal Organs of the Visible Human Male (2025), VOXEL-MAN',
    url: 'https://doi.org/10.5281/zenodo.15882019',
    license: by4,
    changes: 'Surfaces traced from the 1 mm labels. Vertex colors come from the matching frozen section photographs.',
  },
  'kcl-heart': {
    credit: 'Rodero et al., Virtual cohort of adult healthy four-chamber heart meshes from CT images, case 01',
    url: 'https://doi.org/10.5281/zenodo.4590294',
    license: by4,
    changes: reshaped,
  },
  'duke-heart': {
    credit: 'Dr. W. Paul Segars, Center for Virtual Imaging Trials, Duke University, Duke Heart 4D Labelmaps',
    url: 'https://github.com/Project-MONAI/monai-physio/blob/e9ac83f1edbec787b2f6f242f2feade7cbc45e33/data/Duke-Heart-4DLabelmaps/README.md',
    license: { spdx: 'LicenseRef-CC-BY', name: 'CC BY, version not stated by the provider', url: 'https://github.com/Project-MONAI/monai-physio/blob/e9ac83f1edbec787b2f6f242f2feade7cbc45e33/data/Duke-Heart-4DLabelmaps/README.md' },
    changes: 'Surfaces traced from the labels at a reduced grid and compressed for Human Atlas.',
  },
  mitral: {
    credit: 'Tautz, Vellguth, Sündermann, Degener and Wamala, CT segmented mitral valves in open state (2019)',
    url: 'https://doi.org/10.5281/zenodo.2702813',
    license: by4,
    changes: 'Reindexed and compressed for Human Atlas.',
  },
  totalsegmentator: {
    credit: 'Wasserthal, TotalSegmentator dataset v2.0.1 (2023), case s1111',
    url: 'https://doi.org/10.5281/zenodo.10047292',
    license: by4,
    changes: 'Reoriented, CT values mapped to 8-bit gray, masks traced as surfaces.',
  },
  'chuv-brain': {
    credit: 'Tourbier and Hagmann, Sample Multi-Modal BIDS dataset v2.1 (2021), CHUV',
    url: 'https://doi.org/10.5281/zenodo.5790821',
    license: by4,
    changes: 'Reoriented, background set to zero, automatic labels traced as surfaces.',
  },
  'tcia-4d-lung': {
    credit: 'Hugo et al., Data from 4D Lung Imaging of NSCLC Patients, version 2 (2016), The Cancer Imaging Archive',
    url: 'https://doi.org/10.7937/K9/TCIA.2016.ELN8YGLE',
    license: { spdx: 'CC-BY-3.0', name: 'CC BY 3.0', url: 'https://creativecommons.org/licenses/by/3.0/' },
    changes: 'Contours rasterized on the CT grid and traced as surfaces.',
  },
  'cine-heart': {
    credit: 'Galazis et al., Aladdin left atrial cine MRI (2024)',
    url: 'https://doi.org/10.5281/zenodo.13645121',
    license: by4,
    changes: 'Reference masks traced as surfaces.',
  },
  'psi-lungs': {
    credit: 'Duetschler et al., 4DMRI moving lung meshes v1.0.0 (2021)',
    url: 'https://doi.org/10.5281/zenodo.5016294',
    license: by4,
    changes: 'Reoriented and converted to GLB. Unused points removed.',
  },
  'gka-eye': {
    credit: 'Aguirre, gkaModelEye',
    url: 'https://github.com/gkaguirrelab/gkaModelEye/tree/15cabea5e050c5cded9a31bed64b9e66e74c2f93',
    license: { spdx: 'MIT', name: 'MIT', url: 'https://github.com/gkaguirrelab/gkaModelEye/blob/15cabea5e050c5cded9a31bed64b9e66e74c2f93/LICENSE' },
    notices: ['eye/LICENSE.md'],
    changes: 'Surfaces generated from the published optical model. The iris color comes from a public domain photograph.',
  },
  'opensim-walk': {
    credit: 'Stanford University and the Authors, OpenSim. Rajagopal et al. (2016), Lai et al. (2017), Uhlrich et al. (2022)',
    url: 'https://github.com/opensim-org/opensim-core/tree/7e60ab548bd77562a78d1fdac1447a7bec64c17f/OpenSim/Examples/Moco/example3DWalking',
    license: apache,
    notices: ['gait/LICENSE.txt', 'gait/NOTICE'],
    changes: 'Bone shapes joined in one file. Poses computed from the published motion.',
  },
  'opensim-run': {
    credit: 'Stanford University and the Authors, OpenSim. See the study record for papers',
    url: 'https://github.com/opensim-org/opensim-core/tree/7e60ab548bd77562a78d1fdac1447a7bec64c17f/Applications/CMC/tests/resources',
    license: apache,
    notices: ['running/LICENSE.txt', 'running/NOTICE'],
    changes: 'Bone shapes joined in one file. Poses computed from the published motion.',
  },
  'opencap-squat': {
    credit: 'OpenCap and OpenSim authors, Stanford University. See the study record for papers',
    url: 'https://github.com/opencap-org/opencap-processing/tree/72b5416bf6172fe3d9b42b01e1a02252362b20fc/Moco',
    license: apache,
    notices: ['squat/LICENSE.md', 'squat/LICENSE.txt', 'squat/NOTICE'],
    changes: 'Bone shapes joined in one file. Poses computed from the published motion.',
  },
  'shoulder-biplane': {
    credit: 'Aliaj, Henninger, Sulkar and Kolz, shoulder motion from biplane fluoroscopy (2021), participant U35_003',
    url: 'https://doi.org/10.5281/zenodo.7542486',
    license: by4,
    changes: 'Bone surfaces converted to GLB. Poses expressed relative to the torso.',
  },
  bodyparts3d: {
    credit: 'BodyParts3D, Copyright© The Database Center for Life Science licensed by CC Attribution-Share Alike 2.1 Japan',
    url: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/',
    license: { spdx: 'CC-BY-SA-2.1-JP', name: 'CC BY-SA 2.1 Japan', url: 'https://creativecommons.org/licenses/by-sa/2.1/jp/' },
    shareAlike: true,
    changes: 'Release 3.0. Grouped by body system, reoriented and compressed for Human Atlas.',
  },
  'z-anatomy': {
    credit: 'Z-Anatomy, filtered model from Live Anatomy Atlas by Musi',
    url: 'https://github.com/Z-Anatomy/Models-of-human-anatomy/tree/4a317a3b751835be3f4dcbc5550d3b7cd2cb8e97',
    license: { spdx: 'CC-BY-SA-4.0', name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
    shareAlike: true,
    changes: 'Noncommercial parts removed. Split by layer and region.',
  },
};
const body = 'X left, Y up, Z front';
// Surfaces can be combined only inside one frame. Every other pair needs a registration nobody has made.
const frames = {
  'hra-female': { title: 'HuBMAP female reference body', axes: body, sides: /^body:female:VH_F_kidney_capsule_(L|R)$/ },
  'hra-male': { title: 'HuBMAP male reference body', axes: body, sides: /^body:male:VH_M_kidney_capsule_(L|R)$/ },
  sio: { title: 'Visible Human Male torso, 1 mm frozen sections', axes: body, sides: /^organ:sio-(l)eft-femur$|^organ:sio-(r)ight-femur$/ },
  'ct-atlas': { title: 'Torso CT, one patient', axes: body, sides: /ct-atlas-kidney-(l)eft$|ct-atlas-kidney-(r)ight$/ },
  'brain-mri': { title: 'Brain MRI, one volunteer', axes: body, sides: /brain-mri-(l)eft-hippocampus$|brain-mri-(r)ight-hippocampus$/ },
  'ct-breath': { title: 'Breathing chest CT, one patient', axes: body, sides: /ct-breath-(l)eft$|ct-breath-(r)ight$/ },
  breath: { title: 'Breathing lungs from MRI, one volunteer', axes: body, sides: /:breath-(l)eft$|:breath-(r)ight$/ },
  'cine-heart': { title: 'Left atrium from cine MRI, one volunteer', axes: body },
  beat: { title: 'Beating heart from gated CT, one patient', axes: 'As in the source. Directions were not checked' },
  'ct-heart': { title: 'Four-chamber heart from CT, case 01', axes: 'As in the source. Directions were not checked' },
  eye: { title: 'Optical model of the eye', axes: 'Z along the optical axis, cornea at +Z' },
  gait: { title: 'Walking, one participant', axes: 'X forward, Y up, Z to the subject’s right' },
  running: { title: 'Running, one participant', axes: 'X forward, Y up, Z to the subject’s right' },
  squat: { title: 'Squat, one participant', axes: 'X forward, Y up, Z to the subject’s right' },
  shoulder: { title: 'Shoulder motion, participant U35_003', axes: 'X forward, Y up, Z right, fixed to the torso at the first sample' },
  bp3d: { title: 'BodyParts3D body', axes: body, sides: /^body:bp3d:FMA720(5)$|^body:bp3d:FMA720(4)$/ },
  z: { title: 'Z-Anatomy body', axes: body, sides: /^part:Femur\.(l)$|^part:Femur\.(r)$/ },
};

const files = {},
  parts = {},
  series = {},
  motion = {},
  volumes = {};
const sha = (b) => createHash('sha256').update(b).digest('hex');
const file = (path) => {
  if (!files[path]) {
    const b = read('data/' + path);
    files[path] = { bytes: b.length, sha256: sha(b) };
  }
  return path;
};
for (const s of Object.values(assetSources)) s.notices?.forEach(file);
const citations = catalog('organs');
const add = (id, entry) => {
  if (parts[id]) throw Error('Repeated part ' + id);
  file(entry.file);
  parts[id] = entry;
};

for (const [sex, frame, source] of [
  ['female', 'hra-female', 'hra-female'],
  ['male', 'hra-male', 'hra-male'],
  ['bp3d', 'bp3d', 'bodyparts3d'],
]) {
  const cat = catalog('body-' + sex);
  for (const item of bodyIndex(sex, cat).values())
    for (const p of item.parts)
      if (p.id === item.id) {
        const organ = citations[cat.nodes[p.key].g];
        add(p.id, { title: p.title, file: p.asset, node: p.key, frame, source, ids: p.ontology, ...(organ?.doi ? { organ: organ.doi } : {}) });
      }
}
const regional = catalog('regional'),
  manifest = json('app/vendor/regional/source/src/data/generated/body-manifest.json');
for (const m of regionalTree(manifest, regional.parts))
  if (m.id.startsWith('part:')) add(m.id, { title: m.title, file: m.parts[0].asset, node: 'exp_' + m.key, frame: 'z', source: 'z-anatomy' });

for (const name of ['specimens', 'respiration', 'eye', 'cine-heart', 'breath-images', 'ct-atlas', 'brain-mri', 'assemblies']) {
  const cat = catalog(name);
  for (const model of cat.models) {
    const frame = model.source === 'sio' ? 'sio' : model.source === 'mitral' ? model.id : model.id;
    if (model.source === 'mitral') frames[frame] = { title: model.title + ', ' + model.subtitle, axes: 'As in the source. Directions were not checked' };
    if (model.frames)
      series[model.id] = {
        phases: model.frames.map((f) => ({ phase: f.phase, file: file(f.asset), caption: f.caption })),
        timing: model.timing || 'Phases follow the source labels. Real durations are not stored.',
      };
    const items = specimenItems({ models: [model] });
    for (const p of items[0].parts)
      add(items[0].parts.length === 1 ? items[0].id : p.id, {
        title: p.title,
        file: p.asset || model.asset || model.frames[0].asset,
        node: p.key,
        frame,
        source: model.source,
        ...(model.frames ? { series: model.id } : {}),
        ...(p.touchesEdge ? { cropped: true } : {}),
      });
  }
}
// Photographed color of every labelled voxel, for the frozen sections.
const textures = {},
  painted = catalog('textures').models,
  blue = catalog('interiors').models;
for (const p of Object.values(parts)) {
  if (p.source !== 'sio') continue;
  const id = p.file.split('/').pop().replace('.glb', ''),
    t = painted[id];
  if (t.geometrySha256 !== files[p.file].sha256 || !t.parts.some((x) => x.key === p.node)) throw Error('Colors do not match the surface ' + id);
  p.texture = id;
  textures[id] ??= {
    file: file(t.file),
    parts: t.parts.map((x) => [x.key, x.runs, x.voxels]),
    ...(blue[id].blue ? { blue: blue[id].blue } : {}),
  };
}
for (const [id, spec] of Object.entries(motionRecords)) {
  const study = 'organ:' + id;
  if (spec.biomechanics) {
    const m = catalog(motionCatalog(id));
    motion[study] = {
      title: spec.title,
      bones: file(m.geometry.asset),
      poses: file(m.asset),
      bodies: m.bodies.map((b) => b.id),
      frame: id,
      source: spec.source,
      fps: m.fps,
      samples: m.frameCount,
      // Turn the walking direction from +X to +Z, the front in glTF.
      turn: [0, -Math.SQRT1_2, 0, Math.SQRT1_2],
      note: 'Body motion is fitted to measured markers. Bone shapes are scaled generic models, not scans of this person.',
    };
  } else if (spec.recorded) {
    const cat = catalog('shoulder'),
      m = cat.models.find((x) => x.id === id);
    motion[study] = {
      title: spec.title,
      bones: file(cat.geometry.asset),
      poses: file('catalog/shoulder.json'),
      model: id,
      bodies: ['humerus', 'scapula'],
      frame: 'shoulder',
      source: spec.source,
      fps: m.fps,
      samples: m.frameCount,
      turn: [0, -Math.SQRT1_2, 0, Math.SQRT1_2],
      note: 'Bone positions were measured with two X-ray video systems. Right arm.',
    };
  }
}
for (const [name, id, body] of [
  ['ct-atlas', 'organ:ct-atlas', { airBelow: 89, gray: '0 is −1000 HU or less, 255 is 1000 HU or more, linear between' }],
  ['brain-mri', 'organ:brain-mri', { gray: 'MRI brightness in arbitrary units. Zero outside the labels' }],
]) {
  const m = catalog(name).models[0];
  volumes[id] = {
    title: m.title,
    frame: m.id,
    source: m.source,
    labels: file(m.sections.file),
    image: file(m.image.file),
    imageShape: m.image.shape,
    grid: m.grid,
    parts: m.sections.parts.map((p, i) => ({ id: id + ':' + p.key, title: m.parts[i].title, runs: p.runs, voxels: p.voxels, ...(m.parts[i].touchesEdge ? { cropped: true } : {}) })),
    ...body,
  };
}

// Measure every surface from its decoded points. Values are millimetres in the frame.
const byFile = new Map();
for (const [id, p] of Object.entries(parts)) {
  if (!byFile.has(p.file)) byFile.set(p.file, []);
  byFile.get(p.file).push([id, p]);
}
for (const [path, list] of byFile) {
  const found = await readParts(read('data/' + path), [...new Set(list.map(([, p]) => p.node))]);
  for (const [, p] of list) {
    const mesh = found.get(p.node),
      { min, max } = bounds(mesh.positions),
      mm = (v) => v.map((x) => +(x * 1000).toFixed(1));
    Object.assign(p, { triangles: mesh.indices.length / 3, min: mm(min), max: mm(max), ...(mesh.colors || p.texture ? { colored: true } : {}) });
  }
}
for (const m of Object.values(series))
  for (const f of m.phases) {
    const nodes = Object.values(parts).filter((p) => p.file === m.phases[0].file).map((p) => p.node);
    await readParts(read('data/' + f.file), nodes);
  }
// Left must lie at larger X wherever the frame says so.
for (const [name, f] of Object.entries(frames)) {
  if (f.sides) {
    const x = {};
    for (const [id, p] of Object.entries(parts)) {
      const side = p.frame === name && id.match(f.sides);
      if (side) x[/l|5/i.test(side.slice(1).find(Boolean)) ? 'left' : 'right'] = (p.min[0] + p.max[0]) / 2;
    }
    if (!(x.left > x.right)) throw Error('Check the axes of ' + name + ' ' + JSON.stringify(x));
  }
  delete f.sides;
}

const pick = (o, test) => Object.fromEntries(Object.entries(o).filter(([k, v]) => test(v, k)));
export function assetIndex(shareAlike) {
  const match = (v) => !!assetSources[v.source].shareAlike === shareAlike;
  const chosen = { parts: pick(parts, match), motion: pick(motion, match), volumes: pick(volumes, match) };
  const used = Object.values(chosen).flatMap((o) => Object.values(o)),
    frameNames = new Set(used.map((v) => v.frame)),
    sourceNames = new Set(used.map((v) => v.source)),
    seriesNames = new Set(used.map((v) => v.series));
  const out = {
    ...chosen,
    series: pick(series, (_, k) => seriesNames.has(k)),
    textures: pick(textures, (_, k) => used.some((v) => v.texture === k)),
    frames: pick(frames, (_, k) => frameNames.has(k)),
    sources: pick(assetSources, (_, k) => sourceNames.has(k)),
  };
  const paths = new Set(JSON.stringify(out).match(/"(?:[a-z0-9-]+\/)+[A-Za-z0-9._-]+"/g).map((s) => s.slice(1, -1)));
  out.files = pick(files, (_, k) => paths.has(k));
  return out;
}
if (import.meta.main ?? process.argv[1]?.endsWith('build-assets.mjs'))
  for (const [name, s] of [['open', false], ['share-alike', true]]) {
    const o = assetIndex(s);
    console.log(name, Object.keys(o.parts).length, 'parts', Object.keys(o.files).length, 'files', gzipSync(JSON.stringify(o), { level: 9 }).length, 'bytes', Object.keys(o.frames).join(' '));
  }
