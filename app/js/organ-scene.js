import { steadyFetch } from './steady-fetch.mjs';
import { probeGrid } from './scan-probe.mjs';
import * as T from 'three';
import { probes } from './organ-landmarks.js';
import { contours } from './contour-sections.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { phone } from './shell.js';
import { keepSharp } from './sharp.js';
import { specimenTextures, prefetchSpecimen } from './specimen-textures.js';

// Display colours distinguish neighbouring surfaces. They are not tissue measurements.
const palette = [
  '#cf6556',
  '#6386a7',
  '#ec977d',
  '#89b5c3',
  '#e6b583',
  '#af7d9e',
  '#84bcab',
  '#dcc587',
  '#be8470',
  '#83c0d5',
];
export const color = (i) => palette[i % palette.length];
const layerColors = {
  bones: '#ebdcc3',
  ligaments: '#b9c9cc',
  muscles: '#b85446',
  arteries: '#d63536',
  veins: '#4377ba',
  nerves: '#f6bb52',
  lymphatics: '#58ad82',
  organs: '#bd7661',
  skeletal: '#ebdcc3',
  alimentary: '#d18a65',
  muscular: '#b85446',
  respiratory: '#da8680',
  nervous: '#e7b768',
  cardiovascular: '#c94230',
  urinary: '#bf774b',
  genital: '#ce817b',
  circulatory: '#c94230',
  integumentary: '#d5a78b',
  digestive: '#d18a65',
};
export function partColor(item, i) {
  const key = item.parts[i].key;
  if (item.model === 'eye')
    return { 'eye-iris': '#629e8a', 'eye-cornea': '#bce0f7', 'eye-lens': '#9bd3e5', 'eye-retina': '#ac5551' }[
      key
    ];
  if (item.model === 'breath') return key === 'breath-left' ? '#ce7975' : '#b65c5f';
  if (item.model === 'beat')
    return ['#cc493f', '#4e82ad', '#e89276', '#8bbec9', '#9c4241'][Number(key.at(-1)) - 1];
  const layer = item.parts[i].layer?.split('-')[0];
  return ((item.model === 'z' || item.parts.length > 80) && layerColors[layer]) || color(i);
}
const dataURL = new URL('../../data/', import.meta.url);
const vec = () => new T.Vector3();

// Pack the *actual* boxes, without rescaling any part. At full separation the front
// projection has distinct rows. At zero every vertex is back in the source frame.
function spreadTargets(meshes) {
  const rects = meshes.map((m) => ({
    m,
    size: m.geometry.boundingBox.getSize(vec()),
    center: m.geometry.boundingBox.getCenter(vec()),
  }));
  const largest = Math.max(...rects.map((r) => r.size.length()));
  const gap = largest * 0.06;
  const width = Math.max(
    ...rects.map((r) => r.size.x),
    Math.sqrt(rects.reduce((a, r) => a + (r.size.x + gap) * (r.size.y + gap), 0)) * 1.2,
  );
  let x = 0,
    y = 0,
    height = 0,
    row = [];
  function finish() {
    for (const r of row)
      r.m.userData.delta = vec()
        .set(r.x - (x - gap) / 2, -y - height / 2, 0)
        .sub(r.center);
    y += height + gap;
    x = 0;
    height = 0;
    row = [];
  }
  for (const r of rects.sort((a, b) => b.size.y - a.size.y)) {
    if (row.length && x + r.size.x > width) finish();
    height = Math.max(height, r.size.y);
    r.x = x + r.size.x / 2;
    x += r.size.x + gap;
    row.push(r);
  }
  finish();
  const center = new T.Box3();
  for (const r of rects) center.union(r.m.geometry.boundingBox);
  const c = center.getCenter(vec());
  c.y += (y - gap) / 2;
  for (const r of rects) r.m.userData.delta.add(c);
}

