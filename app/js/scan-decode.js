// Worker: loads one stored scan and returns its exact 8-bit voxels.
// "delta-x-gzip" files hold differences along x. Undoing them restores every stored value.
import { steadyFetch } from './steady-fetch.mjs';
const BLOCK = 8;

async function read(url, total) {
  const response = await steadyFetch(url);
  if (!response.ok) throw Error('the file answered ' + response.status);
  const chunks = [];
  let done = 0;
  const reader = response.body.getReader();
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    chunks.push(part.value);
    done += part.value.length;
    postMessage({ progress: Math.min(1, done / total) });
  }
  return new Blob(chunks);
}

// Largest value in each 8-voxel block and its direct neighbors, so the view can skip empty space.
function blocks(voxels, [nx, ny, nz]) {
  const size = [nx, ny, nz].map((n) => Math.ceil(n / BLOCK));
  const [bx, by, bz] = size;
  const out = new Uint8Array(bx * by * bz);
  const row = new Uint8Array(bx);
  const near = (i, count) => {
    const list = [i >> 3];
    if (i % BLOCK === 0 && i) list.push((i >> 3) - 1);
    if (i % BLOCK === BLOCK - 1 && (i >> 3) + 1 < count) list.push((i >> 3) + 1);
    return list;
  };
  for (let z = 0, at = 0; z < nz; z++)
    for (let y = 0; y < ny; y++, at += nx) {
      for (let b = 0; b < bx; b++) {
        let most = 0;
        const end = Math.min(nx, b * BLOCK + BLOCK + 1);
        for (let x = Math.max(0, b * BLOCK - 1); x < end; x++) if (voxels[at + x] > most) most = voxels[at + x];
        row[b] = most;
      }
      for (const k of near(z, bz))
        for (const j of near(y, by)) {
          const to = bx * (j + by * k);
          for (let b = 0; b < bx; b++) if (row[b] > out[to + b]) out[to + b] = row[b];
        }
    }
  return { size, data: out };
}

// Means of 2 x 2 x 2 voxels. Only used to decide which voxels belong together.
let half;
function halve(voxels, [nx, ny, nz]) {
  const size = [nx, ny, nz].map((n) => Math.max(1, n >> 1));
  const [hx, hy, hz] = size;
  const data = new Uint8Array(hx * hy * hz);
  for (let z = 0, o = 0; z < hz; z++)
    for (let y = 0; y < hy; y++)
      for (let x = 0, i = 2 * nx * (y + ny * z); x < hx; x++, i += 2) {
        const j = i + nx * ny;
        data[o++] =
          (voxels[i] + voxels[i + 1] + voxels[i + nx] + voxels[i + nx + 1] +
            voxels[j] + voxels[j + 1] + voxels[j + nx] + voxels[j + nx + 1]) >> 3;
      }
  return { size, data };
}

// The connected piece with the most voxels in the middle of the box, and the space it encloses.
// 255: piece or enclosed space. 128: direct neighbors, so the drawn edge keeps full detail. 0: elsewhere.
function piece(level) {
  const { size, data } = half;
  const [nx, ny, nz] = size;
  const plane = nx * ny;
  const total = data.length;
  const mark = new Uint8Array(total); // 1 seen, 2 chosen, 3 outside
  const stack = new Int32Array(total);
  const flood = (seed, from, to, solid) => {
    let top = 0,
      count = 0,
      middle = 0;
    stack[top++] = seed;
    mark[seed] = to;
    while (top) {
      const i = stack[--top];
      const z = (i / plane) | 0,
        r = i - z * plane,
        y = (r / nx) | 0,
        x = r - y * nx;
      count++;
      if (x * 4 >= nx && x * 4 < nx * 3 && y * 4 >= ny && y * 4 < ny * 3 && z * 4 >= nz && z * 4 < nz * 3) middle++;
      const visit = (j) => {
        if (mark[j] === from && data[j] >= level === solid) {
          mark[j] = to;
          stack[top++] = j;
        }
      };
      if (x) visit(i - 1);
      if (x < nx - 1) visit(i + 1);
      if (y) visit(i - nx);
      if (y < ny - 1) visit(i + nx);
      if (z) visit(i - plane);
      if (z < nz - 1) visit(i + plane);
    }
    return { count, middle };
  };
  let best = { middle: -1, count: 0, seed: -1 },
    solid = 0;
  for (let i = 0; i < total; i++)
    if (!mark[i] && data[i] >= level) {
      const found = flood(i, 0, 1, true);
      solid += found.count;
      if (found.middle > best.middle || (found.middle === best.middle && found.count > best.count))
        best = { ...found, seed: i };
    }
  const out = new Uint8Array(total);
  if (best.seed < 0) return { size, data: out, hidden: 0 };
  flood(best.seed, 1, 2, true);
  // Everything reachable from the box faces without crossing the piece is outside.
  const open = (i) => {
    if (mark[i] === 0 && data[i] < level) flood(i, 0, 3, false);
  };
  for (let z = 0; z < nz; z++)
    for (let y = 0; y < ny; y++) {
      const edge = z === 0 || z === nz - 1 || y === 0 || y === ny - 1;
      for (let x = 0; x < nx; x += edge ? 1 : Math.max(1, nx - 1)) open(x + nx * (y + ny * z));
    }
  for (let i = 0; i < total; i++) if (mark[i] === 2 || mark[i] === 0) out[i] = 255;
  for (let z = 0, i = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++, i++)
        if (
          !out[i] &&
          ((x && mark[i - 1] === 2) ||
            (x < nx - 1 && mark[i + 1] === 2) ||
            (y && mark[i - nx] === 2) ||
            (y < ny - 1 && mark[i + nx] === 2) ||
            (z && mark[i - plane] === 2) ||
            (z < nz - 1 && mark[i + plane] === 2))
        )
          out[i] = 128;
  return { size, data: out, hidden: solid ? 1 - best.count / solid : 0 };
}

onmessage = async ({ data: { url, item, level } }) => {
  if (level) {
    const found = half ? piece(level) : null;
    postMessage({ piece: found, level }, found ? [found.data.buffer] : []);
    return;
  }
  try {
    let file = await read(url, item.bytes);
    if (item.encoding === 'delta-x-gzip') {
      // Some servers unpack .gz files themselves.
      const [a, b] = new Uint8Array(await file.slice(0, 2).arrayBuffer());
      if (a === 0x1f && b === 0x8b)
        file = await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
    }
    const voxels = new Uint8Array(await file.arrayBuffer());
    const [nx, ny, nz] = item.size;
    if (voxels.length !== nx * ny * nz) throw Error('the file does not have the size the catalog gives');
    if (item.encoding === 'delta-x-gzip')
      for (let at = 0; at < voxels.length; at += nx)
        for (let x = at + 1, last = voxels[at]; x < at + nx; x++) voxels[x] = last = (last + voxels[x]) & 255;
    const map = item.surfaceLevel ? blocks(voxels, item.size) : null;
    if (map) half = halve(voxels, item.size);
    postMessage({ voxels, map }, [voxels.buffer, ...(map ? [map.data.buffer] : [])]);
  } catch (e) {
    postMessage({ error: e.message });
  }
};
