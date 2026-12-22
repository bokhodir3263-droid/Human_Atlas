import { createStage, pick, T } from './stage.mjs';
import { loadScan, createExercise } from './sim.mjs';

const $ = (id) => document.getElementById(id),
  stage = createStage($('stage'));
const get = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw Error('Could not load ' + url);
  return new Uint8Array(await r.arrayBuffer());
};
const manifest = await (await fetch('assets/surfaces/atlas.json')).json();
const [scan, torso, skin] = await Promise.all([
  loadScan((name) => get('assets/scan/' + name)),
  stage.load('assets/surfaces/' + manifest.files[0].file),
  stage.load('assets/skin/skin.glb'),
]);
const exercise = createExercise(scan);

const bone = /vertebra|rib|sacrum|hip|scapula|clavic|femur|humerus|sternum|cartilage/i;
const look = {
  bone: new T.MeshStandardMaterial({ color: 0xded6c6, roughness: 0.9 }),
  soft: new T.MeshStandardMaterial({ color: 0xc98b7c, roughness: 0.75, transparent: true, opacity: 0.22, depthWrite: false }),
  target: new T.MeshStandardMaterial({ color: 0x155fc8, roughness: 0.6 }),
  crossed: new T.MeshStandardMaterial({ color: 0xd06a1f, roughness: 0.6 }),
};
const meshes = new Map();
torso.traverse((m) => m.isMesh && meshes.set(m.userData.atlasId, m));
skin.traverse((m) => {
  if (m.isMesh) m.material = new T.MeshStandardMaterial({ color: 0xb9c6d6, transparent: true, opacity: 0.2, depthWrite: false, roughness: 1 });
});
stage.scene.add(torso, skin);

// The needle is drawn 5 mm wide so that it stays visible. The measurements use a line without width.
const needle = new T.Mesh(new T.CylinderGeometry(0.0025, 0.0025, 1, 12), new T.MeshStandardMaterial({ color: 0x16253a, roughness: 0.4 }));
// Needle and target also show faintly through the tissue in front of them.
const through = (color, opacity) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false });
const needleGhost = new T.Mesh(needle.geometry, through(0x16253a, 0.5)),
  targetGhost = new T.Mesh(undefined, through(0x155fc8, 0.35));
needle.add(needleGhost);
needleGhost.renderOrder = 3;
targetGhost.renderOrder = 2;
const guide = new T.Line(new T.BufferGeometry(), new T.LineDashedMaterial({ color: 0x16253a, dashSize: 0.005, gapSize: 0.004 }));
const mark = new T.Mesh(new T.SphereGeometry(0.004, 16, 12), new T.MeshStandardMaterial({ color: 0x16253a }));
stage.scene.add(needle, guide, mark, targetGhost);

for (const p of [...scan.parts].sort((a, b) => a.title.localeCompare(b.title))) $('target').add(new Option(p.title, p.value));
$('target').value = scan.parts.find((p) => p.title === 'Left kidney').value;

