// One set of IDs and source-defined subtrees for the viewer and the offline agent snapshot.
// Search and the 3D view share catalog promises. A failed request may be retried.
// Only metadata is shared. Meshes and label volumes belong to one viewer session.
import { steadyFetch } from './steady-fetch.mjs';
const catalogs = new Map();
export function organCatalog(name) {
  if (!catalogs.has(name))
    catalogs.set(
      name,
      steadyFetch(new URL('../../data/catalog/' + name + '.json', import.meta.url))
        .then((response) => {
          if (!response.ok) throw Error('Unavailable ' + name + ' catalog');
          return response.json();
        })
        .catch((error) => {
          catalogs.delete(name);
          throw error;
        }),
    );
  return catalogs.get(name);
}

export const bodyModels = { female: 'HRA female', male: 'HRA male', bp3d: 'BodyParts3D' };
export function bodyIndex(model, body) {
  const entries = new Map();
  for (const [key, n] of Object.entries(body.nodes)) {
    const title = n.l || key.replace(/^(VH|Allen|NIH)_[MF]_/i, '').replaceAll('_', ' ');
    entries.set(key, {
      id: 'body:' + model + ':' + key,
      key,
      parent: n.p ? 'body:' + model + ':' + n.p : null,
      model,
      title,
      subtitle: bodyModels[model],
      route: '#/organ/' + model + '/' + encodeURIComponent(key),
      parts: [],
    });
  }
  for (const [key, n] of Object.entries(body.nodes)) {
    if (!n.m) continue;
    const part = entries.get(key);
    let top = key;
    while (body.nodes[top].p && body.nodes[top].p !== body.root) top = body.nodes[top].p;
    const system = body.systems.find((s) => s.node === top);
    if (!system) throw Error('No model file for ' + key);
    const item = {
      key,
      title: part.title,
      id: part.id,
      asset: system.file,
      layer: system.id,
      triangles: n.t,
      ontology: n.o,
    };
    for (let ancestor = key; ancestor; ancestor = body.nodes[ancestor].p)
      entries.get(ancestor).parts.push(item);
  }
  return entries;
}

export const regionalItem = ([key, name, side]) => ({
  id: 'part:' + key,
  key,
  model: 'z',
  subtitle: 'Z-Anatomy',
  title:
    (name.includes('?') ? 'Unidentified mesh' : name) +
    (side === 'midline' ? '' : side === 'disputed' ? ' · side disputed' : ' · ' + side),
  route: '#/organ/z/' + encodeURIComponent(key),
});

