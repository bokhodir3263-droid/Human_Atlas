// 3D body view: loads the per-system GLB files, handles picking, highlighting and camera motion.
import { steadyFetch } from './steady-fetch.mjs';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const HOVER = new THREE.Color(0x61bfda);
const SELECT = new THREE.Color(0xff8a39);
// people who ask their system for less motion get instant camera moves instead of flights
const still = () => document.body.dataset.still==='true' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class BodyView {
  constructor(canvas, { onHover, onSelect, onProgress, onView, onRender }) {
    this.canvas = canvas; this.onRender=onRender;
    this.onHover = onHover; this.onSelect = onSelect; this.onProgress = onProgress; this.onView = onView;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.01, 50);
    this.camera.position.set(0, 0.1, 4.2);
    this.scene.add(this.camera);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x35404e, 0.85));
    const head = new THREE.DirectionalLight(0xffeee0, 2.05); head.position.set(-0.87, 0.98, 1.4); this.camera.add(head);
    const rim = new THREE.DirectionalLight(0x97ceff, 1.75); rim.position.set(1.3, 0.7, -0.8); this.camera.add(rim);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.addEventListener('start',()=>{
      this.tween=null; this.setHover(null);
      if(this.renderer.getPixelRatio()>1)this.renderer.setPixelRatio(1);
    });
    this.controls.enableDamping = !still(); this.controls.dampingFactor = 0.09;
    this.controls.minDistance = 0.03; this.controls.maxDistance = 9; this.controls.autoRotateSpeed = 1.1;
    this.controls.addEventListener('change', () => { this.dirty = true; });
    this.controls.addEventListener('end', () => {
      const ratio=Math.min(window.devicePixelRatio||1,2);
      if(ratio!==this.renderer.getPixelRatio()){this.renderer.setPixelRatio(ratio);this.dirty=true;}
      this.onView?.();
    });

    const draco = new DRACOLoader(); draco.setDecoderPath(new URL('../vendor/three/draco/', import.meta.url).href);
    this.loader = new GLTFLoader(); this.loader.setDRACOLoader(draco);

    this.root = new THREE.Group(); this.scene.add(this.root);
    // one cut plane, shared with the picking shader so that parts cut away cannot be picked
    this.cut = { n: { value: new THREE.Vector3() }, c: { value: 1 } }; this.cutState = null;
    this.systems = new Map();   // id -> { group, state: 'on'|'ghost'|'off', loaded }
    this.meshes = new Map();    // node name -> Mesh
    this.pickList = [];         // index -> Mesh
    this.hidden = new Set();    // node names hidden by the user
    this.isolated = null; this.selected = null; this.hovered = null;
    this.explode = 0; this.tween = null; this.dirty = true; this.loadToken = 0;

    this.pickTarget = new THREE.WebGLRenderTarget(1, 1);
    this.pickBuf = new Uint8Array(4);
    this.pointer = { x: 0, y: 0, moved: false, down: null, inside: false };
    canvas.addEventListener('pointermove', (e) => { this.pointer.x = e.clientX; this.pointer.y = e.clientY; this.pointer.moved = true; this.pointer.inside = true; });
    canvas.addEventListener('pointerleave', () => { this.pointer.inside = false; this.pointer.moved=false; this.setHover(null); });
    canvas.addEventListener('pointerdown', (e) => { this.pointer.down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    canvas.addEventListener('pointerup', (e) => {
      const d = this.pointer.down; this.pointer.down = null;
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5 || performance.now() - d.t > 600) return;
      this.onSelect(this.pick(e.clientX, e.clientY));
    });
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
    this.active = false;
    const loop = () => { requestAnimationFrame(loop); if (this.active && !document.hidden && (this.dirty || this.tween || this.controls.autoRotate || this.pointer.moved || this.settling)) this.frame(); };
    loop();
  }

  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.dirty = true;
  }

  frame() {
    const now = performance.now();
    if (this.tween) {
      const k = Math.min(1, (now - this.tween.t0) / this.tween.ms); const e = ease(k);
      this.camera.position.lerpVectors(this.tween.p0, this.tween.p1, e);
      this.controls.target.lerpVectors(this.tween.q0, this.tween.q1, e);
      if (k >= 1) { this.tween = null; this.onView?.(); }
      this.dirty = true;
    }
    this.settling=this.controls.update();
    if (now-(this.lastPick||0)>85 && this.pointer.moved && this.pointer.inside && !this.pointer.down && !this.tween) {
      this.pointer.moved = false; this.lastPick=now;
      this.setHover(this.pick(this.pointer.x, this.pointer.y));
    }
    if (this.dirty) { this.dirty = false; this.renderer.render(this.scene, this.camera); this.onRender?.(this); }
  }

  // --- loading -----------------------------------------------------------
  async readModel(url) {
    const signal=this.request.signal;
    const response=await steadyFetch(url,{signal});
    if(!response.ok)throw new Error(response.status+' '+url);
    const model=await this.loader.parseAsync(await response.arrayBuffer(),new URL('.',url).href);
    if(signal.aborted) {
      model.scene.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose();}});
      signal.throwIfAborted();
    }
    return model;
  }

  async loadGroup(info) {
    const system = this.systems.get(info.id);
    const nav = this.catalog.detail?.[info.file];
    system.overview = !!nav && document.body.dataset.quality !== 'original';
    if (system.overview) {
      try { return await this.readModel(this.dataUrl + nav.file); }
      catch (e) {
        if (this.systems.get(info.id)!==system || e.name==='AbortError') throw e;
        system.overview=false;
      }
    }
    return this.readModel(this.dataUrl+info.file);
  }

  // Replace one complete system atomically, preserving the user's visibility,
  // isolation and cut. Never mix vertices from different coordinate frames.
  async refine(id) {
    const sys = this.systems.get(id);
    if(!sys?.loaded || !sys.overview) return;
    if(sys.refining) return sys.refining;
    sys.refining = this.readModel(this.dataUrl+sys.info.file).then(({scene})=>{
      if(this.systems.get(id)!==sys) return;
      const old = new Set();
      sys.group.traverse(m=>{if(m.isMesh)old.add(m)});
      const count = [...old].length;
      let incoming=0;
      scene.traverse(m=>{if(m.isMesh)incoming++});
      if (count!==incoming) throw Error('Detail mesh count mismatch');
      this.root.remove(sys.group);
      for (const m of old) {
        m.geometry.dispose(); m.material.dispose(); m.userData.pickMat.dispose();
        this.meshes.delete(m.userData.node);
        this.pickList[m.userData.pickId-1]=null;
      }
      sys.overview=false;
      this.addSystem(sys.info,scene);
    }).finally(()=>{sys.refining=null});
    return sys.refining;
  }

  async load(catalog, dataUrl, states, priority) {
    this.request?.abort();
    this.request=new AbortController();
    this.tween=null;
    const token = ++this.loadToken;
    this.clear(); this.catalog = catalog; this.dataUrl = dataUrl;
    this.bodyCenter = new THREE.Vector3().addVectors(new THREE.Vector3(...catalog.bounds.min), new THREE.Vector3(...catalog.bounds.max)).multiplyScalar(0.5);
    this.bodyBox = new THREE.Box3(new THREE.Vector3(...catalog.bounds.min), new THREE.Vector3(...catalog.bounds.max));
    for (const s of catalog.systems) this.systems.set(s.id, { group: null, state: states[s.id] || 'on', loaded: false, info: s });
    this.resetView(0);
    // A catalog marked lazy (BodyParts3D) loads a hidden group only when it is first shown.
    const queue = catalog.systems.filter((s) => !(catalog.lazy && this.systems.get(s.id).state === 'off')).sort((a, b) => (b.id===priority)-(a.id===priority) || a.bytes - b.bytes);
    const total = queue.reduce((a, s) => a + s.bytes, 0) || 1; let done = 0;
    for (const s of queue) this.systems.get(s.id).loading = true;
    const worker = async () => {
      while (queue.length) {
        const s = queue.shift();
        const gltf = await this.loadGroup(s);
        if (token !== this.loadToken) return;
        this.addSystem(s, gltf.scene); this.systems.get(s.id).loading = false;
        done += s.bytes; this.onProgress(done / total, s.id);
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    return token === this.loadToken;
  }

  addSystem(info, scene) {
    const sys = this.systems.get(info.id); sys.group = scene; sys.loaded = true;
    scene.traverse((o) => {
      if (!o.isMesh) return;
      let n = o; while (n && !(n.userData.name && this.catalog.nodes[n.userData.name])) n = n.parent;
      const name = n ? n.userData.name : o.name;
      o.material = o.material.clone(); o.material.metalness = 0; o.material.roughness = Math.max(0.45, o.material.roughness);
      o.userData.node = name; o.userData.system = info.id;
      o.userData.baseOpacity = o.material.opacity; o.userData.baseTransparent = o.material.transparent;
      o.userData.basePos = o.position.clone();
      o.geometry.computeBoundingBox();
      o.updateWorldMatrix(true, false);
      o.userData.center = o.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(o.matrixWorld);
      if(this.sex==='bp3d'){
        const palette={'skeletal':'#e6d9bd','alimentary':'#c68461','muscular':'#b04c3d','respiratory':'#ae6560','nervous':'#e7b768','cardiovascular':'#c94230','urinary':'#bf774b','genital':'#ce817b'};
        const tone=palette[info.id.split('-')[0]];
        if(tone) o.material.color.set(tone);
      }
      o.userData.overview=sys.overview;
      const id = o.userData.pickId = this.pickList.push(o);  // ids start at 1
      o.userData.pickMat = new THREE.ShaderMaterial({
        uniforms: { c: { value: new THREE.Vector3((id & 255) / 255, ((id >> 8) & 255) / 255, ((id >> 16) & 255) / 255) }, cutN: this.cut.n, cutC: this.cut.c },
        vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader: 'uniform vec3 c;uniform vec3 cutN;uniform float cutC;varying vec3 w;void main(){if(dot(w,cutN)+cutC<0.0)discard;gl_FragColor=vec4(c,1.0);}', side: THREE.DoubleSide,
      });
      this.meshes.set(name, o);
    });
    this.root.add(scene);
    this.applyExplode(); this.refresh();
  }

  clear() {
    for (const m of this.meshes.values()) { m.geometry.dispose(); m.material.dispose(); m.userData.pickMat.dispose(); }
    this.root.clear(); this.systems.clear(); this.meshes.clear(); this.pickList = [];
    this.hidden.clear(); this.isolated = null; this.selected = null; this.hovered = null; this.dirty = true;
  }

  // --- tree helpers ------------------------------------------------------
  descendants(name) {
    if (!this._kids) { this._kids = new Map(); }
    if (this._kidsFor !== this.catalog) {
      this._kids = new Map(); this._kidsFor = this.catalog;
      for (const [n, v] of Object.entries(this.catalog.nodes)) { if (v.p) { if (!this._kids.has(v.p)) this._kids.set(v.p, []); this._kids.get(v.p).push(n); } }
    }
    const out = []; const stack = [name];
    while (stack.length) { const n = stack.pop(); if (this.meshes.has(n)) out.push(this.meshes.get(n)); for (const k of this._kids.get(n) || []) stack.push(k); }
    return out;
  }
  children(name) { this.descendants(name); return this._kids.get(name) || []; }

  // --- appearance --------------------------------------------------------
  refresh() {
    const iso = this.isolated ? new Set(this.descendants(this.isolated)) : null;
    const sel = this.selected ? new Set(this.descendants(this.selected)) : new Set();
    const hov = this.hovered ? new Set(this.descendants(this.hovered)) : new Set();
    for (const m of this.meshes.values()) {
      const st = this.systems.get(m.userData.system).state;
      let visible = st !== 'off' && !this.hidden.has(m.userData.node);
      let ghost = st === 'ghost';
      if (iso) { visible = iso.has(m) && !this.hidden.has(m.userData.node); ghost = false; }
      m.visible = visible; m.userData.pickable = visible && !ghost;
      const mat = m.material;
      if (ghost) { mat.transparent = true; mat.opacity = 0.14; mat.depthWrite = false; m.renderOrder = 2; }
      else { mat.transparent = m.userData.baseTransparent; mat.opacity = m.userData.baseOpacity; mat.depthWrite = true; m.renderOrder = 0; }
      if (sel.has(m) && this.selected !== this.isolated) { mat.emissive.copy(SELECT); mat.emissiveIntensity = 0.55; }
      else if (hov.has(m)) { mat.emissive.copy(HOVER); mat.emissiveIntensity = 0.6; }
      else mat.emissiveIntensity = 0, mat.emissive.setRGB(0, 0, 0);
    }
    this.dirty = true;
  }
  // Resolves once the group is on screen (at once, unless a lazy group has to be fetched first).
  async setSystemState(id, state) {
    const s = this.systems.get(id); if (!s) return;
    s.state = state; this.refresh();
    if (state === 'off' || s.loaded || s.loading) return;
    const token = this.loadToken; s.loading = true;
    try {
      const gltf = await this.loadGroup(s.info);
      if (token !== this.loadToken) return;
      this.addSystem(s.info, gltf.scene); this.onProgress(1, id);
    } catch (e) { if (!this.request.signal.aborted && token===this.loadToken) throw e; } finally { s.loading = false; }
  }
  setHover(name) { if (name === this.hovered) { if (name) this.onHover(name, this.pointer.x, this.pointer.y); return; } this.hovered = name; this.refresh(); this.onHover(name, this.pointer.x, this.pointer.y); }
  setSelected(name) { this.selected = name; this.refresh(); }
  isolate(name) {
    this.isolated = name;
    this.applyExplode();
    this.refresh();
  }
  hide(name) { for (const m of this.descendants(name)) this.hidden.add(m.userData.node); this.refresh(); }
  showAll() { this.hidden.clear(); this.isolate(null); }

  setExplode(k) { this.explode = k; this.applyExplode(); this.dirty = true; }
  applyExplode() {
    const v = new THREE.Vector3(), inv = new THREE.Matrix4();
    for (const m of this.meshes.values()) m.position.copy(m.userData.basePos);
    const origin = this.isolated ? this.boxOf(this.isolated)?.getCenter(new THREE.Vector3()) : this.bodyCenter;
    if (this.explode > 0 && origin) {
      for (const m of this.isolated ? this.descendants(this.isolated) : this.meshes.values()) {
        v.copy(m.userData.center).sub(origin).multiplyScalar(this.explode * 1.6);
        inv.copy(m.parent.matrixWorld).invert().setPosition(0, 0, 0); v.applyMatrix4(inv);
        m.position.add(v);
      }
    }
    if (this.cutState) this.setCut(this.cutState.axis,this.cutState.frac);
  }

  // --- camera ------------------------------------------------------------
  boxOf(name) {
    const box = new THREE.Box3();
    for (const m of this.descendants(name)) { m.updateWorldMatrix(true, false); box.union(new THREE.Box3().copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld)); }
    return box.isEmpty() ? null : box;
  }
  // Reproduce the actual camera used by build-previews.mjs. The locator marks
  // the projected model bounding-box centre, never a surface or tissue coordinate.
  locator(name) {
    if(!this.bodyBox || !name || this.explode)return null;
    const box=this.boxOf(name);
    if(!box)return null;
    const cam = new THREE.PerspectiveCamera(this.camera.fov,510/1080,0.01,50);
    const span=this.bodyBox.getSize(new THREE.Vector3());
    const dist=Math.max(span.y,span.x/cam.aspect)*.54/Math.tan(cam.fov*Math.PI/360)+span.z/2;
    cam.position.copy(this.bodyCenter).addScaledVector(new THREE.Vector3(0,.03,1).normalize(),dist);
    cam.lookAt(this.bodyCenter);
    cam.updateMatrixWorld();
    const q=box.getCenter(new THREE.Vector3()).project(cam);
    return [(q.x+1)*50,(1-q.y)*50];
  }
  frameBox(box, ms = 900, dir = null) {
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const fov = (this.camera.fov * Math.PI) / 180; const fit = Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * this.camera.aspect));
    let dist = Math.max(0.05, (sphere.radius / Math.sin(fit / 2)) * 1.08);
    if (box === this.bodyBox && dir) {
      const span = box.getSize(new THREE.Vector3());
      dist = Math.max(span.y, span.x / this.camera.aspect) * 0.54 / Math.tan(fov / 2) + span.z / 2;
    }
    const d = dir ? dir.clone().normalize() : this.camera.position.clone().sub(this.controls.target).normalize();
    const p1 = sphere.center.clone().add(d.multiplyScalar(dist));
    if (still()) ms = 0;
    if (!ms) { this.tween = null; this.camera.position.copy(p1); this.controls.target.copy(sphere.center); this.controls.update(); this.dirty = true; return; }
    this.tween = { t0: performance.now(), ms, p0: this.camera.position.clone(), p1, q0: this.controls.target.clone(), q1: sphere.center.clone() };
  }
  // exact camera: [position x, y, z, target x, y, z] in model units (metres)
  // while a camera flight is under way, the view is where the flight will end
  getView() { const r = (v) => [v.x, v.y, v.z].map((n) => +n.toFixed(4)); return this.tween ? [...r(this.tween.p1), ...r(this.tween.q1)] : [...r(this.camera.position), ...r(this.controls.target)]; }
  setView(v, ms = 500) {
    if (!Array.isArray(v) || v.length !== 6 || !v.every((n) => Number.isFinite(n) && Math.abs(n) < 50)) return false;
    const p1 = new THREE.Vector3(v[0], v[1], v[2]), q1 = new THREE.Vector3(v[3], v[4], v[5]);
    if (still()) ms = 0;
    if (!ms) { this.tween = null; this.camera.position.copy(p1); this.controls.target.copy(q1); this.controls.update(); this.dirty = true; return true; }
    this.tween = { t0: performance.now(), ms, p0: this.camera.position.clone(), p1, q0: this.controls.target.clone(), q1 };
    return true;
  }
  focus(name, ms = 900) { const b = this.boxOf(name); if (b) this.frameBox(b, ms); }
  resetView(ms = 900) { this.frameBox(this.bodyBox, ms, new THREE.Vector3(0, 0.03, 1)); }
  setAutoRotate(on) { this.controls.autoRotate = on; this.dirty = true; }
  // keyboard turning and zooming: angles in radians around the current target
  nudge(az, pol, zoom = 1) {
    const off = this.camera.position.clone().sub(this.controls.target); const s = new THREE.Spherical().setFromVector3(off);
    s.theta += az; s.phi = Math.min(Math.PI - 0.05, Math.max(0.05, s.phi + pol));
    s.radius = Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, s.radius * zoom));
    this.tween = null; this.camera.position.copy(this.controls.target).add(off.setFromSpherical(s)); this.controls.update(); this.dirty = true; this.onView?.();
  }
  // Cut plane across one axis of the model file. Parts on the far side are not drawn and cannot be picked;
  // nothing is moved or reshaped. frac runs from 0 to 1 across the isolated model or whole body.
  setCut(axis, frac) {
    const i = axis ? 'xyz'.indexOf(axis) : -1;
    if (i < 0 || !this.bodyBox) { this.renderer.clippingPlanes = []; this.cut.n.value.set(0, 0, 0); this.cut.c.value = 1; this.cutState = null; }
    else {
      const box = this.isolated && this.boxOf(this.isolated) || this.bodyBox;
      const lo = box.min.getComponent(i), hi = box.max.getComponent(i), v = lo + frac * (hi - lo);
      const n = new THREE.Vector3().setComponent(i, -1);
      this.renderer.clippingPlanes = [new THREE.Plane(n, v)]; this.cut.n.value.copy(n); this.cut.c.value = v; this.cutState = { axis, frac, at: v };
    }
    this.dirty = true;
  }

  // --- GPU picking: draw every pickable mesh in a unique colour into one pixel ----
  pick(clientX, clientY) {
    if (!this.pickList.length) return null;
    const r = this.canvas.getBoundingClientRect();
    const x = clientX - r.left, y = clientY - r.top;
    if (x < 0 || y < 0 || x >= r.width || y >= r.height) return null;
    const cam = this.camera;
    cam.setViewOffset(r.width, r.height, x, y, 1, 1);
    const swapped = [];
    for (const m of this.pickList) {
      if (!m?.visible) continue;
      if (!m.userData.pickable) { m.visible = false; swapped.push([m, null]); continue; }
      swapped.push([m, m.material]); m.material = m.userData.pickMat;
    }
    const rdr = this.renderer; const prev = rdr.getClearColor(new THREE.Color()); const prevA = rdr.getClearAlpha();
    rdr.setRenderTarget(this.pickTarget); rdr.setClearColor(0x000000, 0); rdr.clear(); rdr.render(this.scene, cam);
    rdr.readRenderTargetPixels(this.pickTarget, 0, 0, 1, 1, this.pickBuf);
    rdr.setRenderTarget(null); rdr.setClearColor(prev, prevA); cam.clearViewOffset();
    for (const [m, mat] of swapped) { if (mat) m.material = mat; else m.visible = true; }
    const id = this.pickBuf[0] | (this.pickBuf[1] << 8) | (this.pickBuf[2] << 16);
    return id > 0 && id <= this.pickList.length ? this.pickList[id - 1]?.userData.node : null;
  }
}
