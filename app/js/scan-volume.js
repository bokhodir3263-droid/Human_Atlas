// Opaque 3D view of a stored scan with one movable cut.
// The cut face shows stored gray values. Behind it, voxels at or above a chosen display level
// form a shaded surface. Loose pieces and the scan container can be hidden. Both are viewing
// settings. They do not separate tissues and change no stored value.
import * as THREE from 'three';
import { el, drawn } from './ui.js';
import { scanOpening } from './scan-views.mjs';
import { keepSharp } from './sharp.js';

const AXES = ['x', 'y', 'z'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const fragment = `
precision highp float;
precision highp sampler3D;
uniform sampler3D scan, blocks, keep;
uniform vec3 size, low, high;
uniform bool all;
uniform mat3 turn;
uniform vec2 span;
uniform float level;
uniform int cutAxis;
in vec2 point;
out vec4 result;
float value(vec3 p){return texture(scan,p/size).r;}
float kept(vec3 p){return all?.5:texelFetch(keep,min(ivec3(p)/2,textureSize(keep,0)-1),0).r;}
void main(){
  float reach=length(size);
  vec3 dir=turn*vec3(0.,0.,1.);
  vec3 from=size*.5+turn*vec3(point*span,-reach);
  vec3 safe=mix(dir,vec3(1e-6),lessThan(abs(dir),vec3(1e-6)));
  vec3 a=(low-from)/safe,b=(high-from)/safe;
  vec3 first=min(a,b),last=max(a,b);
  float t=max(max(first.x,first.y),first.z),end=min(min(last.x,last.y),last.z);
  if(end<=t){result=vec4(0.);return;}
  vec3 enter=from+dir*(t+.01);
  vec3 at=clamp(enter,vec3(0.),size-1.);
  float stored=texelFetch(scan,ivec3(at),0).r,member=kept(at);
  // The open face, and any place where tissue meets the edge of the stored box.
  // Space enclosed by the piece shows its stored values too.
  if(member>.9||(member>.1&&stored>=level)){
    bool cut=first[cutAxis]>=t-1e-4;
    result=vec4(vec3(stored)*(cut?1.:.72),1.);
    return;
  }
  float before=t;
  for(int i=0;i<1800;i++){
    if(t>=end)break;
    vec3 p=from+dir*t;
    ivec3 cell=ivec3(clamp(p,vec3(0.),size-1.))/8;
    if(texelFetch(blocks,cell,0).r<level){
      vec3 edge=(vec3(cell)+step(0.,safe))*8.;
      vec3 exit=(edge-from)/safe;
      t=max(t+.5,min(min(exit.x,exit.y),exit.z)+.01);
      before=t;
      continue;
    }
    if(value(p)>=level&&kept(clamp(p,vec3(0.),size-1.))>.1){
      float near=before,far=t;
      for(int k=0;k<6;k++){float mid=(near+far)*.5;if(value(from+dir*mid)>=level)far=mid;else near=mid;}
      p=from+dir*far;
      vec3 e=vec3(1.5,0.,0.);
      vec3 slope=vec3(value(p+e.xyy)-value(p-e.xyy),value(p+e.yxy)-value(p-e.yxy),value(p+e.yyx)-value(p-e.yyx));
      vec3 normal=length(slope)>1e-4?-normalize(slope):-dir;
      vec3 light=normalize(turn*vec3(-.45,.6,-1.));
      float lit=.2+.72*max(dot(normal,light),0.)+.12*max(dot(normal,-dir),0.);
      float deep=clamp((far-max(max(first.x,first.y),first.z))/reach,0.,1.);
      result=vec4(vec3(.86,.78,.70)*lit*(1.-.45*deep),1.);
      return;
    }
    before=t;
    t+=.9;
  }
  result=vec4(0.);
}`;

export function scanModel(host, item, { voxels, map, first, find }, state) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, premultipliedAlpha: true });
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  const texture = (data, size, filter) => {
    const t = new THREE.Data3DTexture(data, ...size);
    t.format = THREE.RedFormat;
    t.minFilter = t.magFilter = filter;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    return t;
  };
  const scan = texture(voxels, item.size, THREE.LinearFilter);
  const blocks = texture(map.data, map.size, THREE.NearestFilter);
  let piece = first,
    keep = texture(piece.data, piece.size, THREE.NearestFilter);
  const size = new THREE.Vector3(...item.size);
  const uniforms = {
    scan: { value: scan },
    blocks: { value: blocks },
    keep: { value: keep },
    all: { value: false },
    size: { value: size },
    low: { value: new THREE.Vector3() },
    high: { value: size.clone() },
    turn: { value: new THREE.Matrix3() },
    span: { value: new THREE.Vector2(1, 1) },
    level: { value: 0.5 },
    cutAxis: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms,
    vertexShader: 'out vec2 point;void main(){point=position.xy;gl_Position=vec4(position,1.);}',
    fragmentShader: fragment,
  });
  const plane = new THREE.PlaneGeometry(2, 2);
  const quad = new THREE.Mesh(plane, material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const camera = new THREE.Camera();

  const view = { zoom: 100, all: false, ...scanOpening[item.organ], level: item.surfaceLevel };
  if (state?.length >= 6) {
    const [yaw, pitch, zoom, axis, cut, level, ...rest] = state;
    const n = [yaw, pitch, zoom, cut, level].map(Number);
    if (n.every(Number.isFinite) && AXES.includes(axis))
      Object.assign(view, {
        yaw: clamp(n[0], -180, 180),
        pitch: clamp(n[1], -180, 180),
        zoom: clamp(n[2], 60, 500),
        axis,
        cut: clamp(n[3], 0, 100),
        level: clamp(Math.round(n[4]), 1, 255),
        all: rest.includes('all'),
      });
  }

  let timer, frame, playing;
  const held = new THREE.Vector2();
  function paint(moves) {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    if (moves) sharp.frame();
    else sharp.rest();
    const { x, y } = renderer.getSize(held);
    if (x !== width || y !== height) renderer.setSize(width, height, false);
    const axis = AXES.indexOf(view.axis);
    // Columns: screen right, screen up and depth in file axes. Screen down follows file z, as in
    // the slices. Right, up and depth form a left-handed set, so one column is negated to show
    // right-handed file axes without mirroring the organ.
    const turn = new THREE.Matrix4()
      .makeRotationZ((view.yaw * Math.PI) / 180)
      .multiply(new THREE.Matrix4().makeRotationX(((view.pitch - 90) * Math.PI) / 180))
      .multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
    uniforms.turn.value.setFromMatrix4(turn);
    const reach = (Math.max(Math.hypot(size.x, size.y), size.z) * 0.53 * 100) / view.zoom;
    uniforms.span.value.set(width > height ? (reach * width) / height : reach, width > height ? reach : (reach * height) / width);
    uniforms.level.value = (view.level - 0.5) / 255;
    uniforms.cutAxis.value = axis;
    uniforms.all.value = view.all;
    // Open the side that faces the viewer.
    const towards = new THREE.Vector3(0, 0, 1).applyMatrix3(uniforms.turn.value).getComponent(axis);
    const at = Math.round((view.cut / 100) * item.size[axis]);
    uniforms.low.value.set(0, 0, 0);
    uniforms.high.value.copy(size);
    if (view.cut > 0) {
      const from = towards > 0 ? at : item.size[axis] - at;
      if (towards > 0) uniforms.low.value.setComponent(axis, Math.min(from, item.size[axis] - 1));
      else uniforms.high.value.setComponent(axis, Math.max(from, 1));
      caption.textContent = `Cut at ${view.axis} = ${clamp(from, 1, item.size[axis])} of ${item.size[axis]}. The flat face shows stored values.`;
    } else caption.textContent = 'Uncut. Shaded from the display level.';
    canvas.setAttribute('aria-label', `3D view of the scan. ${item.title}. ${caption.textContent}`);
    renderer.render(scene, camera);
    host.dataset.ready = '1';
  }
  // Every pixel looks through the whole scan, so a slow computer may go below one pixel per point here.
  const sharp = keepSharp(renderer, 2, 0.8);
  function moving() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      sharp.resume();
      paint(true);
    });
    clearTimeout(timer);
    timer = setTimeout(() => (frame = requestAnimationFrame(() => paint(false))), 180);
  }

  const caption = el('div', { class: 'idline' });
  const stage = el('div', { class: 'scan-stage' }, canvas);
  const range = (label, min, max, key) => {
    const input = el('input', { type: 'range', min, max, step: key === 'cut' ? '0.5' : '1', value: String(view[key]) });
    input.oninput = () => {
      stop();
      view[key] = +input.value;
      moving();
    };
    return { input, node: el('label', { text: label }, input) };
  };
  const cut = range('Cut depth', '0', '100', 'cut');
  const level = range('Display level', '1', '255', 'level');
  // The connected piece depends on the level, so the worker finds it again after a change.
  let wanted, waiting;
  function refind() {
    clearTimeout(waiting);
    waiting = setTimeout(async () => {
      const asked = (wanted = view.level);
      const next = await find(asked);
      if (!next || asked !== wanted || !host.isConnected || disposed) return;
      piece = next;
      const old = keep;
      uniforms.keep.value = keep = texture(piece.data, piece.size, THREE.NearestFilter);
      old.dispose();
      describe();
      moving();
    }, 140);
  }
  let disposed = false;
  level.input.addEventListener('input', refind);
  const every = el('input', { type: 'checkbox' });
  every.checked = view.all;
  every.onchange = () => {
    view.all = every.checked;
    describe();
    moving();
  };
  const loose = el('span');
  function describe() {
    const share = piece.hidden * 100;
    loose.textContent = view.all
      ? 'Show everything in the scan box'
      : `Also show loose pieces around the organ (${share < 0.1 ? 'less than 0.1' : share.toFixed(1)}% of the box is hidden)`;
  }
  describe();
  const axes = AXES.map((axis) =>
    el('button', {
      type: 'button',
      text: axis,
      'data-axis': axis,
      'aria-label': 'Cut along file axis ' + axis,
      'aria-pressed': String(axis === view.axis),
      onclick: () => {
        view.axis = axis;
        for (const b of axes) b.setAttribute('aria-pressed', String(b.dataset.axis === axis));
        moving();
      },
    }),
  );
  function stop() {
    cancelAnimationFrame(playing);
    playing = null;
    play.textContent = 'Slice through';
    play.setAttribute('aria-pressed', 'false');
  }
  const play = el('button', {
    type: 'button',
    class: 'accent',
    text: 'Slice through',
    'aria-pressed': 'false',
    onclick: () => {
      if (playing) return stop();
      play.textContent = 'Pause';
      play.setAttribute('aria-pressed', 'true');
      let last = performance.now();
      const run = (now) => {
        // One pass takes eight seconds.
        view.cut = (view.cut + (Math.max(0, Math.min(100, now - last)) / 8000) * 100) % 100;
        last = now;
        cut.input.value = String(view.cut);
        sharp.resume();
        paint(true);
        playing = requestAnimationFrame(run);
      };
      playing = requestAnimationFrame(run);
    },
  });
  if (state?.includes('play')) queueMicrotask(() => play.click());
  const pointers = new Map();
  let gap = 0;
  canvas.onpointerdown = (e) => {
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    canvas.setPointerCapture(e.pointerId);
    gap = 0;
  };
  canvas.onpointermove = (e) => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) {
      const [p, q] = [...pointers.values()];
      const now = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (gap) view.zoom = clamp((view.zoom * now) / gap, 60, 500);
      gap = now;
    } else spin((e.clientX - old[0]) * 0.45, (e.clientY - old[1]) * 0.45);
    moving();
  };
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId);
    gap = 0;
  };
  const wrap = (v) => ((((v + 180) % 360) + 360) % 360) - 180;
  function spin(x, y) {
    view.yaw = wrap(view.yaw + x);
    view.pitch = wrap(view.pitch + y);
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      view.zoom = clamp(view.zoom * Math.exp(-e.deltaY * 0.0015), 60, 500);
      moving();
    },
    { passive: false },
  );
  canvas.onkeydown = (e) => {
    const step = e.shiftKey ? 20 : 5;
    const keys = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (keys[e.key]) spin(...keys[e.key]);
    else if (e.key === '+' || e.key === '=') view.zoom = clamp(view.zoom * 1.15, 60, 500);
    else if (e.key === '-') view.zoom = clamp(view.zoom / 1.15, 60, 500);
    else return;
    e.preventDefault();
    moving();
  };
  host.replaceChildren(
    stage,
    el(
      'div',
      { class: 'tray scan-cut' },
      play,
      el('div', { class: 'scan-axes', role: 'group', 'aria-label': 'Cut along' }, el('span', { text: 'Cut along' }), ...axes),
      cut.node,
      level.node,
      el('label', { class: 'check scan-all' }, every, loose),
      caption,
      ...(view.note ? [el('small', { class: 'scan-note', text: view.note })] : []),
      drawn(
 'Drag to turn, scroll or pinch to zoom. Voxels at or above the display level are drawn. The level starts at the value that best splits this scan into two gray groups. It marks no tissue boundary. Loose pieces, such as the scan container, are hidden until you tick the box. The shading color is chosen by the atlas.',
      ),
    ),
  );
  const watch = new ResizeObserver(moving);
  watch.observe(stage);
  paint(false);
  if (view.level !== item.surfaceLevel) refind();
  return {
    report: () => ({
      yaw: Math.round(view.yaw),
      pitch: Math.round(view.pitch),
      zoom: Math.round(view.zoom),
      axis: view.axis,
      cut: +view.cut.toFixed(1),
      displayLevel: view.level,
      loosePiecesShown: view.all,
      hiddenShare: +piece.hidden.toFixed(4),
      playing: !!playing,
      rendered: host.dataset.ready === '1' && !renderer.getContext().isContextLost(),
    }),
    play(on) {
      if (on !== !!playing) play.click();
    },
    state: () =>
      [Math.round(view.yaw), Math.round(view.pitch), Math.round(view.zoom), view.axis, +view.cut.toFixed(1), view.level, ...(view.all ? ['all'] : [])].join(','),
    dispose() {
      disposed = true;
      clearTimeout(waiting);
      keep.dispose();
      watch.disconnect();
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(playing);
      scan.dispose();
      blocks.dispose();
      material.dispose();
      plane.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      delete host.dataset.ready;
      host.replaceChildren();
    },
  };
}
