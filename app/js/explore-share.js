// What a view can become: a link, a frame on another website, or a step of a lesson.
import { el } from './ui.js';
import { icon } from './icons.js';
import { addStep, lessonLink } from './guides.js';
import { organs, viewRoute, parts } from './explore-data.mjs';

export const siteAddress = () => location.href.split(/[?#]/)[0];
export const embedCode = (hash, title) =>
  `<iframe src="${siteAddress()}?embed=1${hash.replace(/&/g, '&amp;')}" title="${title.replace(/["<>&]/g, '')} · Human Atlas" width="100%" height="560" style="border:0" loading="lazy" allow="fullscreen"></iframe>`;

export function organLesson(organ) {
  const o = organs[organ];
  // One view of every part that has something to show
  const steps = parts.map((p) => o.views.find((v) => v.part === p.id && v.kind !== 'gap')).filter(Boolean);
  return { name: o.title, steps: steps.map((v) => [viewRoute(organ, v), v.title, v.about]) };
}
async function copy(text, button) {
  const label = button.querySelector('span');
  try {
    await navigator.clipboard.writeText(text);
    label.textContent = 'Copied';
  } catch {
    label.textContent = 'Select the text and copy it';
  }
}
export function useDialog({ organ, view, address }) {
  const link = siteAddress() + address,
    code = embedCode(address, view.title);
  const row = (title, note, text, name) => {
    const field = el('textarea', { readonly: '', rows: name === 'Copy link' ? 2 : 4, 'aria-label': title, spellcheck: 'false' });
    field.value = text;
    field.style.minHeight = '0';
    field.onfocus = () => field.select();
    const button = el('button', { type: 'button', class: 'btn', onclick: () => copy(text, button) }, icon('link'), el('span', { text: name }));
    return el('section', {}, el('h3', { text: title }), el('p', { text: note }), field, button);
  };
  const done = el('span', { role: 'status' });
  const lesson = organLesson(organ);
  const box = el(
    'dialog',
    { class: 'studio-modal ex-use-box', 'aria-label': 'Use this view' },
    el('button', { class: 'dismiss', 'aria-label': 'Close', onclick: () => box.close() }, icon('close')),
    el('h2', { text: 'Use this view' }),
    el(
      'div',
      { class: 'ex-share' },
      row('Link', 'Opens exactly this view, with the same cut, angle and selection.', link, 'Copy link'),
      row('On another website', 'Put this code into any page. The source and the licence stay visible under the picture.', code, 'Copy code'),
      el(
        'section',
        {},
        el('h3', { text: 'In a lesson' }),
        el('p', { text: 'Add this view to your presentation, or take the ready steps about this organ and change them.' }),
        el(
          'div',
          { class: 'tools' },
          el('button', { type: 'button', class: 'btn', onclick: () => (done.textContent = addStep([address.slice(2), view.title, view.about])) }, icon('plus'), 'Add this view'),
          el('a', { class: 'btn', href: lessonLink(lesson), onclick: () => box.close() }, icon('present'), 'Open the ready lesson'),
          done,
        ),
      ),
    ),
  );
  document.body.append(box);
  box.onclose = () => box.remove();
  box.addEventListener('click', (e) => {
    if (e.target !== box) return;
    const r = box.getBoundingClientRect();
    if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom) box.close();
  });
  box.showModal();
  return box;
}
