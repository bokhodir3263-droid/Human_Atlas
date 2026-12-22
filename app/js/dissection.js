import { icon } from './icons.js';
import { el } from './ui.js';
import { organCatalog } from './organ-index.mjs';

export function dissectionButton(signal, compact = false) {
  const title = 'Browse photographic dissections';
  return el(
    'button',
    {
      type: 'button',
      class: 'org-more-studies dissection-link' + (compact ? ' compact' : ''),
      'aria-label': title,
      title,
      'aria-haspopup': 'dialog',
      onclick: () => dissectionDialog(signal),
    },
    icon('camera'),
    el('span', { text: compact ? '16 dissections' : 'Dissections' }),
  );
}

export async function dissectionDialog(signal) {
  if (document.querySelector('.dissection-dialog')) return;
  const dialog = el('dialog', { class: 'dissection-dialog', 'aria-label': 'Photographic dissection' });
  const close = el(
    'button',
    { 'aria-label': 'Close dissections', onclick: () => dialog.close() },
    icon('close'),
  );
  const search = el('input', {
    type: 'search',
    placeholder: 'Find an organ or region',
    'aria-label': 'Search dissections',
  });
  const header = el(
    'header',
    {},
    el(
      'div',
      {},
      el('h2', { text: 'Photographic dissection' }),
      el('p', { text: 'One frozen donor · 191 labeled structures · 1 mm grid' }),
    ),
    close,
  );
  const mode = el('div', { role: 'group', 'aria-label': 'Open as' });
  const query = el('div', { class: 'dissection-query' }, el('label', {}, icon('search'), search), mode);
  const list = el('div', { class: 'dissection-list' });
  const message = el('p', { role: 'status', text: 'Loading section list…' });
  const bottom = el(
    'footer',
    {},
    el(
      'a',
      { href: 'https://www.virtual-body.org/segmented-internal-organs/', target: '_blank', rel: 'noopener' },
      'Höhne et al. · VOXEL-MAN · CC BY 4.0',
      icon('jump'),
    ),
    el('span', { text: 'Previews show a single coronal slice.' }),
  );
  dialog.append(header, query, message, list, bottom);
  document.body.append(dialog);
  const dismiss = () => dialog.close();
  signal?.addEventListener('abort', dismiss, { once: true });
  window.addEventListener('hashchange', dismiss, { once: true });
  dialog.onclose = () => {
    signal?.removeEventListener('abort', dismiss);
    window.removeEventListener('hashchange', dismiss);
    dialog.remove();
  };
  dialog.showModal();
  search.focus();
  let scenes, plates;
  try {
    const [catalog, images] = await Promise.all([organCatalog('assemblies'), organCatalog('dissection')]);
    scenes = catalog.models;
    plates = images.plates;
  } catch {
    message.textContent = 'The local dissection catalog is unavailable.';
    return;
  }
  if (!dialog.open) return;
  let active = '3D';
  const normalize = (t) => t.replace(/[-_]/g, ' ').toLowerCase().trim();
  function refresh() {
    const q = normalize(search.value).split(/\s+/);
    const models = scenes.filter((s) => {
      const terms = normalize(
        [s.title, s.id, ...s.parts.flatMap((p) => [p.title, p.group, p.specimen])].join(' '),
      );
      return q.every((term) => terms.includes(term));
    });
    for (const b of mode.children) b.setAttribute('aria-pressed', String(b.dataset.mode === active));
    message.hidden = !!models.length;
    message.textContent = models.length ? '' : 'No region contains these terms. Try a shorter name.';
    list.dataset.mode = active === '3D' ? 'solid' : 'section';
    bottom.lastChild.textContent =
      active === '3D'
        ? 'Surfaces with recorded tissue colors.'
        : active === 'Color slice'
          ? 'Single coronal section · recorded RGB.'
          : 'Same coronal section · 8-bit grayscale.';
    list.replaceChildren();
    for (const m of models) {
      const p = plates[m.id],
        args =
          active === '3D'
            ? ''
            : '?voxel=' +
              p.sample.join(',') +
              '&enlarge=1&sections=1' +
              (active === 'Frozen CT' ? '&ct=1' : '');
      const card = el(
        'a',
        { href: '#/organ/' + m.id + args, onclick: dismiss, 'aria-label': m.title + ' · ' + active },
        el(
          'div',
          { class: 'dissection-preview' },
          el('img', {
            src: new URL(
              '../../data/' +
                (active === '3D'
                  ? 'dissection/' + m.id + '.webp'
                  : active === 'Color slice'
                    ? p.file
                    : p.ct.file),
              import.meta.url,
            ).href,
            alt: '',
            width: active === '3D' ? 444 : p.width,
            height: active === '3D' ? 320 : p.height,
          }),
          icon('arrow'),
        ),
        el('strong', { text: m.title }),
        el('small', {
          text:
            m.parts.length +
            ' parts · ' +
            ((m.bytes + (active === 'Frozen CT' ? m.ctBytes : 0)) / 1e6).toFixed(1) +
            ' MB',
        }),
      );
      list.append(card);
    }
    list.scrollTop = 0;
  }
  for (const [id, key] of [
    ['3D', 'front'],
    ['Color slice', 'palette'],
    ['Frozen CT', 'scan'],
  ]) {
    mode.append(
      el(
        'button',
        {
          'data-mode': id,
          onclick: () => {
            active = id;
            refresh();
          },
        },
        icon(key),
        id,
      ),
    );
  }
  search.oninput = refresh;
  search.onkeydown = (e) => {
    if (e.key === 'Enter') list.querySelector('a')?.click();
  };
  refresh();
}
