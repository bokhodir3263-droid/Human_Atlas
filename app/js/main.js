import {pairing, follow} from './viewer-bridge.js';
import {relatedViews,setupStudio, extraLevels, showStudio, describeBody} from './studio.js';
import {kidneyExplorer} from './cells.js';
import { bindSearch } from './search.js';
import { setPageLink } from './navigation.js';
import { workspace, landmarks, explore, closePanels } from './workspace.js';
import { openControls, settleDetails, focusView } from './shell.js';
// Human Atlas: routing, body level UI, search, guided journey.
import { BodyView } from './body.js';
import { TissueView, shortTitle } from './tissue.js';
import { MoleculeView } from './molecule.js';
import { ScanView } from './scan.js';
import { el, esc, termLink, defBlock, doiLink, evidence, pageHead } from './ui.js';
import { steadyFetch } from './steady-fetch.mjs';

const DATA = new URL('../../data/', import.meta.url).href;
const $ = (s) => document.querySelector(s);
const getJson = async (f) => { const r = await steadyFetch(DATA + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); };

const SYSTEM_COLORS = { integumentary: '#e8b796', nervous: '#f4d35e', muscular: '#c0392b', reproductive: '#d291bc', digestive: '#c98b5e', urinary: '#e0a030', circulatory: '#e74c3c', respiratory: '#7fb3d5', lymphatic: '#58d68d', skeletal: '#ecf0f1' };
const sysInfo = (id) => catalog?.systems.find((s) => s.id === id);
const sysColor = (id) => sysInfo(id)?.color || SYSTEM_COLORS[Object.keys(SYSTEM_COLORS).find((k) => id.includes(k))] || '#888';
const sysName = (id) => sysInfo(id)?.label || id.replace(/-/g, ' ');
const BODIES = ['male', 'female', 'bp3d']; // bp3d: the BodyParts3D model, a separate body
const isBp3d = () => catalog?.model === 'bodyparts3d';
const pretty = (name) => name.replace(/^(VH|Allen|NIH)_[MF]_/i, '').replace(/_/g, ' ').trim();

const data = { bodies: {} };
const state = { sex: BODIES.includes(localStorage.getItem('atlas.sex')) ? localStorage.getItem('atlas.sex') : 'bp3d', systems: { 'integumentary-system': 'ghost' }, selected: null, level: null };
let body, tissue, molecule, scan, catalog, bodyLoad;
const indexes = {};
let revision=0;

const tooltip = $('#tooltip');
const label = (name) => { const n = catalog?.nodes[name]; return n?.l || pretty(name); };
// several parts can carry the same HRA label (left and right, for example): add the model's own part name
const labelCounts = new WeakMap();
function shared(name) {
  let m = labelCounts.get(catalog);
  if (!m) { m = new Map(); for (const v of Object.values(catalog.nodes)) if (v.l) m.set(v.l, (m.get(v.l) || 0) + 1); labelCounts.set(catalog, m); }
  const l = catalog.nodes[name]?.l; return l && m.get(l) > 1;
}
const labelFull = (name) => (shared(name) ? `${label(name)} (${pretty(name)})` : label(name));

// ---------------------------------------------------------------- body level
async function ensureBody(node) {
  if (!body) {
    body = new BodyView($('#body-canvas'), {
      onRender: landmarks,
      onHover: (name, x, y) => {
        if($('#labels').classList.contains('study')) {tooltip.hidden=true;return;}
        if (!name) { tooltip.hidden = true; return; }
        const n = catalog.nodes[name];
        tooltip.innerHTML = `${esc(labelFull(name))}<small>${esc(n?.o || 'no ontology id')}</small>`;
        tooltip.style.left = x + 14 + 'px'; tooltip.style.top = y + 14 + 'px'; tooltip.hidden = false;
      },
      onSelect: (name) => select(name, { fly: false }),
      onView: () => { clearTimeout(viewTimer); viewTimer = setTimeout(saveView, 250); },
      onProgress: (k, id) => { $('#body-loading .bar i').style.width = Math.round(k * 100) + '%'; document.querySelector(`#systems li[data-id="${id}"]`)?.classList.remove('loading'); },
    });
  }
  body.active = true;
  if (body.requested !== state.sex) {
    body.requested = state.sex;
    bodyLoad = loadSex(state.sex,node);
  }
  await bodyLoad;
}

