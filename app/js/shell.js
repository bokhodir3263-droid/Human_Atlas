// The frame around every page: the contents column can be folded, resized, or put away with everything else.
import { el } from './ui.js';
import { icon } from './icons.js';

const body = document.body,
  root = document.documentElement;
export const phone = matchMedia('(max-width: 920px)');
const read = (key) => {
  try {
    return localStorage.getItem('atlas.' + key);
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    if (value) localStorage.setItem('atlas.' + key, value);
    else localStorage.removeItem('atlas.' + key);
  } catch {}
};
const changed = () => document.dispatchEvent(new Event('atlas-frame'));

export const isFolded = () => body.classList.contains('folded');
export function fold(on, keep = true) {
  body.classList.toggle('folded', on);
  if (keep) write('folded', on ? '1' : '');
  changed();
}
// Bring up the controls that belong to the open page: beside it, or as a sheet on a phone.
export function openControls() {
  focusView(false);
  if (phone.matches) body.dataset.panel = 'left';
  else fold(false);
}

// Focus gives the whole window to the model. Escape brings everything back.
export const isFocused = () => body.classList.contains('immersed');
export function focusView(on) {
  if (on === isFocused()) return;
  body.classList.toggle('immersed', on);
  changed();
}

// The panel with sources and measurements stands beside the picture when it is asked for.
// A choice made with its button is remembered. One opened by picking a part lasts as long as the pick.
let kept = !!read('details');
export const hasDetails = () => body.classList.contains('details');
export function showDetails(on, keep = false) {
  if (keep) write('details', (kept = on) ? '1' : '');
  if (on === hasDetails()) return;
  body.classList.toggle('details', on);
  for (const b of document.querySelectorAll('.details-toggle')) b.setAttribute('aria-expanded', String(on));
  changed();
}
export const settleDetails = (picked) => showDetails(kept || !!picked);
export function detailsButton(panel) {
  return el(
    'button',
    {
      type: 'button',
      class: 'details-toggle',
      'aria-controls': panel.id,
      'aria-expanded': String(hasDetails()),
      onclick: () => showDetails(!hasDetails(), true),
    },
    icon('info'),
    'Details',
  );
}

export const typing = (e) =>
  e.defaultPrevented ||
  e.ctrlKey ||
  e.metaKey ||
  e.altKey ||
  e.target.closest?.('input,select,textarea,[contenteditable]') ||
  document.querySelector('dialog[open]');

export function setupShell() {
  // Inside another page there is no room for the contents.
  if (read('folded') || root.classList.contains('embed')) body.classList.add('folded');
  body.classList.toggle('details', kept);
  // The list of the open page starts where the list of pages ends.
  const contents = document.querySelector('.contents');
  new ResizeObserver(() => root.style.setProperty('--pages-h', contents.offsetHeight + 'px')).observe(contents);
  const least = 248,
    most = () => Math.max(least, Math.min(480, Math.floor(innerWidth * 0.36)));
  let width = Number(read('sidebarWidth')) || 0;
  const grip = el(
    'div',
    {
      class: 'tree-divider',
      role: 'separator',
      tabindex: 0,
      'aria-label': 'Resize the contents',
      'aria-orientation': 'vertical',
      title: 'Drag to resize. Double-click to reset.',
    },
    icon('grip-vertical'),
  );
  const actual = () => contents.getBoundingClientRect().width;
  function apply(value, keep) {
    const px = value && Math.round(Math.max(least, Math.min(value, most())));
    if (px) root.style.setProperty('--rail-w', px + 'px');
    else root.style.removeProperty('--rail-w');
    grip.setAttribute('aria-valuemin', least);
    grip.setAttribute('aria-valuemax', most());
    grip.setAttribute('aria-valuenow', px || Math.round(actual()));
    if (keep) write('sidebarWidth', (width = px || 0) ? String(px) : '');
    changed();
  }
  let pointer = null;
  const at = (e) => e.clientX - document.querySelector('main').getBoundingClientRect().left;
  grip.onpointerdown = (e) => {
    if (e.button || pointer !== null) return;
    grip.setPointerCapture((pointer = e.pointerId));
    body.classList.add('resizing');
    e.preventDefault();
  };
  grip.onpointermove = (e) => {
    if (e.pointerId === pointer) apply(at(e));
  };
  grip.onpointerup = (e) => {
    if (e.pointerId === pointer) apply(at(e), true);
  };
  grip.onlostpointercapture = () => {
    pointer = null;
    body.classList.remove('resizing');
    apply(width);
  };
  grip.ondblclick = () => apply(0, true);
  grip.onkeydown = (e) => {
    const step = e.shiftKey ? 40 : 12,
      next = { ArrowLeft: actual() - step, ArrowRight: actual() + step, Home: least, End: most(), Enter: 0 };
    if (!Object.hasOwn(next, e.key)) return;
    apply(next[e.key], true);
    e.preventDefault();
  };
  document.querySelector('main').append(grip);
  apply(width);
  addEventListener('resize', () => width && apply(width));
}
