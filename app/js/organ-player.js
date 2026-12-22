import { el } from './ui.js';
import { glyph, icon } from './icons.js';
import { choice } from './field.js';

export function player({ item, native, initial, scene, signal, parent, params, render, sync, status }) {
  const { model, frames } = item;
  const count = frames.length,
    last = count - 1,
    eye = model === 'eye',
    heart = model === 'beat';
  const cine = model === 'cine-heart',
    chest = model === 'ct-breath';
  const name = cine ? 'atrial MRI' : chest ? 'chest CT' : eye ? 'focus' : heart ? 'beat' : 'breathing';
  const title = eye ? 'Focus setting' : heart || cine ? 'Cardiac phase' : 'Respiratory state';
  let index = initial,
    playing = false,
    timer = 0,
    direction = 1,
    preload,
    request = 0;
  const value = (f) =>
    eye ? f.accommodationD : heart ? (f.parts[0].voxels * f.voxelMm3) / 1000 : f.volumeMl;
  const values = frames.map(value);
  const min = Math.min(...values),
    max = Math.max(...values);
  const plot = el('div', {
    class: 'org-trace',
    title: cine
      ? 'Left atrial cavity label volume'
      : chest
        ? 'Combined lung contour volume'
        : eye
          ? 'Accommodation demand in diopters'
          : heart
            ? 'Left ventricle label volume'
            : 'Total volume enclosed by the lung meshes',
  });
  const xy = values.map((v, i) => [2 + (96 * i) / last, 28 - (24 * (v - min)) / (max - min || 1)]);
  plot.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 100 32" fill="none"><path stroke="currentColor" stroke-width="1.5" d="M' +
    xy.join(' L') +
    '"/>' +
    xy.map(([x, y]) => '<circle fill="currentColor" cx="' + x + '" cy="' + y + '" r="1.6"/>').join('') +
    '<circle fill="currentColor" r="3.7" stroke="var(--panel)" stroke-width="1.3"/></svg>';
  const marker = plot.querySelector('circle:last-child');
  const label = el('output'),
    metric = el('span'),
    readout = el('div', { class: 'org-readout' }, label, metric);
  const slider = el('input', {
    type: 'range',
    min: 0,
    max: last,
    value: index,
    'aria-label': title,
    oninput: (e) => go(+e.target.value),
  });
  const play = el('button', { class: 'org-play', onclick: () => (playing ? pause() : start()) });
  const next = el('button', {
    title: 'Next sample',
    'aria-label': 'Next sample',
    html: glyph('step'),
    onclick: () => go((index + 1) % count),
  });
  const speed = choice(
    'Playback speed',
    [
      ['0.5', '0.5×'],
      ['1', '1×'],
      ['2', '2×'],
    ],
    ['0.5', '1', '2'].includes(params.get('speed')) ? params.get('speed') : '1',
    () => {
      if (playing) schedule();
      sync();
    },
  );
  const grid = el(
    'button',
    {
      title: native ? 'Playback grid' : 'Full grid',
      class: 'org-grid',
      onclick: () => switchGrid(!native, index),
    },
    icon('grid'),
    native ? 'Playback grid' : 'Full grid',
  );
  const bar = el(
    'div',
    { class: 'org-phase', role: 'group', 'aria-label': title },
    native ? null : play,
    native ? null : next,
    plot,
    native
      ? choice(
          'CT phase',
          frames.map((f, i) => [String(i), f.phase + '% R–R']),
          String(index),
          (v) => switchGrid(true, +v),
        )
      : slider,
    readout,
    native ? null : speed,
    heart ? grid : null,
  );
  parent.append(bar);
  function switchGrid(full, i) {
    const q = new URLSearchParams(location.hash.split('?')[1]);
    q.delete('play');
    if (full) q.set('native', '1');
    else q.delete('native');
    q.set('phase', frames[i].phase);
    location.hash = item.route + '?' + q;
  }
  function labelButton(busy = false) {
    const text = busy ? 'Loading…' : playing ? 'Pause' : 'Play ' + name;
    play.setAttribute('aria-label', text);
    play.title = text;
    play.replaceChildren(icon(playing ? 'pause' : 'play'), el('span', { text }));
  }
  function show() {
    const f = frames[index];
    slider.value = index;
    const [x, y] = xy[index];
    marker.setAttribute('cx', x);
    marker.setAttribute('cy', y);
    label.textContent =
      cine || chest
        ? f.caption
        : eye
          ? f.accommodationD.toFixed(2) +
            ' D · ' +
            (f.targetMm ? Math.round(f.targetMm / 10) + ' cm' : 'Infinity')
          : heart
            ? f.phase + '% R–R'
            : f.caption + ' · ' + (f.timeMs / 1000).toFixed(2) + ' s';
    metric.textContent =
      cine || chest
        ? (cine ? 'Atrial cavity' : 'Lung contours') +
          ' · ' +
          f.volumeMl.toLocaleString('en', { maximumFractionDigits: 1 }) +
          ' mL'
        : eye
          ? 'Lens ' + f.lensThicknessMm.toFixed(2) + ' mm · Pupil ' + f.pupilDiameterMm.toFixed(2) + ' mm'
          : heart
            ? 'LV label · ' + values[index].toFixed(1) + ' mL'
            : 'Both lung meshes · ' + values[index].toLocaleString('en') + ' mL';
    slider.setAttribute('aria-valuetext', label.textContent);
    slider.style.setProperty('--progress', (100 * index) / last + '%');
  }
  const jobs = new Map();
  function fetchFrame(i) {
    if (!jobs.has(i))
      jobs.set(
        i,
        scene.load(i).catch((e) => {
          jobs.delete(i);
          throw e;
        }),
      );
    return jobs.get(i);
  }
  async function prepare(single) {
    if (single === undefined)
      preload ??= (async () => {
        for (let i = 0; i < count; i += 2) {
          signal.throwIfAborted();
          await Promise.all([fetchFrame(i), ...(i + 1 < count ? [fetchFrame(i + 1)] : [])]);
        }
      })();
    try {
      await (single === undefined ? preload : fetchFrame(single));
      return !signal.aborted;
    } catch (e) {
      if (signal.aborted) return false;
      preload = null;
      status.textContent = 'Could not load this sequence. Try again.';
      status.hidden = false;
      console.error(e);
      return false;
    }
  }
  function pause() {
    request++;
    clearInterval(timer);
    playing = false;
    labelButton();
    sync();
  }
  function move(i) {
    index = i;
    render(index);
    show();
    if (!playing) sync();
  }
  async function go(i) {
    pause();
    const seq = request;
    if ((await prepare(i)) && seq === request) {
      status.hidden = true;
      move(i);
    }
  }
  function schedule() {
    clearInterval(timer);
    timer = setInterval(
      () => {
        if (document.hidden || signal.aborted) return;
        if (eye) {
          if (index === 0) direction = 1;
          if (index === last) direction = -1;
        }
        move((index + direction + count) % count);
      },
      (item.frameMs || (heart ? 160 : 130)) / Number(speed.value),
    );
  }
  async function start() {
    if (native) throw Error('Choose the playback grid to play the sequence.');
    const seq = ++request;
    play.disabled = true;
    labelButton(true);
    const ok = await prepare();
    play.disabled = false;
    if (!ok || seq !== request) {
      labelButton();
      return;
    }
    status.hidden = true;
    playing = true;
    labelButton();
    sync();
    schedule();
  }
  async function control(action) {
    if (native) throw Error('Playback controls require the playback grid.');
    if (action === 'play') await start();
    else if (action === 'pause') pause();
    else await go((index + 1) % count);
  }
  function report() {
    const f = frames[index];
    return {
      phase: f.phase,
      playing,
      speed: Number(speed.value),
      sample: index,
      ...(cine || chest
        ? {
            phasePercent: f.percent,
            caption: f.caption,
            ...(cine ? { atrialCavityMl: f.volumeMl } : { lungContoursMl: f.volumeMl }),
          }
        : eye
          ? {
              accommodationD: f.accommodationD,
              pupilDiameterMm: f.pupilDiameterMm,
              lensThicknessMm: f.lensThicknessMm,
            }
          : heart
            ? { leftVentricleLabelMl: +values[index].toFixed(2) }
            : { meshVolumeMl: f.volumeMl, state: f.state, timeMs: f.timeMs, caption: f.caption }),
    };
  }
  function write(q) {
    if (index) q.set('phase', frames[index].phase);
    if (playing) q.set('play', '1');
    if (speed.value !== '1') q.set('speed', speed.value);
  }
  labelButton();
  show();
  signal.addEventListener(
    'abort',
    () => {
      request++;
      clearInterval(timer);
    },
    { once: true },
  );
  return { start, control, write, report };
}