async function loadSex(sex,node) {
  const preview=$('#preview');
  preview.src=DATA+'previews/'+sex+'.webp';preview.hidden=false;
  $('#stage-caption').textContent=sex==='bp3d'?'BodyParts3D · CC BY-SA 2.1 JP':'HuBMAP HRA · '+sex+' · CC BY 4.0';
  $('#body-loading span').textContent='Loading 3D model…';
  $('#body-loading').hidden=false;
  state.sex = sex; localStorage.setItem('atlas.sex', sex); state.selected = null;
  document.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.sex === sex));
  const next = await indexes[sex];
  if(body.requested!==sex)return;
  catalog=next; catalog.detail=data.detail?.systems;
  body.sex = sex;
  renderSystems(); renderInfo(null); updateBadge();
  $('#body-loading').hidden = false; $('#body-loading .bar i').style.width = '0%';
  const states = {}; for (const s of catalog.systems) states[s.id] = stateOf(s.id);
  try {
    const loading = body.load(catalog, DATA, states, node && catalog.nodes[node] ? systemOf(node) : null); updateBadge(); // load() drops the old body's isolation at once
    const ok = await loading;
    if (ok) { preview.hidden=true; $('#body-loading').hidden = true; body.setExplode($('#explode').value / 100); body.resetView(0); }
  } catch (e) {
    if (body.requested!==sex) return;
    $('#body-loading span').textContent = 'A model file could not be loaded: ' + e.message;
  }
}
// A lazy catalog keeps its own on/off choices and starts from the defaults its catalog gives.
const sysKey = (id) => (catalog?.lazy ? `${catalog.sex}:${id}` : id);
const stateOf = (id) => state.systems[sysKey(id)] || (catalog?.lazy ? sysInfo(id)?.default || 'on' : id.includes('integumentary') ? state.systems['integumentary-system'] || 'ghost' : 'on');
let renderFrame=0;
function scheduleSystems(){
  if(renderFrame)return;
  renderFrame=requestAnimationFrame(()=>{renderFrame=0;renderSystems()});
}
function setSystem(id, v) {
  state.systems[sysKey(id)]=v;
  scheduleSystems();
  return body.setSystemState(id,v).then(scheduleSystems).catch(()=>{
    if(!body?.systems.has(id))return;
    state.systems[sysKey(id)]='off';
    body.setSystemState(id,'off');scheduleSystems();
    const badge=$('#body-badge');badge.hidden=false;
    badge.textContent='Could not load '+sysName(id)+'. Select the layer to try again.';
  });
}

function renderSystems() {
  const ul = $('#systems'); ul.replaceChildren();
  for (const s of catalog.systems) {
    const st = stateOf(s.id);
    const seen = st !== 'off', name = sysName(s.id);
    ul.append(el('li', { 'data-id': s.id, class: body.systems.get(s.id)?.loaded ? '' : catalog.lazy && !seen ? 'idle' : 'loading', title: catalog.lazy && !body.systems.get(s.id)?.loaded ? 'Loads when first shown' : '' },
      el('input', { type: 'checkbox', checked: seen, 'aria-label': 'Show ' + name, title: seen ? 'Shown. Click to hide' : 'Hidden. Click to show', onchange: (e) => setSystem(s.id, e.target.checked ? 'on' : 'off') }),
      el('span', { class: 'dot', style: `background:${sysColor(s.id)}` }),
      el('button', { class: 'name', text: name, title: 'Inspect this system', onclick: () => {closePanels();select(s.node, { fly: true });} }),
      el('button', { class: 'faded', text: 'Faded', 'aria-label': 'Fade ' + name, 'aria-pressed': String(st === 'ghost'), title: st === 'ghost' ? 'Make it solid' : 'Make it see-through', onclick: () => setSystem(s.id, st === 'ghost' ? 'on' : 'ghost') })));
  }
}

function pathOf(name) { const out = []; let n = name; while (n && catalog.nodes[n]) { out.unshift(n); n = catalog.nodes[n].p; } return out; }
function systemOf(name) { const p = pathOf(name); return catalog.systems.find((s) => s.node === p[1])?.id; }
function tissuesFor(name) { const ids = new Set(pathOf(name).map((n) => catalog.nodes[n].o).filter(Boolean)); return data.tissue.items.filter((t) => ids.has(t.organId)); }

// The address always names the sex and the selected part, and each history entry keeps the exact camera
// and the isolated part, so a link reopens the same structure and Back returns to the same view.
let viewTimer = 0;
function bodyHash(name=state.selected) {
  const base='#/body/'+state.sex+(name?'/'+encodeURIComponent(name):'');
  if(!body || body.sex!==state.sex)return base;
  const axis=$('#cut-axis').value, spread=+$('#explode').value;
  const iso=body.isolated===name?'':body.isolated || (name ? '-' : '');
  if(!axis && !spread && !iso)return base;
  return base+'/~'+[spread,axis,$('#cut').value,encodeURIComponent(iso)].join(',');
}
const viewState = () => (body?.meshes.size ? { cam: body.getView(), iso: body.isolated || null } : null);
function saveView() {
  if (body?.sex!==state.sex || $('#preview').hidden===false || state.level !== 'body' || !body?.meshes.size || body.tween || !location.hash.startsWith('#/body')) return;
  // a camera written in the address stays there only while the view still matches it
  const cur = body.getView(), cam = parseCam(location.hash.split('/').find((p) => p.startsWith('@')));
  const keep = cam && cam.every((n, i) => Math.abs(n - cur[i]) < 2e-3);
  history.replaceState(viewState(), '', bodyHash() + (keep ? '/@' + cam.join(',') : ''));
  setPageLink('body', bodyHash());
}
function parseCam(s) {
  if (!s || s[0] !== '@') return null;
  const v = s.slice(1).split(',').map(Number);
  return v.length === 6 && v.every((n) => Number.isFinite(n) && Math.abs(n) < 50) ? v : null;
}

function select(name, { fly = true, record = 'push' } = {}) {
  if (!body || !catalog) return;
  if (name && !Object.hasOwn(catalog.nodes,name)) name = null;
  const before = viewState();
  state.selected = name; body.setSelected(name);
  if (name) {
    const sid = systemOf(name);
    if (sid && stateOf(sid) === 'off') {
      const ready = setSystem(sid, 'on');
      // a group that is fetched on demand: select again once its shapes exist
      if (!body.systems.get(sid)?.loaded) ready.then(() => { if (state.selected === name && body.systems.get(sid)?.loaded) select(name, { fly, record: false }); });
    }
    // reached by search, link or list: most parts lie under others, so isolate the entire subtree and fly there
    if (fly) { body.isolate(name === catalog.root ? null : name); body.focus(name); }
    else if (body.isolated && !pathOf(name).includes(body.isolated)) body.isolate(null);
  } else body.isolate(null);
  renderInfo(name); updateBadge();
  setPageLink('body', bodyHash());
  if (state.level !== 'body' || !record) return;
  const h = bodyHash();
  if (record === 'push' && h !== location.hash) { history.replaceState(before, '', location.hash); history.pushState(viewState(), '', h); }
  else history.replaceState(viewState(), '', h);
}

