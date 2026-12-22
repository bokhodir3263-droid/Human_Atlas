import { detailRegion, displayLevels, dimensions, fromPlane, project, indices } from './scan-probe.mjs';
import { icon } from './icons.js';
import { el } from './ui.js';

// Keep the cursor in native display coordinates even if the CSS canvas or
// the visible specimen crop changes. Playback samples the same grid location.
export function scanTools({ item, grid, row, full, label, settings, refresh, setOpen, scene, lens }) {
  const size = dimensions(grid.shape),
    lookup = new Map(item.parts.map((part) => [part.key, part.title]));
  let planes = [],
    detail;
  const hint =
    'Choose a point in any plane. Arrow keys move one voxel. Page Up and Page Down step through slices.';
  const probe = el('button', { class: 'org-probe', title: hint, onclick: toggle }, icon('marker'), 'Probe');
  const readout = el('output', {
    'aria-label': 'Sample at crosshairs',
    'aria-live': item.frames ? 'off' : 'polite',
  });
  const measure = el(
    'button',
    {
      title: 'Measure straight-line distance from the current voxel center',
      onclick: () => {
        settings.originVoxel = settings.originVoxel ? null : settings.voxel;
        refresh(false);
      },
    },
    icon('ruler'),
    el('span', { text: 'Measure' }),
  );
  const result = el('div', { class: 'org-reading', hidden: true }, readout, measure);
  row.append(probe, result);
  full.classList.add('org-can-probe');
  full.title = hint;
  full.tabIndex = 0;
  full.setAttribute('aria-label', 'Enlarged scan plane. ' + hint);
  full.addEventListener('click', (e) => pick(e, detail));
  full.addEventListener('keydown', (e) => nudge(e, detail));
  full.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || !detail || !settings.voxel || !e.deltaY) return;
      e.preventDefault();
      step(settings.axis, Math.sign(e.deltaY));
    },
    { passive: false },
  );

  function set(point) {
    settings.voxel = point;
    settings.originVoxel = null;
  }
  function move(next) {
    settings.voxel = Object.fromEntries(
      Object.keys(size).map((k) => [k, Math.min(size[k] - 1, Math.max(0, next[k]))]),
    );
    refresh(false);
  }
  function toggle() {
    if (settings.voxel) {
      set(null);
      refresh(false);
      return;
    }
    if (!planes.length) setOpen(true);
    const active = planes.find((s) => s.axis === settings.axis);
    if (active) move(scene.inside(settings.active) || active.focus);
  }
  function step(axis, delta) {
    const p = settings.voxel || detail?.focus;
    if (p) move({ ...p, [axis]: p[axis] + delta });
  }
  function nudge(e, slice) {
    if (!slice || e.ctrlKey || e.altKey || e.metaKey) return;
    const { axis, sUp } = slice;
    const [x, dx] = axis === 'x' ? ['z', -1] : ['x', 1];
    const [y, dy] = axis === 'y' ? ['z', -1] : ['y', sUp ? 1 : -1];
    const action = {
      ArrowRight: [x, dx],
      ArrowLeft: [x, -dx],
      ArrowUp: [y, dy],
      ArrowDown: [y, -dy],
      PageUp: [axis, 1],
      PageDown: [axis, -1],
    }[e.key];
    if (!action) return;
    e.preventDefault();
    e.stopPropagation();
    if (!settings.voxel) set(slice.focus);
    step(...action);
  }
  function pick(e, slice) {
    if (!slice) return;
    const b = e.target.getBoundingClientRect();
    const u = (e.clientX - b.left) / b.width,
      v = (e.clientY - b.top) / b.height;
    move(fromPlane(slice, ...(e.target === full ? lens.map(u, v) : [u, v])));
  }
  function update(report, slices) {
    planes = slices;
    detail = planes.find((s) => s.axis === settings.axis);
    const v = report.voxel;
    label.hidden = !!v;
    result.hidden = !v;
    probe.setAttribute('aria-pressed', String(!!v));
    if (!v) return;
    const place = v.labels.map((k) => lookup.get(k) || k).join(' + ') || 'No visible label';
    const val = v.rgb
      ? settings.ct
        ? 'CT gray ' + v.ct8
        : 'RGB ' + v.rgb.join(' ')
      : v.gray8 == null
        ? 'No exact sample'
        : 'Gray ' + v.gray8;
    const coords = indices(v.indices).replaceAll(',', ', ');
    const distance = v.from ? v.distanceMm.toFixed(1) + ' mm' : '';
    readout.replaceChildren(
      el('strong', { text: place }),
      el('span', { text: 'XYZ ' + coords + ' · ' + val }),
    );
    readout.title =
      place +
      ' · ' +
      coords +
      ' · ' +
      val +
      (v.from ? ' · From ' + indices(v.from) + ' · ' + distance : '') +
      ' · Visible masks only. Grid distances are approximate.';
    measure.lastChild.textContent = v.from ? distance : 'Measure';
    measure.setAttribute('aria-pressed', String(!!v.from));
    measure.title = v.from
      ? 'Clear measurement from ' + indices(v.from) + ' · estimated center-to-center distance'
      : 'Measure straight-line distance from this voxel center';
    measure.setAttribute('aria-label', measure.title);
  }
  return { update, pick, nudge };
}

