import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { run } from '../plugins/human-atlas/atlas.mjs';
import { createViewer } from '../plugins/human-atlas/viewer.mjs';
const browser = await chromium.launch({
  channel: 'chrome',
  // GPU=1 draws on the graphics chip of a Mac, which leaves the processor free.
  args: process.env.GPU ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const p = await browser.newPage({ viewport: { width: 1350, height: 880 }, reducedMotion: 'reduce' });
let opened = 0,
  origin;
const errors = [];
p.on('pageerror', (e) => {
  console.error(e);
  errors.push(e.message);
});
p.on('console', (m) => {
  if (m.type() === 'error') console.error(m.text().slice(0, 180));
});
await p.route('**/*', (r) => {
  if (new URL(r.request().url()).origin === origin) return r.continue();
  errors.push('External request');
  return r.abort();
});
const viewer = createViewer(async (url) => {
  origin = new URL(url).origin;
  opened++;
  await p.goto(url);
});
const send = (args) =>
  viewer.request(run('view', args)).then((r) => {
    console.log(r.id, r.state.visible, r.state.spread, r.state.phase, r.state.triangles);
    assert(!r.url.includes('pair='));
    return r.state;
  });
const control = async (action, id, spread) =>
  (await viewer.request(run('control', { action, ...(id ? { id } : {}), ...(spread ? { spread } : {}) })))
    .state;
const shot = async (name) => {
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + name + '.png' });
};
try {
  assert.deepEqual(await viewer.request(run('view_state')), { connected: false });
  await assert.rejects(() => control('reset'));
  // An organ page opens like a model and says what it shows.
  const page = await send({ id: 'page:heart/cut/probe' });
  assert(page.ready && page.route.startsWith('#/explore/heart/cut/probe') && page.cut.areas);
  await assert.rejects(() => control('expand', 'z:organs'));
  const full = await send({ id: 'z:all' });
  assert.equal(full.visible, 2695);
  assert.equal(full.triangles, 2097889);
  const landmark = p.locator('.org-landmarks button').first();
  await landmark.click();
  const focused = (await viewer.request(run('view_state'))).state;
  assert(focused.selectedId.startsWith('part:') && focused.visible === 2695);
  await control('reset');
  await p.getByLabel('Filter this tree').fill('heart');
  await p.locator('[data-node="part:Left ventricle"]').waitFor();
  await p.getByLabel('Filter this tree').fill('z:organs-thorax-heart');
  await p.locator('[data-node="z:organs-thorax-heart"] [data-op=expand]').click();
  await p.locator('[data-node="part:Left ventricle"]').waitFor();
  await p.getByRole('button', { name: 'Collapse all', exact: true }).click();
  await shot('whole-tree');
  assert.equal((await control('expand', 'z:organs')).expandedIds[0], 'z:organs');
  const heart = 'z:organs-thorax-heart';
  const left = 'part:Left ventricle';
  const cardiac = await control('select', heart);
  assert.equal(cardiac.visible, 2695);
  assert.equal(cardiac.selectedId, heart);
  await p.waitForSelector('.org-spot:not([hidden])');
  await shot('cardiac-highlight');
  assert.equal((await control('isolate', heart)).visible, 15);
  const divided = await control('separate', heart, 100);
  assert.equal(divided.spread, 100);
  assert.equal(divided.visible, 15);
  await shot('cardiac-branches');
  const hidden = await control('hide', left);
  assert.equal(hidden.visible, 14);
  assert.deepEqual(hidden.hiddenIds, [left]);
  await p.reload();
  await p.waitForSelector('.org-layout:not([inert])');
  const saved = (await viewer.request(run('view_state'))).state;
  assert.equal(saved.visible, 14);
  assert.equal(saved.spread, 100);
  assert.equal(saved.isolatedId, heart);
  assert.equal((await control('show', left)).visible, 15);
  assert.equal((await control('undo')).visible, 14);
  assert.equal((await control('redo')).visible, 15);
  assert.equal((await control('assemble')).spread, 0);
  await assert.rejects(() => control('hide', heart));
  await assert.rejects(() => control('select', 'body:female:VH_F_heart'));
  assert.equal((await control('context')).visible, 2695);
  await control('reset');
  await p.getByRole('button', { name: 'Collapse all', exact: true }).click();
  await p.getByRole('button', { name: 'Expand Organs', exact: true }).click();
  await p.locator('[data-node="z:organs-thorax"] .an-label').focus();
  await p.keyboard.press('ArrowRight');
  await p.locator('[data-node="z:organs-thorax-heart"] .an-label').click();
  const manual = (await viewer.request(run('view_state'))).state;
  assert.equal(manual.selectedId, heart);
  assert.equal(manual.visible, 2695);
  await p.getByLabel('Filter this tree').fill('left ventricle');
  // “Only” shows one part, says so on its button and on the stage, and a second click brings the rest back.
  const only = p.locator('[data-node="part:Left ventricle"] .an-only');
  await only.click();
  assert.equal(await only.getAttribute('aria-pressed'), 'true');
  assert.match(await p.locator('.org-state').innerText(), /^Only Left ventricle/);
  assert.equal((await viewer.request(run('view_state'))).state.visible, 1);
  await shot('left-ventricle');
  await p.locator('.org-state').getByRole('button', { name: 'Show all', exact: true }).click();
  assert.equal((await viewer.request(run('view_state'))).state.visible, 2695);
  assert(await p.locator('.org-state').isHidden());
  const nerves = p.getByRole('checkbox', { name: 'Show Nerves', exact: true });
  await nerves.click();
  assert.equal(await nerves.getAttribute('aria-checked'), 'false');
  assert.equal((await viewer.request(run('view_state'))).state.visible, 2695 - 578);
  await nerves.click();
  assert.equal(await nerves.getAttribute('aria-checked'), 'true');
  await p.getByRole('button', { name: 'Settings', exact: true }).click();
  await p.getByLabel('Theme').selectOption('bright');
  await p.getByLabel('Tree spacing').selectOption('compact');
  await p.click('.settings .accent');
  await shot('daylight');
  await p.keyboard.press('Control+k');
  await p.waitForSelector('#search-results:not([hidden])');
  await p.keyboard.press('Escape');
  await p.getByRole('button', { name: 'Settings', exact: true }).click();
  await p.getByLabel('Theme').selectOption('deep');
  await p.click('.settings .accent');
  const hra = await send({ id: 'body:female:VH_F' });
  assert.equal(hra.visible, 956);
  assert.equal((await control('separate', 'body:female:VH_F_heart')).visible, 14);
  const male = await send({ id: 'body:male:VH_M' });
  assert.equal(male.visible, 918);
  const bp = await send({ id: 'body:bp3d:BodyParts3D' });
  assert.equal(bp.visible, 934);
  assert.equal((await control('isolate', 'body:bp3d:FMA7148')).visible, 1);
  const first = await send({ id: 'organ:ct-heart' });
  assert.equal(first.visible, 24);
  assert.equal(first.triangles, 409900);
  await shot('ct-whole');
  const box = await p.locator('.org-stage > canvas:not(.ruler)').boundingBox();
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  assert((await viewer.request(run('view_state'))).state.selectedId.startsWith('organ:ct-heart:'));
  await control('clear');
  assert(!p.url().includes('pair='));
  for (const path of [
    '/../.git/config',
    '/app/%2e%2e/%2egit/config',
    '/data/../plugins/human-atlas/server.mjs',
    '/app/.env',
    '/data/.DS_Store',
  ]) {
    assert.equal((await fetch(origin + path)).status, 404);
  }
  assert.equal((await fetch(origin + '/__viewer', { method: 'POST', headers: { origin } })).status, 403);
  assert.equal((await fetch(origin + '/app/', { headers: { origin: 'https://example.org' } })).status, 403);
  const apart = await send({ id: 'body:female:VH_F_heart', spread: 100 });
  assert.equal(apart.visible, 14);
  assert.equal(apart.spread, 100);
  await shot('hra-separated');
  await p.getByLabel('Filter this tree').fill('VH_F_left_ventricle');
  await p.locator('[data-node="body:female:VH_F_left_ventricle"] .an-label').click();
  // The panel about the picked part keeps its tools and does not lead to another page by itself.
  await p.locator('.org-panel').getByRole('group', { name: 'Everything else' }).getByText('Hidden', { exact: true }).click();
  const solo = await viewer.request(run('view_state'));
  assert.equal(solo.state.visible, 1);
  assert(solo.state.only);
  await p.getByText('Whole', { exact: true }).click();
  await p.getByRole('button', { name: 'Separate', exact: true }).click();
  await p.reload();
  await p.waitForSelector('.org-layout:not([inert])');
  const restored = await viewer.request(run('view_state'));
  assert.equal(restored.state.spread, 100);
  assert.equal(restored.state.visible, 14);
  const cut = await send({ id: 'body:bp3d:FMA7148', spread: 100 });
  assert.equal(cut.visible, 1);
  assert.equal(cut.cut.axis, 'z');
  const liver = await send({ id: 'body:male:VH_M_liver', axis: 'x', cut: 36, yaw: 24, zoom: 108 });
  assert.equal(liver.cut.position, 36);
  assert.equal(liver.pose.yaw, 24);
  assert.equal(liver.pose.zoom, 108);
  assert.equal((await send({ id: 'organ:sio-stomach', spread: 85 })).visible, 6);
  assert.equal((await send({ id: 'part:Capitate bone.l' })).visible, 1);
  const part = await send({ id: 'organ:ct-heart', part: 'organ:ct-heart:ct-3', spread: 100 });
  assert.equal(part.selected, 'ct-3');
  await shot('ct-separated');
  const flow = await send({ id: 'organ:ct-heart', panel: 'flow' });
  assert.equal(flow.flow, true);
  await shot('valve-flow');
  await p.getByText('Play', { exact: true }).click();
  await p.waitForFunction(() => document.querySelector('.org-flow input').value !== '0');
  assert.notEqual(await p.locator('.org-flow input').inputValue(), '0');
  await p.keyboard.press('Escape');
  const mitral = await send({ id: 'organ:mitral-01-1' });
  assert.equal(mitral.visible, 1);
  await p.getByLabel('Observer', { exact: true }).selectOption('2');
  await p.waitForSelector('.org-layout:not([inert])');
  await p.getByLabel('CT case', { exact: true }).selectOption('09');
  await p.waitForSelector('.org-layout:not([inert])');
  assert.equal((await viewer.request(run('view_state'))).state.id, 'organ:mitral-09-2');
  await shot('mitral');
  const beat = await send({ id: 'organ:beat', motion: 'play' });
  assert(beat.playing);
  await p.waitForFunction(() => +document.querySelector('.org-phase input').value > 0);
  await control('pause');
  const next = await viewer.request(run('view_state'));
  assert(next.state.phase > 0);
  await shot('heartbeat');
  const phase = await send({ id: 'organ:beat', phase: 40 });
  assert.equal(phase.phase, 40);
  assert(!phase.playing);
  const fine = await send({ id: 'organ:beat', phase: 40, quality: 'native' });
  assert(fine.native && fine.triangles > phase.triangles);
  await shot('native-phase');
  const labelCut = await send({ id: 'organ:beat', panel: 'sections', phase: 40, axis: 'z' });
  assert.equal(labelCut.sectionPhase, 40);
  assert(labelCut.sectionVoxels > 0 && labelCut.sectionLabels);
  assert.equal(await p.locator('.org-plane canvas').count(), 3);
  assert.equal((await control('step')).phase, 50);
  await shot('heart-planes');
  const rgb = await send({ id: 'organ:sio-heart-and-pericardium', panel: 'sections' });
  assert(rgb.specimenRGB && rgb.sectionVoxels > 0);
  await shot('specimen-heart');
  const sac = p.getByRole('checkbox', { name: 'Show pericardium', exact: true });
  await sac.click();
  assert.equal((await viewer.request(run('view_state'))).state.visible, 5);
  await sac.click();
  assert.equal((await viewer.request(run('view_state'))).state.visible, 6);
  await p.getByRole('button', { name: 'Frozen CT' }).click();
  await p.waitForSelector('.org-instruments button[aria-pressed=true]:has-text("Frozen CT")');
  const ctImage = (await viewer.request(run('view_state'))).state;
  assert(
    ctImage.sectionCT &&
      ctImage.sectionVoxels === rgb.sectionVoxels &&
      ctImage.sectionIndex === rgb.sectionIndex,
  );
  await shot('frozen-ct');
  await p.getByRole('button', { name: 'Specimen color' }).click();
  await p.getByRole('button', { name: 'Specimen color' }).click();
  assert.equal((await viewer.request(run('view_state'))).state.specimenRGB, false);
  await p.getByRole('button', { name: 'Cut along sagittal plane' }).click();
  assert.equal((await viewer.request(run('view_state'))).state.cut.axis, 'x');
  const breath = await send({ id: 'organ:breath', phase: 5, color: 'displacement', axis: 'z' });
  assert.equal(breath.state, 18);
  assert.equal(breath.meshVolumeMl, 3281);
  assert.equal(breath.geometricSections, 2);
  assert.equal(breath.studyPanel, 'displacement');
  await shot('breathing');
  assert((await control('play')).playing);
  await p.waitForFunction(() => +document.querySelector('.org-phase input').value !== 5);
  const paused = await control('pause');
  assert(!paused.playing && paused.state !== 18);
  assert.equal((await control('isolate', 'organ:breath:breath-left')).visible, 1);
  const cine = await send({ id: 'organ:cine-heart', phase: 19, panel: 'detail' });
  assert(cine.scanContext && cine.enlarged && cine.scanTexture && cine.sectionVoxels > 0);
  assert.equal((await control('step')).atrialCavityMl, 45.252);
  const chest = await send({ id: 'organ:ct-breath', color: 'scan', panel: 'sections' });
  assert(chest.scanContext && chest.scan === 'CT' && chest.visible === 6);
  assert.equal((await control('isolate', 'organ:ct-breath:ct-breath-heart')).visible, 1);
  assert.equal((await control('step')).phasePercent, 10);
  assert.equal((await control('reset')).visible, 6);
  const brain = await send({ id: 'organ:brain-mri', panel: 'sections', color: 'scan' });
  assert(brain.scan === 'MRI' && brain.scanContext && brain.visible === 193 && brain.sectionVoxels > 0);
  assert.equal((await control('isolate', 'organ:brain-mri:group-right-cortex')).visible, 74);
  await control('reset');
  const hippocampus = await control('isolate', 'organ:brain-mri:brain-mri-left-hippocampus');
  assert.equal(hippocampus.mask.voxels, 5658);
  assert.equal(hippocampus.mask.volumeMl, 5.658);
  assert.equal(hippocampus.visible, 1);
  const torso = await send({ id: 'organ:ct-atlas', panel: 'sections', color: 'scan' });
  assert(torso.scanContext && torso.scan === 'CT' && torso.scanTexture && torso.sectionVoxels > 0);
  assert.equal(torso.visible, 109);
  assert.equal(torso.sectionPhase, null);
  const organsID = 'organ:ct-atlas:group-abdominal-and-pelvic-organs';
  const kidneyID = 'organ:ct-atlas:ct-atlas-kidney-left';
  assert.equal((await control('isolate', organsID)).visible, 14);
  const selectedKidney = await control('select', kidneyID);
  assert.equal(selectedKidney.mask.volumeMl, 143.265375);
  assert.equal(selectedKidney.mask.touchesEdge, false);
  assert.equal((await control('isolate', kidneyID)).visible, 1);
  await control('reset');
  const vessels = await control('separate', 'organ:ct-atlas:group-heart-and-vessels', 42);
  assert.equal(vessels.visible, 18);
  assert.equal(vessels.spread, 42);
  const edgeLabel = await send({ id: 'organ:ct-atlas:ct-atlas-vertebrae-c5', color: 'parts' });
  assert.equal(edgeLabel.mask.voxels, 1);
  assert(edgeLabel.mask.touchesEdge && !edgeLabel.scanTexture);
  assert.match(await p.locator('.org-note').innerText(), /no vertebral shape/);
  const eye = await send({ id: 'organ:eye', target: 'near', phase: 6.25 });
  assert(eye.irisPhoto && eye.studyPanel === 'rays' && eye.target === 'near');
  assert.equal(eye.accommodationD, 0.25);
  await p.locator('.eye-optics [data-target="far"]').click();
  assert.equal((await control('step')).target, 'far');
  await shot('eye-focus');
  assert.equal((await control('separate')).spread, 100);
  assert.equal((await control('isolate', 'organ:eye:eye-iris')).visible, 1);
  await p.setViewportSize({ width: 375, height: 740 });
  await send({ id: 'organ:eye', panel: 'rays', phase: 50 });
  await shot('mobile-eye');
  await send({ id: 'organ:beat', panel: 'sections', phase: 30 });
  await shot('mobile-beat');
  await send({ id: 'z:all' });
  await shot('mobile-overview');
  await p.evaluate(() => (location.hash = '#/organ/breath?play=1&displacement=1'));
  await p.waitForSelector('.org-layout[data-model=breath]:not([inert])');
  await p.waitForSelector('.org-play[aria-label=Pause]');
  await p.locator('.org-play').click();
  await shot('mobile-breath');
  await p.setViewportSize({ width: 375, height: 740 });
  await send({ id: 'organ:sio-left-kidney', spread: 100 });
  await shot('mobile-kidney');
  await p.click('.org-tree-toggle');
  await p.waitForSelector('.org-sidebar');
  await shot('mobile-tree');
  await p.click('.org-treehead button');
  await p.click('#search-button');
  await p.fill('#search', 'mitral');
  await p.waitForSelector('#search-results li');
  await p.keyboard.press('Escape');
  for (const width of [320, 375, 768, 820, 1024, 1080, 1200, 1440]) {
    await p.setViewportSize({ width, height: 760 });
    const overflow = await p.evaluate(() =>
      [...document.querySelectorAll('.top,.org-layout,.org-sidebar,.org-middle')]
        .filter((e) => e.scrollWidth > e.clientWidth + 3)
        .map((e) => e.className),
    );
    assert.deepEqual(overflow, [], 'layout overflow ' + width + JSON.stringify(overflow));
  }
  await p.setViewportSize({ width: 375, height: 740 });
  assert.equal(await p.locator('.org-layout').evaluate((e) => e.scrollWidth <= e.clientWidth), true);
  await p.getByText('Browse models').click();
  await p.locator('.org-filters button').getByText('In motion').click();
  assert.equal(await p.locator('.org-matches a').count(), 15);
  await p.locator('.org-filters button').getByText('All models').click();
  await p.locator('.org-picker input').fill('liver');
  await p.locator('.org-matches a').first().click();
  await p.waitForSelector('.org-layout:not([inert])');
  await p.waitForSelector('.org-heading h1:text-is("liver")');
  await p.setViewportSize({ width: 1350, height: 800 });
  const globe = await send({ id: 'scan:eye-ladaf-2024-39', axis: 'x', cut: 40 });
  assert.equal(globe.id, 'scan:eye-ladaf-2024-39');
  assert.equal(globe.cut, 40);
  assert.equal(globe.view, '3D cut');
  assert.equal((await control('play')).playing, true);
  assert.equal((await control('pause')).playing, false);
  await assert.rejects(() => control('separate', 'scan:eye-ladaf-2024-39', 50));
  const raised = await send({ id: 'organ:shoulder', metric: 'upward', frame: 149 });
  assert.equal(raised.value, 49.61);
  assert.equal(raised.participantsCompared, 20);
  await p.goto(origin + '/app/#/body/female/VH_F_heart');
  await p.waitForFunction(
    () =>
      window.__atlas?.body?.isolated === 'VH_F_heart' &&
      !window.__atlas.body.systems.get('circulatory-system').overview,
  );
  await p.locator('#explode').evaluate((e) => {
    e.value = 75;
    e.dispatchEvent(new Event('input'));
  });
  await p.locator('#cut-axis').evaluate((e) => {
    e.value = 'z';
    e.dispatchEvent(new Event('change'));
  });
  const url = p.url();
  assert.match(url, /~75,z,50,/);
  await p.reload();
  await p.waitForFunction(() => window.__atlas?.body?.isolated === 'VH_F_heart');
  assert.deepEqual(
    await p.evaluate(() => {
      const b = window.__atlas.body;
      return [b.explode, b.cutState.axis, [...b.meshes.values()].filter((m) => m.visible).length];
    }),
    [0.75, 'z', 14],
  );
  assert.equal(opened, 1);
  assert.deepEqual(errors, []);
  console.log(
    'Local bridge, camera, source meshes, fallback, flow, gated CT, controls, persistence and mobile passed.',
  );
} finally {
  viewer.close();
  await browser.close();
}
