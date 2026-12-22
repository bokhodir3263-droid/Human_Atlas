// Choose a starting section for every photographed VOXEL-MAN model.
// Rule: of the whole-number cut positions from 35 to 70 percent along each display axis,
// take the plane that crosses the most labelled voxels of that model. The range keeps at
// least a third of the organ in view behind the cut. Ties keep the lower position, then
// the axis order z, y, x. The choice has no anatomical meaning. It avoids an empty cut.
// Also records the share of flat blue samples in each model. Several hollow organs hold them.
//
// Usage: node pipeline/build-interiors.mjs [--check]
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const data = new URL('../data/', import.meta.url);
const read = (path) => readFileSync(new URL(path, data));
const sha = (b) => createHash('sha256').update(b).digest('hex');
const bytes = read('catalog/textures.json');
const catalog = JSON.parse(bytes);
const titles = new Map(JSON.parse(read('catalog/specimens.json')).models.map((m) => [m.id, m.title]));
const [, ROWS, COLS] = catalog.shape;
export const RANGE = [35, 70];

// Soft organs open on their recorded section. Bones, cartilage, discs, muscles, vessels
// and skin keep opening on the outer surface.
export const openInside = [
  'sio-ampulla',
  'sio-bronchi',
  'sio-caecum',
  'sio-colon',
  'sio-corpus-cavernosum-penis',
  'sio-corpus-spongiosum-penis',
  'sio-cystic-duct',
  'sio-duodenum-retroperitoneal-part',
  'sio-gallbladder',
  'sio-grey-matter',
  'sio-heart-and-pericardium',
  'sio-larynx',
  'sio-left-kidney',
  'sio-liver',
  'sio-lungs',
  'sio-pancreas',
  'sio-penis',
  'sio-prostate',
  'sio-rectum',
  'sio-right-kidney',
  'sio-scrotum',
  'sio-seminal-gland',
  'sio-small-intestine',
  'sio-spleen',
  'sio-stomach',
  'sio-testis',
  'sio-thyroid-gland',
  'sio-trachea',
  'sio-urinary-bladder',
  'sio-white-matter',
];

// Labelled voxels on every plane of the three axes, in source grid indices.
export function planeCounts(entry) {
  const raw = gunzipSync(read(entry.file));
  assert.equal(sha(read(entry.file)), entry.sha256);
  const counts = { x: new Uint32Array(COLS), y: new Uint32Array(catalog.shape[0]), z: new Uint32Array(ROWS) };
  let offset = 0;
  for (const { runs, voxels } of entry.parts) {
    let n = 0,
      total = 0;
    for (let i = 0; i < runs; i++) {
      n += raw.readUInt32LE(offset + i * 4);
      const length = raw.readUInt16LE(offset + runs * 4 + i * 2);
      const c = n % COLS,
        line = (n / COLS) | 0;
      counts.y[(line / ROWS) | 0] += length;
      counts.z[line % ROWS] += length;
      for (let k = 0; k < length; k++) counts.x[c + k]++;
      total += length;
    }
    assert.equal(total, voxels);
    offset += 6 * runs + 3 * voxels;
  }
  assert.equal(offset, raw.length);
  return counts;
}

// Share of stored samples that are clearly blue: at least 12 levels above red and 40 overall.
// The source assigns these voxels to the organ. Its files read here do not explain them.
export function blueShare(entry) {
  const raw = gunzipSync(read(entry.file));
  let offset = 0,
    blue = 0,
    total = 0;
  for (const { runs, voxels } of entry.parts) {
    const start = offset + 6 * runs;
    let green = 0,
      red = 0,
      other = 0;
    for (let i = start; i < start + voxels; i++) {
      green += raw[i];
      red += raw[i + voxels];
      other += raw[i + 2 * voxels];
      const b = (green + other) & 255;
      if (b > 40 && b > ((green + red) & 255) + 12) blue++;
    }
    total += voxels;
    offset = start + 3 * voxels;
  }
  return blue / total;
}

// The viewer measures a cut from the lower face of the surface box, which lies half a
// voxel outside the outermost labelled centres. Slice numbers run downwards on y.
export function planeAt(axis, cut, first, size) {
  const position = (size * cut) / 100;
  const near = Math.abs(position - Math.round(position));
  if (near < 0.06) return null; // Too close to a voxel face to name one plane.
  return axis === 'y' ? first + size - 1 - Math.floor(position) : first + Math.floor(position);
}

export function choose(entry) {
  const counts = planeCounts(entry);
  let best = null;
  for (const axis of ['z', 'y', 'x']) {
    const used = [...counts[axis].keys()].filter((i) => counts[axis][i]);
    const first = used[0],
      size = used.at(-1) - first + 1;
    for (let cut = RANGE[0]; cut <= RANGE[1]; cut++) {
      const index = planeAt(axis, cut, first, size);
      if (index === null) continue;
      const voxels = counts[axis][index];
      if (!best || voxels > best.voxels) best = { axis, cut, index, voxels };
    }
  }
  return best;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const models = {};
  for (const [id, entry] of Object.entries(catalog.models)) {
    assert(titles.has(id), id);
    const blue = blueShare(entry);
    models[id] = {
      ...choose(entry),
      ...(openInside.includes(id) ? { open: true } : {}),
      // From four percent upward the blue is large enough to be mistaken for tissue.
      ...(blue >= 0.04 ? { blue: +blue.toFixed(3) } : {}),
    };
  }
  for (const id of openInside) assert(models[id], 'Unknown model ' + id);
  const result = {
    method:
      'For each model, the whole-number cut position from 35 to 70 percent that crosses the most labelled voxels on any display axis. A viewing default without anatomical priority.',
    range: RANGE,
    source: 'catalog/textures.json',
    sourceSha256: sha(bytes),
    models,
  };
  const text = JSON.stringify(result) + '\n';
  if (process.argv.includes('--check')) assert.equal(read('catalog/interiors.json').toString(), text, 'Stale starting sections');
  else writeFileSync(new URL('catalog/interiors.json', data), text);
  console.log(Object.keys(models).length + ' starting sections, ' + openInside.length + ' open inside');
}
