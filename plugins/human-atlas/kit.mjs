// Hand atlas files to another project, with their credits, units and limits attached.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { getRecord, readIndex, readShareAlike, version } from './atlas.mjs';
import { findAtlas } from './viewer.mjs';
import { readParts, simplify, shift, solid, writeGlb, writeStl, writeObj, reframe, animateGlb, bounds } from './mesh.mjs';
import { unpackLabels, makeVolume, tracePath, partCentre, nrrdParts, bodyMask, maskSurface, photo } from './volume.mjs';
import { sioGrid } from './scan-probe.mjs';

const generator = 'Human Atlas ' + version,
  here = fileURLToPath(new URL('./', import.meta.url));
// Public files carry the release number, so an index and its files always match.
const base =
  process.env.HUMAN_ATLAS_BASE ||
  'https://raw.githubusercontent.com/bokhodir3263-droid/Human_Atlas/v' + version + '/data/';
// The line that people see. NOTICE carries it in the files.
export const credit = 'Made with Human Atlas, https://github.com/bokhodir3263-droid/Human_Atlas';
export const purpose =
  'Free for commercial and non-commercial use with credit. Not checked by a clinician, not a medical device, not for diagnosis, treatment or planning a procedure.';

let merged;
export function index() {
  if (merged) return merged;
  const open = readIndex('assets.json.gz'),
    extra = readShareAlike('assets.json.gz');
  merged = { shareAlike: !!extra };
  for (const key of ['parts', 'motion', 'volumes', 'series', 'textures', 'frames', 'sources', 'files'])
    merged[key] = { ...open[key], ...extra?.[key] };
  return merged;
}

const sha = (b) => createHash('sha256').update(b).digest('hex');
// Checkout first, then a verified copy from an earlier download, then the public release.
async function load(name) {
  const known = index().files[name];
  if (!known) throw Error('Unknown atlas file.');
  const check = (b) => b.length === known.bytes && sha(b) === known.sha256;
  let checkout;
  try {
    checkout = findAtlas();
  } catch {}
  if (checkout) {
    const file = path.join(checkout, 'data', name);
    if (fs.existsSync(file)) {
      const b = fs.readFileSync(file);
      if (check(b)) return b;
      throw Error('The registered checkout holds a different version of ' + name + '. Use matching releases of the plugin and the checkout.');
    }
  }
  const cache = path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'human-atlas'),
    saved = path.join(cache, known.sha256);
  if (fs.existsSync(saved)) {
    const b = fs.readFileSync(saved);
    if (check(b)) return b;
  }
  let b;
  try {
    const response = await fetch(new URL(name, base), { signal: AbortSignal.timeout(120000) });
    if (!response.ok) throw Error('HTTP ' + response.status);
    b = Buffer.from(await response.arrayBuffer());
  } catch (e) {
    throw Error(
      'Could not download ' + name + ' (' + e.message + '). Clone the atlas and run node plugins/human-atlas/cli.mjs register in it, or set HUMAN_ATLAS_BASE to a copy of its data folder.',
    );
  }
  if (!check(b)) throw Error('The downloaded ' + name + ' does not match this release.');
  fs.mkdirSync(cache, { recursive: true });
  fs.writeFileSync(saved, b);
  return b;
}

const uses = (kind) =>
  ({
    motion: ['glb with a recorded animation'],
    volume: ['nrrd', 'atlas_path', 'glb', 'stl', 'obj'],
  })[kind] || ['glb', 'stl', 'obj'];
