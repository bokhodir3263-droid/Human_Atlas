import { probeGrid } from './scan-probe.mjs';
import { sectionLens, scanTools, drawProbe } from './scan-tools.js';
import { motionRecords } from './motion-records.mjs';
import { el } from './ui.js';
import { icon } from './icons.js';
import { createEyeOptics } from './eye-optics.js';

const div = (cls, ...kids) => el('div', { class: 'org-' + cls }, ...kids);
const thumb = (id) =>
  el('img', {
    src: new URL('../../data/organ-previews/' + id + '.webp', import.meta.url).href,
    alt: '',
    width: 80,
    height: 80,
  });
const catalog = [
  ['beat', 'Beating heart', '10 phases · CT segmentations', 'Duke CVIT · CC BY', ''],
  ['cine-heart', 'Left atrium', '20 phases · MRI intensity', 'Galazis et al. · CC BY 4.0', '&sections=1'],
  [
    'breath',
    'Breathing lungs',
    '11 states · Surface displacement',
    'Duetschler et al. · CC BY 4.0',
    '&displacement=1',
  ],
  [
    'ct-breath',
    'Chest in motion',
    '10 phases · CT intensity · Lung cancer',
    'Hugo et al. · CC BY 3.0',
    '&sections=1',
  ],
  ['eye', 'Eye focus', '17 settings · Optical model', 'Aguirre · MIT · Ylem · Public domain', '&rays=1'],
];
// Only lightweight metadata goes into the mode picker. In particular, do
// not request clinical footage or its previews when a user types a query.
export function studyDestinations() {
  const hints = {
    beat: ['heartOrgan', 'cardiac heartbeat gated'],
    'cine-heart': ['heartOrgan', 'cardiac heart cine atrial'],
    breath: ['lung', 'lung respiration 4D MRI'],
    'ct-breath': ['lung', 'lungs breathing respiration 4D CT'],
    eye: ['iris', 'eye vision optics lens accommodation'],
  };
  return [
    ...catalog.map(([id, title, subtitle, , params]) => ({
      id,
      title,
      subtitle,
      href: '#/organ/' + id + '?play=1' + params,
      glyph: hints[id][0],
      keywords: hints[id][1],
    })),
    ...Object.entries(motionRecords).filter(([, info]) => !info.parent).map(([id, info]) => ({
      id,
      title: info.title,
      subtitle: info.subtitle,
      href: '#/organ/' + id + '?play=1',
      glyph: info.icon,
      keywords: [info.type, ...info.terms].join(' '),
    })),
  ];
}

export function studyButton(signal, all = false) {
  return el(
    'button',
    {
      class: 'org-more-studies',
      'aria-label': 'All motion studies',
      title: 'All motion studies',
      onclick: () => studyDialog(signal),
    },
    icon(all ? 'grid' : 'motion'),
    el('span', { text: all ? 'All studies' : 'Motion' }),
  );
}
export function studyDialog(signal) {
  const box = el('dialog', { class: 'org-picker org-study-dialog', 'aria-label': 'All motion studies' });
  const close = el('button', { 'aria-label': 'Close', onclick: () => box.close() }, icon('close'));
  box.append(
    div('study-title', el('h2', { text: 'Motion studies' }), close),
    el('p', { text: 'Choose a recording or model. Each opens with its own time scale and evidence.' }),
  );
  const list = div('study-list');
  const labs = div('study-list');
  const films = div('study-list');
  for (const [id, info] of Object.entries(motionRecords)) {
    if (info.parent) continue; // Listed inside its own study
    const a = el(
      'a',
      { href: '#/organ/' + id + '?play=1', onclick: () => box.close() },
      info.disclosure ? div('surgical-icon', icon(id === 'airway' ? 'lung' : 'heartOrgan')) : thumb(id),
      div(
        'study-caption',
        el('strong', { text: info.title }),
        el('span', { text: info.subtitle }),
        el('small', { text: info.credit }),
      ),
      icon('circle-play'),
    );
    (info.video || info.diagram ? films : labs).append(a);
  }
  for (const [id, title, kind, source, params] of catalog) {
    const a = el(
      'a',
      { href: '#/organ/' + id + '?play=1' + params, onclick: () => box.close() },
      thumb(id),
      div(
        'study-caption',
        el('strong', { text: title }),
        el('span', { text: kind }),
        el('small', { text: source }),
      ),
      icon('circle-play'),
    );
    list.append(a);
  }
  box.append(
    div(
      'study-columns',
      el('section', {}, el('h3', {}, icon('motion'), 'Movement & flow'), labs),
      el('section', {}, el('h3', {}, icon('organ'), 'Organ studies'), list),
      el('section', {}, el('h3', {}, icon('camera'), 'Optical studies'), films),
    ),
  );
  document.body.append(box);
  signal?.addEventListener('abort', () => box.remove(), { once: true });
  box.onclose = () => box.remove();
  box.showModal();
}
const scanThumb = (id) =>
  el('img', {
    src: new URL('../../data/scan-previews/' + id + '.webp', import.meta.url).href,
    alt: '',
    width: 80,
    height: 80,
  });
