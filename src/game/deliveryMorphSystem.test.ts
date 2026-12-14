import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_COURIER_SETTINGS,
  ROAD_MORPH_OPTIONS,
  AIR_MORPH_OPTIONS,
  OFFROAD_MORPH_OPTIONS,
  WATER_MORPH_OPTIONS,
  normalizeCourierSettings,
} from './deliverySettings';
import {
  MORPH_GREAT_CUTOFF_SEC,
  MORPH_PERFECT_CUTOFF_SEC,
  MORPH_SKILL_COST,
  MORPH_STARTING_SP,
  MORPH_WINDOW_DURATION_SEC,
  SKILL_POINT_REWARDS,
  awardSkillPoints,
  canAffordMorph,
  createInitialDeliveryMorphState,
  detectMorphSurfaceContext,
  getPostMorphSpeedMultiplier,
  stepDeliveryMorphState,
  tickSkillPointFeedback,
  triggerContextMorph,
  syncMorphStateWithSettings,
} from './deliveryMorphSystem';
import { detectObstacleNearMiss } from './deliveryWorldPhysics';

test('4-Domain Settings enforce exact vehicle choices per terrain', () => {
  assert.deepEqual([...ROAD_MORPH_OPTIONS], ['motorcycle', 'car']);
  assert.deepEqual([...AIR_MORPH_OPTIONS], ['classic-plane', 'plane', 'drone']);
  assert.deepEqual([...OFFROAD_MORPH_OPTIONS], ['hoverboard', 'rally']);
  assert.deepEqual([...WATER_MORPH_OPTIONS], ['watercraft', 'bird']);
  assert.equal(DEFAULT_COURIER_SETTINGS.waterMorphVehicle, 'watercraft');
  assert.equal(DEFAULT_COURIER_SETTINGS.dropMode, 'park');

  const normalized = normalizeCourierSettings({
    roadMorphVehicle: 'car',
    airMorphVehicle: 'classic-plane',
    offroadMorphVehicle: 'rally',
    waterMorphVehicle: 'watercraft',
  });
  assert.equal(normalized.roadMorphVehicle, 'car');
  assert.equal(normalized.airMorphVehicle, 'classic-plane');
  assert.equal(normalized.offroadMorphVehicle, 'rally');
  assert.equal(normalized.waterMorphVehicle, 'watercraft');
  assert.equal(normalized.autoMorphOnTerrain, false);
});

