// Uses Chrome via the optional test dependencies. Start the local static server first.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const { chromium } = createRequire(new URL('../tests/package.json', import.meta.url))('playwright');
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const collection = process.argv.includes('--dissections');
const dir = new URL(collection ? '../data/dissection/' : '../data/organ-previews/', import.meta.url);
const angles = {
  chest: [-12, 3],
  heart: [-18, 5],
  neck: [16, 4],
  spine: [-50, 0],
  ribs: [-23, 9],
  hips: [12, 13],
  pelvis: [-24, 24],
  wall: [14, 9],
  fat: [-20, 6],
  'left-arm': [-30, 5],
  'right-arm': [30, 5],
};
const poses = collection
  ? JSON.parse(readFileSync(new URL('../data/catalog/assemblies.json', import.meta.url))).models.map((m) => [
      m.id,
      ...(angles[m.id.slice(8)] || [-9, 5]),
    ])
  : null;
mkdirSync(dir, { recursive: true });
const previews = {};
try {
  const p = await browser.newPage();
  await p.route('**/previews.html', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<script type="importmap">{"imports":{"three":"/app/vendor/three/three.module.min.js","three/addons/":"/app/vendor/three/addons/"}}</script>',
    }),
  );
  await p.goto((process.env.ATLAS_URL || 'http://localhost:8000') + '/previews.html');
  for (const [id, yaw, pitch] of poses || [
    ['sio-heart-and-pericardium', -15, 5],
    ['sio-lungs', 0, 0],
    ['eye', 22, 5],
    ['sio-liver', -13, 12],
    ['sio-left-kidney', 18, 0],
    ['sio-stomach', -16, 10],
    ['sio-pancreas', 0, 0],
    ['breath', -15, 2],
    ['beat', -20, 0],
    ['ct-breath', -14, 3],
    ['ct-atlas', -18, 4],
    ['brain-mri', -42, 18],
    ['cine-heart', 28, 9],
  ]) {
    const result = await p.evaluate(
      async ({ id, yaw, pitch }) => {
        const { organScene } = await import('/app/js/organ-scene.js');
        const { specimenItems } = await import('/app/js/organ-index.mjs');
        const catalog = id.startsWith('sio-set-')
          ? 'assemblies'
          : ['ct-atlas', 'brain-mri'].includes(id)
            ? id
            : id === 'ct-breath'
              ? 'breath-images'
              : id === 'cine-heart'
                ? 'cine-heart'
                : id === 'eye'
                  ? 'eye'
                  : id === 'breath'
                    ? 'respiration'
                    : 'specimens';
        const item = specimenItems(await (await fetch('/data/catalog/' + catalog + '.json')).json()).find(
          (m) => m.id === 'organ:' + id,
        );
        const canvas = document.createElement('canvas');
        canvas.style.cssText = item.assembly ? 'width:444px;height:320px' : 'width:240px;height:240px';
        document.body.append(canvas);
        const end = new AbortController();
        const ignore = () => {};
        const scene = organScene(canvas, item, end.signal, ignore, ignore, ignore);
        await scene.load(0);
        scene.update(0, { axis: '', active: new Set(), visible: item.parts.map(() => true), texture: true });
        scene.angles(yaw, pitch, item.assembly ? 108 : id === 'eye' ? 118 : 111);
        scene.report();
        const image = canvas.toDataURL('image/webp', 0.94);
        end.abort();
        canvas.remove();
        return {
          image,
          source: item.source,
          input: item.assembly
            ? [...new Set(item.parts.map((p) => p.geometrySha256))]
            : ((item.frames?.[0] || item).sha256 ?? item.parts.map((p) => p.sha256)),
        };
      },
      { id, yaw, pitch },
    );
    const bytes = Buffer.from(result.image.split(',')[1], 'base64');
    writeFileSync(new URL(id + '.webp', dir), bytes);
    previews[id] = {
      source: result.source,
      input: result.input,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      yaw,
      pitch,
    };
    console.log(id, bytes.length);
  }
  writeFileSync(
    new URL(
      collection ? '../data/catalog/dissection-previews.json' : '../data/catalog/organ-previews.json',
      import.meta.url,
    ),
    JSON.stringify(previews, null, 2) + '\n',
  );
} finally {
  await browser.close();
}
