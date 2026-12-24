import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { run, tools } from '../plugins/human-atlas/atlas.mjs';
const root = fileURLToPath(new URL('../', import.meta.url)),
  p = root + 'plugins/human-atlas/';
const json = (path) => JSON.parse(fs.readFileSync(path));
execFileSync(process.execPath, [root + 'pipeline/build-agent.mjs', '--check']);
const coverage = run('coverage');
const atomIndex = JSON.parse(gunzipSync(fs.readFileSync(p + 'index/coordinates.json.gz')));
let checked = 0;
for (const [id, f] of Object.entries(json(root + 'data/catalog/molecule-files.json').files)) {
  const lines = fs
    .readFileSync(root + 'data/' + f.file, 'utf8')
    .split(/\r?\n/)
    .filter((x) => /^(ATOM  |HETATM)/.test(x));
  assert.equal(lines.length, atomIndex[id].rows.length);
  for (const [i, line] of lines.entries()) {
    const coords = line
      .slice(30, 54)
      .match(/-?\d+\.\d{3}/g)
      .map(Number);
    const r = atomIndex[id].rows[i];
    assert.equal(r[0], Number(line.slice(6, 11)));
    assert.equal(r[3], line[16].trim());
    assert.equal(r[12], line.slice(76, 78).trim());
    assert.deepEqual(r.slice(8, 11), coords);
    checked++;
  }
}
assert.equal(checked, 69530);
assert.equal(
  run('view', { id: 'organ:eye', target: 'near', phase: 6.25 }).route,
  '#/organ/eye?phase=6.25&rays=1&target=near',
);
assert.equal(
  run('view', { id: 'organ:breath', phase: 5, color: 'displacement' }).route,
  '#/organ/breath?phase=5&displacement=1',
);
assert.equal(
  run('view', { id: 'organ:sio-lungs', panel: 'sections', color: 'parts' }).route,
  '#/organ/sio-lungs?sections=1&color=parts',
);
for (const args of [
  { id: 'organ:breath', phase: 5.25 },
  { id: 'organ:eye', color: 'specimen' },
  { id: 'organ:beat', color: 'iris' },
  { id: 'organ:breath', panel: 'sections' },
  { id: 'organ:eye', quality: 'native' },
])
  assert.throws(() => run('view', args));