test('Morph timer does NOT burn below 60 SP, opens fresh when 60 SP is earned, and always resets when leaving & returning to a terrain', () => {
  assert.equal(MORPH_SKILL_COST, 60);
  assert.equal(MORPH_STARTING_SP, 0);
  assert.ok(MORPH_PERFECT_CUTOFF_SEC <= 0.25);
  assert.ok(MORPH_GREAT_CUTOFF_SEC <= 0.55);

  const state = createInitialDeliveryMorphState(48); // Below 60 SP!
  const settings = { ...DEFAULT_COURIER_SETTINGS, offroadMorphVehicle: 'rally' as const };

  // Enter off-road grass while below 60 SP -> timer does NOT burn or lock out!
  stepDeliveryMorphState(state, {
    dt: 0.1,
    surfaceContext: 'offroad',
    currentVehicleId: 'motorcycle',
    settings,
  });
  assert.equal(state.windowActive, false);
  assert.equal(state.consumedCurrentContext, false);
  assert.equal(canAffordMorph(state), false);

  // Manual Tab trigger fails with failReason: 'no_sp' and does NOT morph
  const denied = triggerContextMorph(state, 26, 'motorcycle', settings);
  assert.equal(denied.triggered, false);
  assert.equal(denied.failReason, 'no_sp');
  assert.equal(state.totalMorphCount, 0);

  // Waiting even past window duration while < 60 SP still never burns the window!
  stepDeliveryMorphState(state, {
    dt: MORPH_WINDOW_DURATION_SEC + 0.2,
    surfaceContext: 'offroad',
    currentVehicleId: 'motorcycle',
    settings,
    currentSpeedMps: 24,
  });
  assert.equal(state.consumedCurrentContext, false);

  // Earn Trick Points via Near Miss (+14 SP -> 62 SP >= 60 SP) -> fresh PERFECT-capable window opens!
  awardSkillPoints(state, 'near-miss');
  assert.equal(state.skillPoints, 48 + SKILL_POINT_REWARDS['near-miss']);
  assert.equal(canAffordMorph(state), true);

  const opened = stepDeliveryMorphState(state, {
    dt: 0.05,
    surfaceContext: 'offroad',
    currentVehicleId: 'motorcycle',
    settings,
  });
  assert.equal(opened.windowJustOpened, true);
  assert.equal(state.windowActive, true);
  assert.equal(state.windowElapsedSec, 0.05);

  // Now let the window expire without morphing -> enters post-window state (no auto-morph!)
  const expired = stepDeliveryMorphState(state, {
    dt: MORPH_WINDOW_DURATION_SEC + 0.1,
    surfaceContext: 'offroad',
    currentVehicleId: 'motorcycle',
    settings,
  });
  assert.equal(expired.autoMorphResult, null);
  assert.equal(state.windowActive, false);
  assert.equal(state.consumedCurrentContext, true);

  // Leave to road, then return to off-road -> MUST get a brand-new fresh timing window again (NEVER stuck on late!)
  stepDeliveryMorphState(state, {
    dt: 0.08,
    surfaceContext: 'road',
    currentVehicleId: 'motorcycle',
    settings,
  });
  assert.equal(state.currentContext, 'road');
  assert.equal(state.consumedCurrentContext, false);

  const returned = stepDeliveryMorphState(state, {
    dt: 0.08,
    surfaceContext: 'offroad',
    currentVehicleId: 'motorcycle',
    settings,
  });
  assert.equal(returned.windowJustOpened, true);
  assert.equal(state.windowActive, true);
  assert.equal(state.windowTerrain, 'offroad');

  // Pressing Tab inside the re-opened fresh window achieves PERFECT!
  const perfectReturn = triggerContextMorph(state, 26, 'motorcycle', settings);
  assert.equal(perfectReturn.triggered, true);
  assert.equal(perfectReturn.rating, 'perfect');
  assert.equal(perfectReturn.targetVehicle, 'rally');
  assert.equal(getPostMorphSpeedMultiplier(state), 1);
  assert.equal(state.skillPoints, 48 + SKILL_POINT_REWARDS['near-miss'] - MORPH_SKILL_COST);
  assert.equal(canAffordMorph(state), false);
});

test('Chaining PERFECT morphs after earning tricks escalates momentum, Flow & streak cleanly', () => {
  const state = createInitialDeliveryMorphState(120);
  const settings = { ...DEFAULT_COURIER_SETTINGS, offroadMorphVehicle: 'rally' as const };

  stepDeliveryMorphState(state, {
    dt: 0.1,
    surfaceContext: 'offroad',
    currentVehicleId: 'motorcycle',
    settings,
  });
  const res1 = triggerContextMorph(state, 26, 'motorcycle', settings);
  assert.equal(res1.triggered, true);
  assert.equal(res1.rating, 'perfect');
  assert.equal(res1.targetVehicle, 'rally');
  assert.ok(res1.momentumSpeed >= 26 * 1.55);
  assert.equal(res1.flowGain, 32);
  assert.equal(res1.perfectStreak, 1);
  assert.equal(getPostMorphSpeedMultiplier(state), 1);
  assert.equal(state.skillPoints, 60);

  // Chain a 2nd PERFECT morph entering water -> Watercraft!
  state.morphCooldownSec = 0;
  stepDeliveryMorphState(state, {
    dt: 0.1,
    surfaceContext: 'water',
    currentVehicleId: 'rally',
    settings,
  });
  const res2 = triggerContextMorph(state, 26, 'rally', settings);
  assert.equal(res2.triggered, true);
  assert.equal(res2.rating, 'perfect');
  assert.equal(res2.perfectStreak, 2);
  assert.equal(state.timedMorphCount, 2);
  assert.ok(res2.momentumSpeed > res1.momentumSpeed);
  assert.ok(res2.flowGain > res1.flowGain);
  assert.equal(state.skillPoints, 0);
  assert.equal(canAffordMorph(state), false);
});

