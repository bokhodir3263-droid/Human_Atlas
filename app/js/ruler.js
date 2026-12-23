// A measured edge under every model that is shown in its true size.
// Zero stands at the middle of the view. The scale holds at the depth of the camera target,
// so parts nearer to the viewer look larger than the ruler says.
import { el } from './ui.js';

const steps = [];
for (let e = -4; e < 4; e++) for (const n of [1, 2, 5]) steps.push([n * 10 ** e, n === 2 ? 4 : n === 5 ? 5 : 10]);

export function ruler(stage) {
  const canvas = el('canvas', {
    class: 'ruler',
    role: 'img',
    'aria-label': 'Ruler',
    title: 'Scale at the middle of the model. Nearer parts look larger.',
  });
  stage.append(canvas);
  let drawn = '';
  return (pixelsPerMetre, shown = true) => {
    canvas.hidden = !shown || !(pixelsPerMetre > 0);
    if (canvas.hidden) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      scale = pixelsPerMetre / 1000;
    const key = [w, h, scale.toPrecision(5), document.body.dataset.theme].join();
    if (key === drawn || !w) return;
    drawn = key;
    const dpr = Math.min(3, devicePixelRatio || 1);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const [major, parts] = steps.find(([mm]) => mm * scale >= 72) || steps.at(-1);
    const centimetres = major >= 10,
      unit = centimetres ? 'cm' : 'mm';
    const c = canvas.getContext('2d'),
      style = getComputedStyle(canvas);
    c.scale(dpr, dpr);
    c.fillStyle = style.color;
    c.font = '400 12px ' + style.fontFamily;
    c.textBaseline = 'top';
    const minor = (major * scale) / parts,
      count = Math.ceil(w / 2 / minor);
    for (let i = -count; i <= count; i++) {
      const x = Math.round(w / 2 + i * minor),
        whole = i % parts === 0,
        half = parts % 2 === 0 && i % (parts / 2) === 0;
      c.globalAlpha = whole ? 0.9 : 0.45;
      c.fillRect(x, h - (whole ? 12 : half ? 8 : 5), 1, 12);
      if (!whole) continue;
      const mm = Math.abs((i / parts) * major);
      const text = String(+(centimetres ? mm / 10 : mm).toPrecision(4)) + (i === 0 ? ' ' + unit : '');
      c.globalAlpha = 1;
      c.textAlign = 'center';
      if (x > 16 && x < w - 16) c.fillText(text, x, 0);
    }
    canvas.dataset.step = major + ' mm';
  };
}
