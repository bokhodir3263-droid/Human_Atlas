import {
  setupNavigation,
  markSection,
  collectionLink,
  setPageLink,
  pageHref,
  pinnedPages,
} from './navigation.js';
import { sections as groups, sectionById, pages } from './site-map.mjs';
import { studyDestinations } from './organ-studies.js';
import { sections } from './sections.js';
import { el } from './ui.js';
import { choice, fieldPage } from './field.js';
import { reloadOnce } from './steady-fetch.mjs';
import { language, languages, setLanguage, toEnglish, plain, translateFrame } from './language.js';
import { setupGuides, leaveSequence, syncGuide, learn, present, saveCurrent, research } from './guides.js';
import { closePanels } from './workspace.js';
import { openControls } from './shell.js';
import { downloadButton } from './downloads.js';
const $ = (s) => document.querySelector(s);
export const extraLevels = [
  'explore',
  'organ',
  'anatomy',
  'lab',
  'reference',
  'sections',
  'microscope',
  'radiology',
  'physiology',
  'compare',
  'learn',
  'present',
  'research',
  'downloads',
];
import { icon } from './icons.js';
import { motionRecords, motionId } from './motion-records.mjs';
export { icon };
// Addresses that can open on launch: every page and the three guided paths.
const destinations = {
  ...Object.fromEntries(pages.map((p) => [p.id, p.route])),
  kidney: 'learn/kidney',
  pancreas: 'learn/pancreas',
  blood: 'learn/blood',
};
const exhibits = [
  'sections',
  'anatomy',
  'body',
  'pancreas',
  'compare',
  'radiology',
  'blood',
  'microscope',
  'physiology',
  'kidney',
  'molecule',
];
const preference = (name, def) => localStorage.getItem('atlas.' + name) ?? def;
const keep = (name, val) => localStorage.setItem('atlas.' + name, val);
let ctx, controller, navigation;
function modal(title, content) {
  const box = el('dialog', { class: 'studio-modal', 'aria-label': title });
  const close = () => box.close();
  box.append(
    el('button', { class: 'dismiss', 'aria-label': 'Close', onclick: close }, icon('close')),
    el('h2', { text: title }),
    content,
  );
  document.body.append(box);
  box.onclose = () => box.remove();
  box.onclick = (e) => {
    if (e.target.closest('a')) close();
    else if (e.target === box) {
      const r = box.getBoundingClientRect();
      if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom) close();
    }
  };
  box.showModal();
  return box;
}
function modeSelector() {
  const menu = el('div', { class: 'mode-grid' });
  const filter = el('input', {
    type: 'search',
    placeholder: 'Find a page or study',
    'aria-label': 'Find a page or study',
  });
  const empty = el('p', { hidden: true, text: 'No page or study matches. Try a scan, an organ or a movement.' });
  const columns = [];
  function add(title, glyph, list, pinned) {
    const column = el('section', { class: pinned ? 'pinned' : null }, el('h3', {}, icon(glyph), title));
    columns.push(column);
    menu.append(column);
    for (const { id, title, glyph, note } of list) {
      const href =
        id === 'dissect'
          ? '#/body/' + ctx.state.sex + '/dissect'
          : id === 'body'
            ? '#/body/' + ctx.state.sex
            : pageHref(id);
      const link = el(
        'a',
        {
          href,
          [pinned ? 'data-pin' : 'data-mode']: id,
          onclick: (event) => {
            leaveSequence();
            ctx.tourEnd();
            closePanels();
            if (id === 'body' && ctx.state.level === 'body') {
              $('#clear-cut').click();
              $('#layers').click();
            }
            if (id === 'dissect' && ctx.state.level === 'body') {
              // Keep the current selection. A second hash navigation could race the first cut.
              event.preventDefault();
              $('#dissect').click();
              openControls();
            }
          },
        },
        icon(glyph),
        el('div', {}, el('b', { text: title }), el('small', { text: note })),
      );
      collectionLink(link, id);
      column.append(link);
    }
  }
  if (pinnedPages().length) add('Pinned', 'pin', pinnedPages(), true);
  for (const { id, title, glyph } of groups)
    add(
      title,
      glyph,
      pages.filter((p) => p.section === id),
    );
  const direct = el('section', { hidden: true });
  const studies = studyDestinations();
  menu.prepend(direct);
  const save = el('button', {
    class: 'btn',
    text: 'Add view to presentation',
    onclick: () => (save.textContent = saveCurrent()),
  });
  const foot = el(
    'div',
    { class: 'tools' },
    save,
    el('button', {
      class: 'btn',
      text: 'Saved views',
      onclick: () => {
        dialog.close();
        navigation.saved();
      },
    }),
    el('button', {
      class: 'btn',
      text: 'Sources',
      onclick: () => {
        dialog.close();
        $('#btn-sources').click();
      },
    }),
    el('button', {
      class: 'btn',
      text: 'Settings',
      onclick: () => {
        dialog.close();
        settings();
      },
    }),
  );
  const pins = el(
    'button',
    {
      class: 'btn',
      onclick: () => {
        dialog.close();
        navigation.customize();
      },
    },
    icon('pin'),
    'Pinned pages',
  );
  const dialog = modal(
    'All views',
    el('div', {}, el('div', { class: 'mode-search' }, icon('search'), filter, pins), menu, empty, foot),
  );
  dialog.classList.add('nav-modes');
  filter.oninput = () => {
    const query = plain(filter.value),
      other = plain(toEnglish(filter.value));
    menu.classList.toggle('filtered', !!query);
    const match = (value) => [query, other].some((q) => q.split(/\s+/).every((w) => plain(value).includes(w)));
    for (const section of columns) {
      const links = [...section.querySelectorAll('a')];
      for (const a of links)
        a.hidden = !match(
          [a.dataset.mode, ...[...a.querySelectorAll('b,small')].map((el) => el.textContent)].join(' '),
        );
      // A pinned page is listed in its own section too.
      section.hidden = links.every((a) => a.hidden) || (!!query && section.classList.contains('pinned'));
    }
    const results =
      query.length < 2 ? [] : studies.filter((s) => match([s.title, s.subtitle, s.keywords].join(' ')));
    direct.replaceChildren(el('h3', {}, icon('circle-play'), 'Studies'));
    for (const s of results) {
      direct.append(
        el(
          'a',
          {
            href: s.href,
            'data-study': s.id,
            onclick: () => {
              leaveSequence();
              ctx.tourEnd();
              closePanels();
            },
          },
          icon(s.glyph),
          el('div', {}, el('b', { text: s.title }), el('small', { text: s.subtitle })),
        ),
      );
    }
    direct.hidden = results.length === 0;
    empty.hidden = !direct.hidden || columns.some((section) => !section.hidden);
  };
  menu.onkeydown = (e) => {
    if (!['ArrowUp', 'ArrowDown'].includes(e.key) || !e.target.closest('a')) return;
    e.preventDefault();
    const links = [...menu.querySelectorAll('a:not([hidden])')];
    const next = links.indexOf(e.target.closest('a')) + (e.key === 'ArrowUp' ? -1 : 1);
    (links[next] || filter).focus();
  };
  filter.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      dialog.close();
      return;
    }
    if (e.isComposing) return;
    if (e.key === 'Enter') {
      // The dialog returns focus to its launcher during this same keystroke.
      // Avoid triggering its default activation a second time.
      e.preventDefault();
      menu.querySelector('a:not([hidden])')?.click();
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      menu.querySelector('a:not([hidden])')?.focus();
    }
  };
  if (innerWidth > 760) filter.focus();
}
function settings() {
  const list = el('div', { class: 'settings' });
  const heading = (key, title) => list.append(el('h3', {}, icon(key), title));
  heading('library', 'Language');
  const tongue = choice('Language', languages, language, setLanguage);
  for (const option of tongue.options ?? tongue.querySelectorAll('option')) option.setAttribute('translate', 'no');
  list.append(el('label', {}, 'Language', tongue));
  heading('tree', 'Start and anatomy tree');
  function row(name, key, values, def, effect) {
    const item = choice(name, values, preference(key, def), (v) => {
      keep(key, v);
      effect?.(v);
    });
    list.append(el('label', {}, name, item));
    return item;
  }
  row(
    'Open on launch',
    'launch',
    [
      ['last', 'The last page you used'],
      ['rotate', 'A different page each time'],
      ...groups.flatMap((g) =>
        pages.filter((p) => p.section === g.id && p.id !== 'motion').map((p) => [p.id, g.title + ': ' + p.title]),
      ),
      ['kidney', 'Guided path: Kidney to atom'],
      ['pancreas', 'Guided path: Pancreas to atom'],
      ['blood', 'Guided path: Hemoglobin and iron'],
    ],
    'organ',
  );
  row(
    'Click on a tree row',
    'treeClick',
    [
      ['highlight', 'Highlight that part'],
      ['isolate', 'Show only that part'],
    ],
    'highlight',
    (v) => (document.body.dataset.treeClick = v),
  );
  row(
    'Tree spacing',
    'treeDensity',
    [
      ['normal', 'Comfortable'],
      ['compact', 'Compact'],
    ],
    'normal',
    (v) => (document.body.dataset.treeDensity = v),
  );
  heading('palette', 'Appearance and motion');
  row(
    'Anatomy labels',
    'labels',
    [
      ['on', 'Landmarks'],
      ['off', 'Unlabeled'],
      ['study', 'Recall prompts'],
    ],
    'on',
    applyLabels,
  );
  row(
    'Body geometry',
    'quality',
    [
      ['auto', 'Progressive detail'],
      ['original', 'Original only'],
    ],
    'auto',
    (v) => {
      document.body.dataset.quality = v;
      if (location.hash.startsWith('#/organ/bp3d/')) ctx.route();
      const b = ctx.getBody();
      if (b) {
        b.requested = null;
        if (ctx.state.level === 'body') ctx.route();
      }
    },
  );
  row(
    'Camera motion',
    'motion',
    [
      ['system', 'Device preference'],
      ['reduce', 'Reduced'],
    ],
    'system',
    applyMotion,
  );
  row(
    'Theme',
    'theme',
    [
      ['bright', 'Light'],
      ['deep', 'Dark green'],
      ['ink', 'Dark gray'],
    ],
    'bright',
    applyTheme,
  );
  row(
    'Guides on stage',
    'features',
    [
      ['on', 'Show'],
      ['off', 'Hide'],
    ],
    'on',
    (v) => (document.body.dataset.features = v),
  );
  list.append(
    el('p', {
      text: 'Preferences stay in this browser. A direct link always opens the linked view. Original geometry can take longer to load.',
    }),
  );
  const box = modal('Settings', list);
  box.classList.add('nav-settings');
  list.append(
    el(
      'div',
      { class: 'nav-actions' },
      el(
        'button',
        {
          class: 'btn',
          onclick: () => {
            box.close();
            navigation.customize();
          },
        },
        icon('pin'),
        'Pinned pages',
      ),
      el(
        'button',
        {
          class: 'btn',
          onclick: () => {
            box.close();
            navigation.shortcuts();
          },
        },
        icon('keyboard'),
        'Keyboard shortcuts',
      ),
      el('a', { class: 'btn', href: '#/downloads/storage' }, icon('offline'), 'Manage storage'),
      el('button', { class: 'btn accent', text: 'Done', onclick: () => box.close() }),
    ),
  );
}
// Canvases that draw their own colours listen for this and repaint.
function applyTheme(v) {
  document.body.dataset.theme = v;
  document.dispatchEvent(new Event('atlas-theme'));
}
function applyMotion(v) {
  document.body.dataset.still = String(
    v === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const b = ctx.getBody();
  if (b) {
    b.controls.enableDamping = document.body.dataset.still !== 'true';
    if (!b.controls.enableDamping) {
      b.setAutoRotate(false);
      $('#autorotate').checked = false;
    }
  }
}
function applyLabels(v) {
  const label = $('#labels');
  label.hidden = v === 'off';
  document.dispatchEvent(new Event('atlas-labels'));
  label.dataset.state = '';
  label.classList.toggle('study', v === 'study');
  $('#dock [data-action=labels]').setAttribute('aria-pressed', String(!label.hidden));
  $('#dock [data-action=study]').setAttribute('aria-pressed', String(v === 'study'));
  if (ctx.getBody()) ctx.getBody().dirty = true;
}
function setupBody() {
  const stage = $('#view-body .stage');
  $('#body-controls .dismiss').onclick = closePanels;
  const intro = el(
    'div',
    { class: 'intro' },
    el('h1', { id: 'subject', text: 'Whole body' }),
    el('small', { class: 'idline', id: 'specimen' }),
    el('p', { id: 'hint', text: 'Drag to rotate, scroll to zoom. Select a structure to look inside.' }),
  );
  const presets = el('div', { class: 'presets' }, el('h2', { text: 'Quick views' }));
  for (const [name, pattern] of [
    ['Overview', null],
    ['Skeleton', /^skeletal/],
    ['Muscles', /^muscular/],
    [
      'Organs',
      /^(alimentary|respiratory|urinary|endocrine|digestive|genital|reproductive|male-reproductive|lymph|cardio|circulatory)/,
    ],
    ['Nerves', /^nervous/],
  ]) {
    const item = el('button', {
      text: name,
      onclick: async () => {
        const cat = ctx.getCatalog();
        if (!cat) return;
        $('#clear-cut').click();
        closePanels();
        if (pattern)
          await Promise.all(
            cat.systems.map((s) =>
              ctx.setSystem(
                s.id,
                pattern.test(s.id) ? 'on' : s.id.includes('skeletal') && name === 'Nerves' ? 'ghost' : 'off',
              ),
            ),
          );
        if (ctx.getCatalog() === cat)
          presets
            .querySelectorAll('button')
            .forEach((b) => b.setAttribute('aria-pressed', String(item === b)));
      },
    });
    presets.append(item);
  }
  $('#dock').prepend(presets);
  const guides = el(
    'div',
    { class: 'onstage-guides' },
    el('h2', { text: 'Guided paths' }),
  );
  for (const [id, name, note] of [
    ['kidney', 'Kidney', 'Down to a water channel'],
    ['pancreas', 'Pancreas', 'Down to insulin'],
    ['hbb', 'Blood', 'Down to an iron atom'],
  ]) {
    const path = id === 'hbb' ? 'blood' : id;
    guides.append(
      el(
        'a',
        { href: '#/learn/' + path },
        el(
          'span',
          { class: 'specimen-img' },
          el('img', {
            src: '../data/previews/slide-' + id + '.webp',
            alt: '',
            decoding: 'async',
            fetchpriority: 'low',
          }),
        ),
        el('span', {}, el('b', { text: name }), el('small', { text: note })),
      ),
    );
  }
  guides.append(
    el('a', {
      class: 'hpa-credit',
      href: 'https://www.proteinatlas.org/about/licence',
      target: '_blank',
      rel: 'noopener',
      text: 'Human Protein Atlas · CC BY 4.0',
    }),
  );
  const locator = el(
    'button',
    {
      id: 'locator',
      hidden: true,
      title: 'Front projection of the selected bounding-box centre. Return to whole body.',
      onclick: () => $('#btn-reset').click(),
    },
    el('span', { text: 'Location' }),
    el('span', { class: 'locator-map' }, el('img', { alt: '' }), el('i')),
    el('span', { text: '← Whole body' }),
  );
  stage.append(
    intro,
    guides,
    locator,
  );
  $('#dock [data-action=study]').addEventListener('click', () =>
    queueMicrotask(() => keep('labels', $('#labels').classList.contains('study') ? 'study' : 'on')),
  );
  for (const b of [intro, guides])
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
  $('#btn-all').addEventListener('click', () =>
    presets.querySelectorAll('button').forEach((b) => b.removeAttribute('aria-pressed')),
  );
}
export function describeBody(catalog, label) {
  if (!catalog) return;
  const bp = catalog.sex === 'bp3d' || catalog.model === 'bodyparts3d';
  if (!label && ctx.getBody()?.sex !== catalog.sex)
    document.querySelectorAll('.presets button').forEach((b) => b.removeAttribute('aria-pressed'));
  $('#subject').textContent = label || 'Whole body';
  $('#subject').title = label || 'Whole body';
  $('#specimen').textContent = bp ? 'BodyParts3D 3.0' : 'HuBMAP, ' + catalog.sex + ' donor';
  $('#hint').textContent = label
    ? 'Read its source, show only this part or hide it.'
    : 'Drag to rotate, scroll to zoom. Select a structure to look inside.';
  $('#stage-caption').textContent =
    (bp
      ? 'BodyParts3D · © The Database Center for Life Science · CC BY-SA 2.1 Japan'
      : 'HuBMAP HRA · ' + catalog.sex + ' · CC BY 4.0') +
    (document.body.dataset.quality === 'original' ? ' · Original' : ' · Progressive detail');
  document.body.classList.toggle('has-selection', !!label);
  const position = label && ctx.getBody()?.locator(ctx.state.selected);
  $('#locator').hidden = !position;
  if (position) {
    $('#locator img').src = ctx.DATA + 'previews/' + catalog.sex + '.webp';
    $('#locator i').style.left = position[0] + '%';
    $('#locator i').style.top = position[1] + '%';
  }
}
export function setupStudio(context) {
  ctx = context;
  setupGuides(ctx);
  for (const level of extraLevels)
    $('main').append(
      el(
        'section',
        { id: 'view-' + level, class: 'view', hidden: true },
        el('div', { class: 'grid-wrap studio-page' }),
      ),
    );
  $('#modes').prepend(icon('grid'));
  $('#modes').onclick = modeSelector;
  $('#preferences').append(icon('settings'));
  $('#preferences').onclick = settings;
  $('#modes').after(downloadButton());
  const [code, name] = languages.find(([id]) => id !== language);
  $('#language').textContent = code.toUpperCase();
  for (const [k, v] of Object.entries({ title: name, 'aria-label': name, lang: code })) $('#language').setAttribute(k, v);
  $('#language').onclick = () => setLanguage(code);
  navigation = setupNavigation({ modal, modeSelector });
  $('#search-button').replaceChildren(icon('search'));
  document.body.dataset.treeClick = preference('treeClick', 'highlight');
  document.body.dataset.treeDensity = preference('treeDensity', 'normal');
  $('.brand').onclick = () => {
    if (ctx.getBody()?.catalog && ctx.state.level === 'body') $('#clear-cut').click();
  };
  setupBody();
  applyMotion(preference('motion', 'system'));
  applyLabels(preference('labels', 'on'));
  document.body.dataset.theme = preference('theme', 'bright');
  document.body.dataset.features = preference('features', 'on');
  document.body.dataset.quality = preference('quality', 'auto');
  if (!location.hash) {
    let first = preference('launch', 'organ');
    if (first === 'rotate') {
      const index = +preference('exhibit', '0') % exhibits.length;
      first = exhibits[index];
      keep('exhibit', (index + 1) % exhibits.length);
    }
    if (first === 'last') first = preference('recent', 'organ');
    if (!Object.hasOwn(destinations, first)) first = 'organ';
    history.replaceState(null, '', '#/' + destinations[first]);
  }
}
export function showStudio(level, parts) {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  syncGuide();
  if (level !== 'body') document.body.classList.remove('has-selection');
  if (level === 'body' && ctx.getCatalog()) describeBody(ctx.getCatalog(), null);
  if (level === 'molecule') {
    const id = ctx.data.molecules.items.find((m) => m.id === parts[1])?.id || '4HHB';
    const serial = { '4HHB': 4431, '4NEF': 494, '3I40': 2 }[id] || 1;
    setPageLink('molecule', '#/molecule/' + id);
    setPageLink('atom', '#/molecule/' + id + '/' + serial);
  }
  const current = markSection(level, parts);
  const moving = level === 'organ' && Object.hasOwn(motionRecords, motionId());
  document.title = [
    moving ? motionRecords[motionId()].title : current.title,
    sectionById.get(current.section).title,
    'Human Atlas',
  ].join(' · ');
  if (!document.documentElement.classList.contains('embed')) keep('recent', current.id);
  for (const v of extraLevels)
    if (v !== 'anatomy' || level !== 'anatomy') $('#view-' + v + ' .studio-page').replaceChildren();
  if (!extraLevels.includes(level)) return;
  const page = $('#view-' + level + ' .studio-page');
  page.scrollTop = 0;
  if (level === 'organ') {
    page.textContent = 'Opening model…';
    page.viewerReady = import('./organ.js').then((m) => {
      signal.throwIfAborted();
      return m.organs(page, parts, signal, ctx);
    });
    page.viewerReady.catch((e) => {
      if (signal.aborted || reloadOnce(e)) return;
      page.replaceChildren(
        el(
          'div',
          { class: 'load-fault' },
          el('h1', { text: 'This model did not open' }),
          el('p', { text: e.message }),
          el(
            'div',
            { class: 'tools' },
            el('button', { class: 'btn accent', text: 'Try again', onclick: () => location.reload() }),
            el('a', { class: 'btn', href: '#/organ/regional/all', text: 'Back to the whole body' }),
          ),
        ),
      );
    });
    return;
  }
  if (level === 'explore') {
    page.textContent = 'Opening atlas…';
    page.viewerReady = import('./explore.js').then((m) => {
      signal.throwIfAborted();
      return m.explore(page, parts, signal, ctx);
    });
    page.viewerReady.catch((e) => {
      if (signal.aborted || reloadOnce(e)) return;
      const place = page.querySelector('.ex-body') || page;
      place.replaceChildren(
        el('div', { class: 'load-fault' }, el('h2', { text: 'This view did not open' }), el('p', { text: e.message }), el('button', { class: 'btn accent', text: 'Try again', onclick: () => location.reload() })),
      );
    });
    return;
  }
  if (level === 'lab' || level === 'reference' || level === 'downloads') {
    page.textContent = 'Opening atlas…';
    const load =
      level === 'lab'
        ? import('./lab.js').then((m) => m.lab)
        : level === 'reference'
          ? import('./reference.js').then((m) => m.reader)
          : import('./downloads-page.js').then((m) => m.downloads);
    load
      .then((show) => {
        if (!signal.aborted) {
          page.replaceChildren();
          return show(page, parts, signal, ctx);
        }
      })
      .catch((e) => {
        if (!signal.aborted && !reloadOnce(e))
          page.replaceChildren(el('p', { class: 'load-fault', text: 'This page did not open. ' + e.message }));
      });
    return;
  }
  if (level === 'anatomy') return regional(page, parts);
  if (level === 'sections') return sections(page, parts, signal);
  if (!ctx.data.field && level !== 'present') {
    page.textContent = 'The field catalog is missing from this copy.';
    return;
  }
  if (level === 'learn') learn(page, parts);
  else if (level === 'present') present(page, parts);
  else if (level === 'research') research(page, ctx.data, signal);
  else fieldPage(page, level, parts, ctx.data.field, signal);
}

// Switching the selection keeps the separate GPL viewer's WebGL context alive.
function regional(page, [, id, encoded]) {
  const frame = page.querySelector('iframe');
  const record = ctx.data.regional?.records.find((r) => r.id === id);
  const part = id === 'part' && ctx.data.regional?.parts.find(([name]) => name === encoded);
  if (
    frame &&
    part &&
    !frame.contentWindow.dispatchEvent(new CustomEvent('atlas-part', { cancelable: true, detail: part[0] }))
  )
    return;
  if (frame && record) {
    const request = new CustomEvent('atlas-select', { cancelable: true, detail: record.id });
    if (!frame.contentWindow.dispatchEvent(request)) return;
  }
  const params = new URLSearchParams(id === 'view' ? encoded : '');
  if (record) params.set('s', record.id);
  if (part) params.set('m', part[0]);
  params.set('embedded', '1');
  const src = 'vendor/regional/index.html?' + params;
  const viewer = el('iframe', { src, title: 'Regional anatomy, nerve maps and practice', id: 'regional' });
  // The layers of the viewer stand in the contents column, so it is told how much room there is.
  const contents = $('.contents');
  const fit = () => {
    const root = viewer.contentDocument?.documentElement;
    if (!root) return;
    root.dataset.embedded = '';
    root.style.setProperty('--rail', contents.offsetWidth + 'px');
    root.style.setProperty('--pages-h', contents.offsetHeight + 'px');
    root.style.setProperty('--layers', contents.offsetWidth ? 'flex' : 'none');
  };
  viewer.addEventListener('load', () => {
    fit();
    new ResizeObserver(fit).observe(contents);
    translateFrame(viewer);
  });
  page.replaceChildren(el('h1', { class: 'spoken', text: 'Regions and nerves' }), viewer);
}

// Curated navigational matches by source label or organ ID, never a spatial alignment.
export function relatedViews(actions, node, key) {
  const byName = {
    'left kidney': 'kidney_left',
    'right kidney': 'kidney_right',
    'left femur': 'femur_left',
    'right femur': 'femur_right',
    'left adrenal gland': 'adrenal_gland_left',
    'right adrenal gland': 'adrenal_gland_right',
    'upper lobe of left lung': 'lung_upper_lobe_left',
    'lower lobe of left lung': 'lung_lower_lobe_left',
    'upper lobe of right lung': 'lung_upper_lobe_right',
    'lower lobe of right lung': 'lung_lower_lobe_right',
    'pancreas, nsn': 'pancreas',
  };
  const label = node.l?.toLowerCase() || '';
  const mask = byName[label] || label.replaceAll(' ', '_');
  const add = (text, href) => actions.append(el('a', { class: 'btn small', text, href }));
  if (node.o) add('Look up ' + node.o, '#/reference/all/' + encodeURIComponent(node.o));
  if (Object.hasOwn(ctx.data.field?.volumes.ct.masks || {}, mask))
    add('CT · separate case', '#/radiology/ct/' + mask);
  if (node.o === 'UBERON:0002113' || ['FMA7204', 'FMA7205'].includes(key))
    add('Kidney → atom', '#/learn/kidney');
  const match = ctx.data.regional?.records.find(
    (r) => r.id === mask.replaceAll('_', '-') || r.name.toLowerCase() === label,
  );
  if (match) add('Regional anatomy', '#/anatomy/' + match.id);
  if (mask === 'pancreas') add('Pancreas → atom', '#/learn/pancreas');
  if (mask === 'heart' || key === 'FMA7274') add('ECG · separate record', '#/physiology');
}