// What a record can become outside the atlas.
export function describeAsset(id) {
  const { parts, motion, volumes, series, frames, sources } = index(),
    record = getRecord(id);
  const m = motion[id],
    ids = m ? [] : (record.parts || []).filter((k) => parts[k]);
  if (!m && !ids.length) return null;
  const list = ids.map((k) => parts[k]),
    frame = m?.frame || list[0].frame,
    source = sources[m?.source || list[0].source];
  const volume = volumes[id],
    phases = list[0]?.series && series[list[0].series];
  return {
    id,
    title: record.title,
    surfaces: ids.length,
    triangles: list.reduce((n, p) => n + p.triangles, 0) || undefined,
    ...(list.length ? { minMm: corner(list, 'min', Math.min), maxMm: corner(list, 'max', Math.max) } : {}),
    formats: uses(m ? 'motion' : volume ? 'volume' : ''),
    frame: { id: frame, ...frames[frame] },
    ...(m ? { motion: { samples: m.samples, fps: m.fps, seconds: +((m.samples - 1) / m.fps).toFixed(2), note: m.note } } : {}),
    ...(phases ? { phases: phases.phases.map((p) => p.phase), timing: phases.timing } : {}),
    ...(list.some((p) => p.colored) ? { color: 'Vertex colors from the source images' } : {}),
    ...(list.some((p) => p.cropped) ? { cropped: list.filter((p) => p.cropped).length + ' surfaces are cut off by the scan edge' } : {}),
    license: source.license.name,
    spdx: source.license.spdx,
    shareAlike: !!source.shareAlike,
    credit: source.credit,
    source: source.url,
  };
}
export const movements = () => Object.entries(index().motion).map(([id, m]) => ({ id, title: m.title }));
const corner = (list, key, pick) => [0, 1, 2].map((i) => pick(...list.map((p) => p[key][i])));

const slug = (s) =>
  s
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '-')
    .slice(0, 60) || 'model';
// Write only into a new folder, an empty folder or an earlier export.
function openFolder(out) {
  const root = process.env.CLAUDE_PROJECT_DIR || process.cwd(),
    folder = path.resolve(root, out);
  const inside = (parent) => folder === parent || (folder + path.sep).startsWith(parent.endsWith(path.sep) ? parent : parent + path.sep);
  if (!path.isAbsolute(out) && inside(path.resolve(here)))
    throw Error('Give an absolute output folder. The server runs inside the plugin folder.');
  if ([path.parse(folder).root, os.homedir(), path.resolve(root)].includes(folder))
    throw Error('Choose a new folder for the files.');
  let previous = [];
  if (fs.existsSync(folder)) {
    if (!fs.lstatSync(folder).isDirectory()) throw Error('The output path is not a folder.');
    const names = fs.readdirSync(folder).filter((n) => n !== '.DS_Store');
    if (names.length) {
      try {
        previous = JSON.parse(fs.readFileSync(path.join(folder, 'atlas.json')))
          .files.map((f) => f.file)
          // The list is data. Only names inside this folder may ever be replaced or removed.
          .filter((f) => typeof f === 'string' && path.resolve(folder, f).startsWith(folder + path.sep));
      } catch {
        throw Error('The folder already holds other files. Choose a new one.');
      }
    }
  }
  const written = [];
  return {
    folder,
    write(name, data, more = {}) {
      const file = path.join(folder, name);
      if (fs.existsSync(file) && !['atlas.json', 'CREDITS.md'].includes(name) && !previous.includes(name))
        throw Error(name + ' already exists and is not part of an earlier export.');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, data);
      if (name !== 'atlas.json') written.push({ file: name, bytes: Buffer.byteLength(data), ...more });
    },
    // Files that only the earlier export made would otherwise carry outdated credits.
    clean() {
      const now = new Set(written.map((w) => w.file));
      for (const name of previous) if (!now.has(name)) fs.rmSync(path.join(folder, name), { force: true });
      return written;
    },
  };
}

