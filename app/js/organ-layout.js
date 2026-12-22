import { el } from './ui.js';
import { icon } from './icons.js';

// Keep stage sizing independent of anatomy visibility and the specimen pose.
export function arrangeExplorer({ wrapper, sidebar, toggle, toolbar, signal }) {
  const wide = matchMedia('(min-width: 791px)');
  const grip = el(
    'div',
    {
      class: 'tree-divider',
      role: 'separator',
      tabindex: 0,
      'aria-label': 'Resize anatomy tree',
      'aria-orientation': 'vertical',
      title: 'Drag to resize the tree · Double-click to reset',
    },
    icon('grip-vertical'),
  );
  const focus = el(
    'button',
    {
      class: 'org-focus',
      title: 'Focus 3D view (F)',
      'aria-label': 'Focus 3D view',
      'aria-pressed': 'false',
      onclick: () => focusMode(!wrapper.classList.contains('immersed')),
    },
    icon('expand'),
  );
  toolbar.append(focus);
  wrapper.append(grip);
  let originalFold = false;
  const limits = () => [306, Math.max(306, Math.min(560, Math.floor(wrapper.clientWidth * 0.41)))];
  let preferred = Number(localStorage.getItem('atlas.sidebarWidth'));
  function apply(value, store = false) {
    const [min, max] = limits();
    const px = Math.floor(Math.max(min, Math.min(value || innerWidth * 0.25, max)));
    if (value) wrapper.style.setProperty('--tree-width', px + 'px');
    else wrapper.style.removeProperty('--tree-width');
    grip.setAttribute('aria-valuemin', min);
    grip.setAttribute('aria-valuemax', max);
    grip.setAttribute('aria-valuenow', value ? px : Math.round(sidebar.getBoundingClientRect().width));
    if (store) {
      preferred = value ? px : 0;
      if (preferred) localStorage.setItem('atlas.sidebarWidth', String(preferred));
      else localStorage.removeItem('atlas.sidebarWidth');
    }
  }
  const expanded = () =>
    wide.matches ? !wrapper.classList.contains('folded') : wrapper.classList.contains('tree-open');
  const sync = () => {
    toggle.setAttribute('aria-expanded', String(expanded()));
    toggle.title = expanded() ? 'Hide anatomy tree ( [ )' : 'Show anatomy tree ( [ )';
    toggle.replaceChildren(
      icon(!wide.matches ? 'tree' : expanded() ? 'panel-left-close' : 'panel-left-open'),
    );
    if (!wide.matches) toggle.append(el('span', { text: 'Tree' }));
  };
  function focusMode(on) {
    if (on) originalFold = wrapper.classList.contains('folded');
    wrapper.classList.toggle('immersed', on);
    wrapper.classList.toggle('folded', on || originalFold);
    wrapper.classList.remove('tree-open');
    focus.replaceChildren(icon(on ? 'shrink' : 'expand'));
    focus.setAttribute('aria-pressed', String(on));
    focus.title = on ? 'Exit focus (Esc)' : 'Focus 3D view (F)';
    sync();
  }
  let activePointer = null;
  const widthAt = (e) => e.clientX - wrapper.getBoundingClientRect().left;
  grip.onpointerdown = (e) => {
    if (e.button !== 0 || activePointer !== null) return;
    grip.setPointerCapture(e.pointerId);
    activePointer = e.pointerId;
    wrapper.classList.add('resizing');
    e.preventDefault();
  };
  grip.onpointermove = (e) => {
    if (e.pointerId === activePointer) apply(widthAt(e));
  };
  grip.onpointerup = (e) => {
    if (e.pointerId !== activePointer) return;
    apply(widthAt(e), true);
    grip.releasePointerCapture(activePointer);
  };
  grip.onlostpointercapture = () => {
    activePointer = null;
    wrapper.classList.remove('resizing');
    apply(preferred);
  };
  grip.ondblclick = () => apply(0, true);
  grip.onkeydown = (e) => {
    const delta = e.shiftKey ? 40 : 12;
    const start = sidebar.getBoundingClientRect().width;
    const values = {
      ArrowLeft: start - delta,
      ArrowRight: start + delta,
      Home: limits()[0],
      End: limits()[1],
      Enter: 0,
    };
    if (Object.hasOwn(values, e.key)) {
      apply(values[e.key], true);
      e.preventDefault();
    }
  };
  const observer = new MutationObserver(sync);
  observer.observe(wrapper, { attributes: true, attributeFilter: ['class'] });
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  window.addEventListener(
    'resize',
    () => {
      apply(preferred);
      sync();
    },
    { signal },
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.target.closest('input,select,textarea,[contenteditable]') ||
        document.querySelector('dialog[open]') ||
        wrapper.inert
      )
        return;
      const inFocus = wrapper.classList.contains('immersed');
      if (e.key === '[') {
        if (inFocus) {
          focusMode(false);
          if (!expanded()) toggle.click();
        } else toggle.click();
      } else if (e.key === 'Escape' && inFocus) focusMode(false);
      else if (e.key === 'Escape' && wrapper.classList.contains('tree-open'))
        wrapper.classList.remove('tree-open');
      else if (e.key.toLowerCase() === 'f') focusMode(!inFocus);
      else return;
      e.preventDefault();
      e.stopPropagation();
    },
    { signal, capture: true },
  );
  apply(preferred);
  sync();
}
