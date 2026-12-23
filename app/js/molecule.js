// Molecule level: measured structures from the RCSB Protein Data Bank, drawn with 3Dmol.js.
import { el, esc, doiLink, evidence } from './ui.js';

let lib = null;
function load3Dmol() {
  if (!lib)
    lib = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = new URL('../vendor/3dmol/3Dmol-min.js', import.meta.url).href;
      s.onload = () => res(window.$3Dmol);
      s.onerror = () => rej(new Error('3Dmol.js did not load'));
      document.head.append(s);
    });
  return lib;
}

const REPS = [
  ['ribbon', 'Ribbon'],
  ['sticks', 'Sticks'],
  ['spheres', 'Atoms'],
  ['surface', 'Surface'],
];

export class MoleculeView {
  constructor({ list, host, info, loading, data, dataUrl }) {
    Object.assign(this, { list, host, info, loading, data, dataUrl });
    this.rep = 'ribbon';
    this.spin = false;
    this.cache = new Map();
    // The name on the picture and the tray under it stay while the list and the structure change.
    this.name = el('div', { class: 'stage-title' });
    this.styles = el(
      'div',
      { class: 'seg', role: 'group', 'aria-label': 'Display style' },
      ...REPS.map(([k, t]) =>
        el('button', {
          type: 'button',
          value: k,
          'aria-pressed': String(this.rep === k),
          text: t,
          onclick: () => {
            this.rep = k;
            this.mark();
            if (this.loaded === this.id) {
              this.renderInfo(this.data.molecules.items.find((it) => it.id === this.id));
              this.inspect(...this.picks.map((a) => a.serial));
            }
          },
        }),
      ),
    );
    const turn = el('input', {
      type: 'checkbox',
      onchange: (e) => {
        this.spin = e.target.checked;
        this.viewer?.spin(this.spin ? 'y' : false, 0.5);
      },
    });
    host.after(
      this.name,
      el(
        'div',
        { class: 'tray' },
        this.styles,
        el('label', { class: 'check' }, turn, ' Turn slowly'),
        el('small', { text: 'Drag to turn · scroll or pinch to zoom · click an atom to identify it' }),
      ),
    );
  }

  // Around a chosen atom the ribbon gives way to its neighbours, so no style is marked as shown.
  mark() {
    for (const b of this.styles.children)
      b.setAttribute('aria-pressed', String(b.value === this.rep && !(this.rep === 'ribbon' && this.picks?.length)));
  }

  renderList(activeId) {
    const m = this.data.molecules;
    this.list.replaceChildren();
    const origin = (it) =>
      it.human === true
        ? 'human'
        : it.human === 'partly'
          ? 'human proteins, DNA origin not given'
          : 'synthetic, not human';
    const section = (title, items) => {
      if (!items.length) return;
      const ul = el('ul', { class: 'mol-list' });
      for (const it of items)
        ul.append(
          el(
            'li',
            {
              class: it.id === activeId ? 'on' : '',
              onclick: () => {
                location.hash = `#/molecule/${it.id}`;
              },
            },
            el('b', { text: it.name }),
            el('small', { text: `PDB ${it.id} · ${it.resolution} · ${origin(it)}` }),
          ),
        );
      this.list.append(el('h3', { text: title }), ul);
    };
    section(
      'Markers of kidney cell types',
      m.items.filter((x) => x.set === 'marker'),
    );
    section(
      'Human molecules',
      m.items.filter((x) => x.set !== 'shape' && x.set !== 'marker'),
    );
    section(
      'Shape example, not human',
      m.items.filter((x) => x.set === 'shape'),
    );
    this.list.append(
      el('p', {
        class: 'hint',
        text: 'Predicted models are not shown. The first group holds proteins that a published table lists as markers of kidney cell types; each was measured on its own sample, not in a kidney of this atlas. The other examples come from independent experiments. Some have related tissue stains.',
      }),
    );
  }

  stop() {
    this.token = (this.token || 0) + 1;
    this.request?.abort();
    this.viewer?.spin(false);
  }

