// Renders one navigation picture per whole-organ scan with the scan view's own renderer.
// Uses Chrome via the optional test dependencies. Start the local static server first.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { scanOpening } from '../app/js/scan-views.mjs';
const { chromium } = createRequire(new URL('../tests/package.json', import.meta.url))('playwright');
const dir = new URL('../data/scan-previews/', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const scans = read('../data/catalog/organ-scans.json').scans.filter((s) => s.whole);
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
mkdirSync(dir, { recursive: true });
const previews = {};
try {
  const p = await browser.newPage();
  await p.route('**/scan-previews.html', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<style>.scan-stage{width:240px;height:240px}.scan-stage canvas{width:100%;height:100%}</style><script type="importmap">{"imports":{"three":"/app/vendor/three/three.module.min.js","three/addons/":"/app/vendor/three/addons/"}}</script>',
    }),
  );
  await p.goto((process.env.ATLAS_URL || 'http://localhost:8000') + '/scan-previews.html');
  for (const scan of scans) {
    const { yaw, pitch, axis, cut } = scanOpening[scan.organ];
    const view = { yaw, pitch, zoom: 118, axis, cut, level: scan.surfaceLevel };
    const image = await p.evaluate(
      async ({ scan, view }) => {
        const { scanModel } = await import('/app/js/scan-volume.js');
        const worker = new Worker('/app/js/scan-decode.js', { type: 'module' });
        const { size, bytes, encoding, surfaceLevel } = scan;
        const loaded = await new Promise((resolve, reject) => {
          let kept;
          worker.onerror = (e) => reject(Error(e.message));
          worker.onmessage = ({ data }) => {
            if (data.error) reject(Error(data.error));
            else if ('piece' in data) resolve({ ...kept, first: data.piece, find: async () => null });
            else if (data.voxels) {
              kept = data;
              worker.postMessage({ level: surfaceLevel });
            }
          };
          worker.postMessage({
            url: new URL('/data/' + scan.file, location.href).href,
            item: { size, bytes, encoding, surfaceLevel },
          });
        });
        const host = document.createElement('div');
        document.body.append(host);
        // The first frame is drawn before scanModel returns, so the canvas can be read here.
        const model = scanModel(host, scan, loaded, Object.values(view));
        const picture = host.querySelector('canvas').toDataURL('image/webp', 0.94);
        model.dispose();
        host.remove();
        worker.terminate();
        return picture;
      },
      { scan, view },
    );
    const bytes = Buffer.from(image.split(',')[1], 'base64');
    writeFileSync(new URL(scan.id + '.webp', dir), bytes);
    previews[scan.id] = {
      input: scan.sha256,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      ...view,
    };
    console.log(scan.id, bytes.length);
  }
  writeFileSync(
    new URL('../data/catalog/scan-previews.json', import.meta.url),
    JSON.stringify(previews, null, 2) + '\n',
  );
} finally {
  await browser.close();
}
