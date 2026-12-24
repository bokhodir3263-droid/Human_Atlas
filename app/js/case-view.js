// A real scan and its 3D model side by side. The flat picture is the cut that stands in the model, at any angle.
// Picking a part in either one marks it in both.
import { el } from './ui.js';
import { icon } from './icons.js';
import { choice } from './field.js';
import { stage, T } from './stage3d.js';
import { slicer } from './slice.js';
import { subject } from './explore-load.js';
import { regions } from './volume-plane.mjs';
import { cite } from './cite.js';
import { grades } from './explore-facts.mjs';
import { healthyRange } from './healthy.js';
import { say } from './language.js';

const pressed = (glyph, text, on, act) => {
  const b = el('button', { type: 'button', 'aria-pressed': String(!!on), title: text, onclick: () => act(set(b.getAttribute('aria-pressed') !== 'true')) }, icon(glyph), el('span', { text }));
  const set = (v) => (b.setAttribute('aria-pressed', String(v)), v);
  b.put = set;
  return b;
};
const button = (glyph, text, act, extra) => el('button', { type: 'button', onclick: act, ...extra }, icon(glyph), el('span', { text }));
function range(name, [low, high], value, step, unit, act) {
  const out = el('output'),
    write = () => {
      const v = +input.value;
      out.textContent = (Math.abs(v) < step / 2 ? 0 : v).toFixed(step < 1 ? 1 : 0).replace('-', '−') + (unit === '°' ? '' : ' ') + unit;
    };
  const input = el('input', { type: 'range', min: low, max: high, step, value, 'aria-label': name });
  input.oninput = () => {
    write();
    act(+input.value);
  };
  write();
  const box = el('label', { class: 'ex-range' }, name, input, out);
  box.put = (v) => {
    input.value = v;
    write();
    return +input.value;
  };
  box.input = input;
  return box;
}
export const panel = (title, ...more) => {
  const name = el('figcaption', { text: title });
  const box = el('figure', { class: 'ex-panel' }, name, ...more);
  box.name = name;
  return box;
};
const clamp = (v, [a, b]) => Math.max(a, Math.min(b, v));
const number = (v, def) => (v !== undefined && Number.isFinite(+v) ? +v : def);
export const milliliters = (ml) => (ml >= 100 ? Math.round(ml) : ml >= 1 ? ml.toFixed(1) : ml.toFixed(2)) + ' ml';

// The settings of the cut that every linked view shares
function cutControls(planes, state, { redraw, changed, unit, probe, turnTo }) {
  const now = () => planes.find((p) => p.id === state.cut) || planes[0];
  const fine = planes[0].fine || (unit === 'mm' ? 0.5 : 0.05);
  const depth = range(probe ? 'Slide' : 'Depth', now().slide, state.slide, fine, unit, (v) => ((state.slide = v), redraw(), changed()));
  const turn = range('Turn', [-90, 90], state.turn, 1, '°', (v) => ((state.turn = v), redraw(), changed()));
  const tilt = range('Tilt', probe ? [-60, 60] : [-90, 90], state.tilt, 1, '°', (v) => ((state.tilt = v), redraw(), changed()));
  const straight = button('reset', 'Straighten', () => {
    state.slide = depth.put(0);
    state.turn = turn.put(0);
    state.tilt = tilt.put(0);
    redraw();
    changed();
  });
  const views = el('div', { class: 'seg', role: 'group', 'aria-label': 'Direction of the cut' });
  for (const p of planes)
    views.append(
      el('button', {
        type: 'button',
        text: p.title,
        'data-cut': p.id,
        onclick: () => {
          state.cut = p.id;
          sync();
          state.slide = depth.put(0);
          turnTo?.();
          redraw();
          changed();
        },
      }),
    );
  function sync() {
    for (const b of views.children) b.setAttribute('aria-pressed', String(b.dataset.cut === state.cut));
    [depth.input.min, depth.input.max] = now().slide;
  }
  sync();
  return {
    now,
    views,
    depth,
    turn,
    tilt,
    straight,
    sync,
    put() {
      sync();
      state.slide = depth.put(state.slide);
      state.turn = turn.put(state.turn);
      state.tilt = tilt.put(state.tilt);
    },
    step(n) {
      const t = now(),
        size = t.step || (t.slide[1] - t.slide[0]) / 120;
      state.slide = depth.put(clamp(state.slide + n * size, t.slide));
      redraw();
      changed();
    },
  };
}

