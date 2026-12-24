// Averaged muscle signals over one stride, in groups of people. The band holds the middle half of each group.
import { el } from './ui.js';
import { icon } from './icons.js';
import { catalog, load } from './explore-load.js';
import { svg } from './case-view.js';
import { say } from './language.js';
import { cite } from './cite.js';
import { actions } from './explore-facts.mjs';

export const muscleNames = {
  ME: 'Gluteus medius', MA: 'Gluteus maximus', FL: 'Tensor fasciae latae', RF: 'Rectus femoris', VM: 'Vastus medialis', VL: 'Vastus lateralis',
  ST: 'Semitendinosus', BF: 'Biceps femoris', TA: 'Tibialis anterior', PL: 'Peroneus longus', GM: 'Gastrocnemius medialis', GL: 'Gastrocnemius lateralis', SO: 'Soleus',
};
const places = { ME: 'hip', MA: 'hip', FL: 'hip', RF: 'front of the thigh', VM: 'front of the thigh', VL: 'front of the thigh', ST: 'back of the thigh', BF: 'back of the thigh', TA: 'shin', PL: 'outside of the lower leg', GM: 'calf', GL: 'calf', SO: 'calf' };
export const groupNames = { G1: ['Walking, young', 'var(--accent)'], G2: ['Walking, older', 'var(--pick)'], G3: ['Running, young', 'var(--violet)'] };

export async function signals(signal) {
  const c = (await catalog('organ-pages')).walking,
    data = await load(c, signal),
    n = c.points,
    k = c.muscles.length;
  return { ...c, curve: (g, q, m) => data.subarray((((g * 3 + q) * k + m) * n), ((g * 3 + q) * k + m + 1) * n), top: data.reduce((a, b) => Math.max(a, b), 0) };
}
// What the muscle does, and when each group of these recordings used it most
export function muscleFacts(d, key, groups) {
  const m = d.muscles.indexOf(key),
    [text, source] = actions[key];
  const rows = groups.flatMap((g) => {
    const line = d.curve(g, 1, m),
      i = line.indexOf(line.reduce((a, b) => Math.max(a, b), 0)),
      stance = d.groups[g].stance;
    return [el('dt', { text: groupNames[d.groups[g].group][0] }), el('dd', { text: Math.round(100 * (i < 100 ? (i / 100) * stance : stance + ((i - 100) / 100) * (1 - stance))) + '% of the stride' })];
  });
  return el('div', { class: 'ex-fact', 'data-muscle': key }, el('h2', { text: muscleNames[key] }), el('p', { text }), cite(source), el('p', { text: 'Most active in these recordings at:' }), el('dl', {}, ...rows));
}
const W = 260,
  H = 96;
