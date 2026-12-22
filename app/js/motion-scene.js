import { steadyFetch } from './steady-fetch.mjs';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const dataRoot = new URL('../../data/', import.meta.url);
export async function asset(path, signal, json = false) {
  const r = await steadyFetch(new URL(path, dataRoot), { signal });
  if (!r.ok) throw Error('Study file missing. ' + path);
  return json ? r.json() : r.arrayBuffer();
}
export function studio(
  { stage, signal, params, changed },
  { height, width, yaw, pitch, target = [0, 0, 0] },
) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute(
    'aria-label',
    'Drag to orbit. Pinch or scroll to zoom. Select a visible structure to inspect.',
  );
  canvas.tabIndex = 0;
  stage.prepend(canvas);
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.001 * height, 40 * height);
  const controls = new OrbitControls(cam, canvas);
  controls.enablePan = false;
  controls.minZoom = 0.25;
  controls.maxZoom = 12;
  controls.zoomSpeed = 0.9;
  controls.target.fromArray(target);
  const ambient = new T.HemisphereLight(0xf3f8ff, 0xa3b8d5, 1.65);
  const key = new T.DirectionalLight(0xfff4e4, 2.3),
    rim = new T.DirectionalLight(0x9cccff, 2.7);
  key.position.set(5, 7, 6);
  rim.position.set(-4, 1, -4);
  scene.add(ambient, key, rim);
  let dirty = 0;
  function paint() {
    if (signal.aborted) return;
    cancelAnimationFrame(dirty);
    dirty = 0;
    renderer.render(scene, cam);
  }
  function request() {
    if (!dirty && !signal.aborted) dirty = requestAnimationFrame(paint);
  }
  controls.addEventListener('change', request);
  controls.addEventListener('end', changed);
  function resize() {
    const w = Math.max(1, stage.clientWidth),
      h = Math.max(1, stage.clientHeight);
    const full = Math.max(height, (width * h) / w);
    cam.top = full / 2;
    cam.bottom = -full / 2;
    cam.right = (full * w) / (2 * h);
    cam.left = -cam.right;
    cam.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    request();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  function orient(a = yaw, b = pitch, z = 100) {
    cam.position
      .setFromSphericalCoords(6 * height, ((90 - b) * Math.PI) / 180, (a * Math.PI) / 180)
      .add(controls.target);
    cam.zoom = T.MathUtils.clamp(z / 100, controls.minZoom, controls.maxZoom);
    cam.updateProjectionMatrix();
    controls.update();
    request();
  }
  function pose() {
    const v = new T.Spherical().setFromVector3(cam.position.clone().sub(controls.target));
    return {
      yaw: +T.MathUtils.radToDeg(v.theta).toFixed(2),
      pitch: +(90 - T.MathUtils.radToDeg(v.phi)).toFixed(2),
      zoom: Math.round(cam.zoom * 100),
    };
  }
  function camera(action) {
    const { yaw: a, pitch: b, zoom: z } = pose();
    if (action === 'fit') orient();
    else if (action === 'zoom-in') orient(a, b, z * 1.24);
    else if (action === 'zoom-out') orient(a, b, z / 1.24);
    else if (action === 'turn') orient(a + 30, b, z);
    else if (action === 'front') orient(90, 0, z);
    else if (action === 'side') orient(0, 0, z);
    else if (action === 'top') orient(0, 89, z);
    changed();
  }
  function read(k, fallback) {
    const v = Number(params.get(k));
    return params.has(k) && Number.isFinite(v) ? v : fallback;
  }
  resize();
  orient(read('yaw', yaw), T.MathUtils.clamp(read('pitch', pitch), -89, 89), read('zoom', 100));
  function pick(fn) {
    const ray = new T.Raycaster(),
      pointer = new T.Vector2();
    let start;
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        start = [e.clientX, e.clientY];
      },
      { signal },
    );
    canvas.addEventListener(
      'pointerup',
      (e) => {
        if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5) return;
        const r = canvas.getBoundingClientRect();
        pointer.set((2 * (e.clientX - r.x)) / r.width - 1, 1 - (2 * (e.clientY - r.y)) / r.height);
        ray.setFromCamera(pointer, cam);
        fn(ray);
      },
      { signal },
    );
  }
  signal.addEventListener(
    'abort',
    () => {
      observer.disconnect();
      cancelAnimationFrame(dirty);
      controls.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [o.material].flat()) {
          m?.map?.dispose();
          m?.dispose();
        }
        if (o.isInstancedMesh) o.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
    { once: true },
  );
  function report() {
    paint();
    if (renderer.getContext().isContextLost()) throw Error('Lost 3D context');
    const { triangles, points, lines } = renderer.info.render;
    return { pose: pose(), triangles, points, lines };
  }
  return { cam, controls, scene, canvas, orient, paint, request, report, camera, pick, pose };
}

// Repeated markers and tubes, drawn as one object each.
function instances(scene, geom, n, flat = false) {
  const material = flat ? new T.MeshBasicMaterial() : new T.MeshStandardMaterial({ roughness: 0.62 });
  const mesh = new T.InstancedMesh(geom, material, n);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}
const identity = new T.Quaternion();
export const up = new T.Vector3(0, 1, 0);
export function spheres(scene, n, radius) {
  const mesh = instances(scene, new T.SphereGeometry(radius, 14, 9), n, true);
  const matrix = new T.Matrix4();
  return {
    mesh,
    set(i, p, color) {
      matrix.makeTranslation(...p);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, new T.Color(color));
    },
    commit() {
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    },
  };
}
export function rods(scene, n) {
  const g = new T.CylinderGeometry(1, 1, 1, 9, 1, false),
    mesh = instances(scene, g, n);
  const matrix = new T.Matrix4(),
    a = new T.Vector3(),
    b = new T.Vector3(),
    dir = new T.Vector3(),
    size = new T.Vector3(),
    rotation = identity.clone();
  let i = 0;
  return {
    mesh,
    start() {
      i = 0;
    },
    segment(from, to, r, color) {
      a.fromArray(from);
      b.fromArray(to);
      dir.subVectors(b, a);
      const d = dir.length();
      if (d < 1e-7) return;
      rotation.setFromUnitVectors(up, dir.normalize());
      matrix.compose(a.lerp(b, 0.5), rotation, size.set(r, d, r));
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
      i++;
    },
    finish() {
      mesh.count = i;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}
