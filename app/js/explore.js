// The page of one organ: five parts, the views of each, and everything about them in one place.
// A view is either drawn here or is an existing page of the atlas shown inside this one, without its navigation.
import { el, evidence } from './ui.js';
import { icon } from './icons.js';
import { setPageLink } from './navigation.js';
import { parts, organs, credits, resolve, viewKey } from './explore-data.mjs';
import { catalog } from './explore-load.js';
import { useDialog } from './explore-share.js';
import { reviewNote } from './reviews.js';
import { studyList } from './cite.js';

export const embedded = new URLSearchParams(location.search).has('embed');
const readers = {
  case: () => import('./case-view.js').then((m) => m.caseView),
  twin: () => import('./case-view.js').then((m) => m.twinView),
  live: () => import('./live-volume.js').then((m) => m.liveView),
  effort: () => import('./heart-effort.js').then((m) => m.effortView),
  rhythm: () => import('./rhythm.js').then((m) => m.rhythmView),
  walk: () => import('./walk-signals.js').then((m) => m.walkView),
  ears: () => import('./ear-gallery.js').then((m) => m.earsView),
  bend: () => import('./spine-bend.js').then((m) => m.bendView),
  gaze: () => import('./eye-gaze.js').then((m) => m.gazeView),
  findings: () => import('./findings.js').then((m) => m.findingsView),
  tones: () => import('./tone-map.js').then((m) => m.tonesView),
  quiz: () => import('./practise.js').then((m) => m.practiseView),
};

const insideAddress = (route) => './?embed=1#/' + route;
function inside(route, title) {
  const frame = el('iframe', { src: insideAddress(route), title, loading: 'eager', allow: 'fullscreen' });
  return frame;
}

// One rung after another, each opened beside the list
function ladder(root, { organ, view, settings, signal, changed, facts, draw }) {
  const list = el('ol', { class: 'ex-steps' }),
    stand = el('div'),
    box = el('div', { class: 'ex-ladder' }, list, stand);
  root.replaceChildren(box);
  let at = -1,
    own;
  const views = organs[organ].views;
  const open = async (i, tell = true) => {
    if (i === at) return;
    at = i;
    own?.abort();
    own = new AbortController();
    signal.addEventListener('abort', () => own.abort(), { once: true });
    for (const [k, b] of [...list.querySelectorAll('button')].entries())
      if (k === i) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    stand.replaceChildren();
    facts.replaceChildren();
    if (tell) changed({ step: i + 1 });
    const s = view.steps[i],
      v = s.view && views.find((x) => x.id === s.view);
    if (v && v.kind !== 'page') {
      stand.append(el('p', { class: 'ex-wait', text: 'Loading…' }));
      await draw(stand, v, {}, own.signal, () => {});
    } else stand.append(inside(s.route || v.route, s.title));
  };
  view.steps.forEach((s, i) => {
    const next = view.steps[i + 1],
      times = next && s.metres / next.metres;
    list.append(
      el(
        'li',
        {},
        el('button', { type: 'button', onclick: () => open(i) }, el('em', { text: s.size }), el('b', { text: s.title }), el('small', { text: s.note })),
        times > 1.5 ? el('div', { class: 'down', text: (times >= 1000 ? Math.round(times / 1000) * 1000 : times >= 10 ? Math.round(times / 10) * 10 : Math.round(times)).toLocaleString('en-US') + ' × smaller' }) : null,
      ),
    );
  });
  return open(Math.max(0, Math.min(view.steps.length - 1, (+settings.step || 1) - 1)), false).then(() => ({ report: () => ({ step: at + 1, title: view.steps[at].title }), set: (n) => n.step && open(n.step - 1) }));
}