// Draw into the sectional image only after reading the original samples.
// The amber reference is shown only when it actually intersects this slice.
export function drawProbe(canvas, slice, origin, region) {
  const ctx = canvas.getContext('2d'),
    { width: w, height: h } = canvas;
  const map = ([u, v]) =>
    region
      ? [(u * slice.width - region.x) / region.cols, (v * slice.height - region.y) / region.rows]
      : [u, v];
  const cross = map(slice.cross);
  const X = cross[0] * w,
    Y = cross[1] * h,
    unit = Math.max(0.32, Math.min(w, h) / 260);
  ctx.save();
  ctx.setLineDash([]);
  ctx.shadowColor = '#000';
  ctx.shadowBlur = unit * 2;
  ctx.strokeStyle = '#60f4e1';
  ctx.lineWidth = unit;
  const d = 4 * unit;
  ctx.beginPath();
  ctx.moveTo(0, Y);
  ctx.lineTo(X - d, Y);
  ctx.moveTo(X + d, Y);
  ctx.lineTo(w, Y);
  ctx.moveTo(X, 0);
  ctx.lineTo(X, Y - d);
  ctx.moveTo(X, Y + d);
  ctx.lineTo(X, h);
  ctx.stroke();
  if (origin && origin[slice.axis] === slice.index) {
    const [u, v] = map(project(slice, origin));
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
      ctx.strokeStyle = '#ffcb72';
      ctx.lineWidth = unit * 1.5;
      ctx.beginPath();
      ctx.arc(w * u, h * v, d, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w * u, h * v);
      ctx.lineTo(X, Y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Only the enlarged canvas is windowed. The unmodified samples, 3D scene,
// thumbnail images and numerical probe are independent of this display mapping.
export function sectionLens({ big, title, full, params, settings, sync }) {
  const scratch = el('canvas');
  const levels = [1, 2, 4, 8];
  let mag = levels.includes(+params.get('mag')) ? +params.get('mag') : 1;
  let low = Number(params.get('black') || 0),
    high = Number(params.get('white') || 255);
  if (!Number.isInteger(low) || !Number.isInteger(high) || low < 0 || high > 255 || low >= high) {
    low = 0;
    high = 255;
  }
  let current,
    region,
    gray = false;
  const minus = el(
    'button',
    { 'aria-label': 'Zoom out of section', onclick: () => zoom(mag / 2) },
    icon('minus'),
  );
  const reset = el('button', { 'aria-label': 'Fit entire section', onclick: () => zoom(1) });
  const plus = el('button', { 'aria-label': 'Zoom into section', onclick: () => zoom(mag * 2) }, icon('plus'));
  const controls = el('div', { class: 'org-mag' }, minus, reset, plus);
  const black = el('input', { type: 'range', min: 0, max: 254, 'aria-label': 'Black level' });
  const white = el('input', { type: 'range', min: 1, max: 255, 'aria-label': 'White level' });
  const lower = el('output'),
    upper = el('output');
  const restore = el('button', {
    onclick: () => {
      low = 0;
      high = 255;
      changed();
    },
    text: 'Reset',
  });
  const close = el('button', { 'aria-label': 'Close levels', onclick: () => show(false) }, icon('close'));
  const pane = el(
    'div',
    { class: 'org-window', hidden: true },
    el('div', {}, el('b', { text: 'Display levels · 8-bit' }), restore, close),
    el('label', {}, 'Black', black, lower),
    el('label', {}, 'White', white, upper),
  );
  const windowButton = el(
    'button',
    {
      class: 'org-levels',
      'aria-label': 'Adjust grayscale display',
      'aria-expanded': 'false',
      onclick: () => show(pane.hidden),
    },
    icon('controls'),
    el('span'),
  );
  const footer = el('div', { class: 'org-lens' }, controls, title, windowButton);
  title.className = 'org-slice-context';
  big.append(footer, pane);
  function show(on) {
    pane.hidden = !on;
    windowButton.setAttribute('aria-expanded', String(on));
  }
  function changed() {
    paint();
    sync();
  }
  function zoom(value) {
    if (levels.includes(value)) {
      mag = value;
      changed();
    }
  }
  black.oninput = () => {
    low = Math.min(high - 1, +black.value);
    changed();
  };
  white.oninput = () => {
    high = Math.max(low + 1, +white.value);
    changed();
  };
  function paint() {
    if (!current) return;
    const { width, height, pixels, aspect } = current;
    region = detailRegion(current, mag);
    const { x, y, cols, rows } = region;
    // Upscale in exact multiples for the overlay, leaving image pixels unsmoothed.
    full.width = cols * mag;
    full.height = rows * mag;
    const ratio = (aspect * cols * height) / (rows * width);
    full.style.setProperty('--ratio', ratio);
    full.style.aspectRatio = String(ratio);
    const values = gray ? displayLevels(pixels, low, high) : pixels;
    const out = full.getContext('2d');
    const image = new ImageData(values, width, height);
    if (mag === 1) out.putImageData(image, 0, 0);
    else {
      scratch.width = width;
      scratch.height = height;
      scratch.getContext('2d').putImageData(image, 0, 0);
      out.imageSmoothingEnabled = false;
      out.drawImage(scratch, x, y, cols, rows, 0, 0, full.width, full.height);
    }
    if (settings.voxel) drawProbe(full, current, settings.originVoxel, region);
    minus.disabled = mag === 1;
    plus.disabled = mag === 8;
    reset.textContent = mag + '×';
    windowButton.hidden = !gray;
    if (!gray) show(false);
    windowButton.lastChild.textContent = low + '–' + high;
    black.value = low;
    white.value = high;
    lower.textContent = low;
    upper.textContent = high;
  }
  return {
    update(slice, isGray) {
      current = slice;
      gray = !!isGray;
      paint();
    },
    clear() {
      current = region = null;
      show(false);
    },
    map(u, v) {
      return !region
        ? [u, v]
        : [(region.x + u * region.cols) / current.width, (region.y + v * region.rows) / current.height];
    },
    report() {
      return { sectionZoom: mag, sectionRegion: region, ...(gray ? { displayRange: [low, high] } : {}) };
    },
    write(q) {
      if (mag !== 1) q.set('mag', mag);
      if (gray && low !== 0) q.set('black', low);
      if (gray && high !== 255) q.set('white', high);
    },
  };
}