function credits(sourceIds, title) {
  const { sources } = index(),
    list = sourceIds.map((k) => sources[k]);
  return [
    '# Credits',
    '',
    `The files in this folder come from ${generator}. Show these credits where people can see them, for example on an about page or a credits screen.`,
    '',
    `- ${credit}. The project selected, converted and measured these files. Its own records are under CC BY 4.0, https://creativecommons.org/licenses/by/4.0/.`,
    ...list.flatMap((s) => [
      `- ${s.credit}. ${s.url}. License: ${s.license.name}, ${s.license.url}. Changes: ${s.changes}`,
      ...(s.shareAlike ? [`  - Share-alike: if you change these files and publish them, publish them under ${s.license.name} or a later version of it.`] : []),
    ]),
    '',
    ...(title ? [title, ''] : []),
    purpose,
    '',
  ].join('\n');
}
async function finish(folder, sourceIds, more = {}) {
  const { sources } = index();
  for (const k of sourceIds)
    for (const file of sources[k].notices || []) folder.write('licenses/' + k + '-' + path.basename(file), await load(file));
  folder.write('CREDITS.md', credits(sourceIds, more.changes));
  const files = folder.clean();
  const manifest = {
    generator,
    credit,
    purpose,
    files,
    sources: Object.fromEntries(
      sourceIds.map((k) => [k, { credit: sources[k].credit, url: sources[k].url, license: sources[k].license, shareAlike: !!sources[k].shareAlike }]),
    ),
    ...more,
  };
  folder.write('atlas.json', JSON.stringify(manifest, null, 2) + '\n');
  return { folder: folder.folder, ...manifest };
}
function permit(source, shareAlike) {
  const s = index().sources[source];
  if (s.shareAlike && !shareAlike)
    throw Error(
      s.credit + ' is under ' + s.license.name + '. Changed copies you publish must use the same license. Pass shareAlike true to accept this, or choose an id from another source.',
    );
}

const millimetres = ({ mean, largest, checked }) => ({ mean: +(mean * 1000).toFixed(2), largest: +(largest * 1000).toFixed(2), checkedPoints: checked });
const millilitres = ({ volume, ...s }) => ({ ...s, ...(volume === undefined ? {} : { volumeMl: +(volume * 1e6).toFixed(volume < 1e-5 ? 4 : 1) }) });
// Give each surface point the photographed color of its nearest labelled voxel.
async function frozenColors(found, { file, parts }) {
  const bytes = gunzipSync(await load(file)),
    { zero, step } = sioGrid;
  let offset = 0;
  for (const [key, runs, voxels] of parts) {
    const part = found.get(key);
    if (part) {
      const at = photo(bytes, offset, runs, voxels, sioGrid.shape),
        { positions: p } = part;
      part.colors = new Uint16Array(p.length);
      for (let i = 0; i < p.length; i += 3) {
        const v = at((p[i] * 1000 - zero.x) / step.x, (p[i + 1] * 1000 - zero.y) / step.y, (p[i + 2] * 1000 - zero.z) / step.z);
        if (!v) throw Error('A surface point lies outside its labelled voxels.');
        for (let k = 0; k < 3; k++) part.colors[i + k] = v[k];
      }
    }
    offset += 6 * runs + 3 * voxels;
  }
}
async function surfaces(ids, { phase, triangles, color = true }) {
  const { parts, series } = index(),
    byFile = new Map(),
    chosen = ids.map((id) => ({ id, ...parts[id] }));
  for (const p of chosen) {
    let file = p.file;
    if (phase !== undefined && p.series) {
      const f = series[p.series].phases.find((x) => x.phase === phase);
      if (!f) throw Error('Phases of this model are ' + series[p.series].phases.map((x) => x.phase).join(', ') + '.');
      file = f.file;
    }
    if (!byFile.has(file)) byFile.set(file, []);
    byFile.get(file).push(p);
  }
  const names = new Map(),
    out = [];
  for (const [file, list] of byFile) {
    const found = await readParts(await load(file), [...new Set(list.map((p) => p.node))]),
      texture = color && index().textures[list[0].texture];
    if (texture) await frozenColors(found, texture);
    for (const p of list) out.push({ ...found.get(p.node), id: p.id, title: p.title, ids: p.ids, cropped: p.cropped });
  }
  const total = out.reduce((n, p) => n + p.indices.length / 3, 0);
  for (const [i, p] of out.entries()) {
    const before = p.indices.length / 3,
      goal = triangles && total > triangles ? Math.max(60, Math.floor((before * triangles) / total)) : Infinity;
    const part = await simplify(p, goal);
    // Engines look parts up by name, so every name is unique.
    const n = (names.get(p.title) || 0) + 1;
    names.set(p.title, n);
    out[i] = {
      ...part,
      name: n > 1 ? p.title + ' ' + n : p.title,
      extras: { atlasId: p.id, ...(p.ids ? { ontology: p.ids } : {}) },
      facts: { triangles: part.indices.length / 3, sourceTriangles: before, ...(part !== p ? { shiftMm: millimetres(shift(p, part)) } : {}), ...millilitres(solid(part)), ...(p.cropped ? { cropped: true } : {}) },
    };
  }
  return out;
}

