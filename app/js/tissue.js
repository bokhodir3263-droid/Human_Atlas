// Tissue level: the HRA 2D functional tissue unit illustrations, inline SVG with pan, zoom and cell type highlighting.
import { el, esc, termLink, defBlock, doiLink, evidence, pageHead } from './ui.js';
import { steadyFetch } from './steady-fetch.mjs';

const decodeId = (id) => id.replace(/_x([0-9A-Fa-f]{2,4})_/g, (_, h) => String.fromCodePoint(parseInt(h, 16)));

export class TissueView {
  constructor({ grid, viewer, legend, host, info, loading, tooltip, data, dataUrl }) {
    Object.assign(this, { grid, viewer, legend, host, info, loading, tooltip, data, dataUrl });
    this.view = { x: 0, y: 0, k: 1 };
    this.bindPanZoom();
  }

  showGrid() {
    this.viewer.hidden = true; this.grid.hidden = false;
    if (this.grid.childElementCount) return;
    const t = this.data.tissue;
    const byOrgan = new Map();
    for (const it of t.items) { if (!byOrgan.has(it.organ)) byOrgan.set(it.organ, []); byOrgan.get(it.organ).push(it); }
    const cards = el('div', { class: 'cards' });
    for (const [organ, items] of byOrgan) for (const it of items) {
      const a = el('a', { class: 'card', 'data-organ': organ, href: `#/tissue/${it.id}` },
        el('img', {src:this.dataUrl+'previews/'+it.id+'.webp',loading:'lazy',alt:'',width:480,height:280}),
        el('span', { class: 'k', text: organ }),
        el('span', { class: 't', text: shortTitle(it) }),
        el('span', { class: 'm', text: `${it.cells.length} cell types · ${(it.bytes / 1e6).toFixed(1)} MB${it.bytes > 5e6 ? ' (large)' : ''}` }));
      cards.append(a);
    }
    const filter=el('select',{'aria-label':'Filter diagrams by organ'},el('option',{value:'',text:'All organs'}));
    for(const [organ,group] of byOrgan)filter.append(el('option',{value:organ,text:organ+' ('+group.length+')'}));
    filter.onchange=()=>{for(const a of cards.children)a.hidden=!!filter.value&&a.dataset.organ!==filter.value;};
    this.grid.append(
      pageHead('Tissue units', `The smallest pieces of tissue that do an organ's job, in ${t.items.length} reviewed drawings from the HuBMAP Human Reference Atlas (CC BY 4.0). They are illustrations, not scans.`, filter),
      cards,
    );
  }

