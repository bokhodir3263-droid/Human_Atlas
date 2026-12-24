// How often scans find something in people without symptoms, at two ages. Published numbers, drawn as they are.
import { el } from './ui.js';
import { cite } from './cite.js';
import { painless } from './explore-facts.mjs';

export async function findingsView(root, { facts }) {
  const chart = el('figure', { class: 'ex-find', role: 'group', 'aria-label': 'Share of people without symptoms' });
  chart.append(
    el('figcaption', {}, el('b', { text: 'Share of people without symptoms' }), el('span', { class: 'ex-legend' }, el('span', {}, el('i', { style: '--dot:var(--accent)' }), 'At 20 years'), el('span', {}, el('i', { style: '--dot:var(--pick)' }), 'At 80 years'))),
  );
  for (const [name, young, old] of painless.rows)
    chart.append(
      el(
        'div',
        { class: 'row', title: name },
        el('span', { text: name }),
        el('div', { class: 'track', style: `--a:${young}%;--b:${old}%` }, el('i'), el('b', { class: 'young', 'data-value': young + '%' }), el('b', { class: 'old', 'data-value': old + '%' })),
      ),
    );
  chart.append(el('div', { class: 'row scale', 'aria-hidden': 'true' }, el('span'), el('div', {}, ...[0, 25, 50, 75, 100].map((v) => el('small', { text: v + '%', style: 'left:' + v + '%' })))));
  root.append(el('div', { class: 'ex-sheet' }, chart));
  const table = el('table', { class: 'ex-table' }, el('tr', {}, ...['Finding', '20 years', '80 years'].map((t) => el('th', { text: t }))));
  for (const [name, young, old] of painless.rows) table.append(el('tr', {}, el('td', { text: name }), el('td', { text: young + '%' }), el('td', { text: old + '%' })));
  facts.append(el('h2', { text: 'The same as a table' }), table, cite(painless.source), el('p', { class: 'quiet', text: 'Both ages come from the summary of the paper. The ages in between were not checked, so they are not drawn.' }));
  return { report: () => ({ rows: painless.rows.length }) };
}
