import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGyroSteer,
  extractOrientedTilt,
  normalizeAngleDeltaDeg,
} from './gyroControls';

test('normalizeAngleDeltaDeg wraps cleanly across +/-180 boundary', () => {
  assert.equal(normalizeAngleDeltaDeg(10), 10);
  assert.equal(normalizeAngleDeltaDeg(350), -10);
  assert.equal(normalizeAngleDeltaDeg(-350), 10);
  assert.equal(normalizeAngleDeltaDeg(185), -175);
});

test('computeGyroSteer returns zero within deadzone around calibrated resting angle', () => {
  const cal = { zeroBeta: 42, zeroGamma: 0 };
  const center = computeGyroSteer(43.5, 1.2, 0, cal);
  assert.equal(center.steerX, 0);
  assert.equal(center.steerY, 0);
});

test('computeGyroSteer maps right roll and back/forward pitch intuitively in portrait', () => {
  const cal = { zeroBeta: 40, zeroGamma: 0 };
  const tiltRight = computeGyroSteer(40, 23, 0, cal);
  assert.equal(tiltRight.steerX, 1);
  assert.equal(tiltRight.steerY, 0);

  const tiltBackClimb = computeGyroSteer(63, 0, 0, cal);
  assert.equal(tiltBackClimb.steerX, 0);
  assert.equal(tiltBackClimb.steerY, 1);

  const tiltForwardDive = computeGyroSteer(17, 0, 0, cal);
  assert.equal(tiltForwardDive.steerX, 0);
  assert.equal(tiltForwardDive.steerY, -1);
});

test('extractOrientedTilt swaps axes cleanly for landscape 90 and 270 angles', () => {
  const landscapeLeft = extractOrientedTilt(12, -30, 90);
  assert.equal(landscapeLeft.pitchDeg, 30);
  assert.equal(landscapeLeft.rollDeg, 12);

  const landscapeRight = extractOrientedTilt(12, -30, 270);
  assert.equal(landscapeRight.pitchDeg, -30);
  assert.equal(landscapeRight.rollDeg, -12);
});
