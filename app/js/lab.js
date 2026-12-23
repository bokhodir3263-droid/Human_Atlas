import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { el } from './ui.js';
import { local } from './reference.js';
import { detailsButton, settleDetails } from './shell.js';
const colors = {
  bones: '#e7d3b0',
  ligaments: '#8cc2b9',
  muscles: '#c9624e',
  nerves: '#ffcf56',
  arteries: '#ed444a',
  veins: '#4699d3',
  lymphatics: '#79be81',
  organs: '#c18eaf',
};
const regions = {
  'left-foot': 'Left foot',
  'right-foot': 'Right foot',
  'left-hand': 'Left hand',
  'right-hand': 'Right hand',
  'head-neck': 'Head & neck',
  brain: 'Brain',
  thorax: 'Thorax',
  'back-spine': 'Back & spine',
  'abdomen-pelvis': 'Abdomen & pelvis',
  'pelvis-perineum': 'Pelvis & perineum',
  'upper-limb': 'Left upper limb',
  'right-upper-limb': 'Right upper limb',
  'lower-limbs': 'Lower limbs',
};
const group = (name, ...children) => el('div', { class: name }, ...children);
const button = (text, onclick, opts = {}) => el('button', { text, onclick, ...opts });
const link = (text, href) => el('a', { text, href });
const unit = new THREE.Vector3();
function forRegion(structures, region) {
  const pair = ['right-foot', 'right-hand'].includes(region);
  const from = pair ? region.replace('right', 'left') : region;
  const names = new Set(structures.filter((r) => r.regions.includes(from)).map((r) => r.baseName));
  return structures.filter(
    (r) =>
      (pair
        ? r.side === 'right' && r.sideStatus !== 'disputed' && names.has(r.baseName)
        : r.regions.includes(from)) ||
      (region.endsWith('foot') && r.originalName === 'Calcaneal tendon.' + region[0]),
  );
}
export async function lab(page, parts, signal) {
  const [manifest, review] = await Promise.all([
    fetch(new URL('../vendor/regional/source/src/data/generated/body-manifest.json', import.meta.url)).then((r) =>
      r.json(),
    ),
    local('catalog/evidence'),
  ]);
  if (signal.aborted) return;
  const region = Object.hasOwn(regions, parts[1]) ? parts[1] : 'left-foot',
    foot = region.endsWith('foot');
  const entries = forRegion(manifest.structures, region),
    indexed = new Map(entries.map((s) => [s.originalName, s]));
  const select = el(
    'select',
    { 'aria-label': 'Anatomical region', onchange: (e) => (location.hash = '#/lab/' + e.target.value) },
    ...Object.entries(regions).map(([value, text]) => el('option', { value, text })),
  );
  select.value = region;
  const rail = el('aside', { class: 'page-side lab-rail' }),
    inspector = el('aside', { class: 'lab-info', id: 'lab-info' }),
    list = group('lab-list'),
    layers = group('lab-layers');
  const search = el('input', { type: 'search', placeholder: 'Find a part…', 'aria-label': 'Search this region' });
  const status = el('output', { 'aria-live': 'polite', text: 'Reading model…' }),
    draw = group('lab-render'),
    tip = el('span', { class: 'lab-caption' });
  const viewer = group('lab-view', draw),
    toolbar = group('tray lab-tools');
  const grid = group('lab-grid', rail, viewer, inspector);
  const title = el(
    'div',
    { class: 'lab-title' },
    select,
    el('small', { text: entries.length + ' parts of one reference model. Turn layers off to see deeper.' }),
  );
  const name = el('div', { class: 'stage-title' }, el('h1', { text: regions[region] }), tip);
  const credit = el('a', {
    text: 'Z-Anatomy · CC BY-SA 4.0 ↗',
    href: 'https://github.com/Z-Anatomy/Models-of-human-anatomy/tree/4a317a3b751835be3f4dcbc5550d3b7cd2cb8e97',
    target: '_blank',
    rel: 'noopener',
  });
  page.append(grid);
  rail.append(title, layers, search, list);
  viewer.append(name, detailsButton(inspector), toolbar);
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(32, 1, 0.0001, 40);
  let renderer,
    controls,
    raf = 0,
    loaded = 0,
    failures = 0;
  const meshes = new Map(),
    active = new Set(entries.map((x) => x.layer));
  let selected = indexed.get(parts[2]) || null,
    isolated = false,
    ghost = false,
    framed = false;
  const caption = () => {
    status.textContent = failures
      ? failures + ' layer files unavailable'
      : loaded === entries.length
        ? loaded + ' parts loaded'
        : loaded + ' / ' + entries.length + ' parts';
    status.dataset.ready = String(loaded === entries.length);
  };
  function paint() {
    if (!renderer || signal.aborted || raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      renderer.render(scene, camera);
    });
  }
  function fit(pose) {
    if (!controls || !meshes.size) return;
    const box = new THREE.Box3();
    for (const [id, m] of meshes)
      if (m.visible && (pose !== 'focus' || id === selected?.originalName)) box.expandByObject(m, true);
    if (box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3()),
      size = box.getSize(new THREE.Vector3());
    const dir =
      pose === 'sole'
        ? [0, -1, 0.0001]
        : pose === 'top'
          ? [0, 1, 0.0001]
          : pose === 'side'
            ? [1, 0, 0]
            : pose === 'front'
              ? [0, 0, 1]
              : pose === 'focus'
                ? camera.position.clone().sub(controls.target).toArray()
                : foot
                  ? [region === 'left-foot' ? 0.55 : -0.55, -1, 0.25]
                  : [0.25, 0.12, 1];
    camera.up.set(0, 1, 0);
    if (pose === 'sole' || pose === 'top' || (foot && pose === 'home')) camera.up.set(0, 0, 1);
    const radius = Math.max(0.001, size.length() / 2);
    const distance = (radius * 1.08) / (Math.sin((camera.fov * Math.PI) / 360) * Math.min(1, camera.aspect));
    camera.position.copy(center).addScaledVector(unit.fromArray(dir).normalize(), distance);
    camera.near = Math.max(0.00001, radius / 1000);
    camera.far = Math.max(30, distance * 10);
    camera.updateProjectionMatrix();
    controls.target.copy(center);
    controls.minDistance = radius * 0.03;
    controls.maxDistance = Math.max(5, distance * 5);
    controls.update();
    paint();
    framed = true;
  }
  function update() {
    for (const [id, m] of meshes) {
      const hit = selected?.originalName === id;
      m.visible = isolated ? hit : active.has(indexed.get(id).layer);
      const faded = ghost && !hit && !!selected;
      m.material.opacity = faded ? 0.12 : 1;
      m.material.transparent = faded;
      m.material.depthWrite = !faded;
      m.material.color.set(hit ? '#fff1a8' : colors[indexed.get(id).layer]);
      m.material.emissive.set(hit ? '#804813' : '#000000');
    }
    for (const b of layers.children) b.setAttribute('aria-pressed', String(!isolated && active.has(b.value)));
    for (const b of list.children) b.setAttribute('aria-pressed', String(b.value === selected?.originalName));
    tip.textContent = isolated
      ? 'Only the picked part is shown'
      : ghost && selected
        ? 'Surroundings faded'
        : 'Drag to orbit · pinch or scroll to zoom';
    paint();
  }
  function choose(r, viaList = false) {
    selected = r;
    isolated = false;
    ghost = false;
    if (r) active.add(r.layer);
    history.replaceState(null, '', '#/lab/' + region + (r ? '/' + encodeURIComponent(r.originalName) : ''));
    info();
    update();
    settleDetails(r);
    if (viaList && r && matchMedia('(max-width: 920px)').matches) viewer.scrollIntoView({ block: 'start' });
  }
  function info() {
    const r = selected,
      claims = foot
        ? review.claims.filter((c) => c.part && (!r || c.part.replace(/\.l$/, '') === r.baseName))
        : [];
    inspector.replaceChildren(
      el('h2', { text: r?.baseName.includes('?') ? 'Unidentified mesh' : r?.baseName || 'No part selected' }),
      ...(r
        ? [
            el('small', {
              class: 'ref-kicker',
              text: r.layer + ' · ' + (r.sideStatus === 'disputed' ? 'side disputed' : r.side),
            }),
          ]
        : []),
    );
    if (r) {
      const actions = group(
        'lab-actions',
        button(isolated ? 'Show all' : 'Show only this', () => {
          isolated = !isolated;
          ghost = false;
          update();
          fit('home');
          info();
        }),
        button(ghost ? 'Solid' : 'Fade others', () => {
          ghost = !ghost;
          isolated = false;
          update();
          info();
        }),
        button('Focus', () => fit('focus')),
        button('Clear', () => {
          choose(null);
          fit('home');
        }),
      );
      inspector.append(
        actions,
        group(
          'ref-links',
          link('Regional viewer ↗', '#/anatomy/part/' + encodeURIComponent(r.originalName)),
          r.baseName.includes('?')
            ? el('span', {
                text: 'The source calls this part “' + r.originalName + '”. Its identity is unresolved.',
              })
            : link(
                'Find in reference tables ↗',
                '#/reference/all/' + encodeURIComponent(r.baseName.replace(/ muscle$/, '')),
              ),
        ),
      );
    } else
      inspector.append(
        el('p', { text: 'Select a part on the model or in the list to isolate it, fade the rest or look it up.' }),
      );
    if (r?.sideStatus === 'paired')
      inspector.append(el('p', { text: 'Side inferred from its paired name and geometric position.' }));
    if (foot) {
      inspector.append(group('ref-links', link('Feet in CT · different donor ↗', '#/sections/F/feet')));
      if (!r || !claims.length)
        inspector.append(
          el('p', { text: 'No separate heel fat pad or validated load simulation in this model.' }),
        );
    }
    for (const c of claims.slice(0, r ? 3 : 2))
      inspector.append(
        el(
          'a',
          { class: 'lab-claim', href: '#/reference/checks/' + c.id },
          el('span', { class: 'ref-status ' + c.status, text: review.levels[c.status] }),
          el('b', { text: c.title + ' ↗' }),
        ),
      );
    if (!r && foot) inspector.append(link('See all evidence checks ↗', '#/reference/checks'));
    inspector.append(
      el('p', {
        class: 'lab-note',
        text:
          'Regional selection from Musi · GPL-3.0+. ' +
          (region === 'right-foot' || region === 'right-hand'
            ? 'Right-side parts matched by exact names to the left group. '
            : '') +
          (foot ? 'Calcaneal tendon added from the same model. ' : '') +
          'Colors distinguish file layers. Grouped structures count as one part.',
      }),
      credit,
    );
  }
  const duplicates = new Set(
    entries.filter((x, i) => entries.findIndex((y) => y.baseName === x.baseName) !== i).map((x) => x.baseName),
  );
  const rows = entries.slice().sort((a, b) => a.baseName.localeCompare(b.baseName));
  function filter() {
    const q = search.value.toLowerCase();
    const hits = rows.filter((r) => (r.baseName + ' ' + r.layer + ' ' + r.side).toLowerCase().includes(q));
    list.replaceChildren(
      ...hits.map((r) =>
        button(
          (r.baseName.includes('?') ? 'Unidentified mesh' : r.baseName) +
            (r.sideStatus === 'disputed'
              ? ' · side disputed (' + r.originalName.slice(-2) + ')'
              : duplicates.has(r.baseName)
                ? ' · ' + r.side
                : ''),
          () => choose(r, true),
          { value: r.originalName, 'aria-pressed': String(selected === r), style: '--dot:' + colors[r.layer] },
        ),
      ),
    );
    if (!hits.length) list.textContent = 'No matching part in this region.';
  }
  search.oninput = filter;
  for (const [layer, color] of Object.entries(colors)) {
    const n = rows.filter((r) => r.layer === layer).length;
    if (n)
      layers.append(
        button(
          layer + ' ' + n,
          () => {
            if (isolated) {
              isolated = false;
              active.clear();
            }
            if (active.has(layer)) active.delete(layer);
            else active.add(layer);
            if (selected && !active.has(selected.layer)) choose(null);

            update();
            if (!active.size) tip.textContent = 'All layers hidden · choose a layer';
          },
          { value: layer, style: '--dot:' + color },
        ),
      );
  }
  toolbar.append(
    button('Reset', () => {
      entries.forEach((x) => active.add(x.layer));
      choose(null);
      fit('home');
    }),
    button(foot ? 'Sole' : 'Front', () => fit(foot ? 'sole' : 'front')),
    button('Side', () => fit('side')),
    button('Top', () => fit('top')),
    status,
  );
  settleDetails(selected);
  filter();
  info();
  update();
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    status.textContent = '3D unavailable · browse the part list';
    return;
  }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  draw.append(renderer.domElement);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.addEventListener('change', paint);
  scene.add(new THREE.HemisphereLight(0xfff9ea, 0xb3cce6, 1.35), camera);
  const key = new THREE.DirectionalLight(0xffefdc, 2.25);
  key.position.set(3, 5, 4);
  const edge = new THREE.DirectionalLight(0xade1ff, 1.75);
  edge.position.set(-4, 0, -2);
  camera.add(key, edge);
  const resize = new ResizeObserver(() => {
    const w = draw.clientWidth,
      h = draw.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!framed && meshes.size) fit('home');
    paint();
  });
  resize.observe(draw);
  const ray = new THREE.Raycaster();
  let origin;
  draw.onpointerdown = (e) => (origin = [e.clientX, e.clientY]);
  draw.onpointerup = (e) => {
    if (!origin || Math.hypot(e.clientX - origin[0], e.clientY - origin[1]) > 5) return;
    const b = draw.getBoundingClientRect();
    ray.setFromCamera(
      { x: (2 * (e.clientX - b.x)) / b.width - 1, y: 1 - (2 * (e.clientY - b.y)) / b.height },
      camera,
    );
    const hit = ray.intersectObjects(
      [...meshes.values()].filter((m) => m.visible),
      false,
    )[0];
    if (hit) choose(indexed.get(hit.object.userData.originalName));
  };
  const draco = new DRACOLoader()
    .setDecoderPath(new URL('../vendor/three/draco/', import.meta.url).href)
    .setWorkerLimit(2);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  // Each atlas file has a flat scene. Request only the exact original names in the chosen region.
  loader.register((parser) => ({
    name: 'atlasSubset',
    beforeRoot() {
      for (const s of parser.json.scenes)
        s.nodes = s.nodes.filter((i) => indexed.has(parser.json.nodes[i].extras?.originalName));
    },
  }));
  const dispose = (m) => {
    m.geometry.dispose();
    m.material.dispose();
  };
  signal.addEventListener(
    'abort',
    () => {
      resize.disconnect();
      cancelAnimationFrame(raf);
      controls.dispose();
      for (const m of meshes.values()) dispose(m);
      renderer.dispose();
      renderer.forceContextLoss();
    },
    { once: true },
  );
  const queue = [...new Set(entries.map((x) => x.tier + '/' + x.layer))].sort(
    (a, b) => Number(b.endsWith('bones')) - Number(a.endsWith('bones')),
  );
  async function worker() {
    while (queue.length && !signal.aborted) {
      const path = queue.shift();
      try {
        const gltf = await loader.loadAsync(
          new URL('../../data/body/z-anatomy/' + path + '.glb', import.meta.url).href,
        );
        for (const m of [...gltf.scene.children]) {
          const r = indexed.get(m.userData.originalName);
          if (signal.aborted || !r) {
            dispose(m);
            continue;
          }
          if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals();
          m.material.dispose();
          m.material = new THREE.MeshStandardMaterial({
            color: colors[r.layer],
            roughness: 0.72,
            side: THREE.DoubleSide,
          });
          meshes.set(r.originalName, m);
          scene.add(m);
          loaded++;
        }
        if (signal.aborted) return;
        if (path.endsWith('/bones') || !framed) fit('home');
        update();
        caption();
      } catch (e) {
        failures++;
        caption();
        console.warn('Layer unavailable', path, e.message);
      }
    }
  }
  await Promise.all([worker(), worker()]);
  draco.dispose();
  if (!signal.aborted) {
    if (!framed || !foot) fit('home');
    caption();
  }
}
