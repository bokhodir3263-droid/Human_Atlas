// Source-matched VOXEL-MAN cryosections. Each compact volume stores only voxels
// carrying that mesh's labels. No projected image from another specimen.
import * as T from 'three';

const root = new URL('../../data/', import.meta.url);
import { sioGrid, sampleVoxel, project } from './scan-probe.mjs';
const toLinear = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

let catalog;
const index = () =>
  (catalog ??= fetch(new URL('catalog/textures.json', root))
    .then((r) => {
      if (!r.ok) throw Error('Specimen colour index unavailable.');
      return r.json();
    })
    .catch((error) => {
      catalog = null;
      throw error;
    }));
// Request the matching volume while the surface is still decoding.
const early = new Map();
export async function prefetchSpecimen(item, signal) {
  try {
    const { models } = await index();
    for (const id of new Set(item.parts.map((p) => p.specimen || item.model))) {
      if (signal.aborted || early.size >= 4) return;
      const file = models[id]?.file;
      if (!file || early.has(file)) continue;
      early.set(
        file,
        fetch(new URL(file, root), { signal }).catch(() => null),
      );
      signal.addEventListener('abort', () => early.delete(file), { once: true });
    }
  } catch {
    // The regular request reports a missing index.
  }
}
async function volume(item, signal) {
  const catalog = await index();
  const entries = new Map();
  for (const part of item.parts) {
    const id = part.specimen || item.model,
      entry = catalog.models[id];
    if (
      catalog.format !== 'sio-rgb-1' ||
      !entry ||
      entry.geometrySha256 !== (part.geometrySha256 || item.sha256) ||
      !entry.parts.some((p) => p.key === part.key)
    )
      throw Error('Specimen colour and geometry versions differ.');
    entries.set(id, entry);
  }
  return [...entries.values()];
}

// Bound decompression concurrency in large multi-organ views.
async function visit(entries, signal, work) {
  const remaining = entries.values();
  async function next() {
    for (const entry of remaining) {
      signal.throwIfAborted();
      await work(entry);
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, entries.length) }, next));
}

// Shared with the Duke full-grid sections. Every study has its own affine,
// labels and geometry pins. Only SIO carries measured RGB samples.
export async function unpack(entry, signal) {
  const started = early.get(entry.file);
  early.delete(entry.file);
  const r = (await started) || (await fetch(new URL(entry.file, root), { signal }));
  if (!r.ok) throw Error('Specimen sections unavailable.');
  let buffer = await r.arrayBuffer();
  // A static host may have already applied content decoding.
  if (buffer.byteLength !== entry.rawBytes && new Uint8Array(buffer)[0] === 31)
    buffer = await new Response(
      new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip')),
    ).arrayBuffer();
  signal.throwIfAborted();
  if (buffer.byteLength !== entry.rawBytes) throw Error('Truncated specimen volume.');
  return buffer;
}
export async function readVolume(item, entry, grid, signal, rgb) {
  const buffer = await unpack(entry, signal);
  let offset = 0;
  const pieces = new Map();
  for (const part of entry.parts) {
    if (item.parts.some((p) => p.key === part.key))
      pieces.set(part.key, readPart(part, buffer, offset, grid, rgb));
    offset += 6 * part.runs + (rgb === 'gray' ? 1 : rgb ? 3 : 0) * part.voxels;
  }
  if (offset !== buffer.byteLength) throw Error('Invalid specimen index.');
  return pieces;
}

