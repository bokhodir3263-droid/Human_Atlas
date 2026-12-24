// Cuts through stored volumes at any angle. Pure arithmetic, shared by the pages, the worker and the tests.
// A volume is { data, size: [columns, rows, slices], zero, step, axes }. Its samples are stored column first,
// then row, then slice. Every position is in the millimetres of the display frame: x left, y up, z front.
export const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
export const sub = (a, b) => a.map((v, i) => v - b[i]);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};
// Rodrigues' rotation of v about the unit vector k.
export function rotate(v, k, degrees) {
  const t = (degrees * Math.PI) / 180,
    c = Math.cos(t),
    s = Math.sin(t),
    x = cross(k, v),
    d = dot(k, v) * (1 - c);
  return v.map((n, i) => n * c + x[i] * s + k[i] * d);
}

// The display axis that columns, rows and slices run along, and the millimetres per sample (signed).
export function volumeOf(data, size, zero, step, axes = ['x', 'y', 'z']) {
  const order = axes.map((a) => 'xyz'.indexOf(a));
  return { data, size, zero, step, axes, order };
}
export const toIndex = (v, p) => v.order.map((a, i) => (p[a] - v.zero[i]) / v.step[i]);
export function toPoint(v, at) {
  const p = [0, 0, 0];
  v.order.forEach((a, i) => (p[a] = v.zero[i] + at[i] * v.step[i]));
  return p;
}
export function sample(v, p) {
  const [c, r, s] = toIndex(v, p).map(Math.round);
  if (c < 0 || r < 0 || s < 0 || c >= v.size[0] || r >= v.size[1] || s >= v.size[2]) return -1;
  return v.data[c + v.size[0] * (r + v.size[1] * s)];
}

// Fill `out` with the samples on a plane. `centre` is the middle of the top edge, `across` and `down` are
// unit vectors and `mm` is the size of one output pixel. Outside the volume the value is `empty`.
export function cutPlane(v, { centre, across, down }, { width, height, mm }, out, smooth = false, empty = 0) {
  const [nx, ny, nz] = v.size,
    data = v.data,
    plane = nx * ny;
  const start = toIndex(v, add(centre, across, (-(width - 1) / 2) * mm));
  const right = v.order.map((a, i) => (across[a] * mm) / v.step[i]),
    below = v.order.map((a, i) => (down[a] * mm) / v.step[i]);
  for (let j = 0, o = 0; j < height; j++) {
    let x = start[0] + below[0] * j,
      y = start[1] + below[1] * j,
      z = start[2] + below[2] * j;
    for (let i = 0; i < width; i++, o++, x += right[0], y += right[1], z += right[2]) {
      if (!smooth && v.soft && x >= 0 && y >= 0 && z >= 0 && x < nx - 1 && y < ny - 1 && z < nz - 1) {
        out[o] = vote(data, (x | 0) + nx * (y | 0) + plane * (z | 0), nx, plane, x % 1, y % 1, z % 1);
        continue;
      }
      if (!smooth) {
        const c = Math.round(x),
          r = Math.round(y),
          s = Math.round(z);
        out[o] = c < 0 || r < 0 || s < 0 || c >= nx || r >= ny || s >= nz ? empty : data[c + nx * r + plane * s];
        continue;
      }
      if (x < 0 || y < 0 || z < 0 || x > nx - 1 || y > ny - 1 || z > nz - 1) {
        out[o] = empty;
        continue;
      }
      const c = Math.min(x | 0, nx - 2),
        r = Math.min(y | 0, ny - 2),
        s = Math.min(z | 0, nz - 2),
        u = x - c,
        w = y - r,
        t = z - s,
        k = c + nx * r + plane * s;
      const near = (data[k] * (1 - u) + data[k + 1] * u) * (1 - w) + (data[k + nx] * (1 - u) + data[k + nx + 1] * u) * w;
      const far =
        (data[k + plane] * (1 - u) + data[k + plane + 1] * u) * (1 - w) +
        (data[k + plane + nx] * (1 - u) + data[k + plane + nx + 1] * u) * w;
      out[o] = near * (1 - t) + far * t + 0.5;
    }
  }
  return out;
}

