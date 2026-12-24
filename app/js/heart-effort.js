// The same heart at rest, during exercise and at the hardest effort. The three films run at the same clock, in real
// time, and the curves count the left ventricle in the slice that is shown. The numbers beside them are of all 15 people.
import { el } from './ui.js';
import { icon } from './icons.js';
import { choice } from './field.js';
import { cite } from './cite.js';
import { catalog, load, tiles, volunteer } from './explore-load.js';
import { panel, svg } from './case-view.js';
import { effortOf, average, measures } from './heart-numbers.mjs';
import { say } from './language.js';

const names = { rest: 'At rest', exercise: 'Exercise', most: 'Hardest effort' },
  usual = '07', // close to the average of all 15
  shown = 72; // pixels of the film around the heart, 115 mm

const text = (words, at, cls) => Object.assign(svg('text', { ...at, ...(cls && { class: cls }) }), { textContent: words });

// The edge of the outlined area as one smooth closed line, in pixels of the film
function around(mask, room) {
  const next = new Map(),
    on = (x, y) => x >= 0 && y >= 0 && x < room && y < room && mask[y * room + x],
    key = (x, y) => y * (room + 1) + x;
  for (let y = 0; y < room; y++)
    for (let x = 0; x < room; x++) {
      if (!on(x, y)) continue;
      if (!on(x, y - 1)) next.set(key(x, y), [x + 1, y]);
      if (!on(x + 1, y)) next.set(key(x + 1, y), [x + 1, y + 1]);
      if (!on(x, y + 1)) next.set(key(x + 1, y + 1), [x, y + 1]);
      if (!on(x - 1, y)) next.set(key(x, y + 1), [x, y]);
    }
  let line = [];
  while (next.size) {
    const loop = [];
    let [at] = next.keys();
    while (next.has(at)) {
      const p = next.get(at);
      next.delete(at);
      loop.push(p);
      at = key(...p);
    }
    if (loop.length > line.length) line = loop;
  }
  for (let round = 0; round < 2; round++)
    line = line.map((_, i) => {
      let x = 0,
        y = 0;
      for (let d = -2; d <= 2; d++) {
        const p = line[(i + d + line.length) % line.length];
        x += p[0] / 5;
        y += p[1] / 5;
      }
      return [x, y];
    });
  return line;
}

