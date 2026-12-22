import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { modelTree, specimenItems } from '../app/js/organ-index.mjs';
const read = (name) => readFileSync(new URL('../data/' + name, import.meta.url));
const json = (name) => JSON.parse(read('catalog/' + name + '.json'));
const hash = (data) => createHash('sha256').update(data).digest('hex');
execFileSync(process.execPath, [
  fileURLToPath(new URL('../pipeline/build-assemblies.mjs', import.meta.url)),
  '--check',
]);
const catalog = json('assemblies'),
  plates = json('dissection'),
  items = specimenItems(catalog);
const previews = json('dissection-previews');
const textures = json('textures'),
  originals = new Map(json('specimens').models.map((m) => [m.id, m]));
assert.equal(plates.assembliesSha256, hash(read('catalog/assemblies.json')));
assert.equal(catalog.models.length, 16);
assert.equal(new Set(items.map((m) => m.id)).size, items.length);
const seen = new Set();
for (const m of catalog.models) {
  const plate = plates.plates[m.id],
    buf = read(plate.file);
  assert.equal(hash(buf), plate.sha256);
  assert.equal(buf.readUInt32BE(16), plate.width);
  assert.equal(buf.readUInt32BE(20), plate.height);
  assert.equal(plate.sample[2], plate.z);
  assert.equal(hash(read(plate.ct.file)), plate.ct.sha256);
  assert.equal(hash(read('dissection/' + m.id + '.webp')), previews[m.id].sha256);
  assert.deepEqual(previews[m.id].input, [...new Set(m.parts.map((p) => p.geometrySha256))]);
  const tree = modelTree(
    items,
    items.find((i) => i.model === m.id),
  );
  assert.equal(tree.leaves.size, m.parts.length);
  assert.equal(m.branches.length, tree.root.children.length);
  for (const p of m.parts) {
    assert.equal(p.geometrySha256, originals.get(p.specimen).sha256);
    assert.equal(p.geometrySha256, textures.models[p.specimen].geometrySha256);
    assert.equal(p.asset, originals.get(p.specimen).asset);
    seen.add(p.key);
  }
}
assert.equal(seen.size, 191);
assert.equal(catalog.uniqueModels, 169);
console.log('16 VOXEL-MAN views · 169 unchanged model files, 191 unique surfaces, matching plate hashes');
if (process.argv.includes('--browser')) await browserTest();

async function browserTest() {
  const { chromium } = await import('playwright');
  const { run } = await import('../plugins/human-atlas/atlas.mjs');
  const { createViewer } = await import('../plugins/human-atlas/viewer.mjs');
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const errors = [];
  const requests = [];
  page.on('pageerror', (e) => {
    errors.push(String(e));
    console.error(e);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.url());
    requests.push(res.url());
  });
  const viewer = createViewer(async (url) => {
    await page.goto(url);
  });
  const send = async (args) => (await viewer.request(run('view', args))).state;
  const status = async () => (await viewer.request(run('view_state'))).state;
  const control = async (action, id) =>
    (await viewer.request(run('control', { action, ...(id ? { id } : {}) }))).state;
  const shot = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + '/dissection-' + name + '.png' });
  };
  const input = page.getByRole('searchbox', { name: 'Search dissections' });
  const open = async () => {
    await page.getByRole('button', { name: 'Browse photographic dissections' }).first().click();
    await page.waitForSelector('.dissection-list a');
    await page.evaluate(
      async () =>
        await Promise.all([...document.querySelectorAll('.dissection-list img')].map((i) => i.decode())),
    );
  };
  try {
    const h = await send({ id: 'organ:sio-set-heart', voxel: '360,196,189', panel: 'ct' });
    assert.deepEqual(h.voxel.rgb, [97, 53, 40]);
    assert.equal(h.voxel.ct8, 79);
    assert.equal(h.visible, 17);
    const group = 'organ:sio-set-heart:group-heart-and-pericardium';
    const one = await control('isolate', group);
    assert.equal(one.visible, 6);
    assert.deepEqual(one.sourceModels, ['organ:sio-heart-and-pericardium']);
    assert.equal((await control('separate', group)).visible, 6);
    assert.equal((await control('reset')).visible, 17);
    await open();
    await shot('gallery');
    assert.equal(await page.locator('.dissection-list a').count(), 16);
    for (const width of [320, 390, 740, 1150]) {
      await page.setViewportSize({ width, height: 820 });
      if ([320, 390].includes(width)) await shot('gallery-' + width);
      const errors = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            '.dissection-dialog,.dissection-dialog header,.dissection-list,.dissection-query,.dissection-query [role=group]',
          ),
        ]
          .filter((e) => e.scrollWidth > e.clientWidth + 2)
          .map((e) => e.className),
      );
      assert.deepEqual(errors, []);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    for (const type of ['Color slice', 'Frozen CT']) {
      await page.locator('.dissection-query').getByText(type).click();
      await page.evaluate(
        async () =>
          await Promise.all([...document.querySelectorAll('.dissection-list img')].map((i) => i.decode())),
      );
      await shot(type === 'Color slice' ? 'color' : 'ct');
    }
    await input.fill('renal');
    await page.locator('.dissection-query').getByText('Frozen CT').click();
    await page.locator('.dissection-list a[aria-label^="Kidneys"]').click();
    await page.waitForSelector('.org-layout[data-model="sio-set-kidneys"]:not([inert])');
    const renal = await status();
    assert(renal.enlarged && renal.sectionCT);
    assert.deepEqual(renal.voxel.rgb, plates.plates['sio-set-kidneys'].rgb);
    assert.equal(renal.voxel.ct8, plates.plates['sio-set-kidneys'].ct.value);
    await shot('kidneys');
    await page.setViewportSize({ width: 1340, height: 880 });
    for (const m of catalog.models) {
      const plate = plates.plates[m.id];
      const time = Date.now();
      const args = { id: 'organ:' + m.id, voxel: plate.sample.join(','), panel: 'sections' };
      const s = await send(args);
      assert.equal(s.visible, m.parts.length);
      assert.equal(s.sectionVoxels, plate.voxels, m.id);
      assert.deepEqual(s.voxel.rgb, plate.rgb);
      assert.deepEqual(
        s.sourceModels,
        m.members.map((id) => 'organ:' + id),
      );
      assert.equal(s.sectionIndex, plate.z);
      assert(s.specimenRGB && s.sectionVoxels > 0);
      console.log(m.id, Date.now() - time, 'ms', s.visible, 'parts', s.sectionVoxels, 'sampled voxels');
      if (['sio-set-abdomen', 'sio-set-chest', 'sio-set-kidneys'].includes(m.id)) await shot(m.id.slice(8));
      if (process.env.FAST && m.id === 'sio-set-abdomen') break;
    }
    assert.deepEqual(errors, []);
    assert(requests.every((url) => new URL(url).hostname === '127.0.0.1' || url.startsWith('blob:')));
    console.log('Passed regional scene, plane integrity, isolation, CT and gallery tests.');
  } finally {
    viewer.close();
    await browser.close();
  }
}
