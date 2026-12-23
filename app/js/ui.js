// Small DOM helpers shared by all views.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'text') n.textContent = v; else if (k === 'html') n.innerHTML = v; else if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v);
  }
  n.append(...kids.filter((k) => k != null));
  return n;
}

// Ontology ids link to the term's own page for Uberon and Cell Ontology (OBO PURL, the same form the HRA tables use).
export function termLink(id) {
  if (!id) return '<span>no ontology id in the HRA table</span>';
  const m = /^(UBERON|CL):(\d+)$/.exec(id);
  return m ? `<a href="http://purl.obolibrary.org/obo/${m[1]}_${m[2]}" target="_blank" rel="noopener">${esc(id)}</a>` : `<span>${esc(id)}</span>`;
}

export function defBlock(id, term, label, table = 'The HRA table') {
  if (term && term.d) {
    const src = term.via ? `Uberon term ${term.via} ("${term.n}"), written for many species, not only humans. Uberon cross-references that term to ${id}; a cross-reference is not a statement that the two are identical` : id.startsWith('CL:') ? 'Cell Ontology' : 'Uberon, written for many species, not only humans';
    const refs = (term.r || []).filter((r) => !/^https?:/i.test(r)).slice(0, 6).join(', ');
    return el('div', { class: 'def' }, el('span', { text: term.d }),
      el('small', { text: `Definition: ${src}.${term.via && label && label.toLowerCase() !== term.n.toLowerCase() ? ` ${table} calls this part "${label}"; the Uberon term is named "${term.n}".` : ''}${refs ? ' Its references: ' + refs + '.' : ''}${!term.via && term.s?.length ? ' Exact synonyms given there: ' + term.s.slice(0, 8).join(', ') + '.' : ''}` }));
  }
  let why = 'The source table gives no ontology id for this part, so no definition is shown.';
  if (id) why = id.startsWith('FMA') ? (term?.via ? `This part has a Foundational Model of Anatomy id. Uberon cross-references it from ${term.via} ("${term.n}"), which has no definition text.` : 'This part has a Foundational Model of Anatomy id. Its definition text is not bundled, and Uberon does not cross-reference it from exactly one term, so none is shown.') : 'No definition was found for this id in the bundled ontologies.';
  return el('div', { class: 'note', text: why });
}

export const doiLink = (doi) => {
  if (!doi) return '';
  const d = String(doi).replace(/^https?:\/\/doi\.org\//, '');
  return `<a href="https://doi.org/${esc(d)}" target="_blank" rel="noopener">${esc(d)}</a>`;
};

// Evidence labels: what kind of thing is on screen, and how it relates to the other levels.
// The atlas never claims a link between levels that its sources do not give.
const EVIDENCE = {
  model: 'Reference 3D model',
  drawing: 'Expert illustration',
  structure: 'Experimental structure',
  ontology: 'Ontology text',
  library: 'External library',
  scan: 'Measured scan',
  table: 'Published table',
};
export function evidence(kind, what, relation) {
  return el('div', { class: 'ev ev-' + kind }, el('b', { text: EVIDENCE[kind] }), el('span', { text: what }),
    relation ? el('small', { text: relation }) : null);
}

// One header for every page that scrolls: what this is, one line about it, then its actions.
export function pageHead(title, about, ...actions) {
  return el('div', { class: 'section-head' },
    el('div', {}, el('h1', { text: title }), about ? el('p', {}, ...[about].flat()) : null),
    actions.length ? el('div', { class: 'tools' }, ...actions) : null);
}
// The same information at the top of a side list.
export const paneHead = (title, about) =>
  el('div', { class: 'pane-head' }, el('h1', { text: title }), el('p', { text: about }));

// How a picture is made, one click away from its tools.
export const drawn = (text) =>
  el('details', { class: 'drawn' }, el('summary', { text: 'How it is drawn' }), el('p', { text }));
