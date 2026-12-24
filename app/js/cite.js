// Links to the papers behind a sentence, and the list “What studies found” on an organ page.
import { el } from './ui.js';
import { papers, studies } from './explore-facts.mjs';

export const address = (key) => (papers[key][1].startsWith('http') ? papers[key][1] : 'https://doi.org/' + papers[key][1]);
export const cite = (keys) => {
  const out = el('small', { class: 'ex-cite' });
  [keys].flat().forEach((key, i) => out.append(...(i ? [' · '] : []), el('a', { href: address(key), target: '_blank', rel: 'noopener', translate: 'no', text: papers[key][0] })));
  return out;
};
export function studyList(key) {
  const found = studies[key];
  if (!found) return null;
  return el(
    'section',
    { class: 'ex-studies', 'aria-label': 'What studies found' },
    el('h2', { text: 'What studies found' }),
    el('ul', {}, ...found.map(([text, source]) => el('li', {}, el('span', { text }), cite(source)))),
  );
}