// Apply what an address or a history entry says: part, and when given, the exact camera and isolation.
function applyBody(node, view, iso) {
  if (node && !Object.hasOwn(catalog.nodes,node)) node = null;
  if (!view && iso===undefined) return select(node, { fly: !!node, record: false });
  select(node, { fly: false, record: false });
  const i = iso === undefined ? (node && node !== catalog.root ? node : null) : (iso && catalog.nodes[iso] ? iso : null);
  body.isolate(i); if(view)body.setView(view, 500);else if(i)body.focus(i); renderInfo(state.selected); updateBadge();
}

async function copyViewLink() {
  if (!body?.meshes.size) return;
  const h = bodyHash() + '/@' + body.getView().join(',');
  history.replaceState(viewState(), '', h);
  let msg = 'The address bar now holds a link to exactly this view';
  try { await navigator.clipboard.writeText(location.href); msg = 'Link to exactly this view copied'; } catch { /* no clipboard permission: the address bar has it */ }
  const b = $('#body-badge'); b.hidden = false; b.textContent = msg; setTimeout(updateBadge, 2600);
}

function renderInfo(name) {
  const box = $('#info'); box.replaceChildren(el('button',{class:'dismiss',text:'×','aria-label':'Close inspector',onclick:closePanels})); box.scrollTop=0;
  describeBody(catalog,name?labelFull(name):null);
  if(state.level==='body') settleDetails(name && !document.body.dataset.guide);
  if(!name && document.body.dataset.panel==='right') closePanels();
  if (!name) {
    const page = unitedPage();
    explore(box,catalog,data,state.sex);
    if (isBp3d()) box.append(el('div', { class: 'note', text: 'A separate body. It is not one of the two HuBMAP donors and is not aligned with them, so nothing here is matched to their parts or to the tissue drawings. The muscles and the skin are hidden at first and load when you switch them on.' }), bp3dBlock());
    else if (page) box.append(sourceBlock(page, null));
    return;
  }
  const n = catalog.nodes[name]; const path = pathOf(name);
  const crumbs = el('div', { class: 'crumbs' });
  path.slice(0, -1).forEach((p, i) => { if (i) crumbs.append(el('span', { text: '›' })); crumbs.append(el('a', { text: label(p), onclick: () => (i === 0 ? select(null) : select(p)) })); });
  const meshes = body.descendants(name);
  box.append(crumbs, el('div', { class: 'title' + (n.l ? '' : ' raw'), text: label(name) }),
    el('div', { class: 'idline', html: `${termLink(n.o)} · model part <code>${esc(name)}</code> · ${meshes.length > 1 ? meshes.length + ' parts' : '1 part'}` }));
  box.append(isBp3d() ? evidence('model', `BodyParts3D ${catalog.source.version}, a whole-body model by the Database Center for Life Science, Japan.`, 'A separate body: not one of the two HuBMAP donors, and not aligned with them.')
    : evidence('model', `One ${state.sex} donor of the Visible Human Project, from the HuBMAP Human Reference Atlas ${data.tissue.release}.`));
  const overview = meshes.some(m=>m.userData.overview);
  if(overview){
    const sys = systemOf(name);
    const line = el('div',{class:'note',text:sys?'Loading original geometry for this system…':'Simplified overview · measurements unavailable.'});
    box.append(line);
    if(sys){
      const model=catalog;
      body.refine(sys).then(()=>{
        if(model===catalog && state.selected===name && line.isConnected && !body.systems.get(sys)?.overview){
          const y=box.scrollTop,wasOpen=document.body.dataset.panel;
          renderInfo(name);box.scrollTop=y;if(!wasOpen)closePanels();
        }
      }).catch(()=>{line.textContent='Original unavailable. Showing simplified navigation geometry.'});
    }
  }
  const bx = catalog.units === 'metre' && !body.explode && !overview && meshes.length ? body.boxOf(name) : null;
  if (bx) { const mm = ['x', 'y', 'z'].map((k) => { const v = (bx.max[k] - bx.min[k]) * 1000; return v < 10 ? v.toFixed(1) : v.toFixed(0); });
    box.append(el('div', { class: 'idline', text: `Box around ${meshes.length > 1 ? 'all its ' + meshes.length + ' parts together' : 'it'} in this model: ${mm[0]} × ${mm[1]} × ${mm[2]} mm (model x, height, model z). Measured on this one model; not a typical size.` })); }
  if (!n.l) box.append(el('div', { class: 'note', text: 'The HRA table has no label for this part. The name shown is the part\'s name in the 3D model file.' }));
  box.append(defBlock(n.o, data.terms[n.o], n.l, isBp3d() ? 'BodyParts3D' : undefined));
  if (isBp3d() && n.m) {
    const facts = [];
    if (n.c?.length) facts.push(`BodyParts3D lists it as part of: ${n.c.join('; ')}.`);
    if (n.s) facts.push(`Its table puts this part under several systems: ${n.s.join(', ')}.`);
    if (n.r) facts.push(n.r.length ? `Its table puts this muscle under several body regions: ${n.r.join(', ')}.` : 'Its table puts this muscle under no body region.');
    if (!n.o) facts.push('The id is BodyParts3D\'s own, not an ontology id.');
    if (facts.length) box.append(el('div', { class: 'note', text: facts.join(' ') }));
  }
  const isolated = body.isolated === name;
  const actions = el('div', { class: 'actions' },
    el('button', { class: 'btn small accent', text: 'Zoom to it', onclick: () => body.focus(name) }),
    el('button', { class: 'btn small', text: isolated ? 'Show all' : 'Show only this', onclick: () => { body.isolate(isolated ? null : name); if (!isolated) body.focus(name); renderInfo(name); updateBadge(); saveView(); } }),
    el('button', { class: 'btn small', text: 'Hide', title: 'Hide this part to see what is under it', onclick: () => { body.hide(name); select(null); } }));
  if (path.length > 2) actions.append(el('button', { class: 'btn small', text: 'Up one level', onclick: () => select(n.p) }));
  const elsewhere = el('div', { class: 'elsewhere' });
  elsewhere.append(el('a', { class: 'btn small', href: '#/organ/' + state.sex + '/' + encodeURIComponent(name), text: 'Open alone' }));
  if (!isBp3d() && data.scans) for (const sc of data.scans.scans.filter((x) => x.organId === n.o && !x.within).slice(0, 1)) elsewhere.append(el('a', { class: 'btn small', href: `#/scan/${sc.id}`, title: `A measured scan of another person's ${sc.organ} (donor ${sc.donor.id}). Different specimen, same anatomy: linked by the organ only.`, text: `Measured scan: ${sc.organ} of another donor` }));
  for (const t of tissuesFor(name)) elsewhere.append(el('a', { class: 'btn small', href: `#/tissue/${t.id}`, title: `Illustration of typical tissue, linked by the organ id ${t.organId} only. Not made from this donor.`, text: `Tissue drawing: ${shortTitle(t).replace(/ for .*/, '')}` }));
  relatedViews(elsewhere, n, name);
  // Links leave this page, so they stand apart from the tools of the part.
  crumbs.nextElementSibling.after(actions, el('details', { class: 'more' }, el('summary', { text: 'See it on other pages' }), elsewhere));
  const kids = body.children(name);
  if (kids.length) {
    const ul = el('ul', { class: 'kids' });
    for (const k of kids) ul.append(el('li', { text: labelFull(k), onclick: () => select(k), onmouseenter: () => { body.hovered = k; body.refresh(); }, onmouseleave: () => { body.hovered = null; body.refresh(); } }));
    box.append(el('h3', { text: `Contains ${kids.length}` }), ul);
  }
  const own = n.g && data.organs[n.g]; const page = own || unitedPage();
  if (isBp3d()) box.append(bp3dBlock());
  else if (page) box.append(sourceBlock(page, own ? null : n.g));
}

