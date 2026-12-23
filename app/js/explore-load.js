// Turns the stored scans of the organ pages into one shape: a gray volume, a label volume, surfaces and names.
// Nothing is filled in. A subject without gray values, such as the beating heart, says so.
import { steadyFetch } from './steady-fetch.mjs';
import { volumeOf, unpackLabels, refine, heartFrame, heartPlane, norm, cross, rotate, add } from './volume-plane.mjs';

const DATA = new URL('../../data/', import.meta.url);
const catalogs = new Map();
export function catalog(name) {
  if (!catalogs.has(name)) {
    const wait = steadyFetch(new URL('catalog/' + name + '.json', DATA)).then((r) => {
      if (!r.ok) throw Error('A list of the atlas answered ' + r.status);
      return r.json();
    });
    wait.catch(() => catalogs.delete(name));
    catalogs.set(name, wait);
  }
  return catalogs.get(name);
}

// The last volumes stay in memory, so going back and forth does not load them again.
const kept = new Map(),
  most = 160 * 1024 * 1024;
export async function load(entry, signal) {
  const hit = kept.get(entry.file);
  if (hit) {
    kept.delete(entry.file);
    kept.set(entry.file, hit);
    return hit;
  }
  const r = await steadyFetch(new URL(entry.file, DATA), { signal });
  if (!r.ok) throw Error('A scan file answered ' + r.status);
  let data = new Uint8Array(await r.arrayBuffer());
  // A server may already have unpacked it on the way.
  if (data[0] === 31 && data[1] === 139 && data.length !== entry.rawBytes)
    data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  signal?.throwIfAborted();
  if (data.length !== entry.rawBytes) throw Error('A scan file has an unexpected size');
  if (entry.encoding === 'delta-column-gzip') {
    const width = entry.columns;
    for (let at = 0; at < data.length; at += width) for (let i = at + 1, end = at + width; i < end; i++) data[i] += data[i - 1];
  }
  kept.set(entry.file, data);
  let sum = [...kept.values()].reduce((n, d) => n + d.length, 0);
  for (const [k, d] of kept) {
    if (sum <= most || kept.size < 3) break;
    kept.delete(k);
    sum -= d.length;
  }
  return data;
}
const url = (file) => new URL(file, DATA).href;

const middleOf = (v) => {
  const p = [0, 0, 0];
  v.order.forEach((a, i) => (p[a] = v.zero[i] + ((v.size[i] - 1) / 2) * v.step[i]));
  return p;
};
const spanOf = (v) => {
  const p = [0, 0, 0];
  v.order.forEach((a, i) => (p[a] = Math.abs(v.size[i] * v.step[i])));
  return p;
};

// The three planes of a scan as doctors look at them: from the feet, from the front and from the left side.
const cuts = {
  axial: { title: 'From below', across: [1, 0, 0], down: [0, 0, -1] },
  coronal: { title: 'From the front', across: [1, 0, 0], down: [0, -1, 0] },
  sagittal: { title: 'From the side', across: [0, 0, -1], down: [0, -1, 0] },
};
// A microscope block has no front or left, only its own sides.
const blockCuts = {
  front: { title: 'Front face', across: [1, 0, 0], down: [0, -1, 0] },
  side: { title: 'Side face', across: [0, 0, 1], down: [0, -1, 0] },
  top: { title: 'Top face', across: [1, 0, 0], down: [0, 0, 1] },
};
function planes(volume, views, centre = middleOf(volume), room) {
  const span = room || spanOf(volume),
    reach = (d) => Math.abs(d[0]) * span[0] + Math.abs(d[1]) * span[1] + Math.abs(d[2]) * span[2];
  return Object.entries(views).map(([id, v]) => {
    const normal = cross(v.across, v.down),
      width = reach(v.across),
      height = reach(v.down),
      depth = reach(normal);
    return {
      id,
      title: v.title,
      width,
      height,
      slide: [-depth / 2, depth / 2],
      at({ slide = 0, turn = 0, tilt = 0 }) {
        // Turn swings the cut about its upright, tilt about its level axis. Both keep its middle in place.
        let across = rotate(v.across, v.down, turn),
          n = cross(across, v.down);
        const down = norm(rotate(v.down, across, tilt));
        n = cross(across, down);
        const middle = add(centre, n, slide);
        return { centre: add(middle, down, -height / 2), across: norm(across), down };
      },
    };
  });
}