test('Starts at 0 SP (cannot morph), earns SP via High Speed or Skills, spends 60 SP on morph and re-locks', () => {
  const state = createInitialDeliveryMorphState();
  const settings = { ...DEFAULT_COURIER_SETTINGS, offroadMorphVehicle: 'hoverboard' as const };
  assert.equal(state.skillPoints, 0);
  assert.equal(canAffordMorph(state), false);

  stepDeliveryMorphState(state, {
    dt: 0.08,
    surfaceContext: 'offroad',
    currentVehicleId: 'motorcycle',
    settings,
  });
  const blocked = triggerContextMorph(state, 20, 'motorcycle', settings);
  assert.equal(blocked.triggered, false);
  assert.equal(blocked.failReason, 'no_sp');

  // Earn SP via High Speed (12 x +5 SP = 60 SP — noticeably harder to build!)
  for (let i = 0; i < 11; i += 1) {
    awardSkillPoints(state, 'high-speed');
  }
  assert.equal(state.skillPoints, 55);
  assert.equal(canAffordMorph(state), false);
  awardSkillPoints(state, 'high-speed');
  assert.equal(state.skillPoints, 60);
  assert.equal(canAffordMorph(state), true);

  // Morph succeeds and spends all 60 SP -> immediately locked again
  const ok = triggerContextMorph(state, 26, 'motorcycle', settings);
  assert.equal(ok.triggered, true);
  assert.equal(state.skillPoints, 0);
  assert.equal(canAffordMorph(state), false);

  state.morphCooldownSec = 0;
  stepDeliveryMorphState(state, {
    dt: 0.08,
    surfaceContext: 'road',
    currentVehicleId: 'hoverboard',
    settings,
  });
  const blockedAgain = triggerContextMorph(state, 26, 'hoverboard', settings);
  assert.equal(blockedAgain.triggered, false);
  assert.equal(blockedAgain.failReason, 'no_sp');
});

test('Window expiry NEVER auto-morphs even with full SP — player must press Tab', () => {
  const state = createInitialDeliveryMorphState(120);
  const settings = { ...DEFAULT_COURIER_SETTINGS };

  stepDeliveryMorphState(state, {
    dt: 0.08,
    surfaceContext: 'offroad',
    currentVehicleId: 'motorcycle',
    settings,
    currentSpeedMps: 24,
  });
  assert.equal(state.windowActive, true);
  assert.equal(state.windowTargetVehicle, 'hoverboard');

  const stepEnd = stepDeliveryMorphState(state, {
    dt: MORPH_WINDOW_DURATION_SEC + 0.05,
    surfaceContext: 'offroad',
    currentVehicleId: 'motorcycle',
    settings,
    currentSpeedMps: 24,
  });
  assert.equal(stepEnd.autoMorphResult, null);
  assert.equal(state.windowActive, false);
  assert.equal(state.skillPoints, 120);
  assert.equal(state.totalMorphCount, 0);

  // Now pressing Tab morphs into Hoverboard & spends 60 SP (with sloppy rating)
  const manualRes = triggerContextMorph(state, 24, 'motorcycle', settings);
  assert.equal(manualRes.triggered, true);
  assert.equal(manualRes.targetVehicle, 'hoverboard');
  assert.equal(manualRes.rating, 'clean');
  assert.equal(state.skillPoints, 60);
});

test('Aerial vehicle swooping over grass detects offroad for manual Tab landing morph', () => {
  const ctx = detectMorphSurfaceContext({
    inWater: false,
    isAirborne: false,
    aglMeters: 5.5,
    onRoad: false,
    isAerialVehicle: true,
  });
  assert.equal(ctx, 'offroad');

  const state = createInitialDeliveryMorphState(60);
  state.currentContext = 'air';
  const settings = { ...DEFAULT_COURIER_SETTINGS };

  stepDeliveryMorphState(state, {
    dt: 0.12,
    surfaceContext: 'offroad',
    currentVehicleId: 'plane',
    settings,
  });
  assert.equal(state.windowActive, true);
  assert.equal(state.windowTargetVehicle, 'hoverboard');

  const endStep = stepDeliveryMorphState(state, {
    dt: MORPH_WINDOW_DURATION_SEC + 0.1,
    surfaceContext: 'offroad',
    currentVehicleId: 'plane',
    settings,
  });
  assert.equal(endStep.autoMorphResult, null);
  assert.equal(state.windowActive, false);
  assert.equal(state.skillPoints, 60);
});

