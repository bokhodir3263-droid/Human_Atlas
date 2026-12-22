// Run node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chartPoints, listScenes, stepText, valueText } from './player.mjs';

const read = (f) => JSON.parse(fs.readFileSync(new URL('./assets/' + f, import.meta.url))),
  manifest = read('models/atlas.json'),
  signals = read('signals.json');

test('every model has its files and a credit', () => {
  const scenes = listScenes(manifest);
  assert(scenes.length > 0);
  for (const s of scenes) {
    assert(s.title && s.source.credit && s.source.license.name);
    for (const f of s.files) assert(fs.existsSync(new URL('./assets/models/' + f.file, import.meta.url)));
  }
});
test('each recorded value belongs to one frame of the movement', () => {
  for (const s of listScenes(manifest).filter((s) => s.kind === 'movement'))
    for (const series of signals[s.id].series) {
      assert.equal(series.values.length, s.steps);
      assert(series.method, 'The page can say how the value was obtained');
    }
});
test('texts keep the unit and say when a value is missing', () => {
  const angle = { unit: '°', values: [16.104908, null, 0.012] };
  assert.equal(valueText(angle, 0), '16.1°');
  assert.equal(valueText(angle, 1), 'No value here');
  assert.equal(valueText({ unit: 'N', values: [803.4] }, 0), '803 N');
  assert.equal(chartPoints([0, null, 2]), '0.00,38.00 100.00,2.00');
  assert.equal(stepText({ kind: 'movement', steps: 114, files: [{ animation: { seconds: 1.13 } }] }, 10), '0.10 s, frame 10');
});