// ---------------------------------------------------------------- heart
const heartColors = { 1: '#c9493f', 2: '#4b7fb0', 3: '#e08c6c', 4: '#86b9c4', 5: '#8e3d3c' };
const heartNames = { 1: 'Left ventricle', 2: 'Right ventricle', 3: 'Left atrium', 4: 'Right atrium', 5: 'Heart muscle' };
const heartNotes = {
  1: 'Pumps blood into the aorta and to the whole body.',
  2: 'Pumps blood to the lungs.',
  3: 'Receives blood coming back from the lungs.',
  4: 'Receives blood coming back from the body.',
  5: 'The label covers the muscle around the left ventricle. The thinner walls of the other chambers were not outlined.',
};
async function heart(_, signal) {
  const [sections, specimens] = await Promise.all([catalog('cardiac-sections'), catalog('specimens')]);
  const beat = specimens.models.find((m) => m.id === 'beat'),
    m = sections.displayMm;
  const from = [1e9, 1e9, 1e9],
    to = [0, 0, 0];
  for (const f of sections.frames)
    for (const p of f.parts)
      for (let i = 0; i < 3; i++) {
        from[i] = Math.min(from[i], p.origin[i]);
        to[i] = Math.max(to[i], p.origin[i] + p.size[i]);
      }
  const every = 2,
    ready = new Map();
  async function labels(i = 0) {
    if (!ready.has(i)) {
      const f = sections.frames[i],
        data = await load(f, signal);
      const { data: out, size } = unpackLabels(data.buffer, f.parts, sections.shape, { from, to }, every, (p) => p.labels[0]);
      kept.delete(f.file);
      ready.set(
        i,
        volumeOf(
          out,
          size,
          [m[0][3] + from[2] * m[0][0], m[2][3] + from[1] * m[2][1], m[1][3] + from[0] * m[1][2]],
          [every * m[0][0], every * m[2][1], every * m[1][2]],
          ['x', 'z', 'y'],
        ),
      );
    }
    return ready.get(i);
  }
  const first = await labels(0),
    frame = heartFrame(first, { lv: 1, rv: 2, la: 3 });
  const size = { width: 190, height: 170 };
  const view = (id, title, note) => ({
    id,
    title,
    note,
    ...size,
    slide: [-45, 45],
    fan: id === 'short' ? null : 84,
    at: (s) => heartPlane(frame, id, s),
  });
  return {
    title: 'Beating heart',
    unit: 'mm',
    labels,
    gray: null,
    frames: beat.frames.map((f, i) => ({ title: f.phase + '% of the beat', file: url(f.asset), values: f.parts.map((p) => (p.voxels * f.voxelMm3) / 1000), i })),
    frameMs: 100,
    parts: beat.frames[0].parts.map((p) => {
      const k = p.labels[0];
      return { key: p.key, label: k, title: heartNames[k], color: heartColors[k], note: heartNotes[k], faded: 0 };
    }),
    curves: { title: 'Space inside each chamber', unit: 'ml', of: [0, 1, 2, 3], cycle: 'Share of one beat' },
    planes: [
      view('four', 'Four chambers', 'All four chambers at once, seen from the tip of the heart.'),
      view('two', 'Two chambers', 'Only the left atrium and the left ventricle, a quarter turn from the first view.'),
      view('short', 'Short axis', 'Straight across the ventricles. The left one is round, the right one wraps around it.'),
    ],
    look: { yaw: 18, pitch: 8 },
    probe: frame,
    empty: 'Labels only. The gray CT pictures of this heart were not released.',
  };
}