test('Underwater swimming stays in water context and changing settings updates active window target', () => {
  const swimCtx = detectMorphSurfaceContext({
    inWater: false,
    isAirborne: false,
    aglMeters: 0,
    onRoad: false,
    isAerialVehicle: true,
    isSwimming: true,
  });
  assert.equal(swimCtx, 'water');

  const state = createInitialDeliveryMorphState(60);
  const s1 = { ...DEFAULT_COURIER_SETTINGS, offroadMorphVehicle: 'hoverboard' as const };
  stepDeliveryMorphState(state, {
    dt: 0.12,
    surfaceContext: 'offroad',
    currentVehicleId: 'motorcycle',
    settings: s1,
  });
  assert.equal(state.windowTargetVehicle, 'hoverboard');

  const s2 = { ...DEFAULT_COURIER_SETTINGS, offroadMorphVehicle: 'rally' as const };
  syncMorphStateWithSettings(state, 'motorcycle', s2);
  assert.equal(state.windowTargetVehicle, 'rally');
});

test('Skill Point visual feedback queue records wheelie, high-speed, low-skim, near-miss & backflip events and decays cleanly', () => {
  const state = createInitialDeliveryMorphState(0);
  awardSkillPoints(state, 'wheelie', undefined, 'Sweet Spot Balance!');
  awardSkillPoints(state, 'high-speed', undefined, '112 km/h Surge');
  awardSkillPoints(state, 'low-skim', undefined, '6m Terrain Skim');
  awardSkillPoints(state, 'near-miss', undefined, 'Close Pass');
  awardSkillPoints(state, 'backflip', undefined, 'Perfect Flip!');

  // Queue is capped at 4 most recent events, newest first, and SP accumulates accurately
  const expectedSp =
    SKILL_POINT_REWARDS.wheelie +
    SKILL_POINT_REWARDS['high-speed'] +
    SKILL_POINT_REWARDS['low-skim'] +
    SKILL_POINT_REWARDS['near-miss'] +
    SKILL_POINT_REWARDS.backflip;
  assert.equal(state.skillPoints, expectedSp);
  assert.equal(state.recentSkillEvents.length, 4);
  assert.equal(state.recentSkillEvents[0].source, 'backflip');
  assert.equal(state.recentSkillEvents[0].title, 'BOARD FLIP');
  assert.equal(state.recentSkillEvents[0].amount, SKILL_POINT_REWARDS.backflip);
  assert.equal(state.recentSkillEvents[1].source, 'near-miss');
  assert.equal(state.recentSkillEvents[2].source, 'low-skim');
  assert.equal(state.recentSkillEvents[3].source, 'high-speed');
  assert.equal(state.spGainPulse, 1.0);
  assert.equal(state.lastSpDelta, SKILL_POINT_REWARDS.backflip);

  // Ticking decays spGainPulse & removes expired events cleanly
  assert.equal(tickSkillPointFeedback(state, 0.6), true);
  assert.equal(state.spGainPulse, 0);
  assert.equal(state.recentSkillEvents.length, 4);

  tickSkillPointFeedback(state, 2.0);
  assert.equal(state.recentSkillEvents.length, 0);
});

test('Spatial obstacle near-miss triggers at high speed just outside collision radius and ignores slow/far/colliding passes', () => {
  const pillars = [
    {
      kind: 'tree' as const,
      id: 'tree_1',
      label: 'Pine Trunk',
      x: 10,
      z: 0,
      radius: 1.0,
      minHeightY: 0,
      maxHeightY: 12,
    },
  ];
  // Close pass at 22 m/s, 2.5m from center (minDist = 1.0 + 0.9 = 1.9m -> 0.6m clearance!)
  const hit = detectObstacleNearMiss(7.5, 0, 1.0, 22, 0.9, 1.5, false, pillars);
  assert.equal(hit.triggered, true);
  assert.equal(hit.obstacleId, 'tree_1');

  // Too slow -> no near miss
  const slow = detectObstacleNearMiss(7.5, 0, 1.0, 10, 0.9, 1.5, false, pillars);
  assert.equal(slow.triggered, false);

  // Too far -> no near miss
  const far = detectObstacleNearMiss(4.0, 0, 1.0, 24, 0.9, 1.5, false, pillars);
  assert.equal(far.triggered, false);

  // Inside collision overlap -> not a near miss
  const collide = detectObstacleNearMiss(8.5, 0, 1.0, 24, 0.9, 1.5, false, pillars);
  assert.equal(collide.triggered, false);
});

