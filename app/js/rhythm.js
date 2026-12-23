// Real ECG recordings beside a drawing of the path the signal takes.
// Beats come from the recording. Everything else in the drawing is drawn, and the page says so.
import { el } from './ui.js';
import { icon } from './icons.js';
import { choice } from './field.js';
import { catalog, load } from './explore-load.js';
import { svg } from './case-view.js';
import { rhythms, shapes, around, paths, papers, lit } from './rhythm-paths.mjs';
import { say } from './language.js';

export async function recordings(signal) {
  const c = (await catalog('organ-pages')).ecg,
    bytes = await load(c, signal),
    all = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2);
  return {
    leads: c.leads,
    rate: c.rate,
    samples: c.samples,
    records: c.records.map((r, i) => ({
      ...r,
      beats: r.beats.map((b) => b / c.rate),
      odd: r.odd.map((b) => b / c.rate),
      signal: c.leads.map((_, k) => all.subarray((i * 12 + k) * c.samples, (i * 12 + k + 1) * c.samples)),
    })),
  };
}

// The paper strip: rows of leads over ten seconds, 0.2 s and 0.5 mV to a large square.
export function strip(host, { signal, onTime, label }) {
  const canvas = el('canvas', { role: 'img', 'aria-label': label, tabindex: onTime ? '0' : null });
  host.append(el('div', { class: 'ex-strip' }, canvas));
  let state;
  const L = 44;
  function paint() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || !state) return;
    const ratio = Math.min(2, devicePixelRatio || 1),
      pen = canvas.getContext('2d');
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, w, h);
    const css = getComputedStyle(canvas),
      ink = (n) => css.getPropertyValue('--' + n).trim();
    const { record, rows, leads, t, window: band, from = 0, seconds = 10, quiet } = state;
    const X = (s) => L + ((s - from) * (w - L - 12)) / seconds,
      top = 34,
      each = (h - top - 26) / rows.length;
    // A phone is too narrow for ten seconds of small squares.
    const px = (w - L - 12) / seconds;
    for (let i = 0; i <= seconds * 5; i++) {
      if (px < 60 && i % 5) continue;
      pen.fillStyle = ink(i % 5 ? 'line' : 'line-strong');
      pen.globalAlpha = i % 5 ? 0.7 : 0.45;
      pen.fillRect(X(from + i / 5), top, 1, h - top - 26);
    }
    pen.globalAlpha = 1;
    pen.font = '12px ' + css.fontFamily;
    pen.fillStyle = ink('muted');
    pen.textAlign = 'center';
    for (let i = 0; i <= seconds; i += px < 60 ? 2 : 1) pen.fillText(from + i + ' s', X(from + i), h - 9);
    if (band) {
      pen.fillStyle = ink('accent');
      pen.globalAlpha = 0.16;
      pen.fillRect(X(band[0]), top, X(band[1]) - X(band[0]), h - top - 26);
      pen.globalAlpha = 1;
    }
    // Every row uses the same scale: the tallest one decides.
    const span = Math.max(1.6, ...rows.map((k) => (Math.max(...record.signal[k]) - Math.min(...record.signal[k])) / 1000)) * 1.12,
      scale = each / span;
    rows.forEach((k, row) => {
      const s = record.signal[k],
        middle = (Math.max(...s) + Math.min(...s)) / 2000,
        Y = (mv) => top + each * (row + 0.5) - (mv - middle) * scale;
      pen.beginPath();
      for (let i = Math.max(0, Math.floor(from * 100)); i < Math.min(s.length, (from + seconds) * 100 + 1); i++) pen.lineTo(X(i / 100), Y(s[i] / 1000));
      pen.strokeStyle = ink('text');
      pen.lineWidth = 1.5;
      pen.lineJoin = 'round';
      pen.stroke();
      pen.fillStyle = ink('text');
      pen.textAlign = 'left';
      pen.font = '500 13px ' + css.fontFamily;
      pen.fillText(leads[k].replace('AV', 'aV'), 12, Y(middle) + 4);
    });
    if (!quiet) {
      // A mark over each beat that was found. An extra beat is marked in orange.
      for (const b of record.beats) {
        if (b < from || b > from + seconds) continue;
        pen.fillStyle = ink(record.odd.includes(b) ? 'pick' : 'accent');
        pen.beginPath();
        pen.moveTo(X(b) - 5, top - 14);
        pen.lineTo(X(b) + 5, top - 14);
        pen.lineTo(X(b), top - 6);
        pen.fill();
      }
      pen.font = '12px ' + css.fontFamily;
      pen.textAlign = 'center';
      pen.fillStyle = ink('muted');
      if (px > 60)
        record.beats.forEach((b, i) => {
          const c = record.beats[i + 1];
          if (c && X(c) - X(b) > 52) pen.fillText(c - b >= 1 ? (c - b).toFixed(2) + ' s' : Math.round((c - b) * 1000) + ' ms', (X(b) + X(c)) / 2, top - 6);
        });
      if (t !== undefined) {
        pen.fillStyle = ink('accent');
        pen.fillRect(X(t) - 0.75, top - 4, 1.5, h - top - 22);
      }
    }
  }
  const watch = new ResizeObserver(paint);
  watch.observe(canvas);
  document.addEventListener('atlas-theme', paint, { signal });
  signal.addEventListener('abort', () => watch.disconnect(), { once: true });
  if (onTime) {
    const go = (e) => {
      const { from = 0, seconds = 10 } = state;
      onTime(Math.max(0, Math.min(9.99, from + ((e.offsetX - L) / (canvas.clientWidth - L - 12)) * seconds)));
    };
    canvas.addEventListener('pointerdown', (e) => (canvas.setPointerCapture(e.pointerId), go(e)));
    canvas.addEventListener('pointermove', (e) => e.buttons && go(e));
    canvas.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 0.02, ArrowLeft: -0.02, PageUp: 0.5, PageDown: -0.5 }[e.key];
      if (!d) return;
      e.preventDefault();
      onTime(Math.max(0, Math.min(9.99, state.t + d)));
    });
  }
  return { canvas, draw: (s) => ((state = s), paint()) };
}

