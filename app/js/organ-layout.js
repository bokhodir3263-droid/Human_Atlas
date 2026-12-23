import { el } from './ui.js';
import { icon } from './icons.js';
import { focusView, isFocused, typing } from './shell.js';

// The tree stands in the contents column. On a phone it is a sheet, opened from the tray.
export function arrangeExplorer({ wrapper, toggle, toolbar, signal }) {
  const focus = focusButton(signal);
  toolbar.append(focus);
  toggle.onclick = () => wrapper.classList.toggle('tree-open');
  const sync = () => toggle.setAttribute('aria-expanded', String(wrapper.classList.contains('tree-open')));
  const observer = new MutationObserver(sync);
  observer.observe(wrapper, { attributes: true, attributeFilter: ['class'] });
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  sync();
  document.addEventListener(
    'keydown',
    (e) => {
      if (typing(e) || wrapper.inert) return;
      if (e.key === 'Escape' && isFocused()) focusView(false);
      else if (e.key === 'Escape' && wrapper.classList.contains('tree-open')) wrapper.classList.remove('tree-open');
      else if (e.key.toLowerCase() === 'f') focusView(!isFocused());
      else return;
      e.preventDefault();
      e.stopPropagation();
    },
    { signal, capture: true },
  );
}
export function focusButton(signal, onclick = () => focusView(!isFocused())) {
  const button = el('button', { type: 'button', class: 'org-focus', onclick });
  const show = () => {
    const on = isFocused(),
      name = on ? 'Leave focus' : 'Focus 3D view';
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', name);
    button.title = name + (on ? ' (Esc)' : ' (F)');
    button.replaceChildren(icon(on ? 'shrink' : 'expand'));
  };
  document.addEventListener('atlas-frame', show, { signal });
  show();
  return button;
}
