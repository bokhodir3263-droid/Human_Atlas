// Scan level: measured X-ray scans of whole organs and of pieces of one kidney.
// Slices show the values of the bundled file; nothing is smoothed, segmented or labelled by the atlas.
import { projection } from './volume.js';
import { scanModel } from './scan-volume.js';
import { scanOpening } from './scan-views.mjs';
import { el, esc, doiLink, evidence } from './ui.js';

const PLANES = [
  // name, horizontal axis, vertical axis, axis the slider moves along
  { key: 'xy', h: 0, v: 1, n: 2 },
  { key: 'xz', h: 0, v: 2, n: 1 },
  { key: 'yz', h: 1, v: 2, n: 0 },
];
const fmtLen = (um) => (um >= 1000 ? `${+(um / 1000).toFixed(2)} mm` : `${+um.toFixed(1)} µm`);
const mb = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;

export class ScanView {
  constructor({ list, host, info, loading, data, dataUrl }) {
    Object.assign(this, { list, host, info, loading, data, dataUrl });
    this.cache = new Map(); this.pos = [0, 0, 0];
  }

  renderList(activeId) {
    const s = this.data.scans;
    this.list.replaceChildren();
    const group = (title, scans, hint) => {
      if (!scans.length) return;
      const ul = el('ul', { class: 'mol-list' });
      for (const it of scans) ul.append(this.row(it, activeId));
      this.list.append(el('h3', { text: title }), ul, el('p', { class: 'hint', text: hint }));
    };
    group('Whole organs', s.scans.filter((x) => x.whole), 'Each organ is one measured scan from the Human Organ Atlas, made at the European Synchrotron (ESRF). The donors differ, so do not compare the organs with each other or place them in the 3D bodies.');
    group('One kidney, closer and closer', s.scans.filter((x) => !x.whole), 'Three pieces of one donor\'s kidney. Each is a low-detail or small cut-out. The full volumes stay on the source site.');
    this.list.append(
      el('p', { class: 'hint', text: 'In slices, use the sliders, click a point, or focus a slice and press the arrow keys.' }));
  }