// ---------------------------------------------------------------- torso CT
const chestNames = {
  'lung-upper-lobe-left': ['Left upper lobe', '#6fa3c7'],
  'lung-lower-lobe-left': ['Left lower lobe', '#3f73a3'],
  'lung-upper-lobe-right': ['Right upper lobe', '#e0a45e'],
  'lung-middle-lobe-right': ['Right middle lobe', '#c97a55'],
  'lung-lower-lobe-right': ['Right lower lobe', '#a45546'],
  trachea: ['Windpipe', '#7fae8b'],
  heart: ['Heart', '#c0453f'],
  aorta: ['Aorta', '#d9705c'],
  sternum: ['Breastbone', '#d8cda6'],
  'spinal-cord': ['Spinal cord', '#e3bd4d'],
  sacrum: ['Sacrum', '#b9a578'],
};
const boneShade = (i) => ['#d9c89a', '#b7a06a'][i % 2];
async function torso(keys, signal, { box, views = cuts, look, faded = {}, title, planesAt }) {
  const c = (await catalog('ct-atlas')).models[0],
    [ny, nz, nx] = c.image.shape;
  const zero = [c.grid.zero.x, c.grid.zero.z, c.grid.zero.y],
    step = [c.grid.step.x, c.grid.step.z, c.grid.step.y];
  const listed = c.sections.parts.map((p, i) => ({ ...p, values: p.voxels, at: i }));
  const wanted = keys.map((k) => listed.find((p) => p.key === 'ct-atlas-' + k));
  const parts = wanted.map((p, i) => {
    const key = keys[i],
      part = c.parts.find((x) => x.key === p.key);
    const vertebra = /^vertebrae-(.)(\d+)$/.exec(key),
      rib = /^rib-(left|right)-(\d+)$/.exec(key);
    const [name, color] = vertebra
      ? [vertebra[1].toUpperCase() + vertebra[2], boneShade(i)]
      : rib
        ? [(rib[1] === 'left' ? 'Left' : 'Right') + ' rib ' + rib[2], '#d8cda6']
        : chestNames[key] || [part.title, '#b98d62'];
    return { key: p.key, label: i + 1, title: name, color, ml: part.volumeMl, file: url(part.asset), faded: faded[key] || 0, small: !!rib };
  });
  let labels;
  const volume = (data) => volumeOf(data, [nx, nz, ny], zero, step, ['x', 'z', 'y']);
  const shape = volume(null);
  const centre = middleOf(shape),
    room = spanOf(shape);
  if (box) {
    // The part of the scan the lesson is about, in millimetres of the display
    centre[1] = (box[0] + box[1]) / 2;
    room[1] = box[1] - box[0];
  }
  return {
    title,
    unit: 'mm',
    images: [{ key: 'ct', title: 'CT' }],
    gray: async () => volume(await load(c.image, signal)),
    async labels() {
      if (!labels) {
        const data = await load(c.sections, signal);
        let offset = 0;
        const runs = [];
        for (const p of listed) {
          const i = wanted.indexOf(p);
          if (i >= 0) runs.push({ i, bytes: data.slice(offset, offset + p.runs * 6), runs: p.runs });
          offset += p.runs * 6 + p.values;
        }
        const all = new Uint8Array(runs.reduce((n, r) => n + r.bytes.length, 0));
        let at = 0;
        for (const r of runs) {
          all.set(r.bytes, at);
          at += r.bytes.length;
        }
        labels = volume(unpackLabels(all.buffer, runs, [ny, nz, nx], { from: [0, 0, 0], to: [ny, nz, nx] }, 1, (r) => r.i + 1).data);
      }
      return labels;
    },
    parts,
    planes: planes(shape, views, planesAt || centre, room),
    look: look || { yaw: 12, pitch: 6 },
    info: 'One person. Labels were made with a computer and checked by the authors.',
  };
}
const lobes = ['lung-upper-lobe-right', 'lung-middle-lobe-right', 'lung-lower-lobe-right', 'lung-upper-lobe-left', 'lung-lower-lobe-left'];
const lungs = (_, signal) => torso([...lobes, 'trachea'], signal, { title: 'Lungs on CT', box: [75, 300], look: { yaw: 14, pitch: 4 } });
const ribs = ['left', 'right'].flatMap((s) => [2, 3, 4, 5, 6, 7].map((n) => 'rib-' + s + '-' + n));
const heartWindow = (_, signal) =>
  torso(['heart', 'aorta', ...lobes, 'sternum', ...ribs], signal, {
    title: 'Heart behind the ribs',
    box: [60, 260],
    planesAt: [0, 152, 0],
    faded: Object.fromEntries(lobes.map((k) => [k, 0.22])),
  });