// The drawn heart
export function heartDrawing(host) {
  const chamberInk = { ra: 'var(--cool)', la: 'var(--warm)', rv: 'var(--cool)', lv: 'var(--warm)' };
  const picture = svg('svg', { viewBox: '46 14 312 396', role: 'img', 'aria-label': say('Drawing of the heart and the path of its signal') });
  const chambers = {},
    tracks = {};
  around.vessels.forEach((d, i) => picture.append(svg('path', { d, fill: i < 2 ? 'var(--cool)' : i === 2 ? 'var(--warm)' : 'var(--cool)', 'fill-opacity': 0.16 })));
  picture.append(svg('path', { d: around.wall, fill: 'var(--warm)', 'fill-opacity': 0.2, stroke: 'var(--warm)', 'stroke-opacity': 0.4, 'stroke-width': 1.2 }));
  for (const [k, d] of Object.entries(shapes)) {
    picture.append(svg('path', { d, fill: 'var(--panel)' }), svg('path', { d, fill: chamberInk[k], 'fill-opacity': 0.1, stroke: chamberInk[k], 'stroke-opacity': 0.5, 'stroke-width': 1.2 }));
    chambers[k] = svg('path', { d, fill: chamberInk[k], 'fill-opacity': 0 });
    picture.append(chambers[k]);
  }
  for (const [k, d] of Object.entries(paths)) {
    const track = svg('path', { d, fill: 'none', stroke: 'var(--line-strong)', 'stroke-width': 1.5, 'stroke-dasharray': '3 4', opacity: 0 }),
      line = svg('path', { d, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0 }),
      dot = svg('circle', { r: 6, fill: 'var(--accent)', stroke: 'var(--panel)', 'stroke-width': 2, opacity: 0 });
    picture.append(track, line, dot);
    tracks[k] = { track, line, dot, length: 0 };
  }
  const nodes = svg('g');
  for (const [x, y, name, tx, ty, anchor] of [
    [120, 90, 'Sinus node', 132, 107, 'start'],
    [188, 194, 'AV node', 178, 188, 'end'],
  ])
    nodes.append(svg('circle', { cx: x, cy: y, r: 6.5, fill: 'var(--mark)', stroke: 'var(--text)', 'stroke-width': 1.2 }), Object.assign(svg('text', { x: tx, y: ty, 'text-anchor': anchor }), { textContent: say(name) }));
  for (const [x, y, name] of [[142, 138, 'Right atrium'], [260, 150, 'Left atrium'], [148, 268, 'Right ventricle'], [262, 232, 'Left ventricle']])
    nodes.append(Object.assign(svg('text', { x, y, 'text-anchor': 'middle' }), { textContent: say(name) }));
  const extra = svg('g');
  picture.append(nodes, extra);
  host.append(el('div', { class: 'ex-heart' }, picture, el('span', { class: 'stamp', text: 'Drawing, seen from the front' })));
  let used;
  return {
    set(rhythm) {
      const items = [...rhythm.beat, ...(rhythm.odd || []), ...(rhythm.free?.items || [])];
      used = new Set(items.map((i) => i.path).filter(Boolean));
      if (rhythm.loop) used.add(rhythm.loop.path);
      for (const [k, t] of Object.entries(tracks)) {
        t.track.setAttribute('opacity', used.has(k) ? 0.8 : 0);
        t.length ||= t.line.getTotalLength();
      }
      extra.replaceChildren();
      const cross = (at, name) => {
        const [x, y] = at;
        extra.append(svg('path', { d: `M${x - 7} ${y - 7}L${x + 7} ${y + 7}M${x + 7} ${y - 7}L${x - 7} ${y + 7}`, stroke: 'var(--bad)', 'stroke-width': 4, 'stroke-linecap': 'round' }));
        extra.append(Object.assign(svg('text', { x: x + 14, y: y + 20 }), { textContent: say(name) }));
      };
      if (rhythm.cut) cross(rhythm.cut, 'Blocked');
      if (rhythm.stop) cross([rhythm.stop[0] + 6, rhythm.stop[1] + 14], 'Blocked');
      if (rhythm.focus) extra.append(svg('circle', { cx: rhythm.focus[0], cy: rhythm.focus[1], r: 6.5, fill: 'var(--pick)', stroke: 'var(--panel)', 'stroke-width': 1.5 }));
      if (rhythm.flicker)
        this.sparks = Array.from({ length: 16 }, (_, i) => {
          const left = i % 2,
            c = svg('circle', { r: 4, cx: (left ? 226 : 108) + ((i * 37) % 70), cy: 84 + ((i * 53) % 92), fill: 'var(--accent)', opacity: 0 });
          extra.append(c);
          return c;
        });
      else this.sparks = null;
    },
    show(now, t) {
      for (const [k, c] of Object.entries(chambers)) c.setAttribute('fill-opacity', (0.62 * (now.chambers[k] || 0)).toFixed(3));
      for (const [k, { line, dot, length }] of Object.entries(tracks)) {
        const at = now.paths[k],
          loop = now.loop?.path === k;
        if (loop) {
          const part = 0.28 * length,
            head = now.loop.turn * length;
          line.setAttribute('stroke-dasharray', `${part} ${length - part}`);
          line.setAttribute('stroke-dashoffset', part - head);
          line.setAttribute('opacity', 0.9);
          const p = line.getPointAtLength(head);
          dot.setAttribute('cx', p.x);
          dot.setAttribute('cy', p.y);
          dot.setAttribute('opacity', 1);
          continue;
        }
        line.setAttribute('opacity', at ? at.fade : 0);
        dot.setAttribute('opacity', at && at.p < 1 ? 1 : 0);
        if (!at) continue;
        const done = at.p * length;
        line.setAttribute('stroke-dasharray', `${done} ${length}`);
        line.setAttribute('stroke-dashoffset', at.back ? done - length : 0);
        const p = line.getPointAtLength(at.back ? length - done : done);
        dot.setAttribute('cx', p.x);
        dot.setAttribute('cy', p.y);
      }
      this.sparks?.forEach((s, i) => s.setAttribute('opacity', Math.max(0, Math.sin(t * (17 + (i % 5) * 3.1) + i * 2.4)).toFixed(2)));
    },
  };
}

