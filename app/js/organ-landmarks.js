import { el } from './ui.js';
import { icon } from './icons.js';

// The probes are source IDs, not labels placed at hand-authored screen points.
// Use the *front* intersection for each ray and discard occluded target structures.
export const probes = [
  'Clavicle.r',
  'Sternocostal head of pectoralis major muscle.l',
  'Brachioradialis muscle.r',
  'Rectus femoris muscle.l',
  'Patella.r',
  'Tibialis anterior muscle.l',
];

export function landmarks(stage, head, settings, params, pick, sync, signal) {
  const layer = el('div', { class: 'org-landmarks' });
  const toggle = el(
    'button',
    {
      class: 'org-labels',
      title: 'Show landmarks in the front view',
      onclick: () => {
        enabled = !enabled;
        display();
        sync();
      },
    },
    icon('marker'),
    'Landmarks',
  );
  head.querySelector('.org-browse').before(toggle);
  let enabled = params.has('labels')
    ? params.get('labels') !== '0'
    : !document.querySelector('#labels').hidden;
  let last = null;
  function display() {
    toggle.setAttribute('aria-pressed', String(enabled));
    layer.hidden = !enabled || !last || !!settings.selected || !!settings.only || settings.hidden.size > 0;
  }
  function render(points) {
    if (points === last) return;
    last = points;
    display();
    if (!points) return;
    layer.replaceChildren();
    for (const { x, y, key, title } of points) {
      const button = el(
        'button',
        {
          class: x < 0 ? 'pin-left' : 'pin-right',
          style: 'top:' + (1 - y) * 50 + '%;left:' + (x + 1) * 50 + '%;',
          'aria-label': 'Inspect ' + title,
          title,
          onclick: () => pick(key),
        },
        el('span', { text: title.split(' · ')[0] }),
      );
      layer.append(button);
    }
  }
  const onLabels = () => {
    enabled = !document.querySelector('#labels').hidden;
    display();
    sync();
  };
  document.addEventListener('atlas-labels', onLabels, { signal });
  stage.append(layer);
  display();
  return {
    render,
    display,
    write(q) {
      if (enabled === document.querySelector('#labels').hidden) q.set('labels', enabled ? '1' : '0');
    },
  };
}
