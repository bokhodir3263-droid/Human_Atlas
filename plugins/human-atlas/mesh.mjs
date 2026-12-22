// Read, change and write triangle meshes without installed packages.
// The atlas stores Draco-compressed GLB. Many engines need plain GLB, STL or OBJ.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { MeshoptSimplifier } from './vendor/meshoptimizer/meshopt_simplifier.mjs';

const TRIANGLES = 4,
  FLOAT = 5126,
  UINT32 = 5125,
  UINT16 = 5123,
  UINT8 = 5121;
const arrays = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

let dracoReady;
const draco = () =>
  (dracoReady ??= createRequire(import.meta.url)('./vendor/draco/draco_wasm_wrapper.js')({
    wasmBinary: fs.readFileSync(new URL('./vendor/draco/draco_decoder.wasm', import.meta.url)),
  }));

export function openGlb(bytes) {
  const view = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.toString('latin1', 0, 4) !== 'glTF' || view.readUInt32LE(4) !== 2) throw Error('Expected a GLB 2 file.');
  const end = 20 + view.readUInt32LE(12);
  return {
    json: JSON.parse(view.toString('utf8', 20, end)),
    bin: view.length > end + 8 ? view.subarray(end + 8, end + 8 + view.readUInt32LE(end)) : Buffer.alloc(0),
  };
}

function plainAccessor({ json, bin }, index) {
  const a = json.accessors[index],
    n = width[a.type],
    Type = arrays[a.componentType],
    v = json.bufferViews[a.bufferView];
  if (a.sparse || !v) throw Error('Unsupported accessor.');
  const size = n * Type.BYTES_PER_ELEMENT,
    stride = v.byteStride || size,
    start = (v.byteOffset || 0) + (a.byteOffset || 0);
  const packed = Buffer.alloc(a.count * size);
  for (let i = 0; i < a.count; i++) bin.copy(packed, i * size, start + i * stride, start + i * stride + size);
  return { data: new Type(packed.buffer, packed.byteOffset, a.count * n), size: n };
}

async function dracoPrimitive({ json, bin }, primitive) {
  const lib = await draco(),
    ext = primitive.extensions.KHR_draco_mesh_compression,
    v = json.bufferViews[ext.bufferView];
  const input = new Int8Array(bin.buffer, bin.byteOffset + (v.byteOffset || 0), v.byteLength);
  const decoder = new lib.Decoder(),
    mesh = new lib.Mesh();
  try {
    const status = decoder.DecodeArrayToMesh(input, input.length, mesh);
    if (!status.ok()) throw Error('Could not decode a mesh: ' + status.error_msg());
    const heap = { 5121: lib.DT_UINT8, 5123: lib.DT_UINT16, 5126: lib.DT_FLOAT32 };
    const read = (name) => {
      if (ext.attributes[name] === undefined) return;
      const accessor = json.accessors[primitive.attributes[name]],
        Type = arrays[accessor.componentType],
        attribute = decoder.GetAttributeByUniqueId(mesh, ext.attributes[name]),
        size = attribute.num_components(),
        bytes = mesh.num_points() * size * Type.BYTES_PER_ELEMENT,
        at = lib._malloc(bytes);
      try {
        decoder.GetAttributeDataArrayForAllPoints(mesh, attribute, heap[accessor.componentType], bytes, at);
        return { data: new Type(lib.HEAPU8.slice(at, at + bytes).buffer), size };
      } finally {
        lib._free(at);
      }
    };
    const bytes = mesh.num_faces() * 12,
      at = lib._malloc(bytes);
    let indices;
    try {
      decoder.GetTrianglesUInt32Array(mesh, bytes, at);
      indices = new Uint32Array(lib.HEAPU8.slice(at, at + bytes).buffer);
    } finally {
      lib._free(at);
    }
    return { position: read('POSITION'), normal: read('NORMAL'), color: read('COLOR_0'), indices };
  } finally {
    lib.destroy(mesh);
    lib.destroy(decoder);
  }
}

