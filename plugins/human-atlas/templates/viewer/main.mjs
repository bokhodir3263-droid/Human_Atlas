// Shows whatever is in assets/models. The meaning of each step is in player.mjs.
import { T, createStage, pick } from './stage.mjs';
import { chartPoints, listScenes, stepText, valueText } from './player.mjs';

const $ = (id) => document.getElementById(id),
  json = async (url) => (await fetch(url)).json();
const [manifest, signals] = await Promise.all([json('assets/models/atlas.json'), json('assets/signals.json')]);
const scenes = listScenes(manifest),
  stage = createStage($('stage'));
stage.canvas.tabIndex = 0;
let scene, models, mixer, action, times, series, playing;

// Surfaces without a photographed color get one that only tells parts apart. Bones of a movement share one.
const BONE = '#cdb68c',
  APART = ['#c4806c', '#7d9bb0', '#c2a25f', '#8f83ad', '#6f9c84', '#b37a93'];
const nameOf = (o) => (o.userData.name || o.name || o.parent.userData.name || o.parent.name).replaceAll('_', ' ');
async function open(next) {
  stop();
  for (const m of models || []) stage.scene.remove(m);
  scene = next;
  $('title').textContent = scene.title;
  $('about').textContent = 'Loading';
  models = await Promise.all(scene.files.map((f) => stage.load('assets/models/' + f.file)));
  stage.scene.add(...models);
  mixer = null;
  const box = new T.Box3();
  if (scene.kind === 'movement') {
    const [clip] = models[0].animations;
    // Every track holds the same recorded moments. Steps use them exactly.
    times = clip.tracks[0].times;
    mixer = new T.AnimationMixer(models[0]);
    action = mixer.clipAction(clip).play();
    // The slider sets the time, so the player never moves on by itself.
    action.paused = true;
    for (let i = 0; i < 9; i++) {
      pose(Math.round((i / 8) * (times.length - 1)));
      box.expandByObject(models[0]);
    }
  } else for (const m of models) box.expandByObject(m);
  stage.frame(box, 1.12, 0.5);
  $('about').textContent = scene.note || (scene.kind === 'phases' ? 'Recorded phases. Their real durations are not known.' : 'One person or one scan, not a normal value for everyone.');
  $('credit').textContent = scene.source.credit + '. ' + scene.source.license.name + '.';
  $('time').hidden = scene.steps < 2;
  $('step').max = scene.steps - 1;
  $('step').value = 0;
  listParts();
  listValues();
  show(0);
}
function pose(step) {
  action.time = times[step];
  mixer.update(0);
}
function show(step) {
  $('step').value = step;
  if (mixer) pose(step);
  else if (models.length > 1) models.forEach((m, i) => (m.visible = i === step));
  $('step-text').textContent = stepText(scene, step);
  $('step').setAttribute('aria-valuetext', stepText(scene, step));
  if (series) {
    $('value').textContent = valueText(series, step);
    const x = (step / Math.max(1, scene.steps - 1)) * 100;
    $('chart').lastElementChild.setAttribute('x1', x);
    $('chart').lastElementChild.setAttribute('x2', x);
  }
  stage.draw();
}
function listValues() {
  const found = signals[scene.id]?.series || [];
  $('values').hidden = !found.length;
  series = null;
  if (!found.length) return;
  const kinds = Map.groupBy ? Map.groupBy(found, (s) => s.kind) : found.reduce((m, s) => m.set(s.kind, [...(m.get(s.kind) || []), s]), new Map());
  $('metric').replaceChildren(
    ...[...kinds].map(([kind, list]) => {
      const group = document.createElement('optgroup');
      group.label = kind.replace(/[A-Z]/g, (c) => ' ' + c.toLowerCase());
      group.append(...list.map((s) => new Option(s.title, s.id)));
      return group;
    }),
  );
  $('metric').value = (found.find((s) => /knee_angle|upward/.test(s.id)) || found[0]).id;
  chooseValue();
}
function chooseValue() {
  series = signals[scene.id].series.find((s) => s.id === $('metric').value);
  $('chart').firstElementChild.setAttribute('points', chartPoints(series.values));
  $('method').textContent = series.method + '.';
  show(+$('step').value);
}
function listParts() {
  const parts = new Map();
  for (const m of models)
    m.traverse((o) => {
      if (!o.isMesh) return;
      if (!parts.has(nameOf(o))) parts.set(nameOf(o), []);
      parts.get(nameOf(o)).push(o);
    });
  let painted = false;
  [...parts.values()].forEach((meshes, i) => {
    for (const m of meshes) {
      if (m.geometry.attributes.color) continue;
      painted = scene.kind !== 'movement';
      m.material = new T.MeshStandardMaterial({ color: painted ? APART[i % APART.length] : BONE, roughness: 0.75, side: T.DoubleSide });
    }
  });
  $('colors').hidden = !painted;
  $('picked').textContent = 'Click the model to read a name.';
  $('parts').replaceChildren(
    ...[...parts].map(([name, meshes]) => {
      const item = document.createElement('li'),
        label = document.createElement('label'),
        box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: true });
      box.addEventListener('change', () => {
        for (const m of meshes) m.visible = box.checked;
        stage.draw();
      });
      label.append(box, name);
      item.append(label);
      return item;
    }),
  );
}
function stop() {
  cancelAnimationFrame(playing);
  playing = 0;
  $('play').textContent = 'Play';
}
function play() {
  $('play').textContent = 'Pause';
  // A movement plays at its recorded speed. Phases have no recorded speed, so eight a second is a choice.
  const seconds = scene.kind === 'movement' ? scene.files[0].animation.seconds : scene.steps / 8,
    began = performance.now() - (+$('step').value / scene.steps) * seconds * 1000;
  const tick = (now) => {
    show(Math.floor((((now - began) / 1000 / seconds) % 1) * scene.steps) % scene.steps);
    playing = requestAnimationFrame(tick);
  };
  playing = requestAnimationFrame(tick);
}
$('play').addEventListener('click', () => (playing ? stop() : play()));
$('step').addEventListener('input', () => {
  stop();
  show(+$('step').value);
});
$('metric').addEventListener('change', chooseValue);
stage.canvas.addEventListener('click', (e) => {
  const shown = [];
  for (const m of models) m.traverseVisible((o) => o.isMesh && shown.push(o));
  const { hit } = pick(stage, e, shown);
  $('picked').textContent = hit ? 'You clicked: ' + nameOf(hit.object) : 'Click the model to read a name.';
});
$('model').append(...scenes.map((s, i) => new Option(s.title, i)));
$('choose').hidden = scenes.length < 2;
$('model').addEventListener('change', () => open(scenes[$('model').value]));
await open(scenes[0]);
// For tests and for your own code.
document.body.dataset.ready = '';
window.viewer = { scenes, show, models: () => models, state: () => ({ title: scene.title, step: +$('step').value, value: $('value').textContent, metric: series?.id }) };
