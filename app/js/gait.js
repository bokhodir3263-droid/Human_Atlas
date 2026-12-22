import { sitePosition, markerOffset } from './motion-records.mjs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { asset, studio, spheres, rods, up } from './motion-scene.js';
import { el } from './ui.js';

const tones = { r: 0xff8367, l: 0x56d3f3 };
const metrics = {
  pelvis: 'pelvis_tilt',
  torso: 'lumbar_extension',
  femur: 'hip_flexion',
  tibia: 'knee_angle',
  patella: 'knee_angle',
  calcn: 'ankle_angle',
  talus: 'ankle_angle',
  toes: 'ankle_angle',
  humerus: 'arm_flex',
  ulna: 'elbow_flex',
  radius: 'pro_sup',
  hand: 'pro_sup',
};
const v = () => new T.Vector3();
export async function create(ctx) {
  const { m, signal, stage, select } = ctx;
  const [series, bytes] = await Promise.all([asset(m.asset, signal, true), asset(m.geometry.asset, signal)]);
  const { frames } = series;
  const { scene: body } = await new GLTFLoader().parseAsync(bytes, '');
  signal.throwIfAborted();
  const run = m.id === 'running',
    squat = m.id === 'squat',
    hasForces = !!frames[0].ground;
  const scale = run ? 2000 : 1000;
  const pelvis = frames[Math.floor(frames.length / 2)].bodies[0];
  const target = [pelvis[0], squat ? 0.98 : run ? 1 : 0.9, pelvis[2]];
  const view = studio(ctx, {
    height: squat ? 2.3 : run ? 2.32 : 2.13,
    width: 1.68,
    yaw: squat ? 57 : 24,
    pitch: 9,
    target,
  });
  const { scene, controls, cam } = view;
  const nodes = m.bodies.map((b) => body.getObjectByName(b.id));
  if (nodes.some((n) => !n) || frames.length !== m.frameCount)
    throw Error('Model and fitted motion disagree.');
  const meshes = [];
  nodes.forEach((node, i) => {
    node.traverse((o) => {
      if (!o.isMesh) return;
      o.material.dispose();
      o.material = new T.MeshStandardMaterial({ color: 0xfce8ca, side: T.DoubleSide, roughness: 0.68 });
      o.userData.group = i;
      meshes.push(o);
    });
  });
  scene.add(body);
  const grid = new T.GridHelper(7, 28, 0x526881, 0x36465d);
  grid.position.set(target[0], -0.006, target[2]);
  grid.material.transparent = true;
  grid.material.opacity = 0.48;
  scene.add(grid);
  const markers = spheres(scene, m.markers.length, 0.011);
  const joints = spheres(scene, m.joints.length, 0.014);
  const center = spheres(scene, 1, 0.021);
  const lines = rods(
    scene,
    Math.max(...frames.map((f) => f.muscles.reduce((n, path) => n + path.length - 1, 0))),
  );
  const highlight = spheres(scene, 1, 0.025);
  const actualMarker = spheres(scene, 1, 0.012);
  const fitted = spheres(scene, 1, 0.011);
  const gap = rods(scene, 1);
  const activePath = rods(scene, frames.length);
  const modelPath = rods(scene, frames.length);
  const gold = new T.Color(0xffcb54),
    green = new T.Color(0xb3ff87);
  const massSite = { type: 'mass', name: 'Mass center' };
  const jointSites = m.joints.map((j, index) => ({ type: 'joint', index, name: j.title }));
  let trajectory;
  const pathLength = Math.round(m.fps * 0.5);
  function trail(source, i, site, model) {
    const start = Math.max(0, i - pathLength);
    source.start();
    let prev;
    const tone = site.type === 'marker' && !model ? green : gold;
    for (let k = start; k <= i; k++) {
      const pos = model ? markerOffset(frames[k], site).fitted : sitePosition(frames[k], site);
      if (prev) source.segment(prev, pos, 0.0036, tone);
      prev = pos;
    }
    source.finish();
    return start;
  }
  const bright = new T.Color(0xfdd270),
    dim = new T.Color(0x67516a);
  const muscles = m.muscles.map((x) => new T.Color(x.side === 'r' ? 0xf25341 : 0x42bad4));
  const pathIds = [];
  const forces = (hasForces ? ['r', 'l'] : []).map((side) => {
    const arrow = new T.ArrowHelper(up, v(), 0.5, tones[side]);
    const tube = rods(scene, 1);
    const base = spheres(scene, 1, 0.016);
    scene.add(arrow);
    return { side, arrow, base, tube };
  });
  const label = run
    ? 'Fitted run · negative knee flexion angles'
    : squat
      ? 'Fitted squat · no force data'
      : 'Fitted motion · marker RMS ' + m.checks.markerRmsMm.toFixed(1) + ' mm';
  const note = el('span', {
    class: 'motion-frame-note',
    text: label,
  });
  stage.append(note);
  const legend = el('div', { class: 'motion-key' });
  for (const [side, name] of [
    ['r', 'Right'],
    ['l', 'Left'],
  ])
    legend.append(el('span', { 'data-side': side }, el('i'), name));
  const extra = el('span', { text: 'Force · 1 m per ' + scale / 1000 + ' kN' });
  const key = (color, title) => el('span', {}, el('i', { style: 'background:' + color }), title);
  const measuredKey = key('#b3ff87', 'Optical marker');
  const modelKey = key('#ffcb54', 'Fitted site');
  legend.append(extra, measuredKey, modelKey);
  stage.append(legend);
  const jointLabel = el('div', { class: 'motion-tag', hidden: true });
  stage.append(jointLabel);
  const jointPoint = v();
  function placeLabel() {
    if (!highlight.mesh.visible && !actualMarker.mesh.visible) {
      jointLabel.hidden = true;
      return;
    }
    const p = jointPoint.clone().project(cam);
    jointLabel.hidden = Math.abs(p.x) > 0.7 || Math.abs(p.y) > 0.88;
    jointLabel.style.left = 50 + p.x * 50 + '%';
    jointLabel.style.top = 50 - p.y * 50 + '%';
    jointLabel.classList.toggle('reversed', p.x > 0.08);
  }
  controls.addEventListener('change', placeLabel);
  view.pick((ray) => {
    for (const [mesh, sites, metric] of [
      [markers.mesh, m.markers, (s) => 'fit_' + s.id],
      [joints.mesh, m.joints, (s) => 'joint_' + s.id + '_y'],
    ]) {
      if (!mesh.visible) continue;
      mesh.computeBoundingSphere();
      const hit = ray.intersectObject(mesh, false)[0];
      if (hit) {
        select(metric(sites[hit.instanceId]));
        return;
      }
    }
    if (center.mesh.visible) {
      center.mesh.computeBoundingSphere();
      if (ray.intersectObject(center.mesh, false).length) {
        select('com_y');
        return;
      }
    }
    if (lines.mesh.visible) {
      lines.mesh.computeBoundingSphere();
      const hit = ray.intersectObject(lines.mesh, false)[0];
      if (hit) {
        select(m.muscles[pathIds[hit.instanceId]].trace);
        return;
      }
    }
    if (!body.visible) return;
    const mesh = ray.intersectObjects(meshes, false)[0]?.object;
    if (!mesh) return;
    const b = m.bodies[mesh.userData.group];
    const k = metrics[b.id.replace(/_[rl]$/, '')];
    if (k) select(k + (b.side ? '_' + b.side : ''));
  });
  const bounds = frames.map((f) => f.bodies[0][0]);
  const footing = el(
    'div',
    { class: 'motion-footing' },
    el('b', { text: 'Vertical force · ' + scale / 1000 + ' kN scale' }),
  );
  const loads = ['r', 'l'].map((side) => {
    const title = (side === 'r' ? 'Right' : 'Left') + ' vertical ground reaction force';
    const bar = el('i'),
      out = el('strong');
    footing.append(
      el(
        'button',
        {
          title,
          'aria-label': 'Graph ' + title.toLowerCase(),
          onclick: () => select('ground_force_' + side + '_vy'),
        },
        el('small', { text: side.toUpperCase() }),
        bar,
        out,
      ),
    );
    return { side, bar, out };
  });
  stage.append(footing);
  let visibleForces = [],
    current;
  function update(i, layers, trace) {
    const f = frames[i];
    current = f;
    body.visible = layers.has('bones');
    grid.visible = layers.has('grid');
    markers.mesh.visible = layers.has('markers');
    joints.mesh.visible = layers.has('joints');
    lines.mesh.visible = layers.has('muscles');
    center.mesh.visible = layers.has('center');
    extra.hidden = !layers.has('forces');
    const joint = m.joints.findIndex((j) => j.id === trace.joint);
    const on = layers.has('trail'),
      site = trace.site || jointSites[joint] || massSite;
    const marker = site.type === 'marker';
    const focus = sitePosition(f, site);
    const diff = marker ? markerOffset(f, site) : null;
    activePath.mesh.visible = on;
    modelPath.mesh.visible = marker && on;
    actualMarker.mesh.visible = fitted.mesh.visible = gap.mesh.visible = marker;
    measuredKey.hidden = !marker;
    modelKey.hidden = !marker && !on;
    legend.hidden = !layers.has('forces') && !lines.mesh.visible && !marker && !on;
    if (diff) {
      actualMarker.set(0, focus, 0xb3ff87);
      actualMarker.commit();
      fitted.set(0, diff.fitted, 0xffcb54);
      fitted.commit();
      gap.start();
      gap.segment(focus, diff.fitted, 0.0027, gold);
      gap.finish();
    }
    const start = on ? trail(activePath, i, site, false) : i;
    if (on && marker) trail(modelPath, i, site, true);
    trajectory = {
      type: site.type,
      name: site.name,
      positionM: focus,
      basis: marker ? 'Recorded optical marker' : 'Fitted model in ground',
      trailSamples: on ? i - start + 1 : 0,
      ...(on ? { firstFrame: start, fromM: sitePosition(frames[start], site) } : {}),
      ...(diff ? { fittedM: diff.fitted, gapMm: diff.distanceMm } : {}),
    };
    highlight.mesh.visible = !marker && (joint >= 0 || !!trace.site || on);
    if (highlight.mesh.visible || marker) {
      if (!marker) {
        highlight.set(0, focus, 0xffcb54);
        highlight.commit();
      }
      jointPoint.fromArray(focus);
      const title = site.name + (diff ? ' · ' + diff.distanceMm.toFixed(1) + ' mm' : '');
      if (jointLabel.dataset.label !== title) jointLabel.textContent = jointLabel.dataset.label = title;
    }
    for (let k = 0; k < nodes.length; k++) {
      const a = f.bodies[k],
        node = nodes[k];
      node.position.fromArray(a);
      node.quaternion.fromArray(a, 3);
    }
    for (const mesh of meshes) {
      const b = m.bodies[mesh.userData.group];
      mesh.material.color.set(joint >= 0 && m.joints[joint].child === b.id ? 0xffc260 : 0xf5e7ce);
    }
    if (markers.mesh.visible) {
      f.markers.forEach((p, k) => markers.set(k, p, 0xb3ff87));
      markers.commit();
    }
    if (joints.mesh.visible) {
      f.joints.forEach((p, k) => joints.set(k, p, 0xd7a1ff));
      joints.commit();
    }
    if (center.mesh.visible) {
      center.set(0, f.centerOfMass, 0xffdf74);
      center.commit();
    }
    if (lines.mesh.visible) {
      lines.start();
      pathIds.length = 0;
      for (const [k, path] of f.muscles.entries()) {
        const active = m.muscles[k].id === trace.muscle;
        const c = active ? bright : trace.muscle ? dim : muscles[k];
        for (let j = 1; j < path.length; j++) {
          if (path[j].every((v, l) => Math.abs(v - path[j - 1][l]) < 1e-7)) continue;
          lines.segment(path[j - 1], path[j], active ? 0.007 : 0.0031, c);
          pathIds.push(k);
        }
      }
      lines.finish();
    }
    footing.hidden = !layers.has('forces');
    if (!footing.hidden)
      for (const { side, bar, out } of loads) {
        const load = f.ground[side].force[1];
        bar.style.setProperty('--load', Math.min(100, Math.max(0, (100 * load) / scale)) + '%');
        out.textContent = Math.round(load) + ' N';
      }
    visibleForces = [];
    for (const { side, arrow, base, tube } of forces) {
      const g = f.ground[side],
        force = v().fromArray(g.force),
        mag = force.length();
      arrow.visible =
        base.mesh.visible =
        tube.mesh.visible =
          !!(layers.has('forces') && g.point && mag >= 10);
      if (arrow.visible) {
        visibleForces.push(side);
        const p = v().fromArray(g.point),
          d = force.normalize(),
          h = Math.min(mag / (2 * scale), 0.064);
        arrow.position.copy(p);
        arrow.setDirection(d);
        arrow.setLength(mag / scale, h, h * 0.53);
        base.set(0, g.point, tones[side]);
        base.commit();
        tube.start();
        tube.segment(
          g.point,
          p
            .clone()
            .addScaledVector(d, mag / scale - h)
            .toArray(),
          0.0055,
          new T.Color(tones[side]),
        );
        tube.finish();
      }
    }
    const newX = layers.has('follow') ? bounds[i] : (bounds[0] + bounds.at(-1)) * 0.5;
    cam.position.x += newX - controls.target.x;
    controls.target.x = newX;
    controls.update();
    cam.updateMatrixWorld();
    placeLabel();
    view.request();
  }
  return {
    view,
    frames,
    update,
    toolbar: [
      ['side', 'Side', 'body'],
      ['front', 'Front', 'torso'],
    ],
    keys: {
      bones: ['bone', 'Skeleton', m.bodies.length + ' model bodies'],
      muscles: ['muscles', 'Muscle paths', m.muscles.length + ' modeled paths'],
      ...(hasForces
        ? { forces: ['inlet', 'Ground forces', (run ? 'Supplied' : 'Measured') + ' vectors ≥ 10 N'] }
        : {}),
      ...(m.markers.length
        ? { markers: ['track', 'Markers', m.markers.length + ' optical measurements'] }
        : {}),
      joints: ['axis', 'Joint sites', m.joints.length + ' model positions'],
      trail: ['track', 'Trace motion', 'Last 0.5 s · selected point or mass center'],
      center: ['marker', 'Mass center', 'From the fitted model'],
      grid: ['grid', 'Floor grid', '25 cm spacing'],
      follow: ['focus', 'Track pelvis', 'Keep the model centered'],
    },
    limits: [
      m.method,
      label,
      'Trajectory segments connect consecutive available samples in the original ground frame. No track continues across a playback loop. Joint origins are coordinates on the fitted child body. Center of mass comes from the model.',
      m.markers.length
        ? 'Select a green optical marker to show its matching gold model site and their 3D distance in millimeters. This includes movement of skin, placement and fitting differences. It is not a measure of joint error.'
        : '',
      ...m.limits,
      (hasForces ? 'Arrows are hidden below 10 N. ' : '') +
        'Display radii of markers and paths are illustrative.',
    ],
    note: label,
    report: () => ({
      visible: body.visible ? new Set(meshes.map((mesh) => mesh.userData.group)).size : 0,
      bodies: m.bodies.length,
      forceScaleN: hasForces ? scale : null,
      visibleForces,
      forcesN: hasForces ? { r: current.ground.r.force, l: current.ground.l.force } : null,
      centerOfMassM: current.centerOfMass,
      trajectory,
      markerRmsMm: m.checks.markerRmsMm,
      measuredMarkers: markers.mesh.visible ? m.markers.length : 0,
      paths: lines.mesh.visible ? m.muscles.length : 0,
      jointSites: joints.mesh.visible ? m.joints.length : 0,
    }),
  };
}
