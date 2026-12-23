import { el } from './ui.js';
import { icon } from './icons.js';
import { ruler } from './ruler.js';
import { phone, isFocused, focusView, detailsButton } from './shell.js';
const $ = (s) => document.querySelector(s);
const layerStudy = () => $('#labels').classList.contains('study');
export const closePanels = () => {
  document.body.removeAttribute('data-panel');
};
export function workspace(state, getBody, getTissue) {
  const panel = (side) => {
    if (document.body.dataset.panel === side) closePanels();
    else document.body.dataset.panel = side;
  };
  $('#open-tools').onclick = () => panel('left');
  $('#open-info').onclick = $('#selection').onclick = () => panel('right');
  for (const stage of document.querySelectorAll('.stage')) {
    stage.addEventListener('pointerdown', closePanels);
    stage.append(detailsButton(stage.parentNode.querySelector('.panel.right')));
  }
  for (const [action, key] of Object.entries({
    out: 'zoom-out',
    in: 'zoom-in',
    left: 'undo',
    right: 'redo',
    home: 'fit',
    expand: 'expand',
  }))
    $('#dock [data-action=' + action + ']').replaceChildren(icon(key));
  const tabs = (dissect) => {
    $('#cut-panel').hidden = !dissect;
    $('#system-panel').hidden = dissect;
    $('#layers').setAttribute('aria-pressed', !dissect);
    $('#dissect').setAttribute('aria-pressed', dissect);
  };
  $('#layers').onclick = () => tabs(false);
  $('#dissect').onclick = () => tabs(true);
  $('#clear-cut').onclick = () => {
    for (const [id, value] of [
      ['cut-axis', ''],
      ['cut', 50],
      ['explode', 0],
    ]) {
      const e = $('#' + id);
      e.value = value;
      e.dispatchEvent(new Event(id === 'cut-axis' ? 'change' : 'input'));
    }
    $('#autorotate').checked = false;
    getBody().setAutoRotate(false);
    $('#btn-all').click();
    $('#btn-reset').click();
  };
  $('#dock').onclick = (e) => {
    const b = getBody(),
      pressed = e.target.closest('[data-action]');
    if (!b?.catalog || !pressed) return;
    const key = pressed.dataset.action;
    if (key === 'in' || key === 'out') b.nudge(0, 0, key === 'in' ? 0.8 : 1.25);
    if (key === 'left' || key === 'right') b.nudge(key === 'left' ? -Math.PI / 6 : Math.PI / 6, 0);
    if (key === 'home') $('#btn-reset').click();
    if (key === 'study') {
      const active = layerStudy();
      pressed.setAttribute('aria-pressed', String(!active));
      $('#labels').classList.toggle('study', !active);
      $('#labels').hidden = false;
      $('#dock [data-action=labels]').setAttribute('aria-pressed', 'true');
      if (!active) {
        $('#btn-reset').click();
        $('#autorotate').checked = false;
        b.setAutoRotate(false);
        closePanels();
      }
      $('#labels').dataset.state = '';
      b.dirty = true;
    }
    if (key === 'labels') {
      const off = ($('#labels').hidden = !$('#labels').hidden);
      pressed.setAttribute('aria-pressed', !off);
      b.dirty = true;
      localStorage.setItem('atlas.labels', off ? 'off' : 'on');
    }
    if (key === 'expand') focusView(!isFocused());
  };
  // Keep controls and accessible keyboard activation working for dynamically built lists.
  const refresh = () => {
    const view = $('.view:not([hidden])');
    if (!view) return;
    const grid = !!view.querySelector('.grid-wrap:not([hidden])');
    $('#mobile-bar').hidden = grid;
    document.body.classList.toggle('grid-open', grid);
    // The name of the page stands in a side panel here, so a phone gets it as a spoken heading too.
    $('#mobile-title').textContent = document.title.split(' · ')[0];
    const caption = view.querySelector('.right .title')?.textContent.split(', donor')[0];
    $('#selection').textContent =
      caption ||
      { body: 'Whole body', tissue: 'Illustration', scan: 'Organ scan', molecule: 'Structure' }[state.level] ||
      '';
    view.querySelectorAll('.mol-list li, .legend li, .kids li, .crumbs a:not([href])').forEach((li) => {
      if (li.hasAttribute('tabindex')) return;
      li.tabIndex = 0;
      li.setAttribute('role', 'button');
      li.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          li.click();
        }
      };
    });
  };
  const observer = new MutationObserver(refresh);
  observer.observe($('main'), { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('atlas-frame', () => {
    const on = isFocused(),
      name = on ? 'Leave focus' : 'Focus the model';
    const b = $('#dock [data-action=expand]');
    b.setAttribute('aria-pressed', String(on));
    b.title = name + ' (F)';
    b.setAttribute('aria-label', name);
    b.replaceChildren(icon(on ? 'shrink' : 'expand'));
  });
  phone.onchange = () => {
    closePanels();
    getTissue()?.svg && getTissue().fit();
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.dataset.panel) {
      e.stopPropagation();
      closePanels();
    }
  });
  refresh();
}

