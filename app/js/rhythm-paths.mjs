// What the drawing of each rhythm shows. Times are seconds before (-) or after the beat found in the recording.
// `source` names a checked paper for that sentence. Without one, the page says that the step waits for a review.
export const papers = {
  park: ['Park and Fishman 2017', '10.3390/jcdd4020007'],
  flutter: ['Abdala-Lizarraga et al. 2024', '10.31083/j.rcm2501011'],
  avnrt: ['Nagashima et al. 2024', '10.1002/joa3.13112'],
  wpw: ['Ungaro et al. 2024', '10.3390/jcdd11100324'],
  lbbb: ['Breithardt and Breithardt 2012', '10.1007/s12265-011-9344-5'],
  rbbb: ['Ikeda 2021', '10.2174/1573403X16666200708111553'],
  pvc: ['Corrado et al. 2020', '10.1136/bjsports-2018-100529'],
};

// One schematic heart, seen from the front. The left side of the body is on the right.
// The wall and the great vessels are only there to make the drawing readable.
export const around = {
  vessels: [
    'M104 84C98 60 98 40 100 20H122C122 40 124 54 128 70Z',
    'M108 196C102 214 100 232 102 252H82C80 228 82 204 90 184Z',
    'M196 98C190 62 200 34 226 26C254 20 274 38 276 62L254 66C252 52 242 46 232 50C218 54 216 74 220 96Z',
    'M176 120C168 84 170 56 188 36L206 48C194 64 194 88 200 116Z',
  ],
  wall: 'M78 150C58 98 92 52 142 50C168 48 186 58 200 74C216 54 244 48 270 52C322 58 344 112 324 160C350 214 340 300 292 356C270 382 246 398 230 402C214 396 196 386 180 374C126 338 84 280 86 214C86 196 84 170 78 150Z',
};
export const shapes = {
  ra: 'M92 152C70 112 96 68 142 62C178 58 196 84 196 120V190C160 206 112 198 92 152Z',
  la: 'M206 120C206 84 228 60 264 64C306 68 328 110 309 154C292 194 242 204 206 190Z',
  rv: 'M104 210C150 218 178 214 192 208V238C194 296 200 330 208 366C156 344 104 290 104 210Z',
  lv: 'M210 208C236 214 280 212 312 200C334 264 300 342 234 386C222 372 210 300 210 208Z',
};
export const paths = {
  toAv: 'M120 90C126 134 156 172 188 194',
  toLeft: 'M120 90C158 72 222 70 286 116',
  his: 'M188 194C196 200 201 208 201 234',
  left: 'M201 234C206 290 216 336 236 368C274 344 302 300 306 240',
  right: 'M201 234C198 290 198 322 204 350C160 326 128 284 118 234',
  // The extra bridge of WPW, drawn on the left side. It can sit anywhere around the valves.
  bridge: 'M300 152C318 170 320 192 306 214',
  preexcited: 'M306 214C300 280 272 336 240 366',
  flutter: 'M150 196C108 194 94 150 106 112C118 80 166 72 184 106C196 140 190 194 150 196Z',
  reentry: 'M172 168C158 178 166 200 186 198C204 196 202 172 188 168C182 166 176 166 172 168Z',
  across: 'M192 292C202 296 210 296 220 292',
  late: 'M220 292C232 330 236 352 240 368C274 344 300 304 306 240',
  lateRight: 'M210 300C200 326 200 340 202 350C160 326 128 284 118 234',
  extra: 'M282 262C262 300 246 330 238 364',
  extraBack: 'M282 262C240 250 222 270 210 300C202 326 200 340 202 350C160 326 128 284 118 234',
};

const sinus = [
  { at: -0.17, to: -0.09, path: 'toAv' },
  { at: -0.17, to: -0.09, path: 'toLeft' },
  { at: -0.17, to: 0, chamber: ['ra', 'la'] },
];
const down = [{ at: -0.035, to: -0.01, path: 'his' }];
const both = [
  { at: -0.01, to: 0.06, path: 'left' },
  { at: -0.01, to: 0.06, path: 'right' },
  { at: 0, to: 0.3, chamber: ['lv', 'rv'] },
];
const usualSteps = [
  { from: -0.18, to: -0.12, text: 'The sinus node starts the beat.', source: 'park' },
  { from: -0.15, to: -0.08, text: 'The signal crosses both atria.', source: 'park' },
  { from: -0.09, to: -0.03, text: 'It slows down in the AV node.', source: 'park' },
  { from: -0.035, to: 0.0, text: 'It passes the bundle of His.', source: 'park' },
  { from: -0.01, to: 0.07, text: 'It runs down both bundle branches and spreads through the Purkinje fibres into the ventricles.', source: 'park' },
];

