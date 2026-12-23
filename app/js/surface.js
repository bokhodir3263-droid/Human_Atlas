import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { el } from './ui.js';

export function surface(host, item, mask, label, count) {
  const worker = new Worker(new URL('./surface-worker.js', import.meta.url), { type: 'module' });
  const stage = el('div', { class: 'mask-stage' });
  const title = el('b', { text: label + ' · source segmentation' });
  const status = el('p', { text: 'Building voxel boundary…', role: 'status' });
  const fit = el('button', { type: 'button', text: 'Fit' });
  const rotate = el('button', { type: 'button', text: 'Turn 45°' });
  const scale = el('output', { class: 'coords' });
  host.replaceChildren(stage, el('div', { class: 'tray' }, title, fit, rotate, scale, status));
  let clean;
  worker.onerror = () => {
    status.textContent = 'Boundary unavailable. The source mask is available in sections.';
  };
  worker.onmessage = ({ data }) => {
    worker.terminate();
    try {
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(1.75, devicePixelRatio));
      const canvas = renderer.domElement;
      canvas.setAttribute(
        'aria-label',
        label + '. Drag to rotate the boundary of the segmented voxels. Scroll to zoom.',
      );
      stage.replaceChildren(canvas);
      const scene = new THREE.Scene(),
        geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
      geometry.center();
      geometry.computeBoundingSphere();
      const radius = geometry.boundingSphere.radius;
      const material = new THREE.MeshStandardMaterial({ color: 0xf0a374, flatShading: true, roughness: 0.86 });
      scene.add(new THREE.Mesh(geometry, material), new THREE.HemisphereLight(0xfff7ee, 0x405764, 1.25));
      const camera = new THREE.OrthographicCamera(-radius, radius, radius, -radius, 0.01, radius * 15);
      camera.up.set(0, 0, 1);
      const light = new THREE.DirectionalLight(0xffede0, 2.3);
      light.position.set(-1, 1.2, 1);
      const rim = new THREE.DirectionalLight(0x9ccef8, 1.7);
      rim.position.set(1.2, 0.2, -0.85);
      camera.add(light, rim);
      scene.add(camera);
      const controls = new OrbitControls(camera, canvas);
      controls.enablePan = false;
      controls.minZoom = 0.4;
      controls.maxZoom = 18;
      let frame = 0;
      const draw = () => {
        if (!frame)
          frame = requestAnimationFrame(() => {
            frame = 0;
            renderer.render(scene, camera);
            scale.textContent =
              'View width · ' +
              Number(((camera.right - camera.left) / camera.zoom).toPrecision(3)) +
              ' ' +
              item.units;
          });
      };
      controls.addEventListener('change', draw);
      fit.onclick = () => {
        camera.position
          .set(0.6, -1, 0.55)
          .normalize()
          .multiplyScalar(radius * 4);
        camera.zoom = 1;
        camera.updateProjectionMatrix();
        controls.update();
        draw();
      };
      rotate.onclick = () => {
        camera.position.applyAxisAngle(camera.up, Math.PI / 4);
        controls.update();
      };
      const resize = () => {
        const { clientWidth: w, clientHeight: h } = stage;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.right = radius * Math.max(1, w / h) * 1.04;
        camera.left = -camera.right;
        camera.top = radius * Math.max(1, h / w) * 1.04;
        camera.bottom = -camera.top;
        camera.updateProjectionMatrix();
        draw();
      };
      const observer = new ResizeObserver(resize);
      observer.observe(stage);
      clean = () => {
        observer.disconnect();
        cancelAnimationFrame(frame);
        controls.dispose();
        geometry.dispose();
        material.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
      };
      fit.click();
      resize();
      status.textContent =
        count.toLocaleString() +
        ' marked voxels. Drag to turn, scroll to zoom. Flat cut edges can come from the limits of this volume. The display follows every voxel face, including sampling steps.';
    } catch {
      status.textContent = '3D unavailable. Return to sections to examine the mask.';
    }
  };
  worker.postMessage({ mask, size: item.size, pitch: item.spacing });
  return () => {
    worker.terminate();
    clean?.();
    host.replaceChildren();
  };
}