// Between eight labels the one with the largest share wins, which rounds the steps of a coarse grid.
// Only drawn models use it (`soft` on the volume). The labels of a scan keep the voxels they were given.
const near8 = new Uint8Array(8),
  share8 = new Float64Array(8);
function vote(data, k, nx, plane, u, w, t) {
  const first = data[k];
  if (first === data[k + 1] && first === data[k + nx] && first === data[k + nx + 1] && first === data[k + plane] && first === data[k + plane + 1] && first === data[k + plane + nx] && first === data[k + plane + nx + 1]) return first;
  let n = 0,
    best = 0;
  for (let i = 0; i < 8; i++) {
    const label = data[k + (i & 1) + (i & 2 ? nx : 0) + (i & 4 ? plane : 0)],
      part = (i & 1 ? u : 1 - u) * (i & 2 ? w : 1 - w) * (i & 4 ? t : 1 - t);
    let at = 0;
    while (at < n && near8[at] !== label) at++;
    if (at === n) [near8[n], share8[n++]] = [label, 0];
    share8[at] += part;
    if (share8[at] > share8[best]) best = at;
  }
  return near8[best];
}

// Label runs (offset steps as 32-bit, lengths as 16-bit) of one part after another, unpacked on every n-th
// sample inside the box `from`..`to` (slice, row, column). `every` is one number or one per axis. When `gray` is
// given, the scan values stored behind the runs of each part are written into it on the same grid.
export function unpackLabels(buffer, parts, [, ROWS, COLS], { from, to }, every, value, gray) {
  const [es, er, ec] = [every].flat().length === 3 ? every : [every, every, every];
  const size = [Math.ceil((to[2] - from[2]) / ec), Math.ceil((to[1] - from[1]) / er), Math.ceil((to[0] - from[0]) / es)],
    [nx, ny] = size;
  const out = new Uint8Array(size[0] * size[1] * size[2]);
  let offset = 0;
  for (const part of parts) {
    const { runs } = part,
      view = new DataView(buffer, offset, runs * 6),
      stored = gray && new Uint8Array(buffer, offset + runs * 6, part.values),
      label = value(part);
    let n = 0,
      seen = 0;
    for (let i = 0; i < runs; i++) {
      n += view.getUint32(i * 4, true);
      const length = view.getUint16(runs * 4 + i * 2, true),
        begin = seen,
        c = n % COLS,
        line = (n / COLS) | 0,
        s = ((line / ROWS) | 0) - from[0],
        r = (line % ROWS) - from[1];
      seen += length;
      if (s < 0 || r < 0 || s % es || r % er || s >= to[0] - from[0] || r >= to[1] - from[1]) continue;
      const row = nx * (r / er + ny * (s / es));
      const first = Math.max(0, Math.ceil((c - from[2]) / ec)),
        last = Math.min(nx, Math.ceil((c + length - from[2]) / ec));
      if (last <= first) continue;
      out.fill(label, row + first, row + last);
      if (stored) for (let k = first; k < last; k++) gray[row + k] = stored[begin + from[2] + k * ec - c];
    }
    offset += runs * 6 + (part.values || 0);
  }
  return { data: out, size };
}

// Read a coarse volume (slice, row, column) on a finer grid by weighing its four neighbours in each slice.
export function refine(coarse, [slices, rows, cols], by, [ny, nx]) {
  const out = new Uint8Array(slices * ny * nx);
  for (let s = 0, o = 0; s < slices; s++) {
    const base = s * rows * cols;
    for (let j = 0; j < ny; j++) {
      const y = Math.min(j * by, rows - 1.001),
        r = y | 0,
        v = y - r,
        a = base + r * cols;
      for (let i = 0; i < nx; i++, o++) {
        const x = Math.min(i * by, cols - 1.001),
          c = x | 0,
          u = x - c,
          k = a + c;
        out[o] = (coarse[k] * (1 - u) + coarse[k + 1] * u) * (1 - v) + (coarse[k + cols] * (1 - u) + coarse[k + cols + 1] * u) * v + 0.5;
      }
    }
  }
  return out;
}