export const studyCatalogs = [
  'specimens',
  'respiration',
  'eye',
  'cine-heart',
  'breath-images',
  'ct-atlas',
  'brain-mri',
  'assemblies',
];
export const studyAliases = {
  'brain-mri': [
    'brain scan',
    '3T MRI',
    'brain MRI',
    'brain labels',
    'cortical regions',
    'FreeSurfer',
    'Destrieux',
    'CHUV',
    'hippocampus',
  ],
  'ct-atlas': [
    'torso CT',
    'trunk',
    'segmentation',
    'TotalSegmentator',
    'body CT',
    'abdominal organs',
    'pelvis',
    'spine',
    'thorax',
    'CT atlas',
  ],
  'cine-heart': [
    'gated heart MRI',
    'left atrial cavity',
    'cine MRI',
    'beating heart',
    'atrial motion',
    'atrial volume',
  ],
  'ct-breath': ['chest CT', 'lung cancer', 'thorax', 'respiration', 'moving lungs', '4D-Lung', '4D CT'],
  beat: ['heartbeat', 'cardiac cycle', 'beating heart', 'heart motion'],
  breath: ['breathing', 'inhale', 'exhale', 'respiration', '4D MRI', 'lung motion'],
  eye: ['vision', 'accommodation', 'iris', 'optics', 'pupil', 'focus', 'light rays'],
};
export function specimenItems(catalog) {
  const items = [];
  for (const model of catalog.models) {
    const base = { ...model, model: model.id, id: 'organ:' + model.id, route: '#/organ/' + model.id };
    base.parts = (model.frames?.[0] || model).parts.map((p) => ({ ...p, id: base.id + ':' + p.key }));
    items.push(base);
    const groups = new Map();
    // Reader categories partition only this scan's labels. No cross-donor joins.
    if ((model.sections && model.grid) || model.assembly) {
      const icons = {
        'Abdominal and pelvic organs': 'organs',
        'Chest and neck': 'lung',
        'Spine and cord': 'skeleton',
        'Heart and vessels': 'organ',
        'Limbs and girdles': 'bone',
        Muscles: 'muscles',
        'Ribs and sternum': 'torso',
        'Left cortex': 'brain',
        'Right cortex': 'brain',
        'Deep structures': 'layers',
        'White matter': 'track',
        'Cerebellum and brainstem': 'nerves',
        'Ventricles and fluid': 'flow',
        'Other labels': 'inspect',
      };
      for (const p of base.parts) {
        if (!groups.has(p.group)) {
          const key = 'group-' + p.group.toLowerCase().replaceAll(' ', '-');
          const group = {
            ...base,
            id: base.id + ':' + key,
            title: p.group,
            key,
            icon: model.branches?.find((b) => b.group === p.group)?.icon || icons[p.group],
            parts: [],
            route: base.route + '/' + key,
            parent: base.id,
            groupingOnly: true,
          };
          groups.set(p.group, group);
          items.push(group);
        }
        groups.get(p.group).parts.push(p);
      }
    }
    if (base.parts.length > 1)
      for (const p of base.parts)
        items.push({
          ...base,
          id: p.id,
          title: p.title,
          key: p.key,
          ...(model.assembly ? { icon: 'camera' } : {}),
          route: base.route + '/' + p.key,
          parts: [p],
          parent: groups.get(p.group)?.id ?? base.id,
        });
  }
  return items;
}

// State what a model holds inside before anyone cuts or separates it. The answer
// follows from the source files only. It makes no claim about missing anatomy.
export function interiorOf(item) {
  const n = item.parts?.length || 0;
  if (item.source === 'sio')
    return {
      kind: 'photographed',
      text: 'Photographed inside',
      detail:
        'Cryosection color is stored for every labeled voxel, so any cut shows the recorded tissue.' +
        (n < 2 ? ' The source has one label here. It names no separate inner parts.' : ''),
      cut: 'Show the recorded tissue on a cut',
    };
  if (item.sections && item.grid)
    return {
      kind: 'scanned',
      text: 'Scanned inside',
      detail: 'Scan intensity is stored for the labeled voxels, so a cut shows recorded gray values.',
      cut: 'Show the recorded scan on a cut',
    };
  if (item.model === 'beat')
    return {
      kind: 'labels',
      text: 'Labels inside',
      detail: 'A cut shows full-grid CT labels. Scan intensity is not available.',
      cut: 'Show the CT labels on a cut',
    };
  return {
    kind: n > 1 ? 'parts' : 'surface',
    text: n > 1 ? 'Separable parts' : 'Surface only',
    detail:
      n > 1
        ? 'Each part is an outer surface. A cut fills closed outlines with a flat color. No tissue is recorded inside.'
        : 'One outer surface. A cut fills closed outlines with a flat color. No tissue is recorded inside.',
    cut: 'Cut the surface. No tissue is recorded inside',
  };
}