// Indexed horizontal runs, with one compact jump table per part. Empty space
// between the labelled voxels costs no RGB storage.
function readPart(part, buffer, offset, grid, withRGB) {
  const [, ROWS, COLS] = grid.shape;
  const {
    runs,
    voxels,
    origin: [s0, r0, c0],
    size: [slices, rows, cols],
  } = part;
  const raw = new DataView(buffer, offset);
  const rowIndex = new Uint32Array(slices * rows + 1),
    starts = new Uint16Array(runs),
    stops = new Uint16Array(runs),
    pixels = withRGB ? new Int32Array(runs) : null;
  let example;
  let nextRow = 0,
    count = 0,
    n = 0,
    end = 0;
  for (let i = 0; i < runs; i++) {
    n += raw.getUint32(i * 4, true);
    const c = n % COLS,
      scanline = (n / COLS) | 0,
      s = (scanline / ROWS) | 0,
      r = scanline % ROWS;
    const length = raw.getUint16(4 * runs + 2 * i, true);
    const row = (s - s0) * rows + r - r0;
    if (
      n < end ||
      s < s0 ||
      s >= s0 + slices ||
      r < r0 ||
      r >= r0 + rows ||
      c < c0 ||
      c + length > c0 + cols ||
      !length
    )
      throw Error('Invalid specimen run.');
    while (nextRow <= row) rowIndex[nextRow++] = i;
    starts[i] = c;
    stops[i] = c + length;
    if (withRGB) pixels[i] = count - c;
    // A documented in-mask sample: midpoint of the run containing the
    // median voxel in file order. This is not a computed anatomical center.
    if (!example && count + length > Math.floor(voxels / 2))
      example = { x: c + Math.floor(length / 2), y: s, z: r };
    count += length;
    end = n + length;
  }
  rowIndex.fill(runs, nextRow);
  if (count !== voxels) throw Error('Invalid specimen sample count.');
  const start = offset + runs * 6;
  const gray = withRGB === 'gray' ? new Uint8Array(buffer, start, voxels) : null;
  const rgb = withRGB && !gray ? decodeRGB(buffer, start, voxels) : null;
  // c,s,r denote column, slice and row, respectively. Only SIO numbers
  // slices from superior to inferior. Duke k increases superiorly.
  function index(c, s, r) {
    if (c < c0 || s < s0 || r < r0 || c >= c0 + cols || s >= s0 + slices || r >= r0 + rows) return -1;
    const row = (s - s0) * rows + r - r0;
    for (let i = rowIndex[row], end = rowIndex[row + 1]; i < end; i++) {
      if (c < starts[i]) break;
      if (c < stops[i]) return pixels ? pixels[i] + c : 0;
    }
    return -1;
  }
  return { index, rgb, gray, voxels, example, s0, r0, c0, slices, rows, cols };
}

function decodeRGB(buffer, offset, voxels) {
  const rgb = new Uint8Array(voxels * 3),
    planes = new Uint8Array(buffer, offset, 3 * voxels);
  let green = 0,
    redDifference = 0,
    blueDifference = 0;
  for (let i = 0; i < voxels; i++) {
    green += planes[i];
    redDifference += planes[i + voxels];
    blueDifference += planes[i + 2 * voxels];
    rgb[i * 3] = green + redDifference;
    rgb[i * 3 + 1] = green;
    rgb[i * 3 + 2] = green + blueDifference;
  }
  return rgb;
}

// At a marching-cubes edge the vertex is halfway between two neighbouring
// centres. Take the nearest labelled corner of that grid cell. This also
// handles ambiguous marching-cubes cells with an interior vertex. Snap tiny
// Draco quantisation errors at integer coordinates, never move the geometry.
function matchVertex(samples, x, y, z) {
  const c = Math.round(x),
    s = Math.round(y),
    r = Math.round(z);
  let pixel = samples.index(c, s, r);
  if (pixel !== -1) return pixel;
  const dc = x - c,
    ds = y - s,
    dr = z - r;
  let distance = Infinity;
  const lastC = Math.abs(dc) < 0.005 ? c : c + Math.sign(dc);
  const lastS = Math.abs(ds) < 0.005 ? s : s + Math.sign(ds);
  const lastR = Math.abs(dr) < 0.005 ? r : r + Math.sign(dr);
  for (let a = Math.min(c, lastC); a <= Math.max(c, lastC); a++)
    for (let b = Math.min(s, lastS); b <= Math.max(s, lastS); b++)
      for (let d = Math.min(r, lastR); d <= Math.max(r, lastR); d++) {
        const current = samples.index(a, b, d);
        if (current === -1) continue;
        const dist = (a - x) ** 2 + (b - y) ** 2 + (d - z) ** 2;
        if (dist < distance) {
          pixel = current;
          distance = dist;
        }
      }
  if (pixel === -1) throw Error('Surface vertex outside its labelled specimen grid.');
  return pixel;
}
function vertexRGB(mesh, samples) {
  const { array, count } = mesh.geometry.attributes.position;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i += 3) {
    const p =
      matchVertex(samples, array[i] * 1000 + 286, 387 - array[i + 1] * 1000, array[i + 2] * 1000 + 165) * 3;
    colors[i] = toLinear[samples.rgb[p]];
    colors[i + 1] = toLinear[samples.rgb[p + 1]];
    colors[i + 2] = toLinear[samples.rgb[p + 2]];
  }
  mesh.geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
}

