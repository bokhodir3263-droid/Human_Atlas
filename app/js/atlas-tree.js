import { toEnglish } from './language.js';
import { el, esc } from './ui.js';
import { modelTree } from './organ-index.mjs';
import { partColor, color } from './organ-scene.js';

import { glyph } from './icons.js';
export { glyph };
import { phone, fold as foldContents } from './shell.js';
export const tool = (name, k, onclick) =>
  el('button', { 'aria-label': name, title: name, html: glyph(k), onclick });
const clean = (s) =>
  s
    .toLowerCase()
    .replace(/[:._-]/g, ' ')
    .trim();
const fmt = (n) => n.toLocaleString('en');
const trail = (n) => (n ? [...trail(n.parent), n] : []);

// Store a compact bitset in links, scoped to the model's ordered surface IDs.
// A changed source catalog must not silently apply an old mask to new anatomy.
function signature(parts) {
  let h = 0;
  for (const p of parts) for (const c of p.key + '\0') h = (Math.imul(31, h) + c.charCodeAt(0)) | 0;
  return (h >>> 0).toString(36) + '.';
}
export function treeController({ items, item, settings, params, container, refresh, wrapper, signal }) {
  const { root, nodes, keys, leaves } = modelTree(items, item);
  const expanded = new Set();
  const before = [],
    after = [];
  const sig = signature(item.parts);
  const mask = params.get('hide') || '';
  settings.hidden = new Set();
  if (mask.startsWith(sig)) {
    const bits = mask.slice(sig.length);
    item.parts.forEach((p, i) => {
      if (parseInt(bits[i >> 2], 16) & (1 << (i % 4))) settings.hidden.add(i);
    });
    if (settings.hidden.size === item.parts.length) settings.hidden.clear();
  }
  const getParam = (k) => keys.get(params.get(k))?.key || '';
  settings.selected = getParam('part');
  settings.only = getParam('only');
  if (settings.only && !keys.get(settings.only).indices.some((i) => !settings.hidden.has(i)))
    settings.only = '';
  if (settings.only && !settings.selected) settings.selected = settings.only;
  function write(q) {
    if (settings.hidden.size) {
      const bits = new Uint8Array(Math.ceil(item.parts.length / 4));
      for (const i of settings.hidden) bits[i >> 2] |= 1 << (i % 4);
      q.set(
        'hide',
        sig +
          [...bits]
            .map((x) => x.toString(16))
            .join('')
            .replace(/0+$/, ''),
      );
    }
  }
  for (const n of nodes.values()) {
    n.search = clean(
      n.title + ' ' + n.id + ' ' + (n.indices.length === 1 ? item.parts[n.indices[0]].ontology || '' : ''),
    );
  }
  const filter = el('input', {
    type: 'search',
    placeholder: 'Filter this tree',
    'aria-label': 'Filter this tree',
    autocomplete: 'off',
  });
  const list = el('div', { class: 'an-list', role: 'tree', 'aria-label': 'Anatomy tree' });
  const count = el('span', { role: 'status' });
  const toast = el('div', { class: 'an-warning', role: 'status', hidden: true });
  const undo = tool('Undo', 'undo', () => act('undo'));
  const redo = tool('Redo', 'redo', () => act('redo'));
  const fold = tool('Collapse all', 'fold', () => {
    expanded.clear();
    filter.value = '';
    draw();
  });
  const all = el('button', { text: 'Restore all', onclick: () => act('reset') });
  const tools = el('div', { class: 'an-search' }, el('label', { html: glyph('search') }, filter), fold);
  const toolbar = el('div', { class: 'an-meta' }, count, undo, redo, all);
  container.append(tools, list, toast, toolbar);
  const dock = el('div', { class: 'an-selection', hidden: true });
  const crumb = el('div', { class: 'an-crumb' });
  const selectedName = el('strong');
  const dismiss = tool('Clear selection', 'close', () => act('clear'));
  const hide = el('button', { onclick: () => act('hide', chosen()) });
  const solo = el('button', {
    onclick: () => act(settings.only === chosen()?.key ? 'context' : 'isolate', chosen()),
  });
  const separate = el('button', { onclick: () => act('separate', chosen()), text: 'Separate parts' });
  const original = el('a', { text: 'Open alone' });
  const summary = el('div', { class: 'an-summary' }, selectedName, dismiss);
  dock.append(crumb, summary, el('div', { class: 'an-actions' }, hide, solo, separate, original));
  const chosen = () => keys.get(settings.selected);
  function snapshot() {
    const { selected, only, axis, spread, cut, hidden } = settings;
    return {
      selected,
      only,
      axis,
      spread,
      cut,
      voxel: settings.voxel,
      originVoxel: settings.originVoxel,
      hidden: new Set(hidden),
    };
  }
  function remember() {
    before.push(snapshot());
    if (before.length > 48) before.shift();
    after.length = 0;
  }
  function reveal(node) {
    for (let p = node?.parent; p && p !== root; p = p.parent) expanded.add(p.id);
  }
  reveal(chosen());
  function prepare() {
    const subset = keys.get(settings.only);
    const allowed = subset && new Set(subset.indices);
    settings.visible = item.parts.map((_, i) => (!allowed || allowed.has(i)) && !settings.hidden.has(i));
    settings.active = new Set(chosen()?.indices || []);
    if (settings.visible.filter(Boolean).length < 2) settings.spread = 0;
  }
  const visible = (n) => n.indices.reduce((sum, i) => sum + Number(settings.visible[i]), 0);
  const openTree = () => (phone.matches ? wrapper.classList.add('tree-open') : foldContents(false));
  function explain(message) {
    toast.textContent = message;
    toast.hidden = !message;
  }
  function run(action, n, amount = 100) {
    explain('');
    if (action === 'expand' || action === 'collapse') {
      if (n === root && action === 'collapse') {
        expanded.clear();
        filter.value = '';
        draw();
        return;
      }
      if (!n.children.length) throw Error('This surface has no children.');
      filter.value = '';
      reveal(n);
      if (action === 'expand') {
        if (n === root)
          for (const child of n.children) {
            if (child.children.length) expanded.add(child.id);
          }
        else expanded.add(n.id);
      } else expanded.delete(n.id);
      openTree();
      draw(n);
      return;
    }
    if (action === 'undo' || action === 'redo') {
      const [a, b] = action === 'undo' ? [before, after] : [after, before];
      if (!a.length) throw Error('Nothing to ' + action + '.');
      b.push(snapshot());
      Object.assign(settings, a.pop());
      reveal(chosen());
      refresh();
      return;
    }
    if (action === 'hide' && !visible(n)) return;
    if (action === 'hide' && visible(n) === settings.visible.filter(Boolean).length)
      throw Error('That would hide the last visible surface. Restore all or show another part first.');
    if (action === 'separate' && n.indices.length < 2)
      throw Error('Only one source surface. Use Cut away to inspect it.');
    remember();
    let refit = true;
    switch (action) {
      case 'reset':
        Object.assign(settings, { selected: '', only: '', spread: 0, axis: '', cut: 50 });
        settings.hidden.clear();
        filter.value = '';
        break;
      case 'clear':
        settings.selected = '';
        refit = false;
        break;
      case 'context':
        settings.only = '';
        settings.spread = 0;
        break;
      case 'hide':
        for (const i of n.indices) settings.hidden.add(i);
        if (chosen()?.indices.every((i) => settings.hidden.has(i))) settings.selected = '';
        refit = false;
        break;
      case 'show':
      case 'select':
        if (!visible(n) || action === 'show') {
          const scope = keys.get(settings.only);
          if (scope && (!visible(n) || action === 'show') && !trail(n).includes(scope)) settings.only = '';
          for (const i of n.indices) settings.hidden.delete(i);
        } else refit = false;
        if (action === 'select') {
          settings.selected = n.key;
          reveal(n);
        } else if (settings.selected && !visible(chosen())) settings.selected = '';
        break;
      case 'isolate':
      case 'separate':
        filter.value = '';
        settings.only = n === root ? '' : n.key;
        settings.selected = n === root ? '' : n.key;
        for (const i of n.indices) settings.hidden.delete(i);
        settings.axis = '';
        settings.spread = action === 'separate' ? amount : 0;
        reveal(n);
        if (n.children.length) expanded.add(n.id);
        break;
      case 'assemble':
        settings.spread = 0;
        break;
      default:
        throw Error('Unknown tree action');
    }
    refresh(refit, action === 'separate');
    if (['isolate', 'separate', 'select'].includes(action)) {
      wrapper.classList.remove('tree-open');
      if (!filter.value) scroll(n);
    }
  }
  function act(action, n, amount) {
    try {
      run(action, n, amount);
    } catch (e) {
      explain(e.message);
    }
  }
  function handle({ action, id, spread }) {
    const n = id ? nodes.get(id) : root;
    if (!n) throw Error('Outside this tree. Open its parent model first.');
    run(action, n, spread);
  }
  function pick(key) {
    const n = leaves.get(key);
    filter.value = '';
    act(n === chosen() ? 'clear' : 'select', n);
  }
  function scroll(n) {
    const row = [...list.querySelectorAll('[data-node]')].find((b) => b.dataset.node === n?.id);
    row?.scrollIntoView({ block: 'nearest' });
  }
  let cap = 100,
    lastRows;
  function draw(target) {
    const q = clean(toEnglish(filter.value));
    const prior = document.activeElement?.closest('.an-row');
    const focusID = prior?.dataset.node,
      focusOp = document.activeElement?.dataset.op;
    const html = [];
    const matching = q
      ? [...nodes.values()].filter((n) => n !== root && q.split(/\s+/).every((t) => n.search.includes(t)))
      : [];
    const show = q ? new Set(matching.slice(0, cap).flatMap((n) => trail(n))) : null;
    // Exact group queries should reveal all direct children, including those
    // whose names omit the organ (for example Heart → Left ventricle).
    if (show)
      for (const n of matching.slice(0, cap))
        if (clean(n.title) === q) for (const child of n.children) show.add(child);
    const control = (op, caption, icon, n) =>
      '<button data-op="' +
      op +
      '" title="' +
      caption +
      '" aria-label="' +
      esc(caption + ' ' + n.title) +
      '">' +
      glyph(icon) +
      '</button>';
    function render(n, depth) {
      if (show && !show.has(n)) return;
      const branch = n.children.length > 0;
      const open = branch && (show ? n.children.some((c) => show.has(c)) : expanded.has(n.id));
      const total = n.indices.length,
        num = visible(n),
        on = num > 0;
      const active = chosen() === n,
        soloed = settings.only === n.key;
      const swatch =
        settings.spread && item.model === 'z' ? color(n.indices[0]) : partColor(item, n.indices[0]);
      const edge = item.model === 'ct-atlas' && !branch && n.entry.parts[0]?.touchesEdge;
      const name = esc(n.title);
      html.push(
        '<div class="an-row" role="treeitem" aria-level="' +
          (depth + 1) +
          '" aria-selected="' +
          active +
          '"' +
          (branch ? ' aria-expanded="' + open + '"' : '') +
          ' data-node="' +
          esc(n.id) +
          '" data-visible="' +
          on +
          '" style="--depth:' +
          Math.min(depth, 6) +
          ';--tone:' +
          swatch +
          '">' +
          (branch
            ? control(open ? 'collapse' : 'expand', open ? 'Collapse' : 'Expand', 'arrow', n)
            : '<span class="an-tie"></span>') +
          '<button class="an-label" data-op="select" title="' +
          name +
          ' · ' +
          esc(n.id) +
          (edge ? ' · Partial at scan boundary' : '') +
          '">' +
          (depth === 0 && (item.id === 'z:all' || n.entry.icon)
            ? '<i class="an-system" data-name="' +
              name.toLowerCase() +
              '">' +
              glyph(n.entry.icon || n.title.toLowerCase()) +
              '</i>'
            : '<i></i>') +
          '<span>' +
          name +
          '</span>' +
          (branch
            ? '<small>' + fmt(total) + '</small>'
            : edge
              ? '<small aria-label="Partial at scan boundary">edge</small>'
              : '') +
          '</button>' +
          control(
            on ? 'hide' : 'show',
            on ? 'Hide' : 'Show',
            !on ? 'hidden' : num === total ? 'eye' : 'mixed',
            n,
          ) +
          control(soloed ? 'context' : 'isolate', soloed ? 'Restore context for' : 'Isolate', 'isolate', n) +
          (total > 1 ? control('separate', 'Separate', 'separate', n) : '<span></span>') +
          '</div>',
      );
      if (open) for (const child of n.children) render(child, depth + 1);
    }
    if (!root.children.length) render(root, 0);
    else for (const n of root.children) render(n, 0);
    const rows = html.join('');
    const moreResults = show && matching.length > cap;
    // Keep focus and scroll position stable during repeated scan steps.
    const replace = lastRows !== rows || !!moreResults || !rows;
    if (replace) list.innerHTML = rows;
    lastRows = moreResults ? null : rows;
    if (moreResults)
      list.append(
        el('button', {
          text: 'Show more matches',
          onclick: () => {
            cap += 100;
            draw();
          },
        }),
      );
    if (!html.length)
      list.append(el('p', { text: 'No match in this model. Try Browse models to search other sources.' }));
    if (replace && focusID) {
      const row = [...list.children].find((r) => r.dataset.node === focusID);
      (row?.querySelector('[data-op="' + focusOp + '"]') || row?.querySelector('.an-label'))?.focus({
        preventScroll: true,
      });
    }
    if (target) scroll(target);
    count.textContent =
      fmt(settings.visible.filter(Boolean).length) + ' / ' + fmt(item.parts.length) + ' visible';
    undo.disabled = !before.length;
    redo.disabled = !after.length;
    const n = chosen();
    dock.hidden = !n;
    if (n) {
      selectedName.textContent = n.title;
      crumb.replaceChildren(
        ...trail(n.parent).map((p) =>
          el('button', { text: p.title, onclick: () => act(p === root ? 'reset' : 'select', p) }),
        ),
      );
      hide.textContent = 'Hide';
      hide.disabled = visible(n) === settings.visible.filter(Boolean).length;
      solo.textContent =
        settings.only === n.key ? 'In context' : n.indices.length === 1 ? 'Isolate part' : 'Isolate';
      separate.hidden = n.indices.length < 2;
      original.href = n.entry.route;
      original.hidden = n === root || n.id.startsWith('surface:');
    }
  }
  filter.oninput = () => {
    cap = 100;
    draw();
    list.scrollTop = 0;
  };
  filter.onkeydown = (e) => {
    if (e.key === 'Escape') {
      filter.value = '';
      filter.oninput();
    }
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      const node =
        [...list.children].find(
          (row) => clean(nodes.get(row.dataset.node)?.title || '') === clean(toEnglish(filter.value)),
        ) ||
        [...list.children].find((row) => nodes.get(row.dataset.node)?.search.includes(clean(toEnglish(filter.value)))) ||
        list.firstElementChild;
      const b = node?.querySelector('.an-label');
      if (e.key === 'Enter') b?.click();
      else b?.focus();
    }
  };
  list.onclick = (e) => {
    const b = e.target.closest('[data-op]');
    if (!b) return;
    const n = nodes.get(b.closest('.an-row').dataset.node);
    const op = b.dataset.op;
    act(op === 'select' && document.body.dataset.treeClick === 'isolate' ? 'isolate' : op, n);
  };
  list.onkeydown = (e) => {
    const row = e.target.closest('[data-node]');
    if (!row) return;
    const n = nodes.get(row.dataset.node);
    const adjacent = (r) => r?.querySelector('.an-label')?.focus();
    switch (e.key) {
      case 'ArrowUp':
        adjacent(row.previousElementSibling);
        break;
      case 'ArrowDown':
        adjacent(row.nextElementSibling);
        break;
      case 'ArrowRight':
        if (n.children.length) expanded.has(n.id) ? adjacent(row.nextElementSibling) : act('expand', n);
        break;
      case 'ArrowLeft':
        if (expanded.has(n.id)) act('collapse', n);
        else adjacent([...list.children].find((r) => r.dataset.node === n.parent?.id));
        break;
      case 'Home':
        adjacent(list.firstElementChild);
        break;
      case 'End':
        adjacent(list.lastElementChild);
        break;
      default:
        return;
    }
    e.preventDefault();
  };
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.target.matches('input,select,textarea') || document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape') wrapper.classList.remove('tree-open');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        act(e.shiftKey ? 'redo' : 'undo');
      }
    },
    { signal },
  );
  const report = () => ({
    selectedId: chosen()?.id || null,
    isolatedId: keys.get(settings.only)?.id || null,
    hiddenCount: settings.hidden.size,
    hiddenIds: [...settings.hidden].slice(0, 30).map((i) => leaves.get(item.parts[i].key).id),
    expandedIds: [...expanded].slice(-30),
  });
  return {
    write,
    prepare,
    draw,
    handle,
    pick,
    dock,
    report,
    remember,
    selection: () => chosen()?.title || '',
    reset: () => act('reset'),
  };
}
