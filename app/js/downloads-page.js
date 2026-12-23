// The Downloads page: tick some items or all, then save them as a ZIP or keep them for use without internet.
import { el, pageHead } from './ui.js';
import { icon } from './icons.js';
import { size } from './save-part.js';
import { storage } from './storage-page.js';
import { catalog, current, busy, waiting, start, hold, go, cancel, keptOffline, outdated, licenseName } from './downloads.js';

const figures = (text) => el('span', { class: 'dl-figures', translate: 'no', text });
const button = (glyph, text, onclick, more) => el('button', { type: 'button', class: 'btn', onclick, ...more }, icon(glyph), text);

// Two tabs of one page: get files, or see and remove what is kept.
const tabs = (now) =>
  el(
    'nav',
    { class: 'tabs dl-tabs', 'aria-label': 'Downloads and storage' },
    ...[
      ['', 'Get files'],
      ['storage', 'Manage storage'],
    ].map(([id, text]) => el('a', { href: '#/downloads' + (id && '/' + id), 'aria-current': id === now ? 'page' : null, text })),
  );

export async function downloads(page, parts, signal, ctx) {
  if (parts[1] === 'storage') {
    page.replaceChildren(pageHead('Downloads', 'See what the atlas keeps in this browser and how large each model is.'), tabs('storage'));
    return storage(page, signal, ctx);
  }
  const list = await catalog();
  signal.throwIfAborted();
  const chosen = new Set(parts[1] ? parts[1].split('+').filter((id) => list.items.has(id)) : []),
    rows = new Map();
  let old = new Set();

  const panel = el('section', { class: 'dl-job', 'aria-label': 'Progress', hidden: true }),
    kept = el('p', { class: 'dl-kept', hidden: true });
  const groups = list.groups.map((g) => {
    const ids = g.items.map((i) => i.id),
      all = el('input', { type: 'checkbox', 'aria-label': 'Choose all in ' + g.title, onchange: () => (choose(ids, all.checked), draw()) });
    const items = g.items.map((item) => {
      const box = el('input', { type: 'checkbox', onchange: () => (choose([item.id], box.checked), draw()) }),
        state = el('span', { class: 'dl-state' }),
        bar = el('i');
      const row = el(
        'li',
        { 'data-item': item.id },
        el(
          'label',
          {},
          box,
          icon(item.glyph),
          el('span', { class: 'dl-name' }, el('b', { text: item.title }), el('small', { text: item.note })),
          el('span', { class: 'dl-kind' }, el('span', { text: item.kinds.join(' · ') }), el('small', { translate: 'no', text: item.licenses.map(licenseName).join(' · ') })),
          state,
          figures(size(item.bytes)),
        ),
        el('div', { class: 'dl-bar', hidden: true }, bar),
      );
      rows.set(item.id, { row, box, state, bar, item });
      return row;
    });
    return { ids, all, node: el('section', { class: 'dl-group' }, el('h2', {}, el('label', {}, all, el('span', { text: g.title }))), el('ul', {}, ...items)) };
  });

  const every = el('input', { type: 'checkbox', onchange: () => (choose([...rows.keys()], every.checked), draw()) }),
    count = el('span', { class: 'dl-count', role: 'status' }),
    zip = button('download', 'Download ZIP', () => start('zip', picked()), { class: 'btn accent' }),
    offline = button('offline', 'Keep for offline use', () => start('offline', picked()), { title: 'Stays in this browser, so the atlas opens without internet' }),
    foot = el('div', { class: 'dl-foot' }, el('label', { class: 'dl-every' }, every, el('b', { text: 'Everything' })), count, el('div', { class: 'tools' }, list.offline ? offline : null, zip));
  // The order of the list, not of the clicks
  const picked = () => [...rows.keys()].filter((id) => chosen.has(id));
  const choose = (ids, on) => ids.forEach((id) => (on ? chosen.add(id) : chosen.delete(id)));

  function progress() {
    const job = current(),
      rest = waiting();
    panel.hidden = !job && !rest;
    if (panel.hidden) return;
    const state = job?.state || 'paused',
      share = job?.total ? Math.min(1, job.loaded / job.total) : 0;
    const heading = {
      running: 'Downloading',
      waiting: 'Waiting for the connection',
      paused: 'Paused',
      packing: 'Writing the ZIP file',
      failed: 'The download stopped',
      done: job?.kind === 'offline' ? 'Ready for use without internet' : 'Saved to your downloads',
    }[state];
    if (panel.dataset.state !== state) {
      panel.dataset.state = state;
      panel.replaceChildren(
        icon({ done: 'selected', failed: 'info' }[state] || (job?.kind === 'offline' ? 'offline' : 'download')),
        el('div', {}, el('h2', { role: 'status', text: heading }), el('p', { class: 'dl-more' })),
        el('strong', { class: 'dl-percent', translate: 'no' }),
        el('div', { class: 'dl-bar', role: 'progressbar', 'aria-label': 'Progress', 'aria-valuemin': 0, 'aria-valuemax': 100 }, el('i')),
        el(
          'div',
          { class: 'tools' },
          ['running', 'waiting'].includes(state) ? button('pause', 'Pause', hold) : null,
          ['paused', 'failed'].includes(state) ? button('download', 'Continue', go, { class: 'btn accent' }) : null,
          state === 'done' ? button('close', 'Close', cancel) : state !== 'packing' ? button('close', 'Cancel', cancel) : null,
        ),
      );
    }
    const percent = Math.floor(share * 100),
      more = panel.querySelector('.dl-more');
    panel.querySelector('.dl-percent').textContent = job ? percent + '%' : '';
    panel.querySelector('.dl-bar').setAttribute('aria-valuenow', percent);
    panel.querySelector('.dl-bar i').style.width = share * 100 + '%';
    const lines = [];
    if (job) {
      lines.push(figures(size(job.loaded) + ' / ' + size(job.total)), el('span', { text: `${job.done.toLocaleString('en')} of ${job.count.toLocaleString('en')} files` }));
      const passed = (performance.now() - job.began) / 1000,
        speed = (job.loaded - job.here) / passed;
      if (state === 'running' && passed > 4 && speed > 0) {
        const left = (job.total - job.loaded) / speed;
        lines.push(el('span', { text: left < 60 ? 'less than a minute left' : `about ${Math.ceil(left / 60)} min left` }));
      }
      if (state === 'waiting') lines.push(el('span', { text: 'It goes on by itself when the internet is back' }));
    } else lines.push(el('span', { text: 'What has arrived is still here' }));
    if (job?.error && state === 'failed') lines.splice(0, lines.length, el('span', { text: job.error }));
    more.replaceChildren(...lines);
  }

  function draw() {
    const job = current(),
      active = busy(),
      here = keptOffline();
    for (const [id, { row, box, state, bar, item }] of rows) {
      box.checked = chosen.has(id);
      row.classList.toggle('chosen', box.checked);
      const got = job && job.state !== 'done' ? job.items.get(id) : undefined,
        share = got === undefined ? 0 : got / item.bytes;
      bar.parentElement.hidden = got === undefined;
      bar.style.width = share * 100 + '%';
      const offlineHere = here.includes(id) || (id === 'app' && here.length > 0);
      const text = got !== undefined && share < 1 ? Math.floor(share * 100) + '%' : got !== undefined ? 'Arrived' : offlineHere ? (old.has(id) ? 'Update available' : 'Offline') : '';
      if (state.dataset.text !== text) {
        state.dataset.text = text;
        state.replaceChildren(...(text === 'Offline' || text === 'Arrived' ? [icon('selected')] : []), text);
      }
    }
    for (const { ids, all } of groups) {
      const n = ids.filter((id) => chosen.has(id)).length;
      all.checked = n === ids.length;
      all.indeterminate = n > 0 && n < ids.length;
    }
    every.checked = chosen.size === rows.size;
    every.indeterminate = chosen.size > 0 && !every.checked;
    const bytes = [...chosen].reduce((n, id) => n + rows.get(id).item.bytes, 0);
    count.replaceChildren(el('span', { text: chosen.size ? `${chosen.size} of ${rows.size} chosen` : 'Nothing chosen' }), chosen.size ? figures(size(bytes)) : '');
    zip.disabled = offline.disabled = active || !chosen.size;
    kept.hidden = !here.length;
    if (here.length && !kept.childElementCount)
      kept.append(
        icon('offline'),
        el('span', { text: 'Some of the atlas is kept in this browser and opens without internet.' }),
        el('a', { class: 'btn small', href: '#/downloads/storage', text: 'Manage storage' }),
      );
    progress();
  }
  async function check() {
    if (keptOffline().length) old = await outdated(list);
    if (!signal.aborted) draw();
  }
  let last;
  document.addEventListener('atlas-download', () => {
    const now = current()?.state;
    if (now !== last && now === 'done') check();
    last = now;
    draw();
  }, { signal });

  page.replaceChildren(
    pageHead('Downloads', 'Take models, scans and tables with you. Tick what you need, or take everything. All of it is free to use with credit.'),
    tabs(''),
    panel,
    kept,
    ...groups.map((g) => g.node),
    el('p', { class: 'hint' }, 'A single part you see on a model can be saved from its own panel with Save this part. '),
    foot,
  );
  draw();
  check();
}