const unitedPage = () => data.organs[`3d-vh-${state.sex === 'male' ? 'm' : 'f'}-united`];

// Source and license of the BodyParts3D body, with the cautions its own release note gives.
function bp3dBlock() {
  const s = catalog.source; const src = el('div', { class: 'src' }); const dl = el('dl');
  const row = (k, v) => { if (v) dl.append(el('dt', { text: k }), el('dd', { text: v })); };
  row('Version', s.version); row('Mesh set', s.set); row('License', s.license + ' (share-alike)'); row('Credit', s.credit);
  src.append(el('b', { text: 'BodyParts3D' }), dl,
    el('small', { text: `Read from a copy at ${s.copy.repository.replace('https://', '')}, where the meshes were converted from OBJ to STL. Original geometry compressed. Navigation meshes simplified. Colours are chosen by this atlas; the files carry none.` }),
    el('details', { class: 'more' }, el('summary', { text: 'Cautions from the source' }), el('p', { text: 'The BodyParts3D release note says that organs might overlap or leave unnecessary spaces, that tube-shaped organs such as vessels and the trachea are made as solids, and that the part-of relations between its parts were generated semi-automatically.' })));
  return src;
}

function sourceBlock(page, missingFile) {
  const src = el('div', { class: 'src' }); const dl = el('dl');
  const row = (k, v, html) => { if (v) dl.append(el('dt', { text: k }), el('dd', html ? { html: v } : { text: v })); };
  row('Creators', page.creators); row('Reviewers', page.reviewers); row('Date', page.date); row('License', page.license); row('DOI', doiLink(page.doi), true);
  src.append(el('b', { text: page.title || 'HuBMAP 3D reference object' }), dl,
    el('small', { text: `Source: HuBMAP Human Reference Atlas ${data.tissue.release}.${missingFile ? ' This part belongs to the organ file "' + missingFile + '", which has no object of its own in the release; the whole-body model is credited instead.' : ''} Original geometry compressed. Navigation meshes simplified.` }));
  if (page.description) src.append(el('details', { class: 'more' }, el('summary', { text: 'Description by the authors' }), el('p', { text: page.description })));
  return src;
}

function updateBadge() {
  const b = $('#body-badge'); const parts = [];
  if (body?.explode > 0) parts.push('Pulled apart: positions are not anatomical');
  if (body?.isolated) parts.push('Only ' + label(body.isolated));
  if (body?.hidden.size) parts.push(body.hidden.size + ' hidden');
  if (body?.cutState) parts.push('Cut open: parts beyond the plane are not drawn');
  b.hidden = !parts.length; b.textContent = parts.join(' · ');
}