export async function exportAssets({ ids, out, format = 'glb', triangles, up = 'y', units, phase, everyPhase, shareAlike }) {
  const { parts, motion, volumes, series, frames, sources } = index();
  if (format === 'glb' && (up !== 'y' || units)) throw Error('GLB is always metres with Y up. Set up and units for STL or OBJ.');
  units ??= format === 'glb' ? 'm' : 'mm';
  if (format === 'nrrd' && (triangles || everyPhase || phase !== undefined)) throw Error('NRRD holds the scan grid. Leave out triangles and phases.');
  // Collect surfaces by frame. Different people and scans never share a file.
  const groups = new Map(),
    moving = [],
    scans = [];
  for (const id of new Set(ids)) {
    const record = getRecord(id);
    if (format === 'nrrd') {
      if (!volumes[id]) throw Error('NRRD is available for ' + Object.keys(volumes).join(' and ') + '.');
      scans.push(id);
      continue;
    }
    if (motion[id]) {
      if (format !== 'glb') throw Error('A recorded movement exports as GLB.');
      moving.push(id);
      continue;
    }
    const list = (record.parts || []).filter((k) => parts[k]);
    if (!list.length) throw Error('No reusable surface for ' + id + '. Find one with atlas_assets.');
    for (const k of list) {
      const { frame, file, node } = parts[k];
      if (!groups.has(frame)) groups.set(frame, { ids: new Set(), titles: new Set(), seen: new Set() });
      const g = groups.get(frame),
        same = file + ' ' + node;
      g.titles.add(record.title);
      // Grouped dissections reuse the same surfaces. Write each one once.
      if (g.seen.has(same)) continue;
      g.seen.add(same);
      g.ids.add(k);
    }
  }
  const used = new Set([
    ...[...groups.values()].flatMap((g) => [...g.ids].map((k) => parts[k].source)),
    ...moving.map((id) => motion[id].source),
    ...scans.map((id) => volumes[id].source),
  ]);
  for (const s of used) permit(s, shareAlike);
  const total = [...groups.values()].reduce((n, g) => n + [...g.ids].reduce((m, k) => m + parts[k].triangles, 0), 0);
  const folder = openFolder(out),
    notes = [],
    lost = [];
  const scale = { m: 1, cm: 100, mm: 1000 }[units];
  // Two people can both have a liver. Their files then also carry the name of the person.
  const place = (frame) => slug(frames[frame].title.split(',')[0]),
    plain = (frame, g) => (g.titles.size === 1 ? slug([...g.titles][0]) : place(frame)),
    all = [...groups],
    once = (name) => all.every(([f, g], i) => all.every(([f2, g2], k) => i === k || name(f, g) !== name(f2, g2))),
    name = [plain, (f, g) => plain(f, g) + '-' + place(f), (f, g) => plain(f, g) + '-' + f].find(once),
    stems = new Map(all.map(([f, g]) => [f, name(f, g)]));
  for (const [frame, g] of groups) {
    const list = [...g.ids],
      source = sources[parts[list[0]].source],
      phased = list.map((k) => parts[k].series).find(Boolean);
    const share = triangles && Math.max(60, Math.floor((triangles * list.reduce((n, k) => n + parts[k].triangles, 0)) / total));
    const phases = everyPhase && phased ? series[phased].phases.map((p) => p.phase) : [phase];
    if (phase !== undefined && !phased) throw Error('Only moving organs have phases.');
    const stem = stems.get(frame);
    for (const [i, at] of phases.entries()) {
      const made = await surfaces(list, { phase: at, triangles: share, color: format === 'glb' });
      for (const p of made) if (p.facts.shiftMm?.largest > 5) lost.push(p.name + ' (' + p.facts.shiftMm.largest.toFixed(0) + ' mm)');
      const title = stem + (phases.length > 1 ? '-' + String(i).padStart(2, '0') : '');
      const facts = (p) => {
        const { min, max } = bounds(p.positions);
        return { name: p.name, id: p.extras.atlasId, ...(p.extras.ontology ? { ontology: p.extras.ontology } : {}), ...p.facts, min: min.map((v) => +v.toFixed(4)), max: max.map((v) => +v.toFixed(4)) };
      };
      const shared = { frame, axes: frames[frame].axes, units, up, source: parts[list[0]].source, ...(at !== undefined ? { phase: at } : {}) };
      const line = source.credit + '. ' + source.url + '. ' + source.license.name + '. Changes: ' + source.changes + ' ' + credit + '.';
      if (format === 'glb')
        folder.write(title + '.glb', writeGlb(made, { generator, copyright: line, extras: { license: source.license.spdx, frame, purpose } }), { ...shared, parts: made.map(facts) });
      else {
        const placed = made.map((p) => reframe(p, { up, scale }));
        if (format === 'obj') folder.write(title + '.obj', writeObj(placed, [line, 'Units: ' + units + '. Up: ' + up.toUpperCase() + '.', purpose]), { ...shared, parts: placed.map(facts) });
        else for (const p of placed) folder.write((placed.length > 1 ? title + '/' : '') + slug(p.name) + '.stl', writeStl(p, p.name), { ...shared, parts: [facts(p)] });
      }
    }
    if (phased && !everyPhase && phase === undefined) notes.push('This model moves. The file holds its first phase. Pass everyPhase true for all ' + series[phased].phases.length + '.');
    if (phases.length > 1) notes.push('Each phase is a separate shape. Switch between files. Blending them would invent shapes nobody recorded.');
  }
  const flat = [...new Set([...groups.values()].flatMap((g) => [...g.ids].map((k) => parts[k].texture)))].filter((t) => index().textures[t]?.blue);
  if (format === 'glb' && flat.length)
    notes.push('Colors are photographed frozen tissue, not living tissue. Part of these samples is a flat blue filling, not tissue: ' + flat.map((t) => t.replace('sio-', '').replaceAll('-', ' ') + ' ' + Math.round(index().textures[t].blue * 100) + '%').join(', ') + '.');
  if (format === 'stl' && total && [...groups.values()].some((g) => g.ids.size > 1)) notes.push('Each part is its own solid. One part can fill a hollow in another, and neighbours can overlap a little. Join them before printing one piece.');
  if (groups.size > 1) notes.push('The files come from different people or scans. They do not line up with each other.');
  if (triangles && total > triangles) notes.push('Triangles were reduced. atlas.json lists the measured shift for each part. Export without triangles for the full surface.');
  if (lost.length) notes.push('Thin branches or small pieces were lost here. Largest gap to the source surface: ' + [...new Set(lost)].slice(0, 20).join(', ') + '. Raise triangles if they matter.');
  for (const id of moving) {
    const m = motion[id],
      source = sources[m.source],
      poses = JSON.parse(await load(m.poses));
    const study = m.model && poses.models.find((x) => x.id === m.model);
    const tracks = m.bodies.map((name, b) => ({ name, poses: study ? study[name] : poses.frames.map((f) => f.bodies[b]) }));
    const start = study ? 0 : poses.frames[0].time;
    const times = study ? study.humerus.map((_, i) => i / m.fps) : poses.frames.map((f) => f.time - start);
    const line = source.credit + '. ' + source.url + '. ' + source.license.name + '. Changes: ' + source.changes;
    folder.write(
      slug(m.title) + '.glb',
      animateGlb(await load(m.bones), { tracks, times, title: m.title, turn: m.turn, copyright: line, extras: { license: source.license.spdx, frame: m.frame, purpose } }),
      { id, frame: m.frame, axes: 'Y up, facing +Z', units: 'm', up: 'y', source: m.source, animation: { name: m.title, seconds: +times.at(-1).toFixed(3), samples: times.length }, note: m.note },
    );
  }
  for (const id of scans) {
    const v = volumes[id],
      { volume, shared } = await loadVolume(id),
      credit = sources[v.source].credit,
      stem = slug(v.title);
    const save = (name, data, shape, kind) => {
      const n = nrrdParts({ grid: v.grid, shape, data, content: (credit + '. ' + sources[v.source].license.name + '. ' + purpose).replace(/[^\x20-\x7e]/g, '?') });
      folder.write(name, Buffer.concat([Buffer.from(n.header), gzipSync(Buffer.from(n.data.buffer, n.data.byteOffset, n.data.byteLength))]), {
        kind,
        frame: v.frame,
        axes: 'Left, posterior, superior, in millimetres',
        source: v.source,
      });
    };
    const small = Math.max(...volume.parts.keys()) < 255 ? Uint8Array.from(volume.labels) : volume.labels;
    save(stem + '-labels.nrrd', small, v.grid.shape, 'labels');
    save(stem + '-image.nrrd', volume.gray, v.imageShape, 'image');
    folder.write(
      stem + '-labels.json',
      JSON.stringify({ gray: v.gray, voxelsNamedTwice: shared, labels: v.parts.map((p, i) => ({ value: i + 1, id: p.id, title: p.title, voxels: p.voxels, ...(p.cropped ? { cropped: true } : {}) })) }, null, 1) + '\n',
      { kind: 'names', source: v.source },
    );
    notes.push('Image values: ' + v.gray + '.');
    if (shared) notes.push(shared + ' voxels had two names in the source. The smaller part keeps each one.');
  }
  return finish(folder, [...used], { notes });
}

