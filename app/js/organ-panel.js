// The right side of a model with several parts. It is only about the model on this page:
// what can be picked, what is picked, and what can be done with it. Links to other pages stay
// closed inside “See it on other pages” and name the page they open.
import { el } from './ui.js';
import { icon } from './icons.js';
import { scanFor } from './scan-views.mjs';

// Organs offered as buttons. Each one shows up only if the open model names it.
const organs = [
  ['Brain', 'brain', /^brain$/i],
  ['Heart', 'heartOrgan', /^heart$/i],
  ['Lungs', 'lung', /^lungs?$/i],
  ['Left lung', 'lung', /^left lung and bronchi$/i],
  ['Right lung', 'lung', /^right lung and bronchi$/i],
  ['Liver', 'liver', /^liver$/i],
  ['Stomach', 'stomach', /^stomach$/i],
  ['Pancreas', 'pancreas', /^pancreas(, nsn| and ducts)?$/i],
  ['Spleen', 'spleen', /^spleen$/i],
  ['Kidneys', 'kidney', /^kidneys?$/i],
  ['Left kidney', 'kidney', /^left kidney$/i],
  ['Large intestine', 'organs', /^(large intestine|colon)(, nsn)?$/i],
  ['Thyroid gland', 'thyroid', /^thyroid gland$/i],
  ['Eyes', 'iris', /^eyes?$/i],
];
export function organPanel({ tree, body, buttons }) {
  const hint = body
    ? 'Click the body, a row of the tree or an organ below. The model stays open.'
    : 'Click the model or a row of the tree. Its name and tools appear here.';
  const idle = el('section', { class: 'org-idle' }, el('h2', { text: 'Pick a part' }), el('p', { text: hint }));
  if (body) {
    const found = new Set(),
      list = el('div', { class: 'org-quick' });
    for (const [name, key, pattern] of organs) {
      const node = tree.find(pattern);
      // “Kidneys” already covers the left one.
      if (!node || (name.startsWith('Left') && found.has(name.slice(5) + 's'))) continue;
      found.add(name);
      list.append(el('button', { type: 'button', onclick: () => tree.go(node) }, icon(key), el('span', { text: name })));
    }
    if (found.size) idle.append(list);
  }
  return el('aside', { class: 'org-panel', 'aria-label': 'Picked part' }, idle, tree.dock, el('div', { class: 'org-keep' }, ...buttons));
}

// Pages that show the picked part in another way, with the name of the page in plain sight.
export function otherPages({ items, item, isZ, overview }) {
  const specimens = new Map(items.filter((m) => m.source === 'sio' && !m.parent).map((m) => [m.title.toLowerCase(), m]));
  const link = (text, page, href) => el('a', { href }, el('b', { text }), el('small', { text: page }));
  return (node) => {
    if (!node.parent) return [];
    const list = [],
      title = node.title.toLowerCase().trim(),
      bare = title.replace(/ and (bronchi|ducts|pericardium)$|, nsn$| · (left|right)$/g, ''),
      names = [title, bare, bare.replace(/^(left|right) /, ''), bare.replace(/^(left|right) /, '') + 's', bare + ' and pericardium', 'left ' + bare];
    const cut = names.map((n) => specimens.get(n)).find(Boolean);
    if (cut) list.push(link('Look inside in color photographs', 'Anatomy · Organs', cut.route));
    const scan = scanFor(bare.replace(/^(left|right) /, ''));
    if (scan) list.push(link('Cut open a real scanned organ', 'Scans · Whole organs', '#/scan/' + scan));
    if (isZ && !node.children.length)
      list.push(link('Study its nerves and neighbours', 'Anatomy · Regions and nerves', '#/anatomy/part/' + encodeURIComponent(node.key)));
    if (overview) list.push(link('Open it in full detail', 'Anatomy · Whole body', node.entry.route));
    return list;
  };
}
