// Cuts small, fixed pieces out of Human Organ Atlas HiP-CT scans (ESRF, CC BY 4.0) and
// writes them as 8-bit volumes the atlas can show without a server.
//
// The scans are public multi-resolution N5 stores (the addresses are the ones the
// Human Organ Atlas dataset pages give to their own viewer). This script reads whole
// 128-voxel blocks of one resolution level, checks each block header, and keeps the
// voxels of a fixed box. Nothing is resampled, smoothed or segmented.
//
// The only change to the values: 16-bit intensities are mapped to 8 bits through the
// display window the Human Organ Atlas page uses for that scan (values outside it are
// clipped; the share clipped is recorded).
//
// Usage: node build-scan.mjs <data dir>
// Needs Node.js 18 or newer and the npm package numcodecs (blosc decoder).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Blosc } from 'numcodecs';

const out = process.argv[2];
if (!out) {
  console.error('Usage: node build-scan.mjs <data dir>');
  process.exit(1);
}
const BUCKET = 'https://storage.googleapis.com/ucl-hip-ct-35a68e99feaae8932b1d44da0358940b/';
const HOA_PAPER = 'https://doi.org/10.1126/sciadv.adz2240';
const DONOR = {
  id: 'S-20-28',
  age: '84 yo',
  sex: 'male',
  medicalInfo: 'died from COVID-19',
  note: 'Donor details as given on the Human Organ Atlas dataset page.',
};
// Each piece: store, resolution level, box origin and size in voxels of that level.
// Origins are multiples of 128 so that only whole blocks are read.
const PIECES = [
  {
    id: 'kidney-s-20-28-whole',
    title: 'Whole kidney, donor S-20-28, 400 µm voxels',
    store: 'S-20-28/kidney/25.0um_complete-organ_bm05/',
    level: 4,
    box: null, // the whole level
    window: [27255, 40416],
    dataset: 'Complete scan at 25.0 um of a kidney of the body donor S-20-28',
    datasetPage: 'https://human-organ-atlas.esrf.fr/datasets/2008212321',
    doi: '10.15151/ESRF-DC-2008212555',
    scanDate: '2021-04-04',
    sample: 'complete kidney from the Hannover Medical School',
    preparation:
      'formalin fixed, progressive transfer to ethanol 70%. Vacuum degassing at each transfer to new ethanol bath, mounted with agar crushed gel at 70% ethanol',
  },
  {
    id: 'kidney-s-20-28-voi04-10um',
    title: 'Zoom VOI-04 of the same kidney, 10 µm voxels, central 2.56 mm cube',
    store: 'S-20-28/kidney/2.5um_VOI-04_bm05/',
    level: 2,
    box: { origin: 'centre', size: [256, 256, 256] },
    window: [11205, 24218],
    dataset: 'Zoom (VOI-04) at 2.5um of the kidney of donor S-20-28, scanned at ESRF on beamline BM05.',
    datasetPage: 'https://human-organ-atlas.esrf.fr/datasets/2191834968',
    doi: '10.15151/ESRF-DC-2191835557',
    scanDate: '2021-07-07',
  },
  {
    id: 'kidney-s-20-28-voi04-2.5um',
    title: 'Zoom VOI-04 of the same kidney, 2.5 µm voxels, central 0.64 mm cube',
    store: 'S-20-28/kidney/2.5um_VOI-04_bm05/',
    level: 0,
    box: { inside: 'kidney-s-20-28-voi04-10um', size: [256, 256, 256] },
    window: [11205, 24218],
    dataset: 'Zoom (VOI-04) at 2.5um of the kidney of donor S-20-28, scanned at ESRF on beamline BM05.',
    datasetPage: 'https://human-organ-atlas.esrf.fr/datasets/2191834968',
    doi: '10.15151/ESRF-DC-2191835557',
    scanDate: '2021-07-07',
  },
];
// The registration the Human Organ Atlas page gives its own viewer for showing the
// whole-organ scan in the space of VOI-04. Recorded as published; the atlas does not
// use it (its convention was not verified), so no location box is drawn on the whole scan.
const PUBLISHED_TRANSFORM = {
  from: 'S-20-28/kidney/25.0um_complete-organ_bm05/',
  toSpaceOf: 'S-20-28/kidney/2.5um_VOI-04_bm05/',
  outputDimensionsMetres: [0.0000025, 0.0000025, 0.0000025],
  matrix: [
    [0.9755333389905975, 0.2198464085106871, 0, -13847.887735288517],
    [-0.2198464085106871, 0.9755333389905975, 0, 3736.2582967636],
    [0, 0, 0.9999988694079569, -14336.646002444933],
  ],
  readFrom: 'viewer link on https://human-organ-atlas.esrf.fr/datasets/2191834968 (2026-12-18)',
  usedByAtlas: false,
};

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
async function get(url, optional) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(url);
    if (r.status === 404 && optional) return null;
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    if (attempt >= 3) throw new Error(`${r.status} for ${url}`);
    await new Promise((res) => setTimeout(res, 1000 * (attempt + 1)));
  }
}
const blosc = new Blosc();
const done = {};
const scans = [];
fs.mkdirSync(path.join(out, 'scan'), { recursive: true });

