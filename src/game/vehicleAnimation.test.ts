import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_CAMERA_BANK_ROLL_RAD,
  MAX_SUSP_TRAVEL_M,
  createInitialVehicleAnimationState,
  stepVehicleAnimation,
  triggerSuspensionImpulse,
} from './vehicleAnimation';

test('suspension spring compresses on touchdown landing and settles cleanly to zero', () => {
  const state = createInitialVehicleAnimationState();
  state.wasGrounded = false;

  const first = stepVehicleAnimation(state, {
    dt: 0.02,
    elapsed: 1.0,
    speed: 18,
    steerAngle: 0,
    brakeIntensity: 0,
    boostActive: false,
    wheelieActive: false,
    drifting: false,
    grounded: true,
    onRoad: true,
    landingSpeed: 7.5,
  });

  assert.equal(first.landedImpulse, true);
  assert.ok(first.suspOffset < 0, 'suspension should compress downward on landing');
  assert.ok(Math.abs(first.suspOffset) <= MAX_SUSP_TRAVEL_M);

  // Settle over 1.5 seconds of smooth road driving
  let last = first;
  for (let i = 0; i < 75; i += 1) {
    last = stepVehicleAnimation(state, {
      dt: 0.02,
      elapsed: 1.0 + i * 0.02,
      speed: 18,
      steerAngle: 0,
      brakeIntensity: 0,
      boostActive: false,
      wheelieActive: false,
      drifting: false,
      grounded: true,
      onRoad: true,
    });
  }
  assert.ok(Math.abs(last.suspOffset) < 0.005, 'spring should damp smoothly back near rest');
});

test('acceleration boost squats tail (positive pitch) while hard braking dives nose (negative pitch)', () => {
  const state = createInitialVehicleAnimationState();

  let boostOut = stepVehicleAnimation(state, {
    dt: 0.02,
    elapsed: 0.2,
    speed: 12,
    steerAngle: 0,
    brakeIntensity: 0,
    boostActive: true,
    wheelieActive: false,
    drifting: false,
    grounded: true,
    onRoad: true,
  });
  for (let i = 0; i < 12; i += 1) {
    boostOut = stepVehicleAnimation(state, {
      dt: 0.02,
      elapsed: 0.2 + i * 0.02,
      speed: 12 + i * 1.1,
      steerAngle: 0,
      brakeIntensity: 0,
      boostActive: true,
      wheelieActive: false,
      drifting: false,
      grounded: true,
      onRoad: true,
    });
  }
  assert.ok(boostOut.squatPitch > 0.02, 'boost acceleration should lift nose / squat rear');
  assert.ok(boostOut.tuckFactor > 0.35, 'high speed boost should tuck rider forward');

  // Hard braking dives nose & sits rider upright
  let brakeOut = boostOut;
  for (let i = 0; i < 20; i += 1) {
    brakeOut = stepVehicleAnimation(state, {
      dt: 0.02,
      elapsed: 1.0 + i * 0.02,
      speed: Math.max(0, 24 - i * 1.0),
      steerAngle: 0,
      brakeIntensity: 1.0,
      boostActive: false,
      wheelieActive: false,
      drifting: false,
      grounded: true,
      onRoad: true,
    });
  }
  assert.ok(brakeOut.squatPitch < -0.02, 'hard braking should dive nose forward');
  assert.ok(brakeOut.tuckFactor < 0.25, 'braking should untuck rider');
});

test('camera banking roll tracks cornering & drift smoothly and never exceeds comfortable clamp', () => {
  const state = createInitialVehicleAnimationState();
  let out = stepVehicleAnimation(state, {
    dt: 0.02,
    elapsed: 0.5,
    speed: 32,
    steerAngle: 1.2,
    brakeIntensity: 0,
    boostActive: true,
    wheelieActive: false,
    drifting: true,
    grounded: true,
    onRoad: true,
  });

  for (let i = 0; i < 40; i += 1) {
    out = stepVehicleAnimation(state, {
      dt: 0.02,
      elapsed: 0.5 + i * 0.02,
      speed: 32,
      steerAngle: 1.2,
      brakeIntensity: 0,
      boostActive: true,
      wheelieActive: false,
      drifting: true,
      grounded: true,
      onRoad: true,
    });
  }

  assert.ok(out.cameraBankRoll > 0.03, 'fast drifting turn should produce expressive bank roll');
  assert.ok(
    Math.abs(out.cameraBankRoll) <= MAX_CAMERA_BANK_ROLL_RAD + 1e-6,
    'bank roll must stay strictly clamped for visual comfort',
  );

  triggerSuspensionImpulse(state, 5.0);
  assert.ok(state.suspVel >= -3.4 && state.suspVel <= 3.4);
});
