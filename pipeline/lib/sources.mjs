// Helpers to read upstream metadata without altering its meaning.
import fs from 'node:fs';

// OBO flat file -> Map(id -> { name, def, refs[] }) for the ids requested.
export function readObo(file, wantedIds) {
  const want = new Set(wantedIds);
  const out = new Map();
  const text = fs.readFileSync(file, 'utf8');
  for (const stanza of text.split(/\n\n(?=\[)/)) {
    if (!stanza.startsWith('[Term]')) continue;
    const idm = stanza.match(/^id: (\S+)$/m);
    if (!idm || !want.has(idm[1])) continue;
    const term = { name: (stanza.match(/^name: (.*)$/m) || [])[1] || '' };
    const d = stanza.match(/^def: "((?:[^"\\]|\\.)*)"\s*\[(.*)\]\s*(?:\{.*\})?$/m);
    if (d) {
      term.def = d[1].replace(/\\"/g, '"').replace(/\\n/g, ' ').replace(/\\(.)/g, '$1').trim();
      term.refs = d[2]
        .split(/,\s*(?![^"]*"\s*(?:,|$))/)
        .map((s) => s.trim().replace(/\s+"[^"]*"$/, '').replace(/\\:/g, ':'))
        .filter(Boolean);
    }
    if (/^is_obsolete: true$/m.test(stanza)) term.obsolete = true;
    // exact synonyms only: the ontology's own statement that the two names mean the same thing
    const syn = [...stanza.matchAll(/^synonym: "((?:[^"\\]|\\.)*)" EXACT\b/gm)].map((m) => m[1].replace(/\\(.)/g, '$1').trim()).filter((s) => s && s.toLowerCase() !== term.name.toLowerCase());
    if (syn.length) term.syn = [...new Set(syn)];
    out.set(idm[1], term);
  }
  return out;
}

export const stripMd = (s) =>
  s
    .replace(/\[([^\]]*)\]\(([^)]*)\)/g, '$1')
    .replace(/\*\*?|\*/g, '')
    .replace(/&ouml;/g, 'ö')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

// Uberon's own cross-references to FMA: Map("FMA:7203" -> ["UBERON:0002113", ...]).
// A cross-reference says the two terms are about the same structure; it is not a statement
// of exact equivalence, so callers must keep the two ids apart and say where the text is from.
export function readFmaXrefs(file) {
  const out = new Map();
  for (const stanza of fs.readFileSync(file, 'utf8').split(/\n\n(?=\[)/)) {
    if (!stanza.startsWith('[Term]') || /^is_obsolete: true$/m.test(stanza)) continue;
    const id = (stanza.match(/^id: (UBERON:\d+)$/m) || [])[1];
    if (!id) continue;
    for (const m of stanza.matchAll(/^xref: (FMA:\d+)\b/gm)) {
      if (!out.has(m[1])) out.set(m[1], []);
      out.get(m[1]).push(id);
    }
  }
  return out;
}
