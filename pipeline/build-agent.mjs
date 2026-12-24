// Standalone metadata and coordinate index. No executable dependencies or mesh files.
import { probeGrid, dimensions } from '../app/js/scan-probe.mjs';
import { scanOpening } from '../app/js/scan-views.mjs';
import { allViews, organs, viewTerms } from '../app/js/explore-data.mjs';
import { papers, pageFacts } from '../app/js/explore-facts.mjs';
import fs from 'node:fs';
import {
  motionRecords,
  motionCatalog,
  motionDataset,
  sampleValue,
  frameTime,
} from '../app/js/motion-records.mjs';
import {
  bodyIndex,
  studyAliases,
  studyCatalogs,
  specimenItems,
  regionalItem,
  regionalTree,
} from '../app/js/organ-index.mjs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { assetIndex } from './build-assets.mjs';
const root = fileURLToPath(new URL('../', import.meta.url)),
  plugin = root + 'plugins/human-atlas/',
  vendor = 'app/vendor/regional/source/';
const json = (path) => JSON.parse(fs.readFileSync(root + path)),
  catalog = (k) => json('data/catalog/' + k + '.json');
const hash = (b) => createHash('sha256').update(b).digest('hex');
const out = {},
  apart = {},
  check = process.argv.includes('--check');
