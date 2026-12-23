// The way around the atlas: six sections, the pages of each, pinned pages and saved views.
//
// Looking through a section never leaves the page you are on. A page opens only when it is chosen,
// a link into another section says so beforehand, and the way back stays in view afterwards.
// Pins are user preferences. Only local atlas fragment routes are ever saved.
import { el } from './ui.js';
import { icon } from './icons.js';
import { studyDialog } from './organ-studies.js';
import { sections, sectionById, pages, pageById, locate } from './site-map.mjs';
import { phone, isFolded, fold, setupShell, typing } from './shell.js';

const $ = (s) => document.querySelector(s);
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
const here = () => pageById.get(active).section;
// A page can remember where you were: the selected body part, or the open molecule.
const latest = new Map();
export function setPageLink(id, href) {
  latest.set(id, href);
  for (const a of document.querySelectorAll(`:is(.contents, .section-menu) [data-page="${id}"]`)) a.href = href;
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
    icon(page.glyph),
    detail
      ? el('span', {}, el('b', { text: page.title }), el('small', { text: page.note }))
      : el('b', { text: page.title }),
  );
  collectionLink(a, page.id);
  return a;
}

// The contents column lists the pages of the section you are in. The list of the open page,
// such as the anatomy tree or the scans, stands directly under it.
let drawn;
function drawPages() {
  const section = here(),
    { title } = sectionById.get(section);
  for (const tab of $('.levels').children) {
    const on = tab.dataset.section === section;
    tab.classList.toggle('on', on);
    if (on) tab.setAttribute('aria-current', 'true');
    else tab.removeAttribute('aria-current');
  }
  $('#here').textContent = pageById.get(active).title;
  const box = $('.contents');
  const key = section + pins.join();
  if (drawn === key) {
    for (const a of box.querySelectorAll('[data-page]'))
      if (a.dataset.page === active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    return;
  }
  drawn = key;
  box.replaceChildren(
    el(
      'div',
      { class: 'contents-head' },
      el('h2', { text: title }),
      Object.assign(tool('panel-left-close', 'Hide the contents', () => fold(true)), {
        id: 'fold',
        title: 'Hide the contents ( [ )',
      }),
    ),
    el(
      'nav',
      { class: 'pages', 'aria-label': title + ' pages' },
      ...pages.filter((p) => p.section === section && p.bar).map((p) => pageLink(p)),
    ),
  );
  if (pins.length)
    box.append(
      el(
        'nav',
        { class: 'pins', 'aria-label': 'Pinned pages' },
        el('h3', {}, icon('pin'), 'Pinned'),
        ...pins.map((id) => pageLink(pageById.get(id))),
      ),
    );
}

// The way back after a link led into another section. It reopens the exact earlier view.
let left = null,
  chosen = false;
function comeFrom(from) {
  left = from;
  const back = $('#return');
  back.hidden = !from;
  document.body.classList.toggle('came-from', !!from);
  if (!from) return;
  back.href = from.hash;
  back.title = 'Back to ' + from.title;
  back.replaceChildren(icon('arrow'), el('span', { text: 'Back to ' + from.title }));
}
let before = '';
export function markSection(level, parts) {
  closeMenu();
  const was = pageById.get(active),
    first = !drawn;
  active = locate(level, parts);
  const now = pageById.get(active);
  if (left && left.hash === location.hash) comeFrom(null);
  else if (!first && was.section !== now.section)
    comeFrom(chosen || !before || before === location.hash ? null : { hash: before, title: was.title });
  else if (chosen) comeFrom(null);
  chosen = false;
  drawPages();
  return now;
}

// The pages of any section, over the contents column. On phones it is a sheet above the sections.
let menu;
function closeMenu(refocus) {
  if (!menu) return;
  const { box, tab } = menu;
  menu = null;
  box.remove();
  document.body.classList.remove('browsing');
  tab.setAttribute('aria-expanded', 'false');
  if (refocus) tab.focus();
}
function openMenu(tab) {
  const same = menu?.tab === tab;
  closeMenu();
  // The column already shows the pages of this section.
  if (same || (tab.dataset.section === here() && !phone.matches && !isFolded())) return;
  const { id, title } = sectionById.get(tab.dataset.section);
  const list = el(
    'div',
    { class: 'pages' },
    ...pages.filter((p) => p.section === id && p.bar).map((p) => pageLink(p, true)),
  );
  const nav = el(
    'nav',
    { id: 'section-menu', class: 'section-menu', 'aria-label': title + ' pages' },
    el('div', { class: 'contents-head' }, el('h2', { text: title }), tool('close', 'Close the list', () => closeMenu(true))),
    list,
  );
  if (id !== here())
    nav.append(
      el(
        'p',
        { class: 'still-open' },
        'Still open: ',
        el('button', { type: 'button', text: pageById.get(active).title, onclick: () => closeMenu(true) }),
      ),
    );
  const box = el('div', { class: 'section-sheet', onclick: (e) => e.target === box && closeMenu(true) }, nav);
  // Choosing the page that is already open changes no address, so close here too.
  list.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) closeMenu();
  });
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
  $('.top').after(box);
  document.body.classList.add('browsing');
  menu = { box, tab };
  tab.setAttribute('aria-expanded', 'true');
  (list.querySelector('[aria-current]') || list.firstChild).focus({ preventScroll: true });
}

