// Labelled scan volumes. Pure functions, so a page, a game server and a test can share them.
// Coordinates are millimetres in the study's own frame. X points left, Y up, Z to the front.
const axes = ['x', 'y', 'z'],
  AIR = -1;

// Source blocks hold, per part, run starts, run lengths and one gray sample per voxel.
// Storage order is slice, row, column. The matching display axes are y, z, x.
export function unpackLabels(bytes, study) {
  const [slices, rows, cols] = study.grid.shape,
    labels = new Uint16Array(slices * rows * cols),
    view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 0,
    shared = 0;
  // Large parts first. A voxel named twice keeps the smaller part, and the count is reported.
  const blocks = study.parts.map((part, i) => {
    const at = offset;
    offset += part.runs * 6 + part.voxels;
    return { part, at, value: i + 1 };
  });
  if (offset !== bytes.length) throw Error('Unexpected label volume size.');
  for (const { part, at, value } of [...blocks].sort((a, b) => b.part.voxels - a.part.voxels)) {
    let start = 0;
    for (let r = 0; r < part.runs; r++) {
      start += view.getUint32(at + r * 4, true);
      const end = start + view.getUint16(at + part.runs * 4 + r * 2, true);
      for (let i = start; i < end; i++) {
        if (labels[i]) shared++;
        labels[i] = value;
      }
    }
  }
  return { labels, shared };
}

const linear = Float64Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return 65535 * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
});
// Photographed color of one part. Returns a lookup from a point in voxel units to linear 16-bit RGB.
// The block holds run starts, run lengths and three planes with differences of G, R−G and B−G.
export function photo(bytes, offset, runs, voxels, [slices, rows, cols]) {
  const view = new DataView(bytes.buffer, bytes.byteOffset + offset),
    starts = new Uint32Array(runs),
    first = new Uint32Array(runs + 1),
    rgb = new Uint8Array(voxels * 3);
  for (let r = 0, n = 0; r < runs; r++) {
    starts[r] = n += view.getUint32(r * 4, true);
    first[r + 1] = first[r] + view.getUint16(runs * 4 + r * 2, true);
  }
  if (first[runs] !== voxels) throw Error('Unexpected color block.');
  const planes = bytes.subarray(offset + runs * 6, offset + runs * 6 + voxels * 3);
  for (let i = 0, g = 0, r = 0, b = 0; i < voxels; i++) {
    g += planes[i];
    r += planes[i + voxels];
    b += planes[i + voxels * 2];
    rgb[i * 3] = g + r;
    rgb[i * 3 + 1] = g;
    rgb[i * 3 + 2] = g + b;
  }
  const find = (c, s, r) => {
    if (c < 0 || s < 0 || r < 0 || c >= cols || s >= slices || r >= rows) return -1;
    const n = (s * rows + r) * cols + c;
    let low = 0,
      high = runs;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (starts[mid] <= n) low = mid + 1;
      else high = mid;
    }
    const k = low - 1;
    if (k < 0 || n - starts[k] >= first[k + 1] - first[k]) return -1;
    return first[k] + n - starts[k];
  };
  return (x, y, z) => {
    // Surface points lie halfway between two voxel centres. Take the nearest labelled one.
    let best = -1,
      distance = Infinity;
    for (let s = Math.floor(y + 0.01); s <= Math.ceil(y - 0.01); s++)
      for (let r = Math.floor(z + 0.01); r <= Math.ceil(z - 0.01); r++)
        for (let c = Math.floor(x + 0.01); c <= Math.ceil(x - 0.01); c++) {
          const d = (c - x) ** 2 + (s - y) ** 2 + (r - z) ** 2;
          if (d >= distance) continue;
          const i = find(c, s, r);
          if (i >= 0) [best, distance] = [i, d];
        }
    return best < 0 ? null : [linear[rgb[best * 3]], linear[rgb[best * 3 + 1]], linear[rgb[best * 3 + 2]]];
  };
}