function save(path, b) {
  if (check) {
    // The same data compresses to other bytes on another system, so compare what is inside.
    const saved = fs.readFileSync(plugin + path),
      open = (x) => (path.endsWith('.gz') ? gunzipSync(x) : Buffer.from(x));
    if (!open(saved).equals(open(b))) throw Error('Stale agent file ' + path);
    b = saved;
  } else {
    fs.mkdirSync(plugin + path.slice(0, path.lastIndexOf('/') + 1), { recursive: true });
    fs.writeFileSync(plugin + path, b);
  }
  (path.startsWith('share-alike/') ? apart : out)[path.replace(/^share-alike\//, '')] = hash(b);
}
const zip = (data) => gzipSync(JSON.stringify(data), { level: 9 });
const pack = (name, data) => save('index/' + name + '.json.gz', zip(data));
// Share-alike and GPL records stay in a folder that is also its own package.
const packApart = (name, data) => save('share-alike/' + name + '.json.gz', zip(data));
// PDB v3.3 columns, retaining alternate locations in the deposited records.
// https://www.wwpdb.org/documentation/file-format-content/format33/sect9.html
const coordinates = {};
for (const [id, f] of Object.entries(catalog('molecule-files').files)) {
  const b = fs.readFileSync(root + 'data/' + f.file);
  if (hash(b) !== f.sha256 || b.toString('ascii', 62, 66) !== id) throw Error('Unexpected coordinates ' + id);
  const rows = [],
    seen = new Set();
  for (const line of b.toString('ascii').split(/\r?\n/)) {
    if (line.startsWith('MODEL ')) throw Error('Resolve model numbering first: ' + id);
    if (!/^(ATOM  |HETATM)/.test(line)) continue;
    const text = (a, z) => line.slice(a - 1, z).trim(),
      number = (a, z) => {
        const v = text(a, z);
        if (!v || !Number.isFinite(+v)) throw Error('Bad PDB value ' + id);
        return +v;
      };
    const serial = number(7, 11);
    if (seen.has(serial)) throw Error('Duplicate serial ' + id);
    seen.add(serial);
    rows.push([
      serial,
      text(1, 6),
      text(13, 16),
      text(17, 17),
      text(18, 20),
      text(22, 22),
      number(23, 26),
      text(27, 27),
      number(31, 38),
      number(39, 46),
      number(47, 54),
      number(55, 60),
      text(77, 78),
    ]);
  }
  coordinates[id] = { sha256: f.sha256, rows };
}
pack('coordinates', coordinates);
const sources = json('research/sources.json').sources.map(
  ({ id, name, license, url, version, used_in_atlas }) => ({
    id,
    name,
    license,
    url,
    version,
    used_in_atlas,
  }),
);
const references = catalog('reference'),
  review = catalog('evidence'),
  regional = catalog('regional');
pack(
  'reference',
  references.tables.map((t) => {
    const b = fs.readFileSync(root + 'data/reference/' + t.id + '.json');
    if (hash(b) !== t.sha256) throw Error('Rebuild reference: ' + t.id);
    return JSON.parse(b);
  }),
);
const data = [],
  bp = [],
  anatomy = [],
  drawings = [];
const enc = encodeURIComponent;
const record = (id, title, kind, status, path, source, extra = {}) => ({
  id,
  title,
  kind,
  status,
  route: '#/' + path,
  source,
  ...extra,
});
for (const sex of ['bp3d', 'female', 'male']) {
  const body = catalog('body-' + sex);
  const views = bodyIndex(sex, body);
  for (const [key, n] of Object.entries(body.nodes)) {
    const id = 'body:' + sex + ':' + key;
    const item = record(
      id,
      n.l || key,
      'body',
      'model',
      'body/' + sex + '/' + enc(key),
      sex === 'bp3d' ? 'bodyparts3d' : 'hubmap-hra',
      {
        model: sex,
        parent: views.get(key).parent,
        viewer: views.get(key).route,
        parts: views.get(key).parts.map((p) => p.id),
        ids: n.o ? [n.o] : [],
        mesh: !!n.m,
        links: n.p && body.nodes[n.p] ? ['body:' + sex + ':' + n.p] : [],
        caveat: !n.l
          ? 'Source key only. No label provided.'
          : !n.m
            ? 'Grouping or reference node without its own surface.'
            : 'Separate reference model. No donor registration across models.',
      },
    );
    (sex === 'bp3d' ? bp : data).push(item);
  }
}
packApart('bp3d', { credit: catalog('body-bp3d').source.credit, records: bp });
const manifest = json(vendor + 'src/data/generated/body-manifest.json');
const regions = new Map(manifest.structures.map((m) => [m.originalName, m]));
const regionalModels = regionalTree(manifest, regional.parts);
const parentById = new Map(regionalModels.map((m) => [m.id, m.parent]));
for (const m of regionalModels.filter((m) => m.id.startsWith('z:'))) {
  anatomy.push(
    record(m.id, m.title, 'group', 'model', m.route.slice(2), 'z-anatomy', {
      viewer: m.route,
      parent: m.parent,
      subtitle: m.subtitle,
      parts: m.parts.map((p) => p.id),
      caveat: m.method,
    }),
  );
}
for (const [key, name, side] of regional.parts) {
  const m = regions.get(key);
  anatomy.push(
    record(
      'part:' + key,
      name.includes('?') ? 'Unidentified mesh' : name,
      'part',
      side === 'disputed' || name.includes('?') ? 'unresolved' : 'model',
      'anatomy/part/' + enc(key),
      'z-anatomy',
      {
        parent: parentById.get('part:' + key),
        viewer: regionalItem([key, name, side]).route,
        parts: ['part:' + key],
        layer: m.layer,
        regions: m.regions,
        side,
        sideStatus: m.sideStatus,
        aliases: [key, side + ' ' + name],
        caveat: name.includes('?')
          ? 'The source has no usable structure name. Do not infer identity from position.'
          : m.sideStatus === 'paired'
            ? 'Side inferred from a paired name and model coordinates.'
            : side === 'disputed'
              ? 'Side disputed. Do not assign left or right.'
              : 'Filtered reference surface. Part grouping follows the regional model.',
      },
    ),
  );
}
packApart('z-anatomy', anatomy);
const specimens = catalog('specimens');
for (const m of specimenItems({
  models: studyCatalogs.flatMap((c) => catalog(c).models),
})) {
  const part = m.parts[0];
  data.push(
    record(m.id, m.title, 'organ', 'model', m.route.slice(2), m.source, {
      parent: m.parent,
      viewer: m.route,
      model: m.model,
      subtitle: m.subtitle,
      aliases: [m.subtitle, ...(studyAliases[m.model] || [])],
      parts: m.parts.map((p) => (m.parts.length === 1 && !m.parent ? m.id : p.id)),
      mesh: m.parts.length === 1,
      links: [
        ...(m.parent ? [m.parent] : []),
        ...(m.assembly ? [...new Set(m.parts.map((p) => 'organ:' + p.specimen))] : []),
      ],
      ...(m.assembly
        ? {
            assembly: true,
            groupingOnly: !!m.groupingOnly,
            sourceModels: [...new Set(m.parts.map((p) => 'organ:' + p.specimen))],
            sampleVoxels: m.parts.reduce((a, p) => a + p.voxels, 0),
            edgeLabels: m.parts.filter((p) => p.touchesEdge).map((p) => p.id),
          }
        : {}),
      caveat: m.method,
      ...(probeGrid(m) ? { voxelShape: dimensions(probeGrid(m).shape), voxelStepMm: probeGrid(m).step } : {}),
      sourceLabels: m.parts.flatMap((p) => p.labels || []),
      ...(m.source === 'sio'
        ? { color: 'Matched VOXEL-MAN frozen specimen RGB and 8-bit CT · 1 mm · no HU calibration' }
        : {}),
      ...(m.photo
        ? {
            photo: {
              url: m.photo.url,
              author: m.photo.author,
              license: m.photo.license,
              method: m.photo.method,
            },
          }
        : {}),
      ...(m.frames
        ? {
            phases: m.frames.map((f) => f.phase),
            samples: m.frames.map((f) => ({
              phase: f.phase,
              ...(m.grid && f.sections
                ? {
                    phasePercent: f.percent,
                    caption: f.caption,
                    ...(m.model === 'cine-heart'
                      ? { atrialCavityMl: f.volumeMl }
                      : {
                          lungContoursMl: f.volumeMl,
                          ...(m.parent
                            ? { selectedContourMl: f.parts.find((x) => x.key === m.key).volumeMl }
                            : {}),
                        }),
                  }
                : m.model === 'eye'
                  ? {
                      accommodationD: f.accommodationD,
                      lensThicknessMm: f.lensThicknessMm,
                      pupilDiameterMm: f.pupilDiameterMm,
                      targetMm: f.targetMm,
                    }
                  : m.model === 'breath'
                    ? { timeMs: f.timeMs, state: f.state, meshVolumeMl: f.volumeMl, caption: f.caption }
                    : { leftVentricleLabelMl: +((f.parts[0].voxels * f.voxelMm3) / 1000).toFixed(2) }),
            })),
            ...(m.grid && m.frames[0].sections
              ? {
                  method: m.measurement,
                  timing: m.timing,
                  color: 'Same-phase grayscale intensity, with separate identification colors',
                  gridMm: m.grid.step,
                  paper:
                    m.model === 'cine-heart'
                      ? 'https://doi.org/10.1109/TMI.2025.3526364'
                      : 'https://www.cancerimagingarchive.net/collection/4d-lung/',
                }
              : m.model === 'eye'
                ? {}
                : { paper: 'https://doi.org/10.1002/mp.' + (m.model === 'breath' ? '15591' : '17945') }),
          }
        : {}),
      ...(m.sections && m.grid
        ? {
            gridMm: m.grid.step,
            color: m.intensity,
            method: m.measurement,
            groupingOnly: m.groupingOnly,
            ...(m.parts.length === 1
              ? {
                  mask: {
                    voxels: part.voxels,
                    labelId: part.labelId,
                    components26: part.components26,
                    side: part.side,
                    volumeMl: part.volumeMl,
                    touchesEdge: part.touchesEdge,
                    edgeFaces: part.edgeFaces,
                  },
                  warning: part.caveat,
                }
              : { edgeLabels: m.parts.filter((p) => p.touchesEdge).map((p) => p.id) }),
          }
        : part.touchesEdge
          ? { warning: 'Touches scan boundary.' }
          : {}),
    }),
  );
}
data.push(
  record(
    'study:hcm-flow',
    'Simulated valve flow',
    'study',
    'illustrative',
    'organ/ct-heart?flow=1',
    'hcm-flow',
    {
      caveat:
        'Hypertrophic cardiomyopathy simulation, HCM2 sample 843 beat five, independent of all CT models.',
      paper: 'https://doi.org/10.1016/j.yjmcc.2026.08.002',
      sha256: specimens.flow.sha256,
    },
  ),
);
// Use the regional viewer's existing, specific comparison list. Never promote an entire profile.
const teaching = [],
  dir = vendor + 'src/data/structures/';
const motorPairs = new Set();
for (const [, nerve, muscles] of fs
  .readFileSync(root + vendor + 'src/components/AtlasLinks.tsx', 'utf8')
  .matchAll(/\bchecked\(\s*'([-a-z]+)',\s*'([-a-z ]+)',?\s*\)/g)) {
  for (const muscle of muscles.split(' ')) motorPairs.add(muscle + '/' + nerve + '-nerve');
}
if (motorPairs.size !== 61) throw Error('Verify updated regional muscle comparisons');
let comparisons = 0;
for (const file of fs
  .readdirSync(root + dir)
  .filter((f) => f.endsWith('.json'))
  .sort()) {
  for (const r of json(dir + file)) {
    const links = (r.facts || []).map((f) => 'profile:' + f.target);
    for (const m of r.meshes || [])
      for (const [key, base] of regional.parts) if (base === m) links.push('part:' + key);
    const draft = record(
      'profile:' + r.id,
      r.name,
      'profile',
      'draft',
      'anatomy/' + r.id,
      'live-anatomy-atlas',
      {
        aliases: [r.latinName, ...(r.synonyms || [])].filter(Boolean),
        region: r.region,
        type: r.type,
        links: [...new Set(links)],
        facts: r.facts,
        details: r.details,
        caveat:
          'Teaching draft. Links to meshes match the named group only. Check each relationship separately.',
      },
    );
    for (const fact of draft.facts || []) {
      if (fact.relation !== 'innervated_by' || !motorPairs.has(r.id + '/' + fact.target)) continue;
      fact.comparison = {
        scope:
          'Named motor supply only. Roots, individual heads, variants and attachment points require separate review.',
        url:
          'https://anatomy.ttuhscep.edu/anatomytables/muscles_' +
          (r.region === 'lower-limbs' ? 'lower' : 'upper') +
          'limb.html',
      };
      comparisons++;
    }
    teaching.push(draft);
  }
}
if (comparisons !== motorPairs.size) throw Error('Missing pair or duplicate in teaching records');
if (teaching.length !== regional.counts.records) throw Error('Profile count changed');
save('share-alike/teaching.json', JSON.stringify(teaching, null, 1) + '\n');
save('share-alike/gpl-3.txt', fs.readFileSync(root + vendor + 'LICENSE'));
for (const t of catalog('tissue').items) {
  const id = 'tissue:' + t.id,
    path = 'tissue/' + t.id;
  drawings.push(
    record(id, t.title, 'drawing', 'illustrative', path, 'hubmap-hra', {
      ids: [t.organId].filter(Boolean),
      caveat: 'Expert illustration. Cell counts describe drawn elements only.',
    }),
  );
  for (const c of t.cells)
    drawings.push(
      record(
        id + ':' + c.group,
        c.label || c.group,
        'cell',
        'illustrative',
        path + '/' + enc(c.group),
        'hubmap-hra',
        {
          ids: [c.id].filter(Boolean),
          links: [id],
          aliases: [c.group],
          organ: t.organ,
          match: c.match,
          caveat: 'Diagram label only. No marker measurements are implied.',
        },
      ),
    );
}
const terms = catalog('terms');
for (const [id, t] of Object.entries(terms)) {
  if (!t.n && !t.d) continue;
  data.push(
    record(
      'term:' + id,
      t.n || id,
      'definition',
      'reference',
      'reference/all/' + enc(t.via || id),
      id.startsWith('CL:') ? 'cell-ontology' : 'uberon',
      {
        ids: [t.via || id],
        aliases: t.s || [],
        definition: t.d,
        references: t.r,
        via: t.via,
        caveat: t.via
          ? 'Uberon cross-reference only. It does not assert equivalence to ' + id + '.'
          : id.startsWith('CL:')
            ? 'Cell Ontology definition.'
            : 'Uberon definitions can cover multiple species.',
      },
    ),
  );
}
const field = catalog('field');
for (const [key, it] of Object.entries({ ...field.slides, ...field.volumes, ecg: field.ecg })) {
  const path =
    key === 'ecg' ? 'physiology' : ['ct', 'mr'].includes(key) ? 'radiology/' + key : 'microscope/' + key;
  const src = { name: it.source, url: it.url, license: it.license };
  data.push(
    record('study:' + key, it.title, 'study', 'measured', path, src, {
      method: it.method,
      aliases: [it.marker, it.antibody, key].filter(Boolean),
      caveat: 'Display derivative of a separate study. Check source processing before interpreting values.',
    }),
  );
  for (const mask of Object.keys(it.masks || {}))
    data.push(
      record(
        'mask:' + key + ':' + mask,
        mask.replaceAll('_', ' '),
        'segmentation',
        'model',
        path + '/' + enc(mask),
        src,
        {
          links: ['study:' + key],
          caveat: 'Derived annotation, separate from the measured image intensities.',
        },
      ),
    );
}
const sections = catalog('sections');
for (const [sex, r] of Object.entries(sections.records))
  data.push(
    record(
      'ct:' + sex,
      'Visible Human ' + (sex === 'F' ? 'female' : 'male') + ' CT · ' + r.coverage,
      'scan',
      'measured',
      'sections/' + sex + '/chest',
      'visible-human-ct',
      {
        slices: r.count,
        spacingMm: sections.spacing,
        aliases: ['full body scan', 'whole body ct', r.coverage],
        caveat:
          'Limited lateral field of view. Male acquisition ends at thighs. Reformats use reduced grids.',
      },
    ),
  );
for (const s of catalog('scans').scans)
  data.push(
    record(
      'scan:' + s.id,
      s.title,
      'scan',
      'measured',
      'scan/' + s.id,
      { name: s.cite, url: s.datasetPage, license: s.license },
      {
        ids: [s.organId],
        method: s.method,
        sha256: s.sha256,
        caveat: 'Kidney specimen. No spatial alignment with HRA models.',
      },
    ),
  );
// Whole organs open as one cut volume. No structure inside them is named.
for (const s of catalog('organ-scans').scans)
  data.push(
    record(
      'scan:' + s.id,
      s.title,
      'scan',
      'measured',
      'scan/' + s.id,
      { name: s.cite, url: s.datasetPage, license: s.license },
      {
        ids: [s.organId].filter(Boolean),
        method: s.method,
        sha256: s.sha256,
        viewer: '#/scan/' + s.id,
        volume: true,
        parts: [],
        opening: scanOpening[s.organ],
        surfaceLevel: s.surfaceLevel,
        voxels: s.size,
        voxelMicrometres: s.voxelMicrometres,
        donor: s.donor,
        aliases: [s.organ, 'whole organ scan', 'HiP-CT', 'phase contrast tomography', 'organ interior'],
        caveat:
          'One donor organ. No labels, no body directions and no alignment with the body models. Brightness is not a clinical CT value.',
      },
    ),
  );
for (const m of catalog('molecules').items)
  data.push(
    record(
      'pdb:' + m.id,
      m.name,
      'molecule',
      'reference',
      'molecule/' + m.id,
      { name: 'RCSB PDB · ' + m.id, url: 'https://www.rcsb.org/structure/' + m.id, license: 'CC0' },
      {
        aliases: [m.id, m.title, m.marker?.symbol, m.marker?.uniprot].filter(Boolean),
        method: m.method,
        resolution: m.resolution,
        organism: m.organism,
        human: m.human,
        citation: m.citation,
        doi: m.doi,
        caveat:
          m.caveat ||
          'Experimental structure model. The molecular sample is separate from the anatomy views.',
      },
    ),
  );
for (const c of review.claims) {
  const links = [];
  if (c.part) links.push('part:' + c.part);
  if (c.row) links.push('row:' + c.table + ':' + c.row);
  if (c.view?.startsWith('anatomy/')) links.push('profile:' + c.view.split('/')[1]);
  data.push(
    record('check:' + c.id, c.title, 'check', c.status, 'reference/checks/' + c.id, c.sources[0], {
      finding: c.finding,
      sources: c.sources,
      links,
      caveat: review.method,
    }),
  );
}
const signals = {};
for (const [id, spec] of Object.entries(motionRecords)) {
  const m = motionDataset(id, catalog(motionCatalog(id)));
  const key = 'organ:' + id,
    frames = spec.biomechanics ? json('data/' + m.asset).frames : null;
  const clock = Array.from({ length: m.frameCount }, (_, i) => frameTime(m, i));
  const timing = m.timing || 'Time in source trial seconds. Fitted pose table at ' + m.fps + ' Hz.';
  const series = m.traces.map((t, k) => {
    const values = clock.map((_, i) => sampleValue(m, frames, i, k));
    if (!values.every(Number.isFinite)) throw Error('Missing signal ' + t.id);
    return { ...t, min: Math.min(...values), max: Math.max(...values), values };
  });
  signals[key] = { clock, timing, series };
  data.push(
    record(
      key,
      spec.title,
      'study',
      spec.biomechanics || spec.diagram
        ? 'model'
        : id === 'cmr-flow'
          ? 'unresolved'
          : spec.video || spec.recorded
            ? 'measured'
            : 'reference',
      'organ/' + id,
      spec.source,
      {
        viewer: '#/organ/' + id,
        model: id,
        aliases: spec.terms,
        subtitle: spec.subtitle,
        parts: [],
        study: true,
        frameCount: m.frameCount,
        signalCount: series.length,
        defaultSignal: spec.metric,
        defaultFrame: spec.start,
        layers: spec.layers,
        defaultLayers: spec.defaults,
        sites: m.points,
        caveat: [m.method, m.measurement, ...(m.limits || [])].filter(Boolean).join(' '),
        timing,
        signalLookup: 'Use atlas_signals to list channels or read a metric by ID.',
        ...(spec.biomechanics
          ? {
              markerRmsMm: m.checks.markerRmsMm,
              bodies: m.bodies.length,
              joints: m.joints.length,
              paths: m.muscles.length,
            }
          : {}),
        ...(spec.recorded
          ? {
              participant: m.person,
              trial: m.trial,
              ...(spec.parent ? { mainStudy: 'organ:' + spec.parent } : {}),
              measuredData: 'Bone poses and bone surfaces. All listed signals were calculated from them.',
            }
          : {}),
        ...(id === 'cmr-flow' ? { warning: m.method + ' ' + m.measurement } : {}),
        ...(spec.diagram
          ? { schematic: true, flashes: m.flashes, paper: m.paper, areaDefinition: m.areaDefinition }
          : {}),
        ...(spec.video
          ? {
              captureFps: m.captureFps,
              playbackFps: m.fps,
              roi: m.roi,
              disclosure: m.disclosure,
              observations: m.observations,
              sourceFirstFrame: m.sourceFirstFrame ?? m.firstFrame,
            }
          : {}),
      },
    ),
  );
}
// The organ pages. A view that shows an earlier study keeps the status of that study.
const known = new Map(data.map((r) => [r.id, r]));
for (const v of allViews) {
  const shown = v.route && known.get(v.route.split('?')[0].replace('/', ':'));
  const paper = { bend: 'bend', findings: 'painless', tones: 'greenwood' }[v.kind];
  // The eye is a drawn model on every view that does not lead to another study.
  const drawn = v.organ === 'eye' && !shown;
  // The dissection by layers has no record of its own. Its model is drawn by Z-Anatomy.
  const layers = v.route?.startsWith('lab/');
  const credit = shown ? shown.source : layers ? 'z-anatomy' : paper ? { name: papers[paper][0], url: 'https://doi.org/' + papers[paper][1], license: 'Numbers cited with their source' } : v.credit?.[0];
  data.push(
    record(
      'page:' + v.key,
      organs[v.organ].title + ' · ' + v.title,
      'page',
      shown ? shown.status : v.kind === 'gap' ? 'unresolved' : layers || v.kind === 'tones' || (drawn && !['quiz', 'ladder'].includes(v.kind)) ? 'model' : paper ? 'reference' : credit && v.kind !== 'quiz' ? 'measured' : 'draft',
      'explore/' + v.key,
      ...[credit || { name: 'Human Atlas contributors', url: 'https://github.com/bokhodir3263-droid/Human_Atlas', license: 'CC BY 4.0' }],
      {
        organ: v.organ,
        section: v.part,
        about: v.about,
        ...(pageFacts(v).length ? { statements: pageFacts(v).map(([text, source]) => ({ text, sources: [source].flat().map((k) => ({ name: papers[k][0], url: papers[k][1].startsWith('http') ? papers[k][1] : 'https://doi.org/' + papers[k][1] })) })) } : {}),
        aliases: [...(viewTerms[v.key] || []), v.kind === 'quiz' ? 'practice question quiz' : '', v.kind === 'ladder' ? 'scales zoom steps' : ''].filter(Boolean),
        links: [...(shown ? [shown.id] : []), ...(v.steps || []).map((s) => s.route?.split('?')[0].replace('molecule/', 'pdb:')).filter((id) => known.has(id))],
        ...(v.steps ? { steps: v.steps.map((s) => ({ size: s.size, title: s.title, note: s.note })), missing: v.gap } : {}),
        caveat:
          v.kind === 'rhythm'
            ? 'The ECG recordings are measured. The path of the signal beside them is a drawing. No expert has reviewed the page.'
            : v.kind === 'bend'
              ? 'The numbers are published averages of groups. The model beside them is a drawing that turns the bones of one patient by these averages.'
              : v.kind === 'gaze'
                ? 'The directions are published main actions for an eye that looks straight ahead. The movement and its size of 25° are drawn. Nothing was recorded.'
              : layers
                ? 'A drawn model. It is not a scan and does not show how people differ.'
              : drawn && v.kind !== 'ladder'
                ? 'A drawn model of one left eye. Its artists changed the size and place of the muscles and the optic nerve. It is not a scan and does not show how eyes differ.'
              : v.kind === 'tones'
                ? 'The places are computed with a published formula for the average human ear. Nothing was recorded in one ear.'
                : 'Short texts were written for the atlas. An expert review is recorded in data/catalog/reviews.json when there is one.',
      },
    ),
  );
}
pack('signals', signals);
save('scan-probe.mjs', fs.readFileSync(root + 'app/js/scan-probe.mjs'));
save('motion-records.mjs', fs.readFileSync(root + 'app/js/motion-records.mjs'));
pack('atlas', {
  gaps: catalog('gaps'),
  sources,
  records: [...data, ...drawings],
  references,
  review: { levels: review.levels, method: review.method, checked: review.checked },
  regional: regional.counts,
});
pack('assets', assetIndex(false));
packApart('assets', assetIndex(true));
for (const f of ['draco_wasm_wrapper.js', 'draco_decoder.wasm'])
  save('vendor/draco/' + f, fs.readFileSync(root + 'app/vendor/three/draco/' + f));
for (const f of ['three.module.min.js', 'LICENSE', 'addons/controls/OrbitControls.js', 'addons/loaders/GLTFLoader.js', 'addons/utils/BufferGeometryUtils.js'])
  save('vendor/three/' + f, fs.readFileSync(root + 'app/vendor/three/' + f));
save('reference-rows.mjs', fs.readFileSync(root + 'app/js/reference-rows.mjs'));
const version = json('plugins/human-atlas/.codex-plugin/plugin.json').version;
save(
  'index/manifest.json',
  JSON.stringify({ version, release: references.release, sha256: out }, null, 2) + '\n',
);
save('share-alike/manifest.json', JSON.stringify({ version, sha256: apart }, null, 2) + '\n');
console.log(
  check ? 'Verified' : 'Built',
  data.length + drawings.length + teaching.length + anatomy.length + bp.length + references.rowCount,
  'indexed entries',
);