assert.equal(run('view', { id: 'organ:sio-lungs', panel: 'ct' }).route, '#/organ/sio-lungs?sections=1&ct=1');
assert.throws(() => run('view', { id: 'organ:beat', panel: 'ct' }));
assert.equal(coverage.records, 22626);
// The organ pages: 74 views, each with a source, a status and a way to open it.
assert.equal(coverage.kinds.page, 74);
// No view that shows the work of other people names the atlas as its source.
for (const { key, route, kind } of (await import('../app/js/explore-data.mjs')).allViews) {
  if (!route || kind === 'gap') continue;
  const got = run('get', { id: 'page:' + key });
  assert.notEqual((got.item || got).source.name, 'Human Atlas contributors', key);
}
// A view that leads to a recording names the people who made it.
{
  const film = run('get', { id: 'page:heart/move/film' }),
    of = run('get', { id: 'organ:scope-heart' });
  assert.deepEqual([(film.item || film).status, (film.item || film).source], ['measured', (of.item || of).source]);
}
for (const [id, status] of [['page:spine/move/bend', 'reference'], ['page:spine/look/painless', 'reference'], ['page:ear/move/tones', 'model'], ['page:eye/look/inside', 'model'], ['page:eye/move/gaze', 'model']]) {
  const got = run('get', { id });
  const item = got.item || got;
  assert.equal(item.status, status, id);
  assert(item.statements.length > 1 && item.statements.every((s) => s.text && s.sources.every((x) => x.name && x.url.startsWith('https://'))), id + ' statements');
}
const probePage = run('get', { id: 'page:heart/cut/probe' });
assert.equal((probePage.item || probePage).status, 'measured');
assert.equal(run('search', { query: 'slipped disc', kind: 'page' }).items.length, 3);
assert(run('search', { query: 'heart', limit: 5 }).items.every((r) => r.kind !== 'page'));
assert.equal(run('view', { id: 'page:spine/cut/compare' }).route, '#/explore/spine/cut/compare');
assert.throws(() => run('view', { id: 'page:spine/cut/compare', phase: 2 }));
{
  const lesson = run('lesson', { title: 'Ritm “1”', ids: ['page:heart/move/rhythm', 'organ:gait', 'pdb:6JXT'] });
  const [version, name, steps] = JSON.parse(Buffer.from(lesson.route.split('/').at(-1), 'base64url'));
  assert.equal(version, 1);
  assert.equal(name, 'Ritm “1”');
  assert.deepEqual(steps.map((s) => s[0]), ['explore/heart/move/rhythm', 'organ/gait', 'molecule/6JXT']);
  assert(lesson.steps.every((s) => s.embed.includes('?embed=1#/')));
  assert.throws(() => run('lesson', { title: 'x', ids: ['check:heel-pad', 'no:such'] }));
}
assert.equal(coverage.kinds.row, 14174);
assert.equal(coverage.viewer.models, 6979);
assert.equal(coverage.viewer.multipart, 638);
assert.equal(
  run('view', { id: 'organ:cine-heart', phase: 19, panel: 'detail', color: 'scan' }).route,
  '#/organ/cine-heart?phase=19&sections=1&enlarge=1',
);
assert.equal(
  run('view', { id: 'organ:ct-breath:ct-breath-left', phase: 5, panel: 'sections', color: 'parts' }).route,
  '#/organ/ct-breath/ct-breath-left?phase=5&sections=1&color=parts',
);
assert.throws(() => run('view', { id: 'organ:beat', color: 'scan' }));
assert.throws(() => run('view', { id: 'organ:cine-heart', phase: 20 }));
assert.throws(() => run('view', { id: 'organ:ct-breath', spread: 75, panel: 'detail' }));
// Whole-organ scans open as one cut volume without separable parts.
const heartScan = run('get', { id: 'scan:heart-s-20-28' });
assert.equal(heartScan.status ?? heartScan.item?.status, 'measured');
assert.equal(run('view', { id: 'scan:heart-s-20-28' }).route, '#/scan/heart-s-20-28');
assert.equal(
  run('view', { id: 'scan:heart-s-20-28', cut: 40 }).route,
  '#/scan/heart-s-20-28/172,182,240/model,16,10,100,y,40,96',
);
assert.equal(
  run('view', { id: 'scan:heart-s-20-28', axis: 'z', cut: 30, yaw: -40, pitch: 20, zoom: 150, motion: 'play' }).route,
  '#/scan/heart-s-20-28/172,182,240/model,-40,20,150,z,30,96,play',
);
assert.match(run('view', { id: 'scan:lung-ladaf-2020-27', zoom: 120 }).route, /,all$/);
assert.match(run('view', { id: 'scan:heart-s-20-28' }).caveat, /No labels/);
for (const args of [{ spread: 50 }, { panel: 'sections' }, { zoom: 20 }, { part: 'x' }])
  assert.throws(() => run('view', { id: 'scan:heart-s-20-28', ...args }));
assert.throws(() => run('view', { id: 'scan:kidney-s-20-28-whole' }), /No 3D surface/);
assert(run('search', { query: 'brain HiP-CT', kind: 'scan' }).items.some((x) => x.id === 'scan:brain-ladaf-2021-17'));