export function organScene(canvas, item, signal, onPick, onOrbit, mark) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const sharp = keepSharp(renderer);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(32, 1, 0.0001, 50);
  camera.position.z = 1;
  scene.add(camera);
  scene.add(new T.HemisphereLight(0xfffbfb, 0x887989, 1.04));
  for (const [x, y, z, light, power] of [
    [-0.85, 1.1, 1, 0xfff5ec, 2.32],
    [1, 0.65, -0.6, 0xd5e6ff, 2.45],
    [0.9, -0.55, 0.5, 0xffd8c9, 0.6],
  ]) {
    const l = new T.DirectionalLight(light, power);
    l.position.set(x, y, z);
    camera.add(l);
  }
  const controls = new OrbitControls(camera, canvas);
  controls.minDistance = 0.0008;
  controls.maxDistance = 30;
  controls.enablePan = false;
  // Movement is a display transition only. Every reported pose, saved link and
  // measurement uses the final position. Reduced motion skips the transition.
  const still = () => document.body.dataset.still === 'true';
  controls.dampingFactor = 0.14;
  controls.addEventListener('start', () => {
    glide = null;
    // Damping draws every frame. Skip it where one frame already takes too long.
    controls.enableDamping = !still() && cost < 8;
    dragging = true;
    sharp.resume();
    redraw();
  });
  controls.addEventListener('end', () => {
    dragging = false;
    if (sharp.rest()) redraw();
  });
  let dragging = false;
  let iris;
  const frames = new Map(),
    draco = new DRACOLoader();
  draco.setDecoderPath(new URL('../vendor/three/draco/', import.meta.url).href);
  // Decode independent layer files side by side. Keep one core for the page.
  draco.setWorkerLimit(Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)));
  draco.preload();
  const dispose = (m) => {
    m.geometry.dispose();
    m.material.dispose();
  };
  let current,
    covered = false,
    raf = 0,
    down,
    clipping,
    spread = 0,
    active,
    visible,
    baseDistance,
    viewBox,
    fitBox,
    anchor,
    glide = null,
    parting = null,
    sweep = null,
    coasting = false,
    cost = 0, // Recent milliseconds of page time per drawn frame
    arriving = null;
  // Only label the unmodified front view. Cache the visibility check until
  // the viewport changes. A hidden or overlaid structure gets no callout.
  let pointCache, cursorPoint;
  const cursor = document.createElement('i');
  cursor.className = 'org-scan-target';
  cursor.hidden = true;
  cursor.setAttribute('aria-hidden', 'true');
  if (probeGrid(item)) canvas.parentElement.append(cursor);
  signal.addEventListener('abort', () => cursor.remove(), { once: true });
  function landmarks() {
    if (
      item.id !== 'z:all' ||
      innerWidth <= 1180 ||
      innerHeight <= 650 ||
      clipping ||
      spread ||
      glide ||
      parting ||
      coasting ||
      active.size ||
      visible.includes(false)
    )
      return null;
    const p = pose();
    if (p.yaw || p.pitch || p.zoom !== 100) return null;
    if (pointCache) return pointCache;
    pointCache = [];
    for (const key of probes) {
      const index = item.parts.findIndex((m) => m.key === key);
      if (index === -1) continue;
      const mesh = current[index],
        box = mesh.geometry.boundingBox;
      const range = box.getSize(vec());
      for (const [dx, dy] of [
        [0, 0],
        [-0.15, 0],
        [0.15, 0],
        [0, -0.2],
        [0, 0.2],
        [-0.3, 0],
        [0.3, 0],
        [0.3, 0.23],
        [-0.3, 0.23],
      ]) {
        const target = box
          .getCenter(vec())
          .add(vec().set(dx * range.x, dy * range.y, 0))
          .project(camera);
        ray.setFromCamera(target, camera);
        const hit = ray.intersectObjects(current, false)[0];
        if (hit?.object !== mesh) continue;
        pointCache.push({ key, title: item.parts[index].title, x: target.x, y: target.y });
        break;
      }
    }
    return pointCache;
  }
  function paint() {
    raf = 0;
    if (signal.aborted) return;
    if (!current) {
      if (arriving) {
        camera.near = Math.max(0.000005, camera.position.distanceTo(controls.target) * 0.008);
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
      }
      return;
    }
    const began = performance.now();
    if (dragging) sharp.frame(began);
    advance(began);
    const near = Math.max(0.000005, camera.position.distanceTo(controls.target) * 0.008);
    if (camera.near !== near) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    renderer.render(scene, camera);
    if (cursorPoint) {
      const p = cursorPoint.clone().project(camera);
      cursor.hidden = Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) > 1;
      cursor.style.left = canvas.offsetLeft + (0.5 + p.x / 2) * canvas.clientWidth + 'px';
      cursor.style.top = canvas.offsetTop + (0.5 - p.y / 2) * canvas.clientHeight + 'px';
    } else cursor.hidden = true;
    mark(
      anchor && !clipping && !spread ? anchor.clone().project(camera) : null,
      landmarks(),
      // Pixels per metre at the depth of the camera target. Separated parts have no common scale.
      spread
        ? 0
        : canvas.clientHeight /
            (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(controls.target)),
    );
    // Follow the quickest recent frame, so one slow frame while loading does not count.
    const took = performance.now() - began;
    cost = cost ? Math.min(took, cost * 1.05 + 0.1) : took;
  }
  const ease = (t) => 1 - (1 - t) ** 3;
  function place({ target, theta, phi, radius, lift: raised = lift }) {
    if (raised !== lift) aim(raised);
    controls.target.copy(target);
    camera.position.copy(target).add(vec().setFromSphericalCoords(radius, phi, theta));
    const damped = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = damped;
  }
  const spherical = () => new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  function setSpread(amount) {
    for (const m of current)
      if (amount && m.visible && m.userData.delta) m.position.copy(m.userData.delta).multiplyScalar(amount);
      else m.position.set(0, 0, 0);
  }
  // Advance display transitions. Each one ends exactly on its requested value.
  function advance(now) {
    if (glide) {
      const t = Math.min(1, (now - glide.start) / glide.ms),
        k = ease(t),
        { from, to } = glide;
      place({
        target: from.target.clone().lerp(to.target, k),
        theta: from.theta + (to.theta - from.theta) * k,
        phi: from.phi + (to.phi - from.phi) * k,
        radius: from.radius * (to.radius / from.radius) ** k,
        lift: from.lift + (to.lift - from.lift) * k,
      });
      if (t === 1) glide = null;
    } else if (controls.enableDamping) {
      const moving = controls.update();
      if (coasting && !moving) {
        coasting = false;
        onOrbit();
      }
    }
    if (parting) {
      const t = Math.min(1, (now - parting.start) / parting.ms);
      setSpread((parting.from + (parting.to - parting.from) * ease(t)) / 100);
      if (t === 1) parting = null;
    }
    if (sweep) {
      const t = Math.min(1, (now - sweep.start) / sweep.ms);
      clipping.constant = sweep.from + (sweep.to - sweep.from) * ease(t);
      section(sweep.settings, t < 1);
      if (t === 1) sweep = null;
    }
    if (glide || parting || sweep) redraw();
  }
  // Finish any transition before reporting, measuring or handing over control.
  function settle() {
    if (glide || parting || sweep) advance(Infinity);
    if (coasting) {
      controls.enableDamping = false;
      controls.update();
      coasting = false;
    }
  }
  function moveTo(to, instant) {
    const at = spherical();
    to.theta = at.theta + Math.atan2(Math.sin(to.theta - at.theta), Math.cos(to.theta - at.theta));
    if (instant || still() || covered) {
      glide = null;
      place(to);
    } else
      glide = {
        from: { target: controls.target.clone(), theta: at.theta, phi: at.phi, radius: at.radius, lift },
        to: { lift, ...to },
        start: performance.now(),
        ms: 420,
      };
    redraw();
  }
  const destination = () => {
    if (glide) return glide.to;
    const { theta, phi, radius } = spherical();
    return { target: controls.target.clone(), theta, phi, radius, lift };
  };
  function redraw() {
    if (!covered && !raf) raf = requestAnimationFrame(paint);
  }
  // The enlarged 2D panel occupies the entire stage. Continue updating the
  // cut and camera, but do not draw millions of occluded triangles on every
  // cursor move. A requested renderer report still performs an explicit paint.
  function cover(value) {
    if (covered === value) return;
    covered = value;
    canvas.style.visibility = value ? 'hidden' : '';
    if (value) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    } else redraw();
  }
  controls.addEventListener('change', redraw);
  controls.addEventListener('end', () => {
    coasting = controls.enableDamping;
    onOrbit();
    redraw();
  });
  const resize = new ResizeObserver(() => {
    const previous = baseDistance && destination().radius / baseDistance,
      was = close && { ...close, ratio: destination().radius / close.radius };
    resizeCanvas();
    if (current) fit(previous, true);
    // A part that was brought closer stays in the middle when the stage changes its size.
    if (current && was) zoomTo(was.indices, true, was.ratio);
  });
  // The ruler, and on phones the credit above it, lie along the lower edge. A model that would reach them
  // is drawn smaller and raised. Any other model stays in the middle.
  // On phones the title stands over the picture, and a broad model keeps clear of that too.
  let foot = 0,
    lift = 0;
  function aim(raised) {
    lift = raised;
    pointCache = null;
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1;
    camera.setViewOffset(w, h, 0, lift, w, h);
  }
  function resizeCanvas() {
    pointCache = null;
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1;
    foot = Math.min(h / 4, phone.matches ? 78 : 28);
    camera.aspect = w / h;
    aim(Math.min(lift, foot / 2));
    renderer.setSize(w, h, false);
  }
  resizeCanvas();
  resize.observe(canvas);
  const ray = new T.Raycaster();
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      down = [e.clientX, e.clientY];
    },
    { signal },
  );
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (!current || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(
        { x: (2 * (e.clientX - r.left)) / r.width - 1, y: 1 - (2 * (e.clientY - r.top)) / r.height },
        camera,
      );
      const hit = ray
        .intersectObjects(
          current.filter((m) => m.visible),
          !!current.contour,
        )
        .sort(
          (a, b) =>
            Number(a.object.userData.key === 'eye-cornea') - Number(b.object.userData.key === 'eye-cornea'),
        )
        .find((h) => !clipping || clipping.distanceToPoint(h.point) >= 0);
      if (hit) onPick(hit.object.userData.key);
    },
    { signal },
  );
  signal.addEventListener(
    'abort',
    () => {
      resize.disconnect();
      cancelAnimationFrame(raf);
      controls.dispose();
      for (const list of frames.values()) for (const m of list) dispose(m);
      iris?.dispose();
      draco.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
    { once: true },
  );

  // Read just the systems containing these parts. Preserve world transforms before
  // detaching from the original hierarchy, including parents with non-unit scales.
  // onProgress reports finished files, so a large model can show what has arrived.
  async function load(index, onProgress) {
    if (frames.has(index)) return frames.get(index);
    if (item.model === 'breath' && index > 0 && !frames.has(0)) await load(0);
    if (!iris && item.photo && item.parts.some((p) => p.key === 'eye-iris')) {
      iris = await new T.TextureLoader().loadAsync(new URL(item.photo.asset, dataURL).href);
      if (signal.aborted) {
        iris.dispose();
        signal.throwIfAborted();
      }
      iris.flipY = false;
      iris.colorSpace = T.SRGBColorSpace;
    }
    const asset = item.frames?.[index]?.asset || item.asset;
    const wanted = new Map(item.parts.map((p, i) => [p.key, i])),
      found = new Map();
    try {
      // Fetch and decode a few independent layer files at a time. Consume them
      // in source order so material assignment and IDs stay deterministic.
      const paths = [...new Set(item.parts.map((p) => asset || p.asset))];
      // The skeleton and the larger remaining body come first. They set the frame.
      if (item.model === 'z') {
        const rank = (p) => (p.endsWith('/bones.glb') ? 0 : 2) + (p.includes('/body-rest/') ? 0 : 1);
        paths.sort((a, b) => rank(a) - rank(b));
      }
      const partial = !current && !item.frames && item.source !== 'sio' && paths.length > 1;
      const pending = new Map();
      async function open(path) {
        const url = new URL(path, dataURL);
        const r = await steadyFetch(url, { signal });
        if (!r.ok) throw Error('Missing model file ' + path);
        const buffer = await r.arrayBuffer();
        signal.throwIfAborted();
        const loader = new GLTFLoader().setDRACOLoader(draco);
        if (item.model === 'z')
          loader.register((parser) => ({
            name: 'singlePart',
            beforeRoot() {
              for (const scene of parser.json.scenes)
                scene.nodes = scene.nodes.filter((i) =>
                  wanted.has(parser.json.nodes[i].extras?.originalName),
                );
            },
          }));
        return loader.parseAsync(buffer, new URL('.', url).href);
      }
      const begin = (path) => {
        if (path && !pending.has(path))
          pending.set(
            path,
            open(path).catch((error) => ({ error })),
          );
      };
      if (item.source === 'sio') prefetchSpecimen(item, signal);
      const ahead = 5;
      paths.slice(0, ahead).forEach(begin);
      for (const [fileIndex, path] of paths.entries()) {
        begin(paths[fileIndex + ahead]);
        signal.throwIfAborted();
        const parsed = await pending.get(path);
        pending.delete(path);
        if (parsed.error) throw parsed.error;
        signal.throwIfAborted();
        const { scene: group } = parsed;
        group.updateMatrixWorld(true);
        group.traverse((o) => {
          if (!o.isMesh) return;
          let n = o,
            key;
          while (n && !key) {
            for (const k of [n.userData.originalName, n.userData.name, n.name])
              if (wanted.has(k)) {
                key = k;
                break;
              }
            n = n.parent;
          }
          if (!key || signal.aborted) {
            dispose(o);
            return;
          }
          if (found.has(key)) throw Error('Duplicate surface ' + key);
          const g = o.geometry;
          // Preserve front faces when baking transforms for mirrored limbs.
          // Three normally reverses face orientation at draw time.
          if (o.matrixWorld.determinant() < 0) {
            if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
            const a = g.index.array;
            for (let i = 0; i < a.length; i += 3) {
              const t = a[i + 1];
              a[i + 1] = a[i + 2];
              a[i + 2] = t;
            }
          }
          g.applyMatrix4(o.matrixWorld);
          // Rigid display orientation for the KCL mesh, no cross-study alignment.
          if (item.model === 'ct-heart') {
            g.rotateX(-Math.PI / 2);
            g.rotateY(-Math.PI / 6);
          }
          if (!g.attributes.normal) g.computeVertexNormals();
          if ((item.source === 'sio' || item.model === 'beat' || item.grid) && g.index) softenNormals(g);
          g.computeBoundingBox();
          o.material.dispose();
          const mat = new T.MeshStandardMaterial({
            color: partColor(item, wanted.get(key)),
            roughness:
              key === 'eye-cornea' ? 0.16 : item.source === 'sio' ? 0.53 : item.model === 'z' ? 0.61 : 0.43,
            side: T.DoubleSide,
          });
          // Behind a cut, the inside of a surface is a cavity wall and not recorded
          // tissue. Shade it dark so it stays distinct from the photographed face.
          if (item.source === 'sio')
            mat.onBeforeCompile = (shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                '#include <opaque_fragment>',
                '#include <opaque_fragment>\nif (!gl_FrontFacing) gl_FragColor.rgb *= 0.22;',
              );
            };
          const m = new T.Mesh(g, mat);
          m.userData.key = key;
          if (item.model === 'breath') {
            const pos = g.attributes.position;
            const ref = index
              ? frames.get(0).find((m) => m.userData.key === key).geometry.attributes.position
              : pos;
            const colors = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
            const scale = ['#254479', '#3186ac', '#72c6af', '#f8d767', '#de5421'].map((c) => new T.Color(c));
            for (let v = 0; v < pos.count; v++) {
              const d = vec().fromBufferAttribute(pos, v).distanceTo(vec().fromBufferAttribute(ref, v));
              const x = Math.min(4, (d * 4000) / 26);
              const k = Math.min(3, Math.floor(x));
              const c = scale[k].clone().lerp(scale[k + 1], x - k);
              colors.setXYZ(v, c.r, c.g, c.b);
            }
            g.setAttribute('color', colors);
          }
          found.set(key, m);
          if (partial) (arriving ||= []).push(m);
        });
        signal.throwIfAborted();
        onProgress?.(fileIndex + 1, paths.length);
        if (partial && arriving) {
          const fresh = arriving.filter((m) => !m.parent);
          if (fresh.length) scene.add(...fresh);
          viewBox = new T.Box3();
          for (const m of arriving) viewBox.union(m.geometry.boundingBox);
          fit(1, true);
        }
      }
      const list = item.parts.map((p) => found.get(p.key));
      if (list.includes(undefined))
        throw Error('Source mesh missing for ' + item.parts[list.indexOf(undefined)].key);

      if (item.source === 'sio') {
        list.section = await specimenTextures(item, list, scene, signal);
      } else if ((item.frames?.[index]?.sections || item.sections) && item.grid) {
        const { scanSections } = await import('./cardiac-sections.js');
        list.section = await scanSections(item, index, list, signal);
      } else if (item.model === 'beat') {
        const { cardiacSections } = await import('./cardiac-sections.js');
        list.section = await cardiacSections(item, index, list, signal);
      } else {
        list.contour = true;
        list.section = contours(list, signal);
      }
      signal.throwIfAborted();
      frames.set(index, list);
      return list;
    } catch (e) {
      for (const m of found.values()) dispose(m);
      if (arriving) scene.remove(...arriving);
      arriving = null;
      throw e;
    }
  }
  function apply(settings) {
    viewBox = new T.Box3();
    const selection = new T.Box3();
    for (const [i, m] of current.entries()) {
      m.visible = visible[i];
      const box = m.geometry.boundingBox.clone();
      if (spread && m.visible) box.translate(m.userData.delta.clone().multiplyScalar(spread / 100));
      if (m.visible) viewBox.union(box);
      const highlight = active.has(i);
      if (highlight && m.visible) selection.union(m.geometry.boundingBox);
      const context = active.size && !highlight && !spread;
      // Draw the chosen surfaces over translucent surroundings so that
      // nested anatomy stays legible through many overlapping layers.
      const assembled =
        item.model === 'eye' &&
        !spread &&
        !settings.axis &&
        !active.size &&
        item.parts.some((p, k) => p.key === 'eye-iris' && visible[k]);
      const alpha =
        m.userData.key === 'eye-cornea'
          ? assembled
            ? 0.065
            : 0.17
          : m.userData.key === 'eye-lens'
            ? assembled
              ? 0.97
              : 0.68
            : 1;
      m.material.transparent = !!context || !!(highlight && !spread) || alpha < 1;
      m.renderOrder = (highlight ? 3 : 0) + (m.userData.key === 'eye-cornea' ? 2 : alpha < 1 ? 1 : 0);
      m.material.depthWrite = !context && alpha === 1;
      m.material.opacity = context ? (item.parts.length > 100 ? 0.055 : 0.26) : alpha;
      m.material.emissive.set(highlight ? 0xff9f46 : 0);
      m.material.emissiveIntensity = 0.47;
      m.material.color.set(spread && item.model === 'z' ? color(i) : partColor(item, i));
      if (assembled && m.userData.key === 'eye-lens') m.material.color.set('#081624');
      if (item.model === 'breath' && m.material.vertexColors !== settings.displacement) {
        m.material.vertexColors = !!settings.displacement;
        m.material.needsUpdate = true;
      }
      if (item.model === 'breath' && settings.displacement) m.material.color.setScalar(1);
      if (m.userData.key === 'eye-iris') {
        const map = settings.texture ? iris : null;
        if (m.material.map !== map) {
          m.material.map = map;
          m.material.needsUpdate = true;
        }
        if (map) m.material.color.setScalar(1);
      }
      if (active.size && !highlight) m.material.color.multiplyScalar(0.5);
    }
    anchor = selection.isEmpty() ? null : selection.getCenter(vec());
  }
  let close = null;
  function fit(zoomRatio = 1, instant = false) {
    // With nothing shown the camera stays where it is.
    if (!current && !arriving) return;
    close = null;
    if (viewBox.isEmpty()) {
      if (baseDistance) return;
      for (const m of current) viewBox.union(m.geometry.boundingBox);
    }
    const { theta, phi } = destination();
    fitBox = viewBox.clone();
    const span = fitBox.getSize(vec()),
      h = canvas.clientHeight || 1,
      head = phone.matches && span.x > span.y / 2 ? 48 : 0,
      reach = Math.max(span.y / (1 - (foot + head) / h), span.x / camera.aspect);
    const raised = Math.min((foot - head) / 2, Math.max(0, foot - (h * (1 - span.y / reach)) / 2));
    baseDistance =
      (reach *
        (item.model === 'z' && item.parts.length > 500 ? 0.515 : 0.59)) /
        Math.tan((camera.fov * Math.PI) / 360) +
      span.z / 2;
    moveTo({ target: fitBox.getCenter(vec()), theta, phi, radius: baseDistance * zoomRatio, lift: raised }, instant);
  }
  function setCut(axis, cut, point) {
    clipping = null;
    cursorPoint = null;
    if (axis) {
      const grid = probeGrid(item);
      if (point) {
        cursorPoint = vec();
        for (const k of ['x', 'y', 'z']) cursorPoint[k] = (grid.zero[k] + point[k] * grid.step[k]) / 1000;
      }
      const value = point
        ? (grid.zero[axis] + point[axis] * grid.step[axis]) / 1000
        : fitBox.min[axis] + (fitBox.max[axis] - fitBox.min[axis]) * (cut / 100);
      const direction = vec();
      direction[axis] = -1;
      clipping = new T.Plane(direction, value);
    }
    renderer.clippingPlanes = clipping ? [clipping] : [];
  }
  function section(settings, passing = false) {
    current.section.update(
      settings.axis,
      clipping?.constant,
      settings.ct ? 'ct' : settings.texture,
      settings.voxel,
      settings.originVoxel,
      passing,
    );
  }
  function update(index, settings, refit = true) {
    const list = frames.get(index);
    if (!list) throw Error('Phase still loading');
    const first = !current;
    if (current !== list) {
      if (current) scene.remove(...current);
      arriving = null;
      current = list;
      scene.add(...current);
      parting = null;
    }
    const previous = spread;
    spread = settings.spread;
    active = settings.only && settings.only === settings.selected ? new Set() : settings.active;
    visible = settings.visible;
    if (spread) {
      const signature = visible.map(Number).join('');
      if (list.layout !== signature) {
        spreadTargets(list.filter((_, i) => visible[i]));
        list.layout = signature;
      }
    }
    apply(settings);
    parting = sweep = null;
    setSpread(spread / 100);
    if (refit) fit(1, first);
    const wasCut = !!clipping;
    setCut(settings.axis, settings.cut, settings.voxel);
    section(settings);
    if (refit && (!first || settings.reveal) && !still() && !covered) {
      const start = performance.now();
      if (!settings.axis && Math.abs(spread - previous) > 20) {
        parting = { from: previous, to: spread, start, ms: 520 };
        setSpread(previous / 100);
      } else if (clipping && !wasCut && item.source === 'sio' && !settings.voxel && visible.filter(Boolean).length <= 8) {
        // Travel through recorded planes only. The final plane is the request.
        const to = clipping.constant,
          from = fitBox.max[settings.axis];
        if (from > to) sweep = { from, to, start, ms: 900, settings: { ...settings } };
      }
    }
    redraw();
  }
  function angles(yaw, pitch, zoom, instant = false) {
    moveTo(
      {
        target: destination().target,
        radius: (baseDistance * 100) / zoom,
        phi: ((90 - pitch) * Math.PI) / 180,
        theta: (yaw * Math.PI) / 180,
      },
      instant,
    );
  }
  // Bring some of the shown parts closer without hiding the others.
  function zoomTo(indices, instant = false, ratio = 1) {
    const box = new T.Box3();
    for (const i of indices)
      if (current[i].visible) box.union(current[i].geometry.boundingBox.clone().translate(spread ? current[i].userData.delta.clone().multiplyScalar(spread / 100) : vec()));
    if (box.isEmpty()) return;
    const ball = box.getBoundingSphere(new T.Sphere()),
      { theta, phi } = destination(),
      half = Math.tan((camera.fov * Math.PI) / 360) * Math.min(1, camera.aspect);
    close = { indices, radius: Math.max(0.002, (1.15 * ball.radius) / half) };
    moveTo({ target: ball.center, theta, phi, radius: close.radius * ratio, lift: 0 }, instant);
  }
  // The zoom at which everything left by the cut fills the stage from one direction.
  function framing(yaw, pitch) {
    const h = canvas.clientHeight || 1;
    // The controls around the picture may just have changed its size.
    if (Math.abs(camera.aspect - canvas.clientWidth / h) > 0.001) {
      resizeCanvas();
      fit(1, true);
    }
    const box = viewBox.clone();
    for (const k of ['x', 'y', 'z'])
      if (clipping?.normal[k]) box.max[k] = Math.min(box.max[k], clipping.constant);
    const { target } = destination();
    const offset = vec().setFromSphericalCoords(1, ((90 - pitch) * Math.PI) / 180, (yaw * Math.PI) / 180);
    const view = new T.Matrix4().lookAt(offset, vec(), camera.up).transpose();
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    let distance = 0;
    for (let i = 0; i < 8; i++) {
      const p = vec()
        .set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)
        .sub(target)
        .applyMatrix4(view);
      distance = Math.max(distance, (1.1 * Math.max(Math.abs(p.y) / (1 - foot / h), Math.abs(p.x) / camera.aspect)) / tan + p.z);
    }
    return Math.round(Math.max(70, Math.min(190, (100 * baseDistance) / distance)));
  }
  function pose() {
    const s = destination();
    const yaw = Math.atan2(Math.sin(s.theta), Math.cos(s.theta));
    return {
      yaw: +((yaw * 180) / Math.PI).toFixed(2),
      pitch: +(90 - (s.phi * 180) / Math.PI).toFixed(2),
      zoom: +((100 * baseDistance) / s.radius).toFixed(2),
    };
  }
  function report() {
    if (!current || renderer.getContext().isContextLost()) throw Error('WebGL unavailable');
    settle();
    if (raf) cancelAnimationFrame(raf);
    paint();
    return {
      ...current.section.report(),
      visible: current.filter((m) => m.visible).length,
      triangles: renderer.info.render.triangles,
      pose: pose(),
    };
  }
  return {
    load,
    update,
    cover,
    angles,
    pose,
    fit,
    report,
    loadCT: () => frames.get(0).section.loadCT(),
    slices: () => current.section.slices?.() || [],
    settle,
    framing,
    zoomTo,
    close: () => !!close,
    // Shown surfaces in the frame of the source, in metres, for a file of their own.
    surfaces: (indices) =>
      indices
        .filter((i) => visible[i])
        .map((i) => ({ part: item.parts[i], color: partColor(item, i), geometry: current[i].geometry })),
    section: () => current.section.report(),
    inside: (selection) => current.section.inside?.(new Set([...selection].map((i) => item.parts[i].key))),
  };
}

// Average lighting normals over two edge neighbourhoods on voxel surfaces.
// Positions, source labels, triangle connectivity and picking remain unchanged.
function softenNormals(geometry) {
  const ids = geometry.index.array,
    n = geometry.attributes.normal.array;
  for (let pass = 0; pass < 2; pass++) {
    const sums = n.slice();
    for (let k = 0; k < ids.length; k += 3) {
      const a = 3 * ids[k],
        b = 3 * ids[k + 1],
        c = 3 * ids[k + 2];
      for (let j = 0; j < 3; j++) {
        sums[a + j] += n[b + j] + n[c + j];
        sums[b + j] += n[a + j] + n[c + j];
        sums[c + j] += n[a + j] + n[b + j];
      }
    }
    n.set(sums);
    geometry.normalizeNormals();
  }
}