// Column-major 4 × 4 matrices, as glTF defines them.
const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function multiply(a, b) {
  const out = Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
}
function local({ matrix, translation: t = [0, 0, 0], rotation: q = [0, 0, 0, 1], scale: s = [1, 1, 1] }) {
  if (matrix) return matrix;
  const [x, y, z, w] = q;
  return [
    (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
    2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
}
const determinant = (m) =>
  m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);

// Meshes of the named nodes with node transforms applied, in the file's own frame.
export async function readParts(bytes, names) {
  const glb = openGlb(bytes),
    { json } = glb,
    wanted = names && new Set(names),
    found = new Map();
  async function visit(index, parent) {
    const node = json.nodes[index],
      world = multiply(parent, local(node));
    if (node.mesh !== undefined && (!wanted || wanted.has(node.name))) {
      const pieces = [];
      for (const primitive of json.meshes[node.mesh].primitives) {
        if ((primitive.mode ?? TRIANGLES) !== TRIANGLES) throw Error('Expected triangles in ' + node.name);
        const raw = primitive.extensions?.KHR_draco_mesh_compression
          ? await dracoPrimitive(glb, primitive)
          : {
              position: plainAccessor(glb, primitive.attributes.POSITION),
              normal: primitive.attributes.NORMAL !== undefined ? plainAccessor(glb, primitive.attributes.NORMAL) : undefined,
              color: primitive.attributes.COLOR_0 !== undefined ? plainAccessor(glb, primitive.attributes.COLOR_0) : undefined,
              indices: primitive.indices !== undefined ? Uint32Array.from(plainAccessor(glb, primitive.indices).data) : undefined,
            };
        pieces.push(place(raw, world, json.materials?.[primitive.material]));
      }
      if (found.has(node.name)) throw Error('Repeated mesh name ' + node.name);
      found.set(node.name, joinPieces(pieces));
    }
    for (const child of node.children || []) await visit(child, world);
  }
  for (const root of json.scenes[json.scene ?? 0].nodes) await visit(root, identity);
  for (const name of wanted || []) if (!found.has(name)) throw Error('Mesh not found: ' + name);
  return found;
}

function place({ position, normal, color, indices }, m, material) {
  const p = position.data,
    count = p.length / 3,
    positions = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3)
    for (let r = 0; r < 3; r++) positions[i + r] = m[r] * p[i] + m[4 + r] * p[i + 1] + m[8 + r] * p[i + 2] + m[12 + r];
  indices ??= Uint32Array.from({ length: count }, (_, i) => i);
  if (determinant(m) < 0) for (let i = 0; i < indices.length; i += 3) [indices[i], indices[i + 1]] = [indices[i + 1], indices[i]];
  // Uniform scale and rotation only change normal length. Anything else recomputes them.
  const length = (c) => Math.hypot(m[c], m[c + 1], m[c + 2]),
    uniform = Math.max(length(0), length(4), length(8)) / Math.min(length(0), length(4), length(8)) < 1.001;
  let normals;
  if (normal && uniform) {
    normals = new Float32Array(normal.data.length);
    const flip = normal.data instanceof Float32Array ? 1 : normal.data instanceof Int8Array ? 127 : 32767;
    for (let i = 0; i < normals.length; i += 3) {
      const v = [0, 1, 2].map((r) => (m[r] * normal.data[i] + m[4 + r] * normal.data[i + 1] + m[8 + r] * normal.data[i + 2]) / flip);
      const l = Math.hypot(...v) || 1;
      for (let r = 0; r < 3; r++) normals[i + r] = v[r] / l;
    }
  }
  let colors;
  if (color) {
    // Linear light, 16 bits per channel, whatever the file used.
    const top = color.data instanceof Uint16Array ? 1 : color.data instanceof Uint8Array ? 257 : 65535;
    colors = new Uint16Array(count * 3);
    for (let i = 0; i < count; i++) for (let r = 0; r < 3; r++) colors[i * 3 + r] = Math.round(color.data[i * color.size + r] * top);
  }
  return { positions, normals, colors, indices, base: material?.pbrMetallicRoughness?.baseColorFactor };
}
function joinPieces(pieces) {
  if (pieces.length === 1) return pieces[0];
  const all = (key, Type) =>
    pieces.every((p) => p[key]) ? Type.from(pieces.flatMap((p) => Array.from(p[key]))) : undefined;
  let offset = 0;
  const indices = [];
  for (const p of pieces) {
    for (const i of p.indices) indices.push(i + offset);
    offset += p.positions.length / 3;
  }
  return {
    positions: all('positions', Float32Array),
    normals: all('normals', Float32Array),
    colors: all('colors', Uint16Array),
    indices: Uint32Array.from(indices),
    base: pieces[0].base,
  };
}

export function bounds(positions) {
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3)
    for (let r = 0; r < 3; r++) {
      if (positions[i + r] < min[r]) min[r] = positions[i + r];
      if (positions[i + r] > max[r]) max[r] = positions[i + r];
    }
  return { min, max };
}

