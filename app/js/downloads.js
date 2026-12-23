// Fetches chosen files with visible progress, then saves them as one ZIP or keeps them for use without internet.
// Files wait in the browser's own storage, so a lost connection or a closed page never costs what has arrived.
import { el } from './ui.js';
import { icon } from './icons.js';
import { steadyFetch } from './steady-fetch.mjs';
import { saveFile } from './save-part.js';

export const root = new URL('../../', import.meta.url).href;
const STORE = 'human-atlas-files',
  LIST = 'data/catalog/downloads.json',
  at = (path) => root + path;

// The checksum that a ZIP needs is also the check that a file arrived whole.
const table = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
function sum(c, bytes) {
  for (let i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return c;
}
const hex = (c) => ((c ^ ~0) >>> 0).toString(16).padStart(8, '0');

function read(key, otherwise) {
  try {
    return JSON.parse(localStorage.getItem('atlas.' + key)) ?? otherwise;
  } catch {
    return otherwise;
  }
}
function write(key, value) {
  try {
    if (value == null) localStorage.removeItem('atlas.' + key);
    else localStorage.setItem('atlas.' + key, JSON.stringify(value));
  } catch {}
}

let listed;
export function catalog() {
  listed ??= steadyFetch(at(LIST)).then(async (r) => {
    if (!r.ok) throw Error('The list of files did not open.');
    const list = await r.json();
    list.items = new Map(list.groups.flatMap((g) => g.items).map((i) => [i.id, i]));
    // Only the website lists the app itself. A copy on your own computer already works without internet.
    list.offline = list.items.has('app') && 'serviceWorker' in navigator && 'caches' in window;
    return list;
  });
  listed.catch(() => (listed = null));
  return listed;
}

// Without storage, as in some private windows, files wait in memory instead.
let store;
const memory = new Map();
async function open() {
  if (store) return store;
  try {
    store = await caches.open(STORE);
  } catch {
    store = {
      match: async (url) => memory.get(url)?.clone(),
      put: async (url, response) => void memory.set(url, response),
      delete: async (url) => memory.delete(url),
      keys: async () => [...memory.keys()].map((url) => ({ url })),
    };
  }
  return store;
}

// What lies in the browser's storage now, in bytes
export async function stored() {
  const files = await open();
  let bytes = 0;
  for (const { url } of await files.keys()) bytes += Number((await files.match(url))?.headers.get('content-length')) || 0;
  return bytes;
}
export const keptOffline = () => read('offline', []);
export const waiting = () => (job ? null : read('download', null));

let job = null,
  stop = null,
  starting = false,
  told = 0;
export const current = () => job;
function tell(now) {
  const t = performance.now();
  if (!now && t - told < 200) return;
  told = t;
  document.dispatchEvent(new Event('atlas-download'));
}
function state(name, more) {
  Object.assign(job, { state: name }, more);
  tell(true);
}

// What is already half here when a download is paused
const partial = new Map();
const pause = (ms, signal) =>
  new Promise((done, fail) => {
    const end = () => (clearTimeout(timer), removeEventListener('online', end), signal.removeEventListener('abort', gone), done());
    const gone = () => (clearTimeout(timer), removeEventListener('online', end), fail(signal.reason));
    const timer = setTimeout(end, ms);
    addEventListener('online', end);
    signal.addEventListener('abort', gone, { once: true });
  });
const final = (message) => Object.assign(Error(message), { final: true });

async function fetchFile([path, bytes, crc], list, signal, add) {
  const files = await open(),
    key = at(path),
    held = await files.match(key);
  if (held?.headers.get('x-crc') === crc) return add(bytes, true);
  let got = partial.get(path) || { parts: [], size: 0, crc: ~0, type: '' },
    tries = 0,
    damaged = 0,
    pieces = true;
  add(got.size, true);
  const again = () => {
    add(-got.size);
    got = { parts: [], size: 0, crc: ~0, type: '' };
  };
  const slab = list.slabs && /^data\/sections\/[fm]-\d{4}\.gz$/.test(path);
  try {
    for (;;) {
      signal.throwIfAborted();
      try {
        // Text may be squeezed on the way, and then a position in the file means nothing.
        const more = pieces && got.size > 0 && /\.(gz|glb|bin|u8|mp4)$/.test(path);
        if (got.size && !more) again();
        const r = await fetch(slab ? list.slabs + path.slice(path.lastIndexOf('/') + 1) : key, {
          signal,
          cache: damaged ? 'reload' : 'default',
          headers: more ? { Range: `bytes=${got.size}-` } : {},
        });
        if (r.status >= 500 || r.status === 429) throw Error('busy');
        if (!r.ok) throw final('A file is missing on the server: ' + path);
        if (more && r.status !== 206) again();
        got.type = r.headers.get('content-type') || got.type;
        const stream = r.body.getReader();
        for (;;) {
          const { done, value } = await stream.read();
          if (done) break;
          got.parts.push(value);
          got.size += value.length;
          got.crc = sum(got.crc, value);
          tries = 0;
          add(value.length);
          if (job.state === 'waiting') state('running');
        }
        if (got.size < bytes) throw Error('cut short');
        if (got.size === bytes && hex(got.crc) === crc) break;
        again();
        if (++damaged > 2) throw final('A file did not arrive whole. Reload the page and try again: ' + path);
      } catch (e) {
        if (signal.aborted || e.final) throw e;
        // A server that refuses to continue a file sends it again from the start.
        if (navigator.onLine && tries > 3) pieces = false;
        if (!navigator.onLine || tries > 1) state('waiting');
        await pause(Math.min(15000, 500 * 2 ** tries++), signal);
      }
    }
  } catch (e) {
    if (signal.aborted) partial.set(path, got);
    throw e;
  }
  partial.delete(path);
  try {
    await files.put(key, new Response(new Blob(got.parts), { headers: { 'content-type': got.type, 'content-length': String(bytes), 'x-crc': crc } }));
  } catch (e) {
    add(-bytes);
    throw e.name === 'QuotaExceededError' ? final('There is not enough free space in this browser for these files.') : e;
  }
}

// Which files a choice needs. Offline use always needs the app itself and the lists that its pages share.
function filesOf(list, kind, ids) {
  const files = new Map(list.always.map((f) => [f[0], [f, null]]));
  if (kind === 'offline') for (const i of list.items.values()) for (const f of i.files) if (f[0].startsWith('data/catalog/')) files.set(f[0], [f, null]);
  for (const id of kind === 'offline' ? new Set(['app', ...ids]) : ids) for (const f of list.items.get(id)?.files || []) files.set(f[0], [f, id]);
  return [...files.values()];
}

export const busy = () => !!job && ['running', 'waiting', 'packing'].includes(job.state);
export async function start(kind, ids) {
  if (starting || busy()) return;
  starting = true;
  try {
    await run(kind, ids);
  } finally {
    starting = false;
  }
}
async function run(kind, ids) {
  const list = await catalog(),
    files = filesOf(list, kind, ids),
    total = files.reduce((n, [f]) => n + f[1], 0);
  // Browsers that can write straight to disk ask for the place first, while the click still counts.
  let place = job?.place;
  if (kind === 'zip' && total > 3e8 && window.showSaveFilePicker && !place)
    try {
      place = await showSaveFilePicker({ suggestedName: zipName(list, ids), types: [{ accept: { 'application/zip': ['.zip'] } }] });
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  stop = new AbortController();
  const { signal } = stop;
  job = { kind, ids, place, total, loaded: 0, count: files.length, done: 0, items: new Map(ids.map((id) => [id, 0])), began: performance.now(), here: 0 };
  write('download', { kind, ids });
  state('running');
  starting = false;
  const queue = [...files];
  const work = async () => {
    for (let next; (next = queue.shift()); ) {
      const [file, id] = next;
      await fetchFile(file, list, signal, (n, here) => {
        job.loaded += n;
        // Speed counts only what comes over the network now.
        if (here) job.here += n;
        if (id && job.items.has(id)) job.items.set(id, job.items.get(id) + n);
        tell();
      });
      job.done++;
    }
  };
  try {
    await Promise.all(Array.from({ length: 6 }, work));
    if (kind === 'zip') {
      state('packing');
      await pack(list, files, ids, job.place, signal);
    } else await keep(list, ids);
    write('download', null);
    await tidy(list);
    state('done');
  } catch (e) {
    if (signal.aborted) return;
    stop.abort();
    state('failed', { error: e.name === 'QuotaExceededError' ? 'This browser has no room left for these files.' : e.message });
  }
}
export function hold() {
  stop?.abort();
  if (job) state('paused');
}
export const go = () => {
  const was = job || waiting();
  return was && start(was.kind, was.ids);
};
export async function cancel() {
  stop?.abort();
  job = null;
  partial.clear();
  write('download', null);
  tell(true);
  await tidy(await catalog());
}

const safe = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const zipName = (list, ids) => 'human-atlas-' + (ids.length === 1 ? safe(list.items.get(ids[0]).title) : ids.length === list.items.size ? 'everything' : ids.length + '-parts') + '.zip';
export const licenseName = (id) => ({ 'LicenseRef-CC-BY': 'CC BY', 'LicenseRef-Public-Domain': 'Public domain', 'PDDL-1.0': 'ODC PDDL', 'GPL-3.0-or-later': 'GPL 3.0' })[id] || id.replace(/-(?=[\d]|JP$)/g, ' ').replace(/^CC-|^CC(?=0)/, (m) => (m === 'CC-' ? 'CC ' : 'CC'));

function credits(list, ids) {
  const lines = ['# Human Atlas, credits', '', 'Free for commercial and non-commercial use with credit. Name the authors below, link to the license and say if you changed something. Files under a share-alike license (BY-SA) stay under that license when you change them.', '', 'For education. Not for diagnosis or treatment.', ''];
  for (const id of ids) {
    const item = list.items.get(id);
    lines.push('## ' + item.title, '', item.note + '. License: ' + item.licenses.map(licenseName).join(', ') + '.', '');
    for (const c of item.credits) lines.push('- ' + c.name + '. ' + c.license + '. ' + c.url);
    if (item.credits.length) lines.push('');
  }
  lines.push('## Opening the files', '', 'GLB files open in Blender and most 3D programs. Files ending in .gz, .bin and .u8 are plain numbers: the README beside them or data/PROVENANCE.md gives their size, order and units. ATTRIBUTION.md holds the full credits.', '');
  return new TextEncoder().encode(lines.join('\n'));
}

// A ZIP without compression, because nearly every file is compressed already.
async function pack(list, files, ids, place, signal) {
  const text = new TextEncoder(),
    now = new Date(),
    time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1),
    day = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(),
    held = await open(),
    out = place ? await place.createWritable() : null,
    parts = [],
    index = [];
  let offset = 0;
  const push = async (data, n) => {
    if (out) await out.write(data);
    else parts.push(data);
    offset += n;
  };
  async function add(path, body, bytes, crc) {
    const name = text.encode('human-atlas/' + path),
      head = new DataView(new ArrayBuffer(30)),
      entry = new DataView(new ArrayBuffer(46));
    for (const [v, base] of [[head, 4], [entry, 6]]) {
      v.setUint16(base, 20, true);
      v.setUint16(base + 2, 0x800, true);
      v.setUint16(base + 6, time, true);
      v.setUint16(base + 8, day, true);
      v.setUint32(base + 10, parseInt(crc, 16), true);
      v.setUint32(base + 14, bytes, true);
      v.setUint32(base + 18, bytes, true);
      v.setUint16(base + 22, name.length, true);
    }
    head.setUint32(0, 0x04034b50, true);
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint32(42, offset, true);
    index.push(entry.buffer, name);
    await push(head.buffer, 30);
    await push(name, name.length);
    await push(body, bytes);
  }
  try {
    const note = credits(list, ids);
    await add('CREDITS.md', note, note.length, hex(sum(~0, note)));
    for (const [[path, bytes, crc]] of files) {
      signal.throwIfAborted();
      const r = await held.match(at(path));
      if (!r) throw Error('The browser removed a saved file. Press Continue to fetch it again.');
      await add(path, await r.blob(), bytes, crc);
    }
    const start = offset,
      end = new DataView(new ArrayBuffer(22));
    for (const part of index) await push(part, part.byteLength);
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, index.length / 2, true);
    end.setUint16(10, index.length / 2, true);
    end.setUint32(12, offset - start, true);
    end.setUint32(16, start, true);
    await push(end.buffer, 22);
    if (out) await out.close();
    else saveFile(new Blob(parts, { type: 'application/zip' }), zipName(list, ids));
  } catch (e) {
    await out?.abort().catch(() => {});
    throw e;
  }
}

