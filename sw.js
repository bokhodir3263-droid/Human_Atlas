// Lets the atlas open without internet. It is installed only after someone keeps files for offline use
// on the Downloads page, and it is removed when they remove them.
// A kept file is used only while its checksum matches the newest list, so an update is never mixed with old files.
const STORE = 'human-atlas-files',
  LIST = 'data/catalog/downloads.json',
  root = self.registration.scope;
let index;

async function load() {
  const files = await caches.open(STORE);
  let answer;
  try {
    answer = await fetch(root + LIST, { cache: 'no-cache', signal: AbortSignal.timeout(5000) });
    if (!answer.ok) throw Error(answer.status);
    await files.put(root + LIST, answer.clone());
  } catch {
    answer = await files.match(root + LIST);
  }
  if (!answer) return { sums: new Map() };
  const list = await answer.json(),
    sums = new Map(list.always.map((f) => [f[0], f[2]]));
  for (const g of list.groups) for (const i of g.items) for (const f of i.files) sums.set(f[0], f[2]);
  return { sums, slabs: list.slabs };
}
// Films ask for pieces of a file.
async function piece(request, held) {
  const asked = request.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/);
  if (!asked) return held;
  const all = await held.blob(),
    from = +asked[1],
    to = Math.min(asked[2] ? +asked[2] : all.size - 1, all.size - 1);
  return new Response(all.slice(from, to + 1), {
    status: 206,
    headers: { 'content-type': held.headers.get('content-type'), 'content-length': String(to - from + 1), 'content-range': `bytes ${from}-${to}/${all.size}`, 'accept-ranges': 'bytes' },
  });
}
async function answer(request, url) {
  if (request.mode === 'navigate' && request.destination === 'document') index = load();
  const { sums, slabs } = await (index ??= load());
  let path = url.href.startsWith(root) ? decodeURIComponent(url.pathname.slice(new URL(root).pathname.length)) : slabs && url.href.startsWith(slabs) ? 'data/sections/' + url.pathname.split('/').pop() : null;
  if (path === null) return fetch(request);
  if (path === '' || path.endsWith('/')) path += 'index.html';
  const held = await (await caches.open(STORE)).match(root + path);
  if (path === LIST && held) return held;
  if (held && held.headers.get('x-crc') === sums.get(path)) return piece(request, held);
  try {
    return await fetch(request);
  } catch (e) {
    if (held) return piece(request, held);
    throw e;
  }
}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // The downloads themselves always go to the network, and so does every other website.
  if (e.request.method !== 'GET' || e.request.cache === 'reload' || !(url.href.startsWith(root) || url.host === 'raw.githubusercontent.com')) return;
  e.respondWith(answer(e.request, url));
});
