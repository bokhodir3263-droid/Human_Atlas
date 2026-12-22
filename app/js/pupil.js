// This disk encodes area. It never shows a portrait or emits the study's light stimulus.
import { el } from './ui.js';
import { icon } from './icons.js';
export async function create({ m, stage, seek, signal }) {
  const area = m.traces.find((t) => t.id === 'area');
  const flash = m.traces.find((t) => t.id === 'flash');
  const a = area.values;
  const ring = el('div', { class: 'pupil-ring' });
  const disc = el('div', { class: 'pupil-area' });
  const dial = el('div', { class: 'pupil-dial', role: 'img' }, disc, ring);
  const value = el('b'),
    delta = el('span'),
    time = el('span');
  const label = el('strong', { text: 'Pupil area' });
  const caption = el('div', { class: 'pupil-label' }, value, el('span', { text: 'px²' }));
  const key = el('div', { class: 'pupil-reference' }, el('i'), 'Area at labeled onset');
  const graphic = el('div', { class: 'pupil-shape' }, dial, caption, key);
  const pane = el('div', { class: 'pupil-readout' });
  const flag = el('div', { class: 'pupil-label-state' });
  const chart = el('canvas', {
    role: 'img',
    'aria-label': 'Pupil mask area around each recorded stimulus onset',
  });
  const chartTitle = el('span', { text: 'Area over time · px²' });
  const chartLegend = el(
    'div',
    { class: 'pupil-axis' },
    el('span', { text: '−0.5 s' }),
    el('span', { text: 'Time from onset' }),
    el('span', { text: '+4 s' }),
  );
  pane.append(
    label,
    flag,
    el('div', { class: 'pupil-difference' }, delta, time),
    chartTitle,
    chart,
    chartLegend,
  );
  const field = el('div', { class: 'pupil-field' }, graphic, pane);
  const note = el('span', { class: 'motion-frame-note', text: 'Area diagram · no light stimulus' });
  stage.append(field, note);
  const panel = el('div', { class: 'pupil-panel' });
  const trials = el('div', { class: 'pupil-jumps' });
  const trialButtons = m.flashes.map((f) => {
    const b = el('button', {
      'aria-label': 'Go to labeled onset ' + f.number,
      title: f.start.toFixed(3) + ' s',
      text: f.number,
      onclick: () => seek(f.first),
    });
    trials.append(b);
    return b;
  });
  panel.append(
    el('h3', {}, icon('time'), 'Light presentations'),
    trials,
    el('p', { text: 'Choose a number to jump to its first marked sample. Time is relative to that mark.' }),
    el('p', {
      text: 'The disk area follows the camera mask in pixels. No calibrated diameter is available.',
    }),
    el('a', { href: '#/organ/eye?rays=1' }, icon('eye'), 'Separate eye optics model', icon('arrow')),
  );
  const segments = m.flashes.map((f) =>
    m.clock.map((t, i) => [t - f.start, a[i]]).filter(([t]) => t >= -0.5 && t <= 4),
  );
  let current = null,
    previousTrial = -1,
    previousOverlay;
  const radiusScale = (v) => Math.sqrt(v / area.max);
  function plot() {
    if (!current || signal.aborted) return;
    const w = chart.clientWidth,
      h = chart.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(2, devicePixelRatio || 1);
    chart.width = w * ratio;
    chart.height = h * ratio;
    const ctx = chart.getContext('2d');
    ctx.scale(ratio, ratio);
    const x = (t) => ((t + 0.5) * (w - 10)) / 4.5 + 5,
      y = (v) => 5 + ((area.max - v) * (h - 10)) / (area.max - area.min);
    const { trial, overlay } = current;
    const entry = m.flashes[trial];
    ctx.fillStyle = '#98b9ff1a';
    ctx.fillRect(x(0), 0, x(entry.end - entry.start) - x(0), h);
    ctx.strokeStyle = '#92aac577';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x(0), 0);
    ctx.lineTo(x(0), h);
    ctx.stroke();
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(0, y(a[entry.first]));
    ctx.lineTo(w, y(a[entry.first]));
    ctx.stroke();
    ctx.setLineDash([]);
    const line = (points, active) => {
      ctx.strokeStyle = active ? '#74dfd0' : '#b1cdee49';
      ctx.lineWidth = active ? 2.4 : 1.15;
      ctx.beginPath();
      for (const [t, v] of points) ctx.lineTo(x(t), y(v));
      ctx.stroke();
    };
    if (overlay)
      segments.forEach((s, k) => {
        if (k !== trial) line(s, false);
      });
    line(segments[trial], true);
  }
  const cursor = el('span', { class: 'pupil-cursor' });
  const graph = el('div', { class: 'pupil-graph' });
  chart.replaceWith(graph);
  graph.append(chart, cursor);
  const resize = new ResizeObserver(plot);
  resize.observe(chart);
  signal.addEventListener('abort', () => resize.disconnect(), { once: true });
  function update(i, layers) {
    const t = m.clock[i];
    const next = m.flashes.findIndex((f) => f.start > t + 0.5);
    const trial = next === -1 ? m.flashes.length - 1 : Math.max(0, next - 1);
    const entry = m.flashes[trial];
    const dt = t - entry.start;
    const change = a[i] - a[entry.first];
    const overlay = layers.has('trials');
    current = { trial, overlay, index: i };
    if (previousTrial !== trial || previousOverlay !== overlay) {
      previousTrial = trial;
      previousOverlay = overlay;
      trialButtons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === trial)));
      label.textContent = 'Presentation ' + entry.number + ' of ' + m.flashes.length;
      chartTitle.textContent = overlay ? 'All trials · area (px²)' : 'Selected trial · area (px²)';
      plot();
    }
    cursor.hidden = dt < -0.5 || dt > 4;
    cursor.style.left = 'calc(5px + (100% - 10px) * ' + (dt + 0.5) / 4.5 + ')';
    disc.style.transform = 'scale(' + radiusScale(a[i]) + ')';
    ring.style.width = radiusScale(a[entry.first]) * 100 + '%';
    ring.hidden = key.hidden = !layers.has('onset');
    value.textContent = a[i].toLocaleString('en');
    dial.setAttribute('aria-label', 'Schematic area of ' + a[i] + ' detector pixels');
    flag.textContent = flash.values[i]
      ? 'Within labeled interval'
      : dt < 0
        ? 'Before labeled onset'
        : 'After labeled interval';
    delta.textContent = (change > 0 ? '+' : '') + change + ' px²';
    time.textContent = (dt >= 0 ? '+' : '') + dt.toFixed(3) + ' s from onset';
  }
  return {
    frames: null,
    panel,
    update,
    keys: {
      onset: ['focus', 'Onset reference', 'Outline the area at the first labeled sample'],
      trials: ['chart', 'Compare all ten trials', 'Align by the recorded onset labels'],
    },
    limits: [m.method, m.timing, ...m.limits, m.consent],
    note: 'Pupil mask area · one run · no physical scale',
    report: () => {
      const { trial, index } = current,
        f = m.flashes[trial];
      return {
        signalReady: disc.isConnected && a[index] > 0,
        schematic: true,
        pupilAreaPx2: a[index],
        labeledStimulus: !!flash.values[index],
        presentation: f.number,
        onsetFrame: f.first,
        relativeSeconds: m.clock[index] - f.start,
        changePx2: a[index] - a[f.first],
      };
    },
  };
}