export const rhythms = {
  302: { title: 'Normal beat', lead: 'II', beat: [...sinus, ...down, ...both], steps: usualSteps },
  3658: {
    title: 'Slow AV node',
    also: 'First-degree AV block',
    lead: 'II',
    beat: [
      { at: -0.27, to: -0.19, path: 'toAv' },
      { at: -0.27, to: -0.19, path: 'toLeft' },
      { at: -0.27, to: -0.08, chamber: ['ra', 'la'] },
      ...down,
      ...both,
    ],
    steps: [
      { from: -0.28, to: -0.18, text: 'The beat starts as usual.', source: 'park' },
      { from: -0.19, to: -0.035, text: 'The wait in the AV node is drawn longer than in the normal beat.' },
      { from: -0.035, to: 0.07, text: 'After the wait every beat still gets through.' },
    ],
  },
  959: {
    title: 'Blocked AV node',
    also: 'Complete heart block',
    lead: 'II',
    // The stored report gives 98 beats a minute for the atria.
    free: { every: 60 / 98, items: [{ at: 0, to: 0.08, path: 'toAv' }, { at: 0, to: 0.08, path: 'toLeft' }, { at: 0, to: 0.17, chamber: ['ra', 'la'] }] },
    beat: [
      { at: -0.03, to: 0.07, path: 'left' },
      { at: -0.03, to: 0.07, path: 'right' },
      { at: 0, to: 0.3, chamber: ['lv', 'rv'] },
    ],
    stop: [188, 194],
    steps: [
      { from: -0.2, to: -0.05, text: 'The stored report counts 98 beats a minute in the atria and 40 in the ventricles.', recorded: true },
      { from: -0.05, to: 0.1, text: 'The ventricles beat on their own. The starting point of their beat is drawn, not measured.' },
    ],
  },
  10053: {
    title: 'Extra bridge',
    also: 'WPW pattern',
    lead: 'II',
    beat: [
      ...sinus,
      { at: -0.09, to: -0.05, path: 'bridge' },
      { at: -0.05, to: 0.04, path: 'preexcited' },
      { at: -0.05, to: 0.3, chamber: ['lv'] },
      ...down,
      { at: -0.01, to: 0.06, path: 'left' },
      { at: -0.01, to: 0.06, path: 'right' },
      { at: 0, to: 0.3, chamber: ['rv'] },
    ],
    steps: [
      { from: -0.18, to: -0.09, text: 'The beat starts as usual.', source: 'park' },
      { from: -0.09, to: -0.02, text: 'A second connection between atrium and ventricle skips the wait. The ECG shows it as a short PR interval and a slurred start of the QRS complex, the delta wave.', source: 'wpw' },
      { from: -0.035, to: 0.07, text: 'The usual path joins in and both waves meet. This is why the QRS complex becomes wide.', source: 'wpw' },
    ],
    drawn: 'The bridge is drawn on the left side. Its real place in this patient is not in the recording.',
  },
  1919: {
    title: 'Fast circle at the AV node',
    also: 'Supraventricular tachycardia',
    lead: 'II',
    loop: { path: 'reentry', beats: 1 },
    beat: [
      ...down,
      ...both,
      { at: 0.0, to: 0.08, path: 'toAv', back: true },
      { at: 0.0, to: 0.12, chamber: ['ra', 'la'] },
    ],
    steps: [
      { from: -0.18, to: -0.03, text: 'One common circuit is a small circle at the AV node: down a slow path and back up a fast one.', source: 'avnrt' },
      { from: -0.035, to: 0.07, text: 'Every turn of the circle sends one beat to the ventricles.' },
    ],
    drawn: 'The report names the fast rhythm, not its circuit. This drawing shows one possible circuit.',
  },
  6179: {
    title: 'Circle in the right atrium',
    also: 'Atrial flutter',
    lead: 'II',
    loop: { path: 'flutter', every: 0.2 },
    beat: [...down, ...both],
    steps: [
      { from: -0.2, to: 0, text: 'In typical flutter a wave circles in the right atrium around the tricuspid valve, about 240 to 350 times a minute. The ECG shows it as a sawtooth in leads II, III and aVF.', source: 'flutter' },
      { from: -0.035, to: 0.07, text: 'Only some turns reach the ventricles. In this recording their number changes from beat to beat.', recorded: true },
    ],
    drawn: 'The circle is drawn at 300 turns a minute. The recording was not measured for it.',
  },
  759: {
    title: 'Restless atria',
    also: 'Atrial fibrillation',
    lead: 'II',
    flicker: true,
    beat: [...down, ...both],
    steps: [
      { from: -0.2, to: 0, text: 'The atria are drawn without a shared beat.' },
      { from: -0.035, to: 0.07, text: 'The time between two beats keeps changing. The numbers above are measured in this recording.', recorded: true },
    ],
  },
  338: {
    title: 'Left branch blocked',
    also: 'Left bundle branch block',
    lead: 'V1',
    cut: [203, 262],
    beat: [
      ...sinus,
      ...down,
      { at: -0.01, to: 0.05, path: 'right' },
      { at: 0.02, to: 0.06, path: 'across' },
      { at: 0.06, to: 0.14, path: 'late' },
      { at: 0, to: 0.3, chamber: ['rv'] },
      { at: 0.06, to: 0.34, chamber: ['lv'] },
    ],
    steps: [
      { from: -0.18, to: -0.01, text: 'The beat reaches the bundle of His as usual.', source: 'park' },
      { from: -0.01, to: 0.05, text: 'The right ventricle is activated first.', source: 'lbbb' },
      { from: 0.02, to: 0.15, text: 'The wave then crosses the septum from right to left and the left ventricle follows late.', source: 'lbbb' },
    ],
  },
  903: {
    title: 'Right branch blocked',
    also: 'Right bundle branch block',
    lead: 'V1',
    cut: [199, 262],
    beat: [
      ...sinus,
      ...down,
      { at: -0.01, to: 0.05, path: 'left' },
      { at: 0.05, to: 0.13, path: 'lateRight' },
      { at: 0, to: 0.3, chamber: ['lv'] },
      { at: 0.06, to: 0.34, chamber: ['rv'] },
    ],
    steps: [
      { from: -0.18, to: -0.01, text: 'The beat reaches the bundle of His as usual.', source: 'park' },
      { from: -0.01, to: 0.05, text: 'The left ventricle is activated through its own branch.' },
      { from: 0.04, to: 0.14, text: 'The right ventricle follows late. The ECG shows a second peak in lead V1 and a QRS complex of at least 120 ms.', source: 'rbbb' },
    ],
  },
  9266: {
    title: 'Extra beats',
    also: 'Premature ventricular beats',
    lead: 'II',
    beat: [...sinus, ...down, ...both],
    odd: [
      { at: -0.04, to: 0.05, path: 'extra' },
      { at: -0.03, to: 0.11, path: 'extraBack' },
      { at: -0.02, to: 0.32, chamber: ['lv', 'rv'] },
    ],
    focus: [282, 262],
    steps: [
      { from: -0.18, to: 0.07, text: 'Three usual beats come first.', recorded: true },
      { from: -0.06, to: 0.13, odd: true, text: 'Every fourth beat has another shape. A beat that starts in a ventricle spreads outside the usual path, and its QRS complex is wide.', source: 'pvc' },
    ],
    drawn: 'The starting point is drawn. Its real place is not in the recording.',
  },
};