function sectionIndex(grid, axis, metres) {
  return Math.round((metres * 1000 - grid.zero[axis]) / grid.step[axis]);
}

function extent({ slices, rows, cols }, axis, grid) {
  const width = axis === 'x' ? rows : cols,
    height = axis === 'y' ? rows : slices;
  const dx = axis === 'x' ? grid.step.z : grid.step.x;
  const dy = axis === 'y' ? grid.step.z : Math.abs(grid.step.y);
  return { width, height, dx, dy };
}

// In the viewer, +X is anatomical left, +Y superior and +Z anterior.
// Viewed from +X, +Y and +Z respectively, horizontal screen directions
// are −Z, +X and +X. Vertical directions are +Y, −Z and +Y.
function paint(mesh, samples, grid, axis, slice, useRGB, image, rect, plane) {
  const { s0, r0, c0, slices, rows, cols, rgb, index } = samples;
  const { data, width, height } = image;
  const xCut = axis === 'x',
    yCut = axis === 'y',
    sUp = grid.step.y > 0;
  if (
    xCut
      ? slice < c0 || slice >= c0 + cols
      : yCut
        ? slice < s0 || slice >= s0 + slices
        : slice < r0 || slice >= r0 + rows
  )
    return 0;
  const xStart = xCut ? rect.r0 + rect.rows - r0 - rows : c0 - rect.c0;
  const yStart = yCut
    ? rect.r0 + rect.rows - r0 - rows
    : sUp
      ? s0 - rect.s0
      : rect.s0 + rect.slices - s0 - slices;
  const w = xCut ? rows : cols,
    h = yCut ? rows : slices;
  // The 3D plane receives its colour via the material. Canvas pixels
  // instead need the matching sRGB identification colour directly.
  const color = plane ? 0xffffff : mesh.material.color.getHex(T.SRGBColorSpace);
  let filled = 0;
  for (let v = 0; v < h; v++) {
    const s = yCut ? slice : sUp ? s0 + v : s0 + slices - v - 1;
    const top = plane ? v + yStart : height - v - yStart - 1;
    const row = (top * width + xStart) * 4;
    for (let u = 0; u < w; u++) {
      const c = xCut ? slice : c0 + u;
      const r = xCut ? r0 + rows - u - 1 : yCut ? r0 + rows - v - 1 : slice;
      const n = index(c, s, r);
      if (n === -1) continue;
      const target = row + u * 4;
      if (useRGB === 'ct' || useRGB === 'gray') {
        data[target] = data[target + 1] = data[target + 2] = samples[useRGB][n];
        data[target + 3] = 255;
        filled++;
        continue;
      }
      data[target] = useRGB ? rgb[n * 3] : color >> 16;
      data[target + 1] = useRGB ? rgb[n * 3 + 1] : (color >> 8) & 255;
      data[target + 2] = useRGB ? rgb[n * 3 + 2] : color & 255;
      data[target + 3] = 255;
      filled++;
    }
  }
  return filled;
}

// Give each empty pixel beside the mask the mean colour of its labelled neighbours.
// Alpha stays zero. Blending at the edge then never mixes in black.
function bleed({ data, width, height }) {
  for (let y = 0, n = 0; y < height; y++)
    for (let x = 0; x < width; x++, n += 4) {
      if (data[n + 3]) continue;
      let r = 0,
        g = 0,
        b = 0,
        count = 0;
      for (let v = Math.max(0, y - 1); v <= Math.min(height - 1, y + 1); v++)
        for (let u = Math.max(0, x - 1); u <= Math.min(width - 1, x + 1); u++) {
          const k = (v * width + u) * 4;
          if (!data[k + 3]) continue;
          r += data[k];
          g += data[k + 1];
          b += data[k + 2];
          count++;
        }
      if (!count) continue;
      data[n] = r / count;
      data[n + 1] = g / count;
      data[n + 2] = b / count;
    }
}