const levels = ['c7', ...Array.from({ length: 12 }, (_, i) => 't' + (i + 1)), 'l1', 'l2', 'l3', 'l4', 'l5'].map((k) => 'vertebrae-' + k);
const column = (_, signal) => torso([...levels, 'sacrum', 'spinal-cord'], signal, { title: 'Spine on CT', look: { yaw: 62, pitch: 4 }, planesAt: [3, -9, -50] });

// ---------------------------------------------------------------- lung tumour while breathing
const tumourNames = {
  tumor: ['Tumour', '#d2691e', 'Outlined by a radiation oncologist to plan treatment.'],
  left: ['Left lung', '#6fa3c7'],
  right: ['Right lung', '#a9786a'],
  heart: ['Heart', '#c0453f'],
  trachea: ['Windpipe', '#7fae8b'],
  esophagus: ['Gullet', '#c8a24e'],
};
async function tumour(_, signal) {
  const m = (await catalog('breath-images')).models[0],
    g = m.grid,
    [ny, nz, nx] = g.shape;
  const parts = m.frames[0].parts.map((p, i) => {
    const short = p.key.replace('ct-breath-', ''),
      [title, color, note] = tumourNames[short];
    return { key: p.key, short, label: i + 1, title, color, note, faded: /left|right/.test(short) ? 0.24 : 0 };
  });
  // The scan around the organs is stored on every third row and column, the organs on every one.
  // Both are brought to every second one.
  const c = m.frames[0].image,
    from = c.origin,
    to = from.map((n, i) => n + c.shape[i] * c.stride[i]),
    every = [1, 2, 2],
    size = [Math.ceil((to[2] - from[2]) / 2), Math.ceil((to[1] - from[1]) / 2), c.shape[0]];
  const volume = (data) =>
    volumeOf(data, size, [g.zero.x + from[2] * g.step.x, g.zero.z + from[1] * g.step.z, g.zero.y + from[0] * g.step.y], [2 * g.step.x, 2 * g.step.z, g.step.y], ['x', 'z', 'y']);
  const shape = volume(null),
    ready = new Map();
  function frame(i) {
    if (!ready.has(i)) {
      const f = m.frames[i];
      const wait = Promise.all([load(f.image, signal), load(f.sections, signal)]).then(([around, data]) => {
        const gray = refine(around, c.shape, 2 / 3, [size[1], size[0]]);
        const { data: out } = unpackLabels(data.buffer, f.sections.parts.map((p) => ({ ...p, values: p.voxels })), [ny, nz, nx], { from, to }, every, (p) => parts.findIndex((x) => x.key === p.key) + 1, gray);
        kept.delete(f.image.file);
        kept.delete(f.sections.file);
        return { gray: volume(gray), labels: volume(out) };
      });
      wait.catch(() => ready.delete(i));
      ready.set(i, wait);
    }
    return ready.get(i);
  }
  return {
    title: 'Chest while breathing',
    unit: 'mm',
    images: [{ key: 'ct', title: 'CT' }],
    gray: async (_, i = 0) => (await frame(i)).gray,
    labels: async (i = 0) => (await frame(i)).labels,
    parts,
    frames: m.frames.map((f, i) => ({ title: f.percent + '% of the breath', file: url(f.asset), values: f.parts.map((p) => p.volumeMl), i })),
    frameMs: m.frameMs,
    curves: { title: 'Volume of both lungs', unit: 'ml', sum: [0, 1], cycle: 'One breath' },
    planes: planes(shape, cuts),
    seek: 'ct-breath-tumor',
    look: { yaw: 14, pitch: 6 },
  };
}

