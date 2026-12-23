import { toEnglish } from './language.js';
import { icon } from './icons.js';
import { motionRecords } from './motion-records.mjs';
import { el } from './ui.js';
import { shortTitle } from './tissue.js';
import { sections, sectionById, pageById, locate } from './site-map.mjs';

import { allViews, viewTerms } from './explore-data.mjs';
import { organCatalog, studyAliases, studyCatalogs } from './organ-index.mjs';

const sectionName = (s) => s.short || s.title;
const names = { male: 'HRA male', female: 'HRA female', bp3d: 'BodyParts3D' };
const clean = (s) => s.toLowerCase().replace(/[_-]/g, ' ').trim();

export function bindSearch(data, state, bodies, closePanels) {
  const input = document.querySelector('#search'),
    out = document.querySelector('#search-results');
  const index = [];
  // The filters are the sections of the menu, so a result is found under the same name in both.
  const scopes = ['All', ...sections.map(sectionName)];
  let scope = 'All';
  const box = input.parentNode;
  const categories = el('div', { class: 'search-scopes', role: 'group', 'aria-label': 'Result filters' });
  const cancel = el(
    'button',
    {
      class: 'search-close',
      'aria-label': 'Close search',
      title: 'Close search',
      onclick: () => {
        hide();
        trigger.focus();
      },
    },
    icon('close'),
  );
  const found = el('div', { class: 'search-stat', role: 'status' });
  const sectionOf = (link) => {
    const parts = link.replace('#/', '').split('/');
    return sectionById.get(pageById.get(locate(parts[0].split('?')[0], parts)).section);
  };
  const scopeFor = (link) => sectionName(sectionOf(link));
  const symbols = Object.fromEntries(sections.map((s) => [sectionName(s), s.glyph]));
  for (const category of scopes)
    categories.append(
      el('button', {
        type: 'button',
        'data-scope': category,
        text: category,
        onclick: () => {
          scope = category;
          input.focus();
          run();
        },
      }),
    );
  box.append(cancel, categories, found, out);
  input.setAttribute('aria-description', 'Use the up and down arrows to browse results, then Enter to open.');
  box.addEventListener('focusout', () =>
    requestAnimationFrame(() => {
      if (!box.contains(document.activeElement)) hide();
    }),
  );
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      hide();
      trigger.focus();
      e.stopPropagation();
    }
  });
  window.addEventListener('hashchange', () => hide());
  const trigger = document.querySelector('#search-button');
  const open = () => {
    input.parentNode.classList.add('searching');
    input.focus();
    input.select();
    run();
  };
  trigger.onclick = open;
  for (const v of allViews) add(v.title, 'Organ page · ' + v.organTitle, v.address, [v.organTitle + ' ' + v.title, ...(viewTerms[v.key] || []), ...(v.kind === 'quiz' ? ['quiz', 'test'] : [])]);
  for (const [id, s] of Object.entries(motionRecords))
    add(s.title, 'Motion · ' + s.subtitle, '#/organ/' + id, s.terms);
  for (const catalog of studyCatalogs)
    organCatalog(catalog)
      .then(({ models }) => {
        for (const m of models) {
          add(m.title, m.assembly?'Dissection · RGB and CT':'Organs · ' + m.subtitle, '#/organ/' + m.id, m.assembly?['dissection','cryosection','photographic','frozen','VOXEL-MAN',...m.parts.map(p=>p.title)] : studyAliases[m.id] || []);
          if(m.assembly)continue;
          const named = m.frames?.[0].parts || m.parts;
          if (named?.length > 1)
            for (const p of named) add(p.title, 'Open alone · ' + m.subtitle, '#/organ/' + m.id + '/' + p.key);
        }
        if (document.activeElement === input && input.value) run();
      })
      .catch(() => {});
  function add(text, kind, link, ids = [], sex = null, synonyms = []) {
    const keys = [text, ...ids].filter(Boolean).map(clean);
    index.push({
      text,
      kind,
      link,
      sex,
      keys,
      synonyms,
      scope: scopeFor(link),
      terms: keys.join(' ') + ' ' + clean(kind),
    });
  }
  for (const which of ['foot', 'hand'])
    for (const side of ['left', 'right'])
      add(side[0].toUpperCase() + side.slice(1) + ' ' + which, 'Layers', '#/lab/' + side + '-' + which, [
        which,
        which === 'foot' ? 'feet' : 'hands',
      ]);
  add('Coverage gaps', 'Unmatched structure and cell IDs', '#/reference/gaps', [
    'unmapped',
    'missing',
    'gaps',
  ]);
  add('Evidence checks', 'Sources and uncertainties', '#/reference/checks', [
    'science',
    'claims',
    'humanoit',
    'heel pad',
  ]);
  add('Anatomy index', 'HuBMAP · ASCT+B', '#/reference', ['markers', 'tables', 'nerve supply']);
  for (const [id, name, side] of data.regional?.parts || []) {
    const suffix =
      side === 'midline'
        ? ''
        : side === 'disputed'
          ? ' · side disputed (' + id.slice(-2) + ')'
          : ' · ' + side;
    add(
      (name.includes('?') ? 'Unidentified mesh' : name) + suffix,
      'Model · Z-Anatomy',
      '#/anatomy/part/' + encodeURIComponent(id),
      [id, name, side + ' ' + name, name + ' ' + side],
    );
  }
  for (const r of data.regional?.records || [])
    add(r.name, 'Draft · ' + r.type, '#/anatomy/' + r.id, [r.id, r.latinName, ...(r.synonyms || [])]);
  add('Head-to-foot CT · female', 'Whole-body sections', '#/sections/F/chest', [
    'sections',
    'whole body scan',
    'full body ct',
    'axial',
    'sagittal',
    'coronal',
  ]);
  add('Head-to-thigh CT · male', 'Body sections', '#/sections/M/chest', ['sections', 'ct scan']);
  add('12-lead ECG', 'Physiology', '#/physiology', ['heart rhythm', 'electrocardiogram', 'PTB-XL']);
  for (const [id, it] of Object.entries({ ...data.field?.slides, ...data.field?.volumes })) {
    const base = id === 'ct' || id === 'mr' ? '#/radiology/' : '#/microscope/';
    add(it.title + (it.marker ? ' · ' + it.marker : ''), it.source.split(' · ')[0], base + id, [
      it.antibody,
      it.marker,
      id,
    ]);
    for (const key of Object.keys(it.masks || {}))
      add(
        { mito: 'Mitochondria', er: 'Endoplasmic reticulum' }[key] || key.replaceAll('_', ' '),
        id === 'ct' ? 'CT segmentation' : 'HeLa · EM',
        base + id + '/' + key,
        [key],
      );
  }
  for (const it of data.molecules.items)
    add(it.name, 'PDB · ' + it.id, '#/molecule/' + it.id, [it.id, it.marker?.symbol, it.marker?.uniprot]);
  add('Iron · heme A 142', '4HHB · atom', '#/molecule/4HHB/4431', ['iron', 'Fe', 'heme']);
  add('Alpha carbon · ASN A 68', '4NEF · atom', '#/molecule/4NEF/494', ['AQP2 CA']);
  for (const it of data.scans?.scans || []) add(it.title, it.whole ? 'Whole-organ scan' : 'Kidney scan', '#/scan/' + it.id, [it.id, it.organ, 'HiP-CT']);
  for (const it of data.tissue.items) {
    const link = '#/tissue/' + it.id;
    add(shortTitle(it), it.organ + ' · diagram', link, [it.organId, it.organ]);
    for (const c of it.cells)
      add(
        c.label || c.group.replaceAll('_', ' '),
        shortTitle(it),
        link + '/' + encodeURIComponent(c.group),
        [c.id, c.group],
        null,
        data.terms[c.id]?.s,
      );
  }
  for (const [sex, promise] of Object.entries(bodies))
    promise
      .then((cat) => {
        const seen = new Map();
        for (const n of Object.values(cat.nodes)) seen.set(n.l, (seen.get(n.l) || 0) + 1);
        for (const [key, n] of Object.entries(cat.nodes)) {
          const raw = key.replace(/^(VH|Allen|NIH)_[MF]_/i, '').replaceAll('_', ' ');
          const text = n.l && seen.get(n.l) > 1 ? n.l + ' (' + raw + ')' : n.l || raw;
          add(
            text,
            names[sex],
            '#/body/' + sex + '/' + encodeURIComponent(key),
            [key, n.l, n.o],
            sex,
            data.terms[n.o]?.s,
          );
        }
        if (document.activeElement === input && input.value) run();
      })
      .catch(() => {
        input.title = 'A model index was unavailable. Reload to retry.';
      });
  let hits = [],
    active = 0;
  function hide() {
    input.parentNode.classList.remove('searching');
    scope = 'All';
    out.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }
  function pick(i) {
    const entry = hits[i];
    if (!entry) return;
    hide();
    input.value = '';
    input.blur();
    closePanels();
    let url = entry.link;
    if (state.level === 'organ') {
      if (url.startsWith('#/body/')) url = url.replace('#/body/', '#/organ/');
      if (url.startsWith('#/anatomy/part/')) url = url.replace('#/anatomy/part/', '#/organ/z/');
    }
    location.hash = url;
  }
  function run() {
    const q = clean(toEnglish(input.value));
    if (!q && !box.contains(document.activeElement)) return hide();
    box.classList.add('searching');
    for (const btn of categories.children)
      btn.setAttribute('aria-pressed', String(btn.dataset.scope === scope));
    if (!q && scope === 'All') {
      found.textContent = 'Quick access';
      hits = [
        ['Whole body', 'Anatomy tree', 'organ/regional/all'],
        ['Heart', '24 CT model regions', 'organ/ct-heart'],
        ['Heart valves and chambers', 'HRA female', 'organ/female/VH_F_heart'],
        ['Torso CT', '109 labels · Three planes', 'organ/ct-atlas?sections=1'],
        ['Brain MRI', '193 automated labels', 'organ/brain-mri?sections=1'],
        ['Walking', 'OpenSim · movement and forces', 'organ/gait'],
        ['4D flow MRI', 'Blood velocity', 'organ/cmr-flow'],
        ['Heartbeat', 'Gated CT', 'organ/beat?play=1'],
        ['Breathing', '4D MRI', 'organ/breath?play=1'],
        ['Eye focus', 'Optics model', 'organ/eye?play=1'],
        ['Stomach', 'VOXEL-MAN', 'organ/sio-stomach'],
        ['Nerves', 'Z-Anatomy', 'organ/regional/nerves'],
        ['Anatomy index', 'Evidence and tables', 'reference'],
      ].map(([text, kind, path]) => ({ text, kind, link: '#/' + path }));
      out.replaceChildren();
      out.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      extend();
      highlight(0);
      return;
    }
    hits = [];
    active = 0;
    const tokens = q.split(/\s+/);
    for (const entry of index) {
      if (scope !== 'All' && scope !== entry.scope) continue;
      let rank = entry.keys.includes(q)
        ? 0
        : entry.keys.some((k) => k.startsWith(q))
          ? 1
          : entry.keys.some((k) => k.includes(q))
            ? 2
            : 3;
      if (rank === 3 && tokens.length > 1 && tokens.every((k) => entry.terms.includes(k)))
        rank = q.includes(entry.keys[0]) ? 2.15 : 2.5;
      const syn = rank === 3 && entry.synonyms.find((x) => clean(x).includes(q));
      if (rank === 3 && !syn) continue;
      hits.push({
        ...entry,
        rank:
          rank * 4 +
          (state.level === 'anatomy' && entry.link.startsWith('#/anatomy/') ? -3 : 0) +
          (entry.sex ? (entry.sex !== state.sex ? 1 : 0) : 2),
        syn,
      });
    }
    hits.sort(
      (a, b) =>
        a.rank - b.rank ||
        Number(a.link.startsWith('#/anatomy/part/')) - Number(b.link.startsWith('#/anatomy/part/')) ||
        a.text.length - b.text.length,
    );
    found.textContent = hits.length.toLocaleString() + (hits.length === 1 ? ' match' : ' matches');
    if (q.length >= 2 && ['All', 'Library'].includes(scope))
      hits.splice(Math.min(5, hits.length), 0, {
        text: 'Search all reference tables for “' + input.value.trim() + '”',
        kind: 'HuBMAP · ASCT+B',
        link: '#/reference/all/' + encodeURIComponent(input.value.trim()),
      });
    out.replaceChildren();
    out.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    out.scrollTop = 0;
    if (!hits.length) out.append(el('li', { text: 'No matching entry. Try a name, synonym or ID.' }));
    extend();
    highlight(0);
  }
  function extend() {
    out.querySelector('.more-results')?.remove();
    const start = out.children.length;
    hits.slice(start, start + 35).forEach((r, i) => {
      const note = r.syn ? ' · ' + (r.sex ? 'Uberon' : 'ontology') + ' synonym “' + r.syn + '”' : '';
      out.append(
        el(
          'li',
          { role: 'option', id: 'hit-' + (start + i), onclick: () => pick(start + i) },
          icon(symbols[r.scope || scopeFor(r.link)]),
          el('span', { text: r.text }),
          el('small', { text: r.kind + note }),
        ),
      );
    });
    if (out.children.length < hits.length)
      out.append(
        el(
          'li',
          { class: 'more-results' },
          el('button', { class: 'btn', text: 'More results', onclick: extend }),
        ),
      );
  }
  function highlight(i) {
    if (!hits.length) return;
    active = Math.max(0, Math.min(hits.length - 1, i));
    if (!out.querySelector('#hit-' + active)) extend();
    const row = out.children[active];
    out.querySelector('.on')?.setAttribute('aria-selected', 'false');
    out.querySelector('.on')?.classList.remove('on');
    row.classList.add('on');
    row.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', row.id);
    row.scrollIntoView({ block: 'nearest' });
  }
  input.onfocus = input.oninput = run;
  input.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      hide();
      trigger.focus();
      return;
    }
    if (out.hidden) return;
    if (e.key === 'Enter') pick(active);
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      highlight(active + (e.key === 'ArrowDown' ? 1 : -1));
    }
  };
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search')) hide();
  });
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    if (
      (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) ||
      (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.target.matches('input,textarea,select'))
    ) {
      e.preventDefault();
      open();
    }
  });
}