  row(it, activeId) {
    return (el('li', { class: it.id === activeId ? 'on' : '', title: it.whole ? 'Donor ' + it.donor.id : null, tabindex: '0', role: 'button',
      onclick: () => { location.hash = `#/scan/${it.id}`; }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); location.hash = `#/scan/${it.id}`; } } },
      it.whole ? el('img', { src: `${this.dataUrl}scan-previews/${it.id}.webp`, alt: '', width: 48, height: 48, loading: 'lazy' }) : null,
      el('span', {}, el('b', { text: it.whole ? it.organ[0].toUpperCase() + it.organ.slice(1) : it.title }),
        el('small', { text: it.whole ? `${fmtLen(it.voxelMicrometres[0]).replace(' ', '\u00a0')} detail · ${mb(it.bytes).replace(' ', '\u00a0')}` : `${it.size.join(' × ')} voxels · ${mb(it.bytes)}` }))));
  }

  // One worker per request reads, unpacks and checks the file away from the page.
  load(it, signal) {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./scan-decode.js', import.meta.url), { type: 'module' });
      const fail = (error) => { worker.terminate(); reject(error); };
      const stopped = () => fail(new DOMException('Stopped', 'AbortError'));
      signal.addEventListener('abort', stopped, { once: true });
      worker.onerror = (e) => fail(new Error(e.message || 'the scan reader did not start'));
      const asked = new Map();
      const find = (level) => new Promise((found) => { asked.get(level)?.(null); asked.set(level, found); worker.postMessage({ level }); });
      let kept;
      worker.onmessage = ({ data }) => {
        if (data.error) fail(new Error(data.error));
        else if ('piece' in data) {
          asked.get(data.level)?.(data.piece); asked.delete(data.level);
        } else if (data.voxels) {
          signal.removeEventListener('abort', stopped);
          kept = { ...data, find, close: () => worker.terminate() };
          if (!it.surfaceLevel) { worker.terminate(); resolve(kept); return; }
          find(it.surfaceLevel).then((first) => resolve({ ...kept, first }));
        }
        else if (!signal.aborted) {
          this.loading.querySelector('span').textContent = `Loading ${mb(data.progress * it.bytes)} of ${mb(it.bytes)}`;
          const bar = this.loading.querySelector('.bar i');
          if (bar) bar.style.width = Math.round(100 * data.progress) + '%';
        }
      };
      worker.postMessage({ url: new URL(this.dataUrl + it.file, location.href).href, item: { size: it.size, bytes: it.bytes, encoding: it.encoding, surfaceLevel: it.surfaceLevel } });
    });
  }

  stop() {
    this.request?.abort();
    this.dispose?.();this.dispose=null;
  }

  async open(id, point, mode) {
    this.stop();
    this.request=new AbortController();
    const s = this.data.scans; const it = s.scans.find((x) => x.id === id) || s.scans[0];
    this.item = it; this.renderList(it.id); this.renderInfo(it);
    const token = (this.token = (this.token || 0) + 1);
    this.host.replaceChildren(); this.loading.hidden = false;
    this.loading.querySelector('span').textContent = `Loading ${mb(it.bytes)}`;
    try {
      if (!this.cache.has(it.id)) {
        const loaded = await this.load(it, this.request.signal);
        // Whole organs take up to 75 MB each. Keep the two most recent.
        if (this.cache.size > 1) { const [old, gone] = this.cache.entries().next().value; gone.close(); this.cache.delete(old); }
        this.cache.set(it.id, loaded);
      }
      if (token !== this.token) return;
      this.loaded = this.cache.get(it.id); this.buf = this.loaded.voxels;
      const b = it.id === this.posOf ? this.pos : null;
      this.pos = b || (this.inner(it) ? this.inner(it).box.map(([a, z]) => Math.floor((a + z) / 2)) : it.size.map((n) => Math.floor(n / 2)));
      const coords=point?.split(',').map(Number);
      if(coords?.length===3 && coords.every((x,i)=>Number.isInteger(x)&&x>=0&&x<it.size[i]))this.pos=coords;
      this.posOf = it.id;
      this.build(it,mode);
      if(mode?.startsWith('volume')) this.show('volume');
      else if(it.surfaceLevel && (mode?.startsWith('model') || (!mode && !point && !scanOpening[it.organ]?.slices))) this.show('model');
    } catch (e) {
      if (token !== this.token || e.name==='AbortError') return;
      this.host.append(el('div', { class: 'msg', text: `The scan piece could not be loaded (${e.message}).` }));
    } finally { if (token === this.token) this.loading.hidden = true; }
  }

  // the finer piece whose position inside this piece is known exactly from the dataset's own voxel grid
  inner(it) { const f = this.data.scans.scans.find((x) => x.within?.piece === it.id); return f ? { piece: f, box: f.within.box } : null; }

  build(it,view) {
    const vox = it.voxelMicrometres; const inner = this.inner(it);
    this.planes = PLANES.map((p) => {
      const W = it.size[p.h], H = it.size[p.v], N = it.size[p.n];
      const canvas = el('canvas', { width: W, height: H, role: 'img' });
      const lineH = el('i', { class: 'ch ch-h' }), lineV = el('i', { class: 'ch ch-v' });
      // calibrated scale bar: a round length that fits in a third of the slice width
      const widthUm = W * vox[p.h]; let bar = 1;
      for (const k of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000]) if (k <= widthUm / 3) bar = k;
      const scale = el('div', { class: 'scalebar', style: `width:${(bar / widthUm) * 100}%`, title: 'Scale bar, from the voxel size given by the dataset' }, el('span', { text: fmtLen(bar) }));
      const box = inner ? el('div', { class: 'within', title: `Position of the ${fmtLen(inner.piece.voxelMicrometres[0])} piece` }) : null;
      const img = el('div', { class: 'plane-img', tabindex: '0', style: `aspect-ratio:${W}/${H};width:min(100%,calc((100dvh - 236px)*${W}/${H}))` }, canvas, lineH, lineV, box, scale);
      const slider = el('input', { type: 'range', min: '0', max: String(N - 1), step: '1', 'aria-label': `Position along ${it.axes[p.n]}` });
      const cap = el('figcaption');
      slider.addEventListener('input', () => { this.pos[p.n] = +slider.value; this.draw(); });
      const pick = (e) => { const r = canvas.getBoundingClientRect();
        this.pos[p.h] = Math.max(0, Math.min(W - 1, Math.floor(((e.clientX - r.left) / r.width) * W)));
        this.pos[p.v] = Math.max(0, Math.min(H - 1, Math.floor(((e.clientY - r.top) / r.height) * H))); this.draw(); };
      img.addEventListener('click', pick);
      img.addEventListener('keydown', (e) => {
        const step = e.shiftKey ? 10 : 1; let d = 0;
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight' || e.key === 'PageUp') d = step; else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'PageDown') d = -step; else return;
        e.preventDefault(); this.pos[p.n] = Math.max(0, Math.min(N - 1, this.pos[p.n] + (e.key.startsWith('Page') ? d * 10 : d))); this.draw();
      });
      const fig = el('figure', { class: 'plane' }, cap, img, slider);
      return { ...p, W, H, N, canvas, ctx: canvas.getContext('2d'), image: null, lineH, lineV, box, slider, cap, fig };
    });
    this.host.replaceChildren(el('div', { class: 'planes' }, ...this.planes.map((p) => p.fig)));
    if (inner) this.host.append(el('div', { class: 'row scan-actions' },
      el('button', { class: 'btn small', text: `Go to the ${fmtLen(inner.piece.voxelMicrometres[0])} piece`, onclick: () => { this.pos = inner.box.map(([a, z]) => Math.floor((a + z) / 2)); this.draw(); } }),
      el('a', { class: 'btn small accent', href: `#/scan/${inner.piece.id}`, text: 'Open that piece' })));
    const volume = el('div', { class: 'projection', hidden: '' });
    const slices = this.host.querySelector('.planes');
    const action = this.host.querySelector('.scan-actions');
    const [, ...values] = (view || '').split(',');
    let model = null, mode = 'slices';
    const tab = (key, text, extra) => el('button', { type: 'button', text, 'aria-pressed': String(key === 'slices'), onclick: () => this.show(key === mode ? 'slices' : key), ...extra });
    const tabs = { ...(it.surfaceLevel ? { model: tab('model', '3D cut', { id: 'scan-model' }) } : {}), slices: tab('slices', 'Three slices'), volume: tab('volume', '3D projection', { id: 'projection' }) };
    this.show = (next) => {
      this.dispose?.(); this.dispose = model = null; mode = next;
      volume.hidden = next === 'slices'; slices.hidden = next !== 'slices'; if (action) action.hidden = next !== 'slices';
      volume.classList.toggle('model', next === 'model');
      if (next !== 'slices') try {
        const start = view?.startsWith(next) ? view : null;
        if (next === 'model') { model = scanModel(volume, it, this.loaded, start ? values : null); this.dispose = model.dispose; }
        else this.dispose = projection(volume, it, this.buf, start);
      } catch { volume.replaceChildren(el('div', { class: 'msg', text: '3D rendering is unavailable here. Use the three slices to inspect this scan.' })); }
      for (const [key, b] of Object.entries(tabs)) b.setAttribute('aria-pressed', String(key === next));
    };
    // The paired local viewer reads and changes the 3D view here.
    this.control = async (command) => {
      const action = command?.action;
      if (action && !['play', 'pause', 'reset'].includes(action)) throw Error('Use play, pause or reset with this scan.');
      if (action === 'reset') { view = null; this.show('model'); }
      else if (action && mode !== 'model' && it.surfaceLevel) this.show('model');
      if (action === 'play' || action === 'pause') model?.play(action === 'play');
      return { id: 'scan:' + it.id, volume: true, parts: 0, title: it.title, route: location.hash, source: it.doi, license: it.license, voxelMicrometres: it.voxelMicrometres, voxels: it.size, view: mode === 'model' ? '3D cut' : mode === 'volume' ? '3D projection' : 'three slices', position: this.pos, rendered: true, ...model?.report() };
    };
    const share = el('button', { type: 'button', text: 'Copy link', onclick: async () => {
      const tail = mode === 'model' ? '/model,' + model?.state() : mode === 'volume' ? '/volume,' + Array.from(volume.querySelectorAll('input'), (e) => e.value).join(',') : '';
      history.replaceState(null, '', '#/scan/' + it.id + '/' + this.pos.join(',') + tail);
      try { await navigator.clipboard.writeText(location.href); share.textContent = 'Copied'; }
      catch { share.textContent = 'Link in address bar'; }
      setTimeout(() => (share.textContent = 'Copy link'), 2500);
    } });
    this.host.prepend(el('div', { class: 'work-head scan-tools' }, el('h1', { text: it.whole ? it.organ[0].toUpperCase() + it.organ.slice(1) : it.title }), el('div', { class: 'seg', role: 'group', 'aria-label': 'Scan view' }, ...Object.values(tabs)), share));
    this.host.append(volume);
    this.draw();
  }

  draw() {
    const it = this.item, [nx, ny] = it.size, buf = this.buf, vox = it.voxelMicrometres, ax = it.axes, inner = this.inner(it);
    for (const p of this.planes) {
      const at = this.pos[p.n];
      if (p.shown !== at) {
        // Repaint only a slice whose own position changed.
        if (!p.image) { p.image = p.ctx.createImageData(p.W, p.H); p.pixels = new Uint32Array(p.image.data.buffer); }
        const step = [1, nx, nx * ny], a = step[p.h], b = step[p.v], start = at * step[p.n]; let o = 0;
        for (let v = 0; v < p.H; v++) for (let h = 0, i = start + v * b; h < p.W; h++, i += a) p.pixels[o++] = 0xff000000 | (buf[i] * 0x10101);
        p.ctx.putImageData(p.image, 0, 0);
        p.shown = at;
      }
      p.slider.value = String(at);
      p.lineV.style.left = `${((this.pos[p.h] + 0.5) / p.W) * 100}%`; p.lineH.style.top = `${((this.pos[p.v] + 0.5) / p.H) * 100}%`;
      const text = `${ax[p.h]}–${ax[p.v]} slice at ${ax[p.n]} = ${at + 1} of ${p.N} (${fmtLen(at * vox[p.n])} from the start of the piece)`;
      p.cap.textContent = text;
      p.canvas.setAttribute('aria-label', `Grey-value slice of the scan: ${text}. ${it.title}.`);
      if (p.box) {
        const b = inner.box, inside = at >= b[p.n][0] && at < b[p.n][1];
        p.box.hidden = !inside;
        Object.assign(p.box.style, { left: `${(b[p.h][0] / p.W) * 100}%`, top: `${(b[p.v][0] / p.H) * 100}%`, width: `${((b[p.h][1] - b[p.h][0]) / p.W) * 100}%`, height: `${((b[p.v][1] - b[p.v][0]) / p.H) * 100}%` });
      }
    }
  }

  renderInfo(it) {
    const s = this.data.scans, all = s.scans; const mm = it.size.map((n, i) => fmtLen(n * it.voxelMicrometres[i])).join(' × ');
    const whole = it.whole ? null : all.find((x) => x.sample);
    let relation;
    if (it.within) relation = `Relation to the ${fmtLen(all.find((x) => x.id === it.within.piece).voxelMicrometres[0])} piece: same specimen, and the same scan at full detail. Its position there is exact, because both pieces are cut from one dataset.`;
    else if (this.inner(it)) relation = 'Relation to the whole-kidney scan: same specimen (kidney of donor S-20-28), scanned again at finer detail in a region the dataset calls VOI-04. Where this region lies inside the whole kidney is not drawn here.';
    else relation = 'Relation to the body level: different specimen, same anatomy. This ' + it.organ + ' is from donor ' + it.donor.id + ', not from the donor of the 3D body. The two are linked only by the organ: the dataset names it "' + it.organ + '", which the atlas matched to ' + it.organId + '.';
    this.info.replaceChildren(
      el('h2', { class: 'title raw', text: it.title }),
      el('div', { class: 'idline', text: it.method }),
      evidence('scan', 'Measured on a real organ by X-ray tomography. Every grey value comes from the scan file.', relation),
      el('div', { class: 'note', text: 'The atlas names no structures in this scan: the dataset carries no labels, and none were added. It also gives no left, right, front or back for the slices, because the files read here do not state how the axes lie in the body.' }));
    if (!it.within && this.inner(it)) this.info.append(el('div', { class: 'note', text: 'The box marks the 2.5 µm piece. The position of this zoom inside the whole kidney is not shown: the dataset publishes a transform for it, but how to apply it has not been verified, so it is stored and left unused.' }));
    const dl = (title, rows, foot) => { const d = el('dl'); for (const [k, v, html] of rows) if (v) d.append(el('dt', { text: k }), el('dd', html ? { html: v } : { text: v })); const box = el('div', { class: 'src' }, el('b', { text: title }), d); if (foot) box.append(el('small', { text: foot })); return box; };
    this.info.append(
      dl('Donor and specimen', [['Donor', it.donor.id], ['Age', it.donor.age], ['Sex', it.donor.sex], ['Medical information', it.donor.medicalInfo],
        ['Sample', it.sample || whole?.sample], ['Preparation', it.preparation || whole?.preparation], ['Scanned', it.scanDate]], it.donor.note),
      dl(it.whole ? 'This scan' : 'This piece', [['Voxel size', fmtLen(it.voxelMicrometres[0])], ['Size', `${it.size.join(' × ')} voxels, ${mm}`],
        ['Cut from', `${it.levelDimensions.join(' × ')} voxels at this detail; the full scan is ${it.fullDimensions.join(' × ')} voxels`],
        ['Start of the cut', `voxel ${it.origin.join(', ')}`], ['Axes', `${it.axes.join(', ')}, as named in the dataset`]],
        `What was changed: the box was cut out without resampling, and its 16-bit values were mapped to 8 bit over the range ${it.window[0]} to ${it.window[1]} (${it.windowFrom}). ${(Math.max(it.clippedLow, it.clippedHigh) * 100).toFixed(2)}% of the values at most fall outside that range and show as full black or white.`),
      dl('Source', [['Dataset', it.dataset], ['DOI', doiLink(it.doi), true], ['License', it.license], ['Citation', it.cite],
        ['Full volume', `<a href="${esc(it.datasetPage)}" target="_blank" rel="noopener">Dataset page on the Human Organ Atlas ↗</a> (opens the source site; not bundled)`, true]],
        `Bundled file: ${it.file}, sha256 ${it.sha256.slice(0, 12)}…`));
  }
}