// A small probe that stands at the top of the cut
function probeModel() {
  const g = new T.Group(),
    body = new T.MeshStandardMaterial({ color: 0xe9efe9, roughness: 0.5 }),
    face = new T.MeshStandardMaterial({ color: 0x33463e, roughness: 0.6 });
  const head = new T.Mesh(new T.CylinderGeometry(0.011, 0.015, 0.018, 32), body),
    grip = new T.Mesh(new T.CylinderGeometry(0.0085, 0.011, 0.05, 32), body),
    tip = new T.Mesh(new T.CylinderGeometry(0.015, 0.0145, 0.004, 32), face),
    mark = new T.Mesh(new T.SphereGeometry(0.0022, 16, 12), new T.MeshStandardMaterial({ color: 0xa6460a }));
  head.position.y = 0.013;
  grip.position.y = 0.047;
  tip.position.y = 0.002;
  mark.position.set(0.0125, 0.02, 0);
  g.add(head, grip, tip, mark);
  g.matrixAutoUpdate = false;
  return g;
}

export async function caseView(root, { view, settings, signal, facts, changed, small }) {
  const panels = el('div', { class: 'ex-panels' }),
    tray = el('div', { class: 'tray' }),
    wait = el('p', { class: 'ex-wait', role: 'status', text: 'Loading the scan…' });
  root.append(panels, tray);
  panels.append(wait);
  const s = await subject(view.subject, settings.case, signal);
  signal.throwIfAborted();
  const planes = s.planes;
  const state = {
    case: s.id,
    cut: planes.some((p) => p.id === settings.cut) ? settings.cut : view.view,
    slide: number(settings.slide, 0),
    turn: number(settings.turn, 0),
    tilt: number(settings.tilt, 0),
    image: settings.image || s.image || s.images?.[0]?.key,
    part: s.parts.some((p) => p.key === settings.part) ? settings.part : view.pick || null,
    frame: Math.round(clamp(number(settings.frame, 0), [0, (s.frames?.length || 1) - 1])),
    names: settings.names !== '0',
    // Where a scan stands in the model, the parts in front of it stay. A cut through labels alone opens the model.
    open: settings.open ? settings.open === '1' : !s.gray,
  };
  const tell = () => {
    const out = {};
    if (s.choices) out.case = state.case;
    if (planes.length) {
      if (state.cut !== view.view) out.cut = state.cut;
      for (const k of ['slide', 'turn', 'tilt']) if (state[k]) out[k] = +state[k].toFixed(1);
      if (s.images?.length > 1 && state.image !== s.images[0].key) out.image = state.image;
    }
    if (state.part && state.part !== view.pick) out.part = state.part;
    if (state.frame) out.frame = state.frame;
    if (!state.names) out.names = 0;
    if (state.open !== !s.gray) out.open = +state.open;
    changed(out);
  };

  const flat = planes.length > 0;
  const model = panel(s.title),
    picture = flat && panel('');
  panels.dataset.n = flat ? 2 : 1;
  panels.append(...[model, picture].filter(Boolean));
  wait.textContent = 'Loading the model…';

  let labels, gray, card, slice, controls, three, probe, queued = 0;
  const files = s.frames ? s.frames.map((f) => f.file) : [s.glb || s.parts.map((p) => p.file)];
  const three_ = stage(model, {
    files,
    parts: s.parts,
    signal,
    label: view.title + '. Three-dimensional model. Turn it with the arrow keys.',
    yaw: s.look.yaw,
    pitch: s.look.pitch,
    two: s.two,
    focus: s.focus,
    onPick: pick,
  });
  if (flat) {
    slice = slicer(picture, {
      label: 'The cut as a flat picture. Step through it with the arrow keys.',
      signal,
      unit: s.unit,
      body: s.body ?? s.unit === 'mm',
      onStep: (n) => controls.step(n),
      onPick: (hit) => pick(s.parts.find((p) => p.label === hit?.label)?.key || null),
    });
  }
  const scans = flat ? Promise.all([s.labels(state.frame), s.gray?.(state.image, state.frame)]) : [];
  [three, [labels, gray]] = await Promise.all([three_, scans]);
  signal.throwIfAborted();
  wait.remove();

  function redraw() {
    if (!queued) queued = requestAnimationFrame(paint);
  }
  // A film that reaches far beyond the model is shown in the model through a round window, `s.window` mm wide to each side.
  const round = document.createElement('canvas');
  function look({ centre, across, down }) {
    const { image, mm } = slice,
      pen = round.getContext('2d'),
      at = (d) => -centre.reduce((sum, v, i) => sum + v * d[i], 0) / mm;
    if (round.width !== image.width || round.height !== image.height) Object.assign(round, { width: image.width, height: image.height });
    else pen.clearRect(0, 0, round.width, round.height);
    pen.save();
    pen.beginPath();
    pen.arc(at(across) + image.width / 2, at(down), s.window / mm, 0, 7);
    pen.clip();
    pen.drawImage(image, 0, 0);
    pen.restore();
  }
  function paint() {
    queued = 0;
    if (signal.aborted || !flat) return;
    const frame = controls.now(),
      plane = frame.at(state);
    slice.draw({
      plane,
      frame,
      gray,
      labels,
      fine: s.fine,
      parts: s.parts,
      selected: state.part,
      names: state.names,
      fan: view.probe && frame.fan,
      marks: s.marks?.map((m) => ({ ...m, near: s.unit === 'mm' ? 0.6 : 0.2 })),
      words: say,
      // Dark places inside a film belong to it. Only what lies outside is left out.
      clear: s.window ? 1 : true,
    });
    if (s.window) look(plane);
    card ||= three.card('cut', s.window ? round : slice.image);
    card.set(plane, slice.mm, state.open);
    if (probe) {
      const y = new T.Vector3(...plane.down).negate(),
        x = new T.Vector3(...plane.across);
      probe.matrix.makeBasis(x, y, x.clone().cross(y)).setPosition(...plane.centre.map((v) => v / 1000));
      probe.matrixWorldNeedsUpdate = true;
    }
    picture.name.textContent = say(frame.title);
    panels.dataset.ready = '1';
  }
  function pick(key) {
    state.part = key === state.part ? null : key;
    three.select(state.part);
    redraw();
    describe();
    tell();
  }

  // ------------------------------------------------ what is shown, in words
  let healthy;
  function describe() {
    facts.replaceChildren();
    const list = el('div', { class: 'ex-parts', role: 'group', 'aria-label': 'Parts' });
    for (const p of s.parts.filter((p) => !p.small)) {
      const b = el(
        'button',
        { type: 'button', 'aria-pressed': String(p.key === state.part), 'data-part': p.key, onclick: () => pick(p.key) },
        el('i', { style: '--dot:' + p.color }),
        el('span', { text: p.title }),
        p.grades?.['disc-herniation'] ? el('small', { text: 'herniated' }) : null,
      );
      list.append(b);
    }
    const p = s.parts.find((x) => x.key === state.part);
    if (p) facts.append(partFacts(p, s, state));
    else if (s.info || s.empty) facts.append(el('p', { text: s.info || s.empty }));
    facts.append(el('h2', { text: 'Parts' }), list);
    if (view.healthy) facts.append((healthy ||= healthyRange(s)));
  }

  // ------------------------------------------------ tools
  if (flat) {
    controls = cutControls(planes, state, { redraw, changed: tell, unit: s.unit, probe: view.probe, turnTo: () => three.face(controls.now().at({ slide: 0, turn: 0, tilt: 0 }), !!s.gray) });
    if (view.probe) {
      probe = probeModel();
      three.add(probe);
    }
  }
  if (s.choices && !small)
    tray.append(
      choice('Recording', s.choices, state.case, (id) => {
        changed({ case: id }, true);
      }),
    );
  let player;
  if (s.frames) {
    player = playControls(s, state, async (i, all) => {
      if (all) {
        const got = await Promise.all([s.labels(i), s.gray?.(state.image, i), three.has(i) || three.load(i)]);
        return got;
      }
      state.frame = i;
      three.show(i);
      three.select(state.part);
      [labels, gray] = await Promise.all([s.labels(i), s.gray?.(state.image, i)]);
      if (state.frame === i) paint();
      chart?.mark(i);
      if (!player.running) tell();
    }, signal);
    tray.append(player.box);
  }
  if (flat) {
    tray.append(controls.views, controls.depth, controls.turn, controls.tilt, controls.straight);
    if (s.images?.length > 1)
      tray.append(
        choice('Kind of picture', s.images.map((i) => [i.key, i.title]), state.image, async (key) => {
          state.image = key;
          gray = await s.gray(key, state.frame);
          redraw();
          tell();
        }),
      );
    tray.append(
      pressed('marker', 'Names', state.names, (on) => ((state.names = on), redraw(), tell())),
      pressed('cut', 'Cut open', state.open, (on) => ((state.open = on), redraw(), tell())),
    );
  } else tray.append(button('reset', 'Reset view', () => three.look()));
  if (s.section) {
    // One slice of the same recording, standing where it was taken
    const img = el('img', { alt: '', src: s.section.file });
    await img.decode();
    signal.throwIfAborted();
    const c = el('canvas', { width: s.section.size[0], height: s.section.size[1] });
    c.getContext('2d').drawImage(img, 0, 0);
    const width = s.section.size[0] * s.section.um[0],
      height = s.section.size[1] * s.section.um[1];
    const slab = three.card('section', c),
      place = (open) => slab.set({ centre: [0, 0, height / -2], across: [1, 0, 0], down: [0, 0, 1] }, s.section.um[0], open);
    slab.mesh.scale.y = 1;
    slab.set({ centre: [0, 0, -height / 2], across: [1, 0, 0], down: [0, 0, 1] }, s.section.um[0], false);
    slab.mesh.visible = false;
    tray.prepend(
      pressed('layers', 'Microscope slice', false, (on) => {
        slab.mesh.visible = on;
        place(on);
      }),
    );
  }

  let chart;
  if (view.chart && s.curves) {
    chart = curves(s, (i) => player.go(i));
    panels.after(chart.box);
  }
  three.select(state.part);
  if (flat) {
    if (s.seek && !settings.slide && state.part) aim(s.seek);
    controls.put();
    three.face(controls.now().at({ slide: 0, turn: 0, tilt: 0 }), !!s.gray);
    paint();
  } else {
    three.look();
    panels.dataset.ready = '1';
  }
  describe();
  chart?.mark(state.frame);
  if (view.play && settings.play !== '0' && document.body.dataset.still !== 'true') player.play();

  // Bring the cut to the middle of one part
  function aim(key) {
    const p = s.parts.find((x) => x.key === key),
      at = p && regions(labels).get(p.label)?.centre;
    if (!at) return;
    const { centre, across, down } = controls.now().at({ slide: 0, turn: 0, tilt: 0 });
    const n = [across[1] * down[2] - across[2] * down[1], across[2] * down[0] - across[0] * down[2], across[0] * down[1] - across[1] * down[0]];
    state.slide = controls.depth.put(at.reduce((sum, v, i) => sum + (v - centre[i]) * n[i], 0));
  }
  return {
    set(next) {
      if ('part' in next) pick(next.part);
      for (const k of ['cut', 'slide', 'turn', 'tilt']) if (k in next) state[k] = next[k];
      controls?.put();
      if ('frame' in next) player?.go(next.frame);
      redraw();
    },
    report() {
      if (flat) paint();
      return { subject: view.subject, ...state, parts: s.parts.map((p) => p.key), model: three.report(), cut: flat ? { id: state.cut, areas: slice.areas() } : null };
    },
  };
}

