import { surface } from './surface.js';
// Local scientific readers. A mask can only be opened on its own voxel grid.
import { el, pageHead } from './ui.js';
import { steadyFetch } from './steady-fetch.mjs';
import { projection } from './volume.js';
const base = new URL('../../data/field/', import.meta.url);
const cache = new Map();
const maxBytes = 32 * 1024 * 1024;
const external = (name, url) => el('a', { text: name, href: url, target: '_blank', rel: 'noopener' });
const button = (text, onclick) => el('button', { class: 'btn', text, onclick });
const tool = (text, onclick, props) => el('button', { type: 'button', text, onclick, ...props });
const slider = (name, min, max, value) => el('input', { type: 'range', min, max, value, 'aria-label': name });
const pretty = (key) => ({ er: 'Endoplasmic reticulum', mito: 'Mitochondria' })[key] || key.replaceAll('_', ' ');
const clamp = (x, max) => Math.max(0, Math.min(max, x));
const sizes = (arr) => arr.map((n) => +n.toPrecision(4)).join(' × ');
export function choice(name, options, value, change) {
  const menu = el(
    'select',
    { 'aria-label': name },
    ...options.map(([id, text]) => el('option', { value: id, text })),
  );
  menu.value = value;
  menu.onchange = () => change(menu.value);
  return menu;
}
async function fetchData(file, signal, expected) {
  if (cache.has(file)) {
    const hit = cache.get(file);
    cache.delete(file);
    cache.set(file, hit);
    return hit;
  }
  const r = await steadyFetch(new URL(file, base), { signal });
  if (!r.ok) throw Error('Could not load ' + file + ' (' + r.status + ')');
  let buf = await r.arrayBuffer();
  if (file.endsWith('.gz') && new Uint8Array(buf)[0] === 31) {
    buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  signal.throwIfAborted();
  if (buf.byteLength !== expected) throw Error('Unexpected size for ' + file);
  cache.set(file, buf);
  while ([...cache.values()].reduce((n, b) => n + b.byteLength, 0) > maxBytes)
    cache.delete(cache.keys().next().value);
  return buf;
}
function credit(it) {
  const line = el(
    'footer',
    { class: 'credit-line' },
    external(it.source, it.url),
    it.license === 'CC BY 4.0'
      ? external(it.license, 'https://creativecommons.org/licenses/by/4.0/')
      : external(it.license, 'https://opendatacommons.org/licenses/pddl/'),
  );
  if (it.image) line.append(external('Original image', it.image));
  if (it.antibody) line.append(external('Science (2015)', 'https://doi.org/10.1126/science.1260419'));
  if (it.method)
    line.append(
      el('details', {}, el('summary', { text: 'Preparation and limits' }), el('p', { text: it.method })),
    );
  return line;
}
function slide(host, side, it, id, signal) {
  const img = el('img', {
    src: new URL(it.file, base),
    alt: it.antibody
      ? it.title + ' immunohistochemistry · ' + it.marker + ' · ' + it.antibody
      : 'de Boer et al. Figure 1. Islet electron micrographs and elemental maps with original labels.',
    draggable: 'false',
  });
  const step = (label, text, scale) =>
    el('button', { type: 'button', 'aria-label': label, title: label, text, onclick: () => magnify(scale()) });
  const out = el('output', { 'aria-label': 'Magnification relative to the fitted image' });
  const frame = el(
    'div',
    { class: 'slide-frame', tabindex: 0, 'aria-label': 'Zoom with + and −. Pan with arrows.' },
    img,
  );
  const tray = el(
    'div',
    { class: 'tray' },
    el(
      'div',
      { class: 'zoom-tools', role: 'group', 'aria-label': 'Image zoom' },
      step('Zoom out', '−', () => k / 1.5),
      out,
      step('Zoom in', '+', () => k * 1.5),
      step('Fit the whole image', 'Fit', () => 1),
    ),
    el('small', { text: 'Drag to move · scroll or pinch to zoom' }),
  );
  let x = 0,
    y = 0,
    k = 1;
  function paint() {
    const w = frame.clientWidth,
      h = frame.clientHeight;
    const fit = Math.min(w / img.naturalWidth, h / img.naturalHeight);
    if (!isFinite(fit) || !fit) return;
    const limit = (a, m) => Math.min(Math.max(0, m), Math.max(-Math.max(0, m), a));
    x = limit(x, (img.naturalWidth * k * fit - w) / 2);
    y = limit(y, (img.naturalHeight * k * fit - h) / 2);
    img.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + k + ')';
    out.textContent = k.toFixed(1) + '×';
  }
  function magnify(to, px = 0, py = 0) {
    const scale = Math.max(1, Math.min(to, 12));
    x = px + ((x - px) * scale) / k;
    y = py + ((y - py) * scale) / k;
    k = scale;
    paint();
  }
  img.onload = paint;
  img.onerror = () => frame.replaceChildren('Image unavailable. See the credited original below.');
  frame.onwheel = (e) => {
    e.preventDefault();
    const r = frame.getBoundingClientRect();
    magnify(k * Math.exp(-e.deltaY * 0.002), e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
  };
  const pointers = new Map();
  const dist = () => {
    const [a, b] = pointers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  frame.onpointerdown = (e) => {
    frame.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
  };
  frame.onpointermove = (e) => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    const d = pointers.size === 2 ? dist() : 0;
    pointers.set(e.pointerId, e);
    if (d) magnify((k * dist()) / d);
    else {
      x += e.clientX - old.clientX;
      y += e.clientY - old.clientY;
      paint();
    }
  };
  frame.onlostpointercapture = frame.onpointercancel = frame.onpointerup = (e) => pointers.delete(e.pointerId);
  frame.onkeydown = (e) => {
    const move = { ArrowUp: [0, 40], ArrowDown: [0, -40], ArrowLeft: [40, 0], ArrowRight: [-40] }[e.key];
    if (move) {
      e.preventDefault();
      x += move[0];
      y += move[1];
      paint();
    }
    if (['+', '=', '-'].includes(e.key)) magnify(k * (e.key === '-' ? 0.8 : 1.25));
  };
  const observer = new ResizeObserver(paint);
  observer.observe(frame);
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  const note = it.antibody
    ? 'Immunohistochemistry · ' +
      it.antibody +
      '. Use the stain as tissue evidence. Individual cells are unassigned.'
    : 'Figure 1 · Panel b follows a pancreatic islet. Panel c compares granules across cells and donors. Find the β-cell column. Scale bars belong to individual panels.';
  host.append(frame, tray);
  side.append(
    el('p', { text: note }),
    el('a', {
      class: 'more-link',
      href: '#/molecule/' + it.related,
      text: 'Open a related structure, PDB ' + it.related,
    }),
  );
}
async function volume(host, side, it, id, requestMask, signal) {
  const N = it.size.reduce((a, b) => a * b),
    [nx, ny] = it.size;
  const values = new Uint8Array(await fetchData(it.file, signal, N));
  if (signal.aborted) return;
  const masks = it.masks || {},
    keys = Object.keys(masks);
  let plane = 2,
    p = it.size.map((s) => Math.floor(s / 2)),
    mask = null,
    chosen = '',
    generation = 0;
  const canvas = el('canvas', {
    tabindex: 0,
    'aria-label': 'Image section. Click to reposition the crosshair or use arrow keys.',
  });
  const frame = el('div', { class: 'slice-frame' }, canvas);
  const sides = ['west', 'north', 'east', 'south'].map((direction) =>
    el('span', { class: 'orientation ' + direction }),
  );
  const scale = el('span', { class: 'section-scale' });
  frame.append(...sides, scale);
  const coordinates = el('output', { class: 'coords' });
  const slice = slider('Section', 0, it.size[2] - 1, p[2]),
    contrast = slider('Contrast', 50, 400, 100);
  const status = el('span', { role: 'status' });
  const shape = tool('3D mask', () => {
    if (!mask || destroy) return;
    showSlices(false);
    volumeHost.hidden = false;
    shape.hidden = true;
    volumeHost.classList.add('surface');
    destroy = surface(volumeHost, it, mask, pretty(chosen), masks[chosen].count);
    toggle.textContent = 'Back to sections';
  });
  shape.disabled = true;
  shape.hidden = !keys.length;
  const axes = ['X', 'Y', 'Z'];
  const pair = () =>
    [
      [1, 2],
      [0, 2],
      [0, 1],
    ][plane];
  const offset = ([x, y, z]) => x + nx * (y + ny * z);
  const reverse = id !== 'em';
  const flip = (i, h) => (reverse ? h - i - 1 : i);
  const overlay = el('input', { type: 'checkbox', checked: true });
  function draw() {
    const [u, v] = pair(),
      w = it.size[u],
      h = it.size[v],
      a = (w * it.spacing[u]) / (h * it.spacing[v]);
    canvas.width = w;
    canvas.height = h;
    const directions = reverse
      ? [
          ['P', 'S', 'A', 'I'],
          ['L', 'S', 'R', 'I'],
          ['L', 'A', 'R', 'P'],
        ][plane]
      : ['−' + axes[u], '−' + axes[v], '+' + axes[u], '+' + axes[v]];
    sides.forEach((node, i) => (node.textContent = directions[i]));
    const box = Math.min(frame.clientWidth / a, frame.clientHeight);
    canvas.style.width = box * a + 'px';
    canvas.style.height = box + 'px';
    const px = (box * a) / (it.spacing[u] * w);
    const width =
      [500, 200, 100, 50, 20, 10, 5, 2, 1].find((d) => d * px <= Math.min(frame.clientWidth * 0.28, 120)) || 1;
    scale.style.width = width * px + 'px';
    scale.textContent = width + ' ' + it.units;
    scale.hidden = !px;
    const ctx = canvas.getContext('2d'),
      pixels = ctx.createImageData(w, h),
      q = p.slice(),
      c = +contrast.value * 0.01;
    let pos = 0;
    for (let y = 0; y < h; y++) {
      q[v] = flip(y, h);
      for (let x = 0; x < w; x++) {
        q[u] = x;
        const i = offset(q),
          g = clamp((values[i] - 128) * c + 128, 255);
        const on = overlay.checked && mask?.[i];
        pixels.data[pos++] = on ? g * 0.48 + 132 : g;
        pixels.data[pos++] = on ? g * 0.48 + 58 : g;
        pixels.data[pos++] = on ? g * 0.48 + 12 : g;
        pixels.data[pos++] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    ctx.fillStyle = 'rgba(102,237,242,.55)';
    const x = p[u],
      y = flip(p[v], h);
    ctx.fillRect(0, y, x - 3, 1);
    ctx.fillRect(x + 4, y, w - x - 4, 1);
    ctx.fillRect(x, 0, 1, y - 3);
    ctx.fillRect(x, y + 4, 1, h - y - 4);
    slice.max = it.size[plane] - 1;
    slice.value = p[plane];
    coordinates.textContent =
      'XYZ  ' +
      p.join(' · ') +
      '    /    ' +
      values[offset(p)] +
      ' of 255' +
      (mask ? '    /    ' + (mask[offset(p)] ? 'inside ' : 'outside ') + pretty(chosen) : '');
  }
  async function selectMask(key) {
    const n = ++generation;
    mask = null;
    chosen = key;
    shape.disabled = true;
    status.textContent = '';
    draw();
    if (!key) return;
    status.textContent = 'Loading mask…';
    try {
      const bytes = await fetchData(masks[key].file, signal, N);
      if (n !== generation || signal.aborted) return;
      mask = new Uint8Array(bytes);
      shape.disabled = false;
      p = masks[key].at.slice();
      overlay.checked = true;
      status.textContent = '';
      draw();
    } catch (e) {
      if (n === generation && !signal.aborted) status.textContent = 'Mask unavailable. Showing image only.';
    }
  }
  const planeMenu = choice(
    'View plane',
    id === 'em'
      ? [
          ['2', 'XY'],
          ['1', 'XZ'],
          ['0', 'YZ'],
        ]
      : [
          ['2', 'Axial'],
          ['1', 'Coronal'],
          ['0', 'Sagittal'],
        ],
    '2',
    (v) => {
      plane = +v;
      draw();
    },
  );
  const selectors = el('div', { class: 'reader-set' });
  if (keys.length) {
    const start =
      requestMask === 'none'
        ? ''
        : Object.hasOwn(masks, requestMask)
          ? requestMask
          : id === 'ct'
            ? 'kidney_left'
            : 'mito';
    selectors.append(
      choice('Segmentation', [['', 'No mask'], ...keys.map((k) => [k, pretty(k)])], start, (value) => {
        if (!host.closest('#view-compare')) {
          const suffix = value || 'none';
          history.replaceState(
            history.state,
            '',
            '#/' + (id === 'ct' ? 'radiology' : 'microscope') + '/' + id + '/' + suffix,
          );
        }
        selectMask(value);
      }),
      el('label', { class: 'check' }, overlay, ' Mask'),
      status,
    );
    selectMask(start);
  }
  slice.oninput = () => {
    p[plane] = +slice.value;
    draw();
  };
  contrast.oninput = overlay.onchange = draw;
  canvas.onclick = (e) => {
    const [u, v] = pair(),
      r = canvas.getBoundingClientRect();
    p[u] = clamp(Math.floor(((e.clientX - r.left) / r.width) * it.size[u]), it.size[u] - 1);
    p[v] = flip(clamp(Math.floor(((e.clientY - r.top) / r.height) * it.size[v]), it.size[v] - 1), it.size[v]);
    draw();
  };
  canvas.onkeydown = (e) => {
    const [u, v] = pair(),
      k = e.key;
    if (!k.startsWith('Arrow')) return;
    e.preventDefault();
    const i = k === 'ArrowLeft' || k === 'ArrowRight' ? u : v;
    const step = (k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 1) * (i === v && reverse ? -1 : 1);
    p[i] = clamp(p[i] + step, it.size[i] - 1);
    draw();
  };
  const obs = new ResizeObserver(draw);
  obs.observe(frame);
  const volumeHost = el('div', { class: 'projection', hidden: true });
  let destroy;
  const steps = el('div', { class: 'reader-steps' }, planeMenu, el('label', {}, 'Section', slice), coordinates);
  const showSlices = (on) => {
    frame.hidden = steps.hidden = !on;
    contrast.disabled = !on;
  };
  const toggle = tool('3D projection', () => {
    if (destroy) {
      destroy();
      destroy = null;
      volumeHost.classList.remove('surface');
      shape.hidden = !keys.length;
      showSlices(true);
      volumeHost.hidden = true;
      toggle.textContent = '3D projection';
      draw();
      return;
    }
    try {
      showSlices(false);
      volumeHost.hidden = false;
      shape.hidden = true;
      destroy = projection(volumeHost, { size: it.size, voxelMicrometres: it.spacing, zUp: reverse }, values);
      toggle.textContent = 'Back to sections';
    } catch {
      volumeHost.hidden = true;
      showSlices(true);
      shape.hidden = !keys.length;
      toggle.textContent = 'WebGL unavailable';
      toggle.disabled = true;
    }
  });
  signal.addEventListener(
    'abort',
    () => {
      obs.disconnect();
      destroy?.();
    },
    { once: true },
  );
  selectors.append(el('label', {}, 'Contrast', contrast));
  host.append(frame, volumeHost, el('div', { class: 'tray' }, steps, shape, toggle));
  side.append(
    selectors,
    el('small', { text: sizes(it.size) + ' voxels · ' + sizes(it.spacing) + ' ' + it.units + ' pitch' }),
    el('p', {
      text:
        (reverse ? 'Closest RAS axes. +X points right, +Y anterior and +Z superior. ' : 'File axes. ') +
        (keys.length ? 'Orange on sections marks voxels from a separate segmentation layer. ' : '') +
        'Values are 8-bit display intensities.',
    }),
  );
  draw();
}
const LEFT = 52; // Room for the millivolt labels
async function ecg(host, side, it, signal) {
  const raw = new DataView(await fetchData(it.file, signal, 24000));
  if (signal.aborted) return;
  const canvas = el('canvas', {
    'aria-label': 'ECG signal in millivolts over ten seconds. Choose a lead and scrub for precise samples.',
  });
  const output = el('output', { class: 'coords' }),
    time = slider('ECG sample', 0, 999, 0);
  let lead = 1,
    speed = 1,
    raf = 0,
    last = 0,
    cursor = 0,
    running = false;
  const reading = (i) => raw.getInt16((i * it.leads.length + lead) * 2, true) / it.gain;
  function paint() {
    const dpr = Math.min(2, devicePixelRatio || 1),
      w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(canvas),
      ink = (name) => css.getPropertyValue('--' + name).trim();
    ctx.clearRect(0, 0, w, h);
    const X = (i) => LEFT + (i * (w - LEFT - 18)) / 1000,
      Y = (m) => h / 2 - 6 - (m * (h - 66)) / 4;
    ctx.font = '12px ' + css.fontFamily;
    for (let i = 0; i <= 1000; i += 20) {
      ctx.fillStyle = ink(i % 100 ? 'line' : 'line-strong');
      ctx.fillRect(X(i), 16, 1, h - 48);
      if (i % 100 === 0 && (w > 500 || i % 200 === 0)) {
        ctx.fillStyle = ink('muted');
        ctx.textAlign = 'center';
        ctx.fillText(i / 100 + ' s', X(i), h - 12);
      }
    }
    for (let i = -4; i <= 4; i++) {
      ctx.fillStyle = ink(i ? 'line' : 'line-strong');
      ctx.fillRect(LEFT, Y(i / 2), w - LEFT - 18, 1);
      ctx.fillStyle = ink('muted');
      ctx.textAlign = 'right';
      ctx.fillText(String(i / 2).replace('-', '−') + (i === 4 ? ' mV' : ''), LEFT - 8, Y(i / 2) + 4);
    }
    ctx.beginPath();
    for (let i = 0; i < 1000; i++) ctx.lineTo(X(i), Y(reading(i)));
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = ink('text');
    ctx.stroke();
    const n = +time.value;
    ctx.fillStyle = ink('accent');
    ctx.fillRect(X(n), 16, 1, h - 48);
    ctx.beginPath();
    ctx.arc(X(n), Y(reading(n)), 4, 0, Math.PI * 2);
    ctx.fill();
    output.textContent =
      'Lead ' +
      it.leads[lead] +
      '    /    ' +
      (n / it.hz).toFixed(2) +
      ' s    /    ' +
      reading(n).toFixed(3) +
      ' mV';
  }
  function tick(now) {
    if (!running) return;
    if (last && now - last < 30) {
      raf = requestAnimationFrame(tick);
      return;
    }
    if (last && !document.hidden) cursor += (Math.min(250, now - last) * it.hz * speed) / 1000;
    last = now;
    cursor %= 1000;
    time.value = Math.floor(cursor);
    paint();
    raf = requestAnimationFrame(tick);
  }
  const play = tool('Play', () => {
    running = !running;
    play.textContent = running ? 'Pause' : 'Play';
    last = 0;
    if (running) raf = requestAnimationFrame(tick);
    else cancelAnimationFrame(raf);
  }, { class: 'accent' });
  canvas.onclick = (e) => {
    time.value = clamp(Math.round(((e.offsetX - LEFT) * 1000) / (canvas.clientWidth - LEFT - 18)), 999);
    time.oninput();
  };
  time.oninput = () => {
    cursor = +time.value;
    paint();
  };
  const leads = el('div', { class: 'lead-switch', role: 'group', 'aria-label': 'ECG lead' });
  it.leads.forEach((l, i) => {
    const b = tool(l, () => {
      lead = i;
      for (const other of leads.children) other.setAttribute('aria-pressed', String(other === b));
      paint();
    });
    b.setAttribute('aria-pressed', String(i === lead));
    leads.append(b);
  });
  const obs = new ResizeObserver(paint);
  obs.observe(canvas);
  document.addEventListener('atlas-theme', paint, { signal });
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
    },
    { once: true },
  );
  host.append(
    el('div', { class: 'trace' }, canvas),
    el(
      'div',
      { class: 'tray' },
      play,
      time,
      choice(
        'Playback speed',
        [
          ['0.25', '¼ speed'],
          ['0.5', '½ speed'],
          ['1', '1× speed'],
          ['2', '2× speed'],
        ],
        '1',
        (s) => (speed = +s),
      ),
      output,
    ),
  );
  side.append(
    el('h2', { text: 'Lead' }),
    leads,
    el('p', {
      text: 'Ten seconds of recorded electrical signals · 100 samples/s per lead · 1,000 counts/mV. Select a time to read the original sample. Separate participant. No diagnostic interpretation.',
    }),
  );
  paint();
}
export function reader(host, id, field, signal, mask) {
  const it = field.slides[id] || field.volumes[id] || field.ecg;
  // Alone on a page the settings stand in the contents column. In a comparison they stay under their picture.
  const alone = !host.closest('#view-compare');
  const body = el('div', { class: 'instrument' });
  const side = el('aside', { class: 'reader-side' + (alone ? ' page-side' : '') });
  const pending = el('div', { text: 'Opening local record…', class: 'pending' });
  host.append(pending, body, side);
  Promise.resolve()
    .then(() => {
      if (signal.aborted) return;
      if (it.leads) return ecg(body, side, it, signal);
      if (it.size) return volume(body, side, it, id, mask, signal);
      return slide(body, side, it, id, signal);
    })
    .then(() => pending.remove())
    .catch((e) => {
      if (!signal.aborted) pending.textContent = 'Unable to open the record. ' + e.message;
    })
    .finally(() => side.append(credit(it)));
}
export const labelOf = (it) => it.title + (it.marker ? ' · ' + it.marker : '');
export function fieldPage(root, level, parts, field, signal) {
  const items = { ...field.slides, ...field.volumes, ecg: field.ecg };
  const sets = {
    microscope: ['kidney', 'pancreas', 'hbb', 'islet', 'em'],
    radiology: ['ct', 'mr'],
    physiology: ['ecg'],
    compare: Object.keys(items),
  };
  const keys = sets[level],
    opts = keys.map((k) => [k, labelOf(items[k])]);
  const valid = (k, fallback) => (keys.includes(k) ? k : fallback);
  const A = valid(parts[1], level === 'compare' ? 'pancreas' : keys[0]),
    B = valid(parts[2], 'islet');
  const compare = level === 'compare';
  const actions = [];
  if (compare) actions.push(button('Swap sides', () => (location.hash = '#/compare/' + B + '/' + A)));
  else {
    if (opts.length > 1)
      actions.push(choice('Choose record', opts, A, (k) => (location.hash = '#/' + level + '/' + k)));
    actions.push(
      el('a', {
        class: 'btn',
        href: '#/compare/' + A + '/' + (A === 'pancreas' ? 'islet' : 'pancreas'),
        text: 'Compare side by side',
      }),
    );
  }
  // The head-to-foot series is another page, so it is a link in the text and not a button beside the record list.
  const about = {
    microscope: 'Stained tissue and electron micrographs. Every image comes from its own sample.',
    radiology: [
      'One scan with outlined parts. For a whole body in thin sections open the ',
      el('a', { href: '#/sections/F/chest', text: 'head-to-foot CT' }),
      '.',
    ],
    physiology: 'A recorded heart signal from one participant, lead by lead.',
    compare: 'Two records next to each other. Each keeps its own specimen, units and zoom. They are not aligned.',
  }[level];
  const head = pageHead(compare ? 'Compare' : labelOf(items[A]), about, ...actions);
  const desk = el('div', { class: 'desk' });
  if (compare) root.append(head, desk);
  else {
    head.className = 'work-head';
    root.append(el('div', { class: 'work' }, head, desk));
  }
  for (const [i, id] of (compare ? [A, B] : [A]).entries()) {
    const pane = el('article', { class: 'reader' });
    desk.append(pane);
    if (compare)
      pane.append(
        el(
          'div',
          { class: 'tools' },
          el('b', { text: i ? 'B' : 'A' }),
          choice(
            'Record ' + (i ? 'B' : 'A'),
            opts,
            id,
            (k) => (location.hash = '#/compare/' + (i ? A + '/' + k : k + '/' + B)),
          ),
          el('a', {
            href:
              '#/' +
              (id === 'ecg' ? 'physiology' : ['ct', 'mr'].includes(id) ? 'radiology' : 'microscope') +
              '/' +
              id,
            text: 'Open alone',
          }),
        ),
      );
    reader(pane, id, field, signal, compare ? null : parts[2]);
  }
}
