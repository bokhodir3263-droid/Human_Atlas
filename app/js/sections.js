// Synchronized sections in the DICOM coordinate system of one Visible Human series.
// Rendering touches only the displayed planes. Keep three lossless slabs at most.
import { el } from './ui.js';
import { steadyFetch } from './steady-fetch.mjs';
import { choice } from './field.js';
const base = new URL('../../data/sections/', import.meta.url);
const presets = { general: [1400, 150], soft: [400, 40], bone: [2000, 480], lung: [1500, -500], brain: [100, 40] };
const targets = {
  F: {
    head: 1620,
    neck: 1534,
    chest: 1360,
    abdomen: 1110,
    pelvis: 924,
    thighs: 712,
    knees: 518,
    calves: 310,
    feet: 68,
  },
  M: { head: 1136, neck: 1032, chest: 847, abdomen: 624, pelvis: 421, thighs: 161 },
};
// Navigation waypoints chosen from the scan overviews, without a segmentation claim.
function waypoint(series, name) {
  const xy = {
    F: {
      feet: [200, 250],
      calves: [187, 282],
      knees: [170, 248],
      thighs: [143, 248],
      head: [249, 256],
      neck: [249, 228],
    },
    M: { thighs: [139, 260], head: [243, 252], neck: [251, 216] },
  }[series][name];
  return [...(xy || [256, 251]), targets[series][name]];
}
const cap = (v, max) => Math.max(0, Math.min(max, Math.round(v)));
const title = (s) => s[0].toUpperCase() + s.slice(1);
const btn = (text, onclick, desc = text) =>
  el('button', { type: 'button', text, onclick, 'aria-label': desc, title: desc });
const tag = (text, cls) => el('span', { text, class: cls });
const slider = (name, min, max, value, change) =>
  el('input', { type: 'range', min, max, value, 'aria-label': name, oninput: (e) => change(+e.target.value) });
const link = (text, href) => el('a', { text, href });
async function unpack(info, signal, length, from = base) {
  if (!info) throw Error('Missing section');
  const r = await steadyFetch(new URL(info.file, from), { signal });
  if (!r.ok) throw Error('Could not load ' + info.file);
  let data = await r.arrayBuffer();
  if (new Uint8Array(data)[0] === 31)
    data = await new Response(
      new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')),
    ).arrayBuffer();
  signal.throwIfAborted();
  if (data.byteLength !== length) throw Error('Section size mismatch');
  return data;
}
export async function sections(root, parts, signal) {
  const status = el('p', { class: 'ct-status', text: 'Loading Visible Human CT…', role: 'status' });
  root.append(status);
  try {
    const r = await steadyFetch(new URL('../catalog/sections.json', base), { signal });
    if (!r.ok) throw Error('CT catalog unavailable');
    const catalog = await r.json();
    signal.throwIfAborted();
    await reader(root, parts, signal, catalog, status);
  } catch (e) {
    if (!signal.aborted) {
      status.textContent = 'This scan could not open. ' + e.message + '. ';
      status.append(btn('Reload', () => location.reload()));
    }
  }
}

