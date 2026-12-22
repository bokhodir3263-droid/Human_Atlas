import { el } from './ui.js';
import { icon } from './icons.js';
import { frameTime, kindLabels, sampleValue, heldSample } from './motion-records.mjs';

export const metricText = (v, unit) =>
  Number(v).toLocaleString('en', {
    maximumFractionDigits: unit === 'score' ? 7 : unit === 'normalized' || unit === 'm' ? 3 : 2,
  }) +
  (unit === '°' ? '' : ' ') +
  unit;
export function signalList(m, metric, select, signal) {
  const dlg = el('dialog', { class: 'org-picker motion-picker', 'aria-label': 'Choose a signal' });
  const search = el('input', {
    type: 'search',
    'aria-label': 'Filter signals',
    placeholder: 'Search signals or source identifiers',
  });
  const close = el('button', { 'aria-label': 'Close', onclick: () => dlg.close() }, icon('close'));
  const group = el('select', { 'aria-label': 'Signal type' }, el('option', { value: '', text: 'All types' }));
  for (const k of new Set(m.traces.map((t) => t.kind)))
    group.append(el('option', { value: k, text: kindLabels[k] }));
  const top = el('div', { class: 'motion-filter' }, search, group);
  const list = el('div', { class: 'motion-results' });
  const count = el('small');
  function show() {
    const terms = search.value.toLowerCase().trim().split(/\s+/);
    const rows = m.traces.filter(
      (r) =>
        (!group.value || group.value === r.kind) &&
        terms.every((q) =>
          [r.title, r.kind, r.id, r.method, kindLabels[r.kind]].join(' ').toLowerCase().includes(q),
        ),
    );
    count.textContent = rows.length + ' of ' + m.traces.length + ' signals';
    list.replaceChildren();
    for (const r of rows)
      list.append(
        el(
          'button',
          {
            'aria-pressed': String(r.id === metric),
            onclick: () => {
              select(r.id);
              dlg.close();
            },
          },
          icon(
            { angle: 'axis', emg: 'motion', momentArm: 'ruler', length: 'ruler', force: 'inlet' }[r.kind] ||
              'chart',
          ),
          el('span', {}, el('strong', { text: r.title }), el('small', { text: r.method })),
          el('b', { text: r.unit }),
        ),
      );
    list.scrollTop = 0;
  }
  search.oninput = group.onchange = show;
  search.onkeydown = (e) => {
    if (e.key === 'Enter') list.firstElementChild?.click();
  };
  dlg.append(
    el('div', { class: 'org-study-title' }, el('h2', { text: 'Measurement signals' }), close),
    top,
    count,
    list,
  );
  document.body.append(dlg);
  signal.addEventListener('abort', () => dlg.remove(), { once: true });
  dlg.onclose = () => dlg.remove();
  show();
  dlg.showModal();
  search.focus();
}
export function motionChart({ m, frames, signal, select, seek, source }) {
  const elChart = el('div', { class: 'motion-chart' });
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  const cursor = el('div', { class: 'motion-cursor' });
  const chart = el('div', { class: 'motion-plot' }, canvas, cursor);
  const label = el('span'),
    readout = el('strong'),
    compareText = el('b');
  const heading = el(
    'button',
    {
      class: 'motion-signal',
      title: 'Choose another signal',
      'aria-label': 'Choose a signal',
      onclick: () => signalList(m, trace.id, select, signal),
    },
    icon('chart'),
    label,
    icon('chevron'),
  );
  const lo = el('span'),
    hi = el('span');
  const limits = el('div', { class: 'motion-chart-range' }, hi, lo);
  const details = el('small');
  const key = el('div', { class: 'motion-value' }, heading, readout, compareText);
  const otherButton = el(
    'button',
    {
      class: 'motion-pair',
      title: 'Compare sides',
      onclick: () => {
        showPair = !showPair;
        prepare(trace.id);
        update(index);
      },
    },
    icon('compare'),
    'Both sides',
  );
  const download = el(
    'button',
    { 'aria-label': 'Download signal CSV', title: 'Download signal CSV', onclick: save },
    icon('receipt'),
  );
  const summary = el('div', { class: 'motion-method' }, details, otherButton, download);
  const ruler = el('div', { class: 'motion-ruler' }, limits, chart);
  elChart.append(key, ruler, summary);
  let trace,
    index = 0,
    series = [],
    peer,
    showPair = true,
    min,
    max;
  const fmt = (v) =>
    trace?.kind === 'area'
      ? v.toLocaleString('en')
      : trace?.unit === 'score'
        ? v.toFixed(5)
        : Number(v.toPrecision(3)).toLocaleString('en', { maximumFractionDigits: 4 });
  const column = (t) =>
    Array.from({ length: m.frameCount }, (_, i) => sampleValue(m, frames, i, m.traces.indexOf(t)));
  function prepare(metric) {
    trace = m.traces.find((t) => t.id === metric) || m.traces[0];
    peer = null;
    if (trace.side) {
      const opposite = trace.side === 'l' ? 'r' : 'l';
      const id = trace.id.replace(new RegExp('_' + trace.side + '(?=_|$)', 'g'), '_' + opposite);
      peer = m.traces.find((t) => t.id === id && t.unit === trace.unit && t.side === opposite);
    }
    series = [column(trace)];
    if (peer && showPair) series.push(column(peer));
    const all = series.flat();
    min = Math.min(...all);
    max = Math.max(...all);
    if (!Number.isFinite(min) || !Number.isFinite(max)) throw Error('Missing signal values.');
    if (min === max) {
      min -= 1;
      max += 1;
    }
    lo.textContent = fmt(min);
    hi.textContent = fmt(max);
    label.textContent = trace.title;
    heading.disabled = m.traces.length === 1;
    details.textContent = trace.method;
    details.title = trace.method;
    otherButton.hidden = !peer;
    otherButton.setAttribute('aria-pressed', String(showPair));
    compareText.hidden = series.length !== 2;
    readout.dataset.side = trace.side || 'neutral';
    compareText.dataset.side = peer?.side || 'neutral';
    draw();
  }
  function draw() {
    if (!series.length || signal.aborted) return;
    const w = chart.clientWidth,
      h = chart.clientHeight;
    if (w < 1 || h < 2) return;
    const ctx = canvas.getContext('2d'),
      ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    ctx.scale(ratio, ratio);
    const y = (v) => 5 + ((h - 10) * (max - v)) / (max - min);
    const style = getComputedStyle(elChart);
    ctx.strokeStyle = style.getPropertyValue('--line');
    ctx.lineWidth = 1;
    for (const pos of [5, h - 5, ...(min < 0 && max > 0 ? [y(0)] : [])]) {
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(w, pos);
      ctx.stroke();
    }
    const step = w / (m.frameCount - 1);
    const x = (i) => (m.clock ? (w * m.clock[i]) / m.clock.at(-1) : step * i);
    if (m.flashes) {
      ctx.save();
      ctx.fillStyle = style.getPropertyValue('--accent');
      ctx.globalAlpha = 0.13;
      for (const f of m.flashes) ctx.fillRect(x(f.first), 0, x(f.last + 1) - x(f.first), h);
      ctx.restore();
    }
    for (let j = series.length - 1; j >= 0; j--) {
      const values = series[j];
      ctx.strokeStyle = getComputedStyle(j ? compareText : readout).color;
      ctx.lineWidth = j ? 1.7 : 2.3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash(j ? [4, 4] : []);
      ctx.beginPath();
      for (let i = 0; i < values.length; i++) {
        if (trace.kind === 'stimulus' && i) ctx.lineTo(x(i), y(values[i - 1]));
        ctx.lineTo(x(i), y(values[i]));
      }
      ctx.stroke();
      if (m.frameCount < 30) {
        ctx.fillStyle = ctx.strokeStyle;
        for (let i = 0; i < values.length; i++) {
          ctx.beginPath();
          ctx.arc(i * step, y(values[i]), 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  function update(i) {
    index = i;
    cursor.style.left = 100 * (m.clock ? m.clock[i] / m.clock.at(-1) : i / (m.frameCount - 1)) + '%';
    cursor.style.setProperty(
      '--point',
      5 + ((chart.clientHeight - 10) * (max - series[0][i])) / (max - min) + 'px',
    );
    readout.textContent = metricText(series[0][i], trace.unit);
    if (series.length === 2)
      compareText.textContent = (peer.side === 'r' ? 'R ' : 'L ') + metricText(series[1][i], trace.unit);
  }
  function scrub(e) {
    const r = canvas.getBoundingClientRect();
    const t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    if (!m.clock) return seek(Math.round(t * (m.frameCount - 1)));
    const at = t * m.clock.at(-1),
      i = heldSample(m.clock, at);
    seek(i + 1 < m.frameCount && m.clock[i + 1] - at < at - m.clock[i] ? i + 1 : i);
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    scrub(e);
  };
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) scrub(e);
  };
  function save() {
    const quote = (s) => '"' + String(s).replaceAll('"', '""') + '"';
    const ids = series.length === 2 ? [trace, peer] : [trace];
    const rows = [
      ['index', 'time_s', ...ids.map((t) => t.id + ' (' + t.unit + ')'), 'source', 'license', 'method']
        .map(quote)
        .join(','),
    ];
    for (let i = 0; i < m.frameCount; i++)
      rows.push(
        [
          i,
          frameTime(m, i).toFixed(7),
          ...series.map((a) => a[i]),
          quote(source.url),
          quote(source.license),
          quote(trace.method),
        ].join(','),
      );
    const href = URL.createObjectURL(
      new Blob([rows.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }),
    );
    el('a', { href, download: 'atlas-' + m.id + '-' + trace.id + '.csv' }).click();
    setTimeout(() => URL.revokeObjectURL(href), 2000);
  }
  const resize = new ResizeObserver(() => {
    if (series.length) {
      draw();
      update(index);
    }
  });
  resize.observe(chart);
  signal.addEventListener('abort', () => resize.disconnect(), { once: true });
  return {
    element: elChart,
    prepare,
    update,
    get trace() {
      return trace;
    },
    report() {
      return {
        metric: trace.id,
        signalTitle: trace.title,
        unit: trace.unit,
        value: series[0][index],
        method: trace.method,
        ...(series[1] ? { comparison: { metric: peer.id, value: series[1][index] } } : {}),
      };
    },
  };
}