const gradeNames = {
  pfirrman: ['Wear of the disc', (v) => 'grade ' + v + ' of 5'],
  'disc-herniation': ['Herniation'],
  'disc-bulging': ['Bulging'],
  'disc-narrowing': ['Narrowing'],
  spondylolisthesis: ['Slipped vertebra'],
  modic: ['Change in the bone marrow', (v) => (v ? 'type ' + v : 'no')],
  'up-endplate': ['Damage to the plate above'],
  'low-endplate': ['Damage to the plate below'],
};
export function partFacts(p, s, state) {
  const box = el('div', { class: 'ex-fact' }, el('h2', {}, el('i', { style: '--dot:' + p.color }), el('span', { text: p.title })));
  if (p.usual) box.append(el('p', { text: 'Counted from below. In most people this is ' + p.usual + '.' }));
  if (p.note) box.append(el('p', { text: p.note }));
  if (p.source) box.append(cite(p.source));
  const rows = [];
  const values = s.frames?.[state?.frame || 0]?.values,
    i = s.parts.indexOf(p);
  if (values) rows.push(['Volume now', milliliters(values[i])]);
  else if (p.ml) rows.push(['Volume', milliliters(p.ml)]);
  if (p.um3) rows.push(['Volume', p.um3 + ' µm³']);
  if (p.count) rows.push(['Separate labels', String(p.count)]);
  if (p.share) rows.push(['Share of the block', (p.share * 100).toFixed(1) + '%']);
  if (p.grades)
    for (const [k, [name, read]] of Object.entries(gradeNames)) if (k in p.grades) rows.push([name, read ? read(p.grades[k]) : p.grades[k] ? 'yes' : 'no']);
  if (rows.length) box.append(el('dl', {}, ...rows.flatMap(([a, b]) => [el('dt', { text: a }), el('dd', { text: b })])));
  for (const [k, scale] of Object.entries(grades)) {
    const words = scale[Number(p.grades?.[k])];
    if (words) box.append(el('p', { text: words[0] }), cite(words[1]));
  }
  if (p.grades) box.append(el('p', { class: 'quiet', text: 'Graded by one radiologist with 26 years of experience.' }), cite('spider'));
  return box;
}

