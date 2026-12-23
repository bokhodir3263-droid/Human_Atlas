// Which expert checked a page, when, and for what. A page nobody has checked says exactly that.
import { el } from './ui.js';
import { icon } from './icons.js';
import { catalog } from './explore-load.js';
import { fingerprint } from './review-key.mjs';
import { allViews } from './explore-data.mjs';

const issues = 'https://github.com/bokhodir3263-droid/Human_Atlas/issues/new?template=expert-review.yml';
export async function reviewNote(key, title) {
  const view = allViews.find((v) => v.key === key);
  let list = [];
  try {
    list = (await catalog('reviews')).reviews.filter((r) => r.key === key);
  } catch {}
  const now = fingerprint(view),
    valid = list.filter((r) => r.text === now),
    old = list.length > valid.length;
  const box = el('section', { class: 'ex-review', 'data-state': valid.length ? 'checked' : 'open' });
  if (valid.length) {
    box.append(el('b', {}, icon('selected'), 'Checked by an expert'));
    for (const r of valid)
      box.append(
        el('p', {}, r.link ? el('a', { href: r.link, target: '_blank', rel: 'noopener', text: r.reviewer, translate: 'no' }) : el('span', { text: r.reviewer, translate: 'no' }), el('span', { text: ' · ' + r.qualification, translate: 'no' })),
        el('p', { text: r.date }),
        el('p', { text: r.scope, translate: 'no' }),
      );
  } else {
    box.append(
      el('b', { text: 'No expert has checked this page yet' }),
      el('p', { text: old ? 'It was checked before, but its text has changed since.' : 'The recordings come from published research. The short texts were written for the atlas.' }),
    );
  }
  box.append(el('a', { href: issues + '&title=' + encodeURIComponent('Review: ' + title) + '&page=' + encodeURIComponent('explore/' + key), target: '_blank', rel: 'noopener', text: 'Are you an expert? Review it' }));
  return box;
}
