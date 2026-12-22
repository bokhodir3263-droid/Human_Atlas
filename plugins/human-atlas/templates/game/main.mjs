import { createStage, pick, T } from './stage.mjs';
import { createGame } from './game.mjs';

const $ = (id) => document.getElementById(id),
  stage = createStage($('stage')),
  status = $('status');
stage.canvas.tabIndex = 0;
const say = (text, mood = '') => {
  status.textContent = text;
  status.className = 'status ' + mood;
};

// Read the file names from the export, so new organs need no code change.
async function folder(name) {
  const manifest = await (await fetch('assets/' + name + '/atlas.json')).json(),
    file = manifest.files.find((f) => f.parts);
  return { model: await stage.load('assets/' + name + '/' + file.file), parts: file.parts };
}
const [organs, skeleton] = await Promise.all([folder('organs'), folder('skeleton')]);
skeleton.model.traverse((m) => {
  if (m.isMesh) m.material = new T.MeshStandardMaterial({ color: 0xc4b89f, transparent: true, opacity: 0.42, depthWrite: false, roughness: 0.9 });
});
stage.scene.add(skeleton.model);

// An organ can have several surfaces. Its record id is the part before the last colon.
const pieces = new Map();
for (const mesh of [...organs.model.children]) {
  const id = mesh.userData.atlasId.split(':').slice(0, 2).join(':');
  if (!pieces.has(id)) {
    const group = new T.Group();
    pieces.set(id, { id, group, name: id.replace('organ:sio-', '').replaceAll('-', ' ').replace(/^./, (c) => c.toUpperCase()) });
    stage.scene.add(group);
  }
  pieces.get(id).group.add(mesh);
}
stage.controls.enablePan = false;

// Leave room beside the body for the widest organ.
const body = new T.Box3().setFromObject(skeleton.model),
  gap = 0.02,
  widest = Math.max(...[...pieces.values()].map((p) => (p.box = new T.Box3().setFromObject(p.group)).getSize(new T.Vector3()).x)),
  view = body.clone();
view.max.x += gap + widest;
view.min.x -= gap + widest;
stage.frame(view, 1.06);
const count = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const step = 0.005;
let game, active, home;
function begin() {
  game = createGame([...pieces.values()].map(({ id, name }) => ({ id, name })));
  active = null;
  for (const p of pieces.values()) p.group.visible = false;
  $('again').disabled = true;
  say('Choose the first organ.');
  list();
}
function list() {
  $('pieces').replaceChildren(
    ...game.state.pieces.map((p) => {
      const li = document.createElement('li'),
        b = document.createElement('button');
      b.textContent = p.name;
      if (p.placed) {
        const mark = document.createElement('small');
        mark.textContent = 'In place';
        b.append(mark);
      }
      b.disabled = p.placed;
      b.setAttribute('aria-pressed', String(active?.id === p.id));
      b.onclick = () => choose(p.id);
      li.append(b);
      return li;
    }),
  );
  $('hint').disabled = !active;
  stage.draw();
}
function choose(id) {
  if (active) active.group.visible = false;
  active = pieces.get(id);
  // Start beside the body, at the same height for every organ, so the start gives nothing away.
  active.group.position.set(0, 0, 0);
  home = active.box.getCenter(new T.Vector3());
  active.group.position.set(body.max.x + gap - active.box.min.x, body.getCenter(new T.Vector3()).y - home.y, 0);
  active.group.visible = true;
  say('Drag the ' + active.name.toLowerCase() + ' to its place and release it.');
  list();
  stage.canvas.focus({ preventScroll: true });
}
function drop() {
  const { group, name, id } = active,
    offset = group.position.toArray(),
    { fits, errorMm } = game.place(id, offset);
  const mm = Math.round(errorMm);
  if (!fits) return say('Not there yet. It is ' + mm + ' mm away.', 'bad');
  group.position.set(0, 0, 0);
  active = null;
  const r = game.result();
  if (r.finished) {
    say(`All ${r.total} organs are in place. You needed ${count(Math.round(r.seconds), 'second', 'seconds')} and ${count(r.misses, 'wrong try', 'wrong tries')}. The mean distance was ${Math.round(r.meanErrorMm)} mm.`, 'good');
    $('again').disabled = false;
  } else say(name + ' placed, ' + mm + ' mm from its exact position.', 'good');
  list();
}

// Drag across a plane that faces the camera and passes through the organ's own depth.
let drag;
const plane = new T.Plane(),
  spot = new T.Vector3();
stage.canvas.addEventListener('pointerdown', (e) => {
  if (!active) return;
  const { ray, hit } = pick(stage, e, [active.group]);
  if (!hit) return;
  stage.controls.enabled = false;
  stage.canvas.setPointerCapture(e.pointerId);
  plane.setFromNormalAndCoplanarPoint(stage.camera.getWorldDirection(new T.Vector3()), home.clone().add(active.group.position));
  ray.intersectPlane(plane, spot);
  drag = active.group.position.clone().sub(spot);
});
stage.canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (pick(stage, e, []).ray.intersectPlane(plane, spot)) active.group.position.copy(spot).add(drag);
  stage.draw();
});
for (const type of ['pointerup', 'pointercancel'])
  stage.canvas.addEventListener(type, () => {
    if (!drag) return;
    drag = null;
    stage.controls.enabled = true;
    if (type === 'pointerup') drop();
  });
const keys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
stage.canvas.addEventListener('keydown', (e) => {
  if (!active) return;
  if (keys[e.key]) {
    const by = step * (e.shiftKey ? 5 : 1);
    active.group.position.x += keys[e.key][0] * by;
    active.group.position.y += keys[e.key][1] * by;
    stage.draw();
  } else if (e.key === 'Enter') drop();
  else return;
  e.preventDefault();
});
$('hint').onclick = () => {
  const ghost = active.group.clone();
  ghost.position.set(0, 0, 0);
  ghost.traverse((m) => {
    if (m.isMesh) m.material = new T.MeshStandardMaterial({ color: 0x155fc8, transparent: true, opacity: 0.35 });
  });
  stage.scene.add(ghost);
  stage.draw();
  setTimeout(() => {
    stage.scene.remove(ghost);
    stage.draw();
  }, 1200);
};
$('again').onclick = begin;
begin();
// Read by tests and by agents that drive the page.
window.puzzle = { choose, drop, move: (x, y) => (active.group.position.set(x, y, 0), stage.draw()), result: () => game.result() };
document.body.dataset.ready = 'true';
