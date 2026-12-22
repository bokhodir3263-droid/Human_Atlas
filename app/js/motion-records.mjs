// Shared between the static reader, its navigation and the local agent index.
const shoulderTerms = [
  'biomechanics',
  'shoulder',
  'scapula',
  'shoulder blade',
  'humerus',
  'glenohumeral',
  'scapular rhythm',
  'fluoroscopy',
  'joint motion',
];
const shoulderView = {
  rate: 0.5,
  layers: ['bones', 'distance', 'axes', 'path', 'start'],
  defaults: ['bones', 'distance', 'axes', 'path'],
};
export const motionRecords = {
  gait: {
    title: 'Walking',
    biomechanics: true,
    short: 'Gait',
    icon: 'gait',
    type: '3D · OpenSim',
    subtitle: 'Whole-body biomechanics',
    source: 'opensim-walk',
    credit: 'OpenSim · Apache 2.0',
    terms: [
      'biomechanics',
      'gait',
      'motion capture',
      'joints',
      'EMG',
      'force plate',
      'stride',
      'muscle lengths',
      'walking',
      'OpenSim',
    ],
    metric: 'knee_angle_r',
    start: 33,
    rate: 0.5,
    layers: ['bones', 'muscles', 'forces', 'markers', 'joints', 'center', 'trail', 'grid', 'follow'],
    defaults: ['bones', 'muscles', 'forces', 'grid', 'follow'],
  },
  running: {
    title: 'Running',
    short: 'Run',
    icon: 'motion',
    biomechanics: true,
    type: '3D · OpenSim',
    subtitle: 'Running with ground reaction forces',
    source: 'opensim-run',
    credit: 'OpenSim · Apache 2.0',
    terms: ['biomechanics', 'run', 'running', 'ground forces', 'OpenSim', 'joint angles', 'muscle paths'],
    metric: 'ground_force_r_vy',
    start: 110,
    rate: 0.25,
    layers: ['bones', 'muscles', 'forces', 'joints', 'center', 'trail', 'grid', 'follow'],
    defaults: ['bones', 'muscles', 'forces', 'grid', 'follow'],
  },
  squat: {
    title: 'Squatting',
    short: 'Squat',
    icon: 'axis',
    biomechanics: true,
    type: '3D · OpenCap',
    subtitle: 'Squat kinematics and muscle paths',
    source: 'opencap-squat',
    credit: 'OpenCap · Apache 2.0',
    terms: [
      'biomechanics',
      'squat',
      'squats',
      'OpenCap',
      'knee flexion',
      'hip',
      'model',
      'inverse kinematics',
    ],
    metric: 'knee_angle_r',
    start: 76,
    rate: 0.5,
    layers: ['bones', 'muscles', 'joints', 'center', 'trail', 'grid', 'follow'],
    defaults: ['bones', 'muscles', 'grid', 'follow'],
  },
  shoulder: {
    title: 'Arm raise',
    recorded: true,
    short: 'Raise',
    icon: 'bone',
    type: '3D · Biplane X-ray',
    subtitle: 'Shoulder bones tracked at 100 Hz',
    source: 'shoulder-biplane',
    credit: 'Aliaj et al. · CC BY 4.0',
    terms: [...shoulderTerms, 'scaption', 'abduction', 'elevation'],
    metric: 'upward',
    ...shoulderView,
    start: 160,
  },
  'shoulder-side': {
    title: 'Arm raise to the side',
    recorded: true,
    parent: 'shoulder',
    short: 'Side',
    icon: 'bone',
    type: '3D · Biplane X-ray',
    subtitle: 'Shoulder bones tracked at 100 Hz',
    source: 'shoulder-biplane',
    credit: 'Aliaj et al. · CC BY 4.0',
    terms: [...shoulderTerms, 'coronal abduction', 'lateral raise'],
    metric: 'upward',
    ...shoulderView,
    start: 160,
  },
  'shoulder-front': {
    title: 'Arm raise to the front',
    recorded: true,
    parent: 'shoulder',
    short: 'Front',
    icon: 'bone',
    type: '3D · Biplane X-ray',
    subtitle: 'Shoulder bones tracked at 100 Hz',
    source: 'shoulder-biplane',
    credit: 'Aliaj et al. · CC BY 4.0',
    terms: [...shoulderTerms, 'forward elevation', 'flexion'],
    metric: 'upward',
    ...shoulderView,
    start: 135,
  },
  'shoulder-turn-90': {
    title: 'Arm rotation at 90°',
    recorded: true,
    parent: 'shoulder',
    short: 'Turn 90°',
    icon: 'bone',
    type: '3D · Biplane X-ray',
    subtitle: 'Shoulder bones tracked at 100 Hz',
    source: 'shoulder-biplane',
    credit: 'Aliaj et al. · CC BY 4.0',
    terms: [...shoulderTerms, 'external rotation', 'throwing'],
    metric: 'axial',
    ...shoulderView,
    start: 145,
  },
  'shoulder-turn-low': {
    title: 'Arm rotation at the side',
    recorded: true,
    parent: 'shoulder',
    short: 'Turn low',
    icon: 'bone',
    type: '3D · Biplane X-ray',
    subtitle: 'Shoulder bones tracked at 100 Hz',
    source: 'shoulder-biplane',
    credit: 'Aliaj et al. · CC BY 4.0',
    terms: [...shoulderTerms, 'external rotation', 'rotator cuff'],
    metric: 'axial',
    ...shoulderView,
    start: 126,
  },
  pupil: {
    title: 'Pupil response',
    short: 'Pupil',
    icon: 'iris',
    diagram: true,
    type: 'Trace · Pupillometry',
    subtitle: 'Measured response to light',
    source: 'meyelens',
    credit: 'Vecchieschi et al. · CC BY 4.0',
    terms: [
      'pupil',
      'light reflex',
      'pupillometry',
      'eye tracking',
      'light response',
      'MEYELens',
      'eye',
      'detector',
      'blink',
    ],
    metric: 'area',
    start: 100,
    rate: 1,
    layers: ['trials', 'onset'],
    defaults: ['trials', 'onset'],
  },
  'cmr-flow': {
    title: '4D flow MRI',
    short: 'Flow MRI',
    icon: 'flow',
    type: '3D · CMR',
    subtitle: 'Blood speed in a segmented volume',
    source: 'cmr-flow',
    credit: 'Haghighat Ghahfarokhi · CC BY 4.0',
    terms: ['blood flow', 'CMR', 'velocity', 'pulsatility', 'blood speed', 'flow MRI'],
    metric: 'meanSpeed',
    start: 5,
    rate: 0.25,
    layers: ['points', 'outline', 'slice'],
    defaults: ['points', 'outline'],
  },
  'inlet-flow': {
    title: 'Aortic inflow',
    short: 'Inflow',
    icon: 'inlet',
    type: '3D · Inlet vectors',
    subtitle: 'MRI-derived boundary profile',
    source: 'inlet-flow',
    credit: 'Wang · CC BY 4.0',
    terms: ['aortic blood flow', 'velocity vectors', 'inlet', 'hemodynamics', 'CFD', 'ascending aorta'],
    metric: 'meanW',
    start: 3,
    rate: 0.25,
    layers: ['arrows', 'plane', 'signed'],
    defaults: ['arrows', 'plane'],
  },
  voice: {
    title: 'Vocal folds',
    video: true,
    short: 'Voice',
    icon: 'voice',
    type: 'Video · Endoscopy',
    subtitle: 'High-speed color endoscopy',
    source: 'openhsv',
    credit: 'Kist et al. · CC BY 4.0',
    terms: ['voice', 'vocal folds', 'vocal cords', 'larynx', 'phonation', 'endoscopy', 'OpenHSV'],
    metric: 'luma',
    start: 0,
    rate: 1,
    layers: ['roi'],
    defaults: ['roi'],
  },
  airway: {
    title: 'Airway narrowing',
    short: 'Airway',
    icon: 'lung',
    video: true,
    disclosure: true,
    type: 'Video · Bronchoscopy',
    subtitle: 'Right main bronchus · Clinical case',
    source: 'airway',
    credit: 'Padidela et al. · CC BY 4.0',
    terms: [
      'bronchoscopy',
      'bronchus',
      'respiration',
      'clinical',
      'tracheobronchomalacia',
      'hypophosphatasia',
      'lung',
      'airway',
      'expiration',
    ],
    metric: 'luma',
    start: 305,
    rate: 1,
    layers: ['roi'],
    defaults: [],
  },
  'scope-heart': {
    title: 'Heart in surgery',
    short: 'Heart',
    icon: 'organ',
    video: true,
    disclosure: true,
    type: 'Video · Surgery',
    subtitle: 'Left atrial appendage · Surgical footage',
    source: 'scope-heart',
    credit: 'Suleiman et al. · CC BY 4.0',
    terms: [
      'surgical footage',
      'left atrial appendage',
      'heart beating',
      'thoracoscopy',
      'beating heart',
      'optical video',
      'bypass',
    ],
    metric: 'luma',
    start: 0,
    rate: 1,
    layers: ['roi'],
    defaults: [],
  },
};
export const motionId = () => location.hash.slice(8).split('?')[0];
export function motionDataset(id, catalog) {
  if (motionRecords[id]?.video)
    return {
      ...catalog,
      traces: [{ id: 'luma', title: 'Mean luma', unit: 'code', method: catalog.measurement, kind: 'luma' }],
    };
  if (motionRecords[id]?.biomechanics) return positionChannels(catalog);
  if (motionRecords[id]?.diagram) return catalog;
  if (motionRecords[id]?.recorded) {
    const { models, ...shared } = catalog;
    return { ...shared, ...models.find((m) => m.id === id) };
  }
  const item = catalog.models.find((m) => m.id === id);
  const trace = (key, title) => ({
    id: key,
    title,
    kind: 'speed',
    method: key === 'meanW' ? 'Signed w averaged over inlet samples.' : 'Euclidean speed in the source grid.',
    unit: item.speedUnit,
  });
  return {
    ...item,
    frameCount: item.frames.length,
    traces: [
      trace('meanSpeed', 'Mean speed'),
      trace('maxSpeed', 'Maximum speed'),
      ...(id === 'inlet-flow' ? [trace('meanW', 'Mean w component')] : []),
    ],
  };
}
export const motionCatalog = (id) =>
  id.endsWith('-flow') ? 'flow' : motionRecords[id]?.recorded ? 'shoulder' : id;