function specimenPart(mesh, samples, grid) {
  if (samples.rgb) vertexRGB(mesh, samples);
  const { s0, r0, c0, slices, rows, cols } = samples;
  // The 3D face blends neighbouring stored samples for display, and ends at the
  // half-way line between labelled and unlabelled centres like the outer surface.
  // Linked planes, Probe and exports read the stored voxels without blending.
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      #ifdef USE_MAP
        if (sampledDiffuseColor.a < 0.46) discard;
        diffuseColor.a = opacity;
      #endif`,
    );
  };
  const section = new T.Mesh(new T.PlaneGeometry(1, 1), material);
  section.visible = false;
  mesh.add(section);
  // The parent raycaster only tests named anatomical meshes. Include a
  // section hit iff the pointer intersects a displayed, labelled pixel.
  const raycast = mesh.raycast;
  mesh.raycast = function (ray, hits) {
    raycast.call(this, ray, hits);
    if (!section.visible) return;
    const candidates = [];
    section.raycast(ray, candidates);
    const { data, width, height } = material.map.image;
    for (const h of candidates) {
      const u = Math.min(width - 1, Math.floor(h.uv.x * width));
      const v = Math.min(height - 1, Math.floor(h.uv.y * height));
      if (data[(v * width + u) * 4 + 3]) hits.push({ ...h, object: mesh });
    }
  };
  let previousAxis,
    previousIndex,
    previousRGB,
    filled = 0;
  function coordinates(axis) {
    const { width, height, dx, dy } = extent(samples, axis, grid);
    const data = new Uint8Array(width * height * 4);
    material.map?.dispose();
    material.map = new T.DataTexture(data, width, height, T.RGBAFormat, T.UnsignedByteType);
    material.map.colorSpace = T.SRGBColorSpace;
    material.map.minFilter = material.map.magFilter = T.LinearFilter;
    material.needsUpdate = true;
    section.scale.set((width * dx) / 1000, (height * dy) / 1000, 1);
    section.rotation.set(axis === 'y' ? -Math.PI / 2 : 0, axis === 'x' ? Math.PI / 2 : 0, 0);
    section.position.set(
      (grid.zero.x + grid.step.x * (c0 + (cols - 1) / 2)) / 1000,
      (grid.zero.y + grid.step.y * (s0 + (slices - 1) / 2)) / 1000,
      (grid.zero.z + grid.step.z * (r0 + (rows - 1) / 2)) / 1000,
    );
  }
  function update(axis, constant, useRGB) {
    if (mesh.material.vertexColors !== !!useRGB) {
      mesh.material.vertexColors = !!useRGB;
      mesh.material.needsUpdate = true;
    }
    // The scene assigns identification colours before each update.
    if (useRGB) mesh.material.color.setScalar(1);
    section.visible = false;
    if (!axis || !mesh.visible) return 0;
    const slice = sectionIndex(grid, axis, constant - mesh.position[axis]);
    if (previousAxis !== axis) coordinates(axis);
    if (previousAxis !== axis || previousIndex !== slice || previousRGB !== useRGB) {
      const image = material.map.image;
      image.data.fill(0);
      filled = paint(mesh, samples, grid, axis, slice, useRGB, image, samples, true);
      if (filled) bleed(image);
      material.map.needsUpdate = true;
      previousAxis = axis;
      previousIndex = slice;
      previousRGB = useRGB;
    }
    // Place one micrometre inside the kept half-space to avoid self-clipping.
    section.position[axis] = constant - mesh.position[axis] - 0.000001;
    section.visible = filled > 0;
    material.color.copy(mesh.material.color);
    material.opacity = mesh.material.opacity;
    material.transparent = mesh.material.transparent;
    material.depthWrite = mesh.material.depthWrite;
    section.renderOrder = mesh.renderOrder;
    return filled;
  }
  function dispose() {
    mesh.raycast = raycast;
    mesh.remove(section);
    section.geometry.dispose();
    material.map?.dispose();
    material.dispose();
  }
  return { mesh, samples, update, dispose };
}