// airBelow is the gray code under which an unlabelled voxel counts as air. Leave it out when gray has no fixed scale.
export function makeVolume({ grid, parts, labels, gray, grayShape, airBelow }) {
  const [slices, rows, cols] = grid.shape,
    size = { x: cols, y: slices, z: rows };
  const index = (x, y, z) => (y * rows + z) * cols + x;
  const inside = (p) => axes.every((a) => p[a] >= 0 && p[a] < size[a]);
  const toVoxel = (mm) => Object.fromEntries(axes.map((a, i) => [a, Math.round((mm[i] - grid.zero[a]) / grid.step[a])]));
  const toMm = (p) => axes.map((a) => grid.zero[a] + p[a] * grid.step[a]);
  const labelAt = (p) => (inside(p) ? labels[index(p.x, p.y, p.z)] : 0);
  // The gray crop starts at the same corner and can stop before the last slice.
  const grayAt = (p) => (gray && inside(p) && p.y < grayShape[0] ? gray[index(p.x, p.y, p.z)] : null);
  const isAir = (p) => airBelow !== undefined && !labelAt(p) && (grayAt(p) ?? 255) < airBelow;
  return { grid, size, parts, labels, gray, grayShape, airBelow, index, inside, toVoxel, toMm, labelAt, grayAt, isAir };
}

// Every voxel that a straight line crosses, in order, with exact lengths (Amanatides and Woo, 1987).
export function crossedVoxels(volume, from, to) {
  const { grid, size } = volume,
    length = Math.hypot(...axes.map((_, i) => to[i] - from[i]));
  if (!(length > 0)) throw Error('Choose two different points.');
  const start = axes.map((a, i) => (from[i] - grid.zero[a]) / grid.step[a] + 0.5),
    move = axes.map((a, i) => (to[i] - from[i]) / grid.step[a]);
  let enter = 0,
    leave = 1;
  axes.forEach((a, i) => {
    if (!move[i]) {
      if (start[i] < 0 || start[i] >= size[a]) leave = -1;
      return;
    }
    const [p, q] = [-start[i] / move[i], (size[a] - start[i]) / move[i]].sort((m, n) => m - n);
    enter = Math.max(enter, p);
    leave = Math.min(leave, q);
  });
  const out = [];
  if (leave <= enter) return { length, steps: out };
  const cell = {},
    next = [],
    jump = [];
  axes.forEach((a, i) => {
    cell[a] = Math.min(size[a] - 1, Math.max(0, Math.floor(start[i] + move[i] * (enter + 1e-9))));
    jump[i] = move[i] ? 1 / Math.abs(move[i]) : Infinity;
    next[i] = move[i] ? (cell[a] + (move[i] > 0 ? 1 : 0) - start[i]) / move[i] : Infinity;
  });
  for (let t = enter; t < leave - 1e-9; ) {
    const i = next.indexOf(Math.min(...next)),
      end = Math.min(leave, next[i]);
    if (end > t) out.push({ voxel: { ...cell }, fromMm: t * length, toMm: end * length });
    t = Math.max(t, end);
    cell[axes[i]] += Math.sign(move[i]);
    next[i] += jump[i];
    if (!volume.inside(cell)) break;
  }
  return { length, steps: out };
}

// A straight path as the ordered list of labels it passes, plus nearby labels it misses.
export function tracePath(volume, from, to, { within = 10 } = {}) {
  const { length, steps } = crossedVoxels(volume, from, to),
    crossed = [];
  for (const { voxel, fromMm, toMm } of steps) {
    const value = volume.isAir(voxel) ? AIR : volume.labelAt(voxel),
      gray = volume.grayAt(voxel),
      last = crossed.at(-1);
    const mm = toMm - fromMm;
    if (last && last.value === value && Math.abs(last.toMm - fromMm) < 1e-6) {
      last.toMm = toMm;
      if (gray !== null) last.sum += gray * mm;
    } else crossed.push({ value, fromMm, toMm, sum: gray === null ? NaN : gray * mm });
  }
  const hit = new Set(crossed.map((c) => c.value));
  return {
    lengthMm: length,
    crossed: crossed.map(({ value, fromMm, toMm, sum }) => ({
      part: value > 0 ? volume.parts[value - 1] : null,
      kind: value > 0 ? 'labelled' : value === AIR ? 'air' : 'unlabelled',
      fromMm,
      toMm,
      lengthMm: toMm - fromMm,
      meanGray: Number.isNaN(sum) ? null : sum / (toMm - fromMm),
    })),
    nearby: within > 0 ? nearbyParts(volume, from, to, within, hit) : [],
  };
}