// One muscle: a line for each group with its band. x runs from one step of the same foot to the next.
export function signalPlot(d, m, groups, { axis = true, top = d.top } = {}) {
  const X = (i) => (i / (d.points - 1)) * W,
    Y = (v) => H - (v / top) * (H - 6),
    line = (a) => [...a].map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
  const plot = svg('svg', { viewBox: `0 0 ${W} ${H + 16}`, 'data-muscle': d.muscles[m] });
  plot.append(svg('rect', { x: 0, y: 0, width: W / 2, height: H, fill: 'var(--tool)' }));
  plot.append(svg('line', { x1: 0, x2: W, y1: H, y2: H, class: 'grid' }));
  for (const g of groups) {
    const color = groupNames[d.groups[g].group][1],
      low = d.curve(g, 0, m),
      high = d.curve(g, 2, m);
    plot.append(svg('path', { d: line(high) + [...low].map((v, i) => [v, i]).reverse().map(([v, i]) => 'L' + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('') + 'Z', fill: color, 'fill-opacity': 0.13 }));
  }
  for (const g of groups) plot.append(svg('path', { d: line(d.curve(g, 1, m)), fill: 'none', stroke: groupNames[d.groups[g].group][1], 'stroke-width': 1.8, 'stroke-linejoin': 'round' }));
  if (axis) {
    const words = (x, text, anchor) => plot.append(Object.assign(svg('text', { x, y: H + 13, 'text-anchor': anchor }), { textContent: say(text) }));
    words(2, 'Foot on the ground', 'start');
    words(W - 2, 'In the air', 'end');
  }
  return { plot, X, Y };
}

export async function walkView(root, { settings, signal, facts, changed }) {
  const d = await signals(signal);
  signal.throwIfAborted();
  const asked = (settings.groups || '').split(',').filter((g) => groupNames[g]);
  const on = new Set(d.groups.map((g, i) => i).filter((i) => (asked.length ? asked.includes(d.groups[i].group) : i < 2)));
  let at = Math.max(0, Math.min(199, Math.round(+settings.at || 0))),
    running = false,
    raf = 0,
    plots = [];
  let picked = muscleNames[settings.muscle] ? settings.muscle : null;
  const about = el('div');
  function pick(key) {
    picked = key === picked ? null : key;
    draw();
    tell();
  }
  const grid = el('div', { class: 'ex-muscles' }),
    page = el('div', { class: 'ex-walk' }, grid),
    tray = el('div', { class: 'tray' });
  root.append(page, tray);
  const slider = el('input', { type: 'range', min: 0, max: d.points - 1, value: at, 'aria-label': 'Moment of the stride' }),
    out = el('output'),
    start = el('button', { type: 'button', class: 'accent', onclick: () => play(!running) });
  function draw() {
    grid.replaceChildren();
    about.replaceChildren(picked ? muscleFacts(d, picked, [...on]) : el('p', { class: 'quiet', text: 'Pick the name of a muscle to see what it does.' }));
    plots = d.muscles.map((key, m) => {
      const { plot, X, Y } = signalPlot(d, m, [...on]);
      const cursor = svg('line', { y1: 0, y2: H, class: 'cursor' }),
        dots = [...on].map((g) => svg('circle', { r: 3.5, fill: groupNames[d.groups[g].group][1], stroke: 'var(--panel)', 'stroke-width': 1.5 }));
      plot.append(cursor, ...dots);
      plot.setAttribute('role', 'img');
      plot.setAttribute('aria-label', say(muscleNames[key]));
      plot.addEventListener('pointermove', (e) => {
        if (running) return;
        const r = plot.getBoundingClientRect();
        go(Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (d.points - 1)));
      });
      grid.append(el('figure', { 'data-on': picked === key ? '' : null }, el('figcaption', {}, el('button', { type: 'button', 'aria-pressed': String(picked === key), onclick: () => pick(key) }, el('b', { text: muscleNames[key] })), el('small', { text: places[key] })), plot));
      return { X, Y, cursor, dots, m };
    });
    mark();
  }
  function mark() {
    slider.value = at;
    out.textContent = say(at < 100 ? at + '% of the time on the ground' : at - 100 + '% of the time in the air');
    for (const { X, Y, cursor, dots, m } of plots) {
      cursor.setAttribute('x1', X(at));
      cursor.setAttribute('x2', X(at));
      [...on].forEach((g, i) => {
        dots[i].setAttribute('cx', X(at));
        dots[i].setAttribute('cy', Y(d.curve(g, 1, m)[at]));
      });
    }
  }
  const tell = () => changed({ ...(at && { at }), ...(picked && { muscle: picked }), groups: [...on].map((g) => d.groups[g].group).join() });
  function go(i) {
    at = i;
    mark();
    tell();
  }
  let last = 0;
  function tick(now) {
    if (!running || signal.aborted) return;
    if (now - last > 16 && !document.hidden) {
      at = (at + Math.max(1, Math.round((now - last) / 14))) % d.points;
      last = now;
      mark();
    }
    raf = requestAnimationFrame(tick);
  }
  function play(v) {
    running = v;
    start.replaceChildren(icon(v ? 'pause' : 'play'), el('span', { text: v ? 'Pause' : 'Play' }));
    cancelAnimationFrame(raf);
    last = performance.now();
    if (v) raf = requestAnimationFrame(tick);
  }
  slider.oninput = () => (play(false), go(+slider.value));
  const toggles = d.groups.map((g, i) => {
    const [name, color] = groupNames[g.group];
    const b = el(
      'button',
      {
        type: 'button',
        class: 'ex-group',
        'aria-pressed': String(on.has(i)),
        style: '--dot:' + color,
        onclick: () => {
          if (on.has(i) && on.size === 1) return;
          if (!on.delete(i)) on.add(i);
          const order = [...on].sort();
          on.clear();
          for (const o of order) on.add(o);
          b.setAttribute('aria-pressed', String(on.has(i)));
          draw();
          tell();
        },
      },
      el('i'),
      el('span', { text: name }),
    );
    return b;
  });
  tray.append(start, el('label', { class: 'ex-range' }, slider, out), ...toggles);
  const table = el('table', { class: 'ex-table' }, el('tr', {}, ...['Group', 'People', 'Age', 'Steps'].map((t) => el('th', { text: t }))));
  for (const g of d.groups) table.append(el('tr', {}, el('td', { text: groupNames[g.group][0] }), el('td', { text: String(g.people) }), el('td', { class: 'whole', text: g.age[0] + '–' + g.age[2] }), el('td', { text: g.steps.toLocaleString('en-US') })));
  facts.append(
    about,
    el('h2', { text: 'Who was measured' }),
    table,
    el('p', { class: 'quiet', text: 'Some people both walked and ran, so the groups add up to more than 215.' }),
    el('p', { class: 'quiet', text: 'Each recording is scaled to its own highest value. The lines show when a muscle is active, not how strong it is compared with another person.' }),
  );
  play(false);
  draw();
  signal.addEventListener('abort', () => play(false), { once: true });
  return {
    set(next) {
      if ('at' in next) go(next.at);
      if (muscleNames[next.muscle]) pick(next.muscle);
    },
    report: () => ({ at, muscle: picked, groups: [...on].map((g) => d.groups[g].group), muscles: d.muscles.length, playing: running }),
  };
}