for (const p of PIECES) {
  const base = BUCKET + p.store;
  const top = JSON.parse(await get(base + 'attributes.json'));
  const lv = JSON.parse(await get(`${base}s${p.level}/attributes.json`));
  if (lv.dataType !== 'uint16' || lv.compression.type !== 'blosc') throw new Error(`${p.id}: unexpected store format`);
  if (top.units.join() !== 'um,um,um' || top.axes.join() !== 'x,y,z') throw new Error(`${p.id}: unexpected axes or units`);
  const factor = top.downsamplingFactors[p.level];
  const voxel = top.resolution.map((r, i) => r * factor[i]);
  const dims = lv.dimensions;
  const bs = lv.blockSize;
  let origin, size;
  if (!p.box) {
    origin = [0, 0, 0];
    size = dims;
  } else if (p.box.origin === 'centre') {
    size = p.box.size;
    origin = dims.map((d, i) => Math.round((d - size[i]) / 2 / bs[i]) * bs[i]);
  } else {
    // Same store, finer level: the box sits at the centre of the coarser piece.
    const outer = done[p.box.inside];
    const k = outer.factor.map((f, i) => f / factor[i]);
    size = p.box.size;
    origin = outer.origin.map((o, i) => (o + outer.size[i] / 2) * k[i] - size[i] / 2);
    p.within = { piece: outer.id, box: origin.map((o, i) => [o / k[i] - outer.origin[i], (o + size[i]) / k[i] - outer.origin[i]]) };
  }
  origin.forEach((o, i) => {
    if (o % bs[i] || o < 0 || o + size[i] > dims[i]) throw new Error(`${p.id}: box ${origin} + ${size} does not fit level ${dims}`);
  });
  const [nx, ny, nz] = size;
  const vol = new Uint8Array(nx * ny * nz);
  const [lo, hi] = p.window;
  let below = 0, above = 0, min = 65535, max = 0, missing = 0, compressed = 0;
  const blocks = [];
  const hash = crypto.createHash('sha256');
  for (let bz = Math.floor(origin[2] / bs[2]); bz * bs[2] < origin[2] + nz; bz++)
    for (let by = Math.floor(origin[1] / bs[1]); by * bs[1] < origin[1] + ny; by++)
      for (let bx = Math.floor(origin[0] / bs[0]); bx * bs[0] < origin[0] + nx; bx++) {
        const rel = `s${p.level}/${bx}/${by}/${bz}`;
        const raw = await get(base + rel, true);
        if (!raw) {
          missing++; // an absent block means all zero in N5
          continue;
        }
        compressed += raw.length;
        hash.update(rel).update(raw);
        if (raw.readUInt16BE(0) !== 0 || raw.readUInt16BE(2) !== 3) throw new Error(`${p.id} ${rel}: unexpected block header`);
        const b = [raw.readUInt32BE(4), raw.readUInt32BE(8), raw.readUInt32BE(12)];
        const data = Buffer.from(await blosc.decode(raw.subarray(16)));
        if (data.length !== b[0] * b[1] * b[2] * 2) throw new Error(`${p.id} ${rel}: block holds ${data.length} bytes, header says ${b}`);
        blocks.push(rel);
        for (let z = 0; z < b[2]; z++) {
          const Z = bz * bs[2] + z - origin[2];
          if (Z < 0 || Z >= nz) continue;
          for (let y = 0; y < b[1]; y++) {
            const Y = by * bs[1] + y - origin[1];
            if (Y < 0 || Y >= ny) continue;
            let src = (z * b[1] + y) * b[0] * 2;
            let dst = (Z * ny + Y) * nx + bx * bs[0] - origin[0];
            for (let x = 0; x < b[0]; x++, src += 2, dst++) {
              const X = bx * bs[0] + x - origin[0];
              if (X < 0 || X >= nx) continue;
              const v = data.readUInt16BE(src);
              if (v < min) min = v;
              if (v > max) max = v;
              if (v < lo) below++;
              else if (v > hi) above++;
              vol[dst] = v <= lo ? 0 : v >= hi ? 255 : Math.round(((v - lo) / (hi - lo)) * 255);
            }
          }
        }
      }
  const file = `scan/${p.id}.u8`;
  fs.writeFileSync(path.join(out, file), vol);
  done[p.id] = { id: p.id, origin, size, factor };
  scans.push({
    id: p.id,
    title: p.title,
    kind: 'measured',
    method: 'Hierarchical Phase-Contrast Tomography (HiP-CT), beamline BM05, ESRF',
    organ: 'kidney',
    organId: 'UBERON:0002113',
    donor: DONOR,
    sample: p.sample,
    preparation: p.preparation,
    scanDate: p.scanDate,
    dataset: p.dataset,
    datasetPage: p.datasetPage,
    doi: p.doi,
    license: 'CC BY 4.0',
    cite: `Publications using this data must cite the DOI ${p.doi}. The Human Organ Atlas also encourages citing ${HOA_PAPER}.`,
    store: 'n5://gs://ucl-hip-ct-35a68e99feaae8932b1d44da0358940b/' + p.store,
    level: p.level,
    levelDimensions: dims,
    fullDimensions: JSON.parse(await get(`${base}s0/attributes.json`)).dimensions,
    origin,
    size,
    voxelMicrometres: voxel,
    axes: top.axes,
    order: 'x fastest, then y, then z',
    file,
    bytes: vol.length,
    sha256: sha(vol),
    window: p.window,
    windowFrom: 'display range in the viewer link on the dataset page',
    sourceRange: [min, max],
    clippedLow: +(below / vol.length).toFixed(4),
    clippedHigh: +(above / vol.length).toFixed(4),
    sourceBlocks: blocks.length,
    sourceBlocksMissing: missing,
    sourceBytes: compressed,
    sourceSha256: hash.digest('hex'),
    within: p.within,
  });
  console.log(`${p.id}: ${size.join(' x ')} voxels of ${voxel.join(' x ')} µm, ${blocks.length} blocks (${missing} absent), source values ${min}..${max}, clipped ${(100 * below / vol.length).toFixed(1)}% low ${(100 * above / vol.length).toFixed(1)}% high`);
}
fs.mkdirSync(path.join(out, 'catalog'), { recursive: true });
fs.writeFileSync(
  path.join(out, 'catalog', 'scans.json'),
  JSON.stringify({ source: 'Human Organ Atlas (ESRF), read ' + new Date().toISOString().slice(0, 10), paper: HOA_PAPER, publishedTransform: PUBLISHED_TRANSFORM, scans }, null, 1) + '\n',
);
