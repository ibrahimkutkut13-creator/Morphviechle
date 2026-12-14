import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCameraTrauma,
  computeDynamicSpeedlineOpacity,
  createInitialDeliveryVfxState,
  pushKineticCallout,
  stepDeliveryVfx,
  triggerArrivalCelebration,
  triggerEdgePulse,
  triggerFovPunch,
  triggerImpactFlash,
} from './deliveryVfxState';

test('camera trauma uses squared shake curve and decays smoothly to zero', () => {
  const s = createInitialDeliveryVfxState();
  addCameraTrauma(s, 0.5);
  const r0 = stepDeliveryVfx(s, 0);
  assert.equal(r0.shakeAmount, 0.25);

  addCameraTrauma(s, 0.9);
  assert.equal(s.trauma, 1);

  for (let i = 0; i < 20; i += 1) {
    stepDeliveryVfx(s, 0.05);
  }
  assert.equal(s.trauma, 0);
});

test('FOV punch clamps safely and springs back toward 0', () => {
  const s = createInitialDeliveryVfxState();
  triggerFovPunch(s, 14);
  assert.equal(s.fovPunchDeg, 9.5);

  for (let i = 0; i < 30; i += 1) {
    stepDeliveryVfx(s, 0.05);
  }
  assert.equal(s.fovPunchDeg, 0);

  triggerFovPunch(s, -9);
  assert.equal(s.fovPunchDeg, -4.5);
});

test('kinetic callouts deduplicate same titles, cap at 2, and expire cleanly', () => {
  const s = createInitialDeliveryVfxState();
  pushKineticCallout(s, 'NEAR MISS!', '+12% Flow', '#22d3ee', 'skill', 1.2);
  pushKineticCallout(s, 'DRIFT TURBO!', 'Tier 2 Boost', '#10b981', 'skill', 1.5);
  pushKineticCallout(s, 'FLOW TIER 2', '+14% Speed', '#10a37f', 'flow', 1.8);

  assert.equal(s.callouts.length, 2);
  assert.equal(s.callouts[0].title, 'FLOW TIER 2');
  assert.equal(s.callouts[1].title, 'DRIFT TURBO!');

  // Re-pushing same title refreshes without duplicating
  pushKineticCallout(s, 'DRIFT TURBO!', 'Tier 3 Ultra', '#f59e0b', 'skill', 1.6);
  assert.equal(s.callouts.length, 2);
  assert.equal(s.callouts[0].subtitle, 'Tier 3 Ultra');

  for (let i = 0; i < 45; i += 1) {
    stepDeliveryVfx(s, 0.05);
  }
  assert.equal(s.callouts.length, 0);
});

test('edge pulses, impact hit-flashes, and final arrival celebration settle cleanly', () => {
  const s = createInitialDeliveryVfxState();
  triggerEdgePulse(s, 'shield_absorb', '#20d9a3', 0.85);
  triggerImpactFlash(s, '#38bdf8', 0.78);
  assert.equal(s.edgePulseKind, 'shield_absorb');
  assert.equal(s.edgePulseAlpha, 0.85);
  assert.equal(s.impactFlashAlpha, 0.78);
  assert.equal(s.impactFlashColor, '#38bdf8');

  triggerArrivalCelebration(s, true);
  assert.equal(s.edgePulseKind, 'celebration');
  const mid = stepDeliveryVfx(s, 0.05);
  assert.ok(mid.timeScale < 1 && mid.timeScale >= 0.5);
  assert.ok(mid.impactFlashAlpha > 0);

  for (let i = 0; i < 20; i += 1) {
    stepDeliveryVfx(s, 0.05);
  }
  const done = stepDeliveryVfx(s, 0.05);
  assert.equal(done.timeScale, 1.0);
  assert.equal(done.impactFlashAlpha, 0);
  assert.equal(s.edgePulseKind, 'none');
  assert.equal(s.edgePulseAlpha, 0);
});

test('dynamic speedline opacity scales with speed, stunts, flow, and apex overdrive', () => {
  const idle = computeDynamicSpeedlineOpacity({
    speedKmh: 20,
    flowSpeedlineIntensity: 0,
    apexActive: false,
    wheelieOrDriftActive: false,
  });
  assert.equal(idle, 0);

  const fastCruise = computeDynamicSpeedlineOpacity({
    speedKmh: 112,
    flowSpeedlineIntensity: 0.2,
    apexActive: false,
    wheelieOrDriftActive: false,
  });
  assert.ok(fastCruise > 0.25 && fastCruise < 0.7);

  const wheelieSurge = computeDynamicSpeedlineOpacity({
    speedKmh: 96,
    flowSpeedlineIntensity: 0.3,
    apexActive: false,
    wheelieOrDriftActive: true,
  });
  assert.ok(wheelieSurge > 0.3);

  const apex = computeDynamicSpeedlineOpacity({
    speedKmh: 80,
    flowSpeedlineIntensity: 0.1,
    apexActive: true,
    wheelieOrDriftActive: false,
  });
  assert.ok(apex >= 0.88 && apex <= 0.94);
});