// Project the actual visible mesh centers onto the front overview only.
// Omit crowded labels and all annotations during dissection or camera motion.
let measure;
export function landmarks(b) {
  const layer = $('#labels');
  measure ??= ruler($('#view-body .stage'));
  measure(
    b.canvas.clientHeight /
      (2 * Math.tan((b.camera.fov * Math.PI) / 360) * b.camera.position.distanceTo(b.controls.target)),
    b.catalog?.units === 'metre' && !b.explode,
  );
  if (layer.hidden) return;
  const cam = b.camera,
    forward = cam.position.clone().sub(b.controls.target).normalize();
  const overview =
    !b.isolated && !b.explode && !b.cutState && !b.tween && forward.z > 0.997 && !b.controls.autoRotate;
  layer.style.visibility = overview ? 'visible' : 'hidden';
  if (!overview) return;
  const w = b.canvas.clientWidth,
    h = b.canvas.clientHeight;
  const muscle = b.systems.get('muscular-system-trunk')?.state === 'on';
  const keys =
    b.sex === 'bp3d'
      ? muscle
        ? ['FMA13378', 'FMA49007', 'FMA22355', 'FMA38928', 'FMA22545']
        : b.systems.get('skeletal-system')?.state === 'off'
          ? ['FMA7370', 'FMA7333', 'FMA7148', 'FMA7197']
          : ['FMA52748', 'FMA13322', 'FMA23131', 'FMA7197', 'FMA24475', 'FMA24477']
      : ['trachea', 'femur_L', 'patella_R', 'tibia_L'].map(
          (k) => 'VH_' + (b.sex === 'male' ? 'M' : 'F') + '_' + k,
        );
  // The guided paths stand at the right, so a name ends before them.
  const guides = $('.onstage-guides'),
    taken = guides?.offsetWidth ? w - guides.offsetLeft + 20 : 0;
  const points = [];
  keys.forEach((key, i) => {
    const m = b.meshes.get(key);
    if (!m?.visible || !m.userData.pickable) return;
    const p = m.userData.center.clone().project(cam);
    const x = ((p.x + 1) * w) / 2,
      y = ((1 - p.y) * h) / 2,
      // A name stands on the side of its part, so no line crosses the body. Parts in the middle take turns.
      middle = Math.abs(x - w / 2) < w * 0.02,
      side = middle ? (i % 2 ? 'left' : 'right') : x < w / 2 ? 'left' : 'right';
    const base = w > 900 ? Math.max(w * 0.226, w / 2 - 335) : w * 0.04;
    const edge = side === 'right' ? Math.max(base, taken) : base;
    const gap = (side === 'left' ? x : w - x) - edge;
    if (
      gap < Math.max(104, b.catalog.nodes[key].l.length * (w < 630 ? 5.1 : 6.5) + 28) ||
      y < 40 ||
      y > h - 20 ||
      p.z > 1 ||
      p.z < -1 ||
      points.some((a) => a.side === side && Math.abs(a.y - y) < 40)
    )
      return;
    points.push({ side, y, key, x, gap, edge });
  });
  const signature = JSON.stringify(points);
  if (layer.dataset.state === signature) return;
  layer.dataset.state = signature;
  const study = layerStudy();
  layer.replaceChildren(
    ...points.map(({ side, y, key, gap, edge }, i) => {
      const label = b.catalog.nodes[key].l;
      const prompt = 'Reveal ' + (i + 1);
      const text = el('span', { text: study ? prompt : label });
      let shown = false;
      return el(
        'button',
        {
          class: 'landmark ' + side,
          style: 'top:' + y + 'px;' + side + ':' + edge + 'px;width:' + gap + 'px',
          onclick: () => {
            if (study) text.textContent = (shown = !shown) ? label : prompt;
            else location.hash = '#/body/' + b.sex + '/' + key;
          },
        },
        text,
        el('i'),
      );
    }),
  );
}

export function explore(box, catalog, data, sex) {
  const options = el('div', { class: 'routes' });
  const add = (title, note, href) =>
    options.append(el('a', { href }, el('b', { text: title }), el('small', { text: note })));
  add('Kidney sections', 'HiP-CT · separate donor', '#/scan');
  add(
    'Principal cell',
    'HRA · tissue illustration',
    '#/tissue/2d-ftu-kidney-cortical-collecting-duct/Cortical_Collecting_Duct_Principal_Cell',
  );
  add('Iron in hemoglobin', '4HHB · experimental structure', '#/molecule/4HHB/4431');
  const t = data.tissue.items.find((it) => it.id === '2d-ftu-kidney-nephron');
  const feature = el(
    'button',
    { class: 'feature', onclick: () => $('#btn-tour').click() },
    el('img', { alt: '', src: '../data/previews/' + t.id + '.webp' }),
    el('span', {}, el('b', { text: 'Inside the kidney' }), el('small', { text: 'Guided tour  →' })),
  );
  const count = Object.values(catalog.nodes).filter((n) => n.t).length;
  box.append(
    el('div', { class: 'title', text: 'Whole body' }),
    el('div', {
      class: 'idline',
      text:
        (sex === 'bp3d' ? 'BodyParts3D 3.0' : 'HRA ' + data.tissue.release + ' · ' + sex + ' donor') +
        '  ·  ' +
        count +
        ' shapes',
    }),
    el('p', {
      class: 'info-empty',
      text: 'Select a structure to inspect it. Drag to rotate and scroll or pinch to zoom.',
    }),
    feature,
    el('small', { class: 'credit', text: 'Nephron illustration · HuBMAP HRA · CC BY 4.0' }),
    el('h3', { text: 'Explore by scale' }),
    options,
  );
}
