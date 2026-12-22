// Recorded shoulder motion. Two CT bone surfaces follow the source's tracked poses, sample by sample.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { asset, studio, spheres, rods } from './motion-scene.js';
import { el } from './ui.js';

const BONE = 0xf5e7ce;
const MIDDLE = 0x5b9cf0;
const CLOSE = 0x0b3cc4;
const CLOSE_MM = 2; // Full color at and below this. Under 0.5% of stored values are smaller.
const SHOWN_MM = 6; // Distances above this keep the bone color
const vec = (a) => new T.Vector3().fromArray(a);
const degrees = (v) => Math.round(v) + '°';

export async function create(ctx) {
  const { m, signal, stage, select } = ctx;
  const [bytes, stored] = await Promise.all([
    asset(m.geometry.asset, signal),
    asset(m.distance.asset, signal),
  ]);
  const { scene: bones } = await new GLTFLoader().parseAsync(bytes, '');
  signal.throwIfAborted();
  // The published humerus axis runs from the elbow midpoint to the head center.
  const { HHC, LE, ME } = m.landmarksCt.humerus;
  const shaft = HHC.reduce((sum, v, k) => sum + (v - (LE[k] + ME[k]) / 2) ** 2, 0) ** 0.5 / 1000;
  const along = (p, y) => {
    const q = new T.Quaternion().fromArray(p, 3);
    return new T.Vector3(0, y, 0).applyQuaternion(q).add(vec(p)).toArray();
  };
  const elbow = m.humerus.map((p) => along(p, -shaft));
  const humerus = bones.getObjectByName('humerus');
  const scapula = bones.getObjectByName('scapula');
  if (!humerus || !scapula || m.humerus.length !== m.frameCount || m.scapula.length !== m.frameCount)
    throw Error('Bone surfaces and recorded poses disagree.');
  const view = studio(ctx, frame(bones, m, elbow, stage.clientWidth < 700));
  const { scene } = view;
  const material = (more) => new T.MeshStandardMaterial({ color: BONE, roughness: 0.68, ...more });
  humerus.material = material({ transparent: true });
  scapula.material = material({ vertexColors: true, color: 0xffffff, side: T.DoubleSide });
  const near = m.distance.vertices;
  const codes = new Uint8Array(stored, m.distanceOffset, m.frameCount * near.length);
  const bone = new T.Color(BONE),
    middle = new T.Color(MIDDLE),
    close = new T.Color(CLOSE),
    tint = new T.Color();
  const colors = new T.BufferAttribute(
    new Float32Array(scapula.geometry.attributes.position.count * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  for (let i = 0; i < colors.count; i++) colors.setXYZ(i, bone.r, bone.g, bone.b);
  scapula.geometry.setAttribute('color', colors);
  scene.add(humerus, scapula);

  const pale = () => new T.MeshStandardMaterial({ color: 0xc4dcf7, transparent: true, opacity: 0.36, depthWrite: false });
  const ghosts = [new T.Mesh(humerus.geometry, pale()), new T.Mesh(scapula.geometry, pale())];
  scene.add(...ghosts);
  function pose(node, p) {
    node.position.fromArray(p);
    node.quaternion.fromArray(p, 3);
  }
  pose(ghosts[0], m.humerus[0]);
  pose(ghosts[1], m.scapula[0]);

  const axes = rods(scene, 3);
  const done = rods(scene, m.frameCount);
  const ahead = rods(scene, m.frameCount);
  const dot = spheres(scene, 1, 0.009);
  const gold = new T.Color(0xffcb54),
    sky = new T.Color(0x56d3f3),
    gray = new T.Color(0xb9c6d6),
    dim = new T.Color(0x4a5d78);

  const key = (color, title) => el('span', {}, el('i', { style: 'background:' + color }), title);
  const axisKeys = [key('#ffcb54', 'Arm axis'), key('#56d3f3', 'Shoulder blade axis'), key('#b9c6d6', 'Torso axis')];
  const scale = el(
    'span',
    { class: 'shoulder-scale' },
    'Bone distance: ' + CLOSE_MM + ' mm or less',
    el('i', { 'aria-hidden': 'true' }),
    SHOWN_MM + ' mm or more',
  );
  const legend = el('div', { class: 'motion-key' }, ...axisKeys, scale);
  stage.append(el('span', { class: 'motion-frame-note', text: 'One participant · unsmoothed tracking' }));
  const values = Object.fromEntries(m.traces.map((t) => [t.id, t.values]));
  const readout = el('div', { class: 'shoulder-readout' });
  const cells = [
    ['elevation', 'Arm'],
    ['upward', 'Shoulder blade'],
    ['glenohumeral', 'Joint'],
  ].map(([id, name]) => {
    const value = el('b');
    readout.append(
      el('button', { type: 'button', title: 'Graph ' + m.traces.find((t) => t.id === id).title, onclick: () => select(id) }, el('span', { text: name }), value),
    );
    return [id, value];
  });
  stage.append(el('div', { class: 'shoulder-top' }, readout, legend));
  view.pick((ray) => {
    const hit = ray.intersectObjects([humerus, scapula], false)[0];
    if (hit) select(hit.object === humerus ? 'elevation' : 'upward');
  });

  const crowd = m.id === 'shoulder' ? comparison(m) : null;
  let current = 0,
    painted = false;
  function update(i, layers, trace) {
    current = i;
    pose(humerus, m.humerus[i]);
    pose(scapula, m.scapula[i]);
    const distance = layers.has('distance');
    humerus.material.opacity = distance ? 0.3 : 1;
    humerus.material.depthWrite = !distance;
    humerus.renderOrder = distance ? 1 : 0;
    if (distance || painted) {
      for (let k = 0; k < near.length; k++) {
        const mm = codes[i * near.length + k] * m.distance.stepMm;
        tint.copy(bone);
        if (distance && mm < SHOWN_MM) {
          const near01 = Math.min(1, (SHOWN_MM - mm) / (SHOWN_MM - CLOSE_MM));
          if (near01 < 0.5) tint.lerp(middle, near01 * 2);
          else tint.copy(middle).lerp(close, near01 * 2 - 1);
        }
        colors.setXYZ(near[k], tint.r, tint.g, tint.b);
      }
      colors.needsUpdate = true;
      painted = distance;
    }
    for (const g of ghosts) g.visible = layers.has('start');
    axes.mesh.visible = layers.has('axes');
    axes.start();
    axes.segment(along(m.humerus[i], 0.055), elbow[i], 0.0028, gold);
    axes.segment(along(m.scapula[i], -0.1), along(m.scapula[i], 0.055), 0.0028, sky);
    const at = m.scapula[i];
    axes.segment([at[0], at[1] - 0.1, at[2]], [at[0], at[1] + 0.055, at[2]], 0.0018, gray);
    axes.finish();
    const path = layers.has('path');
    done.mesh.visible = ahead.mesh.visible = dot.mesh.visible = path;
    if (path) {
      done.start();
      ahead.start();
      for (let k = 1; k < elbow.length; k++)
        (k <= i ? done : ahead).segment(elbow[k - 1], elbow[k], k <= i ? 0.0022 : 0.0013, k <= i ? gold : dim);
      done.finish();
      ahead.finish();
      dot.set(0, elbow[i], 0xffcb54);
      dot.commit();
    }
    for (const k of axisKeys) k.hidden = !layers.has('axes');
    scale.hidden = !distance;
    legend.hidden = !layers.has('axes') && !distance;
    for (const [id, node] of cells) {
      node.textContent = degrees(values[id][i]);
      node.parentElement.setAttribute('aria-pressed', String(trace.id === id));
    }
    crowd?.update(values.elevation[i], values.upward[i]);
    view.request();
  }
  const camera = view.camera;
  view.camera = (action) => {
    if (action === 'back') view.orient(-90, 0, view.pose().zoom);
    else if (action === 'joint') view.orient(view.pose().yaw, view.pose().pitch, 330);
    else return camera(action);
    ctx.changed();
  };
  const { person } = m;
  return {
    view,
    frames: null,
    update,
    panel: crowd?.element,
    toolbar: [
      ['front', 'Front', 'torso'],
      ['back', 'Back', 'body'],
      ['joint', 'Zoom to the joint', 'focus'],
    ],
    keys: {
      bones: ['bone', 'Bones', 'Humerus and scapula from CT'],
      distance: ['focus', 'Bone distance', 'Colors the socket and makes the arm bone see-through'],
      axes: ['axis', 'Axes', 'Lines used for the angles'],
      path: ['track', 'Elbow path', 'Whole recording, bright up to now'],
      start: ['hidden', 'Starting position', 'Pale bones at the first sample'],
    },
    limits: [
      m.method,
      `Participant ${person.id}: ${person.sex === 'M' ? 'male' : 'female'}, ${person.age} years, ${person.arm} arm, one of 20 healthy volunteers. Trial ${m.trial}.`,
      'Bone positions are measured. Angles, distances and the comparison were calculated for this atlas from the published poses and axes.',
      'The view keeps the torso axes of the first sample upright and does not follow later torso movement.',
      ...m.limits,
    ],
    note: 'Measured bone positions. Calculated angles and distances.',
    report: () => ({
      visible: 2,
      trial: m.trial,
      participant: person.id,
      elevationDeg: values.elevation[current],
      scapulaUpwardDeg: values.upward[current],
      glenohumeralDeg: values.glenohumeral[current],
      closestBoneDistanceMm: values.gap[current],
      ...(crowd ? { participantsCompared: m.people.list.length } : {}),
    }),
  };
}

// Fits the view around both bones at the start, middle and end, and the whole elbow path.
function frame(bones, m, elbow, narrow) {
  const yaw = 62;
  const box = new T.Box3();
  for (const p of elbow) box.expandByPoint(vec(p));
  for (const i of [0, m.frameCount >> 1, m.frameCount - 1])
    for (const id of ['humerus', 'scapula']) {
      const { geometry } = bones.getObjectByName(id);
      geometry.computeBoundingBox();
      const pose = new T.Matrix4().compose(
        vec(m[id][i]),
        new T.Quaternion().fromArray(m[id][i], 3),
        new T.Vector3(1, 1, 1),
      );
      box.union(geometry.boundingBox.clone().applyMatrix4(pose));
    }
  const size = box.getSize(new T.Vector3());
  const center = box.getCenter(new T.Vector3());
  // The number boxes sit above the bones on a narrow screen.
  if (narrow) center.y += size.y * 0.06;
  const turn = T.MathUtils.degToRad(yaw);
  return {
    height: size.y * (narrow ? 1.22 : 1.1),
    width: (size.x * Math.cos(turn) + size.z * Math.sin(turn)) * 1.08,
    yaw,
    pitch: 8,
    target: center.toArray(),
  };
}

// Recorded arm raises of all participants on one pair of axes.
function comparison(m) {
  const W = 300,
    H = 190,
    left = 34,
    bottom = 28;
  const x = (v) => left + (v / 165) * (W - left - 8);
  const y = (v) => H - bottom - ((v + 15) / 85) * (H - bottom - 8);
  const NS = 'http://www.w3.org/2000/svg';
  const make = (name, attrs, text) => {
    const n = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text) n.textContent = text;
    return n;
  };
  const svg = make('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Shoulder blade upward rotation against arm elevation for 20 participants' });
  for (const v of [0, 30, 60]) {
    svg.append(make('line', { x1: left, x2: W - 8, y1: y(v), y2: y(v), class: 'grid' }));
    svg.append(make('text', { x: left - 6, y: y(v) + 4, 'text-anchor': 'end' }, v + '°'));
  }
  for (const v of [0, 50, 100, 150]) svg.append(make('text', { x: x(v), y: H - 10, 'text-anchor': 'middle' }, v + '°'));
  const line = (p) => p.elevation.map((v, i) => (i ? 'L' : 'M') + x(v).toFixed(1) + ' ' + y(p.upward[i]).toFixed(1)).join('');
  const { list } = m.people;
  const mine = list.find((p) => p.id === m.person.id);
  const paths = new Map(list.map((p) => [p, make('path', { d: line(p) })]));
  svg.append(...list.filter((p) => p !== mine).map((p) => paths.get(p)), paths.get(mine));
  paths.get(mine).classList.add('mine');
  const point = make('circle', { r: 5 });
  svg.append(point);
  // Closest listed sample to 90 degrees, without interpolation.
  const at90 = list
    .map((p) => p.upward[p.elevation.reduce((best, v, i) => (Math.abs(v - 90) < Math.abs(p.elevation[best] - 90) ? i : best), 0)])
    .sort((a, b) => a - b);
  const summary = `With the arm near 90°, the shoulder blade is turned up by ${degrees(at90[0])} to ${degrees(at90.at(-1))}, median ${degrees((at90[9] + at90[10]) / 2)}.`;
  const caption = el('p', { class: 'shoulder-caption', role: 'status', text: summary });
  svg.addEventListener('pointermove', (e) => {
    const box = svg.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W,
      py = ((e.clientY - box.top) / box.height) * H;
    let best = null,
      gap = 14;
    for (const p of list)
      for (let i = 0; i < p.elevation.length; i++) {
        const d = Math.hypot(x(p.elevation[i]) - px, y(p.upward[i]) - py);
        if (d < gap) [gap, best] = [d, [p, i]];
      }
    for (const [p, node] of paths) node.classList.toggle('on', p === best?.[0]);
    caption.textContent = best
      ? `${best[0].id}, ${best[0].sex === 'M' ? 'male' : 'female'}, ${best[0].age} years: arm ${degrees(best[0].elevation[best[1]])}, shoulder blade ${degrees(best[0].upward[best[1]])}.`
      : summary;
  });
  svg.addEventListener('pointerleave', () => {
    for (const node of paths.values()) node.classList.remove('on');
    caption.textContent = summary;
  });
  const element = el(
    'section',
    { class: 'shoulder-crowd' },
    el('h3', { text: 'All 20 participants' }),
    el('p', { text: 'Shoulder blade upward rotation as the arm goes up' }),
    svg,
    el('p', { class: 'shoulder-axis', text: 'Arm elevation' }),
    el('div', { class: 'shoulder-key' }, el('span', { class: 'mine' }, el('i'), 'Shown here'), el('span', {}, el('i'), 'Others')),
    caption,
  );
  return {
    element,
    update(elevation, upward) {
      point.setAttribute('cx', x(elevation));
      point.setAttribute('cy', y(upward));
    },
  };
}
