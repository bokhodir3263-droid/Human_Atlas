// The ventricles of the recorded heart beside the usual range of healthy adults, on one scale for each kind of value.
import { el } from './ui.js';
import { cite } from './cite.js';
import { adults } from './explore-facts.mjs';

const groups = [['men', 'Men'], ['women', 'Women']];
function row(name, value, unit, range, top) {
  const at = (v) => 'left:' + ((100 * v) / top).toFixed(1) + '%';
  const track = el('div', { class: 'track', 'aria-hidden': 'true' });
  for (const [g] of groups) {
    const [mean, low, high] = range[g];
    track.append(el('span', { class: g, style: at(low) + ';width:' + ((100 * (high - low)) / top).toFixed(1) + '%' }), el('i', { class: g, style: at(mean) }));
  }
  track.append(el('b', { style: at(value) }));
  return el(
    'div',
    { class: 'ex-range-row' },
    el('div', {}, el('span', { text: name }), el('strong', { text: Math.round(value) + unit })),
    track,
    el('small', {}, ...groups.map(([g, title]) => el('span', { class: g }, el('em', { text: title }), ' ' + range[g][1] + '–' + range[g][2] + unit))),
  );
}
export function healthyRange(s) {
  const box = el('section', { class: 'ex-healthy' }, el('h2', { text: 'Beside healthy adults' }));
  for (const r of adults.rows) {
    const i = s.parts.findIndex((p) => p.label === r.part),
      values = s.measured?.[r.part] || s.frames.map((f) => f.values[i]),
      full = Math.max(...values),
      empty = Math.min(...values);
    box.append(el('h3', { text: r.title }), row('Filled', full, ' ml', r.full, 260), row('After pumping', empty, ' ml', r.empty, 260), row('Share pumped out', (100 * (full - empty)) / full, '%', r.share, 100));
  }
  box.append(
    el('p', { class: 'quiet', text: s.rangeNote || 'The orange line is this heart. The bars hold about 95% of healthy adults, measured by MRI. This heart was measured by CT, and the sex of the patient was not published, so this is a comparison and not a diagnosis.' }),
    cite(adults.source),
  );
  return box;
}