const raise = run('signals', { id: 'organ:shoulder', metric: 'upward', frame: 149 });
assert.equal(raise.items[0].value, 49.61);
assert.equal(run('signals', { id: 'organ:shoulder' }).total, 8);
assert.equal(run('get', { id: 'organ:shoulder-side' }).mainStudy ?? run('get', { id: 'organ:shoulder-side' }).item?.mainStudy, 'organ:shoulder');
assert.match(
  run('view', { id: 'organ:shoulder', metric: 'gap', frame: 149, layers: 'bones,distance' }).route,
  /^#\/organ\/shoulder\?.*metric=gap/,
);
assert.equal(run('signals', { id: 'organ:gait' }).total, 465);
assert.equal(run('signals', { id: 'organ:pupil', metric: 'area', frame: 118 }).items[0].value, 759);
assert.equal(
  run('signals', { id: 'organ:pupil', metric: 'flash', frame: 100 }).items[0].timeSeconds,
  5.0148313,
);
assert.throws(() => run('view', { id: 'organ:pupil', zoom: 60 }));
assert.equal(
  run('signals', { id: 'organ:pupil', metric: 'area', frame: 1199 }).items[0].timeSeconds,
  59.9608642,
);
assert.throws(() => run('view', { id: 'organ:pupil', frame: 1200 }));
assert.throws(() => run('signals', { id: 'organ:pupil', metric: 'area', frame: 1200 }));
const gap = run('signals', { id: 'organ:gait', metric: 'fit_R.Knee', frame: 62 });
assert(Math.abs(gap.items[0].value - 26.02934) < 0.00001);
assert.equal(gap.channel.kind, 'fit');
assert.equal(gap.channel.unit, 'mm');
assert.equal(
  run('signals', { id: 'organ:running', metric: 'joint_ankle_r_y', frame: 610 }).items[0].value,
  0.140416,
);
assert.equal(run('signals', { id: 'organ:squat', metric: 'com_y', frame: 109 }).items[0].value, 0.996503);
assert.throws(() => run('signals', { id: 'organ:squat', metric: 'fit_R.Knee' }));
assert.match(run('view', { id: 'organ:gait', metric: 'fit_R.Knee', layers: 'markers,trail' }).route, /trail/);
const sceneId = 'organ:sio-set-chest';
assert.equal(run('tree', { id: sceneId }).total, 4);
assert.equal(run('models', { id: sceneId }).total, 14);
const sourceScene = run('get', { id: sceneId });
assert(sourceScene.assembly);
assert(sourceScene.sourceModels.includes('organ:sio-lungs'));
assert.equal(new Set(sourceScene.sourceLabels).size, sourceScene.sourceLabels.length);
assert.equal(run('get', { id: sceneId + ':group-lungs' }).parts.length, 2);
assert.equal(run('get', { id: sceneId + ':sio-11007' }).sourceModels[0], 'organ:sio-heart-and-pericardium');
assert.match(run('view', { id: sceneId, voxel: 'label', panel: 'ct' }).route, /ct=1/);
const sampled = 'organ:brain-mri';
const lens = run('view', { id: sampled, sectionZoom: 4, black: 30, white: 120, voxel: '160,143,114' }).route;
for (const pair of ['enlarge=1', 'mag=4', 'black=30', 'white=120']) assert(lens.includes(pair));
for (const args of [
  { sectionZoom: 3 },
  { black: 256 },
  { black: 90, white: 90 },
  { black: 112, white: 80 },
  { white: 125, color: 'parts' },
  { id: 'organ:sio-lungs', black: 10 },
  { id: 'organ:eye', sectionZoom: 2 },
  { spread: 50, sectionZoom: 2 },
  { id: 'organ:voice', sectionZoom: 4 },
])
  assert.throws(() => run('view', { id: sampled, ...args }));
assert.deepEqual(run('get', { id: sampled }).voxelShape, { x: 256, y: 256, z: 256 });
assert.equal(run('get', { id: 'organ:sio-left-kidney' }).voxelStepMm.y, -1);
assert.equal(run('get', { id: 'organ:ct-breath' }).voxelStepMm.y, 3);
const probe = new URLSearchParams(
  run('view', { id: sampled, voxel: 'label', fromVoxel: '1,2,3', panel: 'detail', axis: 'y' }).route.split(
    '?',
  )[1],
);
assert.equal(probe.get('voxel'), 'label');
assert.equal(probe.get('axis'), 'y');
assert.equal(probe.get('fromVoxel'), '1,2,3');
assert.equal(probe.get('enlarge'), '1');
assert(!probe.has('cut'));
for (const args of [
  { voxel: '256,25,30' },
  { voxel: '1,3,5', fromVoxel: '1,15,256' },
  { voxel: 'label', cut: 70 },
  { voxel: '1,2,3', spread: 50 },
  { fromVoxel: '2,2,2' },
  { voxel: 'label', id: 'organ:beat' },
  { voxel: 'label', id: 'organ:eye' },
  { voxel: '1,2,3', id: 'organ:gait' },
  { voxel: '1,2,3', fromVoxel: 'label' },
  { voxel: '1,2,3&part=a' },
  { voxel: '-1,2,3' },
])
  assert.throws(() => run('view', { id: sampled, ...args }));