export async function explore(page, segments, signal, ctx) {
  const query = location.hash.split('?')[1] || '',
    { organ, part, view, settings } = resolve(segments.slice(1), query),
    o = organs[organ],
    base = '#/explore/';
  const here = base + viewKey(organ, view);
  setPageLink('explore-' + organ, here + (query ? '?' + query : ''));
  document.title = [view.title, o.title, 'Human Atlas'].join(' · ');

  const tabs = el('nav', { class: 'seg ex-parts-tabs', 'aria-label': 'Parts of this page' });
  for (const p of parts) {
    const first = o.views.find((v) => v.part === p.id);
    tabs.append(el('a', { href: base + viewKey(organ, first), title: p.note, 'data-part': p.id, 'aria-current': p.id === part ? 'page' : null }, icon(p.glyph), p.title));
  }
  const inPart = o.views.filter((v) => v.part === part);
  const link = (v) => el('a', { href: base + viewKey(organ, v), 'data-view': v.id, 'aria-current': v === view ? 'page' : null }, el('b', { text: v.title }));
  const use = el('button', { type: 'button', class: 'btn small ex-use', onclick: () => useDialog({ organ, view, address: location.hash }) }, icon('link'), 'Use this view');
  const head = el('div', { class: 'work-head' }, el('div', {}, el('h1', { text: o.title }), el('p', { text: view.title })), tabs, use);
  const chips = el('nav', { class: 'ex-chips', 'aria-label': 'Views' }, ...inPart.map(link));
  const body = el('div', { class: 'ex-body' });
  const facts = el('div', { class: 'ex-facts' });
  const about = el('p', { class: 'ex-about', text: view.about });
  const sources = (view.credit || []).map((id) => credits[id]);
  const credit = sources.length
    ? el('p', { class: 'ex-credit' }, ...sources.flatMap(([name, license, url]) => [el('a', { href: url, target: '_blank', rel: 'noopener', text: name }), ' · ' + license]))
    : null;
  const side = el(
    'aside',
    { class: 'page-side ex-side', 'aria-label': view.title },
    el('h2', { text: parts.find((p) => p.id === part).title }),
    el('nav', { class: 'pages', 'aria-label': 'Views' }, ...inPart.map(link)),
    about,
    view.gap ? el('p', { class: 'quiet', text: view.gap }) : null,
    credit,
    facts,
  );
  const work = el('div', { class: 'work ex-page', 'data-organ': organ, 'data-kind': view.kind }, head, chips, body);
  if (embedded)
    work.append(
      el(
        'div',
        { class: 'ex-source' },
        el('span', { text: sources.map(([n, l]) => n + ' · ' + l).join(' · ') || view.title }),
        el('a', { href: new URL('./' + location.hash, location.href.split('?')[0]).href, target: '_blank', rel: 'noopener', text: 'Open in Human Atlas' }),
      ),
    );
  page.replaceChildren(work, side);
  const found = studyList(viewKey(organ, view));
  if (found) side.append(found);
  reviewNote(viewKey(organ, view), view.title).then((note) => signal.aborted || side.append(note));

  // The address always names what is on screen, so it can be saved, shared or put in a lesson.
  let writing = 0;
  function changed(next, again) {
    clearTimeout(writing);
    const write = () => {
      if (signal.aborted) return;
      const q = new URLSearchParams(next).toString(),
        to = here + (q ? '?' + q : '');
      history.replaceState(history.state, '', to);
      setPageLink('explore-' + organ, to);
      if (again) ctx.route();
    };
    if (again) write();
    else writing = setTimeout(write, 250);
  }
  async function draw(root, v, set, sig, tell) {
    if (v.kind === 'page') {
      root.replaceChildren(inside(v.route, v.title));
      return { report: () => ({ page: v.route }) };
    }
    if (v.kind === 'gap') {
      root.replaceChildren(el('div', { class: 'ex-gap' }, el('h2', { text: v.title }), el('p', { text: v.about })));
      return { report: () => ({ empty: true }) };
    }
    if (v.kind === 'ladder') return ladder(root, { organ, view: v, settings: set, signal: sig, changed: tell, facts, draw });
    const show = await readers[v.kind]();
    sig.throwIfAborted();
    root.replaceChildren();
    return show(root, { view: v, organ, settings: set, signal: sig, facts, changed: tell });
  }
  body.append(el('p', { class: 'ex-wait', role: 'status', text: 'Loading…' }));
  const theme = () => {
    for (const f of body.querySelectorAll('iframe')) if (f.contentDocument?.body) f.contentDocument.body.dataset.theme = document.body.dataset.theme;
  };
  document.addEventListener('atlas-theme', theme, { signal });
  const control = await draw(body, view, settings, signal, changed);
  signal.throwIfAborted();
  // The same handle serves the agent plugin and the tests.
  return (next) => {
    // The plugin only asks what is shown. A view of its own takes the settings of its address.
    if (next && !next.action && control?.set) control.set(next);
    if (next?.action && next.action !== 'state') throw Error('An organ page has no such control. Open another page or a model.');
    return { organ, part, view: view.id, title: view.title, ...control?.report?.(), id: 'page:' + viewKey(organ, view), page: true, ready: true, route: location.hash };
  };
}
export { catalog, evidence };
