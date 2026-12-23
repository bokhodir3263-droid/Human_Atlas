// A local viewport benchmark. Run with the atlas server on port 8000.
// Compare hashes on one host and browser. The frame interval includes waiting
// for the next animation callback. It does not measure input-to-photon delay.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const baseline = process.argv.includes('--before');
const scripts = ['atlas-tree.js', 'organ-scene.js', 'organ-studies.js', 'specimen-textures.js'];
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 1400, height: 890 }, reducedMotion: 'reduce' });
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  // Serve the same assets, CSS, tests and viewer. Switch only the four
  // rendering scripts from the pre-optimization reference revision.
  for (const file of scripts) {
    const path = 'app/js/' + file;
    const body = baseline
      ? execFileSync('git', ['show', '7d608b5:' + path], { cwd: root })
      : readFileSync(new URL('../' + path, import.meta.url));
    await p.route('**/' + path, (r) => r.fulfill({ contentType: 'text/javascript', body }));
  }

  for (const [id, c] of [
    ['brain-mri', '160,143,114'],
    ['ct-atlas', '130,299,146'],
    ['sio-set-chest', '295,141,138'],
  ]) {
    await p.goto('http://127.0.0.1:8000/app/#/organ/' + id + '?voxel=' + c + '&enlarge=1');
    await p.waitForSelector('.org-layout[data-model="' + id + '"]:not([inert])', { timeout: 60000 });
    const r = await p.evaluate(async () => {
      const el = document.querySelector('[aria-label="Cut position"]'),
        start = +el.value;
      const state = await document.querySelector('#view-organ .studio-page').viewerReady;
      const input = (n) => {
        el.value = n;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      const next = () => new Promise(requestAnimationFrame);
      for (let n = 0; n < 5; n++) input(start - 5 + n);
      await next();
      await next();
      const times = [],
        laps = [],
        startMotion = performance.now();
      for (let n = 0; n < 26; n++) {
        const t = performance.now();
        input(start + (n % 16) - 8);
        times.push(performance.now() - t);
        await next();
        laps.push(performance.now() - t);
      }
      const totalMs = performance.now() - startMotion;
      const s = await state();
      const median = (a) => +a.sort((a, b) => a - b)[Math.floor(a.length / 2)].toFixed(2);
      const pixelHashes = [];
      for (const canvas of document.querySelectorAll('.org-plane canvas,.org-big-plane canvas')) {
        const px = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
        pixelHashes.push(
          [...new Uint8Array(await crypto.subtle.digest('SHA-256', px.data))]
            .map((s) => s.toString(16).padStart(2, '0'))
            .join(''),
        );
      }
      return {
        cover: document.querySelector('.org-stage > canvas:not(.ruler)').style.visibility,
        medianUpdateMs: median(times),
        medianFrameMs: median(laps),
        totalMs: +totalMs.toFixed(1),
        index: s.sectionIndex,
        voxels: s.sectionVoxels,
        pixelHashes,
      };
    });
    assert.equal(r.index, +c.split(',')[2] + 1);
    assert.equal(r.pixelHashes.length, 4);
    assert.deepEqual(errors, []);
    assert.equal(r.cover, baseline ? '' : 'hidden');
    assert(r.voxels > 0);
    console.log(JSON.stringify({ id, ...r }));
  }
} finally {
  await browser.close();
}
