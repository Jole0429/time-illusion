import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PresentationClock } from '../.test-build/ui/PresentationClock.js';
import { GameState } from '../.test-build/core/GameState.js';
import { Algorithm, mulberry32 } from '../.test-build/core/Algorithm.js';

test('提示冻结只排除阅读时间；关闭后沿用原有 8 秒判题边界', () => {
  let wall = 1000;
  const clock = new PresentationClock(() => wall);
  const game = new GameState();
  const cards = [{ id: 'a', year: 1700 }, { id: 'b', year: 1900 }];
  game.start(new Algorithm(cards, mulberry32(4)), 'classic', 0, clock.now());

  wall = 7000;
  clock.pause();
  assert.equal(game.tick(clock.now()), null);
  assert.equal(game.timer, 2);
  wall += 60_000;
  clock.pause();
  assert.equal(clock.paused, true);
  assert.equal(clock.now(), 7000);
  clock.resume();
  clock.resume();
  assert.equal(clock.paused, false);
  assert.equal(clock.now(), 7000);
  wall += 1999;
  assert.equal(game.tick(clock.now()), null);
  wall++;
  assert.equal(game.tick(clock.now()).choice, 'timeout');
});