function applyCut() {
  const axis = $('#cut-axis').value; $('#cut').disabled = !axis;
  if (body) { body.setCut(axis, $('#cut').value / 100); updateBadge(); }
}

function bindBodyControls() {
  document.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => { if (b.dataset.sex !== state.sex) location.hash = `#/body/${b.dataset.sex}`; }));
  $('#btn-all').addEventListener('click', () => { if(!body?.catalog)return;body.showAll(); for (const s of catalog.systems) setSystem(s.id, catalog.lazy ? s.default : s.id.includes('integumentary') ? 'ghost' : 'on'); renderSystems(); if (state.selected) renderInfo(state.selected); updateBadge(); });
  $('#btn-reset').addEventListener('click', () => { select(null); if(body?.bodyBox)body.resetView(); });
  $('#btn-link').addEventListener('click', copyViewLink);
  $('#explode').addEventListener('input', (e) => {
    $('#explode-out').textContent=e.target.value+'%';
    if(!body?.catalog)return;
    body.setExplode(e.target.value / 100);
    if(body.isolated)body.focus(body.isolated,0);
    updateBadge();saveView();describeBody(catalog,state.selected?labelFull(state.selected):null);
  });
  $('#autorotate').addEventListener('change', (e) => body.setAutoRotate(e.target.checked));
  const changeCut=()=>{applyCut();saveView()};
  $('#cut-axis').addEventListener('change', changeCut); $('#cut').addEventListener('input', changeCut);
  window.addEventListener('keydown', (e) => {
    if ($('dialog[open]') || e.target.matches('input, textarea, select') || state.level !== 'body' || !body) return;
    if (e.target === $('#body-canvas')) { // keyboard turning and zooming while the model has focus
      const turn = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
      if (turn) { e.preventDefault(); body.nudge(turn[0], turn[1]); return; }
      if (e.key === '+' || e.key === '=') { body.nudge(0, 0, 0.85); return; } if (e.key === '-') { body.nudge(0, 0, 1.18); return; }
    }
    if (e.key === 'Escape' && !document.body.dataset.guide && !e.cancelBubble) { if (body.isolated) { body.isolate(null); updateBadge(); if (state.selected) renderInfo(state.selected); } else select(null, { fly: false }); }
    if (e.key === 'f' && state.selected) body.focus(state.selected);
    if (e.key === 'h' && state.selected) { body.hide(state.selected); select(null); }
  });
}

// ---------------------------------------------------------------- cell level
function renderCells() {
  const box = $('#cell-content'); if (box.childElementCount) return;
  box.append(pageHead('Cells', 'A measured cell in 3D, kidney cell types with their markers, and every cell type drawn in this atlas.'));
  if (data.field) box.append(el('section', { class: 'lead-card' },
    el('div', {}, el('h2', { text: 'Inside a human cell' }),
      el('p', { text: 'A measured 3D region of a cultured HeLa cell with labeled organelles. It is a separate sample from the body models and tissue slides.' }),
      el('small', { class: 'hint', text: 'Janelia COSEM · jrc_hela-2 and de Boer et al. (2020) · CC BY 4.0' })),
    el('div', { class: 'tools' }, el('a', { class: 'btn accent', href: '#/microscope/em/mito', text: 'Mitochondria' }), el('a', { class: 'btn', href: '#/microscope/em/er', text: 'Endoplasmic reticulum' }), el('a', { class: 'btn', href: '#/microscope/islet', text: 'Islet micrographs' }))));
  if(data.markers) box.append(kidneyExplorer(data));
  box.append(el('h2', { class: 'section-title', text: 'More cell libraries' }), el('p', { class: 'lead', text: 'Larger collections of human cell data on their own sites.' }));
  box.append(evidence('library', 'External resources. Each source describes its own preparations.', 'Relation to the other levels: none recorded. These cells come from cell lines and from donors other than the body shown here, and no source used here ties them to a tissue drawing.'));
  const cards = el('div', { class: 'cards' });
  for (const c of data.cells.items) cards.append(el('div', { class: 'card static' },
    el('span', { class: 'k', text: c.by }), el('span', { class: 't', text: c.name }),
    el('span', { text: c.what }), el('span', { class: 'm', text: 'How it was made: ' + c.how }), el('span', { class: 'm', text: 'License: ' + c.license }),
    el('span', { class: 'links' }, ...c.links.map((l) => el('a', { class: 'btn small', href: l.url, target: '_blank', rel: 'noopener', text: l.label + ' ↗' })))));
  box.append(cards, el('h2', { class: 'section-title', text: 'Cell types in the atlas' }),
    el('p', { class: 'lead', text: 'Illustrated cell types with a Cell Ontology definition. Pick one to see where it sits in the tissue.' }),
    evidence('ontology', 'Names and definitions from the Cell Ontology. They describe a cell type in general, not a measured cell.', 'Relation to the tissue level: the link from a cell type to a drawing is the one given in the HRA table for that drawing.'));
  const seen = new Map();
  for (const t of data.tissue.items) for (const c of t.cells) if (c.type !== 'AS' && c.id && data.terms[c.id]?.d && !seen.has(c.id)) seen.set(c.id, { c, t });
  const list = el('div', { class: 'cards' });
  for (const { c, t } of [...seen.values()].sort((a, b) => a.c.label.localeCompare(b.c.label))) list.append(el('a', { class: 'card', href: `#/tissue/${t.id}/${encodeURIComponent(c.group)}` },
    el('span', { class: 'k', text: c.id }), el('span', { class: 't', text: c.label }), el('span', { class: 'm', text: data.terms[c.id].d }), el('span', { class: 'm', text: 'Shown in: ' + shortTitle(t) })));
  box.append(list);
}