const shelf = {
  open: [
    ['sio-heart-and-pericardium', 'Heart'],
    ['sio-lungs', 'Lungs'],
    ['sio-liver', 'Liver'],
    ['sio-stomach', 'Stomach'],
    ['sio-left-kidney', 'Kidney'],
    ['sio-pancreas', 'Pancreas'],
  ],
  scans: [
    ['brain-ladaf-2021-17', 'Brain'],
    ['heart-s-20-28', 'Heart'],
    ['lung-ladaf-2020-27', 'Lung'],
    ['liver-ladaf-2020-27', 'Liver'],
    ['spleen-ladaf-2022-16', 'Spleen'],
    ['eye-ladaf-2024-39', 'Eye'],
  ],
  motion: [
    ['beat', 'Heartbeat', 'Ten phases of gated CT · Duke CVIT'],
    ['breath', 'Breathing', 'Eleven states from 4D MRI · Duetschler et al.'],
    ['shoulder', 'Shoulder', 'Five recorded arm movements'],
    ['gait', 'Walking', 'Muscle paths and ground forces'],
    ['cmr-flow', 'Blood flow', 'Measured blood speed from 4D flow MRI'],
    ['eye', 'Eye focus', 'Optical model · illustrative timing'],
  ],
};
// The start page. Three groups lead to everything that can be opened, scanned or played.
export function startShelf(signal, openCount, openModels) {
  const group = (title, more, links) =>
    el('section', {}, el('h2', {}, title, more), div('shelf', ...links));
  const all = (text, label, onclick) => el('button', { 'aria-label': label, onclick, text });
  return el(
    'nav',
    { class: 'org-studies', 'aria-label': 'Organs, scans and motion' },
    group(
      'Open organs',
      all('All ' + openCount, 'All open organs', openModels),
      shelf.open.map(([id, name]) =>
        el(
          'a',
          { href: '#/organ/' + id, title: name + ' · Photographed inside · VOXEL-MAN · CC BY 4.0' },
          thumb(id),
          name,
        ),
      ),
    ),
    group(
      'Whole-organ scans',
      el('a', { href: '#/scan', 'aria-label': 'All whole-organ scans', text: 'All scans' }),
      shelf.scans.map(([id, name]) =>
        el(
          'a',
          { href: '#/scan/' + id, title: name + ' · Synchrotron scan · Human Organ Atlas · CC BY 4.0' },
          scanThumb(id),
          name,
        ),
      ),
    ),
    group(
      'In motion',
      all('All studies', 'All motion studies', () => studyDialog(signal)),
      shelf.motion.map(([id, name, title]) =>
        el(
          'a',
          { href: '#/organ/' + id + '?play=1', title, 'aria-label': 'Play ' + name.toLowerCase() },
          thumb(id),
          icon('circle-play'),
          name,
        ),
      ),
    ),
  );
}