async function keep(list, ids) {
  const files = await open();
  await files.put(at(LIST), new Response(JSON.stringify({ ...list, items: undefined }), { headers: { 'content-type': 'application/json' } }));
  await navigator.serviceWorker.register(root + 'sw.js', { scope: root });
  navigator.storage?.persist?.();
  write('offline', [...new Set([...keptOffline(), ...ids])]);
}
// Which kept items still match the atlas on the website. Changed ones are fetched again when asked for.
export async function outdated(list) {
  const kept = keptOffline(),
    files = await open(),
    old = new Set();
  await Promise.all(
    filesOf(list, 'offline', kept).map(async ([[path, , crc], id]) => {
      if ((await files.match(at(path)))?.headers.get('x-crc') !== crc) old.add(id || 'app');
    }),
  );
  return old;
}
// Leaves only what is kept for offline use.
async function tidy(list) {
  const kept = keptOffline(),
    needed = new Set(kept.length ? [LIST, ...filesOf(list, 'offline', kept).map(([[path]]) => path)].map(at) : []),
    files = await open();
  for (const { url } of await files.keys()) if (!needed.has(url)) await files.delete(url);
}
export async function removeOffline(ids) {
  const left = ids ? keptOffline().filter((id) => !ids.includes(id)) : [];
  write('offline', left.length ? left : null);
  if (!left.length && 'serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) if (r.scope === root) await r.unregister();
  await tidy(await catalog());
  tell(true);
}

// The button in the bar shows the progress on every page.
export function downloadButton() {
  const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  ring.setAttribute('viewBox', '0 0 40 40');
  ring.setAttribute('class', 'dl-ring');
  ring.setAttribute('aria-hidden', 'true');
  ring.innerHTML = '<circle cx="20" cy="20" r="17"/><circle cx="20" cy="20" r="17" pathLength="100"/>';
  const button = el('a', { id: 'downloads-link', href: '#/downloads', title: 'Downloads', 'aria-label': 'Downloads' }, icon('download'), ring);
  const draw = () => {
    const share = job && job.total ? job.loaded / job.total : 0,
      percent = Math.floor(share * 100);
    button.dataset.state = job?.state || (waiting() ? 'paused' : '');
    ring.lastChild.style.strokeDasharray = percent + ' 100';
    button.title = job && job.state !== 'done' ? `Downloads · ${percent}%` : 'Downloads';
  };
  document.addEventListener('atlas-download', draw);
  draw();
  return button;
}
addEventListener('beforeunload', (e) => {
  if (busy()) e.preventDefault();
});
