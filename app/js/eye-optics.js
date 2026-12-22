// The 3-D meshes and these horizontal sections come from the same optical
// model. All displayed ray paths were solved during the build, in mm.
export function createEyeOptics(parent, item, signal) {
  const { frames, optics } = item;
  const { irisDepthMm, irisRadiusMm, axialLengthMm, retina } = optics;
  let target = 'track',
    current = 0;
  const root = document.createElement('section');
  root.className = 'eye-optics';
  root.setAttribute('aria-label', 'Ray tracing through a model eye');
  root.innerHTML = `
  <style>
    .eye-optics { container-type:inline-size; min-width:0; max-width:730px; color:var(--text); font-size:13px; line-height:1.4; font-variant-numeric:tabular-nums }
    .eye-optics .eo-body { display:grid; align-items:center; gap:8px }
    .eye-optics .eo-chart { color:var(--text); display:block; width:100%; max-width:302px; margin-inline:auto; height:auto; overflow:visible }
    .eye-optics .eo-chart text { font:13px system-ui,sans-serif; fill:currentColor }
    .eye-optics .eo-chart .eo-leaders { fill:none; stroke:currentColor; stroke-width:1; opacity:.55 }
    .eye-optics .eo-controls { min-width:0; display:grid; gap:7px }
    .eye-optics .eo-options { display:grid; grid-template-columns:1.1fr .86fr 1.2fr; padding:3px; border:1px solid var(--line); border-radius:11px; gap:2px }
    .eye-optics .eo-options button { background:none; border:none; border-radius:8px; font:inherit; font-weight:500; padding:6px 1px; min-height:38px; color:var(--muted); cursor:pointer }
    .eye-optics .eo-options button[aria-pressed=true] { background:color-mix(in srgb,var(--accent) 15%, transparent); color:var(--accent); font-weight:650 }
    .eye-optics .eo-options button:hover { color:var(--text) }
    .eye-optics .eo-options button:focus-visible { outline:2px solid var(--accent); outline-offset:-1px }
    .eye-optics .eo-values { display:flex; justify-content:space-between; gap:7px; flex-wrap:wrap }
    .eye-optics .eo-values div { display:grid; gap:2px; font-weight:550 }
    .eye-optics .eo-values small, .eye-optics .eo-hint { font:inherit; color:var(--muted); font-size:12px }
    .eye-optics .eo-gauge { display:block; position:relative; margin:4px 6px; height:2px; background:var(--line) }
    .eye-optics .eo-gauge::before { content:""; position:absolute; left:50%; top:-7px; height:16px; border-left:2px solid #e78068 }
    .eye-optics .eo-marker { position:absolute; left:50%; top:1px; width:10px; height:10px; background:var(--accent); border-radius:50%; transform:translate(-50%,-50%) }
    .eye-optics .eo-result { color:var(--accent); font-weight:600 }
    .eye-optics .eo-scale { display:flex; justify-content:space-between; color:var(--muted); font-size:12px }
    .eye-optics .eo-notes { margin-top:6px; padding-top:6px; border-top:1px solid var(--line); color:var(--muted); font-size:12px; line-height:1.5 }
    .eye-optics .eo-notes summary { cursor:pointer; color:var(--text); min-height:24px }
    .eye-optics .eo-notes a { color:var(--accent); text-underline-offset:2px }
    @media (max-width:1089px) {
      .eye-optics .eo-chart { max-width:clamp(210px,calc(37.5vh - 28px),302px) }
      .eye-optics .eo-chart text { font-size:15px }
      /* The playback strip already carries these three values. */
      .eye-optics .eo-values { display:none }
      .eye-optics .eo-controls { gap:4px }
    }
    @container (min-width:555px) { .eye-optics .eo-body { grid-template-columns:minmax(240px,302px) minmax(258px,1fr); gap:15px } }
  </style>
  <div class="eo-body">
    <svg xmlns="http://www.w3.org/2000/svg" class="eo-chart" viewBox="-59 -123 342 246" role="img" aria-label="Horizontal section of the model eye">
      <path data-retina fill="#f68870" fill-opacity=".066" stroke="#e78068" stroke-width="3.5" stroke-linecap="round"/>
      <path data-cornea fill="#6ec0eb" fill-opacity=".32" stroke="#68acdc" stroke-width="1.45"/>
      <path data-lens fill="#62c7bf" fill-opacity=".27" stroke="#43afa9" stroke-width="1.6"/>
      <path data-iris stroke="#cb9963" stroke-width="4" stroke-linecap="round"/>
      <path d="M-50 0H268" stroke="currentColor" opacity=".3" stroke-dasharray="3 4"/>
      <path data-rays fill="none" stroke="var(--accent)" stroke-width="1.35" stroke-linejoin="round" opacity=".92"/>
      <path data-extension fill="none" stroke="var(--accent)" stroke-width="1.2" stroke-dasharray="2 2"/>
      <circle data-focus cy="0" r="4.3" stroke="var(--panel)" stroke-width="1.5" fill="var(--accent)"/>
      <g class="eo-leaders">
        <path d="M35 -43H21L-8 -80H-49M10 38L-15 74H-49M50 -54L44 -78H21M216 -68L234 -86H270"/>
      </g>
      <text x="-50" y="-86">Iris</text><text x="-50" y="91">Cornea</text>
      <text x="19" y="-84">Lens</text><text x="270" y="-92" text-anchor="end">Retina</text>
      <path d="M-45 112v-5m0 2.5H5m0 2.5v-5" stroke="currentColor" fill="none"/>
      <text x="12" y="114">5 mm</text>
    </svg>
    <div class="eo-controls">
      <div class="eo-values">
        <div><small>Eye focus</small><span data-value="focus"></span></div>
        <div><small>Lens thickness</small><span data-value="lens"></span></div>
        <div><small>Aperture</small><span data-value="aperture"></span></div>
      </div>
      <div class="eo-options" role="group" aria-label="Object distance">
        <button type="button" data-target="track">Follow lens</button>
        <button type="button" data-target="far">Far · ∞</button>
        <button type="button" data-target="near">Near · 25 cm</button>
      </div>
      <div class="eo-hint">Object distance · <span data-distance></span></div>
      <div class="eo-result" data-result></div>
      <div class="eo-gauge" aria-hidden="true"><span class="eo-marker"></span></div>
      <div class="eo-scale" aria-hidden="true"><span>−1.5 mm</span><span>Retina</span><span>+1.5 mm</span></div>
    </div>
  </div>
  <details class="eo-notes">
    <summary>How to read the rays · Aguirre · MIT</summary>
    Select Far or Near, then move the focus slider. The dot marks where the central ray pair meets.
    A dashed extension projects beyond the retina. Outer rays can focus elsewhere.
    <a href="https://github.com/gkaguirrelab/gkaModelEye/tree/15cabea5e050c5cded9a31bed64b9e66e74c2f93" target="_blank" rel="noopener">Aguirre’s human eye model</a>
    (<a data-license target="_blank" rel="noopener">MIT</a>) · horizontal section at 555 nm · illustrative aperture.
  </details>`;
  const el = (selector) => root.querySelector(selector);
  el('[data-license]').href = new URL('../../data/eye/LICENSE.md', import.meta.url);
  const buttons = [...root.querySelectorAll('[data-target]')];
  const coord = (v) => +(10 * v).toFixed(3);
  const line = (points, sign = 1) => 'M' + points.map(([x, y]) => coord(x) + ',' + coord(y * sign)).join('L');
  function outline(samples) {
    const side = samples
      .slice(1)
      .reverse()
      .map(([r, a, b]) => [-r, a, b])
      .concat(samples);
    return line(side.map(([r, a]) => [a, r]).concat(side.reverse().map(([r, , b]) => [b, r]))) + 'Z';
  }
  const angle = Math.acos((retina.start - axialLengthMm + retina.axial) / retina.axial);
  const retinaPoints = Array.from({ length: 97 }, (_, i) => {
    const a = angle * (i / 48 - 1);
    return [axialLengthMm - retina.axial * (1 - Math.cos(a)), retina.horizontal * Math.sin(a)];
  });
  el('[data-retina]').setAttribute('d', line(retinaPoints));
  el('[data-cornea]').setAttribute('d', outline(optics.corneaMm));
  function update(index) {
    if (signal.aborted || !frames[index]) return;
    current = index;
    const frame = frames[index];
    const bundle = frame.rays[target];
    const delta = bundle.focusMm - axialLengthMm;
    const offset = Math.abs(delta);
    const result =
      offset < 0.005
        ? 'Focus on the retina'
        : offset.toFixed(2) + ' mm ' + (delta > 0 ? 'behind' : 'in front of') + ' the retina';
    const distance = bundle.demandD ? +(100 / bundle.demandD).toFixed(1) + ' cm' : 'Infinity';
    el('[data-distance]').textContent = distance;
    el('[data-result]').textContent = result;
    el('[data-value=focus]').textContent = frame.accommodationD.toFixed(2) + ' D';
    el('[data-value=lens]').textContent = frame.lensThicknessMm.toFixed(2) + ' mm';
    el('[data-value=aperture]').textContent = frame.pupilDiameterMm.toFixed(2) + ' mm';
    el('[data-lens]').setAttribute('d', outline(frame.lensMm));
    const iris = [
      [irisDepthMm, frame.pupilRadiusHorizontalMm],
      [irisDepthMm, irisRadiusMm],
    ];
    el('[data-iris]').setAttribute('d', line(iris) + line(iris, -1));
    el('[data-rays]').setAttribute('d', bundle.paths.map((p) => line(p) + line(p, -1)).join(''));
    const extension = [bundle.paths[0].at(-1), [bundle.focusMm, 0]];
    el('[data-extension]').setAttribute('d', delta > 0 ? line(extension) + line(extension, -1) : '');
    el('[data-focus]').setAttribute('cx', coord(bundle.focusMm));
    el('.eo-marker').style.left = 50 + (delta * 100) / 3 + '%';
    el('.eo-chart').setAttribute(
      'aria-label',
      'Model horizontal section. Object distance ' + distance + '. ' + result + '.',
    );
  }

  function setTarget(next) {
    if (!buttons.some((b) => b.dataset.target === next)) throw RangeError('Choose track, far or near');
    target = next;
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.target === next));
    update(current);
  }
  for (const b of buttons) b.addEventListener('click', () => setTarget(b.dataset.target), { signal });
  setTarget(target);
  parent.append(root);
  signal.addEventListener('abort', () => root.remove(), { once: true });
  return {
    update,
    setTarget,
    get target() {
      return target;
    },
  };
}