function smoothNormals({ positions, indices }) {
  const out = new Float32Array(positions.length);
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t] * 3, indices[t + 1] * 3, indices[t + 2] * 3];
    const u = [0, 1, 2].map((r) => positions[b + r] - positions[a + r]),
      v = [0, 1, 2].map((r) => positions[c + r] - positions[a + r]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const k of [a, b, c]) for (let r = 0; r < 3; r++) out[k + r] += n[r];
  }
  for (let i = 0; i < out.length; i += 3) {
    const l = Math.hypot(out[i], out[i + 1], out[i + 2]);
    if (l) for (let r = 0; r < 3; r++) out[i + r] /= l;
    else out[i + 1] = 1;
  }
  return out;
}

// Squared distance from a point to a triangle (Ericson, Real-Time Collision Detection, 5.1.5).
function gap(p, q, A, B, C) {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    sub = (i, j) => [q[i] - q[j], q[i + 1] - q[j + 1], q[i + 2] - q[j + 2]],
    off = (i) => [p[0] - q[i], p[1] - q[i + 1], p[2] - q[i + 2]],
    ab = sub(B, A),
    ac = sub(C, A);
  const at = (v, w) => [0, 1, 2].reduce((n, k) => n + (p[k] - q[A + k] - ab[k] * v - ac[k] * w) ** 2, 0);
  const ap = off(A), d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return at(0, 0);
  const bp = off(B), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return at(1, 0);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return at(d1 / (d1 - d3), 0);
  const cp = off(C), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return at(0, 1);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return at(0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 >= d3 && d5 >= d6) {
    const w = (d4 - d3) / (d4 - d3 + d5 - d6);
    return at(1 - w, w);
  }
  const all = va + vb + vc;
  return at(vb / all, vc / all);
}
// How far evenly spaced source points lie from the reduced surface. The simplifier's own
// estimate is an average that hides lost branches, so the result is measured here instead.
export function shift(source, reduced, points = 1500) {
  const { positions: q, indices } = reduced,
    { min, max } = bounds(source.positions),
    span = Math.max(...max.map((v, i) => v - min[i])) || 1,
    size = span / Math.min(48, Math.max(4, Math.cbrt(indices.length / 3) * 2)),
    cells = new Map();
  const cell = (v, i) => Math.floor((v - min[i]) / size),
    key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;
  for (let t = 0; t < indices.length; t += 3) {
    const v = [indices[t] * 3, indices[t + 1] * 3, indices[t + 2] * 3];
    const lo = [0, 1, 2].map((r) => cell(Math.min(q[v[0] + r], q[v[1] + r], q[v[2] + r]), r)),
      hi = [0, 1, 2].map((r) => cell(Math.max(q[v[0] + r], q[v[1] + r], q[v[2] + r]), r));
    for (let x = lo[0]; x <= hi[0]; x++)
      for (let y = lo[1]; y <= hi[1]; y++)
        for (let z = lo[2]; z <= hi[2]; z++) {
          const k = key(x, y, z);
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push(t);
        }
  }
  const p = source.positions,
    count = p.length / 3,
    step = Math.max(1, Math.floor(count / points));
  let largest = 0,
    sum = 0,
    checked = 0;
  for (let i = 0; i < count; i += step) {
    const v = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]],
      c = v.map(cell);
    let best = Infinity;
    // Grow a shell of cells until nothing closer can remain outside it.
    for (let r = 0; r <= 100 && best > ((r - 1) * size) ** 2 * (r > 0); r++)
      for (let x = -r; x <= r; x++)
        for (let y = -r; y <= r; y++)
          for (let z = -r; z <= r; z += Math.max(Math.abs(x), Math.abs(y)) === r || !r ? 1 : 2 * r)
            for (const t of cells.get(key(c[0] + x, c[1] + y, c[2] + z)) || [])
              best = Math.min(best, gap(v, q, indices[t] * 3, indices[t + 1] * 3, indices[t + 2] * 3));
    const d = Math.sqrt(best);
    largest = Math.max(largest, d);
    sum += d;
    checked++;
  }
  return { mean: sum / checked, largest, checked };
}