// Where a name fits best on a picture of labels: the middle of the widest run of each label.
export function namePlaces(labels, width, height, least = 60) {
  const seen = new Map();
  for (let j = 2; j < height - 2; j += 3)
    for (let i = 0; i < width; ) {
      const k = labels[j * width + i];
      let e = i + 1;
      while (e < width && labels[j * width + e] === k) e++;
      if (k) {
        const at = seen.get(k) || { count: 0, best: 0 };
        // A run in the middle of a tall region beats an equally wide one at its edge.
        let tall = 0;
        const m = (i + e) >> 1;
        while (j - tall > 0 && labels[(j - tall) * width + m] === k) tall++;
        let low = 0;
        while (j + low < height && labels[(j + low) * width + m] === k) low++;
        const fit = Math.min(e - i, 2 * Math.min(tall, low));
        at.count += (e - i) * 3;
        if (fit > at.best) Object.assign(at, { best: fit, x: m, y: j });
        seen.set(k, at);
      }
      i = e;
    }
  return [...seen].filter(([, a]) => a.count >= least).map(([label, a]) => ({ label, x: a.x, y: a.y, room: a.best, area: a.count }));
}

// Everything a labelled volume can say about its own regions: middle, size and extent in millimetres.
export function regions(v) {
  const [nx, ny, nz] = v.size,
    found = new Map();
  for (let s = 0, o = 0; s < nz; s++)
    for (let r = 0; r < ny; r++)
      for (let c = 0; c < nx; c++, o++) {
        const k = v.data[o];
        if (!k) continue;
        let a = found.get(k);
        if (!a) found.set(k, (a = { n: 0, sum: [0, 0, 0] }));
        a.n++;
        a.sum[0] += c;
        a.sum[1] += r;
        a.sum[2] += s;
      }
  for (const a of found.values()) a.centre = toPoint(v, a.sum.map((t) => t / a.n));
  return found;
}

// The usual views of a heart, from the middles of its labelled chambers alone.
// The long axis runs from the point between left atrium and left ventricle to the tip of the ventricle.
export function heartFrame(v, { lv, rv, la }) {
  const all = regions(v),
    middle = (k) => all.get(k).centre;
  const down = norm(sub(middle(lv), middle(la)));
  let tip = null,
    most = -Infinity,
    base = Infinity;
  const [nx, ny, nz] = v.size;
  for (let s = 0, o = 0; s < nz; s++)
    for (let r = 0; r < ny; r++)
      for (let c = 0; c < nx; c++, o++) {
        if (v.data[o] !== lv) continue;
        const p = toPoint(v, [c, r, s]),
          t = dot(sub(p, middle(la)), down);
        if (t > most) [most, tip] = [t, p];
        if (t < base) base = t;
      }
  const mitral = add(middle(la), down, base);
  const axis = norm(sub(mitral, tip)); // From the tip up to the valve
  // The right ventricle's side, square to the long axis.
  const toRight = sub(middle(rv), middle(lv));
  const side = norm(add(toRight, axis, -dot(toRight, axis)));
  return { tip, mitral, axis, side, length: Math.hypot(...sub(mitral, tip)), centre: middle(lv), regions: all };
}
export function heartPlane(frame, view, { turn = 0, tilt = 0, slide = 0 } = {}) {
  const { tip, axis, side, length } = frame,
    third = cross(axis, side);
  let from, beam, across;
  if (view === 'short') {
    // From the front: square to the long axis, half way between tip and valve.
    from = add(add(tip, axis, length * 0.5), frontOf(axis), 95);
    beam = frontOf(axis).map((t) => -t);
    across = cross(beam, axis);
  } else {
    from = add(tip, axis, -14);
    beam = axis;
    across = view === 'two' ? third : side.map((t) => -t);
  }
  across = rotate(across, beam, turn);
  const normal = cross(across, beam);
  beam = rotate(beam, across, tilt);
  return { centre: add(from, rotate(normal, across, tilt), slide), across: norm(across), down: norm(beam) };
}
// The direction to the front of the chest, made square to the long axis.
function frontOf(axis) {
  const z = [0, 0, 1];
  return norm(add(z, axis, -dot(z, axis)));
}