// Distance from the line to voxel centres of parts it does not enter.
export function nearbyParts(volume, from, to, within, skip = new Set()) {
  const { grid, size, labels } = volume,
    best = new Map(),
    d = from.map((v, i) => to[i] - v),
    dd = d.reduce((s, v) => s + v * v, 0);
  const range = axes.map((a, i) => {
    const ends = [Math.min(from[i], to[i]) - within, Math.max(from[i], to[i]) + within]
      .map((v) => (v - grid.zero[a]) / grid.step[a])
      .sort((m, n) => m - n);
    return [Math.max(0, Math.floor(ends[0])), Math.min(size[a] - 1, Math.ceil(ends[1]))];
  });
  for (let y = range[1][0]; y <= range[1][1]; y++)
    for (let z = range[2][0]; z <= range[2][1]; z++)
      for (let x = range[0][0], i = volume.index(x, y, z); x <= range[0][1]; x++, i++) {
        const value = labels[i];
        if (!value || skip.has(value)) continue;
        const px = grid.zero.x + x * grid.step.x - from[0],
          py = grid.zero.y + y * grid.step.y - from[1],
          pz = grid.zero.z + z * grid.step.z - from[2];
        const t = Math.max(0, Math.min(1, (px * d[0] + py * d[1] + pz * d[2]) / dd));
        const gap = (px - t * d[0]) ** 2 + (py - t * d[1]) ** 2 + (pz - t * d[2]) ** 2;
        if (gap < (best.get(value) ?? within * within)) best.set(value, gap);
      }
  return [...best]
    .map(([value, gap]) => ({ part: volume.parts[value - 1], distanceMm: Math.sqrt(gap) }))
    .sort((a, b) => a.distanceMm - b.distanceMm);
}

// The labelled voxel nearest to a part's centre of mass. The centre itself can fall outside a bent organ.
export function partCentre(volume, value) {
  const { labels, size } = volume;
  let n = 0;
  const sum = { x: 0, y: 0, z: 0 },
    each = (fn) => {
      for (let y = 0, i = 0; y < size.y; y++)
        for (let z = 0; z < size.z; z++) for (let x = 0; x < size.x; x++, i++) if (labels[i] === value) fn(x, y, z);
    };
  each((x, y, z) => {
    n++;
    sum.x += x;
    sum.y += y;
    sum.z += z;
  });
  if (!n) return null;
  let best = Infinity,
    voxel;
  each((x, y, z) => {
    const gap = (x - sum.x / n) ** 2 + (y - sum.y / n) ** 2 + (z - sum.z / n) ** 2;
    if (gap < best) {
      best = gap;
      voxel = { x, y, z };
    }
  });
  return { voxel, mm: volume.toMm(voxel), voxels: n };
}