// Produce orthogonal cuts on demand only. Hidden labels stay transparent.
// Separated parts no longer share an anatomical plane, so omit the panels.
function orthogonal(parts, grid, cutAxis, cutIndex, useRGB, point, cache) {
  const visible = parts.filter((p) => p.mesh.visible);
  if (!visible.length || visible.some((p) => p.mesh.position.lengthSq() > 0)) return [];
  // During gated playback keep scale and location fixed across phases.
  const boxes = visible.map((p) => grid.frameBounds?.get(p.mesh.userData.key) ?? p.samples);
  const bounds = (origin, size) => {
    const start = Math.min(...boxes.map((b) => b[origin]));
    return [start, Math.max(...boxes.map((b) => b[origin] + b[size])) - start];
  };
  const [c0, cols] = bounds('c0', 'cols'),
    [s0, slices] = bounds('s0', 'slices'),
    [r0, rows] = bounds('r0', 'rows');
  // Optional same-acquisition scan context in the multiplanar view. Only the
  // mask itself may contribute pixels to a cut face in the 3D scene.
  const context = useRGB === 'gray' && grid.context;
  const rect =
    context || (point && grid.scan)
      ? { c0: 0, cols: grid.shape[2], s0: 0, slices: grid.shape[0], r0: 0, rows: grid.shape[1] }
      : { c0, cols, s0, slices, r0, rows };
  const focus = { x: c0 + (cols >> 1), y: s0 + (slices >> 1), z: r0 + (rows >> 1) };
  if (cutAxis) focus[cutAxis] = cutIndex;
  if (point) {
    Object.assign(focus, point);
    // Keep the original zoom for cropped specimen masks unless the point
    // lies outside the visible labels, e.g. after hiding a structure.
    for (const [axis, base, size] of [
      ['x', 'c0', 'cols'],
      ['y', 's0', 'slices'],
      ['z', 'r0', 'rows'],
    ]) {
      const end = Math.max(rect[base] + rect[size], point[axis] + 1);
      rect[base] = Math.min(rect[base], point[axis]);
      rect[size] = end - rect[base];
    }
  }
  if (cache) {
    // Keys and order are stable for one volume. Include label colors because
    // selection can dim neighbors without changing their visibility.
    const key = JSON.stringify([
      rect,
      useRGB,
      visible.map((p) => [
        p.mesh.userData.key,
        useRGB ? null : p.mesh.material.color.getHex(T.SRGBColorSpace),
      ]),
    ]);
    if (cache.key !== key) {
      cache.key = key;
      cache.planes = {};
    }
  }
  return ['x', 'y', 'z'].map((axis) => {
    const { width, height, dx, dy } = extent(rect, axis, grid);
    const index = focus[axis];
    const plane = { axis, index, rect, sUp: grid.step.y > 0, focus };
    const cross = project(plane, focus).map((t) => Math.max(0, Math.min(1, t)));
    const prior = cache?.planes[axis];
    if (prior?.index === index) return { ...prior, ...plane, cross };
    const pixels = new Uint8ClampedArray(width * height * 4);
    const image = { data: pixels, width, height };
    let voxels = 0;
    for (const { mesh, samples } of visible)
      voxels += paint(mesh, samples, grid, axis, index, useRGB, image, rect, false);
    if (context) {
      const {
        shape: [nz, ny, nx],
        origin: [z0, y0, x0],
        stride: [sz, sy, sx],
        values,
      } = context;
      // Accent only the inside boundary of the segmentation in the 2D
      // context view. Copy alpha before writing outside-mask intensities.
      const mask = new Uint8Array(width * height);
      for (let n = 0; n < mask.length; n++) mask[n] = pixels[n * 4 + 3];
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const n = x + y * width,
            off = n * 4;
          if (mask[n]) {
            if (!x || x === width - 1 || !mask[n - 1] || !mask[n + 1] || !mask[n - width] || !mask[n + width])
              pixels.set([62, 221, 218, 255], off);
            continue;
          }
          const c = axis === 'x' ? index : x,
            r = axis === 'x' ? rect.rows - x - 1 : axis === 'y' ? y : index;
          const s = axis === 'y' ? index : grid.step.y > 0 ? rect.slices - 1 - y : y;
          if (c < 0 || r < 0 || s < 0 || c >= rect.cols || r >= rect.rows || s >= rect.slices) continue;
          const iz = Math.round((s - z0) / sz),
            iy = Math.round((r - y0) / sy),
            ix = Math.round((c - x0) / sx);
          if (iz < 0 || iy < 0 || ix < 0 || iz >= nz || iy >= ny || ix >= nx) continue;
          const gs = values[(iz * ny + iy) * nx + ix];
          pixels[off] = pixels[off + 1] = pixels[off + 2] = gs;
          pixels[off + 3] = 255;
        }
    }
    const slice = { ...plane, width, height, pixels, aspect: (width * dx) / (height * dy), cross, voxels };
    if (cache) cache.planes[axis] = slice;
    return slice;
  });
}