// ---------------------------------------------------------------- search
// ---------------------------------------------------------------- guided journey
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const firstPara = (s) => (s || '').split(/\n\s*\n/)[0];
const tourSteps = [
  // the journey runs on a HuBMAP donor: only those parts carry the ids that lead to a tissue drawing
  async () => { location.hash = state.sex === 'bp3d' ? '#/body/male' : '#/body'; await routed(); body.showAll(); body.isolate(null); select(null, { fly: false, record: 'replace' }); body.resetView(1400); body.setAutoRotate(document.body.dataset.still!=='true');
    const page = unitedPage();
    return { title: catalog.nodes[catalog.root]?.l || 'Whole body', body: page?.description, src: 'HuBMAP Human Reference Atlas · ' + (page?.license || ''), rel: 'Reference 3D model of one donor.' }; },
  async () => { location.hash = '#/body'; await routed(); body.setAutoRotate(false); const s = catalog.systems.find((x) => x.id === 'urinary-system'); if (!s) return null;
    select(s.node, { fly: false, record: 'replace' }); body.isolate(s.node); body.focus(s.node, 1500); renderInfo(s.node); updateBadge(); const n = catalog.nodes[s.node];
    return { title: n.l || sysName(s.id), body: data.terms[n.o]?.d, src: 'Definition: Uberon (written for many species) · ' + (n.o || ''), rel: 'Same donor, same model: a part of the body above.' }; },
  async () => { location.hash = '#/body'; await routed(); const name = Object.keys(catalog.nodes).find((k) => catalog.nodes[k].o === 'UBERON:0002113'); if (!name) return null;
    select(name, { fly: false, record: 'replace' }); body.isolate(name); body.focus(name, 1500); renderInfo(name); updateBadge(); const n = catalog.nodes[name];
    return { title: n.l, body: data.terms[n.o]?.d, src: 'Definition: Uberon (written for many species) · ' + n.o, rel: 'Same donor, same model: a part of the system above.' }; },
];
// Without the scan, marker and journey catalogs the route stops at the tissue drawing, as before.
const shortEnd = [
  async () => { const t = data.tissue.items.find((x) => x.id === '2d-ftu-kidney-nephron'); if (!t) return null; location.hash = `#/tissue/${t.id}`;
    return { title: shortTitle(t), body: firstPara(t.description), src: `HuBMAP 2D reference library · ${t.creators || ''} · ${t.license || ''}`, rel: `Illustration. Linked to the kidney above only by the organ id ${t.organId}. It is a drawing of typical tissue, not made from that donor.` }; },
  async () => ({ title: 'The linked route ends here',
    body: 'The atlas holds no measured kidney cell and no molecule that its sources tie to this tissue, so the journey stops here instead of guessing.',
    src: 'What a complete route would need is listed in research/further-research.md',
    links: [['Cell libraries, not linked to this tissue', '#/cell'], ['Molecule examples, not linked to this tissue', '#/molecule']] }),
];
// The longer route: every step after the body is tied to the one before by a transition in catalog/journey.json.
// The caption repeats that transition's relationship label and basis, so no step reads as the same object as the last
// unless the sources say it is the same specimen.
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function evidenceOf(stepId) {
  const t = data.journey.transitions.find((x) => x.to === stepId); if (!t) return {};
  return { rel: `${upper(t.relationship)}. ${t.basis}`, src: `${t.source} · ${t.sourceVersion}`, links: [['Source record ↗', t.record, true]] };
}
const scanStep = (stepId) => async () => { const st = data.journey.steps.find((x) => x.id === stepId), it = data.scans.scans.find((x) => x.id === st.scanId); if (!it) return null;
  location.hash = `#/scan/${it.id}`; await routed();
  return { title: it.title, body: `${it.dataset.replace(/\.?$/, '.')} Donor ${it.donor.id}: ${it.donor.age}, ${it.donor.sex}. ${it.method}.`, ...evidenceOf(stepId) }; };
