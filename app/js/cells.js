import { el, doiLink } from './ui.js';

// Associations in the HRA table are class-level markers, never measurements in this specimen.
export function kidneyExplorer(data) {
  const { cells, source, caveat } = data.markers;
  const entries = data.molecules.items.filter((it) => it.set === 'marker');
  const rows = [];
  for (const t of data.tissue.items.filter((t) => t.organ === 'Kidney')) {
    for (const c of t.cells) {
      const record = cells[c.id];
      if (!record || c.type === 'AS') continue;
      const matches = [];
      for (const it of entries) {
        const types = ['genes', 'proteins'].filter((type) =>
          record[type].some((g) => g.id === it.marker.hgnc && g.symbol === it.marker.symbol),
        );
        if (types.length) matches.push({ it, types });
      }
      rows.push({ c, t, matches });
    }
  }
  const table = el('div', { class: 'matrix' });
  const buttons = el('div', { class: 'filter-row' });
  const region = el(
    'section',
    { class: 'cell-explorer' },
    el('h2', { class: 'section-title', text: 'Kidney cells and markers' }),
    el('p', {
      text: 'Follow a cell type to its illustration or explore a related protein structure from a separate experiment. A marker alone cannot identify a cell.',
    }),
    el('p', {
      class: 'idline',
      html: 'HuBMAP ASCT+B · ' + source.version + ' · ' + source.license + ' · ' + doiLink(source.doi),
    }),
    buttons,
    table,
    el(
      'details',
      { class: 'more' },
      el('summary', { text: 'How to interpret these links' }),
      el('p', { text: caveat }),
    ),
  );
  const pick = (marker) => {
    for (const b of buttons.children) b.setAttribute('aria-pressed', String(b.value === marker));
    table.replaceChildren();
    for (const { c, t, matches } of rows) {
      if (marker && !matches.some(({ it }) => it.marker.symbol === marker)) continue;
      const row = el(
        'div',
        { class: 'association' },
        el(
          'a',
          { href: '#/tissue/' + t.id + '/' + encodeURIComponent(c.group) },
          el('img', { src: '../data/previews/' + t.id + '.webp', alt: '', loading: 'lazy' }),
          el(
            'span',
            {},
            el('b', { text: c.label }),
            el('small', { text: c.id + ' · ' + c.group.replaceAll('_', ' ') }),
          ),
        ),
      );
      for (const { it, types } of matches)
        row.append(
          el(
            'a',
            { class: 'btn small', href: '#/molecule/' + it.id },
            el('b', { text: it.marker.symbol + ' ↗' }),
            el('small', { text: types.map((x) => x.slice(0, -1)).join(' + ') }),
          ),
        );
      if (!matches.length) row.append(el('small', { text: 'No linked structure in this collection' }));
      table.append(row);
    }
  };
  for (const key of ['', ...entries.map((it) => it.marker.symbol)])
    buttons.append(
      el('button', { value: key, class: 'btn', text: key || 'All diagrams', onclick: () => pick(key) }),
    );
  pick('');
  return region;
}