export const motionRoute = (id) => '#/organ/' + id;
export function sampleValue(m, frames, i, traceIndex) {
  if (motionRecords[m.id]?.diagram || motionRecords[m.id]?.recorded) return m.traces[traceIndex].values[i];
  if (motionRecords[m.id]?.video) return m.luma[i];
  if (motionRecords[m.id]?.biomechanics) {
    const t = m.traces[traceIndex];
    if (t.site) {
      const p = sitePosition(frames[i], t.site);
      if (t.kind === 'fit') return markerOffset(frames[i], t.site).distanceMm;
      return p[t.component];
    }
    return frames[i].values[traceIndex];
  }
  return m.frames[i][m.traces[traceIndex].id];
}
export const kindLabels = {
  jointPosition: 'Joint trajectories',
  markerPosition: 'Optical markers',
  massPosition: 'Mass center',
  fit: 'Marker differences',
  angle: 'Angles',
  translation: 'Position',
  moment: 'Joint moments',
  residual: 'Residuals',
  force: 'Forces',
  torque: 'Torques',
  emg: 'EMG',
  length: 'Lengths',
  momentArm: 'Moment arms',
  speed: 'Speed',
  luma: 'Luma',
  area: 'Area',
  stimulus: 'Stimulus',
  quality: 'Detection scores',
};
export const frameTime = (m, i) =>
  m.clock
    ? m.clock[i]
    : motionRecords[m.id]?.biomechanics || motionRecords[m.id]?.recorded
      ? m.start + i / m.fps
      : motionRecords[m.id]?.video
        ? i / (m.captureFps || m.fps)
        : m.id === 'inlet-flow'
          ? m.frames[i].timeS
          : (i * m.frameMs) / 1000;