// A link that leaves the section carries the name of the section it opens.
function nameDestinations() {
  const main = $('main');
  const name = (a) => {
    const parts = a.getAttribute('href').replace(/^#\/?/, '').split('/');
    const home = main.contains(a) && here();
    const to = pageById.get(locate(parts[0].split('?')[0], parts))?.section;
    if (to && to !== home) a.dataset.goes = sectionById.get(to).title;
    else delete a.dataset.goes;
  };
  new MutationObserver((changes) => {
    for (const c of changes)
      for (const n of c.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.matches('a[href^="#/"]')) name(n);
        for (const a of n.querySelectorAll('a[href^="#/"]')) name(a);
      }
  }).observe(main, { childList: true, subtree: true });
}

function topics(dialog) {
  const contents = el('div', { class: 'atlas-topics' });
  const list = el('div', { class: 'shortcut-basket' });
  const all = el('div', { class: 'shortcut-options' });
  const msg = el('div', { role: 'status', class: 'nav-note' });
  function update() {
    msg.textContent = pins.length
      ? `${pins.length} of ${MAX_PINS} pinned. They come first in All views and stand under the pages of each section.`
      : 'Pin up to five pages. They come first in All views and stand under the pages of each section.';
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
    if (['organ', 'explore'].includes(document.body.dataset.level)) {
      const read = await view.querySelector('.studio-page').viewerReady;
      const state = await read();
      route = state.route || route;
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
  setupShell();
  const nav = $('.levels');
  for (const { id, title, short, glyph, note } of sections)
    nav.append(
      el(
        'button',
        {
          type: 'button',
          'data-section': id,
          title: note,
          'aria-label': title,
          'aria-expanded': 'false',
          'aria-controls': 'section-menu',
          onclick: (e) => openMenu(e.currentTarget),
        },
        icon(glyph),
        el('b', { text: short || title }),
      ),
    );
  $('#here').onclick = () => openMenu(nav.querySelector('.on') || nav.firstChild);
  phone.addEventListener('change', () => closeMenu());
  document.addEventListener('atlas-frame', () => closeMenu());
  window.addEventListener('hashchange', (e) => (before = new URL(e.oldURL).hash));
  // A page picked from a list is a decision, so no way back is offered. Links on a page do get one.
  document.addEventListener(
    'click',
    (e) => {
      const a = e.target.closest('a[href^="#/"]');
      if (!a) return;
      chosen = !!a.closest('.contents, .section-menu, .brand, .nav-modes, .nav-views, #return');
      setTimeout(() => (chosen = false), 400);
    },
    true,
  );
  nameDestinations();
  const show = tool('panel-left-open', 'Show the contents', () => fold(false));
  show.id = 'unfold';
  show.title = 'Show the contents ( [ )';
  nav.before(show);
  const saved = tool('bookmark', 'Saved views', () => savedViews(modal));
  saved.id = 'saved-views';
  saved.setAttribute('aria-haspopup', 'dialog');
  $('#language').before(saved);
  $('#preferences').setAttribute('aria-haspopup', 'dialog');
  document.addEventListener('keydown', (e) => {
    if (typing(e)) return;
    if (e.key === '?') shortcuts();
    else if (e.key === '[' && !phone.matches) fold(!isFolded());
    else if (e.key === 'm' && e.target === document.body) modeSelector();
    else if (e.key === 'Escape' && menu) closeMenu(true);
    else return;
    e.preventDefault();
  });
  function shortcuts() {
    const keys = el('div', { class: 'nav-help' });
    for (const [action, key] of [
      ['Search the atlas', '/'],
      ['All views (outside controls)', 'M'],
      ['Hide or show the contents', '['],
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
    saved: () => savedViews(modal),
    customize: () => {
      const box = modal('Pinned pages', el('div'));
      box.classList.add('nav-custom');
      box.append(topics(box));
    },
    shortcuts,
  };
}
