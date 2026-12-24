// Writes research/organ-page-statements.md: every sentence on the organ pages that rests on a paper, with its source.
// Usage: node pipeline/write-statements.mjs            --check only compares
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { organs, allViews } from '../app/js/explore-data.mjs';
import { papers, pageFacts, abstractOnly } from '../app/js/explore-facts.mjs';

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'research', 'organ-page-statements.md');
const link = (k) => `[${papers[k][0]}](${papers[k][1].startsWith('http') ? papers[k][1] : 'https://doi.org/' + papers[k][1]})${abstractOnly.includes(k) ? ' (abstract)' : ''}`;
const lines = [
  '# What the organ pages state',
  '',
  'Generated from [explore-facts.mjs](../app/js/explore-facts.mjs) by [write-statements.mjs](../pipeline/write-statements.mjs). Each sentence was compared with the wording of its source on 2026-12-24 by an AI assistant. No expert has signed these pages. Where only the abstract of a paper could be read, the source says so. How the sources were chosen is described in [organ pages](organ-pages.md).',
];
for (const [id, organ] of Object.entries(organs)) {
  const seen = new Map();
  for (const v of allViews.filter((x) => x.organ === id))
    for (const [text, source] of pageFacts(v)) seen.set(text, { source, views: [...(seen.get(text)?.views || []), v.title] });
  if (!seen.size) continue;
  lines.push('', '## ' + organ.title, '', '| Statement | Source | Shown in |', '|---|---|---|');
  for (const [text, { source, views }] of seen) lines.push(`| ${text.replaceAll('|', '\\|')} | ${[source].flat().map(link).join(', ')} | ${views.length > 3 ? views.length + ' views' : views.join(', ')} |`);
}
const text = lines.join('\n') + '\n';
if (process.argv.includes('--check')) {
  if (fs.readFileSync(file, 'utf8') !== text) throw Error('Run node pipeline/write-statements.mjs');
} else fs.writeFileSync(file, text);
console.log(lines.filter((l) => l.startsWith('| ') && !l.startsWith('| Statement')).length + ' statements');
