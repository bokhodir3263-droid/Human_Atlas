import { el } from './ui.js';

// Keep haemodynamics independent of the anatomy models and gated CT example.
export async function flowPanel(catalog, signal, sync) {
  const source = catalog.sources['hcm-flow'];
  const box = el('dialog', { class: 'org-flow', 'aria-label': 'Simulated valve flow' });
  const close = el('button', { text: 'Close', onclick: () => box.close() });
  const body = el('div', { text: 'Loading simulation…' });
  const header = el('div', { class: 'org-row' }, el('h2', { text: 'Simulated valve flow' }), close);
  const info = el('p', {
    text: 'Hypertrophic cardiomyopathy model · HCM2 · sample 843 · fifth beat. Independent of the CT examples. Curves show signed flow across each valve, without spatial velocities.',
  });
  const link = (text, href) => el('a', { text, href, target: '_blank', rel: 'noopener' });
  box.append(
    header,
    info,
    body,
    link('Rodero et al. · simulation 1.1.0 · ' + source.license, source.url),
    ' · ',
    link('Study', 'https://doi.org/10.1016/j.yjmcc.2026.08.002'),
  );
  document.body.append(box);
  box.showModal();
  sync();
  let handle = 0;
  const stop = () => {
    cancelAnimationFrame(handle);
    handle = 0;
  };
  box.onclose = () => {
    stop();
    box.remove();
    sync();
  };
  signal.addEventListener('abort', () => box.close(), { once: true });
  try {
    const file = await fetch(new URL('../../data/' + catalog.flow.file, import.meta.url), { signal });
    const data = await file.json();
    const canvas = el('canvas', {
      width: 1200,
      height: 460,
      'aria-label': 'Signed valve flux versus time, one simulated beat',
    });
    const ctx = canvas.getContext('2d');
    const table = el('div', { class: 'org-series' });
    const valves = [
      ['MV', 'Mitral', '#ffbe84'],
      ['AV', 'Aortic', '#ff776d'],
      ['TV', 'Tricuspid', '#7adcc8'],
      ['PV', 'Pulmonary', '#94bfff'],
    ];
    const outputs = valves.map(([, name, tone]) => {
      const out = el('output');
      table.append(el('div', {}, el('strong', { text: name, style: 'color:' + tone }), out));
      return out;
    });
    const slider = el('input', {
      type: 'range',
      min: 0,
      max: 983,
      value: 0,
      'aria-label': 'Time within simulated beat',
    });
    const clock = el('output'),
      readout = el('p'),
      toggle = el('button', { text: 'Play' });
    const axisY = (n) => 366 - n * 0.51;
    function draw(i) {
      slider.value = i;
      clock.textContent = i + ' ms';
      readout.textContent =
        'Left ventricle · ' + data.LV[i][0].toFixed(1) + ' mmHg · ' + data.LV[i][1].toFixed(1) + ' mL';
      ctx.clearRect(0, 0, 1200, 460);
      ctx.font = '23px system-ui';
      ctx.fillStyle = '#bed4d8';
      ctx.lineWidth = 1;
      ctx.fillText('mL/s', 12, 32);
      for (const v of [-100, 0, 250, 500]) {
        ctx.strokeStyle = '#597077';
        ctx.beginPath();
        ctx.moveTo(92, axisY(v));
        ctx.lineTo(1170, axisY(v));
        ctx.stroke();
        ctx.fillText(v, 12, axisY(v) + 6);
      }
      const x = (t) => 92 + (t * 1078) / 983;
      ctx.fillText('0 ms', 92, 452);
      ctx.fillText('983 ms', 1080, 452);
      ctx.save();
      ctx.beginPath();
      ctx.rect(92, 0, 1078, 426);
      ctx.clip();
      valves.forEach(([id, , tone], k) => {
        const rows = data[id];
        ctx.strokeStyle = tone;
        ctx.beginPath();
        ctx.lineWidth = 4;
        rows.forEach(([n], j) => ctx.lineTo(x(j), axisY(n)));
        ctx.stroke();
        outputs[k].textContent = rows[i][0].toFixed(3) + ' mL/s · ' + rows[i][1];
      });
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x(i), 22);
      ctx.lineTo(x(i), 425);
      ctx.stroke();
      ctx.restore();
    }
    slider.oninput = () => {
      stop();
      toggle.textContent = 'Play';
      draw(+slider.value);
    };
    toggle.onclick = () => {
      if (handle) {
        stop();
        toggle.textContent = 'Play';
        return;
      }
      toggle.textContent = 'Pause';
      const start = performance.now() - Number(slider.value);
      function loop(now) {
        draw(Math.max(0, Math.floor(now - start)) % 984);
        handle = requestAnimationFrame(loop);
      }
      handle = requestAnimationFrame(loop);
    };
    body.replaceChildren(canvas, el('div', { class: 'org-row' }, toggle, slider, clock), table, readout);
    draw(0);
  } catch (e) {
    if (!signal.aborted) body.textContent = 'Flow data unavailable. Check the local data files.';
  }
}