assert.equal(run('models', { id: 'organ:brain-mri' }).total, 193);
assert.equal(run('tree', { id: 'organ:brain-mri:group-left-cortex' }).total, 74);
assert.equal(run('get', { id: 'organ:brain-mri:brain-mri-left-hippocampus' }).mask.voxels, 5658);
assert.equal(run('signals', { id: 'organ:airway', metric: 'luma' }).total, 481);
assert.equal(run('get', { id: 'organ:airway' }).observations[1].frame, 266);
assert.equal(run('tree', { id: 'organ:ct-atlas' }).total, 7);
assert.equal(run('models', { id: 'organ:ct-atlas' }).total, 109);
assert.equal(run('tree', { id: 'organ:ct-atlas:group-muscles' }).total, 10);
assert.equal(run('get', { id: 'organ:ct-atlas:ct-atlas-vertebrae-c5' }).mask.voxels, 1);
assert.equal(
  run('view', { id: 'organ:ct-atlas', panel: 'detail', color: 'scan' }).route,
  '#/organ/ct-atlas?sections=1&enlarge=1',
);
assert.throws(() => run('view', { id: 'organ:ct-atlas', phase: 0 }));
assert.equal(run('signals', { id: 'organ:running' }).total, 278);
assert.equal(run('signals', { id: 'organ:squat' }).total, 248);
assert.equal(run('signals', { id: 'organ:scope-heart', metric: 'luma' }).total, 132);
assert.throws(() => run('view', { id: 'organ:scope-heart', yaw: 15 }));
assert.throws(() => run('view', { id: 'organ:squat', layers: 'bones,forces' }));
assert.equal(
  run('view', { id: 'organ:running', frame: 683, metric: 'knee_angle_r' }).route,
  '#/organ/running?frame=683&metric=knee_angle_r',
);
assert.equal(
  run('signals', { id: 'organ:gait', metric: 'knee_angle_r', frame: 33 }).items[0].value,
  6.845517,
);
assert.equal(run('signals', { id: 'organ:voice', metric: 'luma', frame: 120 }).items[0].value, 79.0693359375);
assert.equal(
  run('signals', { id: 'organ:cmr-flow', metric: 'meanSpeed', frame: 5 }).items[0].value,
  33.49077078331043,
);
assert.equal(run('signals', { id: 'organ:inlet-flow', metric: 'meanW' }).total, 16);
assert(run('signals', { id: 'organ:gait', query: 'soleus' }).total >= 4);
for (const args of [
  { id: 'organ:gait', frame: 114 },
  { id: 'organ:gait', metric: 'made_up' },
  { id: 'organ:gait', layers: 'forces' },
  { id: 'organ:voice', yaw: 29 },
  { id: 'organ:voice', rate: 1.3 },
  { id: 'organ:voice', layers: 'bones' },
  { id: 'organ:beat', frame: 2 },
  { id: 'organ:cmr-flow', spread: 100 },
  { id: 'organ:cmr-flow', metric: 'meanW' },
  { id: 'organ:inlet-flow', probe: 254 },
])
  assert.throws(() => run('view', args));