const paper = (key) => {
  const [name, doi] = papers[key];
  return el('a', { href: 'https://doi.org/' + doi, target: '_blank', rel: 'noopener', text: name });
};
export const plainRate = (r) => {
  const gaps = r.beats.slice(1).map((b, i) => b - r.beats[i]),
    mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  return { rate: Math.round(60 / mean), low: Math.min(...gaps), high: Math.max(...gaps) };
};

export async function rhythmView(root, { settings, signal, facts, changed }) {
  const data = await recordings(signal);
  signal.throwIfAborted();
  const box = el('div', { class: 'ex-rhythm' }),
    tray = el('div', { class: 'tray' });
  root.append(box, tray);
  const state = { id: rhythms[settings.case] ? settings.case : '302', t: 0, step: Math.max(0, Math.round(+settings.step || 0)), speed: 0.25, all: settings.leads === '12', running: false };
  const heart = heartDrawing(box);
  const paperStrip = strip(box, { signal, label: 'ECG strip over ten seconds. Move along it with the arrow keys.', onTime: (t) => (play(false), (state.step = 0), (state.t = t), paint(), steps()) });
  const record = () => data.records.find((r) => r.id === state.id);
  const rhythm = () => rhythms[state.id];
  // A step is shown at one beat well inside the recording.
  const anchor = (s) => {
    const r = record(),
      list = s.odd ? r.odd : r.beats.filter((b) => !r.odd.includes(b));
    return list.find((b) => b > 1.2) ?? list[0];
  };
  const band = () => {
    const s = state.step && rhythm().steps[state.step - 1];
    if (!s) return null;
    const a = anchor(s);
    return [a + s.from, a + s.to];
  };
  function paint() {
    const r = record(),
      now = lit(rhythm(), r.beats, r.odd, state.t);
    heart.show(now, state.t);
    const lead = data.leads.indexOf(rhythm().lead),
      rows = state.all ? data.leads.map((_, i) => i) : [...new Set([lead, 1, 6, 10])].slice(0, 3);
    paperStrip.draw({ record: r, rows, leads: data.leads, t: state.t, window: band() });
  }
  let raf = 0,
    last = 0;
  function tick(now) {
    if (!state.running || signal.aborted) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!document.hidden) {
      const w = band();
      // One step loops slowly on its own. Without a step the whole recording runs.
      state.t += dt * (w ? 0.09 : state.speed);
      if (w && (state.t > w[1] + 0.03 || state.t < w[0] - 0.05)) state.t = w[0];
      if (state.t >= 10) state.t = 0;
      paint();
    }
    raf = requestAnimationFrame(tick);
  }
  const start = el('button', { type: 'button', class: 'accent', onclick: () => play(!state.running) });
  function play(on) {
    state.running = on;
    start.replaceChildren(icon(on ? 'pause' : 'play'), el('span', { text: on ? 'Pause' : 'Play' }));
    cancelAnimationFrame(raf);
    last = performance.now();
    if (on) raf = requestAnimationFrame(tick);
  }
  const still = () => document.body.dataset.still === 'true';
  function go(step) {
    state.step = step;
    const w = band();
    // With reduced motion a step stands still at its end.
    state.t = w ? (still() ? w[1] : w[0]) : state.t;
    if (w && !still()) play(true);
    paint();
    steps();
    tell();
  }
  const tell = () => changed({ ...(state.id !== '302' && { case: state.id }), ...(state.step && { step: state.step }), ...(state.all && { leads: 12 }) });
  function steps() {
    const r = record(),
      it = rhythm(),
      m = plainRate(r);
    const list = el('ol', { class: 'ex-how' });
    it.steps.forEach((s, i) =>
      list.append(
        el(
          'li',
          {},
          el('button', { type: 'button', 'aria-pressed': String(state.step === i + 1), onclick: () => go(state.step === i + 1 ? 0 : i + 1) }, el('span', { text: s.text })),
          el('small', {}, s.source ? paper(s.source) : s.recorded ? 'From this recording' : 'No checked source yet. An expert should review this step.'),
        ),
      ),
    );
    facts.replaceChildren(
      el(
        'div',
        { class: 'ex-fact' },
        el('h2', { text: it.title }),
        it.also ? el('p', { class: 'quiet', text: it.also }) : null,
        el(
          'dl',
          {},
          ...[
            ['Person', r.sex + ', ' + r.age],
            ['Beats a minute', String(m.rate)],
            ['Time between beats', Math.round(m.low * 1000) + '–' + Math.round(m.high * 1000) + ' ms'],
            ...(r.odd.length ? [['Beats of another shape', String(r.odd.length)]] : []),
          ].flatMap(([a, b]) => [el('dt', { text: a }), el('dd', { text: b })]),
        ),
        el('p', { class: 'quiet' }, el('span', { text: 'Stored report: ' }), el('q', { translate: 'no', text: r.report })),
      ),
      el('h2', { text: 'Step by step' }),
      list,
      ...(it.drawn ? [el('p', { class: 'quiet', text: it.drawn })] : []),
    );
  }
  const menu = choice(
    'Recording',
    Object.entries(rhythms).map(([id, r]) => [id, r.also || r.title]),
    state.id,
    (id) => {
      state.id = id;
      state.step = 0;
      state.t = 0;
      heart.set(rhythm());
      paint();
      steps();
      tell();
    },
  );
  const twelve = el('button', { type: 'button', 'aria-pressed': String(state.all), onclick: () => ((state.all = !state.all), twelve.setAttribute('aria-pressed', String(state.all)), paint(), tell()) }, icon('chart'), el('span', { text: 'All 12 leads' }));
  const whole = el('button', { type: 'button', onclick: () => go(0) }, icon('reset'), el('span', { text: 'Whole recording' }));
  tray.append(
    menu,
    start,
    choice('Playback speed', [['0.1', '1/10 speed'], ['0.25', '¼ speed'], ['0.5', '½ speed'], ['1', '1× speed']], '0.25', (v) => (state.speed = +v)),
    whole,
    twelve,
  );
  heart.set(rhythm());
  play(false);
  if (state.step > rhythm().steps.length) state.step = 0;
  if (state.step) go(state.step);
  else {
    steps();
    paint();
    if (!still() && settings.play !== '0') play(true);
  }
  signal.addEventListener('abort', () => play(false), { once: true });
  return {
    set(next) {
      if (next.case && rhythms[next.case]) {
        menu.value = state.id = String(next.case);
        heart.set(rhythm());
      }
      if ('time' in next) {
        play(false);
        state.t = next.time;
      }
      if ('step' in next) go(next.step);
      else {
        steps();
        paint();
      }
    },
    report() {
      const r = record();
      return { case: state.id, title: rhythm().title, time: +state.t.toFixed(3), step: state.step, playing: state.running, beats: r.beats, lit: lit(rhythm(), r.beats, r.odd, state.t), ...plainRate(r) };
    },
  };
}
