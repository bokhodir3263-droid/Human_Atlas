// The list behind the Downloads page: which files belong together, their size, license, credit and checksum.
// Titles and notes are written here. Everything else is read from the files, REUSE.toml and research/sources.json.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { licenses } from './licenses.mjs';

const table = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
export function crc32(bytes) {
  let c = ~0;
  for (let i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return ((c ^ ~0) >>> 0).toString(16).padStart(8, '0');
}

const scan = (id, title, note, glyph = 'scan') => ({ id: 'scan-' + id.split('-')[0], title, note, glyph, paths: ['data/scan/' + id + '*'], sources: ['human-organ-atlas'] });
// Each file in data/ belongs to one item. The app and everything not named here is the last item of the website.
export const groups = [
  {
    id: 'bodies',
    title: 'Whole bodies',
    items: [
      { id: 'z-anatomy', title: 'Whole body in separate parts', note: 'Bones, muscles, vessels, nerves and organs, each one named', glyph: 'body', paths: ['data/body/z-anatomy/**', 'data/catalog/regional.json'], sources: ['z-anatomy'] },
      { id: 'female', title: 'Female body', note: 'Visible Human donor, modelled by HuBMAP', glyph: 'body', paths: ['data/body/female/**', 'data/catalog/body-female.json'], sources: ['hubmap-hra'] },
      { id: 'male', title: 'Male body', note: 'Visible Human donor, modelled by HuBMAP', glyph: 'body', paths: ['data/body/male/**', 'data/catalog/body-male.json'], sources: ['hubmap-hra'] },
      { id: 'bodyparts3d', title: 'BodyParts3D body', note: 'A separate model from Japan', glyph: 'body', paths: ['data/body/bp3d/**', 'data/catalog/body-bp3d.json', 'data/catalog/bp3d-files.json'], sources: ['bodyparts3d'] },
    ],
  },
  {
    id: 'organs',
    title: 'Organs',
    items: [
      { id: 'sio', title: 'Organs with recorded tissue', note: 'Shapes, frozen tissue colors and CT of one male donor', glyph: 'heartOrgan', paths: ['data/specimens/sio-*', 'data/specimens/README.md', 'data/textures/**', 'data/dissection/**', 'data/catalog/specimens.json', 'data/catalog/textures.json', 'data/catalog/dissection.json'], sources: ['sio'] },
      { id: 'heart-model', title: 'Heart chambers, valves and flow', note: 'A four-chamber heart from CT and measured mitral valves', glyph: 'heartOrgan', paths: ['data/specimens/ct-heart.glb', 'data/specimens/mitral-*', 'data/specimens/flow.json'], sources: ['kcl-heart', 'mitral', 'hcm-flow'] },
      { id: 'eye-model', title: 'Optical eye model', note: 'Seventeen settings of the lens and a photograph of an iris', glyph: 'iris', paths: ['data/eye/**', 'data/catalog/eye.json', 'data/catalog/pupil.json'], sources: ['gka-eye', 'ylem-iris', 'meyelens'] },
    ],
  },
  {
    id: 'scans',
    title: 'Scans',
    items: [
      scan('brain-ladaf', 'Brain scan', 'Synchrotron scan of a whole organ', 'brain'),
      scan('heart-s', 'Heart scan', 'Synchrotron scan of a whole organ', 'heartOrgan'),
      scan('lung-ladaf', 'Right lung scan', 'Synchrotron scan of a whole organ', 'lung'),
      scan('liver-ladaf', 'Liver scan', 'Synchrotron scan of a whole organ'),
      scan('spleen-ladaf', 'Spleen scan', 'Synchrotron scan of a whole organ'),
      scan('testis-ladaf', 'Testis scan', 'Synchrotron scan of a whole organ'),
      scan('uterus-aumc', 'Uterus scan', 'Synchrotron scan of a whole organ'),
      scan('placenta-mr', 'Placenta scan', 'Synchrotron scan of a whole organ'),
      scan('eye-ladaf', 'Left eye scan', 'Synchrotron scan of a whole organ', 'iris'),
      scan('kidney-s', 'Kidney scan', 'The whole kidney and one region up close'),
      { id: 'torso', title: 'Torso CT with labels', note: 'One CT and a model of every labelled region', glyph: 'torso', paths: ['data/ct-atlas/**', 'data/catalog/ct-atlas.json'], sources: ['totalsegmentator'] },
      { id: 'brain-mri', title: 'Brain MRI with labels', note: 'One MRI and a model of every labelled region', glyph: 'brain', paths: ['data/brain-mri/**', 'data/catalog/brain-mri.json'], sources: ['chuv-brain'] },
      { id: 'spine-mri', title: 'Lower backs, MRI', note: 'Twelve patients with outlined and graded discs', glyph: 'bone', paths: ['data/organ-pages/spine-*', 'data/catalog/bend-course.json'], sources: ['spider', 'bend-course'] },
      { id: 'inner-ear', title: 'Inner ears', note: 'Twenty labyrinths as models and one ear in two scanners', glyph: 'scan', paths: ['data/organ-pages/ear*'], sources: ['inner-ear'] },
      { id: 'eye-drawn', title: 'Drawn eye', note: 'A left eye with its muscles, and labels for the cuts', glyph: 'iris', paths: ['data/organ-pages/eye*'], sources: ['hubmap-hra'] },
      { id: 'body-ct', title: 'Head-to-foot CT, overview', note: 'Both donors at 2 mm and 4 mm', glyph: 'sections', paths: ['data/sections/[fm]-[24]mm.gz', 'data/sections/*-sources.json', 'data/sections/README.md', 'data/catalog/sections.json'], sources: ['visible-human-ct'] },
      { id: 'body-ct-female', title: 'Head-to-foot CT, female, every slice', note: 'Original resolution. Add the overview for the list of slices', glyph: 'sections', paths: ['data/sections/f-[0-9][0-9][0-9][0-9].gz'], sources: ['visible-human-ct'] },
      { id: 'body-ct-male', title: 'Head-to-foot CT, male, every slice', note: 'Original resolution. Add the overview for the list of slices', glyph: 'sections', paths: ['data/sections/m-[0-9][0-9][0-9][0-9].gz'], sources: ['visible-human-ct'] },
    ],
  },
  {
    id: 'motion',
    title: 'Motion',
    items: [
      { id: 'heartbeat', title: 'Beating heart', note: 'Ten phases as models, with CT planes', glyph: 'heartOrgan', paths: ['data/specimens/beat-*', 'data/cardiac-sections/**', 'data/catalog/cardiac-sections.json'], sources: ['duke-heart'] },
      { id: 'atrium', title: 'Left atrium, MRI', note: 'Twenty phases of one heartbeat', glyph: 'heartOrgan', paths: ['data/cine-heart/**', 'data/catalog/cine-heart.json'], sources: ['cine-heart'] },
      { id: 'heart-films', title: 'Fifteen healthy hearts, MRI', note: 'Films and outlines of 15 volunteers at rest and during exercise', glyph: 'heartOrgan', paths: ['data/heart-films/**', 'data/catalog/heart-films.json'], sources: ['heart-films'] },
      { id: 'breathing', title: 'Breathing lungs, MRI', note: 'Eleven states as models', glyph: 'lung', paths: ['data/respiration/**', 'data/catalog/respiration.json'], sources: ['psi-lungs'] },
      { id: 'breathing-ct', title: 'Breathing chest, CT', note: 'Ten states with CT planes', glyph: 'lung', paths: ['data/breath-images/**', 'data/catalog/breath-images.json'], sources: ['tcia-4d-lung'] },
      { id: 'blood-flow', title: 'Blood flow', note: 'Measured blood speed', glyph: 'flow', paths: ['data/flow/**', 'data/catalog/flow.json'], sources: ['inlet-flow', 'cmr-flow'] },
      { id: 'shoulder', title: 'Shoulder', note: 'Bones and their recorded positions', glyph: 'bone', paths: ['data/shoulder/**', 'data/catalog/shoulder.json'], sources: ['shoulder-biplane'] },
      { id: 'gait', title: 'Walking, running and squatting', note: 'Bones, positions and forces', glyph: 'gait', paths: ['data/gait/**', 'data/running/**', 'data/squat/**', 'data/catalog/gait.json', 'data/catalog/running.json', 'data/catalog/squat.json'], sources: ['opensim-walk', 'opensim-run', 'opencap-squat'] },
      { id: 'muscle-signals', title: 'Muscle signals', note: 'Thirteen leg muscles of 215 people, walking and running', glyph: 'gait', paths: ['data/organ-pages/walking-muscles.gz'], sources: ['walking-emg'] },
      { id: 'heart-rhythms', title: 'Heart rhythms', note: 'Ten ECG recordings with their reports', glyph: 'heartOrgan', paths: ['data/organ-pages/ecg-rhythms.gz'], sources: ['ptb-xl-rhythms'] },
      { id: 'films', title: 'Films from inside the body', note: 'Vocal folds, an airway and a beating heart', glyph: 'voice', paths: ['data/voice/**', 'data/airway/**', 'data/scope-heart/**', 'data/catalog/voice.json', 'data/catalog/airway.json', 'data/catalog/scope-heart.json'], sources: ['openhsv', 'airway', 'scope-heart'] },
    ],
  },
  {
    id: 'small',
    title: 'Tissue, molecules and tables',
    items: [
      { id: 'tissue', title: 'Tissue units', note: 'Reviewed drawings of the smallest working units', glyph: 'tissue', paths: ['data/tissue/**', 'data/catalog/tissue.json', 'data/catalog/cells.json', 'data/catalog/markers.json'], sources: ['hubmap-hra', 'hra-asctb'] },
      { id: 'slices', title: 'Slices, stained tissue and ECG', note: 'CT, MRI, electron microscopy, slides and a heart recording', glyph: 'microscope', paths: ['data/field/**', 'data/catalog/field.json'], sources: ['ts-ct-v2', 'la5c', 'openorganelle', 'hpa-tissue', 'npod-figure', 'ptb-xl'] },
      { id: 'muscle-fibre', title: 'Muscle fibre and cancer cell', note: 'Electron microscope recordings with outlined parts', glyph: 'microscope', paths: ['data/organ-pages/muscle-*', 'data/organ-pages/cell*'], sources: ['muscle-fibsem', 'hela-cell'] },
      { id: 'molecules', title: 'Molecules', note: 'Atoms of eleven protein structures and one piece of DNA', glyph: 'molecule', paths: ['data/molecule/**', 'data/catalog/molecules.json', 'data/catalog/molecule-files.json'], sources: ['rcsb-pdb'] },
      { id: 'tables', title: 'Anatomical tables', note: 'Parts, nerves, cell types and markers', glyph: 'reference', paths: ['data/reference/**', 'data/catalog/reference.json', 'data/catalog/hra-sources.json', 'data/catalog/organs.json', 'data/catalog/terms.json'], sources: ['hra-asctb', 'uberon', 'cell-ontology'] },
    ],
  },
];
// Every download holds these, so credit and licenses travel with the files.
const always = ['ATTRIBUTION.md', 'NOTICE', 'data/PROVENANCE.md'];
const app = { id: 'app', title: 'The atlas itself', note: 'Pages, lists and pictures. Needed to use the atlas without internet', glyph: 'offline' };
// What the pages ask for besides data/.
const pages = /^(index\.html|LICENSE|LICENSES\/.*|app\/.*|research\/.*)$/;

// Triangles of a GLB file, from the counts in its header
function triangles(file) {
  const bytes = fs.readFileSync(file),
    json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  return (json.meshes || []).flatMap((m) => m.primitives).reduce((n, p) => n + ((p.mode ?? 4) === 4 ? json.accessors[p.indices ?? p.attributes.POSITION].count / 3 : 0), 0);
}
const matcher = (p) => new RegExp('^' + p.split(/(\*\*|\*|\[[^\]]+\])/).map((x) => (x === '**' ? '.*' : x === '*' ? '[^/]*' : x[0] === '[' ? x : x.replace(/[.+?^${}()|\\]/g, '\\$&'))).join('') + '$');
const kinds = [
  [/\.glb$/, '3D models'],
  [/\.(gz|bin|u8)$/, 'Volumes and values'],
  [/\.(webp|jpg|png|svg)$/, 'Pictures'],
  [/\.mp4$/, 'Films'],
  [/\.pdb$/, 'Atom positions'],
];

