import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addFlowBurst,
  computeFlowModifiers,
  computeFlowReceiptBonus,
  createInitialDeliveryFlowState,
  getFlowTierForMeter,
  resetFlowOnImpact,
  stepDeliveryFlow,
  trimFlowOnHazard,
} from './deliveryFlow';

test('Clean-Streak Flow escalates smoothly through Tiers 0 -> 4 and boosts speed, handling, FOV, and speedlines', () => {
  const flow = createInitialDeliveryFlowState();
  assert.equal(flow.tier, 0);
  assert.equal(computeFlowModifiers(flow).speedMultiplier, 1.0);

  let tierUps = 0;
  // Simulate 24 seconds of clean cobblestone car driving at 24 m/s
  for (let i = 0; i < 240; i += 1) {
    const res = stepDeliveryFlow(flow, {
      dt: 0.1,
      speedMps: 24,
      vehicleId: 'car',
      onRoad: true,
      inDropZone: false,
      lowAltitudeSkim: false,
      droneCharging: false,
      wheelieOrDriftActive: false,
      apexOverdriveActive: false,
    });
    if (res.tieredUp) tierUps += 1;
  }

  assert.equal(flow.tier, 4, 'Sustained clean road driving should reach Tier 4 Zen Flow');
  assert.equal(flow.peakTier, 4);
  assert.equal(tierUps, 4, 'Should fire 4 distinct tier-up events across Tiers 1..4');
  assert.ok(flow.longestCleanStreakSec >= 23.9);
  assert.ok(flow.timeInHighFlowSec > 10);

  const mods = computeFlowModifiers(flow);
  assert.ok(mods.speedMultiplier >= 1.27, `Expected >=1.27x top speed at Tier 4, got ${mods.speedMultiplier}`);
  assert.ok(mods.handlingMultiplier >= 1.23, `Expected >=1.23x steering sharpness at Tier 4, got ${mods.handlingMultiplier}`);
  assert.ok(mods.fovBonusDeg >= 9.5, 'Expected dynamic FOV lift at Tier 4');
  assert.ok(mods.speedlineIntensity >= 0.95, 'Expected full speed-line energy at Tier 4');
});

test('Vehicle synergies accelerate Flow gain and parking inside drop-off bay preserves Flow', () => {
  const planeHigh = createInitialDeliveryFlowState();
  const planeLow = createInitialDeliveryFlowState();

  for (let i = 0; i < 50; i += 1) {
    stepDeliveryFlow(planeHigh, {
      dt: 0.1,
      speedMps: 24,
      vehicleId: 'plane',
      onRoad: false,
      inDropZone: false,
      lowAltitudeSkim: false,
      droneCharging: false,
      wheelieOrDriftActive: false,
      apexOverdriveActive: false,
    });
    stepDeliveryFlow(planeLow, {
      dt: 0.1,
      speedMps: 24,
      vehicleId: 'plane',
      onRoad: false,
      inDropZone: false,
      lowAltitudeSkim: true,
      droneCharging: false,
      wheelieOrDriftActive: false,
      apexOverdriveActive: false,
    });
  }

  assert.ok(
    planeLow.meter > planeHigh.meter * 1.2,
    'Low-altitude ground-effect skimming should build Plane Flow significantly faster',
  );

  // Slowing down inside drop-off bay to park must NOT bleed away Flow
  const beforePark = planeLow.meter;
  for (let i = 0; i < 15; i += 1) {
    stepDeliveryFlow(planeLow, {
      dt: 0.1,
      speedMps: 1.0,
      vehicleId: 'car',
      onRoad: true,
      inDropZone: true,
      lowAltitudeSkim: false,
      droneCharging: false,
      wheelieOrDriftActive: false,
      apexOverdriveActive: false,
    });
  }
  assert.equal(planeLow.meter, beforePark, 'Parking inside drop-off bay should not drain Flow');
});

test('Skill bursts raise Flow immediately, bad hazards trim softly, and hard impacts reset cleanly to base speed without death', () => {
  const flow = createInitialDeliveryFlowState();
  const b1 = addFlowBurst(flow, 28, 'Perfect Landing');
  assert.equal(b1.tieredUp, true);
  assert.equal(b1.newTier, 1);
  assert.equal(flow.lastBurstLabel, 'Perfect Landing');

  addFlowBurst(flow, 30, 'Drift Boost');
  assert.equal(flow.tier, 2);

  // Bad hazard trims gently without wiping entire streak
  trimFlowOnHazard(flow, 18);
  assert.equal(flow.meter, 40);
  assert.equal(flow.tier, 1);

  // Hard collision resets Flow cleanly back to base speed (Tier 0)
  const hadFlow = resetFlowOnImpact(flow);
  assert.equal(hadFlow, true);
  assert.equal(flow.meter, 0);
  assert.equal(flow.tier, 0);
  assert.equal(flow.cleanStreakSec, 0);
  assert.equal(flow.flowBreaks, 1);
  assert.equal(computeFlowModifiers(flow).speedMultiplier, 1.0);
  assert.equal(flow.peakTier, 2, 'Peak tier should remain recorded for receipt payout');
});

test('Flow receipt bonus scales cleanly in $5 increments and respects tier thresholds', () => {
  assert.equal(getFlowTierForMeter(0), 0);
  assert.equal(getFlowTierForMeter(24.9), 0);
  assert.equal(getFlowTierForMeter(25), 1);
  assert.equal(getFlowTierForMeter(50), 2);
  assert.equal(getFlowTierForMeter(75), 3);
  assert.equal(getFlowTierForMeter(95), 4);

  const zeroFlow = createInitialDeliveryFlowState();
  assert.equal(computeFlowReceiptBonus(zeroFlow), 0);

  const highFlow = createInitialDeliveryFlowState();
  highFlow.peakTier = 4;
  highFlow.longestCleanStreakSec = 35;
  highFlow.timeInHighFlowSec = 22;
  const bonus = computeFlowReceiptBonus(highFlow);
  assert.ok(bonus >= 150 && bonus <= 200, `Expected high flow bonus in [150,200], got ${bonus}`);
  assert.equal(bonus % 5, 0, 'Flow bonus should round cleanly to $5 increments');
});