const longEnd = [
  scanStep('scan-whole'), scanStep('scan-10um'), scanStep('scan-2.5um'),
  async () => { const st = data.journey.steps.find((x) => x.id === 'drawing'), t = data.tissue.items.find((x) => x.id === st.tissueId); if (!t) return null; location.hash = `#/tissue/${t.id}`; await routed();
    return { title: shortTitle(t), body: firstPara(t.description), ...evidenceOf('drawing') }; },
  async () => { const st = data.journey.steps.find((x) => x.id === 'cell'), t = data.tissue.items.find((x) => x.id === st.tissueId), c = t?.cells.find((x) => x.group === st.group); if (!c) return null;
    location.hash = `#/tissue/${t.id}/${encodeURIComponent(c.group)}`; await routed();
    return { title: c.label, body: data.terms[c.id]?.d, ...evidenceOf('cell') }; },
  async () => { const st = data.journey.steps.find((x) => x.id === 'molecule'), it = data.molecules.items.find((x) => x.id === st.moleculeId); if (!it) return null;
    location.hash = `#/molecule/${it.id}`;
    return { ...evidenceOf('molecule'), links: it.id==='4NEF' ? [['Inspect atom · ASN 68 Cα', '#/molecule/4NEF/494'],...evidenceOf('molecule').links] : [], title: `${it.name}, PDB ${it.id}`, body: `${it.title}. ${it.method}, ${it.resolution}. ${it.caveat || ''}` }; },
  async () => ({ title: 'The journey ends here',
    body: 'Each step was real data or a reviewed drawing, but the steps are not one specimen, and nobody has reviewed the links. Still missing: ' + data.journey.missing.join(' '),
    src: 'Every step, link and source is recorded in data/catalog/journey.json. Open points: research/further-research.md',
    links: [['Cell libraries, a separate collection', '#/cell'], ['All steps and sources ↗', new URL('catalog/journey.json', DATA).href, true]] }),
];
const tourList = () => [...tourSteps, ...(data.journey && data.scans && data.markers ? longEnd : shortEnd)];
let tourAt = -1, routeDone = Promise.resolve();
const routed = async () => { await wait(30); await routeDone; };
async function tourGo(i) {
  const steps = tourList();
  if (i < 0 || i >= steps.length) return tourEnd();
  const back = i < tourAt; tourAt = i; $('#tour').hidden = false;
  $('#tour-next').disabled=true;
  const cap = await steps[i]();
  if(tourAt===i)$('#tour-next').disabled=false;
  if (tourAt !== i) return;
  if (!cap) return tourGo(back ? i - 1 : i + 1);
  $('#tour-step').textContent = `Step ${i + 1} of ${steps.length}`;
  $('#tour-trail').replaceChildren(...steps.map((_, k) => el('button', { class: k === i ? 'on' : k < i ? 'done' : '', 'aria-label': `Go to step ${k + 1}`, 'aria-current': k === i ? 'step' : null, text: String(k + 1), onclick: () => tourGo(k) })));
  $('#tour-title').textContent = cap.title || ''; $('#tour-body').textContent = cap.body || 'The source gives no description for this step.'; $('#tour-src').textContent = cap.src || ''; $('#tour-rel').textContent = cap.rel || ''; $('#tour-rel').hidden = !cap.rel;
  $('#tour-links').replaceChildren(...(cap.links || []).map(([t, h, ext]) => (ext ? el('a', { class: 'btn small', href: h, target: '_blank', rel: 'noopener', text: t }) : el('a', { class: 'btn small', href: h, text: t, onclick: () => tourEnd() }))));
  $('#tour-prev').disabled = i === 0; $('#tour-next').textContent = i === steps.length - 1 ? 'Finish' : 'Next';
}
function tourEnd() { tourAt = -1; $('#tour').hidden = true; if (body) { body.setAutoRotate($('#autorotate').checked); } }

// ---------------------------------------------------------------- sources dialog
async function showSources() {
  const box = $('#sources-body');
  if (!box.childElementCount) {
    let rows = '';
    try { const s = await (await steadyFetch(new URL('../../research/sources.json', import.meta.url))).json();
      for (const x of s.sources.filter((y) => y.used_in_atlas !== 'no')) rows += `<tr><td><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a></td><td>${esc(x.license)}</td><td>${esc({ bundled: 'in this atlas', live: 'loaded live', link: 'linked' }[x.used_in_atlas] || '')}</td></tr>`;
    } catch { rows = '<tr><td colspan="3">The source list could not be loaded.</td></tr>'; }
    box.innerHTML = `<p>Models and study records are credited below. Regional study notes and lesion maps are unreviewed. See the in-view credits for the original viewer, modified source and limitations.</p>
      <table><tr><th>Source</th><th>License</th><th>Use</th></tr>${rows}</table>
      <p>Full credits: <a href="../ATTRIBUTION.md" target="_blank">ATTRIBUTION.md</a>. What was changed in each file: <a href="../data/PROVENANCE.md" target="_blank">data/PROVENANCE.md</a>. Open points: <a href="../research/further-research.md" target="_blank">research/further-research.md</a>.</p>
      <p>HuBMAP references, BodyParts3D, Z-Anatomy and the CT series use separate coordinates. The CT section views follow a single donor at a time.</p>`;
  }
  $('#sources').showModal();
}