// Which paths and chambers are lit at a time, for one rhythm and the beats of its recording (seconds).
export function lit(rhythm, beats, odd, t) {
  const now = { paths: {}, chambers: {} };
  const add = (items, at, ends) => {
    for (const item of items) {
      const dt = t - at;
      if (dt < item.at) continue;
      if (item.path) {
        const p = (dt - item.at) / (item.to - item.at),
          fade = 1 - Math.max(0, dt - item.to) / 0.12;
        if (fade > 0) now.paths[item.path] = { p: Math.min(1, p), fade, back: !!item.back };
      } else if (dt < Math.min(item.to, ends)) {
        const rise = Math.min(1, (dt - item.at) / 0.04),
          fall = 1 - (dt - item.at) / (item.to - item.at);
        for (const c of item.chamber) now.chambers[c] = Math.max(now.chambers[c] || 0, rise * fall);
      }
    }
  };
  beats.forEach((b, i) => {
    if (t - b < -0.4 || t - b > 0.6) return;
    add(odd.includes(b) ? rhythm.odd || rhythm.beat : rhythm.beat, b, (beats[i + 1] ?? 99) - b);
  });
  if (rhythm.free) {
    const { every, items } = rhythm.free,
      k = Math.floor(t / every);
    add(items, k * every, 9);
  }
  if (rhythm.loop) {
    // Either a fixed time for one turn, or one turn from beat to beat
    const next = beats.findIndex((b) => b > t),
      a = beats[next - 1],
      b = beats[next],
      turn = rhythm.loop.every ? (t / rhythm.loop.every) % 1 : a !== undefined && b !== undefined ? (t - a) / (b - a) : 0;
    now.loop = { path: rhythm.loop.path, turn };
  }
  return now;
}