export const sampleMs = (m) => m.frameMs || 1000 / m.fps;
// Largest sample index whose timestamp is <= seconds. No interpolation.
export function heldSample(clock, seconds) {
  let lo = 0,
    hi = clock.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >>> 1;
    if (clock[mid] <= seconds) lo = mid;
    else hi = mid;
  }
  return lo;
}
export function validLayerSet(id, keys) {
  const all = motionRecords[id]?.layers;
  return (
    !!all &&
    keys.every((k) => all.includes(k)) &&
    new Set(keys).size === keys.length &&
    (motionRecords[id]?.biomechanics
      ? keys.some((k) => ['bones', 'markers', 'muscles', 'joints'].includes(k))
      : id === 'cmr-flow'
        ? keys.includes('points')
        : motionRecords[id]?.recorded
          ? keys.includes('bones')
          : id === 'inlet-flow'
          ? keys.some((k) => k === 'plane' || k === 'arrows')
          : true)
  );
}

// Ground-frame coordinates stay in the individual trial's own reference frame.
// Appended fields are derived at use time. Original STO/MOT trace indices remain fixed.
function positionChannels(catalog) {
  const traces = [...catalog.traces];
  const add = (prefix, kind, title, method, site, meta = {}) => {
    for (const [component, axis] of ['x', 'y', 'z'].entries()) {
      traces.push({
        id: prefix + '_' + axis,
        title: title + ' · ' + axis.toUpperCase(),
        unit: 'm',
        kind,
        method,
        site,
        component,
        ...meta,
      });
    }
  };
  add('com', 'massPosition', 'Mass center', 'Model · mass-weighted position in ground', {
    type: 'mass',
    name: 'Mass center',
  });
  catalog.joints.forEach((j, index) => {
    add(
      'joint_' + j.id,
      'jointPosition',
      j.title,
      'Model · child joint frame origin in ground',
      { type: 'joint', index, name: j.title },
      { joint: j.id, side: j.side },
    );
  });
  catalog.markers.forEach((marker, index) => {
    const body = catalog.bodies.findIndex((b) => b.id === marker.body);
    if (body < 0) throw Error('Missing marker body');
    const site = { type: 'marker', index, body, offset: marker.offset, name: marker.id };
    add('marker_' + marker.id, 'markerPosition', marker.title, 'Observed · optical marker in ground', site);
    traces.push({
      id: 'fit_' + marker.id,
      title: marker.title + ' · model gap',
      kind: 'fit',
      unit: 'mm',
      method: 'Derived · optical marker to fitted model site',
      site,
    });
  });
  return { ...catalog, traces };
}

export function sitePosition(frame, site) {
  if (site.type === 'marker') return frame.markers[site.index];
  if (site.type === 'joint') return frame.joints[site.index];
  return frame.centerOfMass;
}

// Model marker position = body origin + rotation * local marker offset.
// Stored quaternion components follow OpenSim's exported XYZ, W order here.
export function markerOffset(frame, site) {
  const [x, y, z, qx, qy, qz, qw] = frame.bodies[site.body];
  const [a, b, c] = site.offset;
  const fitted = [
    x + (1 - 2 * (qy * qy + qz * qz)) * a + 2 * (qx * qy - qz * qw) * b + 2 * (qx * qz + qy * qw) * c,
    y + 2 * (qx * qy + qz * qw) * a + (1 - 2 * (qx * qx + qz * qz)) * b + 2 * (qy * qz - qx * qw) * c,
    z + 2 * (qx * qz - qy * qw) * a + 2 * (qy * qz + qx * qw) * b + (1 - 2 * (qx * qx + qy * qy)) * c,
  ];
  const actual = frame.markers[site.index];
  return { fitted, distanceMm: 1000 * Math.hypot(...fitted.map((v, k) => v - actual[k])) };
}
