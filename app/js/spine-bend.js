// How far each joint of the lower back bends. The bars are published averages of living people.
// The model only shows them: it turns the bones of one patient about the middle of each disc.
// For bending forward a paper also gives the course: how much each joint has done at every part of the way.
import { el } from './ui.js';
import { icon } from './icons.js';
import { choice } from './field.js';
import { cite } from './cite.js';
import { stage, T } from './stage3d.js';
import { subject, catalog } from './explore-load.js';
import { panel, svg } from './case-view.js';
import { say } from './language.js';
import { bends } from './explore-facts.mjs';

const names = ['L1/L2', 'L2/L3', 'L3/L4', 'L4/L5', 'L5/S1'],
  most = 16;
export async function bendView(root, { settings, signal, facts, changed }) {
  const wait = el('p', { class: 'ex-wait', role: 'status', text: 'Loading the model…' }),
    panels = el('div', { class: 'ex-panels', 'data-n': 2 }, wait),
    tray = el('div', { class: 'tray' });
  root.append(panels, tray);
  const [s, course] = await Promise.all([subject('spine', '40', signal), catalog('bend-course')]);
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
  const state = { group: bends.some((b) => b.id === settings.group) ? settings.group : bends[0].id, at: Math.max(0, Math.min(100, settings.at === undefined ? 100 : +settings.at || 0)), way: settings.way === 'up' ? 'up' : 'down', level: 0 };
  const now = () => bends.find((b) => b.id === state.group);
  let timer = 0,
    running = false;
  // How far the back has bent, `at`, means a tenth of the way down at 10 and a tenth of the way up at 90.
  const done = () => (state.way === 'up' ? 100 - state.at : state.at);
  // The share of joint i in the turn so far. The published averages jump in the first five percent, so these keep the value at five.
  function shareOf(i, part) {
    const k = Math.max(0, Math.min(course.at.length - 1, part - course.at[0])),
      low = Math.floor(k);
    const at = (list) => list[low] + (k - low) * ((list[low + 1] ?? list[low]) - list[low]);
    // The averages of the table add up to about 101 percent, so they are scaled to 100.
    return (100 * at(course[state.way][i])) / course[state.way].reduce((sum, list) => sum + at(list), 0);
  }
  // Part of its average turn that the joint i, counted from L1/L2, has reached
  function reached(i) {
    const b = now();
    if (!b.course || !i) return state.at / 100 + b.from;
    const turned = ((done() / 100) * shareOf(i - 1, done())) / shareOf(i - 1, 100);
    return state.way === 'up' ? 1 - turned : turned;
  }
  // From the sacrum up, every bone keeps the turns of the joints below it.
  function pose() {
    const b = now(),
      axis = b.axis === 'x' ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, 1),
      below = new T.Matrix4();
    const turned = (middle, angle) => new T.Matrix4().makeTranslation(middle.x, middle.y, middle.z).multiply(new T.Matrix4().makeRotationAxis(axis, angle)).multiply(new T.Matrix4().makeTranslation(-middle.x, -middle.y, -middle.z));
    for (let level = 1; level <= 5; level++) {
      const angle = (((b.levels[5 - level]?.[0] || 0) * Math.PI) / 180) * reached(5 - level);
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
    place();
  }
  const tell = () => changed({ ...(state.group !== bends[0].id && { group: state.group }), ...(state.at !== 100 && { at: Math.round(state.at) }), ...(now().course && state.way === 'up' && { way: 'up' }) });
  function choose(level) {
    state.level = level === state.level ? 0 : level;
    three.select(state.level ? parts.find((p) => p.kind === 'disc' && p.level === state.level).key : null);
    for (const r of sheet.querySelectorAll('[data-level]')) r.setAttribute(r.tagName === 'BUTTON' ? 'aria-pressed' : 'data-on', String(+r.dataset.level === state.level));
  }
  // The course as four bands, one joint above the other as in the body. The full height is the whole turn so far.
  const wide = 250,
    high = 180;
  const write = (text, at) => Object.assign(svg('text', at), { textContent: say(text) });
  const whole = (i, part) => Math.round(shareOf(i, part));
  let line = null,
    says = [];
  function bands() {
    const parts = course.at.map((at) => ({ at, x: ((state.way === 'up' ? 100 - at : at) / 100) * wide, shares: course.joints.map((_, i) => shareOf(i, at)) }));
    const edge = (i) => parts.map((p) => [p.x, (high * p.shares.slice(0, i).reduce((a, b) => a + b, 0)) / 100]);
    const last = state.way === 'up' ? parts[0] : parts.at(-1);
    const drawing = svg('svg', { viewBox: `-1 -1 352 ${high + 24}`, role: 'img', 'aria-label': say('Share of each joint in the turn so far') });
    says = course.joints.map((name, i) => {
      const points = [...edge(i), ...edge(i + 1).reverse()].map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
      drawing.append(svg('polygon', { points, class: 'band', 'data-level': 4 - i, 'data-on': String(state.level === 4 - i), style: `--n:${i}` }));
      const y = (high * (last.shares.slice(0, i).reduce((a, b) => a + b, 0) + last.shares[i] / 2)) / 100 + 5;
      const value = svg('text', { x: 350, y, 'text-anchor': 'end', class: 'value' });
      drawing.append(write(names[i + 1], { x: wide + 10, y }), value);
      return value;
    });
    line = svg('line', { y1: -1, y2: high + 1, class: 'now' });
    drawing.append(line, write('Standing', { x: 0, y: high + 18 }), write('Fully bent', { x: wide, y: high + 18, 'text-anchor': 'end' }));
    drawing.addEventListener('click', (e) => e.target.dataset.level && choose(+e.target.dataset.level));
    return drawing;
  }
  function place() {
    if (!line) return;
    const x = (state.at / 100) * wide;
    line.setAttribute('x1', x);
    line.setAttribute('x2', x);
    says.forEach((t, i) => (t.textContent = done() < 5 ? '–' : whole(i, done()) + '%'));
  }
  function turnAround(way) {
    if (way === state.way) return;
    state.way = way;
    draw();
    move();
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
    line = null;
    if (b.course)
      sheet.append(
        el(
          'section',
          { class: 'ex-course' },
          el('h3', { text: 'Share of each joint in the turn so far' }),
          el('div', { class: 'seg', role: 'group', 'aria-label': 'Direction' }, ...[['down', 'Bending down'], ['up', 'Coming back up']].map(([id, text]) => el('button', { type: 'button', text, 'aria-pressed': String(state.way === id), onclick: () => {
            play(false);
            turnAround(id);
            tell();
            sheet.querySelector('.seg [aria-pressed=true]').focus();
          } }))),
          bands(),
        ),
      );
    const table = el('table', { class: 'ex-table' }, el('tr', {}, ...['Joint', 'Average', 'Standard deviation'].map((t) => el('th', { text: t }))));
    b.levels.forEach((v, i) => table.append(el('tr', {}, el('td', { text: names[i] }), el('td', { text: v ? v[0].toFixed(1) + '°' : '–' }), el('td', { text: v ? v[1].toFixed(1) + '°' : '–' }))));
    facts.replaceChildren(
      el('h2', { text: b.title }),
      el('p', { text: b.note }),
      cite(b.source),
      table,
      ...(b.course ? courseTable() : []),
      el('p', { class: 'quiet', text: b.course ? 'The model is a drawing. It follows these average shares and turns each bone about the middle of the disc. In life that point moves while a person bends.' : 'The model is a drawing. It shares the turn evenly over the movement and places it in the middle of each disc. In life both change while a person bends.' }),
    );
  }
  function courseTable() {
    const table = el('table', { class: 'ex-table' }, el('tr', {}, ...['Share so far', '10%', '50%', '100%'].map((t) => el('th', { text: t }))));
    course.joints.forEach((name, i) => table.append(el('tr', {}, el('td', { text: name }), ...[10, 50, 100].map((at) => el('td', { text: whole(i, at) + '%' })))));
    return [
      el('h2', { text: state.way === 'up' ? 'The way back up' : 'The way down' }),
      table,
      el('p', { class: 'quiet', text: 'From the table of the paper. Its averages add up to about 101%, so they are scaled to 100% here. The first 5% are left out, because the averages jump there.' }),
    ];
  }
  function play(on) {
    running = on;
    start.replaceChildren(icon(on ? 'pause' : 'play'), el('span', { text: on ? 'Pause' : 'Play' }));
    cancelAnimationFrame(timer);
    if (!on) return;
    const back = now().course && state.way === 'up' ? 2600 : 0,
      phase = (Math.acos(1 - state.at / 50) / Math.PI) * 2600,
      from = performance.now() - (back ? 5200 - phase : phase);
    const tick = (t) => {
      if (!running || signal.aborted) return;
      const gone = Math.max(0, t - from);
      state.at = 50 - 50 * Math.cos((gone / 2600) * Math.PI);
      if (now().course) turnAround(gone % 5200 < 2600 ? 'down' : 'up');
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
      if (['down', 'up'].includes(next.way)) turnAround(next.way);
      if ('at' in next) {
        play(false);
        state.at = Math.max(0, Math.min(100, +next.at || 0));
        move();
      }
    },
    report: () => ({ group: state.group, at: Math.round(state.at), ...(now().course && { way: state.way, shares: done() < 5 ? null : course.joints.map((_, i) => whole(i, done())) }), degrees: now().levels.map((v) => v && v[0]), model: three.report() }),
  };
}
