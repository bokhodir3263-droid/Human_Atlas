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
export function treeController({ items, item, settings, params, container, refresh, wrapper, signal, onZoom, onSave, links }) {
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
  // What is on screen, in words and as a bar, with the two commands that change all of it.
  const whole = item.parts.length;
  const meter = el('i');
  const showAll = el('button', { text: 'Show all', onclick: () => act('showall') });
  const hideAll = el('button', { text: 'Hide all', onclick: () => act('hideall') });
  const tools = el('div', { class: 'an-search' }, el('label', { html: glyph('search') }, filter), fold);
  const state = el(
    'div',
    { class: 'an-state' },
    el('div', { class: 'an-count' }, count, undo, redo),
    el('div', { class: 'an-meter', 'aria-hidden': 'true' }, meter),
    el('div', { class: 'an-both' }, showAll, hideAll),
  );
  state.hidden = whole < 2;
  container.append(tools, state, toast, list);
  // The same state under the title of the model. It is there only while something is left out.
  const chipText = el('span', { role: 'status' });
  const chip = el(
    'div',
    { class: 'org-state', hidden: true },
    chipText,
    el('button', { text: 'Show all', onclick: () => act('showall') }),
  );
  const empty = el(
    'div',
    { class: 'org-empty', hidden: true },
    el('strong', { text: 'Nothing is shown' }),
    el('button', { text: 'Show all', onclick: () => act('showall') }),
  );

  // The picked part: its name, whether it is shown, and what happens to everything around it.
  // Each pair of buttons shows the present state, so nothing has to be tried out to be understood.
  const dock = el('section', { class: 'an-selection', 'aria-label': 'Picked part', hidden: true });
  const crumb = el('div', { class: 'an-crumb' });
  const selectedName = el('strong');
  const facts = el('p', { class: 'an-facts' });
  const dismiss = tool('Clear selection', 'close', () => act('clear'));
  const pair = (name, ...options) => {
    const buttons = options.map(([text, op]) => el('button', { text, 'data-do': op, onclick: () => act(op, chosen()) }));
    return { row: el('div', { class: 'an-pair', role: 'group', 'aria-label': name }, el('span', { text: name }), el('div', {}, ...buttons)), buttons };
  };
  const own = pair('This part', ['Shown', 'show'], ['Hidden', 'hide']);
  const rest = pair('Everything else', ['Faded', 'context'], ['Hidden', 'isolate']);
  const doing = (text, key, onclick, title) => el('button', { title, onclick }, el('span', { class: 'glyph', html: glyph(key) }), el('span', { text }));
  const zoomIn = doing('Zoom to it', 'zoom', () => onZoom?.(chosen().indices));
  const separate = doing('Separate parts', 'separate', () => act('separate', chosen()));
  const save = doing('Save this part', 'download', () => onSave?.(chosen()), 'Save it as a 3D file (GLB) on your computer');
  const elsewhere = el('div');
  const other = el('details', { class: 'an-elsewhere' }, el('summary', {}, 'See it on other pages'), elsewhere);
  dock.append(
    crumb,
    el('div', { class: 'an-summary' }, el('i'), selectedName, dismiss),
    facts,
    own.row,
    rest.row,
    el('div', { class: 'an-actions' }, zoomIn, separate, save),
    other,
  );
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
    // A picked part that is hidden must not fade everything else.
    settings.active = new Set((chosen()?.indices || []).filter((i) => settings.visible[i]));
    if (settings.visible.filter(Boolean).length < 2) settings.spread = 0;
  }
  const visible = (n) => n.indices.reduce((sum, i) => sum + Number(settings.visible[i]), 0);
  const shown = () => settings.visible.reduce((sum, v) => sum + Number(v), 0);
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
      case 'showall':
        // The cut and the pick stay. Parts that were pulled apart alone go back together.
        if (settings.only) settings.spread = 0;
        settings.only = '';
        settings.hidden.clear();
        break;
      case 'hideall':
        Object.assign(settings, { selected: '', only: '', spread: 0 });
        for (let i = 0; i < whole; i++) settings.hidden.add(i);
        refit = false;
        break;
      case 'clear':
        settings.selected = '';
        refit = false;
        break;
      case 'context':
        settings.only = '';
        settings.spread = 0;
        // Everything around it was switched off one by one: bring it back.
        if (n && visible(n) === shown()) for (let i = 0; i < whole; i++) settings.hidden.delete(i);
        break;
      case 'hide':
        for (const i of n.indices) settings.hidden.add(i);
        refit = false;
        break;
      case 'show':
      case 'select':
        if (!visible(n) || action === 'show') {
          // Adding a part to “only this” keeps the first one and adds the second. Nothing else appears.
          const scope = keys.get(settings.only);
          if (scope && !trail(n).includes(scope)) {
            const keep = new Set(scope.indices);
            for (let i = 0; i < whole; i++) if (!keep.has(i)) settings.hidden.add(i);
            settings.only = '';
            settings.spread = 0;
          }
          for (const i of n.indices) settings.hidden.delete(i);
        } else refit = false;
        if (action === 'select') {
          settings.selected = n.key;
          reveal(n);
        }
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
    // An agent that hides the last part most likely made a mistake. A person can see it and undo it.
    if (action === 'hide' && visible(n) && visible(n) === shown())
      throw Error('That would hide the last visible surface. Use showall or show another part first.');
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
      const checked = !on ? 'false' : num === total ? 'true' : 'mixed';
      html.push(
        '<div class="an-row" role="treeitem" aria-level="' +
          (depth + 1) +
          '" aria-selected="' +
          active +
          '" aria-checked="' +
          checked +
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
          (whole > 1
            ? '<button class="an-check" role="checkbox" data-op="' +
              (checked === 'true' ? 'hide' : 'show') +
              '" aria-checked="' +
              checked +
              '" title="' +
              (checked === 'true' ? 'Shown. Click to hide' : on ? 'Partly shown. Click to show all of it' : 'Hidden. Click to show') +
              '" aria-label="Show ' +
              name +
              '"><i>' +
              (on ? glyph(checked === 'true' ? 'selected' : 'minus') : '') +
              '</i></button>'
            : '') +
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
            ? '<small>' + (on && num < total ? fmt(num) + ' / ' : '') + fmt(total) + '</small>'
            : edge
              ? '<small aria-label="Partial at scan boundary">edge</small>'
              : '') +
          '</button>' +
          (whole > 1
            ? '<button class="an-only" data-op="' +
              (soloed ? 'showall' : 'isolate') +
              '" title="' +
              (soloed ? 'Show everything again' : 'Show this and hide everything else') +
              '" aria-pressed="' +
              soloed +
              '" aria-label="Show only ' +
              name +
              '">Only</button>'
            : '') +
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
    const now = shown();
    count.textContent = now === whole ? 'All ' + fmt(whole) + ' parts shown' : now ? fmt(now) + ' of ' + fmt(whole) + ' parts shown' : 'Nothing is shown';
    meter.style.width = (100 * now) / whole + '%';
    state.classList.toggle('some', now < whole);
    showAll.disabled = now === whole;
    hideAll.disabled = !now;
    const only = keys.get(settings.only);
    chip.hidden = now === whole || !now;
    empty.hidden = !!now;
    chipText.textContent = only && now === only.indices.length ? 'Only ' + only.title : count.textContent;
    undo.disabled = !before.length;
    redo.disabled = !after.length;
    const n = chosen();
    dock.hidden = !n;
    wrapper.classList.toggle('picked', !!n);
    if (n) {
      const num = visible(n),
        total = n.indices.length;
      selectedName.textContent = n.title;
      dock.style.setProperty('--tone', partColor(item, n.indices[0]));
      crumb.replaceChildren(
        ...trail(n.parent).map((p) =>
          el('button', { text: p.title, onclick: () => act(p === root ? 'clear' : 'select', p) }),
        ),
      );
      crumb.hidden = !crumb.childElementCount;
      facts.textContent = total === 1 ? (num ? 'One part · shown' : 'One part · hidden') : num === total ? fmt(total) + ' parts · all shown' : num ? fmt(num) + ' of ' + fmt(total) + ' parts shown' : fmt(total) + ' parts · all hidden';
      const press = ({ buttons }, ...on) => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(!!on[i])));
      press(own, num === total, !num);
      press(rest, num < now, num === now && now > 0);
      own.row.hidden = whole < 2;
      rest.row.hidden = whole < 2 || n === root || total === whole;
      zoomIn.disabled = !num;
      separate.disabled = num < 2;
      separate.hidden = total < 2;
      const more = links?.(n) || [];
      other.hidden = !more.length;
      if (elsewhere.dataset.of !== n.id) other.open = false;
      elsewhere.dataset.of = n.id;
      elsewhere.replaceChildren(...more);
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
    chip,
    empty,
    shown,
    write,
    prepare,
    draw,
    handle,
    pick,
    dock,
    report,
    remember,
    // The largest branch with one of these names, so a list of organs only offers what this model has.
    find: (pattern) => [...nodes.values()].filter((n) => pattern.test(n.title)).sort((a, b) => b.indices.length - a.indices.length)[0],
    // Pick a branch and bring it closer.
    go(n) {
      act('select', n);
      onZoom?.(n.indices);
    },
    selection: () => chosen()?.title || '',
    reset: () => act('reset'),
  };
}