// Is the surface a closed solid? Every edge must be used once in each direction.
// Points are matched by position, because source files repeat a point to give it two normals.
export function solid({ positions: p, indices }) {
  const ids = new Map(),
    weld = new Uint32Array(p.length / 3);
  for (let i = 0; i < weld.length; i++) {
    const k = p[i * 3] + ',' + p[i * 3 + 1] + ',' + p[i * 3 + 2];
    if (!ids.has(k)) ids.set(k, ids.size);
    weld[i] = ids.get(k);
  }
  const n = ids.size,
    out = new Float64Array(indices.length),
    back = new Float64Array(indices.length);
  let edges = 0,
    six = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const v = [weld[indices[t]], weld[indices[t + 1]], weld[indices[t + 2]]];
    if (v[0] === v[1] || v[1] === v[2] || v[2] === v[0]) continue;
    for (let k = 0; k < 3; k++) {
      out[edges] = v[k] * n + v[(k + 1) % 3];
      back[edges++] = v[(k + 1) % 3] * n + v[k];
    }
    const [a, b, c] = [indices[t] * 3, indices[t + 1] * 3, indices[t + 2] * 3];
    six +=
      p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) +
      p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) +
      p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  const x = out.subarray(0, edges).sort(),
    y = back.subarray(0, edges).sort();
  let i = 0,
    k = 0,
    open = 0;
  // Edges left over after pairing each one with its opposite.
  while (i < edges || k < edges) {
    if (k >= edges || x[i] < y[k]) (open++, i++);
    else if (i >= edges || y[k] < x[i]) k++;
    else (i++, k++);
  }
  // Without closure the sum depends on the origin and means nothing.
  return open ? { closed: false, openEdges: open } : { closed: true, volume: six / 6 };
}

// Fewer triangles for games and web pages.
export async function simplify(part, target) {
  if (part.indices.length / 3 <= target) return part;
  await MeshoptSimplifier.ready;
  const [indices] = MeshoptSimplifier.simplify(part.indices, part.positions, 3, Math.max(4, Math.floor(target)) * 3, 1);
  const slots = new Int32Array(part.positions.length / 3).fill(-1);
  let count = 0;
  for (const i of indices) if (slots[i] < 0) slots[i] = count++;
  const keep = (data) => {
    if (!data) return;
    const out = new data.constructor(count * 3);
    for (let i = 0; i < slots.length; i++) if (slots[i] >= 0) out.set(data.subarray(i * 3, i * 3 + 3), slots[i] * 3);
    return out;
  };
  return {
    ...part,
    positions: keep(part.positions),
    normals: keep(part.normals),
    colors: keep(part.colors),
    indices: indices.map((i) => slots[i]),
  };
}

const pad = (b, fill = 0) => (b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4), fill)]) : b);
const raw = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
export function packGlb(json, chunks) {
  const bin = Buffer.concat(chunks.map((c) => pad(c)));
  if (bin.length) json.buffers = [{ byteLength: bin.length }];
  const text = pad(Buffer.from(JSON.stringify(json)), 0x20),
    head = Buffer.alloc(20),
    mid = Buffer.alloc(8);
  head.write('glTF', 0, 'latin1');
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(28 + text.length + bin.length, 8);
  head.writeUInt32LE(text.length, 12);
  head.write('JSON', 16, 'latin1');
  mid.writeUInt32LE(bin.length, 0);
  mid.write('BIN\0', 4, 'latin1');
  return Buffer.concat([head, text, mid, bin]);
}

// One node per part, named after the part. No extensions, so every glTF importer can read it.
export function writeGlb(parts, { copyright, generator, extras }) {
  const json = {
    asset: { version: '2.0', generator, copyright, extras },
    scene: 0,
    scenes: [{ nodes: parts.map((_, i) => i) }],
    nodes: [],
    meshes: [],
    materials: [],
    accessors: [],
    bufferViews: [],
  };
  const chunks = [],
    materials = new Map();
  let offset = 0;
  function push(data, componentType, type, count, target, more = {}) {
    const b = pad(raw(data));
    json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: b.length, target });
    chunks.push(b);
    offset += b.length;
    return json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType, type, count, ...more }) - 1;
  }
  for (const p of parts) {
    const count = p.positions.length / 3,
      attributes = { POSITION: push(p.positions, FLOAT, 'VEC3', count, 34962, bounds(p.positions)) };
    attributes.NORMAL = push(p.normals || smoothNormals(p), FLOAT, 'VEC3', count, 34962);
    if (p.colors) {
      // Four channels keep each vertex on a four-byte boundary.
      const rgba = new Uint16Array(count * 4).fill(65535);
      for (let i = 0; i < count; i++) rgba.set(p.colors.subarray(i * 3, i * 3 + 3), i * 4);
      attributes.COLOR_0 = push(rgba, UINT16, 'VEC4', count, 34962, { normalized: true });
    }
    const wide = count > 65535;
    const indices = push(wide ? p.indices : Uint16Array.from(p.indices), wide ? UINT32 : UINT16, 'SCALAR', p.indices.length, 34963);
    const base = p.colors ? [1, 1, 1, 1] : p.base || [0.8, 0.76, 0.7, 1],
      key = base.join();
    if (!materials.has(key)) {
      materials.set(key, json.materials.length);
      json.materials.push({ pbrMetallicRoughness: { baseColorFactor: base, metallicFactor: 0, roughnessFactor: 0.75 } });
    }
    json.meshes.push({ name: p.name, primitives: [{ attributes, indices, material: materials.get(key) }] });
    json.nodes.push({ name: p.name, mesh: json.meshes.length - 1, extras: p.extras });
  }
  return packGlb(json, chunks);
}