export async function effortView(root, { view, settings, signal, facts, changed }) {
  const wait = el('p', { class: 'ex-wait', role: 'status', text: 'Loading the films…' }),
    panels = el('div', { class: 'ex-panels ex-films', 'data-n': 3 }, wait),
    tray = el('div', { class: 'tray' });
  root.append(panels, tray);
  const list = await catalog('heart-films'),
    person = list.people.find((p) => p.id === settings.case) || list.people.find((p) => p.id === usual),
    { frameMs, count } = list.real,
    levels = person.levels;
  const state = { case: person.id, at: Math.max(0, Math.min(count - 1, Math.round(+settings.at || 0))), speed: ['0.5', '0.25'].includes(settings.speed) ? settings.speed : '1', left: settings.left !== '0' };
  const [pages, masks] = await Promise.all([Promise.all(levels.map((l) => tiles(l, signal))), Promise.all(levels.map((l) => l.edges && load(l.edges, signal)))]);
  signal.throwIfAborted();
  wait.remove();

  // ------------------------------------------------ the films
  const films = levels.map((l, i) => {
    const canvas = el('canvas', { role: 'img', 'aria-label': say(names[l.level]) + '. ' + say('Film of one slice through both ventricles') }),
      box = panel(names[l.level], el('div', { class: 'ex-cut' }, canvas));
    if (l.rate) box.append(el('p', { class: 'ex-rate' }, el('strong', { text: String(l.rate) }), ' ', el('span', { text: 'beats a minute' })));
    else box.append(el('p', { class: 'ex-rate' }, el('span', { text: 'Too blurred to outline' })));
    panels.append(box);
    return { l, canvas, pen: canvas.getContext('2d'), page: pages[i], mask: masks[i], lines: [] };
  });
  function paint() {
    for (const { l, canvas, pen, page, mask, lines } of films) {
      const ratio = Math.min(2, devicePixelRatio || 1),
        w = Math.round(canvas.clientWidth * ratio) || 1,
        h = Math.round(canvas.clientHeight * ratio) || 1;
      if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
      pen.clearRect(0, 0, w, h);
      pen.imageSmoothingQuality = 'high';
      // All three films have the same scale. A longer side shows more of the film, as far as it goes.
      const k = Math.min(w, h) / shown,
        wide = Math.min(l.room, w / k),
        tall = Math.min(l.room, h / k),
        x = (l.room - wide) / 2,
        y = (l.room - tall) / 2,
        left = (state.at % l.columns) * l.room,
        top = Math.floor(state.at / l.columns) * l.room;
      pen.drawImage(page, left + x, top + y, wide, tall, (w - wide * k) / 2, (h - tall * k) / 2, wide * k, tall * k);
      if (!mask || !state.left) continue;
      const each = l.room * l.room,
        line = (lines[state.at] ||= around(mask.subarray(state.at * each, (state.at + 1) * each), l.room));
      pen.beginPath();
      for (const [px, py] of line) pen.lineTo((px - l.room / 2) * k + w / 2, (py - l.room / 2) * k + h / 2);
      pen.closePath();
      pen.lineWidth = 2 * ratio;
      pen.strokeStyle = '#ff7b66';
      pen.stroke();
    }
  }

  // ------------------------------------------------ the curves, one lane for each film, on one scale
  const small = innerWidth < 600,
    W = small ? 372 : 720,
    L = small ? 96 : 112,
    R = small ? 62 : 74,
    lane = 46,
    every = levels.flatMap((l) => l.areas || []),
    least = Math.min(...every) * 0.8,
    most = Math.max(...every),
    X = (i) => L + ((W - L - R) * i) / (count - 1),
    H = lane * levels.length + 24;
  const picture = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': say('Size of the left ventricle in this slice over four seconds') });
  const values = levels.map((l, k) => {
    const base = lane * (k + 1),
      Y = (v) => base - (lane - 8) * ((v - least) / (most - least));
    picture.append(svg('line', { x1: L, x2: W - R, y1: base, y2: base, class: 'grid' }), text(say(names[l.level]), { x: 0, y: base - 12 }));
    if (!l.areas) return void picture.append(text(say('The authors could not outline this film.'), { x: L + 8, y: base - 12 }));
    picture.append(svg('path', { d: l.areas.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(''), class: 'trace' }));
    const dot = svg('circle', { r: 4, class: 'spot' }),
      value = text('', { x: W, y: base - 12, 'text-anchor': 'end' }, 'value');
    picture.append(dot, value);
    return { l, dot, value, Y };
  });
  for (let s = 0; s <= 3; s++) picture.append(text(s + ' s', { x: X((s * 1000) / frameMs), y: H - 4, 'text-anchor': 'middle' }));
  const cursor = svg('line', { y1: 0, y2: H - 22, class: 'cursor' });
  picture.append(cursor);
  picture.addEventListener('pointerdown', (e) => {
    const r = picture.getBoundingClientRect();
    play(false);
    go(Math.max(0, Math.min(count - 1, Math.round(((((e.clientX - r.left) / r.width) * W - L) / (W - L - R)) * (count - 1)))));
    tell();
  });
  panels.after(el('div', { class: 'ex-chart ex-lanes' }, el('div', {}, el('b', { text: 'Size of the left ventricle in this slice' }), el('small', { text: 'Outlined by software in every picture' })), picture));

  // ------------------------------------------------ time
  const slider = el('input', { type: 'range', min: 0, max: count - 1, value: state.at, 'aria-label': 'Moment' }),
    out = el('output'),
    start = el('button', { type: 'button', class: 'accent', onclick: () => play(!running) });
  let running = false,
    timer = 0;
  function go(i) {
    state.at = i;
    slider.value = i;
    out.textContent = ((i * frameMs) / 1000).toFixed(1) + ' s';
    cursor.setAttribute('x1', X(i));
    cursor.setAttribute('x2', X(i));
    for (const v of values) {
      if (!v) continue;
      v.dot.setAttribute('cx', X(i));
      v.dot.setAttribute('cy', v.Y(v.l.areas[i]));
      v.value.textContent = v.l.areas[i].toFixed(1) + ' cm²';
    }
    paint();
  }
  function play(on) {
    running = on;
    start.replaceChildren(icon(on ? 'pause' : 'play'), el('span', { text: on ? 'Pause' : 'Play' }));
    cancelAnimationFrame(timer);
    if (!on) return;
    let from = performance.now(),
      first = state.at;
    const tick = (now) => {
      if (!running || signal.aborted) return;
      // The clock decides which picture is due, so a slow computer skips pictures and keeps the time.
      // A browser may stamp the first turn a little before the press, so the time gone is never below zero.
      const i = Math.floor(first + (Math.max(0, now - from) * +state.speed) / frameMs) % count;
      if (i !== state.at && !document.hidden) go(i);
      timer = requestAnimationFrame(tick);
    };
    restart = () => {
      from = performance.now();
      first = state.at;
    };
    timer = requestAnimationFrame(tick);
  }
  let restart = () => {};
  slider.oninput = () => {
    play(false);
    go(+slider.value);
    tell();
  };
  const tell = () => changed({ ...(state.case !== usual && { case: state.case }), ...(state.at && !running && { at: state.at }), ...(state.speed !== '1' && { speed: state.speed }), ...(!state.left && { left: 0 }) });
  const pick = (id) => changed({ case: id }, true);
  const mark = el('button', { type: 'button', 'aria-pressed': String(state.left), title: 'Left ventricle', onclick: () => {
    state.left = !state.left;
    mark.setAttribute('aria-pressed', String(state.left));
    paint();
    tell();
  } }, icon('marker'), el('span', { text: 'Left ventricle' }));
  tray.append(
    choice('Recording', list.people.map((p) => [p.id, volunteer(p.id)]), state.case, pick),
    el('div', { class: 'ex-play' }, start, slider, out),
    choice('Speed', [['1', 'Real speed'], ['0.5', 'Half speed'], ['0.25', 'Quarter speed']], state.speed, (v) => ((state.speed = v), restart(), tell())),
    mark,
  );

  // ------------------------------------------------ all volunteers: one dot each, at rest and during exercise
  const people = list.people.map((p) => ({ id: p.id, ...effortOf(p) })),
    mine = people.find((p) => p.id === person.id);
  const show = (m, v) => v.toFixed(m.digits);
  facts.append(el('h2', { text: 'From rest to exercise' }));
  for (const m of measures) {
    const [low, high] = m.scale,
      at = (v) => 62 + (226 * (v - low)) / (high - low),
      drawing = svg('svg', { viewBox: '0 0 296 56', role: 'img', 'aria-label': say(m.title) + ': ' + show(m, mine.rest[m.id]) + ' → ' + show(m, mine.exercise[m.id]) + ' ' + say(m.unit) });
    [['rest', 'Rest', 14], ['exercise', 'Exercise', 38]].forEach(([level, name, y]) => {
      drawing.append(text(say(name), { x: 0, y: y + 4 }), svg('line', { x1: 62, x2: 288, y1: y, y2: y, class: 'grid' }));
      for (const p of people) {
        if (p === mine) continue;
        const dot = svg('circle', { cx: at(p[level][m.id]).toFixed(1), cy: y, r: 4.5, 'data-id': p.id }, svg('title'));
        dot.firstChild.textContent = say(volunteer(p.id)) + ': ' + show(m, p[level][m.id]) + ' ' + say(m.unit);
        dot.addEventListener('click', () => pick(p.id));
        drawing.append(dot);
      }
      const middle = at(average(people.map((p) => p[level][m.id])));
      drawing.append(svg('line', { x1: middle, x2: middle, y1: y - 9, y2: y + 9, class: 'mean' }));
    });
    drawing.append(svg('line', { x1: at(mine.rest[m.id]), y1: 14, x2: at(mine.exercise[m.id]), y2: 38, class: 'link' }), ...[['rest', 14], ['exercise', 38]].map(([level, y]) => svg('circle', { cx: at(mine[level][m.id]).toFixed(1), cy: y, r: 6, class: 'mine' })));
    facts.append(
      el('div', { class: 'ex-spread', 'data-measure': m.id }, el('div', {}, el('span', { text: m.title }), el('strong', { translate: 'no', text: show(m, mine.rest[m.id]) + ' → ' + show(m, mine.exercise[m.id]) }), el('small', { text: m.unit })), drawing),
    );
  }
  facts.append(
    el('p', { class: 'quiet', text: 'Orange is this volunteer, the other dots are the other 14, and the upright line is the average. The volumes come from outlines corrected by people, and the beats a minute from the paper. The blood pumped each minute is worked out here from the two.' }),
    cite(['effort', 'pulses']),
  );

  const watch = new ResizeObserver(paint);
  films.forEach((f) => watch.observe(f.canvas));
  signal.addEventListener('abort', () => {
    watch.disconnect();
    play(false);
    pages.forEach((p) => p.close());
  }, { once: true });
  play(false);
  go(state.at);
  panels.dataset.ready = '1';
  if (view.play && settings.play !== '0' && !settings.at && document.body.dataset.still !== 'true' && !matchMedia('(prefers-reduced-motion: reduce)').matches) play(true);
  return {
    set(next) {
      if (next.case && next.case !== state.case && list.people.some((p) => p.id === next.case)) return pick(next.case);
      if ('at' in next || 'frame' in next) {
        play(false);
        go(Math.max(0, Math.min(count - 1, Math.round(+(next.at ?? next.frame) || 0))));
      }
    },
    report: () => ({ case: state.case, at: state.at, seconds: +((state.at * frameMs) / 1000).toFixed(2), running, areas: Object.fromEntries(levels.map((l) => [l.level, l.areas ? l.areas[state.at] : null])), rest: mine.rest, exercise: mine.exercise }),
  };
}
