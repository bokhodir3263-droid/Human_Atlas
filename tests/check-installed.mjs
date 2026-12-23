// Use the files in an already installed plugin directory, outside this checkout.
// Substitute only the browser launcher. Pairing and asset resolution stay intact.
import assert from 'node:assert/strict';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const folder = process.argv[2];
assert(folder, 'Pass the root directory of an installed human-atlas plugin.');
const plugin = pathToFileURL(resolve(folder) + '/');
const { run, tools } = await import(new URL('atlas.mjs', plugin));
const { createViewer } = await import(new URL('viewer.mjs', plugin));
const expected = JSON.parse(readFileSync(new URL('../plugins/human-atlas/plugin.json', import.meta.url)));
const installed = JSON.parse(readFileSync(join(folder, 'plugin.json')));
assert.equal(installed.version, expected.version);
assert.equal(run('coverage').version, expected.version);
assert(tools.find((t) => t.name === 'atlas_view').inputSchema.properties.sectionZoom);
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1350, height: 870 }, reducedMotion: 'reduce' });
let opened = 0,
  origin;
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('request', (r) => {
  if (!r.url().startsWith('blob:') && new URL(r.url()).origin !== origin)
    errors.push('Unexpected request origin');
});
const viewer = createViewer(async (url) => {
  opened++;
  origin = new URL(url).origin;
  assert.equal(new URL(url).hostname, '127.0.0.1');
  await page.goto(url);
});
const request = async (command, params) => {
  const response = await viewer.request(run(command, params));
  assert(!response.url?.includes('pair='));
  return response.state;
};
try {
  assert.equal(run('models', { id: 'organ:sio-set-chest' }).total, 14);
  const assembled = await request('view', {
    id: 'organ:sio-set-chest',
    voxel: '360,196,189',
    panel: 'ct',
    sectionZoom: 2,
    black: 12,
    white: 150,
  });
  assert.deepEqual(assembled.voxel.rgb, [97, 53, 40]);
  assert.equal(assembled.voxel.ct8, 79);
  assert.equal(assembled.sectionZoom, 2);
  assert.deepEqual(assembled.displayRange, [12, 150]);
  assert.equal(assembled.visible, 14);
  const mainCanvas = page.locator('.org-stage > canvas:not(.ruler)');
  assert(!(await mainCanvas.isVisible()));
  const hidden = await request('control', { action: 'hide', id: 'organ:sio-set-chest:group-lungs' });
  assert.equal(hidden.visible, 12);
  assert.deepEqual(hidden.voxel.rgb, assembled.voxel.rgb);
  const isolated = await request('control', {
    action: 'isolate',
    id: 'organ:sio-set-chest:group-heart-and-pericardium',
  });
  assert.equal(isolated.visible, 6);
  assert(!isolated.enlarged && !isolated.voxel && isolated.triangles > 0);
  assert(await mainCanvas.isVisible());
  const apart = await request('control', {
    action: 'separate',
    id: 'organ:sio-set-chest:group-heart-and-pericardium',
    spread: 72,
  });
  assert.equal(apart.visible, 6);
  assert.equal(apart.spread, 72);
  const observed = await request('view', { id: 'organ:gait', frame: 62, metric: 'fit_R.Knee' });
  const trace = run('signals', { id: 'organ:gait', metric: 'fit_R.Knee', frame: 62 }).items[0];
  assert.equal(observed.trajectory.gapMm, trace.value);
  assert.equal(observed.trajectory.trailSamples, 51);
  const pupil = await request('view', { id: 'organ:pupil', frame: 1199, metric: 'area' });
  assert.equal(pupil.frame, 1199);
  for (const [id, frame, probe, phases] of [
    ['organ:cmr-flow', 5, 517, 20],
    ['organ:inlet-flow', 3, 12, 16],
  ]) {
    const velocity = await request('view', { id, frame, probe });
    assert.equal(velocity.frame, frame);
    assert.equal(velocity.probe.speedByFrame.length, phases);
    const peak = await request('view', { id, frame: velocity.probe.peakFrame, probe });
    assert.equal(peak.probe.index, probe);
    assert.equal(peak.probe.speed, Math.max(...velocity.probe.speedByFrame));
    assert.deepEqual(peak.probe.positionMm, velocity.probe.positionMm);
  }
  const globe = await request('view', { id: 'scan:eye-ladaf-2024-39', axis: 'x', cut: 40 });
  assert.equal(globe.view, '3D cut');
  assert.equal(globe.cut, 40);
  const raised = await request('view', { id: 'organ:shoulder', metric: 'upward', frame: 149 });
  assert.equal(raised.value, 49.61);
  assert.equal(opened, 1);
  assert.deepEqual(errors, []);
  console.log(
    'Installed',
    installed.version,
    '· paired once · photographed heart and lungs, frozen CT, hide, isolate, separate, marker fit, last pupil frame, both point velocity series, whole-organ scan cut and shoulder pose passed.',
  );
} finally {
  viewer.close();
  await browser.close();
}
