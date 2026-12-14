import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyLevelProgress,
  formatClearDuration,
  recordInkLevelCompletion,
  recordLevelCompletion,
} from './levelProgress';

test('recordLevelCompletion tracks unique sorted levels and fastest clear time', () => {
  let state = createEmptyLevelProgress();
  state = recordLevelCompletion(state, 3, 48.5);
  state = recordLevelCompletion(state, 1, 31.2);
  state = recordLevelCompletion(state, 3, 55.0); // slower than 48.5 -> ignored
  state = recordLevelCompletion(state, 3, 41.0); // faster -> updates bestTime

  assert.deepEqual(state.completedLevels, [1, 3]);
  assert.equal(state.bestTimes[1], 31.2);
  assert.equal(state.bestTimes[3], 41.0);
});

test('recordInkLevelCompletion tracks unique sorted ink levels and fastest race clear time', () => {
  let state = createEmptyLevelProgress();
  state = recordInkLevelCompletion(state, 6, 38.4);
  state = recordInkLevelCompletion(state, 1, 14.8);
  state = recordInkLevelCompletion(state, 6, 44.2); // slower -> ignored
  state = recordInkLevelCompletion(state, 6, 32.5); // faster -> updates inkBestTimes

  assert.deepEqual(state.inkCompletedLevels, [1, 6]);
  assert.equal(state.inkBestTimes[1], 14.8);
  assert.equal(state.inkBestTimes[6], 32.5);
});

test('formatClearDuration renders mm:ss cleanly', () => {
  assert.equal(formatClearDuration(0), '00:00');
  assert.equal(formatClearDuration(65.9), '01:05');
  assert.equal(formatClearDuration(125), '02:05');
});
