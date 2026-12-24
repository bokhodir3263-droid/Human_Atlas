import { pageFacts } from './explore-facts.mjs';

// A review counts only for the text it was given for, facts and their sources included.
// This short fingerprint changes with every edit.
export function fingerprint(view) {
  const text = JSON.stringify([view.title, view.about, view.gap || '', view.kind, view.subject || view.route || '', (view.steps || []).map((s) => [s.size, s.title, s.note]), pageFacts(view)]);
  let a = 0xdeadbeef,
    b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0');
}
