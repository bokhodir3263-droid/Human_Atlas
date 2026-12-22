// Navigation thumbnails use the same WebGL renderer and the same local
// color recording as the reader. Requires the static app and Playwright.
// Usage: node pipeline/render-motion-previews.mjs [study id…]. Without ids it renders every study.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { motionRecords, motionCatalog, motionDataset } from '../app/js/motion-records.mjs';
const { chromium } = createRequire(new URL('../tests/package.json', import.meta.url))('playwright');
const root = new URL('../data/', import.meta.url);
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const only = process.argv.slice(2);
const known = only.length ? JSON.parse(readFileSync(new URL('catalog/motion-previews.json', root))) : {};
const manifest = {};
try {
  const page = await browser.newPage({ viewport: { width: 1150, height: 760 } });
  for (const [id, spec] of Object.entries(motionRecords)) {
    if (spec.disclosure) continue; // No surgical images in navigation.
    if (only.length && !only.includes(id)) {
      if (known[id]) manifest[id] = known[id];
      continue;
    }
    const m = motionDataset(
      id,
      JSON.parse(readFileSync(new URL('catalog/' + motionCatalog(id) + '.json', root))),
    );
    const frame = id === 'voice' ? 120 : spec.start;
    await page.goto(
      (process.env.ATLAS_URL || 'http://127.0.0.1:8000') + '/app/#/organ/' + id + '?frame=' + frame,
    );
    await page.waitForSelector('.motion-lab[data-ready][data-study="' + id + '"]');
    await page.addStyleTag({
      content:
        '.motion-stage{width:280px;height:280px}.motion-stage > :not(canvas,.voice-field,.pupil-field),.voice-roi,.pupil-readout,.pupil-label,.pupil-reference{display:none!important}.pupil-field{display:grid!important;place-items:center;inset:0!important}.pupil-dial{width:180px!important}',
    });
    const s = await page.evaluate(async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return (await document.querySelector('#view-organ .studio-page').viewerReady)();
    });
    if (s.frame !== frame) throw Error('Incorrect sample');
    const png = await page.locator('.motion-stage').screenshot();
    const url = await page.evaluate(
      async (src) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 240;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(image, 0, 0, 240, 240);
        return canvas.toDataURL('image/webp', 0.94);
      },
      'data:image/png;base64,' + png.toString('base64'),
    );
    const out = Buffer.from(url.split(',')[1], 'base64');
    writeFileSync(new URL('organ-previews/' + id + '.webp', root), out);
    manifest[id] = {
      source: m.source,
      frame,
      input: m.sha256 || m.input?.sha256 || m.payload.sha256,
      geometry: m.geometry?.sha256,
      sha256: createHash('sha256').update(out).digest('hex'),
    };
  }
  writeFileSync(new URL('catalog/motion-previews.json', root), JSON.stringify(manifest, null, 2) + '\n');
} finally {
  await browser.close();
}
