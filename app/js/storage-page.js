// Manage storage: what this browser keeps for the atlas, and how large every model is.
// Triangles, volumes and file sizes stand here, so the models themselves stay free of them.
import { el } from './ui.js';
import { icon } from './icons.js';
import { toEnglish } from './language.js';
import { size } from './save-part.js';
import { catalog, keptOffline, outdated, removeOffline, stored, waiting, cancel } from './downloads.js';

const plainText = (text) => el('span', { translate: 'no', text });
const count = (n) => (n ? n.toLocaleString('en') : '–');
// Below a tenth of a millilitre the small number matters, above ten it does not.
const millilitres = (v) => (v ? (v < 0.1 ? v.toFixed(3) : v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString('en')) + ' mL' : '–');
const button = (glyph, text, onclick) => el('button', { type: 'button', class: 'btn small', onclick }, icon(glyph), text);

// Volumes count labelled voxels as the catalog gives them. The frozen specimens are labelled on a 1 mm grid.
const volumeOf = (item, p) => p.volumeMl || (item.source === 'sio' && p.voxels ? p.voxels / 1000 : 0);
function measure(item, files, whole) {
  const parts = item.parts || [],
    assets = new Set([...parts.map((p) => item.frames?.[0]?.asset || p.asset || item.asset), ...(item.frames || []).map((f) => f.asset)].filter(Boolean));
  const all = (value) => (parts.length && parts.every(value) ? parts.reduce((n, p) => n + value(p), 0) : 0);
  return {
    item,
    parts: parts.length,
    triangles: all((p) => p.triangles) || (item.id === 'z:all' ? whole.get('z-anatomy') : 0),
    // Labels of one scan never overlap here. Films and states show the first one.
    volume: item.model === 'ct-breath' ? 0 : all((p) => volumeOf(item, p)),
    bytes: [...assets].reduce((n, a) => n + (files.get('data/' + a) || 0), 0),
  };
}

