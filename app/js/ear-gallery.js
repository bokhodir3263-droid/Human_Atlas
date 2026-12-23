// Twenty real labyrinths at one scale. Each stands in its own cell of the page and all turn together.
// One canvas draws every cell, so twenty models need one graphics context.
import { el } from './ui.js';
import { icon } from './icons.js';
import { choice } from './field.js';
import { T, surfaces } from './stage3d.js';
import { catalog } from './explore-load.js';

export async function earsView(root, { settings, signal, facts, changed }) {
  const { ear: c } = await catalog('organ-pages');
  const canvas = el('canvas', { 'aria-hidden': 'true' }),
    grid = el('div', { class: 'ex-ears-grid', role: 'group', 'aria-label': 'Labyrinths' }),
    box = el('div', { class: 'ex-ears', tabindex: '0', 'aria-label': 'Drag or use the arrow keys to turn all of them' }, canvas, grid),
    tray = el('div', { class: 'tray' }),
    wait = el('p', { class: 'ex-wait', role: 'status', text: 'Loading the models…' });
  root.append(box, tray);
  box.append(wait);
  const found = await surfaces(new URL('../../data/' + c.glb, import.meta.url).href, signal);
  signal.throwIfAborted();
  wait.remove();
  const state = { yaw: +settings.yaw || 0, pitch: settings.pitch ? +settings.pitch : 20, mirror: settings.mirror !== '0', order: settings.order === 'size' ? 'size' : 'name', pick: c.ears.some((e) => e.id === settings.part) ? settings.part : null };
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setScissorTest(true);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, -1, 1),
    holder = new T.Group(),
    middle = new T.Group();
  const lights = new T.Group();
  lights.add(new T.HemisphereLight(0xfffbfb, 0x887989, 1.3));
  for (const [x, y, z, tint, power] of [[-0.85, 1.1, 1, 0xfff5ec, 2.2], [1, 0.4, -0.6, 0xd5e6ff, 1.7]]) {
    const l = new T.DirectionalLight(tint, power);
    l.position.set(x, y, z);
    lights.add(l);
  }
  holder.add(middle);
  scene.add(lights, holder);
  const plain = new T.MeshStandardMaterial({ color: '#c9a24a', roughness: 0.6, side: T.DoubleSide }),
    chosen = new T.MeshStandardMaterial({ color: '#c4541b', roughness: 0.6, side: T.DoubleSide });
  const meshes = new Map(
    c.ears.map((e) => {
      const g = found.get(e.id);
      if (!g.attributes.normal) g.computeVertexNormals();
      g.computeBoundingBox();
      return [e.id, { mesh: new T.Mesh(g, plain), centre: g.boundingBox.getCenter(new T.Vector3()) }];
    }),
  );
  const cells = new Map();
  let raf = 0;
  const redraw = () => (raf ||= requestAnimationFrame(paint));
  function arrange() {
    const list = [...c.ears].sort((a, b) => (state.order === 'size' ? b.mm3 - a.mm3 : a.id.localeCompare(b.id)));
    grid.replaceChildren();
    cells.clear();
    for (const e of list) {
      const b = el('button', { type: 'button', 'aria-pressed': String(state.pick === e.id), 'data-ear': e.id, onclick: () => pick(e.id) }, el('b', { text: e.id }), el('small', { text: Math.round(e.mm3) + ' mm³' }));
      cells.set(e.id, b);
      grid.append(b);
    }
    redraw();
  }
  function paint() {
    raf = 0;
    if (signal.aborted) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(2, devicePixelRatio || 1);
    renderer.setPixelRatio(ratio);
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) renderer.setSize(w, h, false);
    renderer.setScissor(0, 0, w, h);
    renderer.setViewport(0, 0, w, h);
    renderer.setClearColor(0, 0);
    renderer.clear();
    const frame = canvas.getBoundingClientRect();
    holder.rotation.set((state.pitch * Math.PI) / 180, (state.yaw * Math.PI) / 180, 0, 'XYZ');
    for (const e of c.ears) {
      const r = cells.get(e.id).getBoundingClientRect(),
        x = r.left - frame.left,
        y = r.top - frame.top;
      if (y + r.height < 0 || y > h) continue;
      // Every cell shows 21 mm across its shorter side.
      const half = 0.0105,
        k = Math.min(r.width, r.height);
      camera.left = (-half * r.width) / k;
      camera.right = (half * r.width) / k;
      camera.top = (half * r.height) / k;
      camera.bottom = (-half * r.height) / k;
      camera.updateProjectionMatrix();
      const { mesh, centre } = meshes.get(e.id),
        // The authors measured left ears in a mirrored frame, so the stored left ears already look like right ones.
        flip = !state.mirror && e.side === 'left' ? -1 : 1;
      mesh.material = state.pick === e.id ? chosen : plain;
      mesh.position.copy(centre).negate();
      middle.scale.set(flip, 1, 1);
      middle.clear();
      middle.add(mesh);
      renderer.setViewport(x, h - y - r.height, r.width, r.height);
      renderer.setScissor(x, h - y - r.height, r.width, r.height);
      renderer.render(scene, camera);
    }
    box.dataset.ready = '1';
  }
  const tell = () => changed({ yaw: Math.round(state.yaw), pitch: Math.round(state.pitch), ...(state.order === 'size' && { order: 'size' }), ...(!state.mirror && { mirror: 0 }), ...(state.pick && { part: state.pick }) });
  function pick(id) {
    state.pick = state.pick === id ? null : id;
    for (const [k, b] of cells) b.setAttribute('aria-pressed', String(k === state.pick));
    describe();
    redraw();
    tell();
  }
  function describe() {
    const e = c.ears.find((x) => x.id === state.pick),
      all = c.ears.map((x) => x.mm3);
    facts.replaceChildren(
      e
        ? el('div', { class: 'ex-fact' }, el('h2', { text: 'Ear ' + e.id }), el('dl', {}, ...[['Side', e.side], ['Volume', Math.round(e.mm3) + ' mm³'], ['Size', e.size.map((v) => v.toFixed(1)).join(' × ') + ' mm']].flatMap(([a, b]) => [el('dt', { text: a }), el('dd', { text: b })])))
        : el('p', { text: 'Pick one to see its measurements. The smallest holds ' + Math.round(Math.min(...all)) + ' mm³ and the largest ' + Math.round(Math.max(...all)) + ' mm³.' }),
      el('p', { class: 'quiet', text: 'Volumes are computed here from the surfaces that the authors drew on hospital CT.' }),
    );
  }
  // Dragging turns all ears. A click still picks one.
  let from;
  box.addEventListener('pointerdown', (e) => (from = { x: e.clientX, y: e.clientY, yaw: state.yaw, pitch: state.pitch, moved: false }));
  box.addEventListener('pointermove', (e) => {
    if (!from || !e.buttons) return;
    const dx = e.clientX - from.x,
      dy = e.clientY - from.y;
    if (!from.moved && Math.hypot(dx, dy) < 5) return;
    if (!from.moved) box.setPointerCapture(e.pointerId);
    from.moved = true;
    state.yaw = from.yaw + dx * 0.5;
    state.pitch = Math.max(-90, Math.min(90, from.pitch + dy * 0.5));
    redraw();
  });
  box.addEventListener('pointerup', () => {
    if (from?.moved) {
      tell();
      box.addEventListener('click', (e) => (e.stopPropagation(), e.preventDefault()), { once: true, capture: true });
      setTimeout(() => (from = null));
    } else from = null;
  });
  box.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
    if (!d) return;
    e.preventDefault();
    state.yaw += d[0];
    state.pitch = Math.max(-90, Math.min(90, state.pitch + d[1]));
    redraw();
    tell();
  });
  box.addEventListener('scroll', redraw);
  const mirror = el('button', { type: 'button', 'aria-pressed': String(state.mirror), onclick: () => ((state.mirror = !state.mirror), mirror.setAttribute('aria-pressed', String(state.mirror)), redraw(), tell()) }, icon('compare'), el('span', { text: 'Mirror left ears' }));
  tray.append(
    choice('Order', [['name', 'By number'], ['size', 'Largest first']], state.order, (v) => ((state.order = v), arrange(), tell())),
    mirror,
    ...[['From the front', 0, 0], ['From above', 0, 90], ['From the side', 90, 0]].map(([name, yaw, pitch]) => el('button', { type: 'button', onclick: () => (Object.assign(state, { yaw, pitch }), redraw(), tell()) }, el('span', { text: name }))),
  );
  arrange();
  describe();
  const watch = new ResizeObserver(redraw);
  watch.observe(box);
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      for (const { mesh } of meshes.values()) mesh.geometry.dispose();
      plain.dispose();
      chosen.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
    { once: true },
  );
  return {
    set(next) {
      if ('part' in next) pick(next.part);
      Object.assign(state, next);
      redraw();
    },
    report: () => (paint(), { ears: c.ears.length, yaw: state.yaw, pitch: state.pitch, part: state.pick, lost: renderer.getContext().isContextLost() }),
  };
}
