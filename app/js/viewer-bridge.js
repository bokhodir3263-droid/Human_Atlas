// Only a plugin-launched tab has a pairing key. Remove it before rendering,
// copying, saving history or following any links. A static atlas never polls.
export function pairing() {
  if (location.hostname !== '127.0.0.1') return null;
  const [path, query] = location.hash.split('?');
  const params = new URLSearchParams(query);
  const key = params.get('pair');
  if (key && /^[0-9a-f]{64}$/.test(key) && /^#\/(organ|scan|explore)\//.test(path)) {
    params.delete('pair');
    history.replaceState(null, '', path + (params.size ? '?' + params : ''));
    sessionStorage.setItem('atlas.viewer', key);
  }
  return sessionStorage.getItem('atlas.viewer');
}
export async function follow(key, route, scan) {
  let ack = {};
  while (key) {
    let command;
    try {
      const r = await fetch('/__viewer', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify(ack),
        redirect: 'error',
        credentials: 'omit',
      });
      if (!r.ok) break;
      command = await r.json();
      ack = {};
    } catch {
      return;
    }
    if (!command.seq) continue;
    try {
      if (command.route) {
        if (!/^#\/(organ|scan|explore)\//.test(command.route)) throw Error('Invalid model.');
        if (location.hash !== command.route) {
          history.replaceState(null, '', command.route);
          await route();
        }
      }
      const { level } = document.body.dataset;
      if (!['organ', 'scan', 'explore'].includes(level))
        throw Error('This tab is outside Organs. Open another model.');
      const read =
        level === 'scan'
          ? scan.control
          : await document.querySelector('#view-' + level + ' .studio-page').viewerReady;
      ack = { seq: command.seq, state: await read(command.control) };
    } catch (e) {
      ack = { seq: command.seq, error: e.message };
    }
  }
  sessionStorage.removeItem('atlas.viewer');
}
