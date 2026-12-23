// Local, opt-in rendering. No listening socket until a validated view request.
// A session owns one dedicated tab. Only the browser can poll for commands.
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const registration = path.join(os.homedir(), '.config', 'human-atlas', 'viewer.json');
const checkout = fileURLToPath(new URL('../../', import.meta.url));
function isAtlas(root) {
  return (
    typeof root === 'string' &&
    path.isAbsolute(root) &&
    [
      'app/index.html',
      'app/js/organ.js',
      'app/js/viewer-bridge.js',
      'data/catalog/specimens.json',
      'data/catalog/assemblies.json',
      'data/catalog/dissection.json',
      'data/catalog/respiration.json',
      'data/catalog/eye.json',
      'data/catalog/textures.json',
      'data/catalog/cardiac-sections.json',
    ].every((f) => fs.existsSync(path.join(root, f)))
  );
}
// Called only by the checkout CLI, never by MCP arguments.
export function register() {
  if (!isAtlas(checkout)) throw Error('Run this command from a full Human Atlas checkout.');
  let before;
  try {
    before = JSON.parse(fs.readFileSync(registration, 'utf8')).root;
  } catch {}
  fs.mkdirSync(path.dirname(registration), { recursive: true, mode: 0o700 });
  fs.writeFileSync(registration, JSON.stringify({ root: checkout }) + '\n', { mode: 0o600 });
  return { registered: checkout, savedIn: registration, ...(before && before !== checkout ? { replaced: before } : {}) };
}
export function findAtlas() {
  let saved;
  try {
    saved = JSON.parse(fs.readFileSync(registration, 'utf8')).root;
  } catch {}
  const root = [process.env.HUMAN_ATLAS_ROOT, checkout, saved].find(isAtlas);
  if (!root)
    throw Error(
      'Viewer needs the full checkout. In its root run node plugins/human-atlas/cli.mjs register. Retrieval works without it.',
    );
  return fs.realpathSync(root);
}
async function launchBrowser(url) {
  const open = promisify(execFile);
  if (process.platform === 'darwin') await open('/usr/bin/open', [url]);
  else if (process.platform === 'win32') await open('rundll32.exe', ['url.dll,FileProtocolHandler', url]);
  else await open('xdg-open', [url]);
}
const mime = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.html': 'text/html',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.md': 'text/plain',
  '.bin': 'application/octet-stream',
  '.gz': 'application/gzip',
  '.pdb': 'text/plain',
  '.png': 'image/png',
  '.mp4': 'video/mp4',
  '.jpg': 'image/jpeg',
};
function staticAsset(root, req, res) {
  let name;
  try {
    name = decodeURIComponent(req.url.split('?')[0]);
  } catch {
    return res.writeHead(400).end();
  }
  if (name === '/app/') name += 'index.html';
  if (!/^\/(app|data)\//.test(name) && !['/research/sources.json', '/ATTRIBUTION.md'].includes(name))
    return res.writeHead(404).end();
  if (name.includes('\\') || name.split('/').some((s) => s.startsWith('.'))) return res.writeHead(404).end();
  const type = mime[path.extname(name)];
  const file = path.join(root, name);
  try {
    if (!type || fs.realpathSync(file) !== file) throw Error();
    const stat = fs.statSync(file);
    if (!stat.isFile()) throw Error();
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': stat.size,
      'Cache-Control': 'private, max-age=60',
    });
    fs.createReadStream(file)
      .on('error', () => res.destroy())
      .pipe(res);
  } catch {
    res.writeHead(404).end();
  }
}

