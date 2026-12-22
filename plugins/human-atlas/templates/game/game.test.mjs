// Run node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from './game.mjs';

test('a piece fits only near its own place', () => {
  let clock = 0;
  const game = createGame([{ id: 'liver' }, { id: 'heart' }], { now: () => clock });
  assert.equal(game.place('liver', [0.2, 0, 0]).fits, false);
  clock = 4000;
  assert.deepEqual(game.place('liver', [0.003, 0.004, 0]), { fits: true, errorMm: 5 });
  game.place('heart', [0, 0, 0]);
  assert.deepEqual(game.result(), { placed: 2, total: 2, misses: 1, meanErrorMm: 2.5, seconds: 4, finished: true });
  assert.throws(() => game.place('tail', [0, 0, 0]));
});
