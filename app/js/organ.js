import { toEnglish } from './language.js';
import { dissectionButton } from './dissection.js';
import { probeGrid, parseVoxel, indices, dimensions } from './scan-probe.mjs';
import { arrangeExplorer } from './organ-layout.js';
import { ruler } from './ruler.js';
import { phone } from './shell.js';
import { motionRecords, motionId } from './motion-records.mjs';
import { landmarks } from './organ-landmarks.js';
import { player } from './organ-player.js';
import { studyTools } from './organ-studies.js';
import { organPanel, otherPages } from './organ-panel.js';
import { writeSurfaces, saveFile, fileName, size } from './save-part.js';
import { icon } from './icons.js';
import { scanFor } from './scan-views.mjs';
import { el } from './ui.js';
import { steadyFetch } from './steady-fetch.mjs';
import {
  bodyIndex,
  bodyModels,
  regionalTree,
  specimenItems,
  studyAliases,
  studyCatalogs,
  organCatalog,
  interiorOf,
} from './organ-index.mjs';
import { treeController, glyph, tool } from './atlas-tree.js';
import { organScene } from './organ-scene.js';
import { choice } from './field.js';
import { flowPanel } from './valve-flow.js';

const group = (cls, ...children) => el('div', { class: 'org-' + cls }, ...children);
const btn = (text, onclick, props = {}) => el('button', { type: 'button', text, onclick, ...props });
const link = (text, href) =>
  el('a', { text, href, ...(href.startsWith('https:') ? { target: '_blank', rel: 'noopener' } : {}) });
const range = (name, max, value, oninput) =>
  el('input', { type: 'range', min: 0, max, value, 'aria-label': name, oninput });
const fmt = (n) => Number(n).toLocaleString('en');
const read = async (url, signal) => {
  const r = await steadyFetch(new URL(url, import.meta.url), { signal });
  if (!r.ok) throw Error('Unavailable model catalog');
  return r.json();
};
function chooser(items, signal, initial = 'All models') {
  const box = el('dialog', { class: 'org-picker', 'aria-label': 'Choose a model' });
  const input = el('input', {
    type: 'search',
    'aria-label': 'Find an organ or part',
    placeholder: 'Search by organ, part or ID',
  });
  const results = group('matches');
  const filters = group('filters');
  const categories = {
    'All models': () => true,
    'In motion': (m) => (m.frames || m.recording) && !m.parent && !motionRecords[m.model]?.parent,
    'Open inside': (m) => opened.has(m.model) && !m.parent,
    Specimens: (m) => m.source === 'sio' && !m.parent,
    Multipart: (m) => m.parts.length > 1,
  };
  let filter = initial;
  for (const title of Object.keys(categories)) {
    const option = btn(title, () => {
      filter = title;
      find();
    });
    option.dataset.filter = title;
    filters.append(option);
  }
  const thumbIds = new Set([
    ...Object.keys(motionRecords),
    'sio-heart-and-pericardium',
    'sio-liver',
    'sio-lungs',
    'sio-pancreas',
    'sio-left-kidney',
    'sio-stomach',
    'eye',
    'cine-heart',
    'brain-mri',
    'ct-atlas',
    'ct-breath',
    'beat',
    'breath',
  ]);
  const popular = [
    'z:all',
    'body:female:VH_F',
    'body:male:VH_M',
    'body:bp3d:BodyParts3D',
    'organ:brain-mri',
    'organ:ct-atlas',
    'organ:sio-set-chest',
    'organ:sio-set-abdomen',
    'organ:ct-heart',
    'organ:beat',
    ...Object.keys(motionRecords)
      .filter((id) => !motionRecords[id].parent)
      .map((id) => 'organ:' + id),
    'organ:cine-heart',
    'organ:ct-breath',
    'organ:breath',
    'organ:eye',
    'body:female:VH_F_heart',
    'organ:sio-heart-and-pericardium',
    'organ:sio-lungs',
    'organ:sio-stomach',
    'body:female:VH_F_liver',
    'body:male:VH_M_lungs',
    'body:female:VH_F_kidney',
    'organ:sio-left-kidney',
    'body:female:Allen_brain',
    'organ:sio-pancreas',
    'organ:sio-spleen',
    'organ:sio-thyroid-gland',
  ];
  const find = () => {
    const q = toEnglish(input.value).trim().toLowerCase().replace(/[_-]/g, ' ');
    for (const b of filters.children) b.setAttribute('aria-pressed', String(b.dataset.filter === filter));
    const matched =
      q || filter !== 'All models'
        ? items
            .filter(categories[filter])
            .filter((x) =>
              [
                x.title,
                x.id,
                x.subtitle,
                x.parts?.[0]?.ontology,
                ...(studyAliases[x.model] || motionRecords[x.model]?.terms || []),
              ]
                .join(' ')
                .toLowerCase()
                .replace(/[_-]/g, ' ')
                .includes(q),
            )
            .sort(
              (a, b) =>
                Number(b.title.toLowerCase() === q) - Number(a.title.toLowerCase() === q) ||
                (b.parts?.length || 1) - (a.parts?.length || 1),
            )
        : popular.map((id) => items.find((m) => m.id === id)).filter(Boolean);
    let offset = 0;
    results.replaceChildren(
      el('small', {
        text: q || filter !== 'All models' ? fmt(matched.length) + ' results' : 'Popular models',
      }),
    );
    function more() {
      for (const m of matched.slice(offset, offset + 50)) {
        const a = link('', m.route);
        const preview = thumbIds.has(m.model) && !motionRecords[m.model]?.disclosure && !motionRecords[m.model]?.parent && !m.parent;
        a.append(
          preview
            ? el('img', {
                src: new URL('../../data/organ-previews/' + m.model + '.webp', import.meta.url).href,
                alt: '',
                width: 44,
                height: 44,
              })
            : icon(
                m.frames ? 'motion' : m.source === 'sio' ? 'camera' : m.parts.length > 1 ? 'layers' : 'front',
              ),
          el('strong', { text: m.title }),
        );
        a.append(
          el('small', {
            text:
              m.subtitle +
              ' · ' +
              (m.recording
                ? motionRecords[m.model].type
                : m.parts?.length > 1
                  ? fmt(m.parts.length) + ' parts'
                  : interiorOf(m).text) +
              (m.source === 'sio' && m.parts.length > 1
                ? ' · Photographed inside'
                : m.frames
                  ? ' · ' + m.frames.length + ' steps'
                  : ''),
          }),
        );
        a.append(icon('arrow'));
        a.onclick = () => box.close();
        results.append(a);
      }
      offset += 50;
      if (offset < matched.length)
        results.append(
          btn('More results', (e) => {
            e.target.remove();
            more();
          }),
        );
    }
    more();
    results.scrollTop = 0;
  };
  input.oninput = find;
  input.onkeydown = (e) => {
    if (e.key === 'Enter') results.querySelector('a')?.click();
  };
  box.append(
    group(
      'row',
      input,
      tool('Close', 'close', () => box.close()),
    ),
    filters,
    results,
  );
  document.body.append(box);
  signal.addEventListener('abort', () => box.remove(), { once: true });
  find();
  box.onclose = () => box.remove();
  box.showModal();
  input.focus();
}