const tree = run('tree', { id: 'z:all' });
assert.equal(tree.total, 8);
assert.equal(
  tree.items.reduce((n, m) => n + m.surfaces, 0),
  2695,
);
assert(run('tree', { id: 'body:female:VH_F_heart' }).path.includes('body:female:VH_F_circulatory_system'));
assert.equal(run('tree', { id: 'organ:ct-heart' }).total, 24);
assert.throws(() => run('control', { action: 'hide' }));
assert.throws(() => run('control', { action: 'undo', id: 'z:all' }));
assert.throws(() => run('control', { action: 'hide', id: 'ct:M' }));
assert.throws(() => run('view', { id: 'organ:beat', motion: 'play', quality: 'native' }));
assert.equal(
  run('view', { id: 'organ:beat', quality: 'native', phase: 40 }).route,
  '#/organ/beat?native=1&phase=40',
);
const wide = run('search', { query: 'nerve', limit: 500 });
assert.equal(wide.items.length, 200);
assert.equal(wide.nextOffset, 200);
assert.equal(
  run('search', { query: 'nerve', offset: wide.nextOffset }).items[0].id,
  run('search', { query: 'nerve', offset: 199, limit: 2 }).items[1].id,
);
const ct = run('models', { id: 'organ:ct-heart' });
assert.equal(ct.total, 24);
assert.equal(run('models', { id: 'body:female:VH_F_heart' }).total, 14);
assert.equal(run('models', { query: 'heartbeat' }).items[0].id, 'organ:beat');
let counted = 0;
for (let offset = 0; offset < coverage.viewer.models; offset += 200) {
  for (const entry of run('models', { limit: 200, offset }).items) {
    assert.equal(run('view', { id: entry.id }).route, entry.viewer);
    assert.equal(run('models', { id: entry.id, limit: 1 }).total, entry.surfaces);
    counted++;
  }
}
assert.equal(counted, 6979);
assert.equal(
  run('view', { id: 'organ:ct-heart', spread: 100, part: ct.items[0].id }).route,
  '#/organ/ct-heart?part=ct-1&spread=100',
);
assert.equal(
  run('view', { id: 'organ:beat', motion: 'play', phase: 30 }).route,
  '#/organ/beat?phase=30&play=1',
);
assert(run('view', { id: 'body:bp3d:FMA7148', spread: 100 }).warning);
for (const args of [
  { id: 'ct:M' },
  { id: 'unknown' },
  { id: 'organ:beat', phase: 35 },
  { id: 'organ:ct-heart', motion: 'play' },
  { id: 'organ:ct-heart', url: 'https://example.org' },
  { id: 'organ:ct-heart', spread: 110 },
  { id: 'organ:ct-heart', part: 'body:female:VH_F_heart' },
  { id: 'organ:ct-heart', axis: 'z', spread: 50 },
  { id: 'organ:ct-heart', cut: 0 },
])
  assert.throws(() => run('view', args));
const get = (id) => run('get', { id });
assert.equal(get('ct:M').slices, 1245);
assert.equal(get('ct:F').slices, 1734);
assert.equal(get('pdb:1BNA').human, false);
assert.equal(get('part:Lateral temporomandibular ligament.l').status, 'unresolved');
assert.equal(get('part:?x.r').status, 'unresolved');
assert.equal(get('profile:biceps-brachii').status, 'draft');
assert.match(get('profile:biceps-brachii').facts[0].comparison.url, /upperlimb/);
assert.equal(get('profile:gluteus-maximus').facts.length, 0);
assert(get('body:bp3d:FMA7148').source.credit.includes('BodyParts3D'));
assert.equal(get('check:heel-pad').status, 'measured');
assert.equal(get('row:peripheral-nervous-system-organ-crosswalk:304').status, 'unresolved');
assert(
  run('search', {
    query: 'musculocutaneous biceps',
    table: 'peripheral-nervous-system-organ-crosswalk',
  }).items.some((i) => i.id.endsWith(':23')),
);
assert(run('search', { query: 'AQP2', table: 'kidney' }).total > 0);
assert(run('search', { query: 'UBERON:0002113', kind: 'body' }).items.length >= 2);
assert.equal(run('search', { query: 'heel', kind: 'profile', status: 'scientific' }).total, 0);
assert.equal(run('gaps', { category: 'surface' }).total, 4107);
assert.equal(run('sources', { table: 'kidney' }).items[0].version, 'v1.9');
assert(run('related', { id: 'body:female:VH_F_kidney', kind: 'row', table: 'kidney' }).total > 0);
assert(
  run('related', { id: 'profile:musculocutaneous-nerve' }).items.some(
    (x) => x.id === 'profile:biceps-brachii',
  ),
);
const iron = run('atoms', { pdb: '4HHB', serial: 4431, second: 650 });
assert.equal(iron.distanceAngstroms, 2.143);
assert.equal(iron.items[0].element, 'FE');
assert.throws(() => run('atoms', { pdb: '3I40', serial: 95, second: 96 }));
for (const [tool, arg] of [
  ['get', { id: '../../etc/passwd' }],
  ['search', { query: 'a', limit: -1 }],
  ['get', { id: 'ct:F', filename: 'key' }],
  ['sources', { table: 'bad' }],
  ['evidence', { status: 'bad' }],
  ['__proto__', {}],
])
  assert.throws(() => run(tool, arg));
