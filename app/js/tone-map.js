// Which place along the cochlea answers best to which tone. The place comes from Greenwood's formula for people,
// set on the average length of the basilar membrane. The spiral is a drawing.
import { el } from './ui.js';
import { icon } from './icons.js';
import { cite } from './cite.js';
import { svg, panel } from './case-view.js';
import { cochlea, placeOf } from './explore-facts.mjs';
import { say } from './language.js';

const octaves = [125, 250, 500, 1000, 2000, 4000, 8000, 16000],
  short = (hz) => (hz >= 1000 ? hz / 1000 + ' kHz' : hz + ' Hz');
const total = cochlea.turns * 2 * Math.PI,
  radius = (angle) => 118 * (1 - (0.8 * angle) / total);
// Points along the spiral with their share of the whole length, base first
const points = (() => {
  const list = [];
  let length = 0;
  for (let i = 0; i <= 800; i++) {
    const angle = (i / 800) * total,
      r = radius(angle),
      p = { x: 150 - r * Math.cos(angle), y: 140 - r * Math.sin(angle), angle, length: 0 };
    if (i) length += Math.hypot(p.x - list[i - 1].x, p.y - list[i - 1].y);
    p.length = length;
    list.push(p);
  }
  for (const p of list) p.share = p.length / length;
  return list;
})();
const onSpiral = (hz) => {
  const share = 1 - placeOf(hz);
  return points.find((p) => p.share >= share) || points.at(-1);
};
const fromBase = (hz) => (1 - placeOf(hz)) * cochlea.mm;

export async function tonesView(root, { settings, signal, facts, changed }) {
  const state = { hz: Math.max(20, Math.min(20000, Math.round(+settings.hz || 1000))) };
  const spiral = svg('svg', { viewBox: '0 0 300 280', role: 'img', 'aria-label': say('The cochlea as a spiral with the place of each tone') });
  spiral.append(svg('path', { d: points.map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(''), class: 'coil' }));
  const word = (x, y, text, anchor = 'middle') => Object.assign(svg('text', { x, y, 'text-anchor': anchor }), { textContent: say(text) });
  for (const hz of octaves) {
    const p = onSpiral(hz),
      r = radius(p.angle),
      out = (r + 15) / r;
    spiral.append(svg('circle', { cx: p.x, cy: p.y, r: 2.5, class: 'mark' }), word(150 + (p.x - 150) * out, 143 + (p.y - 140) * out, hz >= 1000 ? hz / 1000 + 'k' : String(hz)));
  }
  spiral.append(word(26, 158, 'Base'), word(150, 143, 'Tip'));
  const dot = svg('circle', { r: 8, class: 'now' });
  spiral.append(dot);
  // The same places on a straight line, in millimetres
  const X = (mm) => 20 + (560 * mm) / cochlea.mm;
  const line = svg('svg', { viewBox: '0 0 600 74', role: 'img', 'aria-label': say('The same places on a straight line') });
  line.append(svg('path', { d: `M${X(0)} 34H${X(cochlea.mm)}`, class: 'coil' }));
  for (const hz of octaves) line.append(svg('circle', { cx: X(fromBase(hz)), cy: 34, r: 2.5, class: 'mark' }), word(X(fromBase(hz)), 18, hz >= 1000 ? hz / 1000 + 'k' : String(hz)));
  for (const mm of [0, 10, 20, 30]) line.append(mm ? word(X(mm), 64, mm + ' mm') : word(12, 64, '0 mm', 'start'));
  const spot = svg('circle', { r: 8, cy: 34, class: 'now' });
  line.append(spot);
  const now = el('p', { class: 'ex-tone', role: 'status' });
  root.append(el('div', { class: 'ex-panels', 'data-n': 1 }, panel('Tones along the cochlea', el('div', { class: 'ex-sheet ex-tones' }, now, spiral, line))));

  // Twenty to twenty thousand hertz, evenly by octaves
  const low = Math.log2(20),
    high = Math.log2(20000);
  const slider = el('input', { type: 'range', min: 0, max: 1000, step: 1, 'aria-label': 'Tone' }),
    out = el('output');
  let sound = null;
  const button = el('button', { type: 'button', class: 'accent', onclick: () => (sound ? hush() : ring()) });
  const face = (on) => button.replaceChildren(icon(on ? 'pause' : 'play'), el('span', { text: on ? 'Stop the tone' : 'Play the tone' }));
  function ring() {
    const context = new AudioContext(),
      tone = context.createOscillator(),
      volume = context.createGain();
    tone.frequency.value = state.hz;
    volume.gain.setValueAtTime(0, context.currentTime);
    volume.gain.linearRampToValueAtTime(0.05, context.currentTime + 0.05);
    volume.gain.setValueAtTime(0.05, context.currentTime + 2.4);
    volume.gain.linearRampToValueAtTime(0, context.currentTime + 2.5);
    tone.connect(volume).connect(context.destination);
    tone.start();
    tone.stop(context.currentTime + 2.5);
    tone.onended = hush;
    sound = { context, tone };
    face(true);
  }
  function hush() {
    sound?.context.close();
    sound = null;
    face(false);
  }
  function mark() {
    const p = onSpiral(state.hz);
    dot.setAttribute('cx', p.x);
    dot.setAttribute('cy', p.y);
    spot.setAttribute('cx', X(fromBase(state.hz)));
    slider.value = Math.round((1000 * (Math.log2(state.hz) - low)) / (high - low));
    out.textContent = state.hz >= 1000 ? (state.hz / 1000).toFixed(1) + ' kHz' : state.hz + ' Hz';
    now.textContent = fromBase(state.hz).toFixed(1) + ' mm from the base';
    if (sound) sound.tone.frequency.value = state.hz;
  }
  function go(hz) {
    state.hz = Math.max(20, Math.min(20000, Math.round(hz)));
    mark();
    changed({ hz: state.hz });
  }
  slider.oninput = () => go(2 ** (low + ((high - low) * slider.value) / 1000));
  root.append(el('div', { class: 'tray' }, button, el('label', { class: 'ex-range ex-long' }, 'Tone', slider, out), el('span', { class: 'ex-hint', text: 'Start with a low volume' })));
  const table = el('table', { class: 'ex-table' }, el('tr', {}, ...['Tone', 'From the base'].map((t) => el('th', { text: t }))));
  for (const hz of octaves) table.append(el('tr', {}, el('td', {}, el('button', { type: 'button', class: 'link', text: short(hz), onclick: () => go(hz) })), el('td', { text: fromBase(hz).toFixed(1) + ' mm' })));
  facts.append(
    el('h2', { text: 'One octave after the other' }),
    table,
    el('p', { text: 'The formula by Greenwood fits measurements in human ears. Here it is set on the average length of the membrane, 34.6 mm. In your ear the places lie a little elsewhere.' }),
    cite(cochlea.source),
    el('p', { class: 'quiet', text: 'The spiral is a drawing with the average number of turns. It does not follow one ear.' }),
  );
  face(false);
  mark();
  signal.addEventListener('abort', hush, { once: true });
  return { set: (n) => n.hz && go(+n.hz), report: () => ({ hz: state.hz, mm: +fromBase(state.hz).toFixed(2), sounding: !!sound }) };
}