// STL and OBJ carry no axes or units of their own, so the caller states both.
export function reframe(part, { up, scale }) {
  const at = (data, k) => {
    if (!data) return;
    const out = new Float32Array(data.length);
    for (let i = 0; i < data.length; i += 3) {
      const [x, y, z] = data.subarray(i, i + 3);
      out.set(up === 'z' ? [x * k, -z * k, y * k] : [x * k, y * k, z * k], i);
    }
    return out;
  };
  return { ...part, positions: at(part.positions, scale), normals: at(part.normals, 1) };
}
export function writeStl(part, title) {
  const n = part.indices.length / 3,
    out = Buffer.alloc(84 + n * 50),
    p = part.positions;
  out.write(('Human Atlas ' + title).replace(/[^\x20-\x7e]/g, '').slice(0, 79), 0, 'latin1');
  out.writeUInt32LE(n, 80);
  for (let t = 0, at = 84; t < n; t++, at += 50) {
    const v = [0, 1, 2].map((k) => {
      const i = part.indices[t * 3 + k] * 3;
      return [p[i], p[i + 1], p[i + 2]];
    });
    const u = v[1].map((x, r) => x - v[0][r]),
      w = v[2].map((x, r) => x - v[0][r]);
    const normal = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
      l = Math.hypot(...normal) || 1;
    [...normal.map((x) => x / l), ...v.flat()].forEach((x, k) => out.writeFloatLE(x, at + k * 4));
  }
  return out;
}
export function writeObj(parts, lines) {
  const out = lines.map((l) => '# ' + l);
  let offset = 1;
  for (const p of parts) {
    out.push('o ' + p.name.replace(/\s+/g, '_'));
    for (let i = 0; i < p.positions.length; i += 3)
      out.push('v ' + [0, 1, 2].map((r) => +p.positions[i + r].toFixed(6)).join(' '));
    for (let t = 0; t < p.indices.length; t += 3)
      out.push('f ' + [0, 1, 2].map((r) => p.indices[t + r] + offset).join(' '));
    offset += p.positions.length / 3;
  }
  return Buffer.from(out.join('\n') + '\n');
}

// Recorded poses become one glTF animation. The samples stay as recorded.
export function animateGlb(bytes, { tracks, times, title, turn, copyright, extras }) {
  const { json, bin } = openGlb(bytes),
    chunks = [Buffer.from(bin)];
  let offset = pad(chunks[0]).length;
  const push = (values, type, more) => {
    const data = Float32Array.from(values);
    json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.byteLength });
    chunks.push(raw(data));
    offset += data.byteLength;
    return json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType: FLOAT, type, count: data.length / width[type], ...more }) - 1;
  };
  const input = push(times, 'SCALAR', { min: [times[0]], max: [times.at(-1)] });
  const samplers = [],
    channels = [];
  for (const { name, poses } of tracks) {
    const node = json.nodes.findIndex((n) => n.name === name);
    if (node < 0) throw Error('No bones named ' + name);
    delete json.nodes[node].matrix;
    let last;
    const turns = poses.map((p) => {
      const q = p.slice(3);
      // The same rotation has two signs. Keep neighbours on one side.
      const sign = last && q.reduce((s, v, i) => s + v * last[i], 0) < 0 ? -1 : 1,
        l = Math.hypot(...q);
      return (last = q.map((v) => (v * sign) / l));
    });
    json.nodes[node].translation = poses[0].slice(0, 3);
    json.nodes[node].rotation = turns[0];
    for (const [path, type, values] of [
      ['translation', 'VEC3', poses.flatMap((p) => p.slice(0, 3))],
      ['rotation', 'VEC4', turns.flat()],
    ]) {
      samplers.push({ input, output: push(values, type), interpolation: 'LINEAR' });
      channels.push({ sampler: samplers.length - 1, target: { node, path } });
    }
  }
  json.animations = [{ name: title, samplers, channels }];
  const scene = json.scenes[json.scene ?? 0];
  json.nodes.push({ name: title, children: scene.nodes, ...(turn ? { rotation: turn } : {}) });
  scene.nodes = [json.nodes.length - 1];
  json.asset = { ...json.asset, copyright, extras };
  return packGlb(json, chunks);
}
