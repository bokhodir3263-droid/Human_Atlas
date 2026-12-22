// Run against the locally served atlas with Playwright and Chrome. No remote assets.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || 'playwright');
const chrome = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await chrome.newPage({ viewport: { width: 1200, height: 1040 }, reducedMotion: 'reduce' });
const data = new URL('../data/', import.meta.url);
const manifest = {};
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
function write(id, url, sources, operation) {
  const bytes = Buffer.from(url.split(',')[1], 'base64');
  const file = 'previews/' + id + '.webp';
  writeFileSync(new URL(file, data), bytes);
  manifest[id] = {
    file,
    bytes: bytes.length,
    sha256: hash(bytes),
    operation,
    inputs: sources.map((file) => ({ file, sha256: hash(readFileSync(new URL(file, data))) })),
  };
}
mkdirSync(new URL('previews/', data), { recursive: true });
try {
  await page.goto((process.argv[2] || 'http://localhost:8000/') + 'app/#/cell');
  await page.waitForFunction(() => window.__atlas);
  for (const id of ['kidney', 'pancreas', 'hbb']) {
    const file = 'field/' + id + '.jpg';
    const url = await page.evaluate(async (file) => {
      const img = new Image();
      img.src = '../data/' + file;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 192;
      canvas.height = Math.round((192 * img.height) / img.width);
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/webp', 0.86);
    }, file);
    write(
      'slide-' + id,
      url,
      [file],
      'HPA image, scaled to 192 px wide with aspect ratio preserved. Decorative navigation only.',
    );
  }
  const items = await page.evaluate(() => window.__atlas.data.tissue.items);
  for (const it of items) {
    const url = await page.evaluate(async (it) => {
      const im = new Image();
      im.src = '../data/' + it.file;
      await im.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 280;
      const ctx = canvas.getContext('2d'),
        k = Math.min(456 / im.width, 256 / im.height);
      const w = im.width * k,
        h = im.height * k;
      ctx.fillStyle = '#faf9f5';
      ctx.fillRect(0, 0, 480, 280);
      ctx.drawImage(im, (480 - w) / 2, (280 - h) / 2, w, h);
      return canvas.toDataURL('image/webp', 0.88);
    }, it);
    write(it.id, url, [it.file], 'HRA SVG fit without cropping, 480×280 WebP');
  }
  for (const id of ['bp3d', 'male', 'female']) {
    await page.evaluate((id) => (location.hash = '#/body/' + id), id);
    await page.waitForFunction(
      (id) => window.__atlas.body?.sex === id && document.querySelector('#body-loading').hidden,
      id,
      { timeout: 180000 },
    );
    const [url, files] = await page.evaluate(() => {
      const b = window.__atlas.body;
      b.active = false;
      b.renderer.setPixelRatio(1);
      b.renderer.setSize(510, 1080, false);
      b.camera.aspect = 510 / 1080;
      b.camera.updateProjectionMatrix();
      b.resetView(0);
      b.renderer.render(b.scene, b.camera);
      return [
        b.canvas.toDataURL('image/webp', 0.92),
        b.catalog.systems
          .filter((s) => b.systems.get(s.id).loaded)
          .map((s) => (b.systems.get(s.id).overview ? b.catalog.detail[s.file].file : s.file)),
      ];
    });
    write(
      id,
      url,
      files,
      'Default layers and lighting, front camera, transparent WebP. Same terms as source model.',
    );
    console.log(id);
  }
  writeFileSync(new URL('catalog/previews.json', data), JSON.stringify(manifest, null, 2) + '\n');
} finally {
  await chrome.close();
}
