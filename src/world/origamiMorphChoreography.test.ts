import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ORIGAMI_SWAP_APEX,
  computeMorphCameraChoreography,
  computeMorphPhaseEnvelopes,
  computeOrigamiHingeKinematics,
  computeOrigamiVehicleScale,
  resolveMorphVfxPalette,
} from './origamiMorphChoreography';

test('resolveMorphVfxPalette provides authentic Washi paper palettes per terrain and Kinpaku gold-leaf foil for PERFECT', () => {
  const roadClean = resolveMorphVfxPalette('clean', 'road');
  const airClean = resolveMorphVfxPalette('clean', 'air');
  const waterClean = resolveMorphVfxPalette('clean', 'water');
  const offroadClean = resolveMorphVfxPalette('clean', 'offroad');

  assert.notEqual(roadClean.primary, airClean.primary);
  assert.notEqual(airClean.primary, waterClean.primary);
  assert.notEqual(waterClean.primary, offroadClean.primary);

  const airPerfect = resolveMorphVfxPalette('perfect', 'air');
  assert.equal(airPerfect.primary, 0xf2c144, 'PERFECT morph crowns alternating panels in luminous Kinpaku gold leaf');
  assert.equal(airPerfect.secondary, airClean.primary, 'PERFECT morph preserves target terrain dyed Washi paper as secondary');
  assert.ok(airPerfect.foilFactor > airClean.foilFactor, 'PERFECT morph adds brushed gold-leaf metallic foil factor');
  assert.ok(airPerfect.scaleMult > airClean.scaleMult);
});

test('computeOrigamiHingeKinematics staggers 3 hierarchical paper fold tiers and pops ground fan upright at apex', () => {
  const early = computeOrigamiHingeKinematics(0.12);
  const apex = computeOrigamiHingeKinematics(ORIGAMI_SWAP_APEX);
  const midOpen = computeOrigamiHingeKinematics(0.58);
  const done = computeOrigamiHingeKinematics(1);

  // Staggered fold-in: Tier 1 begins folding before Tier 3 fully closes
  assert.ok(early.tier1Angle < 1.38);
  assert.ok(early.tier2Angle >= 0 && early.tier2Angle < apex.tier2Angle);
  assert.ok(early.tier3Angle < early.tier2Angle + 0.05);

  // At exact apex: shell locked, all 3 tiers deeply creased, ground pop-up fan standing tall
  assert.equal(apex.shellFold01, 1);
  assert.ok(apex.tier1Angle < 0);
  assert.ok(apex.tier2Angle > 1.3);
  assert.ok(apex.tier3Angle > 1.2);
  assert.ok(apex.groundFanTilt > 1.15);
  assert.equal(apex.vehicleCreaseFold, 1);

  // Mid-unfold: outer tips pop open ahead of base flaps, ground fan lays flat
  assert.ok(midOpen.tier3Angle < apex.tier3Angle * 0.6);
  assert.ok(midOpen.groundFanTilt < apex.groundFanTilt);
  assert.ok(midOpen.vehicleCreaseFold < 0.5);

  // Settled
  assert.equal(done.vehicleCreaseFold, 0);
  assert.equal(done.shellFold01, 0);
});

test('computeMorphPhaseEnvelopes peaks apex lock at ORIGAMI_SWAP_APEX and expands ripple strictly post-apex', () => {
  const start = computeMorphPhaseEnvelopes(0);
  assert.equal(start.apexFlash, 0);
  assert.equal(start.shockDome, 0);

  const pre = computeMorphPhaseEnvelopes(0.18);
  assert.ok(pre.charge > 0.45 && pre.charge < 0.65);
  assert.equal(pre.shockDome, 0);
  assert.ok(pre.seal > 0.9);

  const apex = computeMorphPhaseEnvelopes(ORIGAMI_SWAP_APEX);
  assert.ok(apex.apexFlash > 0.98, `Expected apexFlash near 1.0 at apex, got ${apex.apexFlash}`);
  assert.ok(apex.light > 0.95);

  const post = computeMorphPhaseEnvelopes(0.56);
  assert.ok(post.bloom > 0.4);
  assert.ok(post.shockDome > 0.4);
  assert.ok(post.apexFlash < 0.05);

  const end = computeMorphPhaseEnvelopes(1);
  assert.equal(end.light, 0);
  assert.equal(end.cranes, 0);
});

test('computeMorphCameraChoreography pulls FOV inward before apex and kicks wide right after apex', () => {
  const pre = computeMorphCameraChoreography(0.24, 'perfect');
  assert.ok(pre.fovOffsetDeg < -2.0, `Expected anticipation FOV zoom-in (< -2 deg), got ${pre.fovOffsetDeg}`);

  const kick = computeMorphCameraChoreography(ORIGAMI_SWAP_APEX + 0.1, 'perfect');
  assert.ok(kick.fovOffsetDeg > 3.5, `Expected wide warp FOV kick (> +3.5 deg), got ${kick.fovOffsetDeg}`);

  const autoKick = computeMorphCameraChoreography(ORIGAMI_SWAP_APEX + 0.1, 'auto');
  assert.ok(kick.fovOffsetDeg > autoKick.fovOffsetDeg * 3.0);

  const done = computeMorphCameraChoreography(1, 'perfect');
  assert.equal(done.fovOffsetDeg, 0);
  assert.equal(done.shakeIntensity, 0);
});

test('computeOrigamiVehicleScale folds cleanly inward before apex and unfolds with elastic overshoot after apex', () => {
  const pre = computeOrigamiVehicleScale(ORIGAMI_SWAP_APEX - 0.01);
  assert.ok(pre.scaleX < 0.2 && pre.scaleZ < 0.2);

  let maxUnfoldScale = 0;
  for (let i = 0; i < 40; i += 1) {
    const p = ORIGAMI_SWAP_APEX + (i / 40) * (1 - ORIGAMI_SWAP_APEX);
    const s = computeOrigamiVehicleScale(p);
    maxUnfoldScale = Math.max(maxUnfoldScale, s.scaleX);
  }
  assert.ok(maxUnfoldScale > 1.04, `Expected elastic overshoot > 1.04 during unfold, got ${maxUnfoldScale}`);

  const settled = computeOrigamiVehicleScale(1);
  assert.deepEqual(settled, { scaleX: 1, scaleY: 1, scaleZ: 1 });
});
