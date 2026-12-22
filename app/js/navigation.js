// The header: five sections, the pages of the open section, pinned pages and saved views.
// Pins are user preferences. Only local atlas fragment routes are ever saved.
import { el } from './ui.js';
import { icon } from './icons.js';
import { studyDialog } from './organ-studies.js';
import { sections, sectionById, pages, pageById, locate } from './site-map.mjs';

const $ = (s) => document.querySelector(s);
const phone = matchMedia('(max-width: 920px)');
const MAX_PINS = 5;

// "All studies" opens a list. The fallback route keeps open-in-new-tab and copy-link useful.
export function collectionLink(a, id) {
  if (id !== 'motion') return;
  a.setAttribute('aria-haspopup', 'dialog');
  a.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    a.closest('dialog')?.close();
    closeMenu();
    studyDialog();
  });
}

const readList = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem('atlas.' + key));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const persist = (key, list) => {
  try {
    localStorage.setItem('atlas.' + key, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
};
let pins = [...new Set(readList('shortcuts').filter((k) => pageById.has(k)))].slice(0, MAX_PINS);
let active = 'organ';
// A page can remember where you were: the selected body part, or the open molecule.
const latest = new Map();
export function setPageLink(id, href) {
  latest.set(id, href);
  for (const a of document.querySelectorAll(`.top [data-page="${id}"]`)) a.href = href;
}
export const pageHref = (id) => latest.get(id) || '#/' + pageById.get(id).route;
export const pinnedPages = () => pins.map((id) => pageById.get(id));

const tool = (key, name, onclick) =>
  el('button', { type: 'button', 'aria-label': name, title: name, onclick }, icon(key));
function pageLink(page, detail) {
  const a = el(
    'a',
    {
      href: pageHref(page.id),
      'data-page': page.id,
      title: detail ? null : page.note,
      'aria-current': page.id === active ? 'page' : null,
    },
    detail ? icon(page.glyph) : null,
    detail
      ? el('span', {}, el('b', { text: page.title }), el('small', { text: page.note }))
      : page.title,
  );
  collectionLink(a, page.id);
  return a;
}
let drawn;
function drawPages() {
  const { section } = pageById.get(active);
  for (const a of $('.top .levels').children) {
    const on = a.dataset.section === section;
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
  const bar = $('.page-bar');
  const key = section + pins.join();
  if (drawn === key) {
    for (const a of bar.querySelectorAll('.pages a'))
      if (a.dataset.page === active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
  } else {
    drawn = key;
    const list = pages.filter((p) => p.section === section && p.bar);
    bar.replaceChildren(
      el(
        'nav',
        { class: 'pages', 'aria-label': sectionById.get(section).title + ' pages' },
        ...list.map((p) => pageLink(p)),
      ),
    );
    if (pins.length)
      bar.append(
        el(
          'nav',
          { class: 'pins', 'aria-label': 'Pinned pages' },
          icon('pin'),
          ...pins.map((id) => pageLink(pageById.get(id))),
        ),
      );
  }
  bar.querySelector('.pages [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
export function markSection(level, parts) {
  closeMenu();
  active = locate(level, parts);
  drawPages();
  return pageById.get(active);
}

// On small screens a section opens the list of its pages instead of its first page.
let menu;
function closeMenu(refocus) {
  if (!menu) return;
  const { box, tab } = menu;
  menu = null;
  box.remove();
  tab.setAttribute('aria-expanded', 'false');
  if (refocus) tab.focus();
}
function openMenu(tab) {
  const same = menu?.tab === tab;
  closeMenu();
  if (same) return;
  const { id, title } = sectionById.get(tab.dataset.section);
  const list = el(
    'nav',
    { id: 'section-menu', class: 'section-menu', 'aria-label': title + ' pages' },
    ...pages.filter((p) => p.section === id && p.bar).map((p) => pageLink(p, true)),
  );
  const box = el('div', { class: 'section-sheet', onclick: (e) => e.target === box && closeMenu(true) }, list);
  // Choosing the page that is already open changes no address, so close here too.
  list.addEventListener('click', (e) => e.target.closest('a') && closeMenu());
  box.addEventListener('keydown', (e) => {
    const links = [...list.children];
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (e.key === 'Escape') {
      e.stopPropagation();
      closeMenu(true);
    } else if (step) {
      e.preventDefault();
      links[(links.indexOf(document.activeElement) + step + links.length) % links.length].focus();
    }
  });
  $('.top').append(box);
  menu = { box, tab };
  tab.setAttribute('aria-expanded', 'true');
  (list.querySelector('[aria-current]') || list.firstChild).focus({ preventScroll: true });
}
function topics(dialog) {
  const contents = el('div', { class: 'atlas-topics' });
  const list = el('div', { class: 'shortcut-basket' });
  const all = el('div', { class: 'shortcut-options' });
  const msg = el('div', { role: 'status', class: 'nav-note' });
  function update() {
    msg.textContent = pins.length
      ? `${pins.length} of ${MAX_PINS} pinned. They come first in All views and beside the page tabs on wide screens.`
      : 'Pin up to five pages. They come first in All views and beside the page tabs on wide screens.';
    list.replaceChildren();
    all.replaceChildren();
    pins.forEach((k, i) => {
      const { title: name, glyph: which } = pageById.get(k);
      const move = (offset) => {
        pins.splice(i, 1);
        pins.splice(i + offset, 0, k);
        save();
        list.children[i + offset]?.querySelector('button:not(:disabled)')?.focus();
      };
      const left = tool('arrow-up', 'Move ' + name + ' up', () => move(-1));
      const right = tool('arrow-down', 'Move ' + name + ' down', () => move(1));
      const unpin = tool('pin-off', 'Unpin ' + name, () => {
        pins.splice(i, 1);
        save();
      });
      left.disabled = i === 0;
      right.disabled = i === pins.length - 1;
      list.append(el('div', {}, icon(which), el('strong', { text: name }), left, right, unpin));
    });
    for (const { id: k, title: name, glyph: which, note: title } of pages) {
      if (pins.includes(k)) continue;
      all.append(
        el(
          'button',
          {
            type: 'button',
            title,
            'aria-label': 'Pin ' + name,
            onclick: () => {
              if (pins.length === MAX_PINS) {
                msg.textContent = 'Unpin a page first. Five are already pinned.';
                msg.scrollIntoView({ block: 'nearest' });
                return;
              }
              pins.push(k);
              save();
            },
          },
          icon(which),
          name,
          icon('plus'),
        ),
      );
    }
  }
  function save() {
    drawPages();
    update();
    if (!persist('shortcuts', pins)) msg.textContent = 'Unable to save changes in this browser.';
  }
  const reset = el(
    'button',
    {
      class: 'btn',
      onclick: () => {
        pins = [];
        save();
      },
    },
    icon('reset'),
    'Unpin all',
  );
  const finish = el('button', { class: 'btn accent', text: 'Done', onclick: () => dialog.close() });
  contents.append(
    msg,
    list,
    el('h3', { text: 'All pages' }),
    all,
    el('div', { class: 'nav-actions' }, reset, finish),
  );
  update();
  return contents;
}
function safeRoute(raw) {
  if (typeof raw !== 'string' || !/^#\/[a-z][a-z-]*(?:\/|\?|$)/.test(raw) || raw.length > 64000) return '';
  const i = raw.indexOf('?');
  if (i < 0) return raw;
  const q = new URLSearchParams(raw.slice(i + 1));
  q.delete('pair');
  q.delete('play');
  return raw.slice(0, i) + (q.size ? '?' + q : '');
}
const validView = (v) => v && typeof v.name === 'string' && safeRoute(v.route) === v.route && v.route;
async function savedViews(modal) {
  const content = el('div', { class: 'bookmark-page' });
  const dialog = modal('Saved views', content);
  dialog.classList.add('nav-saved');
  const form = el('form', { class: 'nav-name' });
  const name = el('input', {
    type: 'text',
    'aria-label': 'View name',
    placeholder: 'Name this view',
    maxlength: 90,
    required: true,
  });
  const save = el('button', { type: 'submit', class: 'btn accent' }, icon('bookmark'), 'Save view');
  const list = el('div', { class: 'nav-views' });
  const msg = el('div', {
    class: 'nav-note',
    role: 'status',
    text: 'Saved in this browser. Recordings reopen paused.',
  });
  content.append(form, msg, list);
  let views = readList('savedViews').filter(validView);
  const store = () => {
    if (!persist('savedViews', views)) {
      msg.textContent = 'Unable to save in this browser.';
      return false;
    }
    return true;
  };
  function draw() {
    list.replaceChildren();
    for (const [i, v] of views.entries()) {
      const remove = tool('trash-2', 'Remove ' + v.name, () => {
        views.splice(i, 1);
        if (!store()) return;
        draw();
        msg.replaceChildren(
          'Removed ' + v.name + ' ',
          el('button', {
            text: 'Undo',
            onclick: () => {
              if (!views.some((x) => x.route === v.route)) views.splice(i, 0, v);
              if (store()) {
                msg.textContent = 'Restored';
                draw();
              }
            },
          }),
        );
      });
      const page = pageById.get(v.section) || pageById.get('organ');
      list.append(
        el(
          'div',
          {},
          el(
            'a',
            { href: v.route },
            icon(page.glyph),
            el('span', {}, el('b', { text: v.name }), el('small', { text: page.title })),
            icon('arrow'),
          ),
          remove,
        ),
      );
    }
    if (!views.length)
      list.append(
        el(
          'div',
          { class: 'empty-views' },
          icon('bookmark'),
          el('p', { text: 'Save a location to return to it here.' }),
        ),
      );
  }
  draw();
  const view = $('.view:not([hidden])');
  let label = view?.querySelector('.org-heading h1, .motion-intro h1, h1, .title')?.textContent.trim();
  let route = location.hash;
  try {
    if (document.body.dataset.level === 'organ') {
      const read = await view.querySelector('.studio-page').viewerReady;
      const state = await read();
      route = state.route;
      label = state.title || label;
      if (state.study && Number.isInteger(state.frame)) label += ' · Frame ' + (state.frame + 1);
      else if (state.selectedId) label = view.querySelector('.an-summary strong')?.textContent || label;
    } else if (document.body.dataset.level === 'anatomy') {
      const detail = {};
      $('#regional')?.contentWindow.dispatchEvent(new CustomEvent('atlas-view', { detail }));
      if (detail.url) route = new URL(detail.url).hash;
      label = detail.name || label;
    }
  } catch {
    msg.textContent = 'Wait for the view to load, then reopen Saved views.';
    return;
  }
  if (!dialog.open) return;
  route = safeRoute(route);
  if (!route) return;
  const exists = views.find((v) => v.route === route);
  name.value = (exists?.name || label || pageById.get(active).title).slice(0, 90);
  if (exists) save.replaceChildren(icon('selected'), 'Rename');
  form.append(name, save);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!name.value.trim()) {
      name.focus();
      return;
    }
    views = [
      { route, name: name.value.trim(), section: active },
      ...views.filter((v) => v.route !== route),
    ];
    if (store()) {
      msg.textContent = 'Saved in this browser.';
      save.replaceChildren(icon('selected'), 'Rename');
      draw();
    }
  };
}
export function setupNavigation({ modal, modeSelector }) {
  const nav = $('.top .levels');
  for (const { id, title, short, glyph, note } of sections) {
    const first = pages.find((p) => p.section === id);
    const tab = el(
      'a',
      {
        href: '#/' + first.route,
        'data-section': id,
        title: note,
        onclick: (e) => {
          if (!phone.matches || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          openMenu(tab);
        },
      },
      icon(glyph),
      el('b', { class: short ? 'long' : null, text: title }),
      short ? el('b', { class: 'short', 'aria-hidden': 'true', text: short }) : null,
    );
    nav.querySelector(`[data-section="${id}"]`).replaceWith(tab);
  }
  const mode = () => {
    closeMenu();
    for (const tab of nav.children)
      for (const [k, v] of [
        ['aria-haspopup', 'true'],
        ['aria-expanded', 'false'],
      ])
        if (phone.matches) tab.setAttribute(k, v);
        else tab.removeAttribute(k);
  };
  phone.addEventListener('change', mode);
  mode();
  drawPages();
  const saved = tool('bookmark', 'Saved views', () => savedViews(modal));
  saved.id = 'saved-views';
  saved.setAttribute('aria-haspopup', 'dialog');
  $('#preferences').before(saved);
  $('#preferences').setAttribute('aria-haspopup', 'dialog');
  document.addEventListener('keydown', (e) => {
    if (
      e.defaultPrevented ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.target.closest('input,select,textarea,[contenteditable]') ||
      $('dialog[open]')
    )
      return;
    if (e.key === '?') shortcuts();
    else if (e.key === 'm' && e.target === document.body) modeSelector();
    else return;
    e.preventDefault();
  });
  function shortcuts() {
    const keys = el('div', { class: 'nav-help' });
    for (const [action, key] of [
      ['Search the atlas', '/'],
      ['All views (outside controls)', 'M'],
      ['Toggle anatomy tree', '['],
      ['Focus 3D view', 'F'],
      ['Rotate a focused model', '← ↑ ↓ →'],
      ['Zoom a focused model', '+  −'],
      ['Play or pause a recording', 'Space'],
      ['Step through a recording', '←  →'],
      ['Exit focus or close dialog', 'Esc'],
      ['Keyboard shortcuts', '?'],
    ])
      keys.append(el('span', { text: action }), el('kbd', { text: key }));
    modal('Keyboard shortcuts', keys);
  }
  return {
    customize: () => {
      const box = modal('Pinned pages', el('div'));
      box.classList.add('nav-custom');
      box.append(topics(box));
    },
    shortcuts,
  };
}
