// Paired renderer checks exercise the real plugin HTTP bridge, offline assets and multi-study transport.
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { run } from '../plugins/human-atlas/atlas.mjs';
import { createViewer } from '../plugins/human-atlas/viewer.mjs';
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
let origin;
p.on('pageerror', (e) => {
  errors.push(e.message);
  console.error(e);
});
p.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
});
await p.route('**/*', (r) => {
  const u = new URL(r.request().url());
  if (u.origin === origin || ['blob:', 'data:'].includes(u.protocol)) return r.continue();
  errors.push('External request ' + u.origin);
  return r.abort();
});
const viewer = createViewer(async (url) => {
  origin = new URL(url).origin;
  await p.goto(url);
});
const state = async () => (await viewer.request(run('view_state'))).state;
const control = async (action) => (await viewer.request(run('control', { action }))).state;
const send = async (id, args = {}) => {
  const s = (await viewer.request(run('view', { id: 'organ:' + id, ...args }))).state;
  assert.equal(s.id, 'organ:' + id);
  assert(!s.route.includes('pair='));
  assert.equal(run('signals', { id: s.id, metric: s.metric, frame: s.frame }).items[0].value, s.value);
  console.log(s.id, s.frame, s.metric, s.value, s.triangles || s.videoReady);
  return s;
};
const button = (name) => p.getByRole('button', { name, exact: true });
const shot = async (file) => {
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/motion-' + file + '.png' });
};
async function pointCycle(s, phases, unit) {
  const { probe } = s;
  assert.equal(probe.speedByFrame.length, phases);
  assert.equal(probe.speedByFrame[s.frame], probe.speed);
  assert.equal(Math.max(...probe.speedByFrame), probe.speedByFrame[probe.peakFrame]);
  const download = p.waitForEvent('download');
  await button('Download point velocities CSV').click();
  const file = await download;
  const [header, ...rows] = (await readFile(await file.path(), 'utf8'))
    .trim()
    .replaceAll('"', '')
    .split('\r\n');
  assert(header.includes(unit === 'mm/s' ? 'source_time_s' : 'nominal_offset_s'));
  assert.equal(rows.length, phases);
  const inlet = unit === 'mm/s';
  const raw = await readFile(
    new URL('../data/flow/' + (inlet ? 'inlet.json' : 'cmr.f32.gz'), import.meta.url),
  );
  const data = inlet ? JSON.parse(raw) : gunzipSync(raw);
  const triple = (j) => [0, 1, 2].map((k) => data.readFloatLE(12 * j + 4 * k));
  const point = inlet ? data.xy[probe.index] : triple(probe.index);
  assert.deepEqual(point, probe.positionMm);
  rows.forEach((line, i) => {
    const values = line.split(',');
    assert.equal(+values[0], probe.index);
    assert.equal(+values[1], i);
    assert.equal(values.at(-4), unit);
    assert.equal(values.at(-1), 'CC BY 4.0');
    assert.match(values.at(-2), /^https:\/\/doi.org\//);
    const components = values.slice(-8, -5).map(Number);
    const expected = inlet ? data.frames[i][probe.index] : triple((i + 1) * 10578 + probe.index);
    assert.deepEqual(components, expected);
    assert.deepEqual(values.slice(3, -8).map(Number), point);
    assert(Math.abs(+values[2] - (inlet ? 1.758625 + i * 0.044625 : (i * 60) / 88 / 20)) < 1e-10);
    assert(Math.abs(Math.hypot(...expected) - probe.speedByFrame[i]) < 1e-9);
    assert.equal(+values.at(-5), probe.speedByFrame[i]);
    if (i === s.frame) assert.deepEqual(components, probe.components);
  });
  await button('Jump to highest sampled speed at this point').click();
  const top = await state();
  assert.equal(top.frame, probe.peakFrame);
  assert.equal(top.probe.speed, Math.max(...probe.speedByFrame));
  assert.equal(top.playing, false);
  const input = p.getByLabel('Sample point index');
  await input.fill('99999');
  await input.press('Tab');
  assert.equal(await input.inputValue(), String(probe.index));
  assert.equal((await state()).probe.index, probe.index);
}
async function layouts(id) {
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [792, 980],
    [390, 844],
    [320, 640],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(90);
    const overflow = await p.evaluate(() =>
      [
        '#view-organ .studio-page',
        '.motion-lab',
        '.motion-head',
        '.motion-value',
        '.motion-transport',
        '.motion-footer',
        '.motion-tabs',
      ]
        .map((s) => [s, document.querySelector(s)])
        .filter(([, e]) => e.scrollWidth > e.clientWidth + 2)
        .map(([s, e]) => [s, e.scrollWidth, e.clientWidth]),
    );
    assert.deepEqual(overflow, [], id + ' horizontal overflow ' + width + ' ' + JSON.stringify(overflow));
    if (width === 390 || width === 1440) await shot(id + '-' + width);
    assert((await p.locator('.motion-stage').boundingBox()).height >= 120);
  }
  await button('Study settings').click();
  await p.locator('.motion-side').waitFor();
  await button('Dismiss controls').click();
  await p.setViewportSize({ width: 1440, height: 900 });
}
try {
  const s = await send('gait', { frame: 33 });
  assert.equal(s.visible, 22);
  assert.equal(s.paths, 80);
  assert(s.triangles >= 61283);
  assert.equal(s.comparison.metric, 'knee_angle_l');
  assert.equal(s.value, 6.845517);
  await layouts('gait');
  await p.locator('.contents a[data-page=motion]').click();
  assert.equal(await p.locator('.org-study-dialog a').count(), 15);
  await shot('list');
  await p.keyboard.press('Escape');
  await button('Graph left vertical ground reaction force').click();
  assert.equal((await state()).metric, 'ground_force_l_vy');
  await button('Markers').click();
  assert.equal((await state()).measuredMarkers, 41);
  await button('Choose a signal').click();
  await p.getByLabel('Filter signals').fill('soleus_r__ankle');
  await p.locator('.motion-results button').first().click();
  assert.equal((await state()).metric, 'soleus_r__ankle_angle_r_arm');
  const [csv] = await Promise.all([p.waitForEvent('download'), button('Download signal CSV').click()]);
  assert(csv.suggestedFilename().endsWith('soleus_r__ankle_angle_r_arm.csv'));
  assert.equal((await control('step')).frame, 34);
  assert((await control('play')).playing);
  // Software rendering on a busy computer can need longer than one frame's time.
  for (let i = 0; i < 40 && (await state()).frame === 34; i++) await p.waitForTimeout(100);
  const after = await control('pause');
  assert(!after.playing && after.frame !== 34);
  const emg = await send('gait', {
    frame: 62,
    metric: 'soleus',
    layers: 'markers,grid,forces',
    yaw: -30,
    rate: 1,
  });
  assert.equal(emg.visible, 0);
  assert.equal(emg.measuredMarkers, 41);
  assert.equal(emg.pose.yaw, -30);
  await button('Focus 3D view').click();
  assert(!(await p.locator('.motion-chart').isVisible()));
  await button('Leave focus').click();
  await button('Study methods and limitations').click();
  assert.match(await p.locator('.motion-info').innerText(), /30.8 mm/);
  await p.keyboard.press('Escape');
  const knee = await send('gait', { frame: 62, metric: 'fit_R.Knee' });
  assert.equal(knee.trajectory.name, 'R.Knee');
  assert.equal(knee.trajectory.trailSamples, 51);
  assert.equal(knee.trajectory.firstFrame, 12);
  assert.equal(knee.trajectory.type, 'marker');
  assert(Math.abs(knee.trajectory.gapMm - 26.02934235979909) < 1e-8);
  assert.equal(knee.trajectory.gapMm, knee.value);
  await button('Trace motion').click();
  assert.equal((await state()).trajectory.trailSamples, 0);
  await button('Choose a signal').click();
  await p.getByLabel('Filter signals').fill('marker_L.Heel_y');
  await p.locator('.motion-results button').first().click();
  const heel = await state();
  assert.equal(heel.trajectory.name, 'L.Heel');
  assert.equal(heel.trajectory.positionM[1], heel.value);
  assert.equal(heel.trajectory.trailSamples, 51);
  const atStart = await send('gait', { frame: 0, metric: 'joint_walker_knee_r_z', layers: 'joints,trail' });
  assert.equal(atStart.trajectory.trailSamples, 1);
  assert.equal(atStart.trajectory.positionM[2], atStart.value);
  const step = await control('step');
  assert.equal(step.trajectory.trailSamples, 2);
  const runPath = await send('running', { frame: 610, metric: 'joint_ankle_r_y' });
  assert.equal(runPath.trajectory.trailSamples, 501);
  assert.equal(runPath.trajectory.type, 'joint');
  assert.equal(runPath.trajectory.positionM[1], 0.140416);
  const runSample = await send('running', { frame: 110 });
  assert.equal(runSample.paths, 92);
  assert.equal(runSample.visible, 18);
  assert.equal(runSample.bodies, 20);
  assert.equal(runSample.forceScaleN, 2000);
  assert(Math.abs(runSample.forcesN.r[1] - 1977.16) < 0.01);
  await layouts('running');
  const squatPath = await send('squat', { frame: 109, metric: 'com_y' });
  assert.equal(squatPath.trajectory.type, 'mass');
  assert.deepEqual(squatPath.trajectory.positionM, squatPath.centerOfMassM);
  assert.equal(squatPath.value, 0.996503);
  const squatSample = await send('squat', { frame: 76 });
  assert.equal(squatSample.paths, 80);
  assert.equal(squatSample.forcesN, null);
  assert.equal(squatSample.bodies, 22);
  assert(Math.abs(squatSample.value - 79.52) < 0.02);
  assert.equal(await button('Ground forces').count(), 0);
  assert.equal(await button('Markers').count(), 0);
  await layouts('squat');
  const flow = await send('cmr-flow', { frame: 5, probe: 517 });
  assert.equal(flow.sites, 10578);
  assert(flow.maskAlignment && flow.nominalTiming);
  assert.equal(flow.probe.index, 517);
  assert(Math.abs(flow.probe.speed - 17.59) < 0.01);
  assert.notEqual((await control('step')).probe.speed, flow.probe.speed);
  await pointCycle(flow, 20, 'cm/s');
  await layouts('cmr-flow');
  const cut = await send('cmr-flow', { depth: 50, frame: 5 });
  assert(cut.visible > 0 && cut.visible < flow.sites);
  assert.equal(cut.meanSpeed, flow.meanSpeed);
  const plane = await send('inlet-flow', { frame: 3, probe: 12, layers: 'arrows,plane,signed' });
  assert.equal(plane.visible, 254);
  assert.equal(plane.probe.index, 12);
  assert(Math.abs(plane.probe.speed - 467.76) < 0.01);
  await pointCycle(plane, 16, 'mm/s');
  await layouts('inlet-flow');
  await p.locator('.flow-probe button').first().click();
  assert.equal((await state()).probe, null);
  assert.equal(await p.locator('.flow-cycle').isVisible(), false);
  const voice = await send('voice', { frame: 120 });
  assert(voice.opticalVideo && voice.videoReady);
  assert.equal(voice.videoFrame, 300);
  assert.equal((await control('step')).videoFrame, 301);
  await layouts('voice');
  await control('play');
  await p.waitForTimeout(400);
  const paused = await control('pause');
  assert(paused.frame > 121 && !paused.playing);
  assert.equal(paused.videoFrame, 180 + paused.frame);
  const end = await send('voice', { frame: 999, layers: 'none' });
  assert.equal(end.videoFrame, 1179);
  assert.equal(end.roi, null);
  const first = await control('step');
  assert.equal(first.videoFrame, 180);
  const light = await send('pupil', { frame: 100, metric: 'area' });
  assert.equal(light.pupilAreaPx2, 1381);
  assert(light.labeledStimulus);
  assert.equal(light.relativeSeconds, 0);
  await layouts('pupil');
  await button('Go to labeled onset 2').click();
  assert.equal((await state()).frame, 210);
  await button('Compare all ten trials').click();
  assert.deepEqual((await state()).layers, ['onset']);
  await control('play');
  await p.waitForTimeout(500);
  const later = await control('pause');
  assert(later.frame > 210 && later.timeSeconds > 5.0148313);
  const minimum = await send('pupil', { frame: 118, metric: 'area' });
  assert.equal(minimum.value, 759);
  assert.equal(minimum.changePx2, -622);
  assert(!minimum.labeledStimulus);
  await send('pupil', { frame: 1199, metric: 'eye' });
  assert.equal((await control('step')).frame, 0);
  const airwayNotice = await viewer.request(run('view', { id: 'organ:airway', frame: 305 }));
  assert(airwayNotice.state.contentNotice && !airwayNotice.rendered);
  assert.equal(await p.locator('video').count(), 0);
  const airway = await control('show-footage');
  assert.equal(airway.observation.figure, '3a');
  assert.equal(airway.sourceFrame, 305);
  await p.locator('.motion-figure').last().click();
  assert.equal((await state()).observation.figure, '3b');
  assert.equal((await state()).sourceFrame, 266);
  await layouts('airway');
  const notice = await viewer.request(run('view', { id: 'organ:scope-heart', frame: 131 }));
  assert.equal(notice.rendered, false);
  assert.equal(notice.state.contentNotice, true);
  assert.equal(await p.locator('video').count(), 0);
  assert.equal(
    await p.evaluate(
      () => performance.getEntriesByType('resource').filter((r) => r.name.endsWith('appendage.mp4')).length,
    ),
    0,
  );
  await shot('surgical-notice');
  const video = await control('show-footage');
  assert(video.surgery && video.videoReady && !video.roi);
  assert.equal(video.sourceFrame, 827);
  assert.equal(video.videoFrame, 131);
  assert.equal((await control('step')).sourceFrame, 696);
  await layouts('scope-heart');
  await control('play');
  await p.waitForTimeout(400);
  const cardiac = await control('pause');
  assert(cardiac.frame > 0 && cardiac.sourceFrame === cardiac.frame + 696);
  await p.locator('.motion-hide-film').click();
  await button('Show surgical footage').waitFor();
  assert((await state()).contentNotice);
  await button('Show surgical footage').click();
  await p.locator('.motion-lab[data-ready]').waitFor();
  assert((await state()).videoReady);
  await send('gait', { frame: 113, metric: 'ground_torque_r_z' });
  assert.equal((await control('step')).frame, 0);
  const back = (await viewer.request(run('view', { id: 'organ:beat', phase: 20 }))).state;
  assert.equal(back.phase, 20);
  assert.deepEqual(errors, []);
  console.log('Study layers, measurements, signal lookup, video, CSV, viewport and pairing passed.');
} finally {
  viewer.close();
  await browser.close();
}