// ---------------------------------------------------------------- play through the recorded moments
function playControls(s, state, show, signal) {
  const n = s.frames.length,
    out = el('output'),
    slider = el('input', { type: 'range', min: 0, max: n - 1, value: state.frame, 'aria-label': 'Moment' });
  let timer = 0,
    ready = false;
  const write = () => {
    slider.value = state.frame;
    out.textContent = say(s.frames[state.frame].title);
  };
  const go = async (i) => {
    await show((i + n) % n);
    write();
  };
  const start = button('play', 'Play', () => (self.running ? stop() : play()), { class: 'accent' });
  const face = (glyph, text) => start.replaceChildren(icon(glyph), el('span', { text }));
  async function play() {
    self.running = true;
    face('pause', 'Pause');
    // Every moment is loaded before the first turn, so that none is skipped.
    for (let i = 0; !ready && i < n; i++) {
      out.textContent = say('Loading') + ' ' + (i + 1) + ' / ' + n;
      await show(i, true);
      if (signal.aborted || !self.running) return write();
    }
    ready = true;
    let last = performance.now();
    const tick = async (now) => {
      if (!self.running || signal.aborted) return;
      if (now - last >= s.frameMs && !document.hidden) {
        last = now;
        await go(state.frame + 1);
      }
      timer = requestAnimationFrame(tick);
    };
    timer = requestAnimationFrame(tick);
  }
  function stop() {
    self.running = false;
    cancelAnimationFrame(timer);
    face('play', 'Play');
    write();
  }
  slider.oninput = () => {
    if (self.running) stop();
    go(+slider.value);
  };
  signal.addEventListener('abort', stop, { once: true });
  const self = { running: false, play: () => play().catch((e) => signal.aborted || console.error(e)), stop, go: (i) => (self.running && stop(), go(i)) };
  self.box = el('div', { class: 'ex-play' }, start, slider, out);
  write();
  return self;
}