  async open(id, serial, second) {
    const m = this.data.molecules;
    const it = m.items.find((x) => x.id === id) || m.items[0];
    this.viewer?.spin(false);
    this.request?.abort();
    this.request = new AbortController();
    const options = { signal: this.request.signal };
    this.id = it.id;
    this.renderList(it.id);
    this.renderInfo(it);
    const token = (this.token = (this.token || 0) + 1);
    this.host.querySelector('.msg')?.remove();
    this.loading.hidden = false;
    try {
      const $3Dmol = await load3Dmol();
      if (!this.cache.has(it.id)) {
        // a bundled copy, when the catalog lists one, comes first; otherwise the entry is fetched from RCSB PDB
        const local = this.local(it.id);
        let text = null;
        this.loading.querySelector('span').textContent = local
          ? 'Loading the bundled structure…'
          : 'Loading from RCSB PDB…';
        if (local) {
          const r = await fetch(this.dataUrl + local.file, options);
          if (!r.ok) throw new Error('Local coordinates unavailable');
          const bytes = await r.arrayBuffer();
          if (bytes.byteLength !== local.bytes) throw new Error('Incorrect file size');
          if (crypto.subtle) {
            const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
            const hash = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
            if (hash !== local.sha256) throw new Error('Unexpected coordinate revision');
          }
          text = new TextDecoder().decode(bytes);
        }
        if (text === null) {
          const r = await fetch(m.files.replace('{id}', it.id), options);
          if (!r.ok) throw new Error('RCSB answered ' + r.status);
          text = await r.text();
        }
        if (text.slice(62, 66).toUpperCase() !== it.id || !/^END *$/m.test(text))
          throw new Error('Invalid PDB record');
        this.cache.set(it.id, text);
      }
      if (token !== this.token) return;
      if (!this.viewer)
{
        this.viewer = $3Dmol.createViewer(this.host, { backgroundColor: this.ground(), antialias: true });
        document.addEventListener('atlas-theme', () => {
          this.viewer.setBackgroundColor(this.ground());
          this.viewer.render();
        });
      }
      if (this.loaded !== it.id) {
        this.viewer.clear();
        const model = this.viewer.addModel(this.cache.get(it.id), 'pdb');
        this.atoms = new Map(model.selectedAtoms({}).map((a) => [a.serial, a]));
        if (!this.atoms.size) throw new Error('No coordinates');
        model.setClickable({}, true, (a) => this.choose(a));
        this.loaded = it.id;
      }
      this.inspect(serial, second);
      this.viewer.spin(this.spin ? 'y' : false, 0.5);
    } catch (e) {
      if (token !== this.token) return;
      this.loaded = null;
      this.viewer?.clear();
      this.viewer?.render();
      this.host.append(
        el('div', {
          class: 'msg',
          html: `Could not display this structure (${esc(e.message)}).<br>Check the local files and reload to retry.`,
        }),
      );
    } finally {
      if (token === this.token) this.loading.hidden = true;
    }
  }