const volumeCache = new Map();
export async function loadVolume(id) {
  if (!volumeCache.has(id)) {
    const v = index().volumes[id];
    if (!v) throw Error('Labelled scans are ' + Object.keys(index().volumes).join(' and ') + '.');
    const { labels, shared } = unpackLabels(gunzipSync(await load(v.labels)), v);
    volumeCache.set(id, {
      shared,
      volume: makeVolume({ grid: v.grid, parts: v.parts, labels, gray: gunzipSync(await load(v.image)), grayShape: v.imageShape, airBelow: v.airBelow }),
    });
  }
  return volumeCache.get(id);
}

const point = (text) => {
  const p = text.split(',').map(Number);
  return p.length === 3 && p.every(Number.isFinite) ? p : null;
};
export async function path3d({ id, from, to, within = 10 }) {
  const meta = index().volumes[id];
  if (!meta) throw Error('Labelled scans are ' + Object.keys(index().volumes).join(' and ') + '.');
  const { volume } = await loadVolume(id),
    { sources, frames } = index();
  const place = (text) => {
    const mm = point(text);
    if (mm) return { mm };
    const value = meta.parts.findIndex((p) => p.id === text) + 1;
    if (!value) throw Error('Give x,y,z in millimetres or a part id from atlas_models with id ' + id + '.');
    const c = partCentre(volume, value);
    if (!c) throw Error('This part has no voxels of its own.');
    return { mm: c.mm, part: text };
  };
  const a = place(from),
    b = place(to),
    round = (v) => +v.toFixed(2),
    r = tracePath(volume, a.mm, b.mm, { within });
  const name = (p) => (p ? { id: p.id, title: p.title, ...(p.cropped ? { cropped: true } : {}) } : {});
  return {
    id,
    from: a,
    to: b,
    lengthMm: round(r.lengthMm),
    crossed: r.crossed.map((c) => ({ kind: c.kind, ...name(c.part), fromMm: round(c.fromMm), toMm: round(c.toMm), lengthMm: round(c.lengthMm), ...(c.meanGray === null ? {} : { meanGray: Math.round(c.meanGray) }) })),
    nearby: r.nearby.map((n) => ({ ...name(n.part), distanceMm: round(n.distanceMm) })),
    axes: frames[meta.frame].axes + ', in millimetres',
    voxelMm: Object.values(meta.grid.step).map(Math.abs),
    gray: meta.gray,
    limits:
      'A straight line through one scan with automatic or published labels. Unlabelled tissue has no name in the source, so skin, fat, nerves and small vessels can be missing. Nearby distances use voxel centres.',
    credit: sources[meta.source].credit,
    license: sources[meta.source].license.name,
    purpose,
  };
}

