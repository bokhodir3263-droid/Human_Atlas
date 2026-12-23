// Orthographic maximum intensity projection of the original 8-bit scan.
// Coordinates are the file axes. No interpolation, inferred anatomy or segmentation.
import * as THREE from 'three';
import { el, drawn } from './ui.js';

export function projection(host, item, bytes, view) {
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  const canvas = renderer.domElement;
  canvas.setAttribute(
    'aria-label',
    'Maximum intensity projection. Drag to turn about the file z axis or use the angle slider.',
  );
  const [x, y, z] = item.size;
  const texture = new THREE.Data3DTexture(bytes, x, y, z);
  texture.format = THREE.RedFormat;
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  const dims = item.voxelMicrometres.map((size, i) => size * item.size[i]);
  const extent = Math.max(Math.hypot(dims[0], dims[1]), dims[2]) * 1.02;
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: {
      scan: { value: texture },
      angle: { value: 0 },
      span: { value: new THREE.Vector3(...dims.map((d) => d / extent)) },
      steps: { value: Math.ceil((extent / Math.min(...item.voxelMicrometres)) * 1.5) },
      depth: { value: 1 },
    },
    vertexShader: 'out vec2 point; void main(){point=position.xy * .5;gl_Position=vec4(position,1.);}',
    fragmentShader: `
      uniform highp sampler3D scan;
      uniform vec3 span;
      uniform float angle, depth;
      uniform int steps;
      in vec2 point;
      out vec4 result;
      void main(){
        float c=cos(angle),s=sin(angle);
        mat2 turn=mat2(c,s,-s,c);
        float brightest=0.;
        for(int i=0;i<steps;i++){
          float t=(float(i)+.5)/float(steps)-.5;
          vec3 p=vec3(turn*vec2(point.x,t),${item.zUp ? '' : '-'}point.y)/span+.5;
          if(any(lessThan(p,vec3(0.)))||any(greaterThan(p,vec3(1.))))continue;
          if(p.y>depth)continue;
          brightest=max(brightest,texture(scan,p).r);
        }
        result=vec4(vec3(brightest),1.);
      }`,
  });
  const plane = new THREE.PlaneGeometry(2, 2);
  const scene = new THREE.Scene(),
    cam = new THREE.Camera();
  const quad = new THREE.Mesh(plane, material);
  quad.frustumCulled = false;
  scene.add(quad);
  const angle = el('input', { type: 'range', min: -180, max: 180, value: '0' });
  const depth = el('input', { type: 'range', min: 1, max: 100, value: 100 });
  if (view) {
    const [, a, d] = view.split(',');
    if (a && d) {
      angle.value = a;
      depth.value = d;
    }
  }
  const caption = el('div', { class: 'idline' });
  const render = () => {
    material.uniforms.angle.value = (+angle.value * Math.PI) / 180;
    material.uniforms.depth.value = +depth.value / 100;
    caption.textContent =
      'Rotation ' + angle.value + '° around file Z · showing first ' + depth.value + '% along file Y';
    renderer.render(scene, cam);
  };
  let frame;
  const queue = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(render);
  };
  angle.oninput = depth.oninput = queue;
  let start;
  canvas.onpointerdown = (e) => {
    start = [e.clientX, +angle.value];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) {
      angle.value = ((start[1] + (e.clientX - start[0]) * 0.7 + 540) % 360) - 180;
      queue();
    }
  };
  const pixels = Math.ceil(extent / Math.min(...item.voxelMicrometres));
  renderer.setSize(pixels, pixels, false);
  host.replaceChildren(
    canvas,
    el(
      'div',
      { class: 'tray' },
      el('label', { text: 'Rotation' }, angle),
      el('label', { text: 'Depth limit' }, depth),
      caption,
      drawn(
        'Each pixel shows the brightest sampled voxel on its ray. Different depths overlap. Return to slices for calibrated positions and scale.',
      ),
    ),
  );
  render();
  return () => {
    cancelAnimationFrame(frame);
    texture.dispose();
    material.dispose();
    plane.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    host.replaceChildren();
  };
}