// ---------------------------------------------------------------- lower back MRI
const ordinal = ['', 'Lowest', '2nd', '3rd', '4th', '5th', '6th', '7th'];
const usual = { vertebra: ['', 'L5', 'L4', 'L3', 'L2', 'L1', 'T12', 'T11'], disc: ['', 'L5/S1', 'L4/L5', 'L3/L4', 'L2/L3', 'L1/L2', 'T12/L1', 'T11/T12'] };
export const spinePart = (p) =>
  p.kind === 'canal' ? 'Spinal canal' : ordinal[p.level] + (p.kind === 'disc' ? ' disc' : ' vertebra');
export const usualName = (p) => (p.level ? usual[p.kind][p.level] : '');
export const spineCases = async () => (await catalog('organ-pages')).spine.cases;
const spineCuts = { sagittal: cuts.sagittal, coronal: cuts.coronal, axial: cuts.axial };
async function spine(id, signal) {
  const cases = await spineCases(),
    c = cases.find((x) => x.patient === id) || cases.find((x) => x.patient === '175');
  const volume = (data) => volumeOf(data, c.size, c.zero, c.step, c.axes);
  const entry = (e) => ({ ...e, columns: c.size[0] });
  const shape = volume(null);
  return {
    id: c.patient,
    title: 'Patient ' + c.patient,
    unit: 'mm',
    case: c,
    images: c.images.map((x) => ({ key: x.key, title: x.key === 't2' ? 'T2 · fluid is bright' : 'T1 · fat is bright' })),
    gray: async (key) => volume(await load(entry(c.images.find((x) => x.key === key) || c.images[0]), signal)),
    labels: async () => volume(await load(c.labels, signal)),
    glb: url(c.glb),
    parts: c.parts.map((p) => ({
      ...p,
      title: spinePart(p),
      usual: usualName(p),
      ml: p.mm3 / 1000,
      color: p.kind === 'canal' ? '#e3bd4d' : p.kind === 'disc' ? (p.grades?.['disc-herniation'] ? '#c4541b' : '#5d9cb8') : boneShade(p.level),
    })),
    planes: planes(shape, spineCuts),
    planesAt: (centre, room) => planes(shape, spineCuts, centre, room),
    look: { yaw: 58, pitch: 6 },
    choices: cases.map((x) => [x.patient, 'Patient ' + x.patient + (x.parts.some((p) => p.grades?.['disc-herniation']) ? ' · herniated disc' : x.parts.every((p) => !p.grades || p.grades.pfirrman === 1) ? ' · healthy discs' : '')]),
  };
}