let plan;
const metres = (mm) => new T.Vector3(...mm.map((v) => v / 1000));
const words = { air: 'Air', unlabelled: 'Unnamed tissue' };
// "Left kidney" becomes "left kidney" inside a sentence. "L2 vertebra" stays.
const inText = (title) => (/^[A-Z][a-z]/.test(title) ? title[0].toLowerCase() + title.slice(1) : title);
function setEntry(entry, side) {
  const value = +$('target').value;
  plan = entry && exercise.plan(entry, value);
  document.querySelectorAll('[data-from]').forEach((b) => b.setAttribute('aria-pressed', String(b === side)));
  if (!plan) return say('The needle cannot start there. Choose another place.', 'bad');
  const crossed = new Set(plan.namedBefore);
  for (const p of scan.parts) {
    const m = meshes.get(p.id);
    if (m) m.material = p.value === value ? look.target : crossed.has(p.title) ? look.crossed : bone.test(p.title) ? look.bone : look.soft;
  }
  targetGhost.geometry = meshes.get(plan.target.id).geometry;
  const [a, b] = [metres(plan.entry), metres(plan.to)];
  mark.position.copy(a);
  guide.geometry.setFromPoints([a, b]);
  guide.computeLineDistances();
  $('depth').max = plan.lengthMm;
  $('depth').value = plan.lengthMm;
  $('path').replaceChildren(
    // A click can land a hair outside the skin. Such slivers are measured but not listed.
    ...plan.crossed.filter((c) => c.toMm - c.fromMm >= 0.5).map((c) => {
      const tr = document.createElement('tr');
      for (const t of [c.part?.title ?? words[c.kind], c.fromMm.toFixed(0) + ' to ' + c.toMm.toFixed(0) + ' mm']) {
        const td = document.createElement('td');
        td.textContent = t;
        tr.append(td);
      }
      return tr;
    }),
  );
  $('near').textContent = plan.nearby.length
    ? 'Passes near ' + plan.nearby.slice(0, 4).map((n) => n.part.title + ' (' + n.distanceMm.toFixed(0) + ' mm)').join(', ') + '.'
    : 'Nothing else with a name lies within 10 mm.';
  if (plan.reachesAtMm === null) say('The line does not reach the target.', 'bad');
  else if (plan.namedBefore.length) say('Enters the ' + inText(plan.target.title) + ' at ' + plan.reachesAtMm.toFixed(0) + ' mm, after crossing ' + plan.namedBefore.map(inText).join(', ') + '.', 'warn');
  else say('Enters the ' + inText(plan.target.title) + ' at ' + plan.reachesAtMm.toFixed(0) + ' mm and crosses no other named structure.', 'good');
  advance();
}
function say(text, mood) {
  $('status').textContent = text;
  $('status').className = 'status ' + mood;
}
function advance() {
  if (!plan) return;
  const depth = +$('depth').value,
    a = metres(plan.entry),
    way = metres(plan.to).sub(a).normalize(),
    outside = 0.06,
    length = depth / 1000 + outside;
  needle.scale.y = length;
  needle.position.copy(a).addScaledVector(way, depth / 1000 - length / 2);
  needle.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), way);
  const here = exercise.at(plan, depth),
    i = plan.crossed.filter((c) => c.toMm - c.fromMm >= 0.5).indexOf(here);
  [...$('path').children].forEach((tr, k) => (k === i ? tr.setAttribute('aria-current', 'true') : tr.removeAttribute('aria-current')));
  $('depth-text').textContent = depth.toFixed(0) + ' mm, ' + inText(here.part?.title ?? words[here.kind]);
  slice(way, depth);
  stage.draw();
}
// CT samples in the plane that holds the needle. Left to right follows the needle.
function slice(way, depth) {
  const canvas = $('slice'),
    ctx = canvas.getContext('2d'),
    { width: w, height: h } = canvas,
    picture = ctx.createImageData(w, h);
  const up = Math.abs(way.y) < 0.8 ? new T.Vector3(0, 1, 0) : new T.Vector3(0, 0, 1),
    side = up.addScaledVector(way, -up.dot(way)).normalize(),
    mm = Math.max((plan.lengthMm + 40) / w, 0.2),
    target = +$('target').value;
  for (let y = 0, k = 0; y < h; y++)
    for (let x = 0; x < w; x++, k += 4) {
      const along = x * mm - 15,
        across = (h / 2 - y) * mm;
      const p = scan.toVoxel(plan.entry.map((v, i) => v + way.getComponent(i) * along + side.getComponent(i) * across)),
        g = scan.grayAt(p) ?? 0,
        label = scan.labelAt(p);
      const tint = label === target ? [0.55, 0.8, 1.35] : [1, 1, 1];
      for (let c = 0; c < 3; c++) picture.data[k + c] = g * tint[c];
      picture.data[k + 3] = 255;
    }
  ctx.putImageData(picture, 0, 0);
  for (const [wide, color] of [[7, '#0c1624'], [3, '#ffcb54']]) {
    ctx.lineWidth = wide;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo((depth + 15) / mm, h / 2);
    ctx.stroke();
  }
}
const bodyBox = new T.Box3().setFromObject(skin);
function from(direction) {
  // Look from the entry side, a little turned, so the needle is seen from the side.
  stage.frame(bodyBox, 1.08, Math.atan2(direction[0], direction[2]) + 0.6);
  setEntry(exercise.skinPoint(+$('target').value, direction), document.querySelector(`[data-from="${direction}"]`));
}
let way = [0, 0, -1];
for (const b of document.querySelectorAll('[data-from]'))
  b.onclick = () => from((way = b.dataset.from.split(',').map(Number)));
$('target').onchange = () => from(way);
$('depth').oninput = advance;
// A click sets the entry. A drag turns the view.
let press;
stage.canvas.addEventListener('pointerdown', (e) => (press = [e.clientX, e.clientY]));
stage.canvas.addEventListener('pointerup', (e) => {
  if (!press || Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 5) return;
  const { hit } = pick(stage, e, [skin]);
  if (hit) setEntry(hit.point.toArray().map((v) => v * 1000));
});
from(way);
// Read by tests and by agents that drive the page.
window.exercise = { plan: () => plan, setEntry, from, target: (value) => (($('target').value = value), from(way)) };
document.body.dataset.ready = 'true';
