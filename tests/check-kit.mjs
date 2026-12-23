// Exports, starters and packages, as another project would use them.
// node tests/check-kit.mjs            files, measurements and package contents
// node tests/check-kit.mjs --browser  also plays both starters in Chrome. Set SHOTS to keep pictures.
// node tests/check-kit.mjs --only=scan,safety  runs named groups. Without it, each group gets its own process.
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gunzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('../', import.meta.url)),
  plugin = root + 'plugins/human-atlas/',
  temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-kit-'))),
  run = promisify(execFile),
  read = (p) => fs.readFileSync(path.join(temp, p)),
  json = (p) => JSON.parse(read(p)),
  sha = (b) => createHash('sha256').update(b).digest('hex');
const servers = new Set();
process.on('exit', () => {
  for (const s of servers) s.kill();
  fs.rmSync(temp, { recursive: true, force: true });
});
const { call } = await import(plugin + 'tools.mjs');
const { index } = await import(plugin + 'kit.mjs');
const { openGlb, readParts, shift } = await import(plugin + 'mesh.mjs');
const { openNrrd } = await import(plugin + 'volume.mjs');
const { version } = await import(plugin + 'atlas.mjs');
const out = (n) => path.join(temp, n);

// Every id in the guides exists and every example call is accepted.
async function guides() {
  const { run: plan, getRecord, tools } = await import(plugin + 'atlas.mjs'),
    folder = plugin + 'guides/';
  let ids = 0,
    calls = 0;
  const texts = fs.readdirSync(folder).map((f) => fs.readFileSync(folder + f, 'utf8'));
  for (const f of ['skills/human-atlas-build/SKILL.md', 'README.md']) texts.push(fs.readFileSync(plugin + f, 'utf8'));
  for (const text of texts) {
    for (const [id] of text.matchAll(/\b(?:organ|body):[A-Za-z0-9:_-]*[A-Za-z0-9](?![…A-Za-z0-9:_-])/g)) {
      if (/^(body:(bp3d|female|male)|organ:sio)$/.test(id)) continue;
      assert(getRecord(id), id);
      ids++;
    }
    for (const [, name, body] of text.matchAll(/^atlas_(\w+) (\{.*\})$/gm)) {
      const args = JSON.parse(body.replace(/(\w+):(?= ["[\d])/g, '"$1":'));
      plan(name, args);
      calls++;
    }
    for (const [, name] of text.matchAll(/`atlas_(\w+)`/g)) assert(tools.some((t) => t.name === 'atlas_' + name), name);
    for (const [file] of text.matchAll(/`(?:sim|game|main|stage|volume)\.mjs`/g))
      assert(['templates/game/', 'templates/procedure/', 'templates/shared/', ''].some((d) => fs.existsSync(plugin + d + file.slice(1, -1))), file);
  }
  assert(ids > 25 && calls >= 8, ids + ' ids, ' + calls + ' calls');
  // On the command line the same examples are commands. Read them back through the parser.
  const cli = (...a) => run(process.execPath, [plugin + 'cli.mjs', ...a], { maxBuffer: 1e8, cwd: temp });
  const about = await Promise.all(tools.map((t) => cli(t.name.slice(6), '--help')));
  about.forEach((r, i) => Object.keys(tools[i].inputSchema.properties).forEach((k) => assert(r.stdout.includes('--' + k), tools[i].name + ' ' + k)));
  assert(!about.some((r) => /atlas_/.test(r.stdout)));
  const shown = (await cli('guide', 'print')).stdout.match(/^node .+cli\.mjs export (\S+) --out (\S+) --format stl --up z$/m);
  assert.equal(shown[1], 'organ:sio-left-kidney');
  // The printed example for a starter runs as it stands, and the short form makes the same project.
  const starter = about[tools.findIndex((t) => t.name === 'atlas_create')].stdout.match(/^ +node .+cli\.mjs create (organ:gait --template viewer) --out \S+$/m);
  await Promise.all([starter[1], 'viewer organ:gait'].map((words, i) => cli('create', ...words.split(' '), '--out', 'starter' + i)));
  const [long, brief] = [0, 1].map((i) => {
    const folder = path.join(temp, 'starter' + i);
    return fs.readdirSync(folder, { recursive: true }).filter((f) => fs.statSync(path.join(folder, f)).isFile()).sort().map((f) => f + ' ' + sha(fs.readFileSync(path.join(folder, f))));
  });
  assert(long.some((f) => /\.glb /.test(f)) && long.length > 10);
  assert.deepEqual(long, brief);
  const forms = await Promise.all([
    ['organ:sio-spleen', 'organ:sio-pancreas'],
    ['--ids', 'organ:sio-spleen,organ:sio-pancreas'],
    ['--ids=["organ:sio-spleen","organ:sio-pancreas"]'],
  ].map((ids, i) => cli('export', ...ids, '--out', 'form' + i, '--triangles', '2000')));
  assert.equal(new Set(forms.map((r) => JSON.stringify(JSON.parse(r.stdout).files))).size, 1);
  for (const [args, message] of [
    [['signals', 'gait'], /Did you mean organ:gait/],
    [['export', 'organ:gait', '--colour', 'red'], /no option --colour/],
    [['exprt'], /no command exprt/],
    [['export', 'organ:gait', '--out', 'x', '--format', 'fbx'], /Invalid format. Use glb, stl, obj, nrrd/],
  ])
    await assert.rejects(cli(...args), (e) => message.test(e.stderr));
  assert((await call('assets', { query: 'skeleton' })).movements.some((m) => m.id === 'organ:gait'));
  const list = await call('guide', {});
  assert.deepEqual(list.guides.map((g) => g.task).sort(), ['data', 'game', 'imaging', 'lesson', 'physics', 'print', 'procedure', 'web']);
  for (const g of list.guides) assert(g.title && g.when.length > 20 && (await call('guide', { task: g.task })).guide.length > 500);
  console.log('Guides:', ids, 'ids and', calls, 'example calls work');
}
async function files() {
  const all = index();
  for (const [name, f] of Object.entries(all.files)) {
    const b = fs.readFileSync(root + 'data/' + name);
    assert.equal(b.length, f.bytes, name);
    assert.equal(sha(b), f.sha256, name);
  }
  for (const p of [...Object.values(all.parts), ...Object.values(all.motion), ...Object.values(all.volumes)]) {
    const s = all.sources[p.source];
    assert(s.credit && /^https:/.test(s.url) && s.license.spdx && s.license.name && s.changes, p.source);
    assert(all.frames[p.frame]?.title);
    assert.equal(!!s.shareAlike, /-SA-/.test(s.license.spdx));
  }
  console.log('Index:', Object.keys(all.parts).length, 'surfaces,', Object.keys(all.motion).length, 'movements,', Object.keys(all.volumes).length, 'scans');
}

// Upper bound for the distance to one triangle, from a fine grid of points on it.
function shiftOf(p, { positions: q, indices }, t) {
  const [a, b, c] = [0, 1, 2].map((k) => q.subarray(indices[t + k] * 3, indices[t + k] * 3 + 3));
  let best = Infinity;
  for (let i = 0; i <= 6; i++)
    for (let j = 0; j <= 6 - i; j++)
      best = Math.min(best, Math.hypot(...[0, 1, 2].map((r) => a[r] + ((b[r] - a[r]) * i + (c[r] - a[r]) * j) / 6 - p[r])));
  return best;
}
// Compare bytes. A failed deepEqual on a large mesh would try to print it.
const same = (a, b) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength));
// Read the photographed voxels run by run into a plain table. Every surface point must carry
// the color of a labelled voxel that touches it.
function colors(made) {
  const { file, parts } = JSON.parse(fs.readFileSync(root + 'data/catalog/textures.json')).models['sio-left-kidney'],
    raw = gunzipSync(fs.readFileSync(root + 'data/' + file)),
    names = { 'sio-1531': 0, 'sio-1532': 1 };
  const shapes = [...made.values()];
  let offset = 0,
    checked = 0;
  for (const part of parts) {
    const table = new Map(),
      at = offset + part.runs * 6;
    let n = 0,
      i = 0,
      [g, x, y] = [0, 0, 0];
    for (let r = 0; r < part.runs; r++) {
      n += raw.readUInt32LE(offset + r * 4);
      for (let k = 0, length = raw.readUInt16LE(offset + part.runs * 4 + r * 2); k < length; k++, i++) {
        g = (g + raw[at + i]) & 255;
        x = (x + raw[at + part.voxels + i]) & 255;
        y = (y + raw[at + part.voxels * 2 + i]) & 255;
        table.set(n + k, ((g + x) & 255) + ',' + g + ',' + ((g + y) & 255));
      }
    }
    offset = at + part.voxels * 3;
    const mesh = shapes[names[part.key]],
      srgb = (v) => Math.round(255 * (v / 65535 <= 0.0031308 ? (v / 65535) * 12.92 : 1.055 * (v / 65535) ** (1 / 2.4) - 0.055));
    for (let v = 0; v < mesh.positions.length; v += 3 * 41) {
      const c = [...mesh.colors.subarray(v, v + 3)].map(srgb).join(','),
        [px, py, pz] = [mesh.positions[v] * 1000 + 286, 387 - mesh.positions[v + 1] * 1000, mesh.positions[v + 2] * 1000 + 165];
      let found = false;
      for (const s of [Math.floor(py), Math.ceil(py)]) for (const z of [Math.floor(pz), Math.ceil(pz)]) for (const q of [Math.floor(px), Math.ceil(px)]) found ||= table.get((s * 330 + z) * 573 + q) === c;
      assert(found, 'Color of a point on ' + part.key);
      checked++;
    }
  }
  assert(checked > 1000 && offset === raw.length);
}
// The exported mesh must be the source mesh, in every format.
async function meshes() {
  const id = 'organ:sio-left-kidney',
    parts = Object.entries(index().parts).filter(([k]) => k.startsWith(id + ':')),
    source = await readParts(fs.readFileSync(root + 'data/' + parts[0][1].file), parts.map(([, p]) => p.node));
  await Promise.all([
    call('export', { ids: [id], out: out('glb') }),
    call('export', { ids: [id], out: out('stl'), format: 'stl', up: 'z' }),
    call('export', { ids: [id], out: out('obj'), format: 'obj', units: 'cm' }),
    call('export', { ids: [id], out: out('small'), triangles: 2000 }),
  ]);
  const glb = read('glb/left-kidney.glb'),
    doc = openGlb(glb).json,
    copied = await readParts(glb);
  assert(!doc.extensionsRequired && !doc.extensionsUsed, 'Plain GLB opens in every engine');
  assert.match(doc.asset.copyright, /Höhne.*CC BY 4\.0/);
  for (const [k, p] of parts) {
    const a = source.get(p.node),
      node = doc.nodes.find((n) => n.extras.atlasId === k),
      b = copied.get(node.name);
    assert(same(b.positions, a.positions) && same(b.indices, a.indices), k);
  }
  colors(copied);
  const stl = read('stl/left-kidney/' + fs.readdirSync(out('stl/left-kidney')).sort()[0]),
    first = json('stl/atlas.json').files.find((f) => f.file.endsWith(fs.readdirSync(out('stl/left-kidney')).sort()[0])),
    from = source.get(index().parts[first.parts[0].id].node);
  assert.equal(stl.readUInt32LE(80) * 50 + 84, stl.length);
  const [x, y, z] = from.positions.subarray(from.indices[0] * 3, from.indices[0] * 3 + 3);
  // Metres with Y up become millimetres with Z up.
  [x * 1000, -z * 1000, y * 1000].forEach((v, i) => assert(Math.abs(v - stl.readFloatLE(96 + i * 4)) < 1e-3));
  const lines = read('obj/left-kidney.obj').toString().split('\n');
  assert.equal(lines.filter((l) => l.startsWith('f ')).length, parts.reduce((n, [, p]) => n + p.triangles, 0));
  const start = source.get(index().parts[json('obj/atlas.json').files[0].parts[0].id].node).positions;
  lines.find((l) => l.startsWith('v ')).split(' ').slice(1).forEach((v, i) => assert(Math.abs(+v - start[i] * 100) < 1e-4));
  const small = json('small/atlas.json').files[0].parts;
  assert(small.reduce((n, p) => n + p.triangles, 0) <= 2100);
  // The stated shift must match a plain search over every triangle.
  const less = await readParts(read('small/left-kidney.glb'));
  for (const p of small) {
    assert(p.triangles < p.sourceTriangles && p.shiftMm.mean < 2);
    const full = source.get(index().parts[p.id].node),
      made = less.get(p.name),
      few = { positions: full.positions.filter((_, i) => Math.floor(i / 3) % 997 === 0), indices: full.indices };
    const quick = shift(few, made, Infinity);
    let far = 0;
    for (let i = 0; i < few.positions.length; i += 3) {
      let best = Infinity;
      for (let t = 0; t < made.indices.length; t += 3)
        best = Math.min(best, shiftOf(few.positions.subarray(i, i + 3), made, t));
      far = Math.max(far, best);
    }
    assert(quick.largest * 1000 <= far * 1000 + 0.02 && far - quick.largest < 0.0025, p.name);
  }
  // Thin pulmonary veins vanish first. The export has to say so.
  const heart = await call('export', { ids: ['organ:sio-heart-and-pericardium'], out: out('thin'), triangles: 20000 });
  assert(heart.notes.some((n) => /left atrium/.test(n) && /lost/.test(n)));
  console.log('Surfaces: GLB, STL and OBJ match the source points');
}

async function motion() {
  await call('export', { ids: ['organ:gait', 'organ:shoulder'], out: out('move') });
  const poses = JSON.parse(fs.readFileSync(root + 'data/gait/walk.json')).frames,
    { json: doc, bin } = openGlb(read('move/walking.glb')),
    [clip] = doc.animations;
  const values = (i) => {
    const a = doc.accessors[i],
      v = doc.bufferViews[a.bufferView],
      n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
    return Array.from({ length: a.count }, (_, k) => Array.from({ length: n }, (_, c) => bin.readFloatLE(v.byteOffset + (k * n + c) * 4)));
  };
  const times = values(clip.samplers[0].input);
  assert.equal(times.length, poses.length);
  assert(Math.abs(times.at(-1)[0] - (poses.at(-1).time - poses[0].time)) < 1e-5);
  const pelvis = clip.channels.filter((c) => doc.nodes[c.target.node].name === 'pelvis');
  const place = values(clip.samplers[pelvis.find((c) => c.target.path === 'translation').sampler].output),
    turn = values(clip.samplers[pelvis.find((c) => c.target.path === 'rotation').sampler].output);
  poses.forEach((f, i) => {
    f.bodies[0].slice(0, 3).forEach((v, k) => assert(Math.abs(v - place[i][k]) < 1e-5));
    assert(Math.abs(Math.abs(f.bodies[0].slice(3).reduce((s, v, k) => s + v * turn[i][k], 0)) - 1) < 1e-5);
  });
  // The subject walks along +X in the source and along +Z in the export.
  assert(poses.at(-1).bodies[0][0] > poses[0].bodies[0][0]);
  assert.deepEqual(doc.nodes.at(-1).rotation.map((v) => +v.toFixed(4)), [0, -0.7071, 0, 0.7071]);
  assert(fs.existsSync(out('move/licenses/opensim-walk-NOTICE')));
  console.log('Movement: every recorded pose is kept');
}

async function scan() {
  const id = 'organ:ct-atlas';
  await call('export', { ids: [id], out: out('scan'), format: 'nrrd' });
  const labels = openNrrd(read('scan/torso-labels.nrrd')),
    data = gunzipSync(labels.packed),
    names = json('scan/torso-labels.json').labels,
    count = new Float64Array(names.length + 1);
  for (const v of data) count[v]++;
  const kidney = names.find((n) => n.title === 'Left kidney');
  assert.equal(count[kidney.value], kidney.voxels);
  // Voxel positions read from the file must fall inside the surface made from the same mask.
  const [S, R, C] = labels.shape,
    box = index().parts[kidney.id],
    { zero, step } = labels.grid;
  const at = data.indexOf(kidney.value),
    mm = [zero.x + (at % C) * step.x, zero.y + Math.floor(at / (R * C)) * step.y, zero.z + (Math.floor(at / C) % R) * step.z];
  mm.forEach((v, i) => assert(v >= box.min[i] - 0.1 && v <= box.max[i] + 0.1, 'Axis ' + i));
  assert.equal(S * R * C, data.length);

  // Compare the exact walk with 0.01 mm steps along the same line.
  const line = { id, from: '61,-20,-160', to: '20,40,120' },
    r = await call('path', line),
    { volume } = await (await import(plugin + 'kit.mjs')).loadVolume(id),
    a = line.from.split(',').map(Number),
    b = line.to.split(',').map(Number),
    n = Math.round(r.lengthMm * 100),
    slow = {};
  for (let i = 0; i < n; i++) {
    const p = volume.toVoxel(a.map((v, k) => v + ((b[k] - v) * (i + 0.5)) / n)),
      label = volume.labelAt(p);
    if (label) slow[names[label - 1].title] = (slow[names[label - 1].title] || 0) + r.lengthMm / n;
  }
  const fast = {};
  for (const c of r.crossed) if (c.title) fast[c.title] = (fast[c.title] || 0) + c.lengthMm;
  assert(Object.keys(slow).length >= 3);
  assert.deepEqual(Object.keys(fast).sort(), Object.keys(slow).sort());
  for (const k of Object.keys(slow)) assert(Math.abs(slow[k] - fast[k]) < 0.05, k);
  assert(r.nearby.every((x) => !(x.title in fast) && x.distanceMm <= 10));
  console.log('Scan: labels, axes and path lengths agree with an independent walk');
}

async function safety() {
  const no = (args, text) => assert.rejects(call('export', args), text);
  await no({ ids: ['z:organs-thorax-heart'], out: out('sa') }, /same license/);
  assert(!fs.existsSync(out('sa')));
  await call('export', { ids: ['z:organs-thorax-heart'], out: out('sa'), shareAlike: true, triangles: 5000 });
  assert.match(read('sa/CREDITS.md').toString(), /Made with Human Atlas, https:[\s\S]*Share-alike/);
  // Different people never end up in one file.
  await call('export', { ids: ['organ:sio-liver', 'body:female:VH_F_liver'], out: out('two'), triangles: 5000 });
  assert.equal(json('two/atlas.json').files.filter((f) => f.parts).length, 2);
  assert(json('two/atlas.json').notes.some((s) => /do not line up/.test(s)));
  fs.mkdirSync(out('mine'));
  fs.writeFileSync(out('mine/work.txt'), 'keep');
  await no({ ids: ['organ:sio-liver'], out: out('mine') }, /other files/);
  assert.equal(read('mine/work.txt').toString(), 'keep');
  // A repeated export may replace only its own files.
  fs.writeFileSync(out('two/notes.txt'), 'keep');
  await call('export', { ids: ['organ:sio-spleen'], out: out('two'), triangles: 1000 });
  assert.deepEqual(fs.readdirSync(out('two')).sort(), ['CREDITS.md', 'atlas.json', 'notes.txt', 'spleen.glb']);
  await no({ ids: ['organ:sio-liver'], out: os.homedir() }, /new folder/);
  await no({ ids: ['organ:sio-liver'], out: out('x'), format: 'glb', up: 'z' }, /Y up/);
  await no({ ids: ['organ:nope'], out: out('x') }, /Unknown/);
  await no({ ids: ['organ:sio-liver'], out: out('x'), format: 'nrrd' }, /NRRD/);
  assert(!fs.existsSync(out('x')));
  const open = await call('assets', { query: 'heart', limit: 50 }),
    any = await call('assets', { query: 'heart', limit: 50, reuse: 'any' });
  assert(open.items.length && open.items.every((i) => !i.shareAlike) && any.total > open.total);
  const beat = await call('export', { ids: ['organ:breath'], out: out('phases'), everyPhase: true });
  assert.equal(beat.files.filter((f) => f.parts).length, 11);
  console.log('Safety: licenses, frames and existing files are respected');
}

// Install the package in an empty project, away from this repository.
async function packages() {
  const home = out('home'),
    project = out('project'),
    env = { ...process.env, HOME: home, XDG_CACHE_HOME: out('cache'), npm_config_cache: out('npm'), HUMAN_ATLAS_ROOT: '' };
  fs.mkdirSync(home);
  fs.mkdirSync(project);
  // One version everywhere, or a package would look for files of another release.
  const about = (f) => JSON.parse(fs.readFileSync(root + f));
  const server = about('plugins/human-atlas/server.json');
  for (const v of [
    ...['plugin.json', '.claude-plugin/plugin.json', '.codex-plugin/plugin.json', 'package.json', 'share-alike/package.json', 'share-alike/manifest.json', 'index/manifest.json'].map((f) => about('plugins/human-atlas/' + f).version),
    server.version,
    server.packages[0].version,
    fs.readFileSync(root + 'CITATION.cff', 'utf8').match(/^version: (.+)$/m)[1],
  ])
    assert.equal(v, version);
  assert(server.description.length <= 100 && server.name === about('plugins/human-atlas/package.json').mcpName);
  const pack = async (folder) => JSON.parse((await run('npm', ['pack', '--json', '--pack-destination', temp], { cwd: folder, env, maxBuffer: 1e8 })).stdout);
  const list = (r) => Object.values(r)[0] ?? r[0];
  const core = list(await pack(plugin)),
    extra = list(await pack(plugin + 'share-alike')),
    names = core.files.map((f) => f.path);
  assert(!names.some((n) => /share-alike|bp3d|z-anatomy|teaching|gpl/i.test(n)), 'The main package is free of share-alike files');
  for (const need of ['LICENSE', 'NOTICE', 'templates/shared/NOTICE', 'README.md', 'cli.mjs', 'server.mjs', 'kit.mjs', 'templates/game/main.mjs', 'vendor/draco/draco_decoder.wasm', 'guides/game.md']) assert(names.includes(need), need);
  const install = (file) => run('npm', ['install', '--no-audit', '--no-fund', '--offline', path.join(temp, file)], { cwd: project, env });
  fs.writeFileSync(path.join(project, 'package.json'), '{"name":"empty","private":true}');
  await install(core.filename);
  const bin = path.join(project, 'node_modules/.bin/human-atlas'),
    atlas = (...args) => run(bin, args, { cwd: project, env, maxBuffer: 1e8 });
  assert(JSON.parse((await atlas('search', 'median nerve')).stdout).items.length);
  await assert.rejects(atlas('get', 'z:all'), /share-alike license/);
  // Without a checkout, files come from the release address. Serve this checkout in its place.
  const http = await import('node:http');
  const served = [];
  const release = http.createServer((q, s) => {
    served.push(q.url);
    fs.createReadStream(root + 'data' + decodeURIComponent(q.url)).on('error', () => s.writeHead(404).end()).pipe(s);
  });
  await new Promise((r) => release.listen(0, '127.0.0.1', r));
  env.HUMAN_ATLAS_BASE = 'http://127.0.0.1:' + release.address().port + '/';
  await atlas('export', 'organ:sio-liver', '--out', 'assets/liver', '--triangles', '4000');
  assert(fs.existsSync(path.join(project, 'assets/liver/liver.glb')));
  const once = served.length;
  assert(once > 0 && once === new Set(served).size, 'Each needed file is fetched once: ' + served.join(' '));
  await atlas('export', 'organ:sio-liver', '--out', 'assets/liver', '--triangles', '3000');
  assert.equal(served.length, once, 'The second export uses the saved copy');
  release.close();
  // The server answers over MCP from inside the project.
  const child = spawn(bin, ['mcp'], { cwd: project, env });
  let text = '';
  child.stdout.on('data', (d) => (text += d));
  const ask = (id, method, params) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  ask(1, 'initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  ask(2, 'prompts/get', { name: 'game', arguments: { goal: 'A quiz' } });
  ask(3, 'tools/call', { name: 'atlas_export', arguments: { ids: ['organ:sio-liver'], out: 'assets/again', triangles: 2000 } });
  child.stdin.end();
  await new Promise((r) => child.on('close', r));
  const replies = Object.fromEntries(text.trim().split('\n').map((l) => [JSON.parse(l).id, JSON.parse(l)]));
  assert.equal(replies[1].result.serverInfo.version, version);
  assert.match(replies[2].result.messages[0].content.text, /^Goal: A quiz/);
  assert.equal(replies[3].result.isError, false, replies[3].result.content[0].text);
  assert(fs.existsSync(path.join(project, 'assets/again/liver.glb')));
  await install(extra.filename);
  assert.equal(JSON.parse((await atlas('get', 'z:all')).stdout).id, 'z:all');
  console.log(`Packages: ${(core.size / 1e6).toFixed(1)} MB and ${(extra.size / 1e6).toFixed(1)} MB, installed and used in an empty project`);
}

const STARTERS = (process.argv.find((a) => a.startsWith('--starter='))?.slice(10) || 'game,procedure,viewer').split(',');
async function starters() {
  await Promise.all(STARTERS.map((template) => call('create', { template, out: out(template), ...(template === 'viewer' ? { ids: ['organ:gait', 'organ:beat', 'organ:sio-set-chest'], triangles: 90000 } : {}) })));
  if (STARTERS.includes('game')) await assert.rejects(call('create', { template: 'game', out: out('game') }), /other files/);
  await assert.rejects(call('create', { template: 'game', out: out('game-ids'), ids: ['organ:gait'] }), /Only the viewer/);
  await Promise.all(STARTERS.map((t) => run(process.execPath, ['--test'], { cwd: out(t) })));
  for (const t of STARTERS) {
    assert.match(read(t + '/NOTICE').toString(), /^Human Atlas\n/);
    assert.match(read(t + '/licenses/human-atlas.txt').toString(), /Apache License/);
  }
  console.log('Starters:', STARTERS.join(', '), 'created, their own tests pass');
  if (process.argv.includes('--browser')) await Promise.all(STARTERS.map(play));
}

async function play(name) {
  const { chromium } = await import(process.env.PLAYWRIGHT_PATH || 'playwright');
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const shots = process.env.SHOTS;
  try {
      const server = spawn(process.execPath, ['serve.mjs'], { cwd: out(name), env: { ...process.env, PORT: 0 } });
      servers.add(server);
      const address = await new Promise((ok, no) => {
        server.stdout.once('data', (d) => ok(String(d).match(/http:\S+/)[0]));
        server.once('exit', () => no(Error('The starter server did not start')));
      });
      try {
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }),
          problems = [];
        page.on('pageerror', (e) => problems.push(e.message));
        page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
        page.on('request', (r) => assert(r.url().startsWith(address) || r.url().startsWith('blob:') || r.url().startsWith('data:'), r.url()));
        await page.goto(address);
        await page.waitForSelector('body[data-ready]', { timeout: 60000 });
        assert(await page.getByRole('link', { name: 'Human Atlas' }).isVisible(), 'The page names Human Atlas');
        const status = page.locator('#status');
        const shot = (n) => shots && page.screenshot({ path: path.join(shots, name + '-' + n + '.png') });
        if (name === 'game') {
          await shot('start');
          await page.getByRole('button', { name: 'Liver' }).click();
          await shot('liver');
          await page.evaluate(() => window.puzzle.move(0.15, 0.1));
          await page.locator('canvas').press('Enter');
          assert.match(await status.textContent(), /mm away/);
          await page.evaluate(() => window.puzzle.move(0.01, 0));
          for (let i = 0; i < 2; i++) await page.locator('canvas').press('ArrowLeft');
          await page.locator('canvas').press('Enter');
          assert.match(await status.textContent(), /^Liver placed, 0 mm/);
          await shot('placed');
          for (const n of ['Heart and pericardium', 'Lungs', 'Stomach', 'Spleen', 'Pancreas', 'Left kidney', 'Right kidney', 'Urinary bladder']) {
            await page.getByRole('button', { name: n }).click();
            await page.evaluate(() => (window.puzzle.move(0.004, 0.003), window.puzzle.drop()));
          }
          assert.match(await status.textContent(), /All 9 organs.*1 wrong try\./);
          await shot('done');
        } else if (name === 'viewer') {
          const state = () => page.evaluate(() => window.viewer.state()),
            choose = (label) => page.getByLabel('Model', { exact: true }).selectOption({ label }).then(() => page.waitForFunction((t) => window.viewer.state().title === t && document.querySelector('#about').textContent !== 'Loading', label));
          await choose('Walking');
          const { items } = await call('signals', { id: 'organ:gait', metric: 'knee_angle_r', limit: 200 });
          // To the end and back, because a player that reaches its end can stop there.
          for (const step of [113, 10, 62]) {
            await page.locator('#step').fill(String(step));
            const now = await state();
            assert.equal(now.metric, 'knee_angle_r');
            assert.equal(now.value, items[step].value.toFixed(1) + '°');
            const gap = await page.evaluate((i) => {
              const [m] = window.viewer.models();
              return Math.max(...m.animations[0].tracks.map((t) => {
                const [node, field] = t.name.split('.'),
                  shown = m.getObjectByName(node)[field].toArray(),
                  n = shown.length;
                return Math.max(...shown.map((v, k) => Math.abs(v - t.values[i * n + k])));
              }));
            }, step);
            assert(gap < 1e-5, 'Frame ' + step + ' shows the recorded pose');
          }
          await shot('walking');
          await page.getByRole('button', { name: 'Play' }).click();
          await page.waitForFunction(() => window.viewer.state().step !== 62);
          await page.getByRole('button', { name: 'Pause' }).click();
          await choose('Heart');
          await page.locator('#step').fill('4');
          assert.equal(await page.locator('#step-text').textContent(), 'Phase 40');
          assert.deepEqual(await page.evaluate(() => window.viewer.models().map((m) => m.visible).flatMap((v, i) => (v ? [i] : []))), [4]);
          assert(!(await page.locator('#values').isVisible()));
          assert(await page.locator('#colors').isVisible());
          await shot('heart');
          await choose('Heart and lungs');
          assert(!(await page.locator('#time').isVisible()));
          await page.getByLabel('Left lung').uncheck();
          const box = await page.locator('canvas').boundingBox();
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
          assert.match(await page.locator('#picked').textContent(), /^You clicked: (?!left lung$)/i);
          assert(!(await page.locator('#colors').isVisible()), 'Photographed colors stay');
          await shot('chest');
          await choose('Walking');
        } else {
          assert.match(await status.textContent(), /left kidney/i);
          // The line starts on the skin, so it must not begin with a stretch of air.
          assert(await page.evaluate(() => window.exercise.plan().crossed.filter((c) => c.kind === 'air').reduce((n, c) => n + c.toMm - c.fromMm, 0) < 1));
          assert.equal(await page.locator('[data-from][aria-pressed=true]').textContent(), 'Back');
          await shot('back');
          const named = () => page.evaluate(() => window.exercise.plan().namedBefore);
          await page.getByLabel('Target').selectOption({ label: 'Lumbar vertebra L2' }).catch(async () => {
            const label = await page.evaluate(() => [...document.querySelectorAll('#target option')].find((o) => /L2/.test(o.text)).text);
            await page.getByLabel('Target').selectOption({ label });
          });
          await page.getByRole('button', { name: 'Front' }).click();
          assert((await named()).length > 0);
          await shot('front');
          const before = await page.evaluate(() => window.exercise.plan().entry);
          const box = await page.locator('canvas').first().boundingBox();
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
          assert.notDeepEqual(await page.evaluate(() => window.exercise.plan().entry), before);
          await page.locator('#depth').fill('30');
          assert.match(await page.locator('#depth-text').textContent(), /^30 mm/);
          await shot('depth');
        }
        await page.setViewportSize({ width: 390, height: 844 });
        await page.waitForTimeout(400);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No sideways scroll');
        await shot('phone');
        assert.deepEqual(problems, []);
        await page.close();
      } finally {
        server.kill();
      }
  } finally {
    // On macOS the Google updater can keep the output of a closed Chrome open for minutes.
    await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]);
  }
  console.log('Browser: the ' + name + ' starter loads, responds and fits a phone');
}

const groups = [files, guides, meshes, motion, scan, safety, packages, starters],
  only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
if (only) for (const f of groups.filter((g) => only.includes(g.name))) await f();
else {
  // Mesh work fills one processor core, so the groups share the computer's cores instead of waiting.
  const queue = [['packages'], ['starters'], ['meshes'], ['safety'], ['files', 'guides', 'motion', 'scan']],
    lanes = Math.min(4, Math.max(1, os.availableParallelism() - 2));
  await Promise.all(
    Array.from({ length: lanes }, async () => {
      for (let next; (next = queue.shift()); ) {
        const { stdout } = await run(process.execPath, [fileURLToPath(import.meta.url), '--only=' + next, ...process.argv.slice(2)], { maxBuffer: 1e8 });
        process.stdout.write(stdout);
      }
    }),
  );
}
process.exit(0);
