// Display X, Y, Z are columns, slices, rows. Packed arrays use slice, row, column.
export const sioGrid = {
  shape: [774, 330, 573],
  zero: { x: -286, y: 387, z: -165 },
  step: { x: 1, y: -1, z: 1 },
};
export const probeGrid = (item) =>
  item.source === 'sio'
    ? sioGrid
    : ['ct-atlas', 'brain-mri', 'cine-heart', 'ct-breath'].includes(item.model)
      ? item.grid
      : null;
export const dimensions = ([y, z, x]) => ({ x, y, z });
const axes = ['x', 'y', 'z'];
export const indices = (p) => axes.map((a) => p[a]).join(',');
export function parseVoxel(str, shape) {
  if (!shape || typeof str !== 'string' || !/^\d{1,3},\d{1,3},\d{1,3}$/.test(str)) return null;
  const [x, y, z] = str.split(',').map(Number),
    size = dimensions(shape);
  return x < size.x && y < size.y && z < size.z ? { x, y, z } : null;
}

export function fromPlane(slice, u, v) {
  const {
    axis,
    index,
    rect: { c0, s0, r0, cols, slices, rows },
    sUp,
  } = slice;
  const pixel = (t, len) => Math.max(0, Math.min(len - 1, Math.floor(t * len)));
  return {
    x: axis === 'x' ? index : c0 + pixel(u, cols),
    y: axis === 'y' ? index : s0 + (sUp ? slices - 1 - pixel(v, slices) : pixel(v, slices)),
    z: axis === 'z' ? index : r0 + (axis === 'x' ? rows - 1 - pixel(u, rows) : pixel(v, rows)),
  };
}
export function project(slice, p) {
  const {
    axis,
    rect: { c0, s0, r0, cols, slices, rows },
    sUp,
  } = slice;
  const u = (p.x - c0 + 0.5) / cols,
    v = (p.y - s0 + 0.5) / slices,
    w = (p.z - r0 + 0.5) / rows;
  return [axis === 'x' ? 1 - w : u, axis === 'y' ? w : sUp ? 1 - v : v];
}
export function distanceMm(p, q, grid) {
  return Math.hypot(...axes.map((k) => (p[k] - q[k]) * grid.step[k]));
}
function contextGray(grid, p) {
  const ctx = grid.context;
  // Never report a substituted neighbor or the zeros masking the MRI exterior.
  if (!ctx || ctx.maskedOnly) return null;
  const q = [p.y, p.z, p.x].map((t, i) => (t - ctx.origin[i]) / ctx.stride[i]);
  if (!q.every((v, i) => Number.isInteger(v) && v >= 0 && v < ctx.shape[i])) return null;
  return ctx.values[(q[0] * ctx.shape[1] + q[1]) * ctx.shape[2] + q[2]];
}
export function sampleVoxel(parts, grid, p, origin) {
  const labels = [];
  let gray = null,
    rgb = null,
    ct = null;
  for (const { mesh, samples } of parts) {
    if (!mesh.visible) continue;
    const k = samples.index(p.x, p.y, p.z);
    if (k < 0) continue;
    labels.push(mesh.userData.key);
    if (samples.gray) gray = samples.gray[k];
    if (samples.rgb) rgb = Array.from(samples.rgb.subarray(3 * k, 3 * k + 3));
    if (samples.ct) ct = samples.ct[k];
  }
  return {
    indices: p,
    labels,
    gray8: gray ?? contextGray(grid, p),
    ...(rgb ? { rgb, ct8: ct } : {}),
    spacingMm: Object.fromEntries(axes.map((a) => [a, Math.abs(grid.step[a])])),
    ...(origin ? { from: origin, distanceMm: +distanceMm(p, origin, grid).toFixed(5) } : {}),
  };
}

// Integer sample bounds keep magnification and inverse picks on the same grid.
export function detailRegion(slice, zoom) {
  const { width, height, cross } = slice;
  const cols = Math.max(1, Math.round(width / zoom)),
    rows = Math.max(1, Math.round(height / zoom));
  const start = (n, k, t) => Math.min(n - k, Math.max(0, Math.floor(n * t) - Math.floor(k / 2)));
  return { x: start(width, cols, cross[0]), y: start(height, rows, cross[1]), cols, rows };
}
export function displayLevels(pixels, low, high) {
  if (low === 0 && high === 255) return pixels;
  const result = pixels.slice();
  const span = high - low;
  for (let i = 0; i < result.length; i += 4) {
    // Exclude the teal segmentation outline and empty alpha.
    if (!pixels[i + 3] || pixels[i] !== pixels[i + 1] || pixels[i] !== pixels[i + 2]) continue;
    const value = Math.round(((pixels[i] - low) * 255) / span);
    result[i] = result[i + 1] = result[i + 2] = value;
  }
  return result;
}