// `from` is the folder that holds the files. With `site` the pages of the app are an item too.
export function listDownloads(root, { from = root, site = false, slabs } = {}) {
  const { licenseOf } = licenses(root);
  const sources = new Map(JSON.parse(fs.readFileSync(path.join(root, 'research/sources.json'), 'utf8')).sources.map((s) => [s.id, s]));
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, maxBuffer: 1e8 })
    .toString()
    .split('\0')
    .filter((f) => f && f !== 'data/catalog/downloads.json' && fs.existsSync(path.join(root, f)));
  const entry = (file) => {
    // The website asks the repository for the CT slabs, so its own folder does not hold them.
    const at = [path.join(from, file), path.join(root, file)].find((f) => fs.existsSync(f)),
      bytes = fs.readFileSync(at);
    return [file, bytes.length, crc32(bytes)];
  };
  const left = new Set(files.filter((f) => f.startsWith('data/') && !always.includes(f)));
  const named = new Set();
  const describe = ({ id, title, note, glyph, sources: from = [] }, names) => {
    const list = names.map(entry),
      // Catalogs describe the files. Only those with pupil sizes and with the bending back hold measurements of their own.
      spdx = [...new Set(names.filter((f) => !/README\.md$|^data\/catalog\/(?!pupil|bend-course)/.test(f)).flatMap((f) => licenseOf(f).split(' AND ')))].sort();
    return {
      id,
      title,
      note,
      glyph,
      kinds: kinds.filter(([p]) => names.some((f) => p.test(f))).map(([, k]) => k),
      licenses: spdx,
      credits: from.map((s) => {
        const { name, url, license } = sources.get(s);
        return { name, url, license };
      }),
      bytes: list.reduce((n, f) => n + f[1], 0),
      // Simplified copies repeat a model that is counted already. Attachments are areas drawn on its bones.
      triangles: names.filter((f) => /(?<!\.overview|attachments)\.glb$/.test(f)).reduce((n, f) => n + triangles(path.join(root, f)), 0),
      files: list,
    };
  };
  const out = groups.map((g) => ({
    id: g.id,
    title: g.title,
    items: g.items.map((item) => {
      const patterns = item.paths.map(matcher),
        names = files.filter((f) => patterns.some((p) => p.test(f)));
      if (named.has(item.id)) throw Error('Two downloads are called ' + item.id);
      named.add(item.id);
      for (const [i, p] of patterns.entries()) if (!names.some((f) => p.test(f))) throw Error(item.id + ' names a path without files: ' + item.paths[i]);
      for (const f of names) if (!left.delete(f)) throw Error('Two downloads hold ' + f);
      return describe(item, names);
    }),
  }));
  // Large files have to be named above. What is left are the lists and pictures the pages share.
  for (const f of left) if (!/^data\/(README\.md$|catalog\/|previews\/|organ-previews\/|scan-previews\/)/.test(f)) throw Error('No download holds ' + f);
  if (site) out.push({ id: 'app', title: 'The app', items: [describe(app, [...files.filter((f) => pages.test(f)), ...left])] });
  return { version: 1, ...(slabs ? { slabs } : {}), always: always.map(entry), groups: out };
}
