// Structural checks on the editable GPL study module. No clinical sign-off implied.
// Run after installing the dependencies in app/vendor/regional/source.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root = new URL('../app/vendor/regional/source/', import.meta.url);
const { buildSync } = createRequire(new URL('package.json', root))('esbuild');
const { outputFiles } = buildSync({
  stdin: {
    contents:
      "export {buildAllQuizQuestions} from './src/lib/quizEngine.ts'; export * from './src/data/regionalNerveMaps.ts'; export {getStructureById} from './src/lib/anatomyGraph.ts';",
    resolveDir: fileURLToPath(root),
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
});
const api = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const questions = api.buildAllQuizQuestions(),
  nodes = api.ALL_LESION_NODES;
assert.equal(new Set(questions.map((q) => q.id)).size, questions.length);
assert.equal(new Set(questions.map((q) => q.kind)).size, 4);
assert.equal(new Set(nodes.map((n) => n.id)).size, nodes.length);
const missing = [];
function checkIds(id, refs) {
  for (const ref of refs) if (!api.getStructureById(ref)) missing.push([id, ref]);
}
for (const q of questions) {
  checkIds(q.id, [...(q.markedIds || []), ...q.highlightIds, ...q.targetIds]);
  assert(q.source && q.status === 'draft', q.id);
  if (q.choices) assert.equal(q.choices.filter((opt) => opt.correct).length, 1, q.id);
}
for (const group of api.NERVE_MAP_REGIONS) {
  assert.equal(api.getRegionalLesionById(group.defaultLesionId).region, group.id);
}
for (const node of nodes) {
  checkIds(node.id, [...node.downstreamNerveIds, ...node.directNerveRecordIds, ...(node.extraHighlightIds || [])]);
  assert(node.source && node.status === 'draft', node.id);
}
assert.deepEqual(missing, []);
console.log(
  questions.length,
  'draft questions,',
  nodes.length,
  'draft nerve map entries, all named targets resolved.',
);
