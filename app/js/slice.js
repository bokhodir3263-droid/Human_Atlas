// The flat picture of a cut: scan values, outlines and names, drawn at the angle that is asked for.
import { el } from './ui.js';
import { cutPlane, namePlaces, sample, add, sub, dot } from './volume-plane.mjs';

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const ends = [
  ['Left', 'Right'],
  ['Top', 'Bottom'],
  ['Front', 'Back'],
];
// The word for a direction, when it runs mostly along one axis of the body.
function toward(d) {
  const i = d.reduce((best, v, k) => (Math.abs(v) > Math.abs(d[best]) ? k : best), 0);
  return Math.abs(d[i]) > 0.8 ? ends[i][d[i] > 0 ? 0 : 1] : '';
}
const nice = (mm) => [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2].find((n) => n <= mm) || mm;

export function slicer(host, { label, signal, onPick, onStep, unit = 'mm', body = true }) {
  const image = el('canvas', { class: 'ex-image' }),
    over = el('canvas', { class: 'ex-over', tabindex: '0', role: 'img', 'aria-label': label }),
    box = el('div', { class: 'ex-cut' }, image, over);
  host.append(box);
  const pen = image.getContext('2d', { willReadFrequently: false }),
    ink = over.getContext('2d');
  let gray = new Uint8Array(0),
    labels = new Uint8Array(0),
    pixels,
    state;

  function draw(s) {
    state = s;
    const { plane, frame, parts, selected, outlines = true, tint = 0 } = s;
    const mm = (state.mm = Math.max(frame.width, frame.height) / (s.fine || 460)),
      width = Math.round(frame.width / mm),
      height = Math.round(frame.height / mm),
      n = width * height;
    if (image.width !== width || image.height !== height) {
      image.width = width;
      image.height = height;
      pixels = null;
    }
    if (gray.length !== n) {
      gray = new Uint8Array(n);
      labels = new Uint8Array(n);
    }
    pixels ||= pen.createImageData(width, height);
    const size = { width, height, mm },
      out = pixels.data,
      colors = [];
    for (const p of parts) colors[p.label] = hex(p.color);
    const chosen = parts.find((p) => p.key === selected)?.label || 0;
    if (s.labels) cutPlane(s.labels, plane, size, labels);
    else labels.fill(0);
    if (s.gray) cutPlane(s.gray, plane, size, gray, true);
    // A label is a filled colour where no scan exists, and an outline where one does.
    for (let j = 0, i = 0, o = 0; j < height; j++)
      for (let x = 0; x < width; x++, i++, o += 4) {
        const k = labels[i];
        let r, g, b, a = 255;
        if (s.gray) {
          r = g = b = gray[i];
          const c = k && colors[k];
          if (c) {
            const edge = x === 0 || j === 0 || labels[i - 1] !== k || labels[i - width] !== k || labels[i + 1] !== k || labels[i + width] !== k;
            const t = outlines && edge ? (chosen && k !== chosen ? 0.35 : 0.95) : k === chosen ? 0.34 : outlines ? tint : 0;
            r += (c[0] - r) * t;
            g += (c[1] - g) * t;
            b += (c[2] - b) * t;
          }
          // Air around the body is left out, so the cut stands in the model without a black frame.
          if (s.clear && gray[i] < (s.clear === true ? 14 : s.clear) && !k) a = 0;
        } else {
          const c = colors[k];
          if (!c) a = 0;
          else {
            const t = chosen && k !== chosen ? 0.38 : 1;
            [r, g, b] = c.map((v) => v * t + (1 - t) * 40);
          }
        }
        out[o] = r;
        out[o + 1] = g;
        out[o + 2] = b;
        out[o + 3] = a;
      }
    pen.putImageData(pixels, 0, 0);
    write();
  }

  // Where the picture sits inside its box, which keeps the proportions of the cut.
  function place() {
    const w = over.clientWidth || 1,
      h = over.clientHeight || 1,
      k = Math.min(w / image.width, h / image.height);
    return { k, x: (w - image.width * k) / 2, y: (h - image.height * k) / 2, w, h };
  }
  function write() {
    if (!state) return;
    const { k, x, y, w, h } = place(),
      ratio = Math.min(2, devicePixelRatio || 1);
    over.width = Math.round(w * ratio);
    over.height = Math.round(h * ratio);
    ink.setTransform(ratio, 0, 0, ratio, 0, 0);
    ink.clearRect(0, 0, w, h);
    const family = getComputedStyle(over).fontFamily;
    ink.lineJoin = 'round';
    const text = (t, tx, ty, size = 13, align = 'center', color = '#fff') => {
      ink.font = '500 ' + size + 'px ' + family;
      ink.textAlign = align;
      ink.strokeStyle = 'rgba(8,16,13,.82)';
      ink.lineWidth = 3.5;
      ink.strokeText(t, tx, ty);
      ink.fillStyle = color;
      ink.fillText(t, tx, ty);
    };
    const { plane, fan, names, parts, selected, marks } = state;
    if (fan) {
      // The sector a probe on the skin can see. Everything outside it is dimmed, not hidden.
      const top = [x + (image.width * k) / 2, y + 6],
        far = Math.min(image.height * k - 10, image.width * k),
        half = (fan * Math.PI) / 360;
      ink.beginPath();
      ink.rect(0, 0, w, h);
      ink.moveTo(...top);
      ink.arc(...top, far, Math.PI / 2 - half, Math.PI / 2 + half);
      ink.closePath();
      ink.fillStyle = 'rgba(6,14,11,.6)';
      ink.fill('evenodd');
      ink.beginPath();
      ink.moveTo(...top);
      ink.arc(...top, far, Math.PI / 2 - half, Math.PI / 2 + half);
      ink.closePath();
      ink.strokeStyle = 'rgba(255,255,255,.4)';
      ink.lineWidth = 1;
      ink.stroke();
    }
    // A name that would cover another one moves a line down or up, or is left out.
    const taken = [];
    if (body) {
      const right = toward(plane.across),
        low = toward(plane.down),
        other = (t) => ends.find((e) => e.includes(t))?.find((e) => e !== t);
      const words = state.words || ((t) => t);
      // The words for the sides have a fixed place, so the names keep clear of them.
      const side = (t, tx, ty, align) => {
        t = words(t);
        text(t, tx, ty, 12, align, '#c4d3cb');
        const wide = ink.measureText(t).width,
          from = tx - (align === 'right' ? wide : align === 'center' ? wide / 2 : 0);
        taken.push([from - 3, ty - 12, from + wide + 3, ty + 4]);
      };
      if (right) {
        side(right, w - 10, h / 2, 'right');
        side(other(right), 10, h / 2, 'left');
      }
      if (low) {
        // Below the title of the panel, which can be long
        if (!fan) {
          const title = over.closest('.ex-panel')?.querySelector('figcaption'),
            reach = title ? title.offsetLeft + title.offsetWidth : 0;
          side(other(low), w / 2, reach > w / 2 - 24 ? title.offsetTop + title.offsetHeight + 16 : 20, 'center');
        }
        side(low, w / 2, h - 10, 'center');
      }
    }
    const settle = (t, tx, ty, size) => {
      ink.font = '500 ' + size + 'px ' + family;
      const half = ink.measureText(t).width / 2 + 3;
      tx = Math.max(half + 2, Math.min(w - half - 2, tx));
      for (const shift of [0, 16, -16, 30, -30]) {
        const b = [tx - half, ty + shift - size, tx + half, ty + shift + 4];
        if (taken.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
        taken.push(b);
        return [tx, ty + shift];
      }
    };
    if (names)
      for (const at of namePlaces(labels, image.width, image.height).sort((a, b) => b.room - a.room)) {
        const p = parts.find((q) => q.label === at.label);
        if (!p || (selected && p.key !== selected)) continue;
        const t = p.short3 || p.title,
          room = at.room * k;
        if ((p.small || p.thin) && room < 60 && p.key !== selected) continue;
        const size = w < 420 ? 12 : 13,
          words = state.words ? state.words(t) : t,
          spot = settle(words, x + at.x * k, y + at.y * k + 4, size);
        if (spot) text(words, ...spot, size);
      }
    for (const m of marks || []) {
      const d = sub(m.at, plane.centre),
        n = [plane.across[1] * plane.down[2] - plane.across[2] * plane.down[1], plane.across[2] * plane.down[0] - plane.across[0] * plane.down[2], plane.across[0] * plane.down[1] - plane.across[1] * plane.down[0]];
      if (Math.abs(dot(d, n)) > (m.near || 1)) continue;
      const mx = x + (dot(d, plane.across) / state.mm + image.width / 2) * k,
        my = y + (dot(d, plane.down) / state.mm) * k;
      ink.beginPath();
      ink.arc(mx, my, 5, 0, 7);
      ink.strokeStyle = '#ffcb54';
      ink.lineWidth = 2;
      ink.stroke();
      if (m.title) text(state.words ? state.words(m.title) : m.title, mx, my - 10, 13, 'center', '#ffcb54');
    }
    // The bar is a round length at the scale of the picture.
    const length = nice((w * 0.24 * state.mm) / k),
      long = (length / state.mm) * k;
    ink.fillStyle = '#e9f1ec';
    ink.fillRect(12, h - 14, long, 2);
    ink.fillRect(12, h - 18, 1, 6);
    ink.fillRect(11 + long, h - 18, 1, 6);
    text(unit === 'mm' && length >= 10 ? length / 10 + ' cm' : length + ' ' + unit, 12, h - 22, 12, 'left', '#e9f1ec');
  }
  const watch = new ResizeObserver(write);
  watch.observe(over);
  signal.addEventListener('abort', () => watch.disconnect(), { once: true });

  function under(e) {
    const { k, x, y } = place(),
      i = Math.floor((e.offsetX - x) / k),
      j = Math.floor((e.offsetY - y) / k);
    if (i < 0 || j < 0 || i >= image.width || j >= image.height) return null;
    // A finger is wider than a pixel, so the nearest label within a few pixels counts.
    let label = labels[j * image.width + i];
    const reach = e.pointerType === 'touch' ? 10 : 4;
    for (let d = 1; !label && d <= reach; d++)
      for (const [a, b] of [[d, 0], [-d, 0], [0, d], [0, -d]]) label ||= labels[(j + b) * image.width + i + a] || 0;
    const at = add(add(state.plane.centre, state.plane.across, (i - image.width / 2) * state.mm), state.plane.down, j * state.mm);
    return { label, at };
  }
  over.addEventListener('click', (e) => state && onPick?.(under(e)));
  over.addEventListener(
    'wheel',
    (e) => {
      if (!onStep || e.ctrlKey) return;
      e.preventDefault();
      onStep(Math.sign(e.deltaY) * (e.shiftKey ? 5 : 1));
    },
    { passive: false },
  );
  over.addEventListener('keydown', (e) => {
    const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[e.key];
    if (!step || !onStep) return;
    e.preventDefault();
    onStep(step);
  });
  return {
    box,
    unit,
    image,
    over,
    draw,
    write,
    get mm() {
      return state?.mm;
    },
    // The area of each label in the picture, for the quiz and the tests
    areas() {
      const seen = {};
      for (const k of labels) if (k) seen[k] = (seen[k] || 0) + 1;
      return seen;
    },
    places: () => namePlaces(labels, image.width, image.height, 1),
    value: (at) => (state.gray ? sample(state.gray, at) : -1),
  };
}