  // group: the crosswalk group to select, as written in the address (#/tissue/<id>/<group>)
  async open(id, group = null) {
    const it = this.data.tissue.items.find((x) => x.id === id);
    if (!it) return this.showGrid();
    if (this.item === it && this.svg && this.groups) { // same drawing: only the selection changes (Back, Forward, links)
      this.grid.hidden = true; this.viewer.hidden = false;
      this.select(this.groups.find((g) => g.cell.group === group) || null, false); this.restoreView();
      return;
    }
    this.grid.hidden = true; this.viewer.hidden = false; this.item = it; this.svg = null; this.groups = null; this._sel = null; this._hl = null;
    this.host.replaceChildren(); this.legend.replaceChildren(); this.info.replaceChildren();
    this.loading.hidden = false;
    const token = (this.token = (this.token || 0) + 1);
    let svg;
    try {
      const text = await (await steadyFetch(this.dataUrl + it.file)).text();
      if (token !== this.token) return;
      const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
      svg = doc.documentElement;
      if (svg.nodeName !== 'svg') throw new Error('not an SVG');
      // bundled file, but strip anything executable before putting it into the page
      svg.querySelectorAll('script, foreignObject').forEach((n) => n.remove());
      for (const n of svg.querySelectorAll('*')) for (const a of [...n.attributes]) if (/^on/i.test(a.name)) n.removeAttribute(a.name);
      svg = document.importNode(svg, true);
    } catch (e) {
      this.loading.hidden = true;
      this.host.append(el('div', { class: 'msg', text: 'The illustration could not be loaded.' }));
      return;
    }
    const vb = svg.viewBox.baseVal;
    this.size = vb && vb.width ? { w: vb.width, h: vb.height } : { w: parseFloat(svg.getAttribute('width')) || 1000, h: parseFloat(svg.getAttribute('height')) || 1000 };
    svg.setAttribute('width', this.size.w); svg.setAttribute('height', this.size.h);
    this.svg = svg; this.host.append(svg); this.loading.hidden = true;

    // Map decoded element ids to elements. Table names are matched exactly. The only other match used is
    // one the catalog records by name as differing in letter case alone, and the legend says so.
    const byId = new Map();
    for (const n of svg.querySelectorAll('[id]')) { const d = decodeId(n.id); byId.set(d, n); n.setAttribute('data-did', d); }
    this.groups = it.cells.map((c) => {
      const alias = new Map((c.caseOnly || []).map((x) => [x.table, x.drawing]));
      const find = (name) => byId.get(name) || (alias.has(name) ? byId.get(alias.get(name)) : null);
      const els = new Set(); const g = find(c.group); if (g) els.add(g);
      let found = 0;
      for (const n of c.nodes) { const e = find(n); if (e) { els.add(e); found++; } }
      for (const e of els) e.setAttribute('data-cell', c.group);
      return { cell: c, els: [...els], found, wholeGroup: !!g };
    });
    this.renderLegend(); this.renderInfo(null); this.fit();
    const g = group && this.groups.find((x) => x.cell.group === group);
    if (g) this.select(g, false);
    this.restoreView();
  }

  renderLegend() {
    const it = this.item;
    this.legend.append(el('a', { class: 'back', href: '#/tissue', text: '← All tissue units' }),
      el('h1', { text: shortTitle(it) }), el('h3', { text: 'Cell types and structures' }));
    const ul = el('ul', { class: 'legend' });
    for (const g of this.groups) {
      const li = el('li', { class: g.els.length ? '' : 'off', title: g.els.length ? '' : 'Listed in the HRA table but not outlined under this name in the drawing' },
        el('span', { text: g.cell.label || g.cell.group.replace(/_/g, ' ') }),
        el('small', { text: !g.els.length ? 'not outlined' : (g.cell.type === 'AS' ? 'structure' : `${g.cell.count}`) + (g.cell.match === 'case-only' ? ' · spelling' : '') }));
      if (g.els.length) {
        li.addEventListener('mouseenter', () => this.highlight(g, 'hl'));
        li.addEventListener('mouseleave', () => this.highlight(null, 'hl'));
        li.addEventListener('click', () => this.select(g));
      }
      if (!g.els.length) li.addEventListener('click', () => this.select(g));
      g.li = li; ul.append(li);
    }
    this.legend.append(ul);
    this.svg.addEventListener('mousemove', (e) => {
      const g = this.groupAt(e.target);
      if (g) { this.tooltip.hidden = false; this.tooltip.innerHTML = `${esc(g.cell.label || g.cell.group)}<small>${esc(g.cell.id || '')}</small>`; this.tooltip.style.left = e.clientX + 14 + 'px'; this.tooltip.style.top = e.clientY + 14 + 'px'; }
      else this.tooltip.hidden = true;
      this.highlight(g, 'hl');
    });
    this.svg.addEventListener('mouseleave', () => { this.tooltip.hidden = true; this.highlight(null, 'hl'); });
    this.svg.addEventListener('click', (e) => { if (this.dragged) return; const g = this.groupAt(e.target); if (g || this._sel) this.select(g); });
  }
  groupAt(node) {
    while (node && node !== this.svg) { if (node.dataset && node.dataset.cell) return this.groups.find((g) => g.cell.group === node.dataset.cell); node = node.parentNode; }
    return null;
  }
  highlight(g, cls) {
    if (this['_' + cls] === g) return;
    for (const e of (this['_' + cls]?.els || [])) e.classList.remove(cls);
    this['_' + cls] = g;
    for (const e of (g?.els || [])) e.classList.add(cls);
  }
  // record: add a history entry, so the address names the selected group and Back returns to the one before
  select(g, record = true) {
    this.highlight(g, 'sel');
    for (const x of this.groups) x.li.classList.toggle('on', x === g);
    this.renderInfo(g);
    if (g?.li && record === false) g.li.scrollIntoView({ block: 'nearest' });
    if (!record) return;
    const h = `#/tissue/${this.item.id}` + (g ? '/' + encodeURIComponent(g.cell.group) : '');
    if (h === location.hash) return;
    history.replaceState({ tv: { ...this.view } }, '', location.hash); history.pushState({ tv: { ...this.view } }, '', h);
  }
  // pan and zoom are kept with the history entry
  restoreView() { const v = history.state?.tv; if (v && [v.x, v.y, v.k].every(Number.isFinite) && v.k > 0) { this.view = { x: v.x, y: v.y, k: v.k }; this.apply(); } }

