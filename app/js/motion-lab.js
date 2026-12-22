// A single study transport for discrete observations, model output and video.
import { el } from './ui.js';
import { icon } from './icons.js';
import { organCatalog } from './organ-index.mjs';
import { studyButton } from './organ-studies.js';
import { motionChart } from './motion-chart.js';
import {
  motionRecords,
  motionCatalog,
  motionDataset,
  validLayerSet,
  frameTime,
  sampleMs,
  heldSample,
} from './motion-records.mjs';
import { choice } from './field.js';
const row = (cls, ...children) => el('div', { class: 'motion-' + cls }, ...children);
const button = (title, key, onclick, text = '') =>
  el('button', { 'aria-label': title, title, onclick }, icon(key), text ? el('span', { text }) : null);
const limited = (x, last) => Math.max(0, Math.min(last, Math.round(x)));
const sourcesURL = new URL('../../research/sources.json', import.meta.url);
const rates = ['0.1', '0.25', '0.5', '1', '2'];
const presets = [
  'knee_angle_r',
  'ground_force_r_vy',
  'knee_angle_r_moment',
  'soleus',
  'soleus_r_length',
  'soleus_r__ankle_angle_r_arm',
  'com_y',
  'joint_ankle_r_y',
  'fit_R.Knee',
];
// Never put the decision to display surgery in a share link, history or preferences.
// The local button and the paired viewer both wait for an explicit action.
function footageNotice(page, id, signal, m, source) {
  const airway = id === 'airway';
  const noticeAction = airway ? 'Show bronchoscopy' : 'Show surgical footage';
  const heading = el('h1', { text: motionRecords[id].title });
  const section = el('section', { class: 'motion-lab motion-notice', 'data-study': id });
  const reveal = button(noticeAction, 'circle-play', () => enter().catch(failed), noticeAction);
  const failure = el('p', { role: 'status' });
  const alternative = el(
    'a',
    { href: airway ? '#/organ/ct-breath?sections=1' : '#/organ/cine-heart?sections=1' },
    icon('radiology'),
    airway ? 'Open chest CT' : 'Open cardiac MRI',
  );
  const citation = el(
    'a',
    { href: source.url, target: '_blank', rel: 'noopener' },
    icon('info'),
    motionRecords[id].credit,
  );
  section.append(
    row(
      'notice-body',
      icon(airway ? 'lung' : 'heartOrgan'),
      el('strong', { text: airway ? 'Clinical case  /  20 seconds' : 'Surgical recording  /  4.4 seconds' }),
      heading,
      el('p', { text: m.disclosure }),
      el('p', { text: m.method }),
      row('notice-actions', reveal, alternative),
      failure,
      citation,
      studyButton(signal, true),
    ),
  );
  page.replaceChildren(section);
  let pending;
  function failed(e) {
    if (signal.aborted) return;
    pending = null;
    page.replaceChildren(section);
    reveal.disabled = false;
    failure.textContent = e.message;
  }
  function enter() {
    if (!pending) {
      reveal.disabled = true;
      failure.textContent = 'Loading recording…';
      pending = motionLab(page, id, signal, true);
    }
    return pending;
  }
  return async (command) => {
    signal.throwIfAborted();
    if (command?.action === 'show-footage') {
      try {
        return await (
          await enter()
        )();
      } catch (e) {
        failed(e);
        throw e;
      }
    }
    if (pending) return (await pending)(command);
    if (command?.action) throw Error('Recording is hidden. Explicitly choose ' + noticeAction + ' first.');
    return {
      id: 'organ:' + id,
      study: true,
      parts: 0,
      contentNotice: true,
      disclosure: m.disclosure,
      playing: false,
      route: location.hash,
    };
  };
}
export async function motionLab(page, id, signal, consent = false) {
  const spec = motionRecords[id],
    params = new URLSearchParams(location.hash.split('?')[1]);
  const [catalog, sources, mod] = await Promise.all([
    organCatalog(motionCatalog(id)),
    fetch(sourcesURL, { signal }).then((r) => r.json()),
    spec.diagram
      ? import('./pupil.js')
      : spec.recorded
        ? import('./shoulder.js')
      : spec.biomechanics
        ? import('./gait.js')
        : spec.video
          ? import('./voice.js')
          : import('./flow.js'),
  ]);
  signal.throwIfAborted();
  const m = motionDataset(id, catalog),
    source = sources.sources.find((s) => s.id === spec.source);
  if (spec.disclosure && !consent) return footageNotice(page, id, signal, m, source);
  const last = m.frameCount - 1;
  let index = limited(params.has('frame') ? Number(params.get('frame')) || 0 : spec.start, last);
  let layers = new Set(
    params.has('layers') ? params.get('layers').split(',').filter(Boolean) : spec.defaults,
  );
  if (!validLayerSet(id, [...layers])) layers = new Set(spec.defaults);
  let rate = rates.includes(params.get('rate')) ? +params.get('rate') : spec.rate;
  let raf = 0,
    playing = false,
    ready = false,
    anchorFrame,
    anchorTime,
    loop = params.get('repeat') !== '0',
    focused = params.has('focus');
  const stage = row('stage');
  const stateLabel = el('span', { role: 'status', text: 'Loading data…' });
  const title = el('h1', { text: spec.title });
  const back = el(
    'a',
    { href: '#/organ/regional/all', title: 'Return to whole body', 'aria-label': 'Return to whole body' },
    icon('torso'),
    el('span', { text: 'Whole body' }),
  );
  const status = row('intro', title, stateLabel);
  const copy = button('Copy study link', 'link', async () => {
    sync();
    try {
      await navigator.clipboard.writeText(location.href);
      copy.replaceChildren(icon('selected'));
      setTimeout(() => copy.replaceChildren(icon('link')), 1600);
    } catch {
      copy.title = 'Copy this view from the address bar';
    }
  });
  const layout = el('section', { class: 'motion-lab', 'data-study': id });
  const focus = button('Focus view', 'expand', () => {
    focused = !focused;
    arrange();
    sync();
  });
  const options = button('Study settings', 'controls', () => {
    layout.classList.toggle('options');
    arrange();
  });
  const tabs = el('nav', { class: 'motion-tabs', 'aria-label': 'Related recordings' });
  for (const [key, item] of Object.entries(motionRecords)) {
    if (!!item.diagram !== !!spec.diagram || !!item.recorded !== !!spec.recorded) continue;
    if (!!item.biomechanics !== !!spec.biomechanics || !!item.video !== !!spec.video) continue;
    tabs.append(
      el(
        'a',
        { href: '#/organ/' + key, title: item.title, 'aria-current': id === key ? 'page' : null },
        icon(item.icon),
        item.short,
      ),
    );
  }
  if (spec.diagram)
    tabs.append(
      el(
        'a',
        { href: '#/organ/eye?rays=1', title: 'Separate schematic eye model' },
        icon('eye'),
        'Eye optics',
      ),
    );
  // A lone recording has nothing to switch to. "All studies" sits in the page bar.
  tabs.hidden = tabs.childElementCount < 2;
  const head = row('head', back, status, tabs, copy, focus, options);
  const plot = row('plot-shell'),
    player = row('transport');
  const side = el('aside', { class: 'motion-side', 'aria-label': 'Study controls' });
  const scrim = el('button', {
    class: 'motion-shade',
    'aria-label': 'Close study settings',
    onclick: () => {
      layout.classList.remove('options');
      arrange();
    },
  });
  const cite = el('a', { href: source.url, target: '_blank', rel: 'noopener' }, icon('info'), spec.credit);
  const info = button('Study methods and limitations', 'inspect', showInfo, 'Methods');
  const foot = row('footer', cite, info);
  const main = row('main', stage, plot, player);
  const layoutStatus = el('output', { class: 'motion-message', hidden: true });
  layout.append(head, main, foot, scrim, side, layoutStatus);
  layout.inert = true;
  page.replaceChildren(layout);
  let messageTimer;
  function message(text) {
    layoutStatus.hidden = false;
    layoutStatus.textContent = text;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => {
      layoutStatus.hidden = true;
    }, 3200);
  }
  function arrange() {
    layout.classList.toggle('focused', focused);
    focus.setAttribute('aria-pressed', String(focused));
    focus.replaceChildren(icon(focused ? 'shrink' : 'expand'));
    options.setAttribute('aria-expanded', String(layout.classList.contains('options')));
  }
  const context = {
    m,
    source,
    spec,
    params,
    stage,
    signal,
    select,
    changed: sync,
    seek,
    videoSample: (i) => {
      if (playing && i !== index) move(i, true);
    },
    videoEnd: () => {
      if (loop && playing) {
        move(0);
        engine.play(rate);
      } else pause();
    },
    message,
  };
  const engine = await mod.create(context);
  signal.throwIfAborted();
  const view = engine.view;
  const graph = motionChart({ m, signal, frames: engine.frames, source, select, seek });
  const keyboard = el('small', {
    text: spec.diagram
      ? 'Detector area · variable sample spacing'
      : view
        ? 'Drag to orbit · Scroll to zoom'
        : 'Camera film · replayed at ' + m.fps + ' frames/s',
  });
  const toolbar = row('camera');
  if (view) {
    for (const [action, name, key] of [
      ...engine.toolbar,
      ['turn', 'Rotate 30°', 'cube'],
      ['zoom-in', 'Zoom in', 'plus'],
      ['zoom-out', 'Zoom out', 'minus'],
      ['fit', 'Reset camera', 'fit'],
    ]) {
      toolbar.append(button(name, key, () => view.camera(action)));
    }
    stage.append(toolbar);
  }
  stage.append(row('stage-caption', keyboard));
  if (spec.disclosure)
    stage.append(
      el('a', { class: 'motion-hide-film', href: '#/organ/' + id }, icon('hidden'), 'Hide footage'),
    );
  const note = el('p', { class: 'motion-note', text: engine.note });
  const credits = row('source-line', note);
  const close = button('Dismiss controls', 'close', () => {
    layout.classList.remove('options');
    arrange();
  });
  const heading = (name, k) => el('h2', {}, icon(k), name);
  side.append(row('side-head', heading('View layers', 'layers'), close));
  const toggles = new Map();
  for (const [k, [symbol, name, help]] of Object.entries(engine.keys)) {
    const b = el(
      'button',
      {
        class: 'motion-toggle',
        title: help,
        'aria-label': name,
        onclick: () => {
          const next = new Set(layers);
          if (next.has(k)) next.delete(k);
          else next.add(k);
          if (!validLayerSet(id, [...next])) return message('Keep a visible data layer.');
          layers = next;
          changes();
        },
      },
      icon(symbol),
      el('span', {}, el('strong', { text: name }), el('small', { text: help })),
      el('i'),
    );
    toggles.set(k, b);
    side.append(b);
  }
  if (engine.panel) side.append(engine.panel);
  const quick = new Map();
  if (m.traces.length > 1) {
    const list = row('quick');
    for (const key of spec.biomechanics ? presets : m.traces.map((t) => t.id)) {
      const trace = m.traces.find((t) => t.id === key);
      if (!trace) continue;
      const b = button(
        trace.title,
        'chart',
        () => select(key),
        trace.title.replace(/^Right /, '').replace(/^./, (c) => c.toUpperCase()),
      );
      quick.set(key, b);
      list.append(b);
    }
    const picker = button(
      'Browse all signals',
      'filter',
      () => graph.element.querySelector('.motion-signal').click(),
      m.traces.length + ' signals',
    );
    side.append(row('side-head', heading('Signals', 'motion'), m.traces.length > 5 ? picker : null), list);
  }
  side.append(credits);
  plot.append(graph.element);
  const play = button('Play', 'play', toggle);
  play.classList.add('motion-play');
  const prev = button('Previous sample', 'previous', () => seek((index + last) % (last + 1)));
  const next = button('Next sample', 'step', () => seek((index + 1) % (last + 1)));
  const slider = el('input', {
    type: 'range',
    min: 0,
    max: last,
    step: 1,
    'aria-label': 'Study frame',
    oninput: (e) => seek(+e.target.value),
  });
  const timing = el('strong'),
    counter = el('small');
  const repeat = button('Repeat recording', 'loop', () => {
    loop = !loop;
    updateButtons();
    sync();
  });
  const speeds = choice(
    'Study speed',
    rates.map((r) => [r, r + '×']),
    String(rate),
    (v) => {
      rate = +v;
      setAnchor();
      engine.setRate?.(rate);
      sync();
    },
  );
  player.append(prev, play, next, row('time', timing, counter), slider, repeat, speeds);
  const textFor = (i) =>
    m.captureFps
      ? '≈ ' + (frameTime(m, i) * 1000).toFixed(2) + ' ms'
      : (m.nominalTiming ? '≈ ' : '') + frameTime(m, i).toFixed(3) + ' s';
  function select(metric) {
    if (!ready) return;
    if (!m.traces.some((t) => t.id === metric)) return;
    graph.prepare(metric);
    if (graph.trace.muscle) layers.add('muscles');
    if (graph.trace.site) layers.add('trail');
    if (m.recorded && metric === 'gap') layers.add('distance');
    changes();
  }
  function changes() {
    for (const [k, b] of toggles) b.setAttribute('aria-pressed', String(layers.has(k)));
    for (const [k, b] of quick) b.setAttribute('aria-pressed', String(k === graph.trace.id));
    move(index);
    sync();
  }
  function move(i, fromVideo = false) {
    index = i;
    if (!fromVideo) engine.update(i, layers, graph.trace);
    graph.update(i);
    slider.value = i;
    slider.style.setProperty('--value', (100 * i) / last + '%');
    timing.textContent = textFor(i);
    counter.textContent = i + 1 + ' / ' + m.frameCount;
    slider.setAttribute('aria-valuetext', counter.textContent + ' · ' + timing.textContent);
  }
  function updateButtons() {
    const name = playing ? 'Pause' : 'Play';
    play.title = name;
    play.setAttribute('aria-label', name);
    play.replaceChildren(icon(playing ? 'pause' : 'play'));
    repeat.setAttribute('aria-pressed', String(loop));
  }
  function sync() {
    if (!ready || signal.aborted) return;
    const q = new URLSearchParams({
      frame: index,
      metric: graph.trace.id,
      layers: [...layers].join(','),
      rate,
    });
    if (playing) q.set('play', '1');
    if (!loop) q.set('repeat', '0');
    if (focused) q.set('focus', '1');
    if (view) for (const [key, value] of Object.entries(view.pose())) q.set(key, value);
    engine.write?.(q);
    const url = '#/organ/' + id + '?' + q;
    if (location.hash !== url) history.replaceState(null, '', url);
  }
  function pause() {
    playing = false;
    cancelAnimationFrame(raf);
    engine.pause?.();
    updateButtons();
    sync();
  }
  function seek(i) {
    if (playing) pause();
    move(limited(i, last));
    sync();
  }
  function setAnchor() {
    anchorFrame = index;
    anchorTime = performance.now();
  }
  function tick(t) {
    if (!playing || signal.aborted) return;
    if (document.hidden) {
      setAnchor();
    } else {
      const elapsed = Math.max(0, (t - anchorTime) * rate);
      let nextFrame;
      if (m.clock) {
        // Replays dwell on the final sample for one nominal interval.
        const length = m.clock[last] + sampleMs(m) / 1000;
        const at = m.clock[anchorFrame] + elapsed / 1000;
        nextFrame = !loop && at >= length ? last + 1 : heldSample(m.clock, at % length);
      } else nextFrame = anchorFrame + Math.floor(elapsed / sampleMs(m));
      if (!loop && nextFrame > last) {
        move(last);
        pause();
        return;
      }
      const i = nextFrame % (last + 1);
      if (index !== i) move(i);
    }
    raf = requestAnimationFrame(tick);
  }
  async function start() {
    if (playing) return;
    if (!loop && index === last) move(0);
    playing = true;
    setAnchor();
    updateButtons();
    sync();
    if (engine.play) {
      try {
        await engine.play(rate);
      } catch (e) {
        if (!signal.aborted && playing) {
          pause();
          message('Select Play to start the local recording.');
        }
      }
    } else raf = requestAnimationFrame(tick);
  }
  function toggle() {
    return playing ? pause() : start();
  }
  function showInfo() {
    const box = el('dialog', {
      class: 'org-picker motion-info',
      'aria-label': 'Study methods and limitations',
    });
    const dismiss = button('Close', 'close', () => box.close());
    box.append(
      row('side-head', el('h2', { text: spec.title }), dismiss),
      ...engine.limits.filter(Boolean).map((text) => el('p', { text })),
      el('a', {
        href: source.url,
        rel: 'noopener',
        target: '_blank',
        text: source.name + ' · ' + source.license,
      }),
    );
    document.body.append(box);
    box.onclose = () => box.remove();
    signal.addEventListener('abort', () => box.remove(), { once: true });
    box.showModal();
  }
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && layout.classList.contains('options')) {
        layout.classList.remove('options');
        arrange();
        return;
      }
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.target.closest('input,button,select,a,textarea,dialog,[contenteditable]') ||
        document.querySelector('dialog[open]')
      )
        return;
      if (e.key === ' ') toggle();
      else if (e.key === 'ArrowRight') seek((index + 1) % (last + 1));
      else if (e.key === 'ArrowLeft') seek((index + last) % (last + 1));
      else return;
      e.preventDefault();
    },
    { signal },
  );
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden && playing) pause();
    },
    { signal },
  );
  signal.addEventListener(
    'abort',
    () => {
      playing = false;
      cancelAnimationFrame(raf);
      clearTimeout(messageTimer);
    },
    { once: true },
  );
  stateLabel.textContent = spec.subtitle;
  graph.prepare(params.get('metric') || spec.metric);
  if (graph.trace.site && !params.has('layers')) layers.add('trail');
  arrange();
  updateButtons();
  ready = true;
  changes();
  layout.inert = false;
  layout.dataset.ready = 'true';
  if (params.get('play') === '1') await start();
  return async (command) => {
    signal.throwIfAborted();
    const action = command?.action;
    if (action === 'play') await start();
    else if (action === 'pause') pause();
    else if (action === 'step') seek((index + 1) % (last + 1));
    else if (action === 'reset') {
      pause();
      layers = new Set(spec.defaults);
      graph.prepare(spec.metric);
      index = spec.start;
      view?.orient();
      engine.reset?.();
      changes();
    } else if (action) throw Error('Use play, pause, step or reset with this recording.');
    await engine.settled?.();
    signal.throwIfAborted();
    sync();
    return {
      id: 'organ:' + id,
      study: true,
      parts: 0,
      title: spec.title,
      route: location.hash,
      playing,
      rate,
      frame: index,
      frameCount: m.frameCount,
      timeSeconds: frameTime(m, index),
      layers: [...layers],
      source: source.id,
      license: source.license,
      ...graph.report(),
      ...view?.report(),
      ...engine.report(),
    };
  };
}