export async function storage(page, signal, ctx) {
  const list = await catalog();
  signal.throwIfAborted();
  const here = el('section', { class: 'st-here' }),
    models = el('section', { class: 'st-models' }, el('h2', { text: 'Models' }), el('p', { class: 'hint', text: 'Opening the list of models…' }));
  page.append(here, models);

  async function draw() {
    const kept = keptOffline(),
      used = await stored(),
      room = await navigator.storage?.estimate?.().catch(() => null),
      old = kept.length ? await outdated(list) : new Set(),
      rest = waiting();
    if (signal.aborted) return;
    let own = 0;
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith('atlas')) own += key.length + localStorage[key].length;
    } catch {}
    const total = used + own,
      line = (glyph, name, note, bytes, ...tools) => el('li', {}, icon(glyph), el('span', {}, el('b', { text: name }), note ? el('small', { text: note }) : null), plainText(bytes ? size(bytes) : '–'), el('span', { class: 'tools' }, ...tools));
    const ask = async (text, action) => {
      if (!confirm(text)) return;
      await action();
      draw();
    };
    here.replaceChildren(
      el('h2', { text: 'In this browser' }),
      el('p', { class: 'st-total' }, el('strong', { translate: 'no', text: total ? size(total) : '0 KB' }), el('span', { text: 'used by the atlas' }), room?.quota ? el('span', { text: 'about ' + size(Math.max(0, room.quota - room.usage)) + ' free' }) : null),
      // A bar is drawn once there is something to see in it.
      room?.quota && total > room.quota / 200 ? el('div', { class: 'dl-bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.min(100, (100 * total) / room.quota) + '%' })) : '',
      el(
        'ul',
        { class: 'st-list' },
        ...kept.map((id) => {
          const item = list.items.get(id);
          return item && line(item.glyph, item.title, old.has(id) ? 'Kept offline · update available' : 'Kept offline', item.bytes, button('close', 'Remove', () => ask('Remove these files from this browser?', () => removeOffline([id]))));
        }).filter(Boolean),
        kept.length ? line('offline', 'The atlas itself', 'Kept offline', list.items.get('app')?.bytes, button('close', 'Remove everything', () => ask('Remove the offline copy from this browser?', () => removeOffline()))) : null,
        rest ? line('download', 'Unfinished download', 'It continues on the page Get files', Math.max(0, used - kept.reduce((n, id) => n + (list.items.get(id)?.bytes || 0), 0)), button('close', 'Remove', () => ask('Remove the unfinished download?', cancel))) : null,
        line('settings', 'Settings, pinned pages and saved views', 'Only on this computer', own),
      ),
      kept.length ? '' : el('p', { class: 'hint', text: list.offline ? 'No models are kept for offline use. Choose some under Get files.' : 'This copy of the atlas runs from your own computer, so nothing has to be kept for offline use.' }),
    );
  }
  document.addEventListener('atlas-download', () => ['done', undefined].includes(document.querySelector('#downloads-link')?.dataset.state || undefined) && draw(), { signal });
  await draw();

  const { items } = await import('./organ.js').then((m) => m.buildDirectory(ctx, signal));
  signal.throwIfAborted();
  const downloads = list.groups.flatMap((g) => g.items),
    files = new Map(downloads.flatMap((i) => i.files.map(([path, bytes]) => [path, bytes]))),
    whole = new Map(downloads.map((i) => [i.id, i.triangles]));
  const rows = items.filter((m) => !m.parent && !m.recording && m.parts?.length).map((m) => measure(m, files, whole));
  rows.sort((a, b) => b.triangles - a.triangles);
  let last;
  try {
    last = JSON.parse(sessionStorage.getItem('atlas.model'));
  } catch {}
  const open = last && items.find((m) => m.id === last.id);

  const heads = () => el('tr', {}, ...['Model', 'Parts', 'Triangles', 'Volume', 'File size'].map((text) => el('th', { scope: 'col', text })));
  function row({ item, parts, triangles, volume, bytes }, body) {
    const line = el(
      'tr',
      {},
      el('td', {}, el('a', { href: item.route, text: item.title }), el('small', { text: item.subtitle })),
      el('td', {}, parts > 1 ? el('button', { type: 'button', class: 'st-more', 'aria-expanded': 'false', title: 'Show its parts', onclick: toggle }, plainText(count(parts)), icon('chevron')) : plainText('1')),
      el('td', {}, plainText(count(triangles))),
      el('td', {}, plainText(millilitres(volume))),
      el('td', {}, plainText(bytes ? size(bytes) : '–')),
    );
    let inner = [];
    function toggle(e) {
      const on = !inner.length;
      e.currentTarget.setAttribute('aria-expanded', String(on));
      inner.forEach((r) => r.remove());
      inner = on ? item.parts.slice(0, 400).map((p) => el('tr', { class: 'st-part' }, el('td', { text: p.title }), el('td'), el('td', {}, plainText(count(p.triangles))), el('td', {}, plainText(millilitres(volumeOf(item, p)))), el('td'))) : [];
      if (on && item.parts.length > 400) inner.push(el('tr', { class: 'st-part' }, el('td', { colspan: 5, text: `${(item.parts.length - 400).toLocaleString('en')} more parts` })));
      line.after(...inner);
    }
    body.append(line);
  }
  const table = (list) => {
    const body = el('tbody');
    list.forEach((r) => row(r, body));
    return el('table', {}, el('thead', {}, heads()), body);
  };
  const filter = el('input', { type: 'search', placeholder: 'Find a model', 'aria-label': 'Find a model' }),
    results = el('div');
  function show(limit = 40) {
    const q = toEnglish(filter.value).trim().toLowerCase(),
      found = rows.filter(({ item }) => (item.title + ' ' + item.subtitle).toLowerCase().includes(q));
    results.replaceChildren(found.length ? table(found.slice(0, limit)) : el('p', { class: 'hint', text: 'No model has this name.' }));
    if (found.length > limit) results.append(el('button', { type: 'button', class: 'btn', text: 'Show more models', onclick: () => show(limit + 100) }));
  }
  filter.oninput = () => show();
  models.replaceChildren();
  if (open) {
    const now = [measure(open, files, whole)],
      part = open.parts.find((p) => p.key === last.part);
    if (part && open.parts.length > 1) now.push(measure({ ...open, id: '', title: part.title, subtitle: 'The part you picked', parts: [part], frames: null }, new Map(), whole));
    models.append(el('h2', { text: 'The model you opened last' }), table(now));
  }
  models.append(
    el('div', { class: 'st-head' }, el('h2', { text: 'All models' }), filter),
    el('p', { class: 'hint', text: 'Volume is what the labels of a scan or specimen enclose. A dash means that the source gives none. Sizes are those of the files, which are compressed.' }),
    results,
  );
  show();
}