export function createViewer(launch = launchBrowser) {
  let server,
    origin,
    secret,
    waiting,
    pending,
    serial = 0;
  function finish(err, result) {
    if (!pending) return;
    clearTimeout(pending.timer);
    const { resolve, reject } = pending;
    pending = null;
    if (err) reject(err);
    else resolve(result);
  }
  function send() {
    if (!waiting || !pending || pending.sent) return;
    const res = waiting;
    waiting = null;
    pending.sent = true;
    res.end(
      JSON.stringify({ seq: pending.seq, route: pending.plan.route || null, control: pending.plan.control }),
    );
  }
  async function start() {
    const root = findAtlas();
    server = http.createServer(async (req, res) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'no-referrer');
      if ('http://' + req.headers.host !== origin || (req.headers.origin && req.headers.origin !== origin))
        return res.writeHead(403).end();
      if (req.method === 'GET') return staticAsset(root, req, res);
      if (
        req.method !== 'POST' ||
        req.url !== '/__viewer' ||
        req.headers.origin !== origin ||
        !secret ||
        req.headers.authorization !== 'Bearer ' + secret
      )
        return res.writeHead(403).end();
      let ack;
      try {
        let b = '';
        for await (const chunk of req) {
          b += chunk;
          if (b.length > 16384) throw Error();
        }
        ack = JSON.parse(b);
        if (!ack || typeof ack !== 'object') throw Error();
      } catch {
        return res.writeHead(400).end();
      }
      if (ack.seq && pending?.sent && pending.seq === ack.seq) {
        const { plan } = pending;
        if (ack.error) finish(Error('Viewer: ' + String(ack.error).slice(0, 300)));
        else if (
          !ack.state ||
          (ack.state.contentNotice === true && ['organ:scope-heart', 'organ:airway'].includes(ack.state.id)
            ? false
            : ack.state.page
              ? !ack.state.ready
              : ack.state.volume
              ? !ack.state.rendered
              : ack.state.study
              ? !Number.isInteger(ack.state.frame) ||
                !Number.isFinite(ack.state.value) ||
                (ack.state.id === 'organ:pupil'
                  ? !ack.state.signalReady
                  : ack.state.opticalVideo
                    ? !ack.state.videoReady
                    : !ack.state.triangles)
              : !ack.state.visible || !ack.state.triangles) ||
          (plan.simulation && !ack.state.flow) ||
          (plan.id && (plan.id !== ack.state.id || (!plan.page && plan.surfaces !== ack.state.parts)))
        )
          finish(Error('The viewer did not confirm the requested display.'));
        else
          finish(null, {
            ...plan,
            rendered: !ack.state.contentNotice,
            ...(ack.state.contentNotice ? { warning: ack.state.disclosure } : {}),
            state: ack.state,
            url: origin + '/app/' + ack.state.route,
          });
      }
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/json');
      waiting?.end('{}');
      waiting = res;
      const expire = setTimeout(() => res.end('{}'), 20000);
      res.on('close', () => {
        clearTimeout(expire);
        if (waiting === res) waiting = null;
      });
      send();
    });
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => {
        origin = 'http://127.0.0.1:' + server.address().port;
        resolve();
      });
    });
  }
  async function request(plan) {
    if (pending) throw Error('A model is still loading. Wait for its response.');
    // Navigation and renewing a long poll can briefly leave no pending response.
    if (server && secret && !waiting)
      for (let i = 0; i < 12 && !waiting; i++) await new Promise((r) => setTimeout(r, 50));
    if (plan.control && !waiting) throw Error('Open a model with atlas_view before issuing controls.');
    if (plan.inspect && !waiting) return { connected: false };
    if (!server) await start();
    return new Promise((resolve, reject) => {
      const seq = ++serial;
      const timer = setTimeout(
        () => finish(Error('No renderer acknowledgement. Check the local browser and WebGL, then retry.')),
        45000,
      );
      pending = { seq, plan, resolve, reject, timer };
      if (waiting) send();
      else {
        secret = randomBytes(32).toString('hex');
        const url = origin + '/app/' + plan.route + (plan.route.includes('?') ? '&' : '?') + 'pair=' + secret;
        Promise.resolve()
          .then(() => launch(url))
          .catch(() => {
            if (pending?.seq === seq)
              finish(Error('Could not open the local browser. Check the desktop session.'));
          });
      }
    });
  }
  function close() {
    secret = null;
    finish(Error('Viewer closed.'));
    waiting?.end('{}');
    server?.close();
    server?.closeAllConnections();
  }
  return { request, close };
}