  renderInfo(g) {
    const it = this.item, terms = this.data.terms;
    this.info.replaceChildren();
    if (g) {
      const c = g.cell; const term = terms[c.id];
      this.info.append(
        el('div', { class: 'title', text: c.label || c.group.replace(/_/g, ' ') }),
        el('div', { class: 'idline', html: `${c.type === 'AS' ? 'Anatomical structure' : 'Cell type'} · ${termLink(c.id)} · ${c.count} in the HRA table, ${g.found} found by name in the drawing${g.wholeGroup && g.found < c.count ? ' (the group as a whole is outlined)' : ''}` }),
        defBlock(c.id, term));
      if (!g.els.length) {
        this.info.append(el('div', { class: 'note', text: 'Not highlighted: this row is in the HRA table for the illustration, but nothing in the drawing carries its name. ' + (c.note || '') }));
        if (c.nearInDrawing?.length) this.info.append(el('div', { class: 'idline', text: 'Similar names in the drawing, not treated as the same: ' + c.nearInDrawing.join(', ') }));
      } else if (c.match === 'case-only') {
        const x = c.caseOnly[0];
        this.info.append(el('div', { class: 'note', text: `Matched by spelling that differs in letter case only: the table writes "${x.table}", the drawing writes "${x.drawing}". Nothing else was assumed.` }));
      }
      const mk = c.type !== 'AS' && this.data.markers?.cells?.[c.id];
      if (mk) this.info.append(...this.markerBlock(c, mk));
    } else {
      this.info.append(el('div', { class: 'info-empty', text: 'Point at a cell in the drawing or pick a cell type on the left.' }));
    }
    this.info.append(evidence('drawing', 'Schematic: a reviewed 2D drawing of typical tissue. Not a scan and not a photograph.',
      `Relation to the body level: illustration. Linked to the 3D body only by the organ id ${it.organId} (${it.organ}). It was not made from the donor shown there.`));
    const src = el('div', { class: 'src' });
    src.append(el('b', { text: it.title || shortTitle(it) }));
    const dl = el('dl');
    const row = (k, v, html) => { if (v) dl.append(el('dt', { text: k }), el('dd', html ? { html: v } : { text: v })); };
    row('Organ', `${it.organ}`); row('Creators', it.creators); row('Reviewers', it.reviewers); row('Date', it.date);
    row('License', it.license); row('DOI', it.doi ? `<a href="https://doi.org/${esc(it.doi.replace(/^https?:\/\/doi\.org\//, ''))}" target="_blank" rel="noopener">${esc(it.doi)}</a>` : '', true);
    src.append(dl, el('small', { text: 'Source: HuBMAP Human Reference Atlas, 2D reference library. The file is shown unchanged.' }));
    if (it.description) { const d = el('details', { class: 'more' }, el('summary', { text: 'Description by the authors' }), el('p', { text: it.description })); src.append(d); }
    this.info.append(src);
  }