  // Serial numbers are scoped to this exact deposited file. Use the parsed element, not the atom name.
  inspect(serial, second) {
    const v = this.viewer;
    this.picks = [serial, second].filter(Boolean).map((s) => this.atoms.get(+s));
    if (this.picks.some((a) => !a)) this.picks = [];
    this.measuring = false;
    this.mark();
    const url = '#/molecule/' + this.id;
    const anchor = this.id === '4HHB' ? [4431, 'Heme iron'] : this.id === '4NEF' ? [494, 'ASN 68 · Cα'] : null;
    const label = (a) => [a.chain, a.resn, a.resi + (a.icode?.trim() || ''), a.atom].join(' ');
    const row = el('div', { class: 'atom-actions' });
    const box = el('section', { class: 'atom-box' }, el('strong', { text: 'Atom inspector' }));
    if (anchor && this.atoms.has(anchor[0]))
      row.append(el('a', { href: url + '/' + anchor[0], text: 'Go to ' + anchor[1] }));
    if (serial && !this.picks.length) box.append(el('p', { text: 'That atom is unavailable in this entry.' }));
    if (this.picks.length) {
      if (this.rep === 'ribbon') box.append(el('small', { text: 'Showing the atoms within 6 Å of your selection' }));
      for (const a of this.picks) {
        box.append(
          el('div', { class: 'atom-id', text: label(a) + ' · ' + a.elem + ' · #' + a.serial }),
          el('small', { text: [a.x, a.y, a.z].map((x) => x.toFixed(3)).join('  /  ') + ' Å' }),
        );
      }
      if (this.picks.length === 2) {
        const [a, b] = this.picks;
        box.append(
          el('p', {
            text: 'Distance in model · ' + Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z).toFixed(2) + ' Å',
          }),
        );
      }
      const measure = el('button', {
        class: 'btn small',
        text: 'Measure distance',
        title: 'Then pick a second atom. The distance is read from the deposited coordinates.',
        onclick: () => {
          this.measuring = !this.measuring;
          measure.textContent = this.measuring ? 'Now pick a second atom' : 'Measure distance';
          this.style();
        },
      });
      row.append(measure, el('a', { href: url, text: 'Full structure' }));
    } else box.append(el('p', { text: 'Click an atom in the Sticks or Atoms style, or enter its serial number from the PDB file.' }));
    const field = el('input', {
      type: 'number',
      min: '1',
      placeholder: 'Serial',
      'aria-label': 'PDB atom serial',
      required: '',
    });
    const form = el(
      'form',
      {
        onsubmit: (e) => {
          e.preventDefault();
          const a = this.atoms.get(+field.value);
          if (a) this.choose(a);
          else {
            field.setCustomValidity('No displayed atom has this serial.');
            field.reportValidity();
          }
        },
      },
      field,
      el('button', { class: 'btn small', text: 'Find' }),
    );
    field.oninput = () => field.setCustomValidity('');
    box.append(row, form);
    this.info.prepend(box);
    this.info.scrollTop = 0;
    this.style();
    if (this.picks.length) {
      const group = { serial: this.picks.map((a) => a.serial) };
      v.zoomTo(group);
      v.zoom(0.53);
    } else {
      v.zoomTo();
      // The fit follows the height, so a tall phone screen needs more room at the sides.
      v.zoom(0.9 * Math.min(1, (1.15 * this.host.clientWidth) / this.host.clientHeight));
    }
    v.render();
  }

  choose(a) {
    const base = '#/molecule/' + this.id + '/';
    location.hash = base + (this.measuring && this.picks.length ? this.picks[0].serial + '/' : '') + a.serial;
  }

  // The same ground as every other 3D stage
  ground() {
    return getComputedStyle(document.body).getPropertyValue('--canvas-flat').trim();
  }

  local(id) {
    return this.data.moleculeFiles?.files?.[id] || null;
  }

  // The kidney cell types for which the HRA table lists this molecule's gene, and where they are drawn.
  markerOf(it) {
    const mk = this.data.markers;
    if (!mk) return [];
    const k = it.marker,
      has = (list) => list.some((g) => g.symbol === k.symbol && g.id === k.hgnc);
    const drawn = new Map();
    for (const t of this.data.tissue.items)
      for (const c of t.cells) if (c.id && c.type !== 'AS' && !drawn.has(c.id)) drawn.set(c.id, { t, c });
    const ul = el('ul', { class: 'markers' });
    for (const [id, c] of Object.entries(mk.cells)) {
      const asGene = has(c.genes),
        asProtein = has(c.proteins);
      if (!asGene && !asProtein) continue;
      const d = drawn.get(id);
      ul.append(
        el(
          'li',
          {},
          el('b', { text: c.label || c.names[0] }),
          el('small', {
            text: ` ${id} · listed as ${[asGene && 'gene', asProtein && 'protein'].filter(Boolean).join(' and ')} marker`,
          }),
          d
            ? el('a', {
                class: 'btn small',
                href: `#/tissue/${d.t.id}/${encodeURIComponent(d.c.group)}`,
                text: 'Show in the drawing →',
              })
            : el('small', { text: ' · not in a tissue drawing of this atlas' }),
        ),
      );
    }
    return [
      el('h3', { text: `Cell types with ${k.symbol} as a listed marker` }),
      evidence(
        'table',
        `${mk.source.title}, ${mk.source.version}. The table says of its markers: "${mk.caveat}"`,
        `How the structure was tied to the table: ${k.how} Ids: ${k.hgnc} (${k.hgncName}), UniProt ${k.uniprot}. Checked ${k.checked}.`,
      ),
      ul,
    ];
  }

  style() {
    const v = this.viewer;
    if (!v) return;
    v.removeAllShapes();
    v.removeAllSurfaces();
    v.setStyle({}, {});
    const water = { resn: ['HOH', 'WAT'] };
    if (this.rep === 'ribbon') {
      v.setStyle({}, { cartoon: { colorscheme: 'chain', thickness: 0.4 } });
      v.addStyle(
        { resn: ['DA', 'DT', 'DG', 'DC', 'A', 'U', 'G', 'C'] },
        { stick: { radius: 0.18, colorscheme: 'default' } },
      );
      v.addStyle({ hetflag: true, not: water }, { stick: { radius: 0.25 } });
    } else if (this.rep === 'sticks') v.setStyle({ not: water }, { stick: { radius: 0.2 } });
    else if (this.rep === 'spheres') v.setStyle({ not: water }, { sphere: { scale: 0.9 } });
    else {
      v.setStyle({}, { cartoon: { colorscheme: 'chain', opacity: 0.6 } });
      v.addSurface(window.$3Dmol.SurfaceType.VDW, { opacity: 0.85, colorscheme: 'chain' }, { not: water });
    }
    if (this.picks?.length) {
      const serial = this.picks.map((a) => a.serial);
      if (this.rep === 'ribbon') {
        v.setStyle({}, {});
        const nearby = [];
        for (const a of this.atoms.values()) {
          if (this.picks.some((b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 <= 36))
            nearby.push(a.serial);
        }
        v.addStyle({ serial: nearby }, { stick: { radius: 0.14 }, sphere: { radius: 0.15 } });
      }
      v.addStyle({ serial }, { sphere: { radius: 0.55, color: 0xffb54a } });
      if (serial.length === 2)
        v.addLine({ start: this.picks[0], end: this.picks[1], color: 0xffb54a, dashed: true });
    }
    v.render();
  }

  resize() {
    this.viewer?.resize();
  }

  renderInfo(it) {
    const m = this.data.molecules;
    this.name.replaceChildren(
      el('h1', { text: it.name }),
      el('span', { text: `PDB ${it.id} · ${it.method.toLowerCase()} · ${it.resolution}` }),
    );
    this.info.replaceChildren(
      ...[
        el('h2', { class: 'title raw', text: it.name }),
        el('div', {
          class: 'idline',
          html: `PDB <a href="${esc(m.page.replace('{id}', it.id))}" target="_blank" rel="noopener">${esc(it.id)}</a> · ${esc(it.method)} · ${esc(it.resolution)}`,
        }),
        evidence(
          'structure',
          `${it.method.toLowerCase()}, ${it.resolution}. Coordinates fitted to experimental data.`,
          it.set === 'marker'
            ? `Relation to the cell level: related molecular example. A published table lists ${it.marker.symbol} as a marker of the kidney cell types below. The structure was measured on its own sample, not in those cells, in kidney tissue or in a donor shown in this atlas.`
            : 'Related molecular example. Coordinates come from a separate experiment. No direct specimen match to the body or slides.',
        ),
        el(
          'div',
          { class: 'def' },
          el('span', { class: 'source-title', text: it.title }),
          el('small', { text: 'Entry title as deposited in the Protein Data Bank.' }),
        ),
        it.caveat ? el('div', { class: 'note', text: it.caveat }) : null,
      ].filter(Boolean),
    );
    const slide=Object.entries(this.data.field?.slides||{}).find(([,s])=>s.antibody&&s.related===it.id);
    if(slide)this.info.append(el('a',{class:'btn small',href:'#/microscope/'+slide[0],text:'Related stain · '+slide[1].marker+' · '+slide[1].title}));
    if (it.set === 'marker') this.info.append(...this.markerOf(it));
    if (it.entities?.length) {
      const t = el(
        'table',
        { class: 'entities' },
        el(
          'tr',
          {},
          el('th', { text: 'Chain' }),
          el('th', { text: 'Molecule' }),
          el('th', { text: 'Length' }),
          el('th', { text: 'Organism' }),
        ),
      );
      for (const e of it.entities)
        t.append(
          el(
            'tr',
            {},
            el('td', { text: e.chains }),
            el('td', { text: e.name }),
            el('td', { text: String(e.length) }),
            el('td', { class: e.organism ? '' : 'none', text: e.organism || 'not given' }),
          ),
        );
      this.info.append(
        el('h3', { text: 'What is in this entry' }),
        t,
        el('small', {
          class: 'hint',
          text: 'One row per distinct chain, as listed on the RCSB entry page. "Not given" means the page names no organism for that chain.',
        }),
      );
    }
    const src = el('div', { class: 'src' });
    const dl = el('dl');
    const row = (k, v, html) => {
      if (v) dl.append(el('dt', { text: k }), el('dd', html ? { html: v } : { text: v }));
    };
    row('Organism', it.organism);
    row('Deposited', it.deposited);
    row('Released', it.released);
    row('Citation', it.citation);
    row('DOI', doiLink(it.doi), true);
    row('License', 'CC0 (public domain), RCSB PDB');
    const loc = this.local(it.id);
    src.append(
      el('b', { text: 'Source' }),
      dl,
      el('small', {
        text:
          (loc
            ? `Coordinates: bundled copy of the RCSB PDB file, unchanged (fetched ${loc.fetched}, sha256 ${loc.sha256.slice(0, 12)}…).`
            : 'Coordinates are downloaded from RCSB PDB when you open the entry; no copy is bundled.') +
          ' Details above were read on the entry page on 2026-12-18.',
      }),
    );
    this.info.append(src);
  }
}
