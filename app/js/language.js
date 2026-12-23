// Shows the interface in another language. The pages are written in English, and this file replaces
// the text on the way to the screen from a plain list in app/lang/. English loads none of it.
// Text that the list does not hold, such as names of small structures and citations, stays as it is.
export const languages = [
  ['en', 'English'],
  ['uz', 'Oʻzbekcha'],
];
const key = 'atlas:language',
  known = (code) => languages.some(([id]) => id === code);

// A link can name the language: app/?lang=uz#/organ/beat. Otherwise the last choice, then the browser.
function pick() {
  const asked = new URLSearchParams(location.search).get('lang');
  let saved;
  try {
    if (known(asked)) localStorage.setItem(key, asked);
    saved = localStorage.getItem(key);
  } catch {}
  return [asked, saved, ...(navigator.languages || []).map((l) => l.slice(0, 2))].find(known) || 'en';
}
export const language = pick();
export function setLanguage(code) {
  try {
    localStorage.setItem(key, code);
  } catch {}
  const url = new URL(location.href);
  url.searchParams.delete('lang');
  // Without storage the address is the only place left to remember the choice.
  let kept;
  try {
    kept = localStorage.getItem(key) === code;
  } catch {}
  if (!kept) url.searchParams.set('lang', code);
  if (url.href === location.href) location.reload();
  else {
    history.replaceState(null, '', url);
    location.reload();
  }
}

const number = /\d(?:[\d.,]*\d)?/g,
  attributes = ['title', 'aria-label', 'aria-description', 'placeholder', 'alt', 'data-goes'];

// The same word with any of the apostrophes people type, or none.
export const plain = (s) => s.toLowerCase().replace(/[ʻʼ‘’'`]/g, '').trim();

export function translator(list) {
  const exact = new Map(),
    lower = new Map(),
    patterns = [];
  for (const line of list.split('\n')) {
    const at = line.indexOf(' => ');
    if (at < 0 || line[0] === '#') continue;
    const from = line.slice(0, at).trim(),
      to = line.slice(at + 4).trim();
    // A fixed number next to a changing one needs a pattern, because the plain lookup blanks every number.
    if (from.includes('{*}') || (from.includes('{n}') && /\d/.test(from))) {
      const parts = from.split(/(\{\*\}|\{n\})/).map((p) => (p === '{*}' ? '(.+?)' : p === '{n}' ? '(' + number.source + ')' : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      patterns.push({ find: new RegExp('^' + parts.join('') + '$'), kinds: from.match(/\{\*\}|\{n\}/g), to });
    } else {
      exact.set(from, to);
      if (!lower.has(from.toLowerCase())) lower.set(from.toLowerCase(), to);
    }
  }
  const fill = (to, values) => {
    let i = 0;
    return to.replace(/\{\*\}|\{n\}/g, () => values[i++] ?? '');
  };
  const cased = (from, to) => (/^\p{Lu}/u.test(from) ? to[0].toUpperCase() + to.slice(1) : /^\p{Ll}/u.test(from) ? to[0].toLowerCase() + to.slice(1) : to);
  function whole(text) {
    if (exact.has(text)) return exact.get(text);
    const values = text.match(number);
    if (values) {
      const to = exact.get(text.replace(number, '{n}'));
      if (to) return fill(to, values);
    }
    const loose = lower.get(text.toLowerCase());
    return loose && cased(text, loose);
  }
  function one(text, depth) {
    const found = whole(text);
    if (found) return found;
    if (text.includes(' · ')) {
      const parts = text.split(' · '),
        done = parts.map((p) => one(p, depth));
      return done.some(Boolean) ? parts.map((p, i) => done[i] || p).join(' · ') : null;
    }
    if (depth < 2)
      for (const { find, kinds, to } of patterns) {
        const m = text.match(find);
        if (m) return fill(to, m.slice(1).map((v, i) => (kinds[i] === '{*}' ? one(v, depth + 1) || v : v)));
      }
    return null;
  }
  const cache = new Map();
  const back = new Map();
  for (const [from, to] of exact) if (!/[{}]/.test(from) && from.split(' ').length < 5 && !back.has(plain(to))) back.set(plain(to), from);
  // Search runs on English names, so a word typed in the other language is looked up first.
  const english = (typed) => {
    const q = plain(typed);
    if (q.length < 3) return typed;
    return back.get(q) || back.get([...back.keys()].filter((k) => k.startsWith(q)).sort((a, b) => a.length - b.length)[0]) || typed;
  };
  const translate = (text) => {
    const core = text.replace(/\s+/g, ' ').trim();
    if (!/\p{L}{2}/u.test(core)) return null;
    let to = cache.get(core);
    if (to === undefined) {
      if (cache.size > 20000) cache.clear();
      cache.set(core, (to = one(core, 0)));
    }
    return to && text.match(/^\s*/)[0] + to + text.match(/\s*$/)[0];
  };
  return Object.assign(translate, { english });
}

// Translate a document now and whenever it changes. Observers run before the next paint.
export function watch(doc, translate) {
  const shown = new WeakMap(),
    skip = 'script,style,code,pre,kbd,textarea,[translate="no"],[contenteditable="true"]';
  function text(node) {
    const now = node.data;
    if (shown.get(node) === now || !node.parentElement || node.parentElement.closest(skip)) return;
    const to = translate(now);
    if (!to || to === now) return;
    // An option without a value reports its text, so keep the English one as the value.
    if (node.parentElement.localName === 'option' && !node.parentElement.hasAttribute('value')) node.parentElement.setAttribute('value', now.trim());
    shown.set(node, to);
    node.data = to;
  }
  function attribute(e, name) {
    const now = e.getAttribute(name),
      seen = shown.get(e);
    if (!now || seen?.[name] === now || e.closest('[translate="no"]')) return;
    const to = translate(now);
    if (!to || to === now) return;
    shown.set(e, { ...seen, [name]: to });
    e.setAttribute(name, to);
  }
  function tree(root) {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1) return;
    const walk = doc.createTreeWalker(root, 5);
    for (let n = root; n; n = walk.nextNode()) {
      if (n.nodeType === 3) text(n);
      else for (const a of attributes) if (n.hasAttribute(a)) attribute(n, a);
    }
  }
  tree(doc.documentElement);
  new (doc.defaultView || window).MutationObserver((changes) => {
    for (const c of changes) {
      if (c.type === 'characterData') text(c.target);
      else if (c.type === 'attributes') attribute(c.target, c.attributeName);
      else for (const n of c.addedNodes) tree(n);
    }
  }).observe(doc.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attributes });
}

let ready, now;
// For words drawn on a canvas, which the page cannot replace on its own
export const say = (text) => now?.(text) || text;
export const toEnglish = (typed) => (now ? now.english(typed) : typed);
// The regional viewer is a page of its own inside a frame and gets the same treatment.
export async function translateFrame(frame) {
  const translate = await ready;
  if (translate && frame.contentDocument) watch(frame.contentDocument, translate);
}
if (language !== 'en') {
  document.documentElement.lang = language;
  ready = fetch(new URL('../lang/' + language + '.txt', import.meta.url))
    .then((r) => (r.ok ? r.text() : Promise.reject(Error(r.status))))
    .then((list) => {
      const translate = (now = translator(list));
      watch(document, translate);
      return translate;
    })
    .catch((e) => {
      document.documentElement.lang = 'en';
      console.warn('The ' + language + ' texts could not be loaded.', e);
    });
}