// Specimens that open on their photographed section, from the interiors catalog.
const opened = new Set();
const directory = new WeakMap();
export async function buildDirectory(ctx, signal) {
  if (directory.has(ctx)) return directory.get(ctx);
  const [catalogs, interiors, sources, manifest] = await Promise.all([
    Promise.all(studyCatalogs.map(organCatalog)),
    organCatalog('interiors'),
    read('../../research/sources.json', signal),
    read('../vendor/regional/source/src/data/generated/body-manifest.json', signal),
    ...Object.values(ctx.indexes),
  ]);
  signal.throwIfAborted();
  const specimens = catalogs[0];
  const items = specimenItems({ models: catalogs.flatMap((c) => c.models) });
  for (const model of Object.keys(bodyModels))
    items.push(...bodyIndex(model, ctx.data.bodies[model]).values());
  items.push(...regionalTree(manifest, ctx.data.regional.parts));
  for (const [id, entry] of Object.entries(motionRecords)) {
    items.push({
      id: 'organ:' + id,
      model: id,
      title: entry.title,
      subtitle: entry.subtitle,
      parts: [],
      recording: true,
      route: '#/organ/' + id,
    });
  }
  for (const [id, entry] of Object.entries(interiors.models)) if (entry.open) opened.add(id);
  const result = { items, sources, specimens, interiors: interiors.models };
  directory.set(ctx, result);
  return result;
}
function selectedScanLabelText(item) {
  if (!item.sections || item.parts.length !== 1) return '';
  return [
    item.parts[0].caveat,
    item.parts[0].components26 > 1 ? 'The mask includes multiple disconnected components.' : '',
  ]
    .filter(Boolean)
    .join(' ');
}
export async function organs(page, parts, signal, ctx) {
  const lab = motionId();
  if (Object.hasOwn(motionRecords, lab))
    return (await import('./motion-lab.js')).motionLab(page, lab, signal);
  // The code for a specimen, its catalogs and its surfaces are requested together.
  const { items, sources, specimens, interiors } = await buildDirectory(ctx, signal);
  signal.throwIfAborted();
  const path = location.hash.split('?')[0],
    params = new URLSearchParams(location.hash.split('?')[1]);
  const record = items.find((x) => x.route === path) || (path === '#/organ' ? items[0] : null);
  if (!record) throw Error('No matching model. Check the identifier or open Browse models.');
  const item = { ...record };
  const isZ = item.model === 'z';
  const native = item.model === 'beat' && params.get('native') === '1';
  if (native) item.frames = item.frames.map((f) => ({ ...f, ...f.native }));
  const overview =
    item.model === 'bp3d' &&
    item.parts.length > 800 &&
    ctx.data.detail?.systems &&
    document.body.dataset.quality !== 'original';
  if (overview)
    item.parts = item.parts.map((p) => ({ ...p, asset: ctx.data.detail.systems[p.asset]?.file || p.asset }));
  const id = item.source || (isZ ? 'z-anatomy' : item.model === 'bp3d' ? 'bodyparts3d' : 'hubmap-hra');
  const src = sources.sources.find((s) => s.id === id);
  const credit = {
    mitral: 'Tautz et al. · CT valve',
    sio: 'Höhne et al. · VOXEL-MAN',
    'kcl-heart': 'Rodero et al. · CT 01',
    'psi-lungs': 'Duetschler et al. · 4D MRI',
    'gka-eye': 'Aguirre · gkaModelEye',
    'cine-heart': 'Galazis et al. · Aladdin',
    'chuv-brain': 'Tourbier & Hagmann · CHUV MRI',
    totalsegmentator: 'Wasserthal · TotalSegmentator 2.0.1',
    'tcia-4d-lung': 'Hugo et al. · TCIA 4D-Lung',
    'duke-heart': 'W. Paul Segars · Duke CVIT',
    'z-anatomy': 'Z-Anatomy',
    bodyparts3d: 'BodyParts3D · DBCLS, Japan',
    'hubmap-hra': 'HuBMAP HRA 2.6',
  }[id];
  const number = (key, min, max, fallback) =>
    params.has(key) && Number.isFinite(+params.get(key))
      ? Math.min(max, Math.max(min, +params.get(key)))
      : fallback;

  const multi = item.parts.length > 1;
  // Photographed soft organs open on their recorded section. Any explicit link
  // state or a paired agent request is shown exactly as asked.
  const inside = id === 'sio' && !item.parent ? interiors[item.model] : null;
  // Several hollow organs hold flat blue samples that the source files do not explain.
  const blue = () =>
    item.parts.some((p, i) => interiors[p.specimen || item.model]?.blue && !settings.hidden.has(i));
  const paired = !!sessionStorage.getItem('atlas.viewer');
  const openInside = !!inside?.open && !params.size && !paired;
  const settings = {
    ct: id === 'sio' && params.get('ct') === '1',
    texture: params.get('color') !== 'parts',
    displacement: item.model === 'breath' && params.get('displacement') === '1',
    spread: multi ? number('spread', 0, 100, 0) : 0,
    axis: ['x', 'y', 'z'].includes(params.get('axis')) ? params.get('axis') : '',
    cut: number('cut', 0, 100, inside?.cut ?? 50),
  };
  if (openInside) {
    settings.axis = inside.axis;
    settings.reveal = true;
  }
  const grid = probeGrid(item);
  settings.voxel = !settings.spread && grid ? parseVoxel(params.get('voxel'), grid.shape) : null;
  const locateLabel = grid && !settings.spread && params.get('voxel') === 'label';
  if (settings.voxel || locateLabel) {
    settings.axis ||= 'z';
    settings.originVoxel = parseVoxel(params.get('fromVoxel'), grid.shape);
  }
  let index = Math.max(0, item.frames?.findIndex((f) => f.phase === Number(params.get('phase'))) ?? 0);
  let ready = false,
    sequence,
    tools;
  const canvas = el('canvas', {
    tabindex: 0,
    'aria-label': item.title + ' in 3D. Drag to rotate, scroll to zoom or use arrow keys and plus or minus.',
  });
  const name = el('h1', { text: item.title });
  const title = group('heading', name, el('span', { text: item.subtitle }));
  const swap = btn('Browse models', () => chooser(items, signal), { class: 'org-browse' });
  swap.prepend(icon('library'));
  const copied = (key, text) => saveButton.replaceChildren(icon(key), el('span', { text }));
  const saveButton = btn('', async () => {
    sync();
    try {
      await navigator.clipboard.writeText(location.href);
      copied('selected', 'Copied');
    } catch {
      copied('selected', 'Link in address bar');
    }
    setTimeout(() => copied('link', 'Copy link'), 2200);
  });
  saveButton.title = 'Copy a link that opens exactly this view';
  copied('link', 'Copy link');
  // A 3D file of the shown parts, or of the picked one, made on this computer.
  const license = id === 'bodyparts3d' ? 'CC BY-SA 2.1 Japan' : src.license;
  const kept = el('p', { class: 'org-kept', role: 'status', hidden: true });
  function save(node) {
    const list = scene.surfaces(node ? node.indices : item.parts.map((_, i) => i));
    kept.hidden = false;
    if (!list.length) {
      kept.textContent = 'Nothing is shown, so there is nothing to save.';
      return;
    }
    const title = node ? node.title : item.title,
      part = list.length < item.parts.length && !node ? title + ' selection' : title;
    const blob = writeSurfaces(list, {
      title: part,
      copyright: [src.name, src.version, license, src.url, 'Changed for Human Atlas'].filter(Boolean).join(' · '),
      notes: 'Metres, in the frame of the source. An educational reference, not for diagnosis, treatment or planning.' + (overview ? ' Simplified overview geometry.' : ''),
    });
    const name = fileName(part) + '.glb';
    saveFile(blob, name);
    kept.textContent = 'Saved ' + name + ' · ' + size(blob.size) + ' · ' + license + '. Keep the credit inside the file.';
  }
  const fileButton = btn(multi ? 'Save what is shown' : 'Save 3D file', () => save(), { title: 'Save it as a 3D file (GLB) on your computer' });
  fileButton.prepend(icon('download'));
  const status = el('div', { class: 'org-status', role: 'status', text: 'Loading source surfaces…' });
  const note = el('div', { class: 'org-note' });
  const stage = group('stage', canvas, status, note);
  // Tools that belong to this one recording stand in the second line of the tray.
  const study = group('study');
  const toggle = btn('Tree');
  toggle.prepend(icon('tree'));
  toggle.className = 'org-tree-toggle';
  const actions = group('actions', swap);
  if (item.source === 'sio') swap.before(dissectionButton(signal));
  const head = group('head', title, actions);
  stage.append(head);
  const sidebar = group('sidebar');
  // The four whole bodies stand side by side. Every other model is found through Browse models.
  const bodies = [
    ['regional/all', 'Z-Anatomy'],
    ['female/VH_F', 'HRA · Female'],
    ['male/VH_M', 'HRA · Male'],
    ['bp3d/BodyParts3D', 'BodyParts3D'],
  ];
  const here = item.route.slice(8);
  const sourceChoice =
    bodies.some(([route]) => route === here) &&
    choice('Reference model', bodies, here, (v) => (location.hash = '#/organ/' + v));
  const closeTree = tool('Close anatomy tree', 'close', () => wrapper.classList.remove('tree-open'));
  const treeHeading = group('treehead', el('h2', { text: 'Anatomy tree' }), closeTree);
  sidebar.append(treeHeading);
  if (sourceChoice) sidebar.append(sourceChoice);
  if (item.parent) {
    const ancestor = items.find((m) => m.id === item.parent);
    if (ancestor) sidebar.append(link('← ' + ancestor.title, ancestor.route));
  }
  // The camera has a place of its own on the picture. The tray below changes the model.
  const keys = group('keys'),
    stageControls = group('toolbar', keys);
  const lights = group('controls');
  const right = group('right');
  const middle = group('middle', stage, right);
  const tray = group('tray', group('line', toggle, lights), study);
  tray.classList.add('tray');
  const source = group(
    'source',
    link(credit + ' · ' + license, src.url),
  );
  stage.append(source);
  const wrapper = group('layout', middle, tray, sidebar);
  wrapper.dataset.model = item.model;
  if (item.frames) wrapper.classList.add('animated');
  if (item.id === 'z:all') wrapper.classList.add('overview');
  const tree = treeController({
    items,
    item,
    settings,
    params,
    container: sidebar,
    refresh,
    wrapper,
    signal,
    onZoom: (indices) => scene.zoomTo(indices),
    onSave: save,
    links: sourceChoice ? otherPages({ items, item, isZ, overview }) : null,
  });
  if (multi) right.append(organPanel({ tree, body: !!sourceChoice, buttons: [saveButton, fileButton, kept] }));
  else actions.append(saveButton, fileButton);
  const shade = el('button', {
    class: 'an-shade',
    'aria-label': 'Return to model',
    onclick: () => wrapper.classList.remove('tree-open'),
  });
  wrapper.append(shade);
  title.append(tree.chip);
  stage.append(tree.empty);
  if (!multi) stage.append(kept);
  page.replaceChildren(wrapper);
  const spot = group('spot', el('span'));
  spot.hidden = true;
  stage.append(spot);
  const pins = item.id === 'z:all' ? landmarks(stage, head, settings, params, tree.pick, sync, signal) : null;
  const measure = ruler(stage);
  const scene = organScene(canvas, item, signal, tree.pick, sync, (point, points, scale) => {
    pins?.render(points);
    measure(scale);
    spot.hidden = !point || Math.abs(point.x) > 1 || Math.abs(point.y) > 0.94 || Math.abs(point.z) > 1;
    if (spot.hidden) return;
    spot.style.left = (point.x + 1) * 50 + '%';
    spot.style.top = (1 - point.y) * 50 + '%';
    spot.classList.toggle('to-left', point.x > -0.18);
    const label = tree.selection();
    if (spot.dataset.label !== label) spot.firstChild.textContent = spot.dataset.label = label;
  });
  function sync() {
    if (!ready || signal.aborted) return;
    const q = new URLSearchParams();
    tree.write(q);
    pins?.write(q);
    if (native) q.set('native', '1');
    if (settings.spread) q.set('spread', settings.spread);
    if (settings.axis) {
      q.set('axis', settings.axis);
      if (settings.voxel) {
        q.set('voxel', indices(settings.voxel));
        if (settings.originVoxel) q.set('fromVoxel', indices(settings.originVoxel));
      } else q.set('cut', settings.cut);
    }
    if (settings.selected) q.set('part', settings.selected);
    if (settings.only) q.set('only', settings.only);
    if (settings.selected && scene.close()) q.set('near', '1');
    sequence?.write(q);
    tools?.write(q);
    if (document.querySelector('.org-flow[open]')) q.set('flow', '1');
    const pose = scene.pose();
    rotation.value =
      pose.pitch === 89
        ? 'top'
        : pose.pitch === -89
          ? 'bottom'
          : pose.pitch === 0
            ? String(pose.yaw)
            : 'custom';
    for (const [k, v] of Object.entries(pose))
      if (item.model === 'cine-heart' || v !== (k === 'zoom' ? 100 : 0)) q.set(k, v);
    if (inside?.open && !paired && !q.size) q.set('view', 'surface');
    history.replaceState(null, '', item.route + (q.size ? '?' + q : ''));
    try {
      sessionStorage.setItem('atlas.model', JSON.stringify({ id: item.id, part: settings.selected }));
    } catch {}
  }
  const whole = btn('Whole', () => {
    tree.reset();
    scene.angles(0, 0, 100);
    sync();
  });
  const apart = btn(
    'Separate',
    () => {
      tree.remember();
      Object.assign(settings, { spread: 100, axis: '' });
      refresh();
      scene.angles(0, 0, 100);
      sync();
    },
    {
      disabled: !multi,
      title: multi ? 'Arrange all source parts for inspection' : 'Only one surface is available',
    },
  );
  const cut = btn('Cut away', () => {
    tree.remember();
    settings.voxel = settings.originVoxel = null;
    settings.axis = inside?.axis || 'z';
    settings.cut = inside?.cut ?? 50;
    settings.spread = 0;
    refresh();
    face(settings.axis);
    sync();
  });
  const separate = range('Separation', 100, settings.spread, (e) => {
    settings.spread = +e.target.value;
    refresh();
  });
  separate.onpointerdown = () => tree.remember();
  const percent = el('output');
  const separations = group('slider', el('span', { text: 'Spacing' }), separate, percent);
  const plane = el(
    'select',
    {
      'aria-label': 'Cut axis',
      onchange: (e) => {
        settings.axis = e.target.value;
        refresh(false);
        turn(settings.axis);
      },
    },
    ...['z', 'x', 'y'].map((value) => el('option', { value, text: value.toUpperCase() + ' axis' })),
  );
  const position = range('Cut position', 100, settings.cut, (e) => {
    if (settings.voxel) settings.voxel = { ...settings.voxel, [settings.axis]: +e.target.value };
    else settings.cut = +e.target.value;
    refresh(false);
  });
  const amount = el('output');
  // Step through the source planes in order. Every frame is one stored plane.
  const travels = !!grid || item.model === 'beat';
  let travelling = 0;
  const run = btn('', () => (travelling ? halt() : travel()), { class: 'org-travel' });
  const label = (on) => {
    const text = on ? 'Stop' : 'Slice through';
    run.replaceChildren(icon(on ? 'pause' : 'play'), el('span', { text }));
    run.title = on ? 'Stop at this plane' : 'Move the cut through the whole organ';
    run.setAttribute('aria-label', text);
    run.setAttribute('aria-pressed', String(on));
  };
  label(false);
  run.hidden = !travels;
  function halt() {
    if (!travelling) return;
    cancelAnimationFrame(travelling);
    travelling = 0;
    label(false);
    refresh(false);
  }
  function travel() {
    const max = +position.max;
    let at = +position.value >= max ? 0 : +position.value,
      last = performance.now(),
      shown = -1;
    const step = (now) => {
      if (signal.aborted || !settings.axis || settings.spread) {
        travelling = 0;
        label(false);
        return;
      }
      at += (Math.max(0, now - last) / 7000) * max;
      last = now;
      if (at > max) at = 0;
      const value = Math.round(at);
      if (value !== shown && !document.hidden) {
        shown = value;
        if (settings.voxel) settings.voxel = { ...settings.voxel, [settings.axis]: value };
        else settings.cut = value;
        scene.update(index, settings, false);
        tools?.show(index);
        position.value = value;
        amount.textContent = settings.voxel ? value : value + '%';
      }
      travelling = requestAnimationFrame(step);
    };
    label(true);
    travelling = requestAnimationFrame(step);
  }
  signal.addEventListener('abort', () => cancelAnimationFrame(travelling), { once: true });
  position.addEventListener('pointerdown', halt);
  const cuts = group('slider', el('span', { text: 'Cut' }), plane, position, amount, run);
  whole.prepend(icon('front'));
  apart.prepend(icon('separate'));
  cut.prepend(icon('cut'));
  lights.append(group('switch', whole, apart, cut), separations, cuts);
  function turn(axis) {
    scene.angles(axis === 'x' ? 90 : 0, axis === 'y' ? 89 : 0, 100);
    sync();
  }
  // An oblique view shows the cut face together with the remaining surface.
  function face(axis, instant) {
    const [yaw, pitch] = { z: [-24, 14], x: [64, 14], y: [-18, 52] }[axis];
    scene.angles(yaw, pitch, scene.framing(yaw, pitch), instant);
  }
  const rotate = (yaw, pitch = 0, scale = 1) => {
    const p = scene.pose();
    scene.angles(p.yaw + yaw, Math.max(-89, Math.min(89, p.pitch + pitch)), p.zoom * scale);
    sync();
  };
  canvas.onkeydown = (e) => {
    const action = {
      ArrowLeft: [-15],
      ArrowRight: [15],
      ArrowUp: [0, 10],
      ArrowDown: [0, -10],
      '+': [0, 0, 1.2],
      '=': [0, 0, 1.2],
      '-': [0, 0, 1 / 1.2],
    }[e.key];
    if (ready && action) {
      e.preventDefault();
      rotate(...action);
    }
  };
  keys.append(
    tool('Zoom in', 'plus', () => rotate(0, 0, 1.25)),
    tool('Zoom out', 'minus', () => rotate(0, 0, 1 / 1.25)),
    tool('Turn left', 'left', () => rotate(-30)),
    tool('Turn right', 'right', () => rotate(30)),
    btn('Fit', () => {
      scene.fit();
      scene.angles(0, 0, 100);
      sync();
    }),
  );
  const rotation = choice(
    'Camera direction',
    [
      ['0', 'Front'],
      ['90', 'Side +90°'],
      ['180', 'Back'],
      ['-90', 'Side −90°'],
      ['top', 'From above'],
      ['bottom', 'From below'],
    ],
    '0',
    (value) => {
      scene.angles(Number(value) || 0, value === 'top' ? 89 : value === 'bottom' ? -89 : 0, 100);
      sync();
    },
  );
  rotation.append(el('option', { value: 'custom', disabled: true, text: 'Custom' }));
  keys.lastElementChild.prepend(icon('fit'));
  stageControls.prepend(rotation);
  stage.append(stageControls);
  arrangeExplorer({ wrapper, toggle, toolbar: keys, signal });
  // Three hints for the first visit. They leave with the first drag and do not come back.
  if (!localStorage.getItem('atlas.hints')) {
    const directions = group(
      'directions',
      el('span', {}, icon('drag'), 'Drag to orbit'),
      el('span', {}, icon('zoom'), 'Scroll to zoom'),
      el('span', {}, icon('pick'), 'Click to inspect'),
    );
    stage.append(directions);
    for (const type of ['pointerdown', 'wheel'])
      canvas.addEventListener(
        type,
        () => {
          directions.remove();
          localStorage.setItem('atlas.hints', 'seen');
        },
        { once: true, passive: true, signal },
      );
  }
  const details = el(
    'details',
    { class: 'org-details' },
    el('summary', { text: 'Source & limits' }),
    el('p', {
      text:
        item.method ||
        'Full source geometry for the selected subtree, compressed for display. The hierarchy may omit structures.',
    }),
    el('p', {
      text:
        (id === 'sio'
          ? 'Frozen specimen RGB at 1 mm. Surface colors sample nearby labeled voxels. Cut planes show the recorded RGB within the labels. Lighting changes surface appearance. Frozen CT shows the same labels in 8-bit grayscale. The data do not provide calibrated Hounsfield units. '
          : item.grid && (item.frames || item.sections)
            ? [
                item.timing,
                item.intensity,
                selectedScanLabelText(item),
                item.measurement,
                'Surface lighting modifies the appearance of scan intensity. The scan is grayscale. Toggle scan intensity off for identification colors.',
              ]
                .filter(Boolean)
                .join(' ')
            : item.model === 'eye'
              ? item.photo.method +
                ' Lens and cornea colors indicate optical surfaces. The lens is darkened behind the assembled iris to illustrate the dark pupil. '
              : item.model === 'breath'
                ? 'Displacement is the distance of each mesh vertex from its position in state 13. The scale runs from 0 to 26 mm. '
                : item.model === 'beat'
                  ? 'Section colors show full-grid labels. Fine details may differ from the playback grid. CT intensities are unavailable here. '
                  : 'Display colors distinguish structures. Cut faces are planar intersections of closed mesh contours. Open or ambiguous boundaries can remain empty. ') +
        (item.parts.some((p) => p.touchesEdge)
          ? ' Some labels reach the scan boundary and may be incomplete.'
          : ''),
    }),
    link(src.name, src.url),
    el('p', { text: [src.version, src.license].filter(Boolean).join(' · ') }),
  );
  if (id === 'tcia-4d-lung') {
    details.append(
      el('p', {
        text: 'Hugo GD, Weiss E, Sleeman WC, Balik S, Keall P, Lu J, Williamson JF (2016). Data from 4D Lung Imaging of NSCLC Patients (Version 2). The Cancer Imaging Archive. Adapted to surfaces and masked, windowed intensities.',
      }),
      link('Collection and use policy', 'https://www.cancerimagingarchive.net/collection/4d-lung/'),
    );
  }
  if (id === 'cine-heart')
    details.append(link('Galazis et al. · methods', 'https://doi.org/10.1109/TMI.2025.3526364'));
  if (id === 'bodyparts3d') details.append(el('p', { text: ctx.data.bodies.bp3d.source.credit }));
  if (item.model === 'breath')
    details.append(link('Duetschler et al., Medical Physics', 'https://doi.org/10.1002/mp.15591'));
  if (item.model === 'eye') source.append(link('Iris photo · Ylem · Public domain', item.photo.url));
  if (item.model === 'beat')
    details.append(link('Malin et al., Medical Physics (2025)', 'https://doi.org/10.1002/mp.17945'));
  if (!item.source)
    details.append(
      link(
        'Open source context',
        isZ
          ? item.id.startsWith('part:')
            ? '#/anatomy/part/' + encodeURIComponent(item.key)
            : '#/anatomy'
          : item.route.replace('/organ/', '/body/'),
      ),
    );
  const variants = group('variants');
  let coverButton;
  if (overview) {
    source.prepend(el('small', { class: 'org-quality', text: 'Simplified for the overview · open a smaller branch for full detail' }));
    details.prepend(el('p', { text: ctx.data.detail.method }));
  }
  // Triangles, volumes and file sizes of the open model are on the page Manage storage.
  details.append(link('Size, triangles and volume', '#/downloads/storage'));
  if (item.assembly) {
    details.append(
      el('p', {
        text:
          'This selection includes ' +
          item.parts.length +
          ' surfaces from ' +
          new Set(item.parts.map((p) => p.specimen)).size +
          ' source models. The colored sections are from this same individual. Unlabeled space is transparent.',
      }),
    );
    const edge = item.parts.filter((p) => p.touchesEdge);
    if (edge.length)
      details.append(
        el('p', {
          text:
            'Scan boundary reached by ' +
            edge.map((p) => p.title).join(', ') +
            '. These structures may be partial.',
        }),
      );
  }
  if (
    !item.assembly &&
    (/heart|cardiac|mitral valve|aortic valve/i.test(item.title) ||
      ['ct-heart', 'cine-heart', 'beat', 'sio-heart-and-pericardium'].includes(item.model))
  ) {
    for (const [name, url] of [
      ['CT heart', 'ct-heart'],
      ['Valves & chambers', 'female/VH_F_heart'],
      ['Specimen', 'sio-heart-and-pericardium'],
      ['Mitral valve', 'mitral-01-1'],
      ['Heartbeat', 'beat?play=1'],
      ['Aortic inflow', 'inlet-flow?play=1'],
      ['4D flow MRI', 'cmr-flow?play=1'],
      ['Atrial MRI', 'cine-heart?sections=1&play=1'],
    ]) {
      const a = link(name, '#/organ/' + url);
      if (a.hash.split('?')[0] === item.route) a.setAttribute('aria-current', 'page');
      variants.append(a);
    }
    variants.append(btn('Valve flow', () => flowPanel(specimens, signal, sync)));
    if (item.model === 'sio-heart-and-pericardium' && !item.parent) {
      const pericardium = item.parts.findIndex((p) => p.key === 'sio-11009');
      if (pericardium >= 0) {
        const switchCover = btn(
          'Hide pericardium',
          () => {
            tree.handle({
              action: settings.hidden.has(pericardium) ? 'show' : 'hide',
              id: item.parts[pericardium].id,
            });
          },
          { class: 'org-cover' },
        );
        coverButton = switchCover;
      }
    }
    if (item.case) {
      const options = (count, prefix, pad) =>
        Array.from({ length: count }, (_, i) => {
          const value = String(i + 1).padStart(pad, '0');
          return [value, prefix + ' ' + value];
        });
      const go = (c, o) => {
        location.hash = '#/organ/mitral-' + c + '-' + o;
      };
      study.append(
        group(
          'observers',
          choice('CT case', options(10, 'Case', 2), item.case, (c) => go(c, item.observer)),
          choice('Observer', options(3, 'Observer', 1), item.observer, (o) => go(item.case, o)),
        ),
      );
      title.append(
        el('p', {
          text: 'Compare three segmentations of the same open valve. These cases are independent of the heart models.',
        }),
      );
      details.append(link('Observer variability study', 'https://doi.org/10.1007/s11548-019-02012-1'));
    }
    if (id === 'kcl-heart')
      title.append(
        el('p', {
          text: 'The four valve planes mark model boundaries. For valve tissue, open Mitral valve.',
        }),
      );
  }
  if (['breath', 'ct-breath', 'sio-lungs'].includes(item.model)) {
    variants.append(
      link('Breathing', '#/organ/breath?play=1'),
      link('Chest CT', '#/organ/ct-breath?sections=1&play=1'),
      link('Lung specimen', '#/organ/sio-lungs'),
      link('HRA parts', '#/organ/male/VH_M_lungs'),
    );
    for (const a of variants.children)
      if (a.hash.split('?')[0] === item.route) a.setAttribute('aria-current', 'page');
  }
  if (item.model === 'eye') {
    variants.append(link('Measured pupil response', '#/organ/pupil?frame=100'));
  }
  // The mitral valve, atrium and beating studies share the heart references above.
  const scan = scanFor(item.title);
  if (scan) {
    const a = link('Whole-organ scan', '#/scan/' + scan);
    a.className = 'org-scan';
    a.prepend(icon('scan'));
    a.title = 'Cut open a real organ in 3D. It comes from a different donor.';
    variants.prepend(a);
  }
  const contents = interiorOf(item);
  title.append(el('span', { class: 'org-inside', 'data-kind': contents.kind, text: contents.text, title: contents.detail }));
  cut.title = contents.cut;
  if (variants.childElementCount) {
    const related = el('details', { class: 'org-related' }, el('summary', {}, 'Related', icon('chevron')), variants);
    const shut = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !related.contains(e.target)) related.open = false;
    };
    document.addEventListener('pointerdown', shut, { signal });
    related.addEventListener('keydown', shut);
    variants.addEventListener('click', () => (related.open = false));
    actions.prepend(related);
  }
  const more = btn('Source & limits', () => {
    const box = el('dialog', { class: 'org-picker', 'aria-label': 'Source and limits' });
    details.open = true;
    box.append(
      btn('Close', () => box.close()),
      details,
    );
    box.onclose = () => box.remove();
    document.body.append(box);
    box.showModal();
    signal.addEventListener('abort', () => box.remove(), { once: true });
  });
  more.prepend(icon('inspect'));
  source.append(more);
  tools = studyTools({
    item,
    scene,
    settings,
    params,
    signal,
    stage,
    middle: right,
    column: study,
    caption: source,
    refresh,
    sync,
    turn,
  });
  if (coverButton) study.querySelector('.org-instruments')?.append(coverButton);
  const selectedScanLabel = () =>
    item.sections &&
    (item.parts.length === 1 ? item.parts[0] : item.parts.find((p) => p.key === settings.selected));
  function refresh(refit = true, front = false) {
    if (!ready) return;
    tree.prepare();
    if (!settings.axis) settings.ct = false;
    if (!settings.axis || settings.spread) settings.voxel = settings.originVoxel = null;
    scene.update(index, settings, refit);
    if (front) scene.angles(0, 0, 100);
    tree.draw();
    pins?.display();
    for (const [b, on] of [
      [whole, !settings.spread && !settings.axis],
      [apart, !!settings.spread],
      [cut, !!settings.axis],
    ])
      b.setAttribute('aria-pressed', String(on));
    const cover = coverButton;
    if (cover) {
      const c = item.parts.findIndex((p) => p.key === 'sio-11009');
      const on = settings.visible[c];
      cover.disabled = (on && settings.visible.filter(Boolean).length === 1) || !!settings.only;
      cover.replaceChildren(icon(on ? 'hidden' : 'eye'), on ? 'Hide pericardium' : 'Show pericardium');
    }
    apart.disabled = settings.visible.filter(Boolean).length < 2;
    separations.hidden = apart.disabled || !!settings.axis || !settings.spread;
    separate.value = settings.spread;
    percent.textContent = settings.spread + '%';
    cuts.hidden = !settings.axis;
    plane.value = settings.axis;
    position.max = settings.voxel ? dimensions(grid.shape)[settings.axis] - 1 : 100;
    position.value = settings.voxel ? settings.voxel[settings.axis] : settings.cut;
    amount.textContent = settings.voxel ? position.value : settings.cut + '%';
    position.setAttribute('aria-valuetext', settings.voxel ? 'Slice ' + position.value : amount.textContent);
    const label = selectedScanLabel();
    const scanNote = label
      ? [
          label.voxels === 1
            ? 'One voxel · no vertebral shape'
            : label.touchesEdge
              ? 'Partial at scan edge'
              : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : '';
    note.textContent = [
      scanNote,
      settings.spread ? 'Separated · positions are illustrative' : '',
      settings.axis
        ? id === 'sio'
          ? settings.ct
            ? 'Frozen CT section'
            : settings.texture
              ? blue()
                ? 'Specimen section · flat blue is in the source photographs, not identified as tissue'
                : 'Specimen section'
              : 'Label section'
          : scene.section().scan
            ? (settings.texture ? scene.section().scan + ' intensity' : 'Label') + ' section'
            : item.model === 'beat'
              ? 'CT label section'
              : scene.section().geometricSections
                ? 'Geometric section'
                : 'Surface cut'
        : '',
    ]
      .filter(Boolean)
      .join(' · ');
    note.hidden = !note.textContent;
    tools?.show(index);
    sync();
  }
  if (item.frames)
    sequence = player({
      item,
      native,
      initial: index,
      scene,
      signal,
      parent: study,
      params,
      sync,
      status,
      render(i) {
        index = i;
        scene.update(index, settings, false);
        tools?.show(index);
      },
    });
  study.hidden = !study.childElementCount;
  wrapper.inert = true;
  await scene.load(index, (done, total) => {
    if (total > 1) status.textContent = 'Loading ' + done + ' of ' + total + ' files…';
    wrapper.classList.toggle('arriving', done < total);
  });
  wrapper.classList.remove('arriving');
  if (settings.ct) await scene.loadCT();
  signal.throwIfAborted();
  ready = true;
  status.hidden = true;
  wrapper.inert = false;
  refresh();
  if (locateLabel) {
    settings.voxel = scene.inside(settings.active);
    refresh(false);
  }
  // A link to a part that was brought closer opens at that part.
  if (settings.active.size && params.get('near') === '1') scene.zoomTo([...settings.active], true);
  const oblique = item.model === 'cine-heart' && !settings.axis;
  settings.reveal = false;
  if (openInside) face(settings.axis, true);
  else
    scene.angles(
      number('yaw', -180, 180, oblique ? 28 : 0),
      number('pitch', -89, 89, oblique ? 9 : 0),
      number('zoom', 1, 50000, 100),
      true,
    );
  sync();
  if (!native && item.frames && params.get('play') === '1') await sequence.start();
  if (variants.childNodes.length && params.get('flow') === '1') await flowPanel(specimens, signal, sync);
  return (command) => {
    if (signal.aborted) throw Error('View changed');
    if (command && ['play', 'pause', 'step'].includes(command.action)) {
      if (!sequence) throw Error('Open a moving study first.');
      return sequence.control(command.action).then(() => state());
    }
    if (command) tree.handle(command);
    return state();
  };
  function state() {
    sync();
    return {
      id: item.id,
      title: item.title,
      route: location.hash,
      parts: item.parts.length,
      spread: settings.spread,
      cut: settings.axis
        ? {
            axis: settings.axis,
            ...(settings.voxel ? { index: settings.voxel[settings.axis] } : { position: settings.cut }),
          }
        : null,
      ...(item.assembly
        ? {
            sourceModels: [
              ...new Set(item.parts.filter((p, i) => settings.visible[i]).map((p) => 'organ:' + p.specimen)),
            ],
            visibleEdgeLabels: item.parts
              .filter((p, i) => settings.visible[i] && p.touchesEdge)
              .map((p) => p.key),
          }
        : {}),
      selected: settings.selected,
      only: settings.only,
      phase: null,
      playing: false,
      ...sequence?.report(),
      ...tools?.report(),
      flow: !!document.querySelector('.org-flow[open] canvas'),
      native,
      overview: !!overview,
      ...(selectedScanLabel()
        ? {
            mask: {
              voxels: selectedScanLabel().voxels,
              labelId: selectedScanLabel().labelId,
              components26: selectedScanLabel().components26,
              volumeMl: selectedScanLabel().volumeMl,
              touchesEdge: selectedScanLabel().touchesEdge,
              caveat: selectedScanLabel().caveat,
            },
          }
        : {}),
      ...tree.report(),
      ...scene.report(),
    };
  }
}