// ---------------------------------------------------------------- inner ear
export const landmarks = { RW: 'Round window', OW: 'Oval window', A: 'Tip of the cochlea', C: 'Centre of the first turn', V: 'Vestibule' };
async function ear(id, signal) {
  const { case: c } = (await catalog('organ-pages')).ear;
  const image = (key) => c.images.find((x) => x.key === key) || c.images[0];
  const fine = image('micro'),
    shape = volumeOf(null, fine.size, fine.zero, fine.step, fine.axes);
  const which = id === 'clinical' ? 'clinical' : 'micro';
  return {
    id: which,
    title: which === 'micro' ? 'Micro-CT · 0.06 mm' : 'Hospital CT · 0.16 × 0.16 × 0.2 mm',
    unit: 'mm',
    images: [
      { key: 'micro', title: 'Micro-CT · 0.06 mm' },
      { key: 'clinical', title: 'Hospital CT · 0.2 mm' },
    ],
    image: which,
    gray: async (key) => {
      const x = image(key || which);
      return volumeOf(await load({ ...x, columns: x.size[0] }, signal), x.size, x.zero, x.step, x.axes);
    },
    labels: async () => volumeOf(await load(c.labels, signal), fine.size, fine.zero, fine.step, fine.axes),
    glb: url(c.glb),
    parts: [{ key: 'micro', label: 1, title: 'Bony labyrinth', color: '#c9a24a', note: 'The hollow in the bone, filled with fluid in life. A surface drawn from the micro-CT.' }],
    marks: Object.entries(c.marks).map(([k, at]) => ({ key: k, title: landmarks[k], at })),
    planes: planes(shape, cuts),
    look: { yaw: -40, pitch: 12 },
  };
}

// ---------------------------------------------------------------- muscle fibre
async function muscle(id, signal) {
  const { cases } = (await catalog('organ-pages')).muscle,
    c = cases.find((x) => x.sample === id) || cases[0];
  const volume = (data) => volumeOf(data, c.size, c.zero, c.step, c.axes);
  return {
    id: c.sample,
    title: 'Sample ' + c.sample.replace('_', ' '),
    unit: 'µm',
    images: [{ key: 'em', title: 'Electron microscope' }],
    gray: async () => volume(await load({ ...c.images[0], columns: c.size[0] }, signal)),
    labels: async () => volume(await load(c.labels, signal)),
    glb: url(c.glb),
    parts: c.parts.map((p) => ({
      ...p,
      title: p.key === 'mitochondria' ? 'Mitochondria' : 'Z-discs',
      one: p.key === 'mitochondria' ? 'a mitochondrion' : 'a Z-disc',
      color: p.key === 'mitochondria' ? '#c4632c' : '#4b8f86',
      note: p.key === 'mitochondria' ? 'Supply the energy for contraction.' : 'Mark the ends of each contracting unit.',
    })),
    planes: planes(volume(null), blockCuts),
    look: { yaw: 28, pitch: 18 },
    choices: cases.map((x) => [x.sample, 'Sample ' + x.sample.replace('_', ' ')]),
  };
}

// ---------------------------------------------------------------- a whole cell
const cellParts = {
  membrane: ['Outer membrane', '#9db4ad', 0.12],
  nucleus: ['Nucleus', '#7d6aa8', 0.5],
  mitochondria: ['Mitochondria', '#c4632c'],
  er: ['Endoplasmic reticulum', '#4b8f86', 0.35],
  golgi: ['Golgi apparatus', '#d3a53b'],
  lysosomes: ['Lysosomes', '#b03f5a'],
  endosomes: ['Endosomes', '#5d86b8'],
  droplets: ['Fat droplets', '#e6d98c'],
};
async function cell() {
  const { cell: c } = await catalog('organ-pages');
  return {
    title: 'HeLa cell',
    unit: 'µm',
    glb: url(c.glb),
    parts: c.parts.map((p) => ({ ...p, title: cellParts[p.key][0], color: cellParts[p.key][1], faded: cellParts[p.key][2] || 0 })),
    planes: [],
    section: { ...c.section, file: url(c.section.file) },
    look: { yaw: 0, pitch: 62 },
    info: 'The recording is ' + c.size.join(' × ') + ' µm. The bottom of the cell lies flat on glass.',
  };
}

const makers = { heart, lungs, 'heart-window': heartWindow, column, tumour, spine, ear, muscle, cell };
export const subject = (name, id, signal) => makers[name](id, signal);