// ---------------------------------------------------------------- routing
const LEVELS = ['body', 'scan', 'tissue', 'cell', 'molecule', ...extraLevels];
async function route() {
  let done; routeDone = new Promise((r) => (done = r));
  try {
    const rev=++revision;
    closePanels();
    const parts = location.hash.replace(/^#\/?/, '').split('/').map(v=>{try{return decodeURIComponent(v)}catch{return ''}});
    const level = LEVELS.includes(parts[0]) ? parts[0] : 'body';
    state.level = level;
    if(level!=='body') clearTimeout(viewTimer);
    focusView(false);
    settleDetails(level==='molecule' ? parts[2] : level==='tissue' ? parts[2] : level==='body' && state.selected);
    if(level!=='molecule')molecule.stop();
    if(level!=='scan')scan.stop();
    document.body.dataset.level=level; tooltip.hidden = true; $('#search-results').hidden = true;
    for (const v of LEVELS) $('#view-' + v).hidden = v !== level;
    if (body) body.active = level === 'body';
    showStudio(level,parts);
    if (level === 'body') {
      if(parts.includes('dissect')){$('#dissect').click();openControls()}
      // #/body/<sex>/<part>/@<camera>: every piece is optional from the right
      if (BODIES.includes(parts[1])) state.sex = parts[1];
      const camPart = parts.slice(2).find((p) => p.startsWith('@'));
      const node = parts[2] && parts[2]!=='dissect' && !/^[@~]/.test(parts[2]) ? parts[2] : null;
      const [spread,axis,fraction,iso]=parts.find(p=>p.startsWith('~'))?.slice(1).split(',')||[];
      const percent=(s,def)=>/^\d{1,3}$/.test(s) && +s<=100 ? +s : def;
      $('#explode').value=percent(spread,0);
      $('#explode-out').textContent=$('#explode').value+'%';
      $('#cut-axis').value=['x','y','z'].includes(axis)?axis:'';
      $('#cut').value=percent(fraction,50);
      const saved = history.state;
      try { await ensureBody(node); }
      catch(e){
        $('#preview').hidden=false;$('#preview').src=DATA+'previews/'+state.sex+'.webp';
        $('#body-loading span').textContent='Still preview · 3D unavailable. Reload or try another view.';
        return;
      }
      if(rev!==revision)return;
      const changed=body.explode!==+$('#explode').value/100;
      body.resize(); body.setExplode(+$('#explode').value/100);applyCut();
      if (body.meshes.size && body.sex === state.sex) {
        const view = parseCam(camPart) || (Array.isArray(saved?.cam) ? saved.cam : null);
        if (view || node !== state.selected || changed || iso) applyBody(node, view, iso ? (iso==='-'?null:iso) : camPart ? undefined : saved?.iso);
        else describeBody(catalog,node?labelFull(node):null);
        setPageLink('body', bodyHash());
      }
      if(parts.includes('dissect'))$('#dissect').click();
    } else if (level === 'tissue') { if (parts[1]) await tissue.open(parts[1], parts[2] || null); else tissue.showGrid(); }
    else if (level === 'cell') renderCells();
    else if (level === 'scan') { if (data.scans) await scan.open(parts[1] || data.scans.scans[0].id,parts[2],parts[3]); else $('#scan-host').replaceChildren(el('div', { class: 'msg', text: 'No scan pieces are bundled with this copy of the atlas.' })); }
    else if (level === 'molecule') { await molecule.open(parts[1] || '4HHB',parts[2],parts[3]); molecule.resize(); }
  } finally { done(); }
}

async function start() {
  const paired=pairing();
  // Request every start-up catalog together. The first five are required.
  const optional = (f) => getJson(`catalog/${f}.json`).catch(() => null);
  const extras = Promise.all(['molecule-files', 'detail', 'field', 'regional', 'scans', 'markers', 'journey', 'organ-scans'].map(optional));
  for (const sex of BODIES) indexes[sex] = getJson('catalog/body-' + sex + '.json').then((cat) => (data.bodies[sex] = cat));
  // A failed body catalog is reported by the view that needs it.
  for (const sex of BODIES) indexes[sex].catch(() => {});
  try {
    [data.organs, data.terms, data.tissue, data.molecules, data.cells] = await Promise.all(['organs', 'terms', 'tissue', 'molecules', 'cells'].map((f) => getJson(`catalog/${f}.json`)));
  } catch (e) {
    document.querySelector('main').innerHTML = `<p style="padding:2rem">The atlas data could not be loaded (${esc(e.message)}). Open the atlas through a web server, for example <code>python3 -m http.server</code> in the repository folder, not by double-clicking the file.</p>`;
    return;
  }
  tissue = new TissueView({ grid: $('#tissue-grid'), viewer: $('#tissue-viewer'), legend: $('#tissue-legend'), host: $('#tissue-svg'), info: $('#tissue-info'), loading: $('#tissue-loading'), tooltip, data, dataUrl: DATA });
  // optional catalogs: without them the scan level, the marker lists and the longer journey are simply absent
  let wholeScans;
  [data.moleculeFiles, data.detail, data.field, data.regional, data.scans, data.markers, data.journey, wholeScans] = await extras;
  // The kidney pieces keep their own catalog because the journey relies on one donor. The scan view lists both.
  if (wholeScans) data.scans = { ...data.scans, scans: [...wholeScans.scans, ...(data.scans?.scans || [])] };
  data.moleculeFiles ||= {files:{}}; // optional: lists bundled PDB files
  scan = new ScanView({ list: $('#scan-list'), host: $('#scan-host'), info: $('#scan-info'), loading: $('#scan-loading'), data, dataUrl: DATA });
  molecule = new MoleculeView({ list: $('#mol-list'), host: $('#mol-host'), info: $('#mol-info'), loading: $('#mol-loading'), data, dataUrl: DATA });
  setupStudio({data,state,DATA,indexes, getBody:()=>body, getCatalog:()=>catalog, route,select,setSystem,tourEnd});
  workspace(state,()=>body,()=>tissue);
  bindBodyControls(); bindSearch(data,state,indexes,closePanels);
  $('#btn-tour').addEventListener('click', () => { closePanels(); tourGo(0); });
  $('#tour-next').addEventListener('click', () => tourGo(tourAt + 1));
  $('#tour-prev').addEventListener('click', () => tourGo(tourAt - 1));
  $('#tour-end').addEventListener('click', tourEnd);
  $('#btn-sources').addEventListener('click', showSources);
  window.addEventListener('hashchange', route);
  window.addEventListener('resize', () => { if (state.level === 'tissue') tissue.fit(); if (state.level === 'molecule') molecule.resize(); });
  await route();
  if(paired)follow(paired,route,scan);
  window.__atlas = { state, data, molecule, scan, get body() { return body; }, get catalog() { return catalog; }, select };
}
start();