// The cross-sections belong to the currently loaded source. Preserve anisotropic
// spacing, top-left orientation and indices. Never slice a different case.
export function studyTools({
  item,
  scene,
  settings,
  params,
  signal,
  stage,
  middle,
  column,
  refresh,
  sync,
  turn,
}) {
  const sio = item.source === 'sio',
    eye = item.model === 'eye',
    breath = item.model === 'breath',
    beat = item.model === 'beat';
  const cine = item.model === 'cine-heart',
    chest = item.model === 'ct-breath',
    torso = item.model === 'ct-atlas',
    brain = item.model === 'brain-mri',
    scan = cine || chest || torso || brain;
  const supportsSections = sio || beat || scan;
  if (!supportsSections && !breath && !eye) return;
  const row = div('instruments');
  const panel = div('slices');
  let enlarged = supportsSections && params.get('enlarge') === '1';
  const full = el('canvas', { 'aria-label': 'Enlarged scan plane' });
  const title = el('span');
  const big = div('big-plane', full, title);
  big.hidden = true;
  const expand = el(
    'button',
    {
      class: 'org-maximize',
      'aria-label': 'Enlarge active plane',
      title: 'Enlarge active plane',
      onclick: () => {
        enlarged = !enlarged;
        setOpen(true);
      },
    },
    icon('expand'),
  );

  const key = eye ? 'rays' : breath ? 'displacement' : 'sections';
  const toggle = el(
    'button',
    { onclick: () => setOpen(!open), 'aria-pressed': 'false' },
    icon(eye ? 'focus' : breath ? 'chart' : 'section'),
    eye ? 'Light rays' : breath ? 'Displacement' : 'Three planes',
  );
  const colorButton = el(
    'button',
    {
      onclick: () => {
        settings.texture = settings.ct || !settings.texture;
        settings.ct = false;
        refresh(false);
      },
    },
    icon('palette'),
    scan ? (cine || brain ? 'MRI signal' : 'CT intensity') : sio ? 'Specimen color' : 'Iris photo',
  );
  const label = el('small');
  if (sio || scan || (eye && item.parts.some((p) => p.key === 'eye-iris'))) row.append(colorButton);
  const frozen = el(
    'button',
    {
      title: 'Same donor · 8-bit grayscale sections',
      onclick: async () => {
        if (!settings.ct) {
          frozen.disabled = true;
          try {
            await scene.loadCT();
          } catch (e) {
            if (!signal.aborted) label.textContent = 'Could not load the frozen CT. Try again.';
            return;
          } finally {
            frozen.disabled = false;
          }
          if (signal.aborted) return;
          settings.ct = settings.texture = true;
          if (!settings.axis) settings.axis = 'z';
          settings.spread = 0;
          open = true;
        } else settings.ct = false;
        refresh(false);
      },
    },
    icon('scan'),
    'Frozen CT',
  );
  if (sio) row.append(frozen);
  row.append(toggle);
  if (supportsSections) row.append(expand);
  const grid = probeGrid(item);
  const lens = grid && sectionLens({ big, title, full, params, settings, sync });
  const probe = grid && scanTools({ item, grid, row, full, label, settings, refresh, setOpen, scene, lens });
  row.append(label);
  if (breath) row.append(el('span', { class: 'org-scale', hidden: true }, '0', el('i'), '26 mm'));
  column.append(row);
  let open = !!settings.voxel || enlarged || params.get(key) === '1' || (settings.ct && !settings.axis),
    optics;
  if (eye) {
    const box = div('optical');
    optics = createEyeOptics(box, item, signal);
    if (['near', 'far'].includes(params.get('target'))) optics.setTarget(params.get('target'));
    box.addEventListener('click', sync, { signal });
    panel.append(box);
  }
  const planes = new Map();
  if (supportsSections) {
    for (const [k, name] of [
      ['z', 'Coronal'],
      ['x', 'Sagittal'],
      ['y', 'Axial'],
    ]) {
      const canvas = el('canvas', { 'aria-hidden': 'true' }),
        text = el('span');
      const button = el(
        'button',
        {
          class: 'org-plane',
          'aria-label': 'Cut along ' + name.toLowerCase() + ' plane',
          title: 'Cut along ' + name.toLowerCase() + ' plane',
          onkeydown: (e) => {
            if (settings.voxel) probe?.nudge(e, planes.get(k).slice);
          },
          onclick: (e) => {
            if (settings.voxel && e.target === canvas) probe.pick(e, planes.get(k).slice);
            settings.spread = 0;
            if (settings.axis !== k) settings.cut = 50;
            settings.axis = k;
            refresh(false);
            turn(k);
          },
        },
        canvas,
        text,
      );
      panel.append(button);
      planes.set(k, { canvas, button, text, name });
    }
  }
  if (!breath) middle.append(panel);
  if (open && supportsSections && !settings.axis) {
    settings.axis = 'z';
    settings.cut = 50;
    settings.spread = 0;
  }
  function setOpen(value) {
    open = value;
    if (!value && probe) settings.voxel = settings.originVoxel = null;
    if (open && supportsSections && !settings.axis) {
      settings.axis = 'z';
      settings.cut = 50;
      settings.spread = 0;
    }
    settings.displacement = breath && open;
    refresh(false);
  }
  function show(index) {
    if (settings.voxel) open = true;
    if ((settings.spread || !settings.axis) && supportsSections) open = false;
    panel.hidden = !open;
    if (!open) enlarged = false;
    if (supportsSections) {
      const changed = big.hidden === enlarged;
      big.hidden = !enlarged;
      scene.cover(enlarged);
      if (enlarged && !big.parentNode) stage.append(big);
      if (!enlarged) {
        big.remove();
        lens?.clear();
      }
      if (changed) expand.replaceChildren(icon(enlarged ? 'shrink' : 'expand'));
      expand.setAttribute('aria-pressed', String(enlarged));
      expand.title = enlarged ? 'Return to 3D' : 'Enlarge active plane';
      expand.setAttribute('aria-label', expand.title);
    }
    toggle.setAttribute('aria-pressed', String(open));
    colorButton.setAttribute('aria-pressed', String(settings.texture && !settings.ct));
    frozen.setAttribute('aria-pressed', String(settings.ct));
    if (eye && open) optics.update(index);
    if (breath) row.querySelector('.org-scale').hidden = !open;
    const report = scene.section();
    label.textContent = brain
      ? settings.texture
        ? '3T MRI · 1 mm · automated masks'
        : 'FreeSurfer labels · 1 mm'
      : torso
        ? settings.texture
          ? 'CT · 1.5 mm · grayscale'
          : 'CT · label colors'
        : scan
          ? (cine
              ? settings.texture && open
                ? 'MRI · teal cavity outline'
                : 'Atrial cavity'
              : settings.texture && open
                ? 'CT · teal contours'
                : 'Lung cancer case · CT') +
            (settings.texture ? '' : ' · labels') +
            ' · illustrative speed'
          : breath
            ? open
              ? 'Surface motion from state 13'
              : 'MRI-derived motion · 2.25 frames/s · estimated volumes'
            : eye
              ? 'Optical model · illustrative timing'
              : sio
                ? settings.ct
                  ? '8-bit CT · no HU calibration'
                  : settings.texture
                    ? '1 mm cryosections · frozen tissue'
                    : 'Anatomical label colors'
                : report.sectionAxis
                  ? 'Full-grid CT labels · no intensity data'
                  : '10 gated CT phases · illustrative timing';
    if (supportsSections && report.sectionAxis && report.sectionIndex != null)
      label.textContent += ' · ' + report.sectionAxis.toUpperCase() + ' index ' + report.sectionIndex;
    const slices = open && supportsSections ? scene.slices() : [];
    probe?.update(report, slices);
    if (!open || !supportsSections) return;
    if (enlarged && report.scanContext)
      label.textContent = brain
        ? 'MRI · 1 mm · automated contours'
        : (cine ? 'MRI' : 'CT') + (torso ? ' · teal contours · 1.5 mm' : ' · teal mask · illustrative speed');
    for (const slice of slices) {
      planes.get(slice.axis).slice = slice;
      const { axis, width, height, pixels, aspect, cross } = slice;
      const { canvas, button, text, name } = planes.get(axis);
      canvas.width = width;
      canvas.height = height;
      canvas.style.aspectRatio = String(aspect);
      canvas.style.setProperty('--ratio', aspect);
      const ctx = canvas.getContext('2d');
      ctx.putImageData(new ImageData(pixels, width, height), 0, 0);
      if (settings.voxel) drawProbe(canvas, slice, settings.originVoxel);
      button.classList.toggle('org-probing', !!settings.voxel);
      if (enlarged && axis === settings.axis) {
        if (lens) lens.update(slice, report.scanTexture || report.sectionCT);
        else {
          full.width = width;
          full.height = height;
          full.style.setProperty('--ratio', aspect);
          full.style.aspectRatio = String(aspect);
          full.getContext('2d').drawImage(canvas, 0, 0);
        }
        title.textContent =
          name +
          ' · ' +
          slice.index +
          (report.scanContext
            ? ' · ' +
              (brain
                ? 'Masked MRI'
                : cine
                  ? 'MRI crop'
                  : torso
                    ? 'Torso CT · cropped context'
                    : '3× subsampled CT context')
            : '');
      }
      if (cross && !settings.voxel) {
        ctx.strokeStyle = 'rgba(255,255,255,.78)';
        ctx.lineWidth = Math.max(1, Math.min(width, height) / 220);
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(width * cross[0], 0);
        ctx.lineTo(width * cross[0], height);
        ctx.moveTo(0, height * cross[1]);
        ctx.lineTo(width, height * cross[1]);
        ctx.stroke();
      }
      button.setAttribute('aria-pressed', String(axis === settings.axis));
      text.textContent = name + ' · ' + slice.index + (slice.voxels === 0 ? ' · No labels' : '');
    }
  }
  return {
    show,
    write(q) {
      if (settings.ct) q.set('ct', '1');
      else if (!settings.texture) q.set('color', 'parts');
      if (open) q.set(key, '1');
      if (enlarged) {
        q.set('enlarge', '1');
        lens?.write(q);
      }
      if (eye && optics.target !== 'track') q.set('target', optics.target);
    },
    report: () => ({
      studyPanel: open ? key : null,
      enlarged,
      ...(enlarged && lens ? lens.report() : {}),
      ...(eye
        ? {
            target: optics.target,
            irisPhoto: settings.texture && item.parts.some((p) => p.key === 'eye-iris'),
          }
        : {}),
    }),
  };
}
