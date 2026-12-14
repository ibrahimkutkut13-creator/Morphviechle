import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialParcelThrowState,
  evaluateParcelThrowAim,
  launchParcelThrow,
  sampleThrowTrajectoryPoints,
  stepParcelThrow,
  THROW_MAX_RANGE_GROUND,
} from './deliveryThrowSystem';

test('evaluateParcelThrowAim computes in-range lock and exact parabolic landing velocity', () => {
  const aim = evaluateParcelThrowAim({
    playerX: 0,
    playerY: 1,
    playerZ: 30,
    playerYaw: 0, // facing -Z toward destZ = 0
    isAerial: false,
    destX: 0,
    destY: 1,
    destZ: 0,
  });

  assert.equal(aim.inRange, true);
  assert.equal(aim.locked, true);
  assert.ok(aim.flightTimeSec >= 0.42 && aim.flightTimeSec <= 1.28);

  const pts = sampleThrowTrajectoryPoints(aim, 16);
  assert.equal(pts.length, 17);
  const last = pts[pts.length - 1];
  assert.ok(Math.abs(last.x - aim.targetX) < 0.05);
  assert.ok(Math.abs(last.y - aim.targetY) < 0.05);
  assert.ok(Math.abs(last.z - aim.targetZ) < 0.05);
});

test('evaluateParcelThrowAim reports out-of-range beyond ground max throw distance', () => {
  const aim = evaluateParcelThrowAim({
    playerX: 0,
    playerY: 1,
    playerZ: THROW_MAX_RANGE_GROUND + 12,
    playerYaw: 0,
    isAerial: false,
    destX: 0,
    destY: 1,
    destZ: 0,
  });
  assert.equal(aim.inRange, false);
  assert.equal(aim.locked, false);
});

test('launchParcelThrow and stepParcelThrow deliver a clean hit onto the porch bay', () => {
  const state = createInitialParcelThrowState();
  const aim = evaluateParcelThrowAim({
    playerX: 4,
    playerY: 2,
    playerZ: 24,
    playerYaw: 0.15,
    isAerial: false,
    destX: 0,
    destY: 2,
    destZ: 0,
  });

  const launched = launchParcelThrow(state, aim, 6.5);
  assert.equal(launched, true);
  assert.equal(state.active, true);

  let outcome: 'none' | 'landed-hit' | 'landed-miss' = 'none';
  for (let i = 0; i < 120; i += 1) {
    const res = stepParcelThrow(state, 1 / 60, () => 2);
    if (res.event !== 'none') {
      outcome = res.event;
      break;
    }
  }

  assert.equal(outcome, 'landed-hit');
  assert.equal(state.active, false);
  assert.equal(state.lastOutcome, 'hit');
});