// ---------------------------------------------------------------- measured values over the recorded moments
const NS = 'http://www.w3.org/2000/svg';
export const svg = (tag, props = {}, ...kids) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) n.setAttribute(k, v);
  n.append(...kids);
  return n;
};
function curves(s, go) {
  const n = s.frames.length;
  const lines = s.curves.sum
    ? [{ title: s.curves.title, color: 'var(--accent)', values: s.frames.map((f) => s.curves.sum.reduce((t, i) => t + f.values[i], 0)) }]
    : s.curves.of.map((i) => ({ title: s.parts[i].title, color: s.parts[i].color, values: s.frames.map((f) => f.values[i]) }));
  const every = [...lines.flatMap((l) => l.values), ...(s.curves.marks || []).map((m) => m.value)],
    top = Math.max(...every),
    low = s.curves.sum ? Math.min(...every) : 0;
  const pad = s.curves.sum ? (top - low) * 0.15 : 0,
    a = low - pad,
    b = top * (s.curves.sum ? 1 : 1.06) + pad;
  // A phone gets a narrower drawing, so its words stay readable. The names stand above it there.
  const small = innerWidth < 600,
    W = small ? 372 : 720,
    H = 150,
    L = small ? 34 : 46,
    R = small ? 10 : 128,
    X = (i) => L + ((W - L - R) * i) / (n - 1),
    Y = (v) => 14 + (H - 38) * (1 - (v - a) / (b - a));
  const picture = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': say(s.curves.title) });
  const ticks = s.curves.sum ? [low, top] : [0, Math.round(top / 2 / 50) * 50, Math.round(top / 2 / 50) * 100].filter((v, i, all) => v <= b && all.indexOf(v) === i);
  for (const v of ticks)
    picture.append(svg('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'grid' }), Object.assign(svg('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }), { textContent: Math.round(v) }));
  // The names stand at the end of the lines, moved apart where they would touch.
  const ends = lines.map((l) => ({ l, y: Y(l.values[n - 1]) + 4 })).sort((p, q) => p.y - q.y);
  ends.forEach((e, i) => (e.y = i ? Math.max(e.y, ends[i - 1].y + 15) : e.y));
  const over = Math.max(0, (ends.at(-1)?.y || 0) - (H - 20));
  for (const { l, y } of ends) {
    picture.append(svg('path', { d: l.values.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(''), fill: 'none', stroke: l.color, 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    if (lines.length > 1 && !small) picture.append(Object.assign(svg('text', { x: X(n - 1) + 10, y: y - over }), { textContent: say(l.title) }));
  }
  const cursor = svg('line', { y1: 10, y2: H - 24, class: 'cursor' }),
    dots = lines.map((l) => svg('circle', { r: 4, fill: l.color, class: 'dot' }));
  // Moments that people measured themselves, where the line comes from software
  for (const m of s.curves.marks || []) picture.append(svg('circle', { cx: X(m.frame), cy: Y(m.value), r: 6, class: 'hand', stroke: lines[m.line].color }));
  picture.append(cursor, ...dots, Object.assign(svg('text', { x: L, y: H - 6 }), { textContent: say(s.curves.cycle) + ' →' }));
  const values = el('div', { class: 'ex-values' });
  const box = el('div', { class: 'ex-chart' }, el('div', {}, el('b', { text: s.curves.title }), values, s.curves.note ? el('small', { text: s.curves.note }) : null), picture);
  picture.addEventListener('pointerdown', (e) => {
    const r = picture.getBoundingClientRect(),
      x = ((e.clientX - r.left) / r.width) * W;
    go(Math.max(0, Math.min(n - 1, Math.round(((x - L) / (W - L - R)) * (n - 1)))));
  });
  return {
    box,
    mark(i) {
      cursor.setAttribute('x1', X(i));
      cursor.setAttribute('x2', X(i));
      dots.forEach((d, k) => {
        d.setAttribute('cx', X(i));
        d.setAttribute('cy', Y(lines[k].values[i]));
      });
      values.replaceChildren(...lines.map((l) => el('span', {}, el('i', { style: '--dot:' + l.color }), el('small', { text: lines.length > 1 ? l.title : s.frames[i].title }), el('b', { text: Math.round(l.values[i]) + ' ' + s.curves.unit }))));
    },
  };
}

// ---------------------------------------------------------------- two recordings, one cut
export async function twinView(root, { view, settings, signal, facts, changed }) {
  const panels = el('div', { class: 'ex-panels', 'data-n': 2 }),
    tray = el('div', { class: 'tray' }),
    wait = el('p', { class: 'ex-wait', role: 'status', text: 'Loading the scan…' });
  root.append(panels, tray);
  panels.append(wait);
  const ids = [settings.a || view.pair[0], settings.b || view.pair[1]];
  const state = { slide: number(settings.slide, 0), turn: number(settings.turn, 0), tilt: number(settings.tilt, 0), cut: settings.cut || view.view, level: Math.round(clamp(number(settings.level, view.subject === 'spine' ? 2 : 0), [0, 6])), names: settings.names !== '0', image: settings.image };
  const two = await Promise.all(
    ids.map(async (id) => {
      const s = await subject(view.subject, id, signal),
        key = state.image && s.images.some((i) => i.key === state.image) && view.subject === 'spine' ? state.image : s.image || s.images[0].key;
      const [gray, labels] = await Promise.all([s.gray(key), s.labels()]);
      return { s, gray, labels, places: view.subject === 'spine' ? regions(labels) : null };
    }),
  );
  signal.throwIfAborted();
  wait.remove();
  const tell = () => {
    const out = { a: two[0].s.id, b: two[1].s.id };
    for (const k of ['slide', 'turn', 'tilt']) if (state[k]) out[k] = +state[k].toFixed(1);
    if (state.cut !== view.view) out.cut = state.cut;
    if (view.subject === 'spine') out.level = state.level;
    if (state.image) out.image = state.image;
    if (!state.names) out.names = 0;
    changed(out);
  };
  const spine = view.subject === 'spine';
  function aim() {
    // Both cuts start in the middle of the same disc, counted from below.
    for (const t of two) {
      const disc = spine && t.s.parts.find((p) => p.kind === 'disc' && p.level === state.level);
      t.part = disc?.key || null;
      t.planes = disc ? t.s.planesAt(t.places.get(disc.label).centre, [90, 120, 120]) : t.s.planes;
    }
  }
  aim();
  let queued = 0;
  const redraw = () => (queued ||= requestAnimationFrame(paint));
  for (const t of two) {
    t.panel = panel(t.s.title);
    panels.append(t.panel);
    t.slice = slicer(t.panel, { label: t.s.title, signal, unit: t.s.unit, body: t.s.unit === 'mm', onStep: (n) => controls.step(n) });
    if (spine)
      t.panel.name.replaceChildren(
        choice('Patient', t.s.choices, t.s.id, (id) => {
          const pair = two.map((x) => (x === t ? id : x.s.id));
          changed({ a: pair[0], b: pair[1], level: state.level }, true);
        }),
      );
  }
  const controls = cutControls(two[0].planes, state, { redraw, changed: tell, unit: two[0].s.unit });
  function paint() {
    queued = 0;
    if (signal.aborted) return;
    for (const t of two) {
      const frame = t.planes.find((p) => p.id === state.cut) || t.planes[0];
      t.slice.draw({ plane: frame.at(state), frame, gray: t.gray, labels: t.labels, parts: t.s.parts, selected: t.part, names: state.names && !spine, words: say, outlines: state.names, marks: t.s.marks?.map((m) => ({ ...m, near: 0.5 })) });
    }
    panels.dataset.ready = '1';
  }
  function describe() {
    facts.replaceChildren();
    if (!spine) return;
    const table = el('table', { class: 'ex-table' }, el('tr', {}, el('th'), ...two.map((t) => el('th', { text: t.s.title }))));
    const parts = two.map((t) => t.s.parts.find((p) => p.key === t.part));
    for (const [k, [name, read]] of Object.entries(gradeNames)) {
      if (!parts.some((p) => p?.grades && k in p.grades)) continue;
      const cells = parts.map((p) => (p?.grades && k in p.grades ? (read ? read(p.grades[k]) : p.grades[k] ? 'yes' : 'no') : '–'));
      table.append(el('tr', { class: cells[0] === cells[1] ? null : 'differs' }, el('th', { text: name }), ...cells.map((c) => el('td', { text: c }))));
    }
    facts.append(el('h2', { text: parts[0]?.title || parts[1]?.title || '' }), table, el('p', { class: 'quiet', text: 'Graded by one radiologist with 26 years of experience.' }));
  }
  if (spine) {
    const most = Math.min(...two.map((t) => t.s.parts.filter((p) => p.kind === 'disc').length));
    tray.append(
      choice(
        'Disc',
        two[0].s.parts.filter((p) => p.kind === 'disc' && p.level <= most).map((p) => [p.level, p.title + ' · ' + p.usual]),
        state.level,
        (v) => {
          state.level = +v;
          state.slide = 0;
          aim();
          controls.put();
          redraw();
          describe();
          tell();
        },
      ),
      choice('Kind of picture', two[0].s.images.map((i) => [i.key, i.title]), state.image || 't2', async (key) => {
        state.image = key;
        await Promise.all(two.map(async (t) => (t.gray = await t.s.gray(key))));
        redraw();
        tell();
      }),
    );
  }
  tray.append(controls.views, controls.depth, controls.turn, controls.tilt, controls.straight, pressed('marker', spine ? 'Outline' : 'Names', state.names, (on) => ((state.names = on), redraw(), tell())));
  controls.put();
  paint();
  describe();
  return {
    set(next) {
      Object.assign(state, next);
      if ('level' in next) aim();
      controls.put();
      redraw();
    },
    report() {
      paint();
      return { subject: view.subject, ...state, cases: two.map((t) => t.s.id), areas: two.map((t) => t.slice.areas()) };
    },
  };
}
