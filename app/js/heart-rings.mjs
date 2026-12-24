// A heart from outlines on slices: surfaces for the model and labels for the flat cut. Pure arithmetic, no browser.
// A ring is a closed line of `points` places. Rings of neighbouring slices start at matching places, so that point 5
// of one ring joins point 5 of the next. The surface runs smoothly through the outlines and nothing is added at the ends:
// each slice stands for its full thickness, as in the published volumes.

// store: { data: Int16Array, shape: [moments, kinds, slices, points, 2], empty, unit, step }. Values are x right and y down.
export function ringOf(store, moment, kind, slice) {
  const [, kinds, slices, points] = store.shape,
    from = ((moment * kinds + kind) * slices + slice) * points * 2;
  return store.data[from] === store.empty ? null : store.data.subarray(from, from + points * 2);
}
// Slices that follow each other without a gap, as [first, last]
export function runs(store, moment, kind, also) {
  const out = [];
  for (let s = 0; s < store.shape[2]; s++) {
    if (!ringOf(store, moment, kind, s) || (also !== undefined && !ringOf(store, moment, also, s))) continue;
    if (out.length && out.at(-1)[1] === s - 1) out.at(-1)[1] = s;
    else out.push([s, s]);
  }
  return out;
}

const fine = 4;
function builder(store) {
  const [, , slices, n] = store.shape,
    position = [],
    index = [],
    middle = (slices - 1) / 2;
  const put = (x, y, s) => position.push(x * store.unit * 0.001, -y * store.unit * 0.001, (middle - s) * store.step * 0.001) / 3 - 1;
  const triangle = (a, b, c, inward) => (inward ? index.push(a, b, c) : index.push(a, c, b));
  const circle = (ring, s) => {
    const from = position.length / 3;
    for (let i = 0; i < n; i++) put(ring[2 * i], ring[2 * i + 1], s);
    return from;
  };
  const band = (a, b, inward) => {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      triangle(a + i, b + i, a + j, inward);
      triangle(b + i, b + j, a + j, inward);
    }
  };
  return {
    side(moment, kind, [first, last], inward) {
      const ring = (s) => ringOf(store, moment, kind, Math.max(first, Math.min(last, s)));
      let before = circle(ring(first), first - 0.5);
      for (let k = 0; k <= (last - first) * fine; k++) {
        const s = first + Math.floor(k / fine),
          t = (k % fine) / fine,
          [a, b, c, d] = [ring(s - 1), ring(s), ring(s + 1), ring(s + 2)];
        // Catmull-Rom: a smooth line that passes through every recorded place
        const at = Array.from(b, (v, i) => (t ? 0.5 * (2 * v + (c[i] - a[i]) * t + (2 * a[i] - 5 * v + 4 * c[i] - d[i]) * t * t + (3 * v - a[i] - 3 * c[i] + d[i]) * t * t * t) : v));
        const next = circle(at, s + t);
        band(before, next, inward);
        before = next;
      }
      const end = circle(ring(last), last + 0.5);
      band(before, end, inward);
    },
    // A flat end. `low` is the end at the tip of the heart, where the slices are counted from.
    lid(moment, kind, slice, low, inward) {
      const ring = ringOf(store, moment, kind, slice),
        s = slice + (low ? -0.5 : 0.5),
        edge = circle(ring, s);
      let x = 0,
        y = 0;
      for (let i = 0; i < n; i++) {
        x += ring[2 * i] / n;
        y += ring[2 * i + 1] / n;
      }
      const centre = put(x, y, s);
      for (let i = 0; i < n; i++) triangle(centre, edge + i, edge + ((i + 1) % n), !!inward === low);
    },
    // The cut through the wall at an end: between the outer and the inner outline
    rim(moment, outer, inner, slice, low) {
      const s = slice + (low ? -0.5 : 0.5),
        a = ringOf(store, moment, outer, slice),
        b = ringOf(store, moment, inner, slice);
      let best = 0,
        least = Infinity;
      for (let k = 0; k < n; k++) {
        let sum = 0;
        for (let i = 0; i < n; i += 4) sum += (a[2 * i] - b[2 * ((i + k) % n)]) ** 2 + (a[2 * i + 1] - b[2 * ((i + k) % n) + 1]) ** 2;
        if (sum < least) [least, best] = [sum, k];
      }
      const turned = Array.from({ length: 2 * n }, (_, i) => b[(i + 2 * best) % (2 * n)]);
      band(circle(a, s), circle(turned, s), low);
    },
    done: () => ({ position: new Float32Array(position), index: new Uint32Array(index) }),
  };
}
// The closed surface of a chamber
export function chamber(store, moment, kind) {
  const b = builder(store);
  for (const run of runs(store, moment, kind)) {
    b.side(moment, kind, run);
    b.lid(moment, kind, run[0], true);
    b.lid(moment, kind, run[1], false);
  }
  return b.done();
}
// The muscle between an outer and an inner outline
export function wall(store, moment, outer, inner) {
  const b = builder(store),
    hollow = runs(store, moment, inner, outer);
  for (const [first, last] of runs(store, moment, outer)) {
    b.side(moment, outer, [first, last]);
    const inside = hollow.filter(([x, y]) => x >= first && y <= last);
    for (const [x, y] of inside) {
      b.side(moment, inner, [x, y], true);
      if (x > first) b.lid(moment, inner, x, true, true);
      if (y < last) b.lid(moment, inner, y, false, true);
    }
    for (const [slice, low] of [[first, true], [last, false]])
      if (inside.some((r) => r[low ? 0 : 1] === slice)) b.rim(moment, outer, inner, slice, low);
      else b.lid(moment, outer, slice, low);
  }
  return b.done();
}

// Volume inside a closed surface, in ml. A surface turned inside out gives a negative number.
export function millilitres({ position: p, index }) {
  let sum = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    sum += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return (sum / 6) * 1e6;
}

// Fill the pixels inside a ring. `left` and `top` are the place of the first pixel and `pixel` its size, in mm.
export function fill(out, offset, room, ring, { unit, left, top, pixel }, label) {
  const n = ring.length / 2,
    x = (i) => (ring[2 * (i % n)] * unit - left) / pixel,
    y = (i) => (ring[2 * (i % n) + 1] * unit - top) / pixel;
  for (let row = 0; row < room; row++) {
    const hits = [];
    for (let i = 0; i < n; i++) {
      const a = y(i),
        b = y(i + 1);
      if (a <= row !== b <= row) hits.push(x(i) + ((row - a) / (b - a)) * (x(i + 1) - x(i)));
    }
    hits.sort((p, q) => p - q);
    for (let k = 0; k + 1 < hits.length; k += 2)
      for (let c = Math.max(0, Math.ceil(hits[k])); c <= Math.min(room - 1, Math.floor(hits[k + 1])); c++) out[offset + row * room + c] = label;
  }
}
