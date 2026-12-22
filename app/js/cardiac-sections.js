// Original segmentation labels only. PROMISE CT intensities are not present in this release.
import { readVolume, sectionController, unpack } from './specimen-textures.js';

let catalog;
function stableBounds(frames) {
  return new Map(
    frames[0].parts.map(({ key }) => {
      const boxes = frames.map((f) => f.parts.find((p) => p.key === key));
      const [s0, r0, c0] = [0, 1, 2].map((i) => Math.min(...boxes.map((b) => b.origin[i])));
      const [slices, rows, cols] = [s0, r0, c0].map(
        (start, i) => Math.max(...boxes.map((b) => b.origin[i] + b.size[i])) - start,
      );
      return [key, { s0, r0, c0, slices, rows, cols }];
    }),
  );
}

export async function cardiacSections(item, index, meshes, signal) {
  if (item.source !== 'duke-heart' || item.model !== 'beat') return null;
  if (!catalog) {
    const url = new URL('../../data/catalog/cardiac-sections.json', import.meta.url);
    const response = await fetch(url, { signal });
    if (!response.ok) throw Error('Cardiac section index unavailable.');
    catalog = await response.json();
  }
  const frame = item.frames[index];
  const entry = catalog.frames[index];
  if (
    catalog.format !== 'duke-label-1' ||
    !entry ||
    entry.phase !== frame.phase ||
    entry.inputSha256 !== frame.inputSha256 ||
    ![entry.geometrySha256, entry.nativeGeometrySha256].includes(frame.sha256)
  )
    throw Error('Cardiac labels and geometry versions differ.');
  // NIfTI (i,j,k) maps to display X,Z,Y. Both surface resolutions use the
  // phase-zero origin. Section colours follow the current identification palette.
  const a = catalog.displayMm;
  const grid = {
    shape: catalog.shape,
    frameBounds: stableBounds(catalog.frames),
    zero: { x: a[0][3], y: a[1][3], z: a[2][3] },
    step: { x: a[0][0], y: a[1][2], z: a[2][1] },
  };
  const pieces = await readVolume(item, entry, grid, signal, false);
  return sectionController(meshes, pieces, grid, signal, entry.phase);
}

// Gated intensity volumes are independent of both the Duke labels and SIO.
// No correspondence across phases or interpolation of an intervening mesh.
export async function scanSections(item, index, meshes, signal) {
  const f = item.frames?.[index] ?? item;
  const grid = {
    ...item.grid,
    scan: ['cine-heart', 'brain-mri'].includes(item.model) ? 'MRI' : 'CT',
    frameBounds: item.frames ? stableBounds(item.frames.map((frame) => frame.sections)) : undefined,
  };
  const [pieces, context] = await Promise.all([
    readVolume(item, f.sections, grid, signal, 'gray'),
    f.image ? unpack(f.image, signal) : null,
  ]);
  for (const m of meshes) {
    const c = m.geometry.getAttribute('color');
    if (!c || c.count !== m.geometry.getAttribute('position').count)
      throw Error('Missing scan intensities for ' + m.userData.key);
  }
  if (context) {
    const shape = f.image.shape ?? grid.shape;
    if (context.byteLength !== shape.reduce((a, b) => a * b)) throw Error('Unmatched scan context.');
    const pixels = new Uint8Array(context);
    grid.context = {
      values: item.imageGray ? pixels.map((i) => item.imageGray[i]) : pixels,
      shape,
      maskedOnly: !!f.image.maskedOnly,
      origin: f.image.origin ?? [0, 0, 0],
      stride: f.image.stride ?? [1, 1, 1],
    };
  }
  return sectionController(meshes, pieces, grid, signal, f.phase ?? false);
}