async function reader(root, parts, signal, catalog, status) {
  const series = parts[1] === 'M' ? 'M' : 'F',
    record = catalog.records[series];
  const jumps = targets[series],
    count = record.count,
    size = [512, 512, count];
  const params = parts[2]?.split(',').map(Number);
  const at =
    params?.length === 3 && params.every(Number.isFinite)
      ? params.map((n, i) => cap(n, size[i] - 1))
      : waypoint(series, Object.hasOwn(jumps, parts[2]) ? parts[2] : 'chest');
  const custom = parts[3]?.split(',').map(Number);
  let [width, center] =
    custom?.length === 2 && custom.every(Number.isFinite)
      ? [Math.max(1, cap(custom[0], 4000)), Math.max(-1024, Math.min(custom[1], 2048))]
      : presets.general;
  let volume,
    factor = 4,
    dim = 128,
    depth,
    projection,
    mip = false,
    crosshair = true,
    zoom = 1;
  const windows = new Map(),
    native = new Map(),
    panels = [];
  const slab = () => Math.floor(at[2] / catalog.slab),
    row = () => (at[2] % catalog.slab) * 512 * 512;
  let pending = null,
    timer = 0,
    frame = 0,
    detailStatus = '';
  const current = el('output', { class: 'ct-voxel', 'aria-label': 'Selected voxel' });
  const windowLabel = tag('', 'ct-wl');
  const depths = tag('', 'ct-coverage');
  const nativeLabel = tag('', 'ct-native');
  const wrap = el('div', { class: 'work ct-work' });
  const mode = choice(
    'CT series',
    [
      ['F', 'Female · head to feet'],
      ['M', 'Male · head to thighs'],
    ],
    series,
    (key) => {
      const nearest = nearestRegion();
      location.hash = '#/sections/' + key + '/' + (targets[key][nearest] ? nearest : 'thighs');
    },
  );
  const jumpsBar = el('nav', { 'aria-label': 'Jump to a CT region', class: 'ct-jumps' });
  const nearestRegion = () =>
    Object.keys(jumps).reduce((a, b) => (Math.abs(at[2] - jumps[a]) <= Math.abs(at[2] - jumps[b]) ? a : b));
  for (const name of Object.keys(jumps)) {
    const b = btn(title(name), () => {
      zoom = 1;
      zoomButton.textContent = 'Zoom 1×';
      move(waypoint(series, name));
    });
    b.dataset.region = name;
    jumpsBar.append(b);
  }
  const ranges = [
    slider('Window width', 1, 4000, width, (n) => {
      width = n;
      draw();
    }),
    slider('Window level', -1024, 2048, center, (n) => {
      center = n;
      draw();
    }),
  ];
  const bar = el('div', { class: 'ct-window seg', role: 'group', 'aria-label': 'Tissue contrast' });
  for (const [key, [w, c]] of Object.entries(presets)) {
    const b = btn(key === 'soft' ? 'Soft tissue' : title(key), () => {
      width = w;
      center = c;
      ranges[0].value = w;
      ranges[1].value = c;
      draw();
    });
    windows.set(b, [w, c]);
    bar.append(b);
  }
  const zoomButton = btn(
    'Zoom 1×',
    () => {
      zoom = zoom >= 3 ? 1 : zoom + 1;
      zoomButton.textContent = 'Zoom ' + zoom + '×';
      draw();
    },
    'Change magnification of all three sections',
  );
  const hairButton = btn(
    'Crosshair',
    () => {
      crosshair = !crosshair;
      draw();
    },
    'Show or hide the lines through the selected point',
  );
  const reset = btn('Reset', () => {
    zoom = 1;
    zoomButton.textContent = 'Zoom 1×';
    mip = false;
    crosshair = true;
    solo(-1);
    windows.keys().next().value.click();
    move([256, 251, jumps.chest]);
  });
  const head = el(
    'div',
    { class: 'work-head ct-head' },
    el('h1', { text: 'Head-to-foot CT' }),
    bar,
    el('div', { class: 'tools' }, zoomButton, hairButton, reset),
  );
  const side = el(
    'aside',
    { class: 'page-side ct-side' },
    mode,
    el('h2', { text: 'Region' }),
    jumpsBar,
    el('h2', { text: 'Contrast' }),
    el(
      'div',
      { class: 'ct-range', title: 'Width sets how many CT values span black to white. Level sets the middle value.' },
      el('label', {}, 'Width', ranges[0]),
      el('label', {}, 'Level', ranges[1]),
      windowLabel,
    ),
  );
  const wall = el('div', { class: 'ct-wall' });
  const source = el('a', {
    href: catalog.url,
    target: '_blank',
    rel: 'noopener',
    text: 'Visible Human · NLM / Iowa · CC0 ↗',
  });
  const foot = el('div', { class: 'tray ct-foot' }, current, nativeLabel, depths, source);
  const details = el(
    'div',
    { class: 'ct-notes' },
    tag(
      'Donor CT for study. All three sections pass through one point. Region buttons are approximate, and the edges of the arms can be cropped.',
      '',
    ),
    el(
      'div',
      {},
      link('Abdominal CT with 66 outlined parts', '#/radiology/ct'),
      link('Brain MRI', '#/radiology/mr'),
    ),
  );
  side.append(details);
  wrap.append(head, side, wall, foot);
  root.replaceChildren(wrap, status);
  let expanded = -1;
  function solo(index) {
    expanded = index === expanded ? -1 : index;
    wall.classList.toggle('solo', expanded !== -1);
    for (const [i, panel] of panels.entries()) {
      panel.box.hidden = expanded !== -1 && i !== expanded;
      panel.expand.textContent = expanded === i ? 'Restore' : 'Expand';
    }
    draw();
  }
  function move(xyz) {
    const prev = slab();
    xyz.forEach((n, i) => (at[i] = cap(n, size[i] - 1)));
    if (!native.has(slab()) && (prev !== slab() || pending === null)) requestNative();
    if (native.has(slab()) && detailStatus) {
      detailStatus = '';
      status.hidden = true;
    }
    draw();
  }
  function adjust(axis, step) {
    const next = at.slice();
    next[axis] += step;
    move(next);
  }
  function plane(name, axis, u, v, labels) {
    const i = panels.length;
    const canvas = el('canvas', {
      tabindex: 0,
      role: 'img',
      'aria-label': name + ' section. Click or drag to move the crosshair. Use arrow keys to step between slices.',
    });
    const ctx = canvas.getContext('2d', { alpha: false });
    const marker = el('span', { class: 'ct-pointer' });
    const image = el('div', { class: 'ct-pixels' }, canvas, marker);
    const well = el('div', { class: 'ct-well' }, image, ...labels.map((s, j) => tag(s, 'ct-axis axis' + j)));
    const range = slider(name + ' slice', 0, size[axis] - 1, at[axis], (n) => adjust(axis, n - at[axis]));
    const value = el('output');
    const expand = btn('Expand', () => solo(i), 'Expand ' + name);
    const projectionButton = btn(
      'Brightest',
      () => {
        mip = !mip;
        draw();
      },
      'Show the brightest value through all depths (maximum intensity projection)',
    );
    const tools = el(
      'div',
      { class: 'ct-pane-top' },
      el('h2', { text: name }),
      value,
      axis === 1 ? projectionButton : null,
      expand,
    );
    const meta = tag('', 'ct-meta');
    const controls = el(
      'div',
      { class: 'ct-scrub' },
      btn('−', () => adjust(axis, -1), 'Previous ' + name + ' slice'),
      range,
      btn('+', () => adjust(axis, 1), 'Next ' + name + ' slice'),
    );
    const box = el('section', { class: 'ct-pane', 'data-plane': name.toLowerCase() }, tools, well, meta, controls);
    wall.append(box);
    const panel = {
      box,
      well,
      ctx,
      canvas,
      marker,
      range,
      value,
      meta,
      expand,
      projectionButton,
      axis,
      u,
      v,
      image,
    };
    panels.push(panel);
    function point(e) {
      const rect = dragRect || canvas.getBoundingClientRect();
      const next = at.slice();
      next[u] = ((e.clientX - rect.left) / rect.width) * size[u] - 0.5;
      const y = (e.clientY - rect.top) / rect.height;
      next[v] = (v === 2 ? 1 - y : y) * size[v] - 0.5;
      move(next);
    }
    let dragRect;
    canvas.onlostpointercapture = () => {
      dragRect = null;
    };
    canvas.onpointerdown = (e) => {
      if (e.button !== 0) return;
      dragRect = canvas.getBoundingClientRect();
      canvas.setPointerCapture(e.pointerId);
      point(e);
    };
    canvas.onpointermove = (e) => {
      if (canvas.hasPointerCapture(e.pointerId)) point(e);
    };
    canvas.onwheel = (e) => {
      if (!e.deltaY || e.ctrlKey || (axis === 1 && mip)) return;
      e.preventDefault();
      adjust(axis, Math.sign(e.deltaY) * (e.shiftKey ? 10 : 1));
    };
    canvas.onkeydown = (e) => {
      const dir = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1 }[e.key];
      if (dir) {
        e.preventDefault();
        adjust(axis, dir * (e.shiftKey ? 10 : 1));
      }
      if (e.key === 'Escape') solo(-1);
    };
  }
  plane('Axial', 2, 0, 1, ['R', 'L', 'A', 'P']);
  plane('Coronal', 1, 0, 2, ['R', 'L', 'S', 'I']);
  plane('Sagittal', 0, 1, 2, ['A', 'P', 'S', 'I']);
  const ro = new ResizeObserver(() => draw());
  panels.forEach((p) => ro.observe(p.well));
  signal.addEventListener(
    'abort',
    () => {
      ro.disconnect();
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      pending?.abort();
    },
    { once: true },
  );
  const lut = new Int16Array(256).map((_, i) =>
    Math.round(i <= 54 ? i * 16 - 1024 : i <= 154 ? (i - 54) * 4 - 160 : 240 + ((i - 154) * 1808) / 101),
  );
  function draw() {
    if (!frame && !signal.aborted) frame = requestAnimationFrame(render);
  }
  function render() {
    frame = 0;
    if (!volume || signal.aborted) return;
    const source = native.get(slab());
    const n = at[2] + 1;
    const coordinate = at.join(', ');
    current.textContent = 'X ' + at[0] + '   Y ' + at[1] + '   Z ' + at[2] + ' mm';
    nativeLabel.textContent = source
      ? source[row() + at[1] * 512 + at[0]] + ' HU · native voxel'
      : 'Loading native voxel…';
    depths.textContent = record.coverage + ' · ' + count.toLocaleString('en-US') + ' axial images';
    windowLabel.textContent = 'W ' + width + ' / L ' + center;
    hairButton.setAttribute('aria-pressed', crosshair);
    for (const [b, [w, c]] of windows) b.setAttribute('aria-pressed', width === w && center === c);
    const nearest = nearestRegion();
    for (const b of jumpsBar.children) b.setAttribute('aria-pressed', nearest === b.dataset.region);
    const lo = center - width / 2,
      scale = 255 / width;
    const gray = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) gray[i] = (lut[i] - lo) * scale;
    for (const panel of panels) {
      if (panel.box.hidden) continue;
      const { axis, u, v, ctx, canvas, marker, well, image, range, value, meta, projectionButton } = panel;
      const full = axis === 2 && source,
        maxView = axis === 1 && mip;
      const div = full ? 1 : factor,
        w = 512 / div,
        h = v === 2 ? depth : w;
      const pixelsPerUnit = zoom * Math.min((well.clientWidth - 16) / size[u], (well.clientHeight - 16) / size[v]);
      image.style.width = size[u] * pixelsPerUnit + 'px';
      image.style.height = size[v] * pixelsPerUnit + 'px';
      const fu = (at[u] + 0.5) / size[u],
        fv = v === 2 ? 1 - (at[v] + 0.5) / size[v] : (at[v] + 0.5) / size[v];
      image.style.left = well.clientWidth / 2 - (zoom === 1 ? 0.5 : fu) * size[u] * pixelsPerUnit + 'px';
      image.style.top = well.clientHeight / 2 - (zoom === 1 ? 0.5 : fv) * size[v] * pixelsPerUnit + 'px';
      marker.hidden = !crosshair;
      marker.style.left = fu * 100 + '%';
      marker.style.top = fv * 100 + '%';
      range.value = at[axis];
      range.disabled = maxView;
      projectionButton.setAttribute('aria-pressed', maxView);
      const planeIndex = Math.min(Math.round(at[axis] / div), Math.ceil(size[axis] / div) - 1);
      value.textContent = maxView ? 'All depths' : (axis === 2 ? n : at[axis] + 1) + ' / ' + size[axis];
      meta.textContent = full
        ? 'Native · 512 × 512 · 1 mm'
        : maxView
          ? 'Maximum intensity · ' + factor + ' mm'
          : (axis === 2 ? 'Preview' : 'Reformatted') + ' · ' + factor + ' mm grid · ' + planeIndex * div + ' mm';
      const signature = [factor, !!full, maxView, planeIndex, width, center].join('_');
      if (canvas.dataset.render === signature) continue;
      canvas.dataset.render = signature;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const img = ctx.createImageData(w, h);
      const pixels = new Uint32Array(img.data.buffer);
      for (let y = 0, p = 0; y < h; y++) {
        let offset =
          axis === 2
            ? (full ? row() : planeIndex * w * w) + y * w
            : (h - y - 1) * w * w + (axis === 1 ? planeIndex * w : planeIndex);
        for (let x = 0; x < w; x++, p++) {
          const a = full
            ? Math.max(0, Math.min(255, (source[offset + x] - lo) * scale)) | 0
            : gray[maxView ? projection[(h - y - 1) * w + x] : volume[offset + x * (axis === 0 ? w : 1)]];
          pixels[p] = 0xff000000 | (a * 0x010101);
        }
      }
      ctx.putImageData(img, 0, 0);
    }
    if (location.hash.startsWith('#/sections/')) {
      history.replaceState(
        null,
        '',
        '#/sections/' + series + '/' + coordinate.replaceAll(' ', '') + '/' + width + ',' + center,
      );
    }
    if (detailStatus) {
      status.hidden = false;
      status.textContent = detailStatus;
    }
  }
  function requestNative() {
    clearTimeout(timer);
    if (pending?.index === slab()) return;
    pending?.abort();
    const key = slab(),
      controller = new AbortController();
    controller.index = key;
    pending = controller;
    timer = setTimeout(async () => {
      try {
        const len = Math.min(catalog.slab, count - key * catalog.slab) * 512 * 512;
        const a = new Int16Array(await unpack(record.native[key], controller.signal, len * 2, catalog.slabs));
        for (let i = 0; i < len; i += 512) for (let j = i + 1; j < i + 512; j++) a[j] += a[j - 1];
        if (native.size >= 3) native.delete(native.keys().next().value);
        native.set(key, a);
        if (slab() === key) {
          detailStatus = '';
          status.hidden = true;
          draw();
        }
      } catch (err) {
        if (!controller.signal.aborted && slab() === key) {
          detailStatus = 'Native image unavailable. Showing a reduced preview.';
          draw();
        }
      } finally {
        if (pending === controller) pending = null;
      }
    }, 95);
  }
  async function load(info, resolution) {
    const d = 512 / resolution,
      l = Math.ceil(count / resolution);
    const buffer = await unpack(info, signal, d * d * l);
    volume = new Uint8Array(buffer);
    factor = resolution;
    depth = l;
    dim = d;
    projection = new Uint8Array(depth * dim);
    for (let z = 0, p = 0; z < l; z++)
      for (let y = 0; y < d; y++)
        for (let x = 0; x < d; x++, p++) {
          const i = z * d + x;
          if (volume[p] > projection[i]) projection[i] = volume[p];
        }
    draw();
  }
  await load(record.preview, 4);
  status.hidden = true;
  requestNative();
  await load(record.detail, 2).catch(() => {
    if (!signal.aborted) {
      detailStatus = 'Showing the 4 mm overview. Higher resolution is unavailable.';
      draw();
    }
  });
}
