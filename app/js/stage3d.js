// A small 3D stage for the organ pages: surfaces from GLB files, one or more frames, a flat cut that shows
// the same picture as the panel beside it, and picking by name. Positions are metres, helpers take millimetres.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { steadyFetch } from './steady-fetch.mjs';
import { keepSharp } from './sharp.js';
import { el } from './ui.js';

let loader;
function reader() {
  if (loader) return loader;
  const draco = new DRACOLoader();
  draco.setDecoderPath(new URL('../vendor/three/draco/', import.meta.url).href);
  draco.setWorkerLimit(3);
  loader = new GLTFLoader().setDRACOLoader(draco);
  return loader;
}
export async function surfaces(url, signal, parts) {
  // A model worked out in the browser: { part: { position, index } }
  if (typeof url === 'function')
    return new Map(
      Object.entries(url()).map(([key, { position, index }]) => {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(position, 3));
        g.setIndex(new T.BufferAttribute(index, 1));
        return [key, g];
      }),
    );
  // Some models keep one file per part
  if (Array.isArray(url)) {
    const found = new Map(),
      each = await Promise.all(url.map((u) => surfaces(u, signal)));
    each.forEach((m, i) => found.set(parts[i].key, [...m.values()][0]));
    return found;
  }
  const r = await steadyFetch(url, { signal });
  if (!r.ok) throw Error('A model file answered ' + r.status);
  const { scene } = await reader().parseAsync(await r.arrayBuffer(), '');
  const found = new Map();
  scene.traverse((m) => m.isMesh && found.set(m.name || m.parent.name, m.geometry));
  return found;
}

