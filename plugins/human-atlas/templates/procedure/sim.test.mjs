// Run node --test. Uses the scan in this folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadScan, createExercise } from './sim.mjs';

const scan = await loadScan((name) => fs.readFileSync(new URL('./assets/scan/' + name, import.meta.url)));
const exercise = createExercise(scan);
const value = (title) => scan.parts.find((p) => p.title === title).value;

test('the scan and the surfaces share one frame', () => {
  const { files } = JSON.parse(fs.readFileSync(new URL('./assets/surfaces/atlas.json', import.meta.url)));
  const kidney = files[0].parts.find((p) => p.name === 'Left kidney'),
    mm = exercise.targetPoint(value('Left kidney'));
  mm.forEach((v, i) => assert(v / 1000 > kidney.min[i] && v / 1000 < kidney.max[i]));
});
test('a line from the back reaches the left kidney', () => {
  const target = value('Left kidney'),
    entry = exercise.skinPoint(target, [0, 0, -1]),
    plan = exercise.plan(entry, target);
  assert(plan.reachesAtMm > 10 && plan.reachesAtMm < plan.lengthMm);
  // The entry lies on the patient, not on the scanner table behind them.
  assert(plan.crossed.filter((c) => c.kind === 'air').reduce((n, c) => n + c.toMm - c.fromMm, 0) < 1);
  assert.equal(exercise.at(plan, plan.reachesAtMm + 0.1).part.title, 'Left kidney');
  // The pieces of the path add up to the whole path.
  const sum = plan.crossed.reduce((n, c) => n + c.toMm - c.fromMm, 0);
  assert(Math.abs(sum - plan.lengthMm) < 1e-6);
});
test('a line from the front to the spine crosses named organs first', () => {
  const target = scan.parts.find((p) => /L2/i.test(p.title)).value,
    plan = exercise.plan(exercise.skinPoint(target, [0, 0, 1]), target);
  assert(plan.namedBefore.length > 0);
});
