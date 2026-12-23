// A volunteer's beating heart, drawn straight from the MRI signal. Each recorded moment is one 3D texture.
// Rays add up the signal along the line of sight. Nothing is computed between two moments.
import { el } from './ui.js';
import { icon } from './icons.js';
import { choice } from './field.js';
import { T } from './stage3d.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { catalog, load } from './explore-load.js';
import { volumeOf } from './volume-plane.mjs';
import { slicer } from './slice.js';
import { panel, milliliters } from './case-view.js';
import { say } from './language.js';

const vertex = `out vec3 at; void main(){ at = position + .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const fragment = `
precision highp float; precision highp sampler3D;
in vec3 at; out vec4 color;
uniform sampler3D scan; uniform vec3 eye; uniform vec3 grid; uniform vec4 plane; uniform float low; uniform float dense; uniform vec3 size;
float value(vec3 p){ return texture(scan, p).r; }
void main(){
  vec3 dir = normalize(at - eye);
  vec3 inv = 1. / dir, a = (0. - eye) * inv, b = (1. - eye) * inv, lo = min(a, b), hi = max(a, b);
  float near = max(max(lo.x, max(lo.y, lo.z)), 0.), far = min(hi.x, min(hi.y, hi.z));
  // Everything in front of the cut is left out. The cut face shows the stored signal itself.
  float side = dot(plane.xyz, eye) - plane.w, along = dot(plane.xyz, dir);
  bool face = false;
  if (plane.w > -90.) {
    float t = -side / along;
    if (along < 0.) { if (side > 0. && t > near) { near = t; face = true; } }
    else if (side > 0.) discard;
    else far = min(far, t);
  }
  if (far <= near) discard;
  float stepSize = 1. / (length(dir * grid) * 1.6);
  vec3 sum = vec3(0.); float left = 1.;
  if (face) {
    float v = value(eye + dir * near);
    float k = smoothstep(low * .35, low * .9, v) ;
    sum += left * k * vec3(v) * vec3(1., .985, .97); left *= 1. - k;
  }
  float t = near + stepSize * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  for (int i = 0; i < 420; i++) {
    if (t > far || left < .02) break;
    vec3 p = eye + dir * t;
    float v = value(p), k = smoothstep(low, low + .22, v) * dense;
    if (k > .002) {
      vec3 e = 1. / grid;
      vec3 g = vec3(value(p + vec3(e.x,0,0)) - value(p - vec3(e.x,0,0)), value(p + vec3(0,e.y,0)) - value(p - vec3(0,e.y,0)), value(p + vec3(0,0,e.z)) - value(p - vec3(0,0,e.z))) / size;
      float l = length(g);
      float lit = l > .001 ? .5 + .5 * max(0., dot(-g / l, normalize(-dir * size + vec3(-.25, .5, 0.)))) : .8;
      vec3 c = mix(vec3(.52, .1, .09), vec3(1., .74, .6), smoothstep(low, .95, v)) * lit;
      sum += left * k * c; left *= 1. - k;
    }
    t += stepSize;
  }
  color = vec4(sum, 1. - left);
  if (color.a < .01) discard;
}`;

export async function liveView(root, { view, settings, signal, facts, changed }) {
  const m = (await catalog('cine-heart')).models[0],
    [ny, nz, nx] = m.grid.shape,
    { zero, step } = m.grid,
    lut = Uint8Array.from(m.imageGray),
    n = m.frames.length;
  const panels = el('div', { class: 'ex-panels', 'data-n': 2 }),
    tray = el('div', { class: 'tray' }),
    wait = el('p', { class: 'ex-wait', role: 'status', text: 'Loading the scan…' });
  root.append(panels, tray);
  panels.append(wait);
  let done = 0;
  const volumes = await Promise.all(
    m.frames.map(async (f) => {
      const data = (await load(f.image, signal)).map((v) => lut[v]);
      wait.textContent = say('Loading') + ' ' + ++done + ' / ' + n;
      return volumeOf(data, [nx, nz, ny], [zero.x, zero.z, zero.y], [step.x, step.z, step.y], ['x', 'z', 'y']);
    }),
  );
  signal.throwIfAborted();
  wait.remove();
  const state = { frame: 0, cut: ['axial', 'coronal', 'sagittal'].includes(settings.cut) ? settings.cut : 'coronal', slide: +settings.slide || 0, low: 0.42, open: settings.open !== '0' };

  // ------------------------------------------------ the picture in 3D
  const canvas = el('canvas', { tabindex: '0', role: 'img', 'aria-label': 'Beating heart from MRI in three dimensions' });
  const model = panel('MRI in 3D', el('div', { class: 'ex-3d ex-dark' }, canvas)),
    picture = panel('');
  panels.append(model, picture);
  const renderer = new T.WebGLRenderer({ canvas, alpha: true });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(28, 1, 1, 2000),
    controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  const span = [nx * step.x, ny * step.y, nz * step.z];
  const textures = volumes.map((v) => {
    const t = new T.Data3DTexture(v.data, nx, nz, ny);
    Object.assign(t, { format: T.RedFormat, type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, unpackAlignment: 1, needsUpdate: true });
    return t;
  });
  // The texture runs column, row, slice, which is x, z, y on screen.
  const material = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    vertexShader: vertex,
    fragmentShader: fragment.replace('return texture(scan, p).r;', 'return texture(scan, p.xzy).r;'),
    side: T.BackSide,
    transparent: true,
    uniforms: {
      scan: { value: textures[0] },
      eye: { value: new T.Vector3() },
      grid: { value: new T.Vector3(nx, ny, nz) },
      size: { value: new T.Vector3(...span).multiplyScalar(1 / Math.max(...span)) },
      plane: { value: new T.Vector4(0, 0, 1, -99) },
      low: { value: state.low },
      dense: { value: 0.16 },
    },
  });
  const box = new T.Mesh(new T.BoxGeometry(1, 1, 1), material);
  box.scale.set(...span);
  scene.add(box);
  const normals = { axial: [0, -1, 0], coronal: [0, 0, 1], sagittal: [1, 0, 0] };
  const planes = [
    { id: 'axial', title: 'From below', across: [1, 0, 0], down: [0, 0, -1], width: span[0], height: span[2], slide: [-span[1] / 2, span[1] / 2] },
    { id: 'coronal', title: 'From the front', across: [1, 0, 0], down: [0, -1, 0], width: span[0], height: span[1], slide: [-span[2] / 2, span[2] / 2] },
    { id: 'sagittal', title: 'From the side', across: [0, 0, -1], down: [0, -1, 0], width: span[2], height: span[1], slide: [-span[0] / 2, span[0] / 2] },
  ];
  const now = () => planes.find((p) => p.id === state.cut);
  let raf = 0,
    timer = 0,
    running = false;
  const eye = new T.Vector3();
  function paint() {
    raf = 0;
    if (signal.aborted) return;
    const u = material.uniforms;
    u.scan.value = textures[state.frame];
    box.worldToLocal(eye.copy(camera.position)).addScalar(0.5);
    u.eye.value.copy(eye);
    u.low.value = state.low;
    const d = normals[state.cut];
    if (state.open) {
      const i = d.findIndex((v) => v),
        // Position of the cut in units of the box, along the viewing side
        w = state.slide / span[i] + 0.5;
      u.plane.value.set(...d, d[i] * w);
    } else u.plane.value.set(0, 0, 1, -99);
    renderer.render(scene, camera);
    const p = now(),
      n = normals[state.cut],
      middle = n.map((v) => Math.abs(v) * state.slide);
    slice.draw({ plane: { centre: middle.map((v, i) => v - (p.down[i] * p.height) / 2), across: p.across, down: p.down }, frame: p, gray: volumes[state.frame], labels: null, parts: [], words: say, fine: 300, clear: true });
    picture.name.textContent = say(p.title);
    out.textContent = say(m.frames[state.frame].percent + '% of the beat');
    slider.value = state.frame;
    panels.dataset.ready = '1';
  }
  const redraw = () => (raf ||= requestAnimationFrame(paint));
  const slice = slicer(picture, { label: 'The cut as a flat picture', signal, onStep: (k) => ((depth.value = +depth.value + k * 2), depth.oninput()) });
  controls.addEventListener('change', redraw);
  const watch = new ResizeObserver(() => {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1,
      ratio = Math.min(1.5, devicePixelRatio || 1) * (w * h > 5e5 ? 0.75 : 1);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    const first = camera.aspect === 1;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (first) look();
    paint();
  });
  function look() {
    const d = new T.Vector3(...normals[state.cut]).add(new T.Vector3(state.cut === 'sagittal' ? 0 : 0.4, state.cut === 'axial' ? 0 : 0.3, state.cut === 'sagittal' ? 0.5 : 0.1)).normalize();
    camera.position.copy(d.multiplyScalar(Math.hypot(...span) * 1.5 * Math.max(1, 0.95 / camera.aspect)));
    controls.update();
  }

  // ------------------------------------------------ tools
  const slider = el('input', { type: 'range', min: 0, max: n - 1, value: 0, 'aria-label': 'Moment' }),
    out = el('output'),
    start = el('button', { type: 'button', class: 'accent' });
  const face = () => start.replaceChildren(icon(running ? 'pause' : 'play'), el('span', { text: running ? 'Pause' : 'Play' }));
  let last = 0;
  function tick(t) {
    if (!running || signal.aborted) return;
    if (t - last > 55 && !document.hidden) {
      last = t;
      state.frame = (state.frame + 1) % n;
      paint();
    }
    timer = requestAnimationFrame(tick);
  }
  const play = (on) => {
    running = on;
    face();
    cancelAnimationFrame(timer);
    if (on) timer = requestAnimationFrame(tick);
  };
  start.onclick = () => play(!running);
  slider.oninput = () => {
    play(false);
    state.frame = +slider.value;
    paint();
  };
  const depth = el('input', { type: 'range', step: 1, 'aria-label': 'Depth' }),
    deep = el('output');
  depth.oninput = () => {
    state.slide = +depth.value;
    deep.textContent = (state.slide + ' mm').replace('-', '−');
    redraw();
    tell();
  };
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Direction of the cut' });
  const sync = () => {
    for (const b of seg.children) b.setAttribute('aria-pressed', String(b.dataset.cut === state.cut));
    [depth.min, depth.max] = now().slide.map(Math.round);
    depth.value = state.slide;
    deep.textContent = (state.slide + ' mm').replace('-', '−');
  };
  const tell = () => changed({ ...(state.cut !== 'coronal' && { cut: state.cut }), ...(state.slide && { slide: state.slide }), ...(!state.open && { open: 0 }) });
  for (const p of planes)
    seg.append(
      el('button', {
        type: 'button',
        text: p.title,
        'data-cut': p.id,
        onclick: () => {
          state.cut = p.id;
          state.slide = 0;
          sync();
          look();
          redraw();
          tell();
        },
      }),
    );
  const open = el('button', { type: 'button', 'aria-pressed': String(state.open), onclick: () => ((state.open = !state.open), open.setAttribute('aria-pressed', String(state.open)), redraw(), tell()) }, icon('cut'), el('span', { text: 'Cut open' }));
  tray.append(
    el('div', { class: 'ex-play' }, start, slider, out),
    seg,
    el('label', { class: 'ex-range' }, 'Depth', depth, deep),
    choice('What is shown', [['0.42', 'Bright blood'], ['0.28', 'Blood and tissue'], ['0.6', 'Brightest only']], '0.42', (v) => ((state.low = +v), redraw())),
    open,
  );
  sync();
  face();
  camera.aspect = (canvas.clientWidth || 1) / (canvas.clientHeight || 1);
  look();
  watch.observe(canvas);
  const volumesMl = m.frames.map((f) => f.volumeMl),
    most = Math.max(...volumesMl),
    least = Math.min(...volumesMl);
  facts.append(
    el(
      'div',
      { class: 'ex-fact' },
      el('h2', { text: 'Left atrium' }),
      el('p', { text: 'The only chamber the authors outlined by hand.' }),
      el('dl', {}, el('dt', { text: 'Fullest' }), el('dd', { text: milliliters(most) }), el('dt', { text: 'Emptiest' }), el('dd', { text: milliliters(least) })),
    ),
    el('p', { class: 'quiet', text: 'The red tint is added for the picture. MRI records signal strength, not colour.' }),
  );
  signal.addEventListener(
    'abort',
    () => {
      play(false);
      cancelAnimationFrame(raf);
      watch.disconnect();
      controls.dispose();
      for (const t of textures) t.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
    { once: true },
  );
  if (document.body.dataset.still !== 'true' && settings.play !== '0') play(true);
  return {
    set(next) {
      Object.assign(state, next);
      if ('frame' in next) play(false);
      sync();
      redraw();
    },
    report: () => (paint(), { frame: state.frame, frames: n, cut: state.cut, slide: state.slide, playing: running, lost: renderer.getContext().isContextLost() }),
  };
}