// files: one GLB address per frame, or a function that gives its surfaces. parts: [{ key, title, color, faded }]
export async function stage(host, { files, parts, signal, label, yaw = 0, pitch = 0, zoom = 1.14, onPick, two = false, focus }) {
  const canvas = el('canvas', { tabindex: '0', role: 'img', 'aria-label': label });
  const hint = el('span', { class: 'ex-name', hidden: '' });
  const box = el('div', { class: 'ex-3d' }, canvas, hint);
  host.append(box);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.localClippingEnabled = true;
  const sharp = keepSharp(renderer);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 0.001, 10);
  scene.add(camera, new T.HemisphereLight(0xfffbfb, 0x887989, 1.25));
  for (const [x, y, z, tint, power] of [
    [-0.85, 1.1, 1, 0xfff5ec, 2.2],
    [1, 0.4, -0.6, 0xd5e6ff, 1.9],
    [0.9, -0.55, 0.6, 0xffe3d6, 0.7],
  ]) {
    const l = new T.DirectionalLight(tint, power);
    l.position.set(x, y, z);
    camera.add(l);
  }
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  let raf = 0,
    frame = 0,
    selected = null,
    gone = false,
    plane = null;
  const redraw = () => {
    if (!raf && !gone) raf = requestAnimationFrame(paint);
  };
  function paint() {
    raf = 0;
    renderer.render(scene, camera);
    host.dataset.ready = '1';
  }
  controls.addEventListener('start', () => sharp.resume());
  controls.addEventListener('change', () => {
    sharp.frame();
    redraw();
  });
  controls.addEventListener('end', () => sharp.rest() && redraw());

  const meshes = new Map();
  for (const p of parts) {
    const material = new T.MeshStandardMaterial({
      color: p.color,
      roughness: 0.62,
      metalness: 0,
      side: two ? T.DoubleSide : T.FrontSide,
      transparent: !!p.faded,
      opacity: p.faded || 1,
      depthWrite: !p.faded,
    });
    const mesh = new T.Mesh(new T.BufferGeometry(), material);
    mesh.userData = p;
    mesh.renderOrder = p.faded ? 2 : 0;
    meshes.set(p.key, mesh);
    scene.add(mesh);
  }
  const loaded = [];
  async function load(i) {
    const found = await surfaces(files[i], signal, parts);
    for (const g of found.values()) if (!g.attributes.normal) g.computeVertexNormals();
    return (loaded[i] = found);
  }
  function show(i) {
    const found = loaded[i];
    if (!found) return false;
    frame = i;
    for (const [key, mesh] of meshes) {
      const g = found.get(key);
      mesh.visible = !!g && !mesh.userData.off;
      if (g) mesh.geometry = g;
    }
    redraw();
    return true;
  }
  await load(0);
  signal.throwIfAborted();
  show(0);
  const bounds = new T.Box3();
  for (const m of meshes.values()) if (m.geometry.attributes.position && !m.userData.apart) bounds.expandByObject(m);
  const ball = bounds.getBoundingSphere(new T.Sphere());
  // A close-up looks at one place of a larger model: { at, radius } in millimetres.
  if (focus) ball.set(new T.Vector3(...focus.at).divideScalar(1000), focus.radius / 1000);
  controls.target.copy(ball.center);
  function look(y = yaw, p = pitch, z = zoom) {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1;
    camera.aspect = w / h;
    const half = Math.tan((camera.fov * Math.PI) / 360) * Math.min(1, camera.aspect);
    const distance = (ball.radius * 1.04) / half / z;
    camera.near = distance / 100;
    camera.far = distance * 10;
    camera.position
      .setFromSphericalCoords(distance, Math.PI / 2 - (p * Math.PI) / 180, (y * Math.PI) / 180)
      .add(controls.target);
    controls.minDistance = distance / 12;
    controls.maxDistance = distance * 4;
    camera.updateProjectionMatrix();
    controls.update();
    redraw();
  }
  // Stand where a cut can be seen, a little to one side so that its depth shows.
  function face({ across, down }, upright = false) {
    const a = new T.Vector3(...across),
      n = a.clone().cross(new T.Vector3(...down).negate()),
      // A level cut is seen from in front and below, so that the body still stands upright.
      level = upright && Math.abs(n.y) > 0.8,
      d = level ? n.multiplyScalar(0.72).add(new T.Vector3(0.22, 0, 1)).normalize() : n.addScaledVector(a, 0.42).add(new T.Vector3(0, 0.2, 0)).normalize();
    look((Math.atan2(d.x, d.z) * 180) / Math.PI, Math.max(-80, Math.min(80, (Math.asin(d.y) * 180) / Math.PI)));
  }
  const watch = new ResizeObserver(() => {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    redraw();
  });
  watch.observe(canvas);
  renderer.setSize(canvas.clientWidth || 1, canvas.clientHeight || 1, false);
  look();

  // Picking: the nearest surface that is not cut away.
  const ray = new T.Raycaster();
  function under(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera({ x: (2 * (e.clientX - r.left)) / r.width - 1, y: 1 - (2 * (e.clientY - r.top)) / r.height }, camera);
    const hits = ray.intersectObjects([...meshes.values()].filter((m) => m.visible), false);
    const hit = hits.find((h) => (!plane || plane.distanceToPoint(h.point) >= 0) && !(h.object.userData.faded && hits.length > 1));
    return hit?.object.userData;
  }
  let down;
  canvas.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
  canvas.addEventListener('pointerup', (e) => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) onPick?.(under(e)?.key || null);
    down = null;
  });
  let waiting = 0;
  canvas.addEventListener('pointermove', (e) => {
    if (e.buttons || waiting || e.pointerType === 'touch') return;
    waiting = requestAnimationFrame(() => {
      waiting = 0;
      const part = under(e);
      hint.hidden = !part;
      canvas.style.cursor = part && onPick ? 'pointer' : '';
      if (!part) return;
      hint.textContent = part.title;
      hint.style.left = e.offsetX + 'px';
      hint.style.top = e.offsetY + 'px';
    });
  });
  canvas.addEventListener('pointerleave', () => (hint.hidden = true));
  canvas.addEventListener('keydown', (e) => {
    const s = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const step = e.shiftKey ? 0.35 : 0.1;
    if (e.key === 'ArrowLeft') s.theta -= step;
    else if (e.key === 'ArrowRight') s.theta += step;
    else if (e.key === 'ArrowUp') s.phi = Math.max(0.05, s.phi - step);
    else if (e.key === 'ArrowDown') s.phi = Math.min(3.09, s.phi + step);
    else if (e.key === '+' || e.key === '=') s.radius /= 1.15;
    else if (e.key === '-') s.radius *= 1.15;
    else return;
    e.preventDefault();
    camera.position.setFromSpherical(s).add(controls.target);
    controls.update();
    redraw();
  });

  function select(key) {
    selected = key;
    for (const [k, m] of meshes) {
      const quiet = key && k !== key,
        o = quiet ? 0.16 : m.userData.faded || 1;
      m.material.opacity = o;
      m.material.transparent = o < 1;
      m.material.depthWrite = o === 1;
      m.renderOrder = o < 1 ? 2 : 0;
      m.material.needsUpdate = true;
    }
    redraw();
  }

  // A flat picture in space: { centre, across, down } in millimetres, the canvas and its millimetres per pixel.
  const cards = new Map();
  function card(name, source) {
    const texture = new T.CanvasTexture(source);
    texture.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide, transparent: true, alphaTest: 0.02 }),
    );
    const edge = new T.LineLoop(
      new T.BufferGeometry().setFromPoints([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, y]) => new T.Vector3(x, y, 0))),
      new T.LineBasicMaterial({ color: 0x0d5c46, transparent: true, opacity: 0.6 }),
    );
    edge.visible = false;
    mesh.add(edge);
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    const c = {
      mesh,
      edge,
      set({ centre, across, down }, mm, open) {
        const w = source.width * mm,
          h = source.height * mm;
        const x = new T.Vector3(...across),
          y = new T.Vector3(...down).negate(),
          z = x.clone().cross(y);
        const middle = new T.Vector3(...centre).addScaledVector(y, -h / 2);
        mesh.matrix.makeBasis(x.clone().multiplyScalar(w), y.clone().multiplyScalar(h), z).setPosition(middle).premultiply(new T.Matrix4().makeScale(0.001, 0.001, 0.001));
        texture.needsUpdate = true;
        // With `open`, whatever stands in front of the cut is taken away.
        plane = open ? new T.Plane().setFromNormalAndCoplanarPoint(z.clone().negate(), middle.clone().multiplyScalar(0.001)) : null;
        for (const m of meshes.values()) m.material.clippingPlanes = plane ? [plane] : null;
        redraw();
      },
    };
    cards.set(name, c);
    return c;
  }
  const add = (object) => (scene.add(object), redraw(), object);

  function dispose() {
    gone = true;
    cancelAnimationFrame(raf);
    cancelAnimationFrame(waiting);
    watch.disconnect();
    controls.dispose();
    for (const found of loaded) for (const g of found?.values() || []) g.dispose();
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
  }
  signal.addEventListener('abort', dispose, { once: true });
  return {
    canvas,
    camera,
    meshes,
    parts,
    load,
    show,
    look,
    face,
    select,
    card,
    add,
    redraw,
    has: (i) => !!loaded[i],
    rest: () => files.reduce((wait, _, i) => wait.then(() => signal.aborted || loaded[i] || load(i)), Promise.resolve()),
    hide(key, on) {
      const m = meshes.get(key);
      m.userData.off = on;
      m.visible = !on && !!m.geometry.attributes.position;
      redraw();
    },
    report() {
      cancelAnimationFrame(raf);
      paint();
      const s = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      return {
        yaw: Math.round((s.theta * 180) / Math.PI),
        pitch: Math.round(90 - (s.phi * 180) / Math.PI),
        frame,
        selected,
        shown: [...meshes].filter(([, m]) => m.visible).map(([k]) => k),
        triangles: renderer.info.render.triangles,
        lost: renderer.getContext().isContextLost(),
      };
    },
  };
}
export { T };