  // Markers the HRA kidney table lists for a cell type, and the measured structures the atlas holds for them.
  markerBlock(c, mk) {
    const m = this.data.markers, mols = this.data.molecules.items.filter((x) => x.set === 'marker');
    const molOf = (g) => mols.find((x) => x.marker.symbol === g.symbol && x.marker.hgnc === g.id);
    const chips = (items) => { const ul = el('ul', { class: 'markers' }); for (const g of items) { const mol = molOf(g);
      ul.append(el('li', {}, el('b', { text: g.symbol }), el('span', { text: g.name && g.name !== g.symbol ? ' ' + g.name : '' }), el('small', { text: ' ' + (g.id || 'no id in the table') }),
        mol ? el('a', { class: 'btn small', href: `#/molecule/${mol.id}`, title: 'Related molecular example: a separately measured structure of this protein', text: `Measured structure: PDB ${mol.id} →` }) : null)); } return ul; };
    const out = [el('h3', { text: 'Markers listed for this cell type' }),
      evidence('table', `${m.source.title}, ${m.source.version}. The table says of its markers: "${m.caveat}"`,
        'Relation to the drawing: published association between a cell type and a gene or protein. Not measured in this drawing, in the scan or in any donor shown in this atlas.')];
    if (mk.genes.length) out.push(el('div', { class: 'idline', text: 'Gene markers' }), chips(mk.genes));
    if (mk.proteins.length) out.push(el('div', { class: 'idline', text: 'Protein markers' }), chips(mk.proteins));
    if (mk.refs.length) out.push(el('div', { class: 'idline', html: 'References given in the table: ' + mk.refs.map((r) => doiLink(r)).join(', ') }));
    out.push(el('small', { class: 'hint', html: `Source: ${esc(m.source.citation)} License ${esc(m.source.license)}. The table names this cell type "${esc(mk.names.join('", "'))}".` }));
    return out;
  }

  // --- pan and zoom ------------------------------------------------------
  apply() {
    if (!this.svg) return;
    this.svg.style.transform = `translate(${this.view.x}px, ${this.view.y}px) scale(${this.view.k})`;
    clearTimeout(this.viewTimer);
    this.viewTimer = setTimeout(() => { if (this.item && location.hash.startsWith(`#/tissue/${this.item.id}`)) history.replaceState({ tv: { ...this.view } }, '', location.hash); }, 300);
  }
  fit() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!this.size) return;
    const k = Math.min(w / this.size.w, h / this.size.h) * 0.94;
    this.view = { k, x: (w - this.size.w * k) / 2, y: (h - this.size.h * k) / 2 }; this.apply();
  }
  zoomAt(cx, cy, f) {
    const v = this.view; const k = Math.min(60, Math.max(0.05, v.k * f));
    v.x = cx - ((cx - v.x) * k) / v.k; v.y = cy - ((cy - v.y) * k) / v.k; v.k = k; this.apply();
  }
  bindPanZoom() {
    const h = this.host; const pts = new Map(); let last = null;
    h.addEventListener('wheel', (e) => { e.preventDefault(); const r = h.getBoundingClientRect(); this.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    h.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, e); this.dragged = false; last = null; });
    h.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId); pts.set(e.pointerId, e);
      if (pts.size === 1) {
        const dx = e.clientX - prev.clientX, dy = e.clientY - prev.clientY;
        if (Math.abs(dx) + Math.abs(dy) > 2) this.dragged = true;
        this.view.x += dx; this.view.y += dy; this.apply();
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        const r = h.getBoundingClientRect();
        if (last) this.zoomAt((a.clientX + b.clientX) / 2 - r.left, (a.clientY + b.clientY) / 2 - r.top, d / last);
        last = d; this.dragged = true;
      }
    });
    const up = (e) => { pts.delete(e.pointerId); last = null; };
    h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up); h.addEventListener('pointerleave', up);
    h.addEventListener('dblclick', () => this.fit());
  }
}

export function shortTitle(it) {
  return (it.title || it.id).replace(/^2D\s+/, '').replace(/\s*Functional Tissue Unit \(FTU\)/i, '').replace(/,?\s*v[\d.]+\s*$/i, '');
}