// The body surface is not a source label. It is computed from air around the patient.
async function skin(id, triangles) {
  const { volume } = await loadVolume(id),
    whole = maskSurface(bodyMask(volume), volume.grid, 2);
  const part = await simplify(whole, triangles);
  return { ...part, name: 'Body surface', extras: { computed: 'Edge between air and body in the CT, sampled every 3 mm' }, shiftMm: millimetres(shift(whole, part)) };
}

export const templates = () =>
  fs
    .readdirSync(new URL('./templates/', import.meta.url), { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== 'shared')
    .map((d) => ({ template: d.name, ...JSON.parse(fs.readFileSync(new URL('./templates/' + d.name + '/template.json', import.meta.url))) }));

// A small project that runs at once and can be changed freely.
export async function createProject({ template, out, ids, triangles, shareAlike }) {
  const found = templates().find((t) => t.template === template);
  if (!found) throw Error('Templates are ' + templates().map((t) => t.template).join(' and ') + '.');
  if (!found.ids && (ids || triangles || shareAlike)) throw Error('Only the viewer starter takes ids. Create it, or change the models of ' + template + ' with atlas_export.');
  const target = openFolder(out);
  if (fs.existsSync(target.folder) && fs.readdirSync(target.folder).some((n) => n !== '.DS_Store'))
    throw Error('Choose a new folder. A project may already hold your changes.');
  const copy = (from, to) => {
    for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
      const a = path.join(from, entry.name),
        b = path.join(to, entry.name);
      if (entry.isDirectory()) copy(a, b);
      else if (entry.name !== 'template.json') {
        fs.mkdirSync(to, { recursive: true });
        fs.copyFileSync(a, b);
      }
    }
  };
  // Assets first. A failed download then leaves no half-made project.
  const assets = path.join(target.folder, 'assets');
  const made = [];
  const chosen = Object.fromEntries(Object.entries({ ids, triangles, shareAlike }).filter(([, v]) => v !== undefined));
  for (const a of found.assets) made.push(await exportAssets({ ...a, ...chosen, out: path.join(assets, a.out) }));
  if (found.ids) {
    // Recorded values of each movement, one for each frame.
    const all = readIndex('signals.json.gz'),
      moving = (ids || found.assets[0].ids).filter((id) => index().motion[id]);
    fs.writeFileSync(path.join(assets, 'signals.json'), JSON.stringify(Object.fromEntries(moving.map((id) => [id, all[id]]))) + '\n');
  }
  if (found.skin) {
    const { shiftMm, ...part } = await skin(found.skin.id, found.skin.triangles),
      v = index().volumes[found.skin.id],
      source = index().sources[v.source],
      changes = 'The body surface was computed from the CT as the edge between air and body, sampled every 3 mm.';
    const folder = openFolder(path.join(assets, 'skin'));
    folder.write(
      'skin.glb',
      writeGlb([part], { generator, copyright: source.credit + '. ' + source.url + '. ' + source.license.name + '. Changes: ' + changes + ' ' + credit + '.', extras: { license: source.license.spdx, frame: v.frame, purpose } }),
      { frame: v.frame, axes: index().frames[v.frame].axes, units: 'm', up: 'y', source: v.source, shiftMm },
    );
    made.push(await finish(folder, [v.source], { changes }));
  }
  copy(path.join(here, 'templates', 'shared'), target.folder);
  copy(path.join(here, 'templates', template), target.folder);
  // The starter code is ours. Its license travels with it, but does not claim the new project.
  fs.mkdirSync(path.join(target.folder, 'licenses'), { recursive: true });
  fs.copyFileSync(path.join(here, 'LICENSE'), path.join(target.folder, 'licenses', 'human-atlas.txt'));
  copy(path.join(here, 'vendor', 'three'), path.join(target.folder, 'vendor', 'three'));
  if (found.volume) fs.copyFileSync(path.join(here, 'volume.mjs'), path.join(target.folder, 'volume.mjs'));
  return {
    folder: target.folder,
    template,
    title: found.title,
    run: 'node serve.mjs',
    test: 'node --test',
    edit: found.edit,
    credit,
    credits: made.map((m) => path.relative(target.folder, path.join(m.folder, 'CREDITS.md'))),
    limits: found.limits,
    purpose,
  };
}