export function sectionController(meshes, pieces, grid, signal, phase = null) {
  signal.throwIfAborted();
  const parts = [];
  // At most one backing image per plane for static volumes. Do not retain
  // another set of section images for every frame of a cine sequence.
  const cache = phase === null || phase === false ? {} : null;
  const dispose = () => {
    for (const p of parts) p.dispose();
  };
  try {
    for (const mesh of meshes) {
      const voxels = pieces.get(mesh.userData.key);
      if (!voxels) throw Error('Missing specimen labels for ' + mesh.userData.key);
      parts.push(specimenPart(mesh, voxels, grid));
    }
  } catch (error) {
    dispose();
    throw error;
  }
  signal.addEventListener('abort', dispose, { once: true });
  let report = {};
  function update(axis, constant, enabled = true, point, origin, passing = false) {
    const rgb = phase === null ? enabled : grid.scan && enabled ? 'gray' : false;
    // Planes drawn during a transition never replace the reported position.
    if (passing) {
      for (const p of parts) p.update(axis, constant, rgb);
      return;
    }
    const sectionVoxels = parts.reduce((total, p) => total + p.update(axis, constant, rgb), 0);
    const moved = meshes.some((m) => m.visible && m.position.lengthSq() > 0);
    report = {
      ...(phase === null
        ? { specimenRGB: !!rgb, sectionCT: rgb === 'ct' && !!axis }
        : { sectionLabels: true, sectionPhase: phase === false ? null : phase }),
      ...(grid.scan ? { scan: grid.scan, scanTexture: !!rgb, scanContext: !!(grid.context && rgb) } : {}),
      sectionAxis: axis || null,
      sectionIndex: axis && !moved ? sectionIndex(grid, axis, constant) : null,
      sectionVoxels,
      ...(point && !moved && axis ? { voxel: sampleVoxel(parts, grid, point, origin) } : {}),
    };
  }
  return {
    update,
    inside: (active) => {
      const visible = parts.filter((p) => p.mesh.visible);
      const selected = visible.filter((p) => active.has(p.mesh.userData.key));
      const pool = selected.length ? selected : visible;
      return pool.sort((a, b) => b.samples.voxels - a.samples.voxels)[0]?.samples.example;
    },
    report: () => report,
    slices: () =>
      orthogonal(
        parts,
        grid,
        report.sectionAxis,
        report.sectionIndex,
        report.scanTexture ? 'gray' : report.sectionCT ? 'ct' : report.specimenRGB,
        report.voxel?.indices,
        cache,
      ),
  };
}

export async function specimenTextures(item, meshes, scene, signal) {
  if (item.source !== 'sio') return null;
  const entries = await volume(item, signal),
    pieces = new Map();
  await visit(entries, signal, async (entry) => {
    const loaded = await readVolume(item, entry, sioGrid, signal, true);
    for (const [k, v] of loaded) {
      if (pieces.has(k)) throw Error('Repeated specimen key.');
      pieces.set(k, v);
    }
  });
  const result = sectionController(meshes, pieces, sioGrid, signal);
  // The optional CT uses the identical masked-voxel order, with no colour transform.
  let loaded = false;
  result.loadCT = async () => {
    if (loaded) return;
    await visit(entries, signal, async (entry) => {
      const buffer = await unpack(entry.ct, signal);
      let offset = 0;
      for (const part of entry.parts) {
        const sample = pieces.get(part.key);
        if (sample) sample.ct = new Uint8Array(buffer, offset, part.voxels);
        offset += part.voxels;
      }
      if (offset !== buffer.byteLength) throw Error('Invalid CT voxel count.');
    });
    loaded = true;
  };
  return result;
}
