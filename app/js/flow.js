import * as T from 'three';
import { el } from './ui.js';
import { asset, studio } from './motion-scene.js';
import { unpack } from './specimen-textures.js';

const ramp = ['#25457e', '#278dcc', '#36dfd3', '#f4e96d', '#ff923e', '#ed3546'];
const signed = ['#29aef6', '#b7deff', '#f0eee5', '#ffad58', '#e73844'];
const p3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
function colorScale(colors) {
  const stops = colors.map((x) => new T.Color(x).convertLinearToSRGB());
  return Array.from({ length: 1025 }, (_, i) => {
    const f = ((stops.length - 1) * i) / 1024,
      k = Math.min(stops.length - 2, Math.floor(f));
    return stops[k]
      .clone()
      .lerp(stops[k + 1], f - k)
      .convertSRGBToLinear();
  });
}
const speeds = colorScale(ramp),
  diverging = colorScale(signed);
function layer(scene, geometry, n, props = {}) {
  const mesh = new T.InstancedMesh(geometry, new T.MeshBasicMaterial(props), n);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(mesh);
  return mesh;
}
function finish(mesh) {
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
}
function shell(scene, xyz, display, grid) {
  // Only outer faces of occupied grid cells, no smoothing or gap filling.
  const ids = xyz.map((p) => p.map((v, k) => Math.round(v / grid.step[k])));
  const occupied = new Set(ids.map((p) => p.join('/')));
  const faces = [];
  for (const [i, g] of ids.entries())
    for (let axis = 0; axis < 3; axis++)
      for (const sign of [-1, 1]) {
        const next = g.slice();
        next[axis] += sign;
        if (occupied.has(next.join('/'))) continue;
        const native = (s, t) =>
          g.map((_, k) => (grid.step[k] * (k === axis ? sign : k === (axis + 1) % 3 ? s : t)) / 2);
        const vertices = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([s, t]) => {
          const [x, y, z] = native(s, t);
          return display[i].clone().add(p3(z, -y, x));
        });
        for (const j of [0, 1, 2, 0, 2, 3]) faces.push(...vertices[j].toArray());
      }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(faces, 3));
  const mesh = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      color: 0x77b7e6,
      transparent: true,
      opacity: 0.105,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  scene.add(mesh);
  return mesh;
}
export async function create(ctx) {
  const { m, signal, stage, params } = ctx,
    inlet = m.id === 'inlet-flow',
    n = m.points;
  const file = m.payload.file.replace(/^data\//, '');
  const source = inlet
    ? await asset(file, signal, true)
    : new Float32Array(await unpack({ ...m.payload, file }, signal));
  if (
    inlet
      ? source.xy.length !== n || source.frames.length !== m.frameCount
      : source.length !== (m.frameCount + 1) * n * 3
  )
    throw Error('Incomplete velocity data');
  signal.throwIfAborted();
  const xyz = inlet
    ? source.xy
    : Array.from({ length: n }, (_, i) => Array.from(source.subarray(3 * i, 3 * i + 3)));
  // Fixed, right-handed source-grid views. No patient registration.
  const display = xyz.map(([x, y, z]) => (inlet ? p3(x, 0, -y) : p3(z, -y, x)));
  const bounds = new T.Box3().setFromPoints(display),
    center = bounds.getCenter(p3());
  const minI = Math.min(...xyz.map((p) => p[0])),
    maxI = Math.max(...xyz.map((p) => p[0]));
  const view = studio(
    ctx,
    inlet
      ? { height: 50, width: 47, yaw: 23, pitch: 27, target: [0, 6, 0] }
      : { height: 189, width: 146, yaw: -29, pitch: 5, target: center.toArray() },
  );
  const { scene } = view;
  const point = layer(
    scene,
    inlet ? new T.BoxGeometry(m.pitchMm * 0.91, 0.22, m.pitchMm * 0.91) : new T.SphereGeometry(0.795, 8, 6),
    n,
  );
  const outline = inlet ? null : shell(scene, xyz, display, m.grid);
  const shaft = inlet ? layer(scene, new T.CylinderGeometry(0.12, 0.12, 1, 8), n) : null;
  const tip = inlet ? layer(scene, new T.ConeGeometry(0.345, 1, 10), n) : null;
  const matrix = new T.Matrix4(),
    up = p3(0, 1, 0),
    rotation = new T.Quaternion(),
    vec = p3(),
    pos = p3();
  const ring = new T.Mesh(
    new T.RingGeometry(inlet ? 0.84 : 1.72, inlet ? 0.98 : 2.1, 40),
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      color: 0xffffff,
      depthTest: false,
      transparent: true,
      depthWrite: false,
    }),
  );
  ring.renderOrder = 10;
  ring.visible = false;
  scene.add(ring);
  view.controls.addEventListener('change', () => ring.quaternion.copy(view.cam.quaternion));
  const scale = el('div', { class: 'flow-scale' });
  const unit = el('strong'),
    gradient = el('i'),
    min = el('span'),
    max = el('span');
  scale.append(unit, min, gradient, max);
  const count = el('div', { class: 'flow-caption' });
  const subtitle = el('div', {
    class: 'motion-frame-note',
    text: inlet ? 'MRI-derived inlet · one plane' : 'Grid coordinates · assumed mask alignment',
  });
  stage.append(count, scale, subtitle);
  const panel = el('div', { class: 'flow-panel' });
  const probeTitle = el('h3', { text: 'Point probe' });
  const probeInfo = el('output'),
    position = el('span'),
    components = el('span');
  const probeStep = el('input', {
    type: 'number',
    'aria-label': 'Sample point index',
    min: 0,
    max: n - 1,
    step: 1,
    placeholder: 'Choose 0–' + (n - 1),
  });
  const clear = el('button', { text: 'Clear', onclick: () => choose(null) });
  const inputRow = el('div', { class: 'flow-probe' }, probeStep, clear);
  const hint = el('small', {
    text: inlet
      ? 'Select a velocity sample in the field. The arrows scale by 1 mm per 50 mm/s.'
      : 'Select a point to read the three source components. Anatomical axes and vessel identity are unconfirmed.',
  });
  let slice = 50;
  const selection = params.get('probe');
  let probe =
    selection !== null && Number.isInteger(+selection) && +selection >= 0 && +selection < n
      ? +selection
      : null;
  let last,
    active,
    signedMode,
    displayCount = 0,
    visibleIndices = [];
  const sliceInput = el('input', {
    type: 'range',
    min: 0,
    max: 100,
    'aria-label': 'Grid depth',
    value: 50,
    oninput: (e) => {
      slice = +e.target.value;
      update(last, active);
      ctx.changed();
    },
  });
  if (Number.isFinite(+params.get('depth')) && params.has('depth'))
    slice = Math.min(100, Math.max(0, +params.get('depth')));
  sliceInput.value = slice;
  function choose(value) {
    if (value !== null && (!Number.isInteger(value) || value < 0 || value >= n)) {
      probeStep.value = probe ?? '';
      ctx.message('Choose an integer from 0 to ' + (n - 1) + '.');
      return;
    }
    probe = value;
    probeStep.value = value ?? '';
    update(last, active);
    ctx.changed();
  }
  probeStep.onchange = () => choose(probeStep.value === '' ? null : +probeStep.value);
  probeStep.value = probe ?? '';
  // A fixed source-grid location across the recorded phases. Speed is
  // unsigned even when signed w is selected for the plane colors.
  let tracked, speedsAtPoint, peakFrame;
  const peakButton = el('button', {
    'aria-label': 'Jump to highest sampled speed at this point',
    onclick: () => ctx.seek(peakFrame),
  });
  const save = el('button', {
    text: 'CSV',
    'aria-label': 'Download point velocities CSV',
    onclick: exportPoint,
  });
  const bars = el('div', { class: 'flow-bars', 'aria-hidden': 'true' });
  const cycle = el(
    'div',
    { class: 'flow-cycle', hidden: true },
    el('small', { text: 'Speed at this point · one cycle' }),
    bars,
    el('div', { class: 'flow-probe' }, peakButton, save),
  );
  function showCycle(frame) {
    cycle.hidden = probe === null;
    if (probe === null) return;
    if (probe !== tracked) {
      tracked = probe;
      speedsAtPoint = m.frames.map((_, i) => Math.hypot(...sample(i, probe)));
      const peak = Math.max(...speedsAtPoint);
      peakFrame = speedsAtPoint.indexOf(peak);
      peakButton.textContent = 'Peak ' + peak.toFixed(2) + ' ' + m.speedUnit + ' · #' + (peakFrame + 1);
      peakButton.title = 'Jump to sample ' + (peakFrame + 1) + ' of ' + m.frameCount;
      bars.replaceChildren(
        ...speedsAtPoint.map((v, i) => {
          const bar = el('i', { title: i + 1 + ' · ' + v.toFixed(2) + ' ' + m.speedUnit });
          bar.style.height = (peak ? (100 * v) / peak : 0) + '%';
          return bar;
        }),
      );
    }
    for (const [i, bar] of [...bars.children].entries()) bar.classList.toggle('current', i === frame);
  }
  function exportPoint() {
    if (probe === null) return;
    const positions = inlet ? ['x_mm', 'y_mm'] : ['i_mm', 'j_mm', 'k_mm'];
    const rows = [
      [
        'point_index',
        'phase_index',
        inlet ? 'source_time_s' : 'nominal_offset_s',
        ...positions,
        ...m.components,
        'speed',
        'velocity_unit',
        'basis',
        'source',
        'license',
      ],
    ];
    for (const [i, frame] of m.frames.entries()) {
      rows.push([
        probe,
        i,
        inlet ? frame.timeS : (i * m.frameMs) / 1000,
        ...xyz[probe],
        ...sample(i, probe),
        speedsAtPoint[i],
        m.speedUnit,
        inlet ? 'inlet boundary profile' : 'assumed symmetric mask alignment',
        ctx.source.url,
        ctx.source.license,
      ]);
    }
    const csv =
      rows.map((row) => row.map((x) => '"' + String(x).replaceAll('"', '""') + '"').join(',')).join('\r\n') +
      '\r\n';
    const href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    el('a', { href, download: 'atlas-' + m.id + '-point-' + probe + '.csv' }).click();
    setTimeout(() => URL.revokeObjectURL(href), 2000);
  }
  panel.append(sliceInput, probeTitle, hint, inputRow, position, probeInfo, components, cycle);
  view.pick((ray) => {
    const targets = [point, shaft, tip].filter((t) => t && t.visible);
    for (const o of targets) o.computeBoundingSphere();
    const pick = ray.intersectObjects(targets, false)[0];
    choose(pick ? visibleIndices[pick.instanceId] : null);
  });
  const sample = (i, k) =>
    inlet ? source.frames[i][k] : source.subarray(((i + 1) * n + k) * 3, ((i + 1) * n + k + 1) * 3);
  function update(i, layers) {
    last = i;
    active = layers;
    const stratum = !inlet && layers.has('slice');
    const signedNow = layers.has('signed');
    sliceInput.hidden = !stratum;
    point.visible = !inlet || layers.has('plane');
    if (inlet) shaft.visible = tip.visible = layers.has('arrows');
    if (outline) outline.visible = layers.has('outline');
    if (signedNow !== signedMode) {
      signedMode = signedNow;
      unit.textContent = (signedNow ? 'Signed w' : 'Speed') + ' · ' + m.speedUnit;
      min.textContent = signedNow ? '−' + Math.round(m.maxAbsW) : '0';
      max.textContent = (signedNow ? m.maxAbsW : m.maxSpeed).toFixed(1);
      gradient.style.background = 'linear-gradient(to right,' + (signedNow ? signed : ramp).join(',') + ')';
    }
    const at = minI + ((maxI - minI) * slice) / 100;
    visibleIndices = [];
    for (let k = 0; k < n; k++) {
      if (stratum && xyz[k][0] > at + 0.0001) continue;
      const j = visibleIndices.length;
      visibleIndices.push(k);
      const [u, v, w] = sample(i, k),
        speed = Math.hypot(u, v, w);
      const c = signedNow
        ? diverging[Math.round(512 + (512 * w) / m.maxAbsW)]
        : speeds[Math.min(1024, Math.round((1024 * speed) / m.maxSpeed))];
      point.setMatrixAt(j, matrix.makeTranslation(display[k]));
      point.setColorAt(j, c);
      if (inlet && shaft.visible) {
        const len = speed * 0.02,
          head = Math.min(len * 0.4, 1.18);
        vec.set(u, w, -v).normalize();
        rotation.setFromUnitVectors(up, vec);
        pos.copy(display[k]).addScaledVector(vec, (len - head) / 2);
        shaft.setMatrixAt(j, matrix.compose(pos, rotation, p3(1, len - head, 1)));
        shaft.setColorAt(j, c);
        pos.copy(display[k]).addScaledVector(vec, len - head / 2);
        tip.setMatrixAt(j, matrix.compose(pos, rotation, p3(1, head, 1)));
        tip.setColorAt(j, c);
      }
    }
    displayCount = point.count = visibleIndices.length;
    finish(point);
    if (inlet && shaft.visible) {
      finish(shaft);
      finish(tip);
    }
    count.textContent =
      displayCount.toLocaleString('en') + ' samples' + (stratum ? ' · summary uses full mask' : '');
    ring.visible = probe !== null && (!stratum || xyz[probe][0] <= at + 0.0001);
    clear.disabled = probe === null;
    showCycle(i);
    if (probe !== null) {
      ring.position.copy(display[probe]);
      ring.quaternion.copy(view.cam.quaternion);
      const v = sample(i, probe);
      position.textContent =
        xyz[probe].map((x, k) => (inlet ? 'xy' : 'ijk')[k] + ' ' + x.toFixed(2)).join(' · ') + ' mm';
      probeInfo.textContent =
        Math.hypot(...v).toFixed(2) + ' ' + m.speedUnit + (ring.visible ? '' : ' · outside cut');
      components.textContent = Array.from(
        v,
        (x, k) => (inlet ? ['u', 'v', 'w'] : ['RL', 'AP', 'FH'])[k] + ' ' + x.toFixed(2),
      ).join(' · ');
    } else position.textContent = probeInfo.textContent = components.textContent = '';
    view.request();
  }
  return {
    view,
    update,
    panel,
    frames: m.frames,
    toolbar: inlet
      ? [
          ['top', 'Inlet plane', 'grid'],
          ['side', 'Side view', 'box'],
        ]
      : [
          ['side', 'Grid face', 'grid'],
          ['front', 'Orthogonal view', 'axis'],
        ],
    keys: inlet
      ? {
          arrows: ['inlet', 'Velocity vectors', 'All three components'],
          plane: ['grid', 'Inlet samples', '1.5625 mm spacing'],
          signed: ['axis', 'Signed w', 'Color by component'],
        }
      : {
          points: ['grid', 'Velocity samples', 'Speed in source voxels'],
          outline: ['box', 'Mask boundary', 'Outer voxel faces'],
          slice: ['cut', 'Cut through field', 'First image dimension'],
        },
    limits: [
      m.method,
      m.timing,
      m.measurement,
      inlet
        ? 'Arrows display the three velocity components in local axes with w upright. Each arrow describes one measurement site. The same point can be sampled at another time, but it does not track a blood cell.'
        : 'The CMR speed view uses a symmetric trim of one empty voxel from each mask face. The phase peak of mean speed spans 30.07 to 33.49 cm/s across the 18 integer alignments preserving the mask. The probe uses the released component names and source grid. No patient coordinate transform is assumed.',
      'The main chart uses all sampled points even after a cut. The small bars show one fixed location, scaled from zero to its highest sampled speed. These values cannot establish a clinical reference range.',
    ],
    note: inlet ? 'One H-25 profile · no volume flow rate' : 'Assumed alignment · nominal timing at 88 bpm',
    write(q) {
      if (probe !== null) q.set('probe', probe);
      if (active.has('slice')) q.set('depth', slice);
    },
    reset() {
      probe = null;
      probeStep.value = '';
      slice = 50;
      sliceInput.value = slice;
    },
    report: () => ({
      visible: displayCount,
      sites: n,
      speedUnit: m.speedUnit,
      meanSpeed: m.frames[last].meanSpeed,
      maxSpeed: m.frames[last].maxSpeed,
      nominalTiming: m.nominalTiming,
      maskAlignment: inlet ? undefined : 'assumed symmetric padding',
      probe:
        probe === null
          ? null
          : {
              index: probe,
              positionMm: xyz[probe],
              visible: ring.visible,
              components: Array.from(sample(last, probe)),
              speed: Math.hypot(...sample(last, probe)),
              speedByFrame: speedsAtPoint,
              peakFrame,
            },
    }),
  };
}