// Outer body surface from scan brightness alone. Air reached from the scan's sides counts as outside.
export function bodyMask(volume) {
  const { gray, grayShape, size, airBelow: threshold } = volume;
  if (!gray || threshold === undefined) throw Error('This study has no image with a known gray value for air.');
  const [slices, rows, cols] = grayShape,
    outside = new Uint8Array(gray.length),
    stack = [];
  const visit = (i) => {
    if (!outside[i] && gray[i] < threshold) {
      outside[i] = 1;
      stack.push(i);
    }
  };
  const plane = rows * cols;
  for (let y = 0; y < slices; y++) {
    for (let x = 0; x < cols; x++) for (const z of [0, rows - 1]) visit((y * rows + z) * cols + x);
    for (let z = 0; z < rows; z++) for (const x of [0, cols - 1]) visit((y * rows + z) * cols + x);
  }
  while (stack.length) {
    const i = stack.pop(),
      x = i % cols,
      z = Math.floor(i / cols) % rows,
      y = Math.floor(i / plane);
    if (x) visit(i - 1);
    if (x < cols - 1) visit(i + 1);
    if (z) visit(i - cols);
    if (z < rows - 1) visit(i + cols);
    if (y) visit(i - plane);
    if (y < slices - 1) visit(i + plane);
  }
  // Shrink the solid by three voxels, keep the largest piece and grow it back inside the solid.
  // The scanner table and blankets are thinner than that, so they drop out even where they touch the body.
  const depth = 3,
    solid = outside.map((v) => 1 - v),
    around = (i, visit) => {
      const x = i % cols,
        z = Math.floor(i / cols) % rows,
        y = Math.floor(i / plane);
      if (x) visit(i - 1);
      if (x < cols - 1) visit(i + 1);
      if (z) visit(i - cols);
      if (z < rows - 1) visit(i + cols);
      if (y) visit(i - plane);
      if (y < slices - 1) visit(i + plane);
    };
  // Peel one layer at a time. Only the cells touched last need a look.
  const core = solid.slice();
  let edge = [];
  for (let i = 0; i < core.length; i++) {
    let open = false;
    if (core[i]) around(i, (j) => (open ||= !solid[j]));
    if (open) edge.push(i);
  }
  for (let k = 0; k < depth; k++) {
    for (const i of edge) core[i] = 0;
    const next = new Set();
    if (k < depth - 1) for (const i of edge) around(i, (j) => core[j] && next.add(j));
    edge = [...next];
  }
  const piece = new Int32Array(gray.length);
  let best = 0,
    most = 0;
  for (let s = 0, id = 0; s < gray.length; s++) {
    if (!core[s] || piece[s]) continue;
    id++;
    let n = 0;
    piece[s] = id;
    stack.push(s);
    while (stack.length) {
      n++;
      around(stack.pop(), (j) => {
        if (core[j] && !piece[j]) {
          piece[j] = id;
          stack.push(j);
        }
      });
    }
    if (n > most) [best, most] = [id, n];
  }
  const mask = Uint8Array.from(piece, (v) => (v === best ? 1 : 0));
  edge = [];
  for (let i = 0; i < mask.length; i++) if (mask[i]) around(i, (j) => solid[j] && !mask[j] && edge.push(j));
  for (let k = 0; k <= depth; k++) {
    const next = [];
    for (const i of edge) mask[i] = 1;
    if (k < depth) for (const i of edge) around(i, (j) => solid[j] && !mask[j] && next.push(j));
    edge = next;
  }
  const voxels = mask.reduce((n, v) => n + v, 0);
  return { mask, shape: grayShape, size, voxels };
}

// Surface nets (Gibson, 1998). One vertex per mixed cell, two triangles per crossed edge.
export function maskSurface({ mask, shape }, grid, coarse = 1) {
  const [S, R, C] = shape.map((n) => Math.floor(n / coarse) + 2);
  const at = (x, y, z) =>
    x < 1 || y < 1 || z < 1 || x > C - 2 || y > S - 2 || z > R - 2
      ? 0
      : mask[(((y - 1) * coarse * shape[1] + (z - 1) * coarse) * shape[2]) + (x - 1) * coarse];
  const slot = new Map(),
    positions = [],
    triangles = [];
  const key = (x, y, z) => (y * R + z) * C + x;
  const corners = [];
  for (let k = 0; k < 8; k++) corners.push([k & 1, (k >> 1) & 1, k >> 2]);
  for (let y = 0; y < S - 1; y++)
    for (let z = 0; z < R - 1; z++)
      for (let x = 0; x < C - 1; x++) {
        const v = corners.map(([a, b, c]) => at(x + a, y + b, z + c)),
          sum = v.reduce((s, n) => s + n, 0);
        if (!sum || sum === 8) continue;
        const p = [0, 0, 0];
        let n = 0;
        for (let i = 0; i < 8; i++)
          for (const bit of [1, 2, 4]) {
            const j = i | bit;
            if (j === i || v[i] === v[j]) continue;
            for (let r = 0; r < 3; r++) p[r] += (corners[i][r] + corners[j][r]) / 2;
            n++;
          }
        slot.set(key(x, y, z), positions.length / 3);
        [x, y, z].forEach((c, r) => {
          const a = axes[r];
          positions.push((grid.zero[a] + (c - 1 + p[r] / n) * coarse * grid.step[a]) / 1000);
        });
      }
  // Emit a quad around each grid edge whose ends differ, facing the empty side.
  for (let y = 1; y < S - 1; y++)
    for (let z = 1; z < R - 1; z++)
      for (let x = 1; x < C - 1; x++) {
        const here = at(x, y, z);
        for (const [dx, dy, dz, ring] of [
          [1, 0, 0, [[0, 0], [0, 1], [1, 1], [1, 0]].map(([a, b]) => [x, y - a, z - b])],
          [0, 1, 0, [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => [x - a, y, z - b])],
          [0, 0, 1, [[0, 0], [0, 1], [1, 1], [1, 0]].map(([a, b]) => [x - a, y - b, z])],
        ]) {
          for (const back of [0, 1]) {
            // Interior samples cover the edge toward +axis. The first sample also covers the edge before it.
            const step = back ? -1 : 0;
            if (back && ![x * dx, y * dy, z * dz].some((v) => v === 1)) continue;
            const a = back ? 0 : here,
              b = back ? here : at(x + dx, y + dy, z + dz);
            if (a === b) continue;
            const quad = ring.map(([i, j, k]) => slot.get(key(i + dx * step, j + dy * step, k + dz * step)));
            if (quad.some((q) => q === undefined)) continue;
            const q = a < b ? quad : [...quad].reverse();
            triangles.push(q[0], q[1], q[2], q[0], q[2], q[3]);
          }
        }
      }
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(triangles) };
}

