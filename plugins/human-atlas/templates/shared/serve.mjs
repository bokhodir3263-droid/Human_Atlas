// A small local web server. Run node serve.mjs, then open the printed address.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fs.realpathSync(fileURLToPath(new URL('./', import.meta.url)));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
  '.md': 'text/plain; charset=utf-8',
};
const server = http.createServer((req, res) => {
  let file;
  try {
    file = path.join(root, decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!(fs.realpathSync(file) + path.sep).startsWith(root + path.sep)) throw Error();
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Content-Length': fs.statSync(file).size, 'Cache-Control': 'no-cache' });
  } catch {
    return res.writeHead(404).end('Not found');
  }
  fs.createReadStream(file).pipe(res);
});
server.listen(Number(process.env.PORT ?? 4173), '127.0.0.1', () => console.log('Open http://localhost:' + server.address().port));
