// List the app's modules and start-up catalogs in app/index.html so that the browser
// requests them together instead of discovering them one import at a time.
// The app still runs from plain source files. Rerun after adding or removing an import.
//
// Usage: node pipeline/write-preloads.mjs [--check]
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../app/', import.meta.url));
const page = path.join(app, 'index.html');
const html = readFileSync(page, 'utf8');
const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);

function resolve(spec, from) {
  if (spec.startsWith('.')) return path.join(path.dirname(from), spec);
  const prefix = Object.keys(imports).find((k) => spec === k || (k.endsWith('/') && spec.startsWith(k)));
  if (!prefix) throw Error('Unknown import ' + spec + ' in ' + from);
  return path.join(app, imports[prefix], spec.slice(prefix.length));
}
export function graph(entry, seen = new Set()) {
  const file = path.join(app, entry);
  const visit = (f) => {
    if (seen.has(f)) return;
    seen.add(f);
    const text = readFileSync(f, 'utf8');
    for (const [, spec] of text.matchAll(/^(?:import|export)\b[^;]*?\bfrom\s*['"]([^'"]+)['"]/gm))
      visit(resolve(spec, f));
  };
  visit(file);
  return [...seen].map((f) => path.relative(app, f));
}
const base = graph('js/main.js');
const organ = graph('js/organ.js').filter((f) => !base.includes(f));
const explore = graph('js/explore.js').filter((f) => !base.includes(f));
const catalog = (names) => names.map((n) => '../data/catalog/' + n + '.json');
const start = catalog(['organs', 'terms', 'tissue', 'molecules', 'cells', 'molecule-files', 'detail', 'field', 'regional', 'scans', 'markers', 'journey', 'organ-scans']);
const { studyCatalogs } = await import('../app/js/organ-index.mjs');
const viewer = [
  ...catalog([...studyCatalogs, 'interiors', 'body-female', 'body-male', 'body-bp3d']),
  '../research/sources.json',
  'vendor/regional/source/src/data/generated/body-manifest.json',
];
const block = [
  '<!-- preloads: written by pipeline/write-preloads.mjs -->',
  ...base.map((f) => `<link rel="modulepreload" href="${f}">`),
  ...start.map((f) => `<link rel="preload" as="fetch" crossorigin href="${f}">`),
  `<script>
    // The default view and every organ link share one more set of files.
    if (!location.hash || location.hash.startsWith('#/organ'))
      for (const [rel, list] of [['modulepreload', ${JSON.stringify(organ)}], ['preload', ${JSON.stringify(viewer)}]])
        for (const href of list) {
          const link = Object.assign(document.createElement('link'), { rel });
          if (rel === 'preload') Object.assign(link, { as: 'fetch', crossOrigin: 'anonymous' });
          link.href = href;
          document.head.append(link);
        }
    // The organ pages have their own set.
    if (location.hash.startsWith('#/explore'))
      for (const href of ${JSON.stringify(explore)}) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href }));
  </script>`,
  '<!-- /preloads -->',
].join('\n  ');
const marked = /<!-- preloads:[\s\S]*?<!-- \/preloads -->/;
const next = marked.test(html) ? html.replace(marked, () => block) : html.replace('</head>', () => '  ' + block + '\n</head>');
if (process.argv.includes('--check')) {
  if (next !== html) {
    console.error('app/index.html preloads are out of date. Run node pipeline/write-preloads.mjs');
    process.exit(1);
  }
  console.log('Preloads match ' + (base.length + organ.length) + ' modules');
} else {
  writeFileSync(page, next);
  console.log(base.length + ' start modules, ' + organ.length + ' organ modules, ' + explore.length + ' modules of the organ pages');
}