for (const f of ['plugin.json', '.codex-plugin/plugin.json', '.claude-plugin/plugin.json'])
  assert.equal(json(p + f).version, coverage.version);
assert.equal(json(p + 'mcp.json').mcpServers['human-atlas'].cwd, './');
assert(json(p + '.mcp.json').mcpServers['human-atlas'].args[0].includes('CLAUDE_PLUGIN_ROOT'));
const messages = [
  [
    'initialize',
    { protocolVersion: '2025-11-25', clientInfo: { name: 'test', version: '1' }, capabilities: {} },
  ],
  ['notifications/initialized', {}],
  ['tools/list', {}],
  ['tools/call', { name: 'atlas_search', arguments: { query: 'abductor hallucis', limit: 1 } }],
  ['resources/read', { uri: 'atlas://record/ct%3AM' }],
  ['tools/call', { name: 'atlas_get', arguments: { id: '../../' } }],
  ['resources/read', { uri: 'file:///tmp' }],
  ['ping', {}],
  ['tools/call', { name: 'atlas_view_state', arguments: {} }],
  ['tools/call', { name: 'atlas_models', arguments: { id: 'organ:ct-heart' } }],
  ['tools/call', { name: 'atlas_view', arguments: { id: '../../bad' } }],
];
const input =
  'bad\n' +
  messages
    .map(([method, params], id) =>
      JSON.stringify({ jsonrpc: '2.0', method, params, id: id === 1 ? undefined : id }),
    )
    .join('\n') +
  '\n';
const child = spawnSync(process.execPath, [p + 'server.mjs'], {
  input,
  cwd: root,
  encoding: 'utf8',
  timeout: 15000,
});
assert.equal(child.status, 0, child.stderr);
const out = child.stdout
  .trim()
  .split('\n')
  .map((x) => JSON.parse(x));
assert.equal(out.length, 11);
assert.equal(out[0].error.code, -32700);
assert.equal(out[1].result.protocolVersion, '2025-11-25');
assert.equal(tools.length, 20);
assert.deepEqual(
  out[2].result.tools.filter((t) => !t.annotations.readOnlyHint).map((t) => t.name),
  ['atlas_control', 'atlas_view', 'atlas_export', 'atlas_create'],
);
// Only the two project tools may write files, and they say so.
assert.deepEqual(
  tools.filter((t) => t.inputSchema.properties?.out).map((t) => t.name),
  ['atlas_export', 'atlas_create'],
);
assert.deepEqual(out[8].result.structuredContent, { connected: false });
assert.equal(out[9].result.structuredContent.total, 24);
assert.equal(out[10].result.isError, true);
assert.equal(out[3].result.structuredContent.items.length, 1);
assert.equal(JSON.parse(out[4].result.contents[0].text).slices, 1245);
assert.equal(out[5].result.isError, true);
assert(out[6].error);
assert.deepEqual(out[7].result, {});
console.log(
  'Agent CLI core, metadata, ' +
    checked +
    ' coordinates, evidence filters, graph links and MCP stdio passed.',
);
