// Shared 3D view: renderer, light, camera, model loading. Nothing here knows the rules of the project.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export { T };
export function createStage(host) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.append(renderer.domElement);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(32, 1, 0.01, 20),
    controls = new OrbitControls(camera, renderer.domElement);
  scene.add(new T.HemisphereLight(0xffffff, 0xa39a94, 2.2));
  const key = new T.DirectionalLight(0xffffff, 2.4);
  key.position.set(0.6, 1.2, 1.4);
  scene.add(key);

  // Draw only when something changed. This keeps laptops cool.
  let queued = false;
  function draw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      renderer.render(scene, camera);
    });
  }
  controls.addEventListener('change', draw);
  let fitted;
  function resize() {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (fitted) frame(...fitted);
    draw();
  }
  // Fit a box in view. angle turns the camera around the body, 0 is the front.
  function frame(box, room = 1.1, angle = 0) {
    fitted = [box, room, angle];
    const size = box.getSize(new T.Vector3()),
      middle = box.getCenter(new T.Vector3());
    const half = Math.tan((camera.fov * Math.PI) / 360),
      far = Math.max(size.y / 2 / half, size.x / 2 / half / camera.aspect) * room + size.z / 2;
    camera.position.set(middle.x + Math.sin(angle) * far, middle.y, middle.z + Math.cos(angle) * far);
    controls.target.copy(middle);
    controls.update();
    draw();
  }
  new ResizeObserver(resize).observe(host);
  resize();
  const loader = new GLTFLoader();
  const load = async (url) => {
    const { scene: model, animations } = await loader.loadAsync(url);
    model.animations = animations;
    return model;
  };
  return { scene, camera, controls, renderer, canvas: renderer.domElement, load, frame, draw };
}
// A point under the pointer, on the surface of the given objects.
export function pick(stage, event, objects) {
  const box = stage.canvas.getBoundingClientRect(),
    ray = new T.Raycaster();
  ray.setFromCamera(
    new T.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2),
    stage.camera,
  );
  return { ray: ray.ray, hit: ray.intersectObjects(objects, true)[0] };
}
