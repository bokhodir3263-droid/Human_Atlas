import { el, pageHead } from './ui.js';
import { steadyFetch } from './steady-fetch.mjs';
import { describe, normalize, caution } from './reference-rows.mjs';
const link = (text, href) => el('a', { text, href }),
  outside = (text, href) => el('a', { text, href, target: '_blank', rel: 'noopener noreferrer' });
const div = (cls, ...kids) => el('div', { class: cls }, ...kids);
const label = (text) => el('small', { class: 'ref-kicker', text });
const store = new Map();
export async function local(key) {
  if (!store.has(key))
    store.set(
      key,
      steadyFetch(new URL('../../data/' + key + '.json', import.meta.url))
        .then((r) => {
          if (!r.ok) throw Error('Missing ' + key);
          return r.json();
        })
        .catch((e) => {
          store.delete(key);
          throw e;
        }),
    );
  return store.get(key);
}
function tabs(section) {
  return el(
    'nav',
    { class: 'ref-tabs tabs', 'aria-label': 'Anatomy index' },
    ...[
      ['Reference tables', '#/reference'],
      ['Evidence checks', '#/reference/checks'],
      ['Coverage', '#/reference/gaps'],
    ].map(([text, href], i) => el('a', { text, href, 'aria-current': i === section ? 'page' : null })),
  );
}
const badge = (review, status) => el('span', { class: 'ref-status ' + status, text: review.levels[status] });
const urlFor = (c) => '#/reference/' + c.table + '/' + c.row;
function checkPanel(review, c, full = true) {
  const block = el(
    'article',
    { class: 'claim', id: 'check-' + c.id },
    badge(review, c.status),
    el('h3', { text: c.title }),
    el('p', { text: c.finding }),
  );
  const links = div('ref-links');
  if (c.part) links.append(link('Inspect in 3D ↗', '#/lab/left-foot/' + encodeURIComponent(c.part)));
  if (c.view) links.append(link('Open atlas record ↗', '#/' + c.view));
  if (full && c.table) links.append(link('Source row ' + c.row + ' ↗', urlFor(c)));
  for (const s of c.sources) links.append(outside(s.name + ' ↗', s.url));
  block.append(links);
  return block;
}
function checks(page, parts, review) {
  const list = div('checks-list'),
    filters = div('ref-tabs seg');
  function select(status) {
    const results = review.claims.filter((c) => !status || c.status === status);
    list.replaceChildren(...results.map((c) => checkPanel(review, c)));
    for (const opt of filters.children) opt.setAttribute('aria-pressed', String(opt.value === status));
  }
  for (const s of ['', ...new Set(review.claims.map((c) => c.status))]) {
    const b = el('button', { value: s, text: review.levels[s] || 'All claims', onclick: () => select(s) });
    filters.append(b);
  }
  page.append(
    pageHead(
      'What the evidence supports',
      'Claims about the foot, checked against published work. ' + review.method + ' Checked ' + review.checked + '.',
    ),
    tabs(1),
    filters,
    list,
  );
  select('');
  if (parts[2]) document.getElementById('check-' + parts[2])?.scrollIntoView({ block: 'center' });
}
const groups = {
  AS: 'Anatomical structures',
  CT: 'Cell types',
  FTU: 'Tissue units',
  BGene: 'Candidate gene markers',
  BProtein: 'Candidate protein markers',
  BLipid: 'Candidate lipid markers',
  BProteoform: 'Proteoforms',
  BMetabolites: 'Metabolites',
  REF: 'References from this row',
};
function fieldsFor(table, row, review, meta) {
  const info = describe(table, row),
    main = el('article', { class: 'ref-article' });
  const check = review.claims.find((c) => c.table === meta.id && c.row === row[0]);
  main.append(
    label(meta.name + ' · ' + meta.version + ' · CSV record ' + row[0]),
    el('h2', { text: info.title }),
    badge(review, 'reference'),
  );
  if (check) main.append(checkPanel(review, check, false));
  const links = div(
    'ref-links',
    outside('HuBMAP · CC BY 4.0 ↗', meta.doi),
    outside('Original CSV ↗', meta.raw),
    link('Permalink', '#/reference/' + meta.id + '/' + row[0]),
  );
  main.append(links, el('p', { text: caution }));
  const sections = new Map();
  for (const [key, value] of info.fields) {
    const name = groups[key.split('/')[0]] || (meta.crosswalk ? 'Recorded relationship' : 'Other source fields');
    if (!sections.has(name)) sections.set(name, []);
    const exact = /^[A-Z]+:\d+$/.test(value) && /ID$/.test(key);
    const doi = /^(?:https?:\/\/doi\.org\/)?(10\.\d{4,9}\/[^\s]+)$/i.exec(value);
    const display = exact
      ? link(value, '#/reference/all/' + encodeURIComponent(value))
      : doi
        ? outside(value, 'https://doi.org/' + doi[1])
        : el('span', { text: value });
    sections.get(name).push(el('dt', { text: key || 'Unlabelled' }), el('dd', {}, display));
  }
  for (const [title, items] of sections) main.append(el('h4', { text: title }), el('dl', {}, ...items));
  main.append(
    el(
      'details',
      {},
      el('summary', { text: 'Citation, scope & file digest' }),
      el('p', { text: meta.citation }),
      el('p', { text: meta.description }),
      el('code', { text: 'CSV SHA-256 ' + meta.inputSha256 }),
    ),
  );
  const attached = div('ref-links');
  main.insertBefore(attached, links.nextSibling);
  if (info.ids.length)
    Promise.all(['body-male', 'body-female', 'body-bp3d', 'tissue'].map((n) => local('catalog/' + n)))
      .then(([male, female, bp, tissue]) => {
        const hits = new Set(info.ids),
          matches = [];
        for (const cat of [female, male, bp])
          for (const [key, n] of Object.entries(cat.nodes))
            if (n.m && hits.has(n.o))
              matches.push(
                link(
                  '3D · ' +
                    (cat === bp ? 'BodyParts3D · DBCLS · CC BY-SA 2.1 JP' : cat.sex) +
                    ' · ' +
                    (n.l || key),
                  '#/body/' + cat.sex + '/' + encodeURIComponent(key),
                ),
              );
        for (const t of tissue.items)
          for (const c of t.cells)
            if (hits.has(c.id) && c.inSvg)
              matches.push(
                link(
                  'Diagram · ' + t.organ + ' · ' + (c.label || c.group),
                  '#/tissue/' + t.id + '/' + encodeURIComponent(c.group),
                ),
              );
        if (matches.length)
          attached.append(
            el(
              'details',
              {},
              el('summary', { text: matches.length + ' model or illustration links with matching IDs' }),
              div('ref-links', ...matches),
            ),
          );
      })
      .catch(() => {
        attached.textContent = 'Additional model links unavailable.';
      });
  return main;
}
export async function reader(page, parts, signal) {
  const [catalog, review] = await Promise.all([local('catalog/reference'), local('catalog/evidence')]);
  if (signal.aborted) return;
  if (parts[1] === 'gaps') return gapReader(page, parts, signal, catalog);
  if (parts[1] === 'checks') return checks(page, parts, review);
  const which = catalog.tables.find((t) => t.id === parts[1]),
    all = parts[1] === 'all';
  if (parts[1] && !which && !all) throw Error('Unknown table');
  const table = which || catalog.tables.find((t) => t.id === 'peripheral-nervous-system-organ-crosswalk');
  const search = el('input', {
    type: 'search',
    'aria-label': 'Filter reference rows',
    placeholder: 'Search names or IDs',
    value: all ? parts[2] || '' : '',
  });
  const pick = el(
    'select',
    { 'aria-label': 'Reference table', onchange: (e) => (location.hash = '#/reference/' + e.target.value) },
    el('option', { value: 'all', text: 'All ' + catalog.tableCount + ' tables' }),
  );
  for (const t of catalog.tables)
    pick.append(el('option', { value: t.id, text: t.name + ' · ' + t.rows.toLocaleString() }));
  pick.value = all ? 'all' : table.id;
  const count = el('output'),
    results = div('ref-results'),
    detail = div('ref-detail');
  const layout = div('ref-layout', div('ref-index', count, results), detail);
  page.append(
    pageHead(
      'Anatomy index',
      'Structures, cell types and markers from the HuBMAP Human Reference Atlas ' + catalog.release + ' (CC BY 4.0).',
    ),
    tabs(0),
    div('ref-search', pick, search),
    layout,
  );
  const dataset = all ? catalog.tables : [table];
  const records = [];
  count.textContent = 'Reading tables…';
  for (let i = 0; i < dataset.length; i += 6) {
    const chunk = dataset.slice(i, i + 6);
    const files = await Promise.all(chunk.map((t) => local('reference/' + t.id)));
    if (signal.aborted) return;
    for (const [n, file] of files.entries()) {
      const norm = file.terms.map(normalize);
      for (const row of file.rows) {
        const strings = [];
        for (let k = 2; k < row.length; k += 2) strings.push(norm[row[k]]);
        records.push({ row, file, meta: chunk[n], key: strings.join(' | ') });
      }
    }
  }
  let hits, visible, active;
  function open(record, push) {
    active = record;
    detail.replaceChildren(fieldsFor(record.file, record.row, review, record.meta));
    detail.scrollTop = 0;
    if (push) history.replaceState(null, '', '#/reference/' + record.meta.id + '/' + record.row[0]);
    for (const btn of results.children)
      btn.setAttribute('aria-pressed', String(btn.dataset.key === record.meta.id + '/' + record.row[0]));
    if (push && matchMedia('(max-width:780px)').matches) detail.scrollIntoView({ block: 'start' });
  }
  function extend() {
    results.querySelector('.ref-more')?.remove();
    for (const rec of hits.slice(visible, visible + 45)) {
      const info = describe(rec.file, rec.row);
      const status = review.claims.find((c) => c.row === rec.row[0] && c.table === rec.meta.id)?.status;
      results.append(
        el(
          'button',
          {
            'data-key': rec.meta.id + '/' + rec.row[0],
            'aria-pressed': String(rec === active),
            onclick: () => open(rec, true),
          },
          el('b', { text: info.title }),
          el('small', {
            text:
              (all ? rec.meta.name + ' · ' : '') +
              'Record ' +
              rec.row[0] +
              (status ? ' · ' + review.levels[status] : ''),
          }),
        ),
      );
    }
    visible += 45;
    if (visible < hits.length)
      results.append(el('button', { class: 'ref-more', text: 'Show more records', onclick: extend }));
  }
  function filter(initial) {
    const q = normalize(search.value);
    hits = q ? records.filter((r) => r.key.includes(q)) : records;
    count.textContent = hits.length.toLocaleString() + ' matching records';
    const rowNum = !all && initial && parts[2] ? Number(parts[2]) : null;
    const target = rowNum !== null ? hits.find((r) => r.row[0] === rowNum) : hits[0];
    results.replaceChildren();
    results.scrollTop = 0;
    visible = 0;
    if (target && target !== hits[0]) hits = [target, ...hits.filter((x) => x !== target)];
    extend();
    if (target) open(target, false);
    else
      detail.replaceChildren(
        el('p', {
          text:
            rowNum !== null
              ? 'No such record in this version.'
              : 'No matches. Try a shorter name or another table.',
        }),
      );
  }
  search.oninput = () => filter(false);
  search.onkeydown = (e) => {
    if (e.key === 'Enter' && hits[0]) open(hits[0], true);
  };
  filter(true);
}
async function gapReader(page, parts, signal, catalog) {
  const gaps = await local('catalog/gaps');
  if (signal.aborted) return;
  const category = el(
    'select',
    { 'aria-label': 'Missing connection' },
    ...[
      ['surface', 'Structure without a matching 3D ID'],
      ['drawing', 'Cell without a matching illustration ID'],
      ['identifier', 'Missing or nonstandard ID'],
    ].map(([value, text]) => el('option', { value, text })),
  );
  const pick = el(
    'select',
    { 'aria-label': 'Coverage table' },
    el('option', { value: '', text: 'All anatomy and cell tables' }),
    ...catalog.tables.filter((t) => !t.crosswalk).map((t) => el('option', { value: t.id, text: t.name })),
  );
  const query = el('input', {
    type: 'search',
    'aria-label': 'Filter gaps',
    placeholder: 'Find a name or ID',
  });
  const count = el('output'),
    results = div('ref-results gap-results'),
    caption = el('p');
  page.append(
    pageHead('Where links are missing', 'Structures and cells in the reference tables that no model or drawing here shows.'),
    tabs(2),
    caption,
    div('ref-search', category, pick, query),
    count,
    results,
  );
  function render() {
    const q = normalize(query.value),
      key = category.value,
      t = pick.value ? catalog.tables.find((t) => t.id === pick.value) : catalog;
    caption.textContent =
      (key === 'surface'
        ? t.matchedSurfaceIds +
          ' of ' +
          t.structureIds +
          ' structure IDs match at least one HRA or BodyParts3D surface. Z-Anatomy lacks an equivalent ID map. A structure may appear under a different name.'
        : key === 'drawing'
          ? t.matchedDrawingIds + ' of ' + t.cellIds + ' cell IDs match visible groups in HRA drawings.'
          : 'These fields have an absent ID or do not follow the uppercase prefix and numeric ID pattern. Source labels are preserved.') +
      ' Open a row to inspect its context.';
    const rows = gaps.filter(
      (item) =>
        item.category === key &&
        (!pick.value || item.examples[pick.value]) &&
        (!q || normalize(item.code + ' ' + item.names.join(' ')).includes(q)),
    );
    count.textContent = rows.length.toLocaleString() + ' unmatched entries';
    results.replaceChildren();
    let n = 0;
    function more() {
      results.querySelector('.ref-more')?.remove();
      for (const item of rows.slice(n, n + 50)) {
        const table = pick.value || Object.keys(item.examples)[0],
          row = item.examples[table];
        const term = item.names[0] || item.code;
        results.append(
          el(
            'a',
            { href: '#/reference/' + table + '/' + row },
            el('b', { text: term }),
            el('span', { text: item.code || 'ID unavailable' }),
            el('span', { text: table.replaceAll('-', ' ') + ' · ' + row + ' ↗' }),
          ),
        );
      }
      n += 50;
      if (n < rows.length) results.append(el('button', { class: 'ref-more', text: 'Show more', onclick: more }));
    }
    more();
  }
  query.oninput = pick.onchange = category.onchange = render;
  render();
}
