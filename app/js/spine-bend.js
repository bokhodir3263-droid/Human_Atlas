// How far each joint of the lower back bends. The bars are published averages of living people.
// The model only shows them: it turns the bones of one patient about the middle of each disc.
import { el } from './ui.js';
import { icon } from './icons.js';
import { choice } from './field.js';
import { cite } from './cite.js';
import { stage, T } from './stage3d.js';
import { subject } from './explore-load.js';
import { panel } from './case-view.js';
import { bends } from './explore-facts.mjs';

const names = ['L1/L2', 'L2/L3', 'L3/L4', 'L4/L5', 'L5/S1'],
  most = 16;
export async function bendView(root, { settings, signal, facts, changed }) {
  const wait = el('p', { class: 'ex-wait', role: 'status', text: 'Loading the model…' }),
    panels = el('div', { class: 'ex-panels', 'data-n': 2 }, wait),
    tray = el('div', { class: 'tray' });
  root.append(panels, tray);
  const s = await subject('spine', '40', signal);
  const model = panel('The lower back, turned by the averages'),
    sheet = el('div', { class: 'ex-sheet' }),
    chart = panel('Average turn at each joint', sheet);
  panels.append(model, chart);
  const parts = s.parts.map((p) => ({ ...p, title: p.usual || p.title, color: p.kind === 'disc' ? '#5d9cb8' : p.color, ...((p.kind === 'canal' || p.level > 5) && { off: true, apart: true }) }));
  const three = await stage(model, { files: [s.glb], parts, signal, label: 'Five lumbar vertebrae. Turn the model with the arrow keys.', yaw: 62, pitch: 4, zoom: 0.95, onPick: (key) => choose(key ? parts.find((p) => p.key === key).level : 0) });
  signal.throwIfAborted();
  wait.remove();
  const centre = (kind, level) => {
    const g = three.meshes.get(parts.find((p) => p.kind === kind && p.level === level).key).geometry;
    g.computeBoundingBox();
    return g.boundingBox.getCenter(new T.Vector3());
  };
  const middles = [1, 2, 3, 4, 5].map((n) => centre('disc', n));
  const state = { group: bends.some((b) => b.id === settings.group) ? settings.group : bends[0].id, at: Math.max(0, Math.min(100, settings.at === undefined ? 100 : +settings.at || 0)), level: 0 };
  const now = () => bends.find((b) => b.id === state.group);
  let timer = 0,
    running = false;
  // From the sacrum up, every bone keeps the turns of the joints below it.
  function pose() {
    const b = now(),
      axis = b.axis === 'x' ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, 1),
      share = state.at / 100 + b.from,
      below = new T.Matrix4();
    const turned = (middle, angle) => new T.Matrix4().makeTranslation(middle.x, middle.y, middle.z).multiply(new T.Matrix4().makeRotationAxis(axis, angle)).multiply(new T.Matrix4().makeTranslation(-middle.x, -middle.y, -middle.z));
    for (let level = 1; level <= 5; level++) {
      const angle = (((b.levels[5 - level]?.[0] || 0) * Math.PI) / 180) * share;
      for (const [kind, part] of [['disc', angle / 2], ['vertebra', angle]]) {
        const mesh = three.meshes.get(parts.find((p) => p.kind === kind && p.level === level).key);
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(below).multiply(turned(middles[level - 1], part));
        mesh.matrixWorldNeedsUpdate = true;
      }
      below.multiply(turned(middles[level - 1], angle));
    }
    three.redraw();
  }
  const slider = el('input', { type: 'range', min: 0, max: 100, value: state.at, 'aria-label': 'Part of the movement' }),
    out = el('output'),
    start = el('button', { type: 'button', class: 'accent', onclick: () => play(!running) });
  function move() {
    slider.value = state.at;
    out.textContent = Math.round(state.at) + '%';
    pose();
  }
  const tell = () => changed({ ...(state.group !== bends[0].id && { group: state.group }), ...(state.at !== 100 && { at: Math.round(state.at) }) });
  function choose(level) {
    state.level = level === state.level ? 0 : level;
    three.select(state.level ? parts.find((p) => p.kind === 'disc' && p.level === state.level).key : null);
    for (const r of sheet.querySelectorAll('button')) r.setAttribute('aria-pressed', String(+r.dataset.level === state.level));
  }
  function draw() {
    const b = now();
    sheet.replaceChildren(
      el(
        'div',
        { class: 'ex-bars' },
        ...b.levels.map((v, i) =>
          v
            ? el(
                'button',
                { type: 'button', 'data-level': 5 - i, 'aria-pressed': String(state.level === 5 - i), onclick: () => choose(5 - i) },
                el('span', { text: names[i] }),
                el('div', { class: 'track', 'aria-hidden': 'true' }, el('i', { style: 'width:' + ((100 * v[0]) / most).toFixed(1) + '%' }), el('b', { style: `left:${((100 * Math.max(0, v[0] - v[1])) / most).toFixed(1)}%;width:${((100 * (Math.min(most, v[0] + v[1]) - Math.max(0, v[0] - v[1]))) / most).toFixed(1)}%` })),
                el('strong', { text: v[0].toFixed(1) + '°' }),
              )
            : el('div', { class: 'none' }, el('span', { text: names[i] }), el('small', { text: 'Not measured' })),
        ),
      ),
      el('p', { class: 'quiet', text: 'The thin line spans one standard deviation to each side of the average.' }),
    );
    const table = el('table', { class: 'ex-table' }, el('tr', {}, ...['Joint', 'Average', 'Standard deviation'].map((t) => el('th', { text: t }))));
    b.levels.forEach((v, i) => table.append(el('tr', {}, el('td', { text: names[i] }), el('td', { text: v ? v[0].toFixed(1) + '°' : '–' }), el('td', { text: v ? v[1].toFixed(1) + '°' : '–' }))));
    facts.replaceChildren(
      el('h2', { text: b.title }),
      el('p', { text: b.note }),
      cite(b.source),
      table,
      el('p', { class: 'quiet', text: 'The model is a drawing. It shares the turn evenly over the movement and places it in the middle of each disc. In life both change while a person bends.' }),
    );
  }
  function play(on) {
    running = on;
    start.replaceChildren(icon(on ? 'pause' : 'play'), el('span', { text: on ? 'Pause' : 'Play' }));
    cancelAnimationFrame(timer);
    if (!on) return;
    const from = performance.now() - (Math.acos(1 - state.at / 50) / Math.PI) * 2600;
    const tick = (t) => {
      if (!running || signal.aborted) return;
      state.at = 50 - 50 * Math.cos((Math.max(0, t - from) / 2600) * Math.PI);
      move();
      timer = requestAnimationFrame(tick);
    };
    timer = requestAnimationFrame(tick);
  }
  slider.oninput = () => {
    play(false);
    state.at = +slider.value;
    move();
    tell();
  };
  function group(id) {
    state.group = id;
    three.look(now().axis === 'z' ? 0 : 62, 4);
    draw();
    move();
    tell();
  }
  tray.append(choice('Movement', bends.map((b) => [b.id, b.title]), state.group, group), el('div', { class: 'ex-play' }, start, slider, out), el('button', { type: 'button', onclick: () => three.look(now().axis === 'z' ? 0 : 62, 4) }, icon('reset'), el('span', { text: 'Reset view' })));
  play(false);
  if (now().axis === 'z') three.look(0, 4);
  draw();
  move();
  signal.addEventListener('abort', () => play(false), { once: true });
  panels.dataset.ready = '1';
  return {
    set(next) {
      if (bends.some((b) => b.id === next.group)) group(next.group);
      if ('at' in next) {
        play(false);
        state.at = Math.max(0, Math.min(100, +next.at || 0));
        move();
      }
    },
    report: () => ({ group: state.group, at: Math.round(state.at), degrees: now().levels.map((v) => v && v[0]), model: three.report() }),
  };
}