// NRRD opens in 3D Slicer, ITK, SimpleITK and most research tools.
// Samples are reordered so the three directions read left, posterior, superior.
export function nrrdParts({ grid, shape, data, content }) {
  const [slices, rows, cols] = shape,
    { zero, step } = grid,
    out = new (data.BYTES_PER_ELEMENT === 2 ? Uint16Array : Uint8Array)(data.length);
  const flip = { x: step.x < 0, y: step.y < 0, z: step.z > 0 };
  let k = 0;
  for (let y = 0; y < slices; y++)
    for (let z = 0; z < rows; z++) {
      const from = ((flip.y ? slices - 1 - y : y) * rows + (flip.z ? rows - 1 - z : z)) * cols;
      if (flip.x) for (let x = cols - 1; x >= 0; x--) out[k++] = data[from + x];
      else {
        out.set(data.subarray(from, from + cols), k);
        k += cols;
      }
    }
  const first = (a, n, reverse) => zero[a] + (reverse ? n - 1 : 0) * step[a];
  const origin = [first('x', cols, flip.x), -first('z', rows, flip.z), first('y', slices, flip.y)];
  const s = { x: Math.abs(step.x), y: Math.abs(step.y), z: Math.abs(step.z) };
  const header = [
    'NRRD0005',
    '# ' + content,
    'type: ' + (data.BYTES_PER_ELEMENT === 2 ? 'uint16' : 'uint8'),
    'dimension: 3',
    'space: left-posterior-superior',
    `sizes: ${cols} ${rows} ${slices}`,
    `space directions: (${s.x},0,0) (0,${s.z},0) (0,0,${s.y})`,
    'kinds: domain domain domain',
    ...(data.BYTES_PER_ELEMENT === 2 ? ['endian: little'] : []),
    'encoding: gzip',
    `space origin: (${origin.join(',')})`,
    '',
    '',
  ].join('\n');
  return { header, data: out };
}
// Read back a file written above. Returns the header and the still-compressed samples.
export function openNrrd(bytes) {
  let end = 0;
  while (end < bytes.length - 1 && !(bytes[end] === 10 && bytes[end + 1] === 10)) end++;
  const header = Object.fromEntries(
    new TextDecoder()
      .decode(bytes.subarray(0, end))
      .split('\n')
      .filter((l) => /^[^#].*?: /.test(l))
      .map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 2)]),
  );
  const list = (s) => s.match(/-?\d+(\.\d+)?/g).map(Number);
  if (header.space !== 'left-posterior-superior' || header.encoding !== 'gzip') throw Error('Unexpected NRRD layout.');
  const [cols, rows, slices] = list(header.sizes),
    d = list(header['space directions']),
    o = list(header['space origin']);
  return {
    type: header.type,
    shape: [slices, rows, cols],
    // Back to the study frame. Posterior becomes negative Z.
    grid: { shape: [slices, rows, cols], zero: { x: o[0], y: o[2], z: -o[1] }, step: { x: d[0], y: d[8], z: -d[4] } },
    packed: bytes.subarray(end + 2),
  };
}