// The regional files use the same reference frame. Each part appears once,
// under the first region assigned in the manifest. This is a filing order,
// not a new anatomical part-of assertion. Preserve all regions in the index.
export function regionalTree(manifest, parts) {
  const byName = new Map(manifest.structures.map((m) => [m.originalName, m]));
  const entries = new Map();
  const groups = new Map();
  // The manifest names three regions by two words without “and”.
  const joined = { 'head-neck': 'Head and neck', 'back-spine': 'Back and spine', 'abdomen-pelvis': 'Abdomen and pelvis' };
  const pretty = (s) => joined[s] || s.replaceAll('-', ' ').replace(/^./, (c) => c.toUpperCase());
  function branch(key, title, parent) {
    if (!groups.has(key))
      groups.set(key, {
        key,
        title,
        model: 'z',
        subtitle: 'Z-Anatomy',
        id: 'z:' + key,
        parent: parent?.id,
        route: '#/organ/regional/' + key,
        parts: [],
        method:
          'Grouped by layer and first listed region from the regional manifest, then by organ labels where available. This is a browsing order. Side assignments can be inferred. Disputed sides and unidentified surfaces are marked.',
      });
    return groups.get(key);
  }
  // Label-based browse sets within the supplied layer/region. They do not
  // transfer geometry from HRA or claim complete organs, ducts or blood flow.
  const sets = [
    [
      'heart',
      'Heart',
      /^(Left|Right) (atrium|ventricle)$|papillary muscle of .*ventricle|leaflet of (.*atrioventricular|pulmonary) valve|artery of heart/i,
    ],
    ['left-lung', 'Left lung and bronchi', /of left lung|^Left .*bronchus/i],
    [
      'right-lung',
      'Right lung and bronchi',
      /of right lung|^Right .*bronchus|^(Intermediate|Middle lobar) bronchus.r$/i,
    ],
    ['liver', 'Liver', /\bliver\b/i],
    ['pancreas', 'Pancreas and ducts', /pancreas|pancreatic duct/i],
    ['stomach', 'Stomach', /stomach/i],
    ['colon', 'Colon', /\bcolon$/i],
    ['parotid', 'Parotid glands and ducts', /parotid/i],
    ['parathyroid', 'Parathyroid glands', /parathyroid/i],
    ['submandibular', 'Submandibular glands and ducts', /submandibular/i],
    ['pharynx', 'Pharynx', /pharynx$/i],
  ];
  const root = branch('all', 'Whole body');
  for (const record of parts) {
    const item = regionalItem(record),
      m = byName.get(item.key);
    const region = m.regions[0] || 'unassigned';
    const layer = branch(m.layer, pretty(m.layer), root);
    const local = branch(m.layer + '-' + region, pretty(region), layer);
    const match = m.layer === 'organs' && sets.find(([, , pattern]) => pattern.test(item.key));
    const parent = match ? branch(local.key + '-' + match[0], match[1], local) : local;
    const part = {
      key: item.key,
      title: item.title,
      id: item.id,
      asset: 'body/z-anatomy/' + m.tier + '/' + m.layer + '.glb',
      layer: m.layer,
    };
    for (const row of new Set([root, layer, local, parent])) row.parts.push(part);
    item.parts = [part];
    item.parent = parent.id;
    item.method =
      'Filtered regional surface. ' +
      (m.sideStatus === 'disputed'
        ? 'Side disputed.'
        : m.sideStatus === 'paired'
          ? 'Side inferred from paired name and coordinates.'
          : '');
    entries.set(item.id, item);
  }
  return [...groups.values(), ...entries.values()];
}

// A few HRA group nodes also own a mesh. Give that surface an independent
// action target while preserving the group ID for the entire branch.
export function modelTree(items, item) {
  const children = new Map();
  for (const entry of items)
    if (entry.parent) {
      if (!children.has(entry.parent)) children.set(entry.parent, []);
      children.get(entry.parent).push(entry);
    }
  const nodes = new Map(),
    keys = new Map(),
    leaves = new Map();
  const order = new Map(item.parts.map((p, i) => [p.key, i]));
  function visit(entry, parent, own = false) {
    const kids = own ? [] : children.get(entry.id) || [];
    const id = own ? 'surface:' + entry.id : entry.id;
    const parts = own ? [entry.parts.find((p) => p.id === entry.id)] : entry.parts;
    const indices = parts.map((p) => order.get(p.key));
    if (indices.some((i) => i == null)) throw Error('Mismatched atlas branch');
    const node = {
      id,
      key: kids.length ? id : parts[0].key,
      title: entry.title + (own ? ' · surface' : ''),
      entry,
      parent,
      indices,
      children: [],
    };
    nodes.set(id, node);
    keys.set(node.key, node);
    if (kids.length && parts.some((p) => p.id === entry.id)) node.children.push(visit(entry, node, true));
    for (const k of kids) node.children.push(visit(k, node));
    if (!kids.length) leaves.set(node.key, node);
    return node;
  }
  const root = visit(item, null);
  if (leaves.size !== item.parts.length) throw Error('Incomplete model tree');
  return { root, nodes, keys, leaves };
}
