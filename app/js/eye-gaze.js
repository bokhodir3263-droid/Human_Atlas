// Which way each muscle turns the eye. The direction is the main action a published source gives for an eye that
// looks straight ahead. The movement is a drawing: the globe turns about its middle, and each muscle follows where it is attached.
import { el } from './ui.js';
import { icon } from './icons.js';
import { choice } from './field.js';
import { cite } from './cite.js';
import { stage, T } from './stage3d.js';
import { subject, catalog, eyeMuscles } from './explore-load.js';
import { panel } from './case-view.js';
import { eyeTurns } from './explore-facts.mjs';

const keys = Object.keys(eyeMuscles),
  far = 25, // degrees
  half = 1500; // milliseconds for one way
// Left eye: x to the outside, y up, z to the front.
const axes = { up: [-1, 0, 0], down: [1, 0, 0], inward: [0, -1, 0], outward: [0, 1, 0], 'top inward': [0, 0, 1], 'top outward': [0, 0, -1] };

export async function gazeView(root, { settings, signal, facts, changed }) {
  const wait = el('p', { class: 'ex-wait', role: 'status', text: 'Loading the model…' }),
    panels = el('div', { class: 'ex-panels', 'data-n': 1 }, wait),
    tray = el('div', { class: 'tray' });
  root.append(panels, tray);
  const [s, { eye }] = await Promise.all([subject('eye-around', null, signal), catalog('organ-pages')]);
  const model = panel('Left eye, drawn model');
  panels.append(model);
  const parts = s.parts.filter((p) => keys.includes(p.key) || ['sclera', 'cornea', 'iris', 'optic_nerve'].includes(p.key));
  const three = await stage(model, {
    files: [s.glb],
    parts,
    signal,
    label: 'A left eye with its six muscles. Turn the model with the arrow keys.',
    yaw: 16,
    pitch: 14,
    zoom: 1.05,
    onPick: (key) => keys.includes(key) && choose(key),
  });
  signal.throwIfAborted();
  wait.remove();

  // A rod along the line of sight and a short line above the cornea make the turn visible.
  const ink = new T.MeshStandardMaterial({ color: 0x1d2b27, roughness: 0.5 }),
    globe = new T.Group(),
    rod = new T.Mesh(new T.CylinderGeometry(0.0003, 0.0003, 0.012, 16), ink),
    tip = new T.Mesh(new T.ConeGeometry(0.0009, 0.0024, 24), ink),
    top = new T.Mesh(new T.TorusGeometry(s.radius / 1000 + 0.0003, 0.0005, 12, 32, 0.45), ink);
  rod.rotation.x = tip.rotation.x = Math.PI / 2;
  rod.position.z = 0.0195;
  tip.position.z = 0.0265;
  top.rotation.y = -Math.PI / 2;
  top.rotation.order = 'YXZ';
  top.rotation.z = 0.5;
  globe.add(rod, tip, top);
  // The same marks stay behind, pale, where the eye looked before.
  const before = globe.clone(),
    pale = new T.MeshStandardMaterial({ color: 0x8b9691, transparent: true, opacity: 0.75, depthWrite: false });
  before.traverse((o) => o.isMesh && (o.material = pale));
  three.add(before);
  three.add(globe);

  const smooth = (t) => ((t = Math.max(0, Math.min(1, t))), t * t * (3 - 2 * t));
  const straps = eye.around.muscles.map(({ key, hold }) => {
    const g = three.meshes.get(key).geometry,
      rest = Float32Array.from({ length: g.attributes.position.count * 3 }, (_, i) => g.attributes.position.getComponent(Math.floor(i / 3), i % 3));
    g.setAttribute('position', new T.BufferAttribute(rest.slice(), 3));
    // Close to its attachment a muscle turns with the globe. Further back it stays where it is.
    const share = Float32Array.from({ length: rest.length / 3 }, (_, i) => 1 - smooth((Math.hypot(...hold.map((h, k) => rest[i * 3 + k] * 1000 - h)) - 4) / 16));
    return { g, rest, share };
  });
  const state = { muscle: keys.includes(settings.muscle) ? settings.muscle : keys[0], at: Math.max(0, Math.min(100, settings.at === undefined ? 100 : +settings.at || 0)) };
  let timer = 0,
    running = false;
  function pose() {
    const axis = new T.Vector3(...axes[eyeTurns[state.muscle].main]),
      angle = (((state.at / 100) * far) * Math.PI) / 180,
      turn = new T.Quaternion().setFromAxisAngle(axis, angle),
      q = new T.Quaternion(),
      p = new T.Vector3();
    for (const o of [globe, ...['sclera', 'cornea', 'iris'].map((k) => three.meshes.get(k))]) o.quaternion.copy(turn);
    for (const { g, rest, share } of straps) {
      const at = g.attributes.position;
      for (let i = 0; i < share.length; i++) {
        p.fromArray(rest, i * 3);
        if (share[i]) p.applyQuaternion(q.setFromAxisAngle(axis, angle * share[i]));
        at.setXYZ(i, p.x, p.y, p.z);
      }
      at.needsUpdate = true;
      g.boundingSphere = null;
    }
    three.redraw();
  }
  const slider = el('input', { type: 'range', min: 0, max: 100, value: state.at, 'aria-label': 'Part of the movement' }),
    out = el('output'),
    start = el('button', { type: 'button', class: 'accent', onclick: () => play(!running) });
  function move() {
    slider.value = state.at;
    out.textContent = Math.round((state.at / 100) * far) + '°';
    pose();
  }
  const tell = () => changed({ ...(state.muscle !== keys[0] && { muscle: state.muscle }), ...(state.at !== 100 && { at: Math.round(state.at) }) });
  function describe() {
    for (const k of keys) {
      const m = three.meshes.get(k).material,
        quiet = k !== state.muscle;
      Object.assign(m, { opacity: quiet ? 0.28 : 1, transparent: quiet, depthWrite: !quiet, needsUpdate: true });
    }
    const t = eyeTurns[state.muscle],
      [title, color] = eyeMuscles[state.muscle];
    const list = el('div', { class: 'ex-parts', role: 'group', 'aria-label': 'Muscles' });
    for (const k of keys) list.append(el('button', { type: 'button', 'aria-pressed': String(k === state.muscle), 'data-part': k, onclick: () => choose(k) }, el('i', { style: '--dot:' + eyeMuscles[k][1] }), el('span', { text: eyeMuscles[k][0] })));
    facts.replaceChildren(
      el('div', { class: 'ex-fact' }, el('h2', {}, el('i', { style: '--dot:' + color }), el('span', { text: title })), el('p', { text: t.text }), cite(t.source)),
      el('h2', { text: 'Muscles' }),
      list,
      el('p', { class: 'quiet', text: 'The dark arrow shows where the eye looks and the short dark line marks its top. The pale ones show the eye looking straight ahead.' }),
      el('p', { class: 'quiet', text: 'The model shows the main action only, for an eye that looks straight ahead. The turn of 25° is chosen so that it can be seen. In life all six muscles work together.' }),
    );
  }
  function play(on) {
    running = on;
    start.replaceChildren(icon(on ? 'pause' : 'play'), el('span', { text: on ? 'Pause' : 'Play' }));
    cancelAnimationFrame(timer);
    if (!on) return;
    const from = performance.now() - (Math.acos(1 - state.at / 50) / Math.PI) * half;
    const tick = (t) => {
      if (!running || signal.aborted) return;
      state.at = 50 - 50 * Math.cos((Math.max(0, t - from) / half) * Math.PI);
      move();
      timer = requestAnimationFrame(tick);
    };
    timer = requestAnimationFrame(tick);
  }
  slider.oninput = () => {
    play(false);
    state.at = +slider.value;
    move();
    tell();
  };
  const pickers = choice('Muscle', keys.map((k) => [k, eyeMuscles[k][0]]), state.muscle, (k) => choose(k));
  function choose(k) {
    state.muscle = k;
    pickers.value = k;
    describe();
    move();
    tell();
  }
  tray.append(pickers, el('div', { class: 'ex-play' }, start, slider, out), el('button', { type: 'button', onclick: () => three.look() }, icon('reset'), el('span', { text: 'Reset view' })));
  play(false);
  describe();
  move();
  signal.addEventListener('abort', () => play(false), { once: true });
  panels.dataset.ready = '1';
  return {
    set(next) {
      if (keys.includes(next.muscle)) choose(next.muscle);
      if ('at' in next) {
        play(false);
        state.at = Math.max(0, Math.min(100, +next.at || 0));
        move();
      }
    },
    report() {
      const front = new T.Vector3(0, 0, 1).applyQuaternion(globe.quaternion),
        above = new T.Vector3(0, 1, 0).applyQuaternion(globe.quaternion);
      return { muscle: state.muscle, main: eyeTurns[state.muscle].main, at: Math.round(state.at), looks: front.toArray().map((v) => +v.toFixed(3)), top: above.toArray().map((v) => +v.toFixed(3)), model: three.report() };
    },
  };
}
