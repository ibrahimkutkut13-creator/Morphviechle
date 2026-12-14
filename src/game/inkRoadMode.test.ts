import test from 'node:test';
import assert from 'node:assert/strict';
import { getWorldMapData } from './worldLayout';
import {
  INK_LEVELS,
  ROAD_Y_OFFSET,
  buildScenicTestRoadNodes,
  createInitialInkDrawState,
  createInitialKartState,
  findClosestPointOnRoad,
  InkTopDownBrushState,
  generateInkCampaignLevel,
  generateInkRoadLevel,
  rewindInkRoad,
  sampleRoadAtDistance,
  smoothRoadNodesForRacing,
  stepInkTopDownBrush,
  stepKartOnRoad,
  updateInkDrawingStep,
} from './inkRoadMode';

test('generateInkRoadLevel produces distinct replayable levels with obstacles blocking straight line and clear objectives', () => {
  const map = getWorldMapData('glacial-sakura');
  const lvlA = generateInkRoadLevel(101, 'glacial-sakura', map.groundHeightAt);
  const lvlB = generateInkRoadLevel(202, 'glacial-sakura', map.groundHeightAt);

  assert.notEqual(lvlA.start.x, lvlB.start.x);
  assert.notEqual(lvlA.finish.x, lvlB.finish.x);
  assert.ok(lvlA.obstacles.length >= 3);
  assert.equal(lvlA.keystones.length, 2);
  assert.ok(lvlA.boostPads.length >= 1);
  assert.ok(lvlA.inkOrbs.length >= 1);
  assert.ok(lvlA.inkMax > 140);

  for (const ob of lvlA.obstacles) {
    assert.ok(Math.hypot(lvlA.start.x - ob.x, lvlA.start.z - ob.z) > ob.radius + 2);
    assert.ok(Math.hypot(lvlA.finish.x - ob.x, lvlA.finish.z - ob.z) > ob.radius + 2);
    for (const ks of lvlA.keystones) {
      assert.ok(Math.hypot(ks.x - ob.x, ks.z - ob.z) > ob.radius + 2);
    }
  }
});

test('ink drawing places road cleanly below spirit, blocks straight-line cheating, requires keystones, and supports rewind', () => {
  const map = getWorldMapData('emerald-meadow');
  const lvl = generateInkRoadLevel(777, 'emerald-meadow', map.groundHeightAt);
  const draw = createInitialInkDrawState(lvl);

  assert.ok(draw.nodes[0].y <= lvl.start.y - ROAD_Y_OFFSET + 0.01);

  const ob = lvl.obstacles[1];
  const hitRes = updateInkDrawingStep(draw, lvl, ob.x + 1, ob.y + 4, ob.z + 1, 0.016);
  assert.ok(hitRes.pushX !== null && hitRes.pushZ !== null);
  assert.ok(draw.blockedWarningTimer > 0);

  for (let s = 1; s <= 4; s++) {
    updateInkDrawingStep(draw, lvl, lvl.start.x + s * 3.5, lvl.start.y, lvl.start.z, 0.016);
  }

  const needRes = updateInkDrawingStep(
    draw,
    lvl,
    lvl.finish.x,
    lvl.finish.y,
    lvl.finish.z,
    0.016,
  );
  assert.equal(needRes.finishedDraw, false);
  assert.ok(draw.finishNeedsKeystonesTimer > 0);

  const trace = (tx: number, ty: number, tz: number) => {
    const last = draw.nodes[draw.nodes.length - 1];
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      updateInkDrawingStep(
        draw,
        lvl,
        last.x + (tx - last.x) * t,
        last.y + ROAD_Y_OFFSET + (ty - (last.y + ROAD_Y_OFFSET)) * t,
        last.z + (tz - last.z) * t,
        0.016,
      );
    }
  };

  trace(lvl.keystones[0].x, lvl.keystones[0].y, lvl.keystones[0].z);
  assert.equal(lvl.keystones[0].collected, true);

  const lenBeforeRewind = draw.totalLength;
  const rw = rewindInkRoad(draw, lvl, 18);
  assert.equal(rw.rewound, true);
  assert.ok(draw.totalLength < lenBeforeRewind);
  assert.equal(draw.inkRemaining, draw.inkMax);
  assert.equal(draw.outOfInk, false);

  // Verify unlimited ink: drawing well beyond lvl.inkMax * 2.5 continues appending nodes smoothly
  let cursorX = draw.nodes[draw.nodes.length - 1].x;
  const cursorY = draw.nodes[draw.nodes.length - 1].y + ROAD_Y_OFFSET;
  let cursorZ = draw.nodes[draw.nodes.length - 1].z;
  const targetExtendedLen = draw.totalLength + lvl.inkMax * 2.6;
  let stepsGuard = 0;
  while (draw.totalLength < targetExtendedLen && stepsGuard < 1600) {
    cursorZ -= 2.4;
    cursorX += Math.sin(stepsGuard * 0.25) * 0.6;
    const stepRes = updateInkDrawingStep(draw, lvl, cursorX, cursorY, cursorZ, 0.016);
    assert.equal(stepRes.nodeAdded, true);
    assert.equal(draw.outOfInk, false);
    assert.equal(draw.inkRemaining, draw.inkMax);
    stepsGuard++;
  }
  assert.ok(draw.totalLength >= targetExtendedLen);

  // Rewind back to before the extended test loop so keystone/finish trace stays clean
  rewindInkRoad(draw, lvl, draw.totalLength - lenBeforeRewind + 22);

  if (!lvl.keystones[0].collected) {
    trace(lvl.keystones[0].x, lvl.keystones[0].y, lvl.keystones[0].z);
  }
  trace(lvl.keystones[1].x, lvl.keystones[1].y, lvl.keystones[1].z);
  assert.equal(lvl.keystones.every((k) => k.collected), true);

  const fin = updateInkDrawingStep(draw, lvl, lvl.finish.x, lvl.finish.y, lvl.finish.z, 0.016);
  assert.equal(fin.finishedDraw, true);
  assert.equal(draw.completedDraw, true);
});

test('stepKartOnRoad implements real free-driving steering, reverse gear, drift mini-turbo, boost pads, and finish detection', () => {
  const nodes = [
    { x: 0, y: 12, z: 0, dist: 0, isBoost: false },
    { x: 0, y: 12, z: -22, dist: 22, isBoost: true },
    { x: 0, y: 10, z: -45, dist: 45.1, isBoost: false },
    { x: 0, y: 10, z: -70, dist: 70.1, isBoost: false },
  ];

  // 1. Straight driving hits boost pad and reaches finish
  let kart = createInitialKartState(nodes);
  let sawBoost = false;
  for (let i = 0; i < 200 && !kart.finished; i++) {
    const res = stepKartOnRoad(
      kart,
      nodes,
      { throttle: true, brake: false, steerX: 0, drift: false },
      0.03,
    );
    kart = res.next;
    if (res.hitBoostPad) sawBoost = true;
  }
  assert.equal(sawBoost, true);
  assert.equal(kart.finished, true);
  assert.equal(kart.raceOutcome, 'won');

  // 2. Reverse gear works from standstill when braking
  let revKart = createInitialKartState(nodes);
  for (let i = 0; i < 20; i++) {
    revKart = stepKartOnRoad(
      revKart,
      nodes,
      { throttle: false, brake: true, steerX: 0, drift: false },
      0.03,
    ).next;
  }
  assert.ok(revKart.speed < -2);

  // 3. Drifting along a curving arc and releasing triggers Mini-Turbo boost
  const curveNodes = Array.from({ length: 40 }, (_, idx) => {
    const a = idx * 0.04;
    const R = 48;
    const x = R * (1 - Math.cos(a));
    const z = -R * Math.sin(a);
    return { x, y: 12, z, dist: R * a, isBoost: false };
  });
  let driftKart = createInitialKartState(curveNodes);
  for (let i = 0; i < 25; i++) {
    driftKart = stepKartOnRoad(
      driftKart,
      curveNodes,
      { throttle: true, brake: false, steerX: 0.17, drift: false },
      0.03,
    ).next;
  }
  for (let i = 0; i < 32; i++) {
    driftKart = stepKartOnRoad(
      driftKart,
      curveNodes,
      { throttle: true, brake: false, steerX: 0.18, drift: true },
      0.03,
    ).next;
  }
  assert.equal(driftKart.grounded, true);
  assert.equal(driftKart.isDrifting, true);
  assert.ok(driftKart.driftCharge >= 0.65);
  const releaseRes = stepKartOnRoad(
    driftKart,
    curveNodes,
    { throttle: true, brake: false, steerX: 0, drift: false },
    0.03,
  );
  assert.equal(releaseRes.miniTurboTriggered, true);
  assert.ok(releaseRes.next.boostTimer > 0);
});

test('driving off the sky-road edge turns heading freely, goes airborne, falls under gravity, and triggers Defeat', () => {
  const nodes = [
    { x: 0, y: 14, z: 0, dist: 0, isBoost: false },
    { x: 0, y: 14, z: -40, dist: 40, isBoost: false },
    { x: 0, y: 14, z: -90, dist: 90, isBoost: false },
  ];
  let kart = createInitialKartState(nodes);
  let wentAirborne = false;
  let fellOff = false;

  // Accelerate while steering sharply right so the car turns off the right edge and falls!
  for (let i = 0; i < 220 && !fellOff; i++) {
    const res = stepKartOnRoad(
      kart,
      nodes,
      { throttle: true, brake: false, steerX: 1, drift: false },
      0.03,
    );
    kart = res.next;
    if (!kart.grounded) wentAirborne = true;
    if (res.fellOffEdge) fellOff = true;
  }

  assert.equal(wentAirborne, true);
  assert.equal(fellOff, true);
  assert.equal(kart.fellOut, true);
  assert.equal(kart.raceOutcome, 'fell');
  assert.ok(kart.x > 6.5);
});

test('smoothRoadNodesForRacing and buildScenicTestRoadNodes support guided driving through finish', () => {
  const map = getWorldMapData('glacial-sakura');
  const lvl = generateInkRoadLevel(303, 'glacial-sakura', map.groundHeightAt);
  const scenic = buildScenicTestRoadNodes(lvl);
  assert.ok(scenic.length >= 40);
  assert.ok(scenic.some((n) => n.isBoost));

  const smoothed = smoothRoadNodesForRacing(scenic);
  assert.ok(smoothed.length >= 20);
  assert.ok(smoothed.some((n) => n.isBoost));

  // Simulate a human-like driver steering toward lookahead point along scenic spline
  let kart = createInitialKartState(scenic);
  for (let i = 0; i < 750 && !kart.finished && !kart.fellOut; i++) {
    const closest = findClosestPointOnRoad(scenic, kart.x, kart.y, kart.z, kart.progressDist);
    const target = sampleRoadAtDistance(scenic, closest.dist + 8);
    const desiredYaw = Math.atan2(-(target.x - kart.x), -(target.z - kart.z));
    let diff = desiredYaw - kart.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const steerX = Math.max(-1, Math.min(1, -diff * 1.45));
    const sharpCorner = Math.abs(diff) > 0.35;
    kart = stepKartOnRoad(
      kart,
      scenic,
      {
        throttle: !sharpCorner || kart.speed < 20,
        brake: sharpCorner && kart.speed > 26,
        steerX,
        drift: Math.abs(steerX) > 0.55 && kart.speed > 16,
      },
      0.03,
      map.groundHeightAt,
    ).next;
  }
  assert.equal(kart.finished, true);
  assert.equal(kart.raceOutcome, 'won');
});

test('INK_LEVELS provides 10 progressive expanded Ink Road levels with underwater rings in selected levels', () => {
  assert.equal(INK_LEVELS.length, 10);
  const map = getWorldMapData('azure-horizon');

  for (let i = 0; i < INK_LEVELS.length; i++) {
    const spec = INK_LEVELS[i];
    assert.equal(spec.levelNumber, i + 1);
    assert.ok(spec.chordDist >= 225, `Ink Lv ${spec.levelNumber} chordDist should be >= 225m`);
    if (i > 0) {
      assert.ok(
        spec.chordDist > INK_LEVELS[i - 1].chordDist,
        `Ink Lv ${spec.levelNumber} chordDist should increase over Lv ${i}`,
      );
      assert.ok(
        spec.ringRadius <= INK_LEVELS[i - 1].ringRadius,
        `Ink Lv ${spec.levelNumber} ringRadius should tighten or hold`,
      );
      assert.ok(
        spec.obstacleCount >= INK_LEVELS[i - 1].obstacleCount,
        `Ink Lv ${spec.levelNumber} obstacleCount should grow or hold`,
      );
    }

    const lvl = generateInkCampaignLevel(spec.levelNumber, 'azure-horizon', map.groundHeightAt, 0);
    assert.equal(lvl.levelNumber, spec.levelNumber);
    assert.equal(lvl.keystones.length, spec.ringCount);
    assert.equal(lvl.obstacles.length, spec.obstacleCount);
    assert.equal(lvl.boostPads.length, spec.boostCount);

    if ([3, 5, 7, 10].includes(spec.levelNumber)) {
      const uwRings = lvl.keystones.filter((k) => k.isUnderwater && k.y < 0);
      assert.ok(
        uwRings.length >= 1,
        `Ink Lv ${spec.levelNumber} should include at least 1 mandatory underwater Ink Ring`,
      );
    }

    for (const ob of lvl.obstacles) {
      assert.ok(Math.hypot(lvl.start.x - ob.x, lvl.start.z - ob.z) > ob.radius + 2);
      assert.ok(Math.hypot(lvl.finish.x - ob.x, lvl.finish.z - ob.z) > ob.radius + 2);
      for (const ks of lvl.keystones) {
        assert.ok(
          Math.hypot(ks.x - ob.x, ks.z - ob.z) > ob.radius + 2,
          `Ink Lv ${spec.levelNumber} Ring ${ks.id} overlaps Obstacle ${ob.id}`,
        );
      }
    }
  }

  // Verify Lv 1 (intro), Lv 3 (underwater plunge), Lv 6 (Skybridge Crossover), and Lv 10 (1120m+ finale with underwater rings) are all cleanly drivable to Won
  for (const testLevel of [1, 3, 6, 10]) {
    const lvl = generateInkCampaignLevel(testLevel, 'azure-horizon', map.groundHeightAt, 0);
    const scenic = buildScenicTestRoadNodes(lvl);
    assert.ok(scenic.length >= 40);
    if (testLevel === 3 || testLevel === 10) {
      assert.ok(
        scenic.some((n) => n.y < -1.2),
        `Ink Lv ${testLevel} scenic road should dive underwater (< -1.2m)`,
      );
    }

    let kart = createInitialKartState(scenic);
    let droveUnderwater = false;
    const maxSteps = testLevel === 10 ? 5800 : 3800;
    for (let s = 0; s < maxSteps && !kart.finished && !kart.fellOut; s++) {
      const closest = findClosestPointOnRoad(scenic, kart.x, kart.y, kart.z, kart.progressDist);
      const target = sampleRoadAtDistance(scenic, closest.dist + 8.5);
      const horizonTarget = sampleRoadAtDistance(scenic, closest.dist + 22.0);
      const desiredYaw = Math.atan2(-(target.x - kart.x), -(target.z - kart.z));
      const horizonYaw = Math.atan2(-(horizonTarget.x - kart.x), -(horizonTarget.z - kart.z));
      let diff = desiredYaw - kart.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      let horizonDiff = horizonYaw - kart.yaw;
      while (horizonDiff > Math.PI) horizonDiff -= Math.PI * 2;
      while (horizonDiff < -Math.PI) horizonDiff += Math.PI * 2;
      const steerX = Math.max(-1, Math.min(1, -diff * 1.55));
      const sharpCorner = Math.max(Math.abs(diff), Math.abs(horizonDiff)) > 0.34;
      kart = stepKartOnRoad(
        kart,
        scenic,
        {
          throttle: !sharpCorner || kart.speed < 17,
          brake: sharpCorner && kart.speed > 21,
          steerX,
          drift: Math.abs(steerX) > 0.5 && kart.speed > 14,
        },
        0.03,
        map.groundHeightAt,
      ).next;
      if (kart.y < -2.0 && kart.grounded) {
        droveUnderwater = true;
      }
    }
    if (testLevel === 3 || testLevel === 10) {
      assert.equal(droveUnderwater, true, `Ink Lv ${testLevel} kart should drive underwater along submerged road`);
    }
    assert.equal(kart.finished, true, `Ink Lv ${testLevel} scenic road should reach finish cleanly`);
    assert.equal(kart.raceOutcome, 'won', `Ink Lv ${testLevel} scenic road outcome should be won`);
  }
});

test('PC vehicle dynamics: 6-speed sequential gearbox shifts up cleanly, supports reverse gear, and bounds RPM', () => {
  const straightNodes = Array.from({ length: 30 }, (_, i) => ({
    x: 0,
    y: 12,
    z: -i * 15,
    dist: i * 15,
    isBoost: i === 12,
  }));

  let kart = createInitialKartState(straightNodes);
  let maxGearSeen = kart.gear;
  let shiftUpCount = 0;

  for (let i = 0; i < 240 && !kart.finished; i++) {
    const res = stepKartOnRoad(
      kart,
      straightNodes,
      { throttle: true, brake: false, steerX: 0, drift: false },
      0.025,
    );
    kart = res.next;
    if (res.justShiftedUp) shiftUpCount += 1;
    if (kart.gear > maxGearSeen) maxGearSeen = kart.gear;
    assert.ok(kart.rpm >= 0.15 && kart.rpm <= 1.0, `RPM out of range: ${kart.rpm}`);
    assert.ok(Number.isFinite(kart.suspensionY) && Number.isFinite(kart.suspensionPitch));
  }

  assert.ok(shiftUpCount >= 4, `Expected >= 4 sequential upshifts, got ${shiftUpCount}`);
  assert.equal(maxGearSeen, 6, 'Should reach 6th Overdrive gear on boost');

  // Braking to standstill and reversing selects Reverse gear (-1) and pitches nose down
  let brakeKart = createInitialKartState(straightNodes);
  for (let i = 0; i < 60; i++) {
    brakeKart = stepKartOnRoad(
      brakeKart,
      straightNodes,
      { throttle: true, brake: false, steerX: 0, drift: false },
      0.025,
    ).next;
  }
  const accelPitch = brakeKart.suspensionPitch;
  assert.ok(accelPitch > 0.01, `Expected rear squat pitch > 0.01 under acceleration, got ${accelPitch}`);

  for (let i = 0; i < 12; i++) {
    brakeKart = stepKartOnRoad(
      brakeKart,
      straightNodes,
      { throttle: false, brake: true, steerX: 0, drift: false },
      0.025,
    ).next;
  }
  assert.ok(brakeKart.brakeIntensity > 0.6);
  assert.ok(brakeKart.suspensionPitch < 0, `Expected nose dive pitch < 0 under braking, got ${brakeKart.suspensionPitch}`);

  let revKart = createInitialKartState(straightNodes);
  for (let i = 0; i < 28; i++) {
    revKart = stepKartOnRoad(
      revKart,
      straightNodes,
      { throttle: false, brake: true, steerX: 0, drift: false },
      0.025,
    ).next;
  }
  assert.equal(revKart.gear, -1, 'Should engage Reverse gear (-1)');
  assert.ok(revKart.speed < -2.5);
});

test('PC vehicle dynamics: counter-steering maintains an active drift, builds 3-tier charge, and triggers scaled boost', () => {
  const wideTrack = Array.from({ length: 45 }, (_, i) => ({
    x: 0,
    y: 12,
    z: -i * 12,
    dist: i * 12,
    isBoost: false,
  }));

  let kart = createInitialKartState(wideTrack);
  // Build speed first
  for (let i = 0; i < 45; i++) {
    kart = stepKartOnRoad(
      kart,
      wideTrack,
      { throttle: true, brake: false, steerX: 0, drift: false },
      0.025,
      undefined,
      true,
    ).next;
  }

  // Initiate right drift
  for (let i = 0; i < 15; i++) {
    kart = stepKartOnRoad(
      kart,
      wideTrack,
      { throttle: true, brake: false, steerX: 0.75, drift: true },
      0.025,
      undefined,
      true,
    ).next;
  }
  assert.equal(kart.isDrifting, true);
  assert.equal(kart.driftDir, 1);
  const tightYawRate = kart.yawRate;

  // Counter-steer left while holding Space: drift MUST stay active and turn rate widens smoothly!
  for (let i = 0; i < 55; i++) {
    kart = stepKartOnRoad(
      kart,
      wideTrack,
      { throttle: true, brake: false, steerX: -0.65, drift: true },
      0.025,
      undefined,
      true,
    ).next;
  }
  assert.equal(kart.isDrifting, true, 'Counter-steering while holding Space should keep drift active');
  assert.equal(kart.driftDir, 1, 'Drift direction remains locked while counter-steering');
  assert.ok(kart.yawRate > tightYawRate, 'Counter-steering should open up yawRate compared to tightening right');
  assert.ok(kart.driftTier >= 2, `Expected at least Tier 2 Super Drift charge, got tier ${kart.driftTier}`);
  assert.ok(kart.tireSlipIntensity > 0.5, 'Drifting should emit high tire slip intensity');

  const release = stepKartOnRoad(
    kart,
    wideTrack,
    { throttle: true, brake: false, steerX: 0, drift: false },
    0.025,
    undefined,
    true,
  );
  assert.equal(release.miniTurboTriggered, true);
  assert.ok(release.driftTierReleased >= 2);
  assert.ok(release.next.boostTimer >= 1.5);
});

test('deeper lakes and much wider road geometry meet design invariants', async () => {
  const { GLADE_LAKES } = await import('../world/gladeBiomes');
  const { ROAD_HALF_WIDTH, ROAD_MODIFIER_META, ROAD_MODIFIER_ORDER } = await import('./inkRoadMode');

  assert.ok(ROAD_HALF_WIDTH >= 9.0, `Expected wide ROAD_HALF_WIDTH >= 9.0, got ${ROAD_HALF_WIDTH}`);
  assert.ok(GLADE_LAKES.length >= 5);
  for (const lake of GLADE_LAKES) {
    assert.ok(
      lake.maxDepth >= 8.0,
      `Expected deep lake ${lake.id} maxDepth >= 8.0m, got ${lake.maxDepth}`,
    );
  }

  // Verify fixed unmistakable color coding across all 7 modifiers (including Golden Rare Wildcard)
  assert.equal(ROAD_MODIFIER_ORDER.length, 7);
  assert.equal(ROAD_MODIFIER_META.boost.cssHex, '#22c55e'); // Green
  assert.equal(ROAD_MODIFIER_META['moon-bounce'].cssHex, '#a855f7'); // Violet
  assert.equal(ROAD_MODIFIER_META['magnet-grip'].cssHex, '#06b6d4'); // Cyan
  assert.equal(ROAD_MODIFIER_META['hydro-jet'].cssHex, '#2563eb'); // Blue
  assert.equal(ROAD_MODIFIER_META['drift-blaze'].cssHex, '#f97316'); // Orange
  assert.equal(ROAD_MODIFIER_META['chrono-pulse'].cssHex, '#ec4899'); // Magenta
  assert.equal(ROAD_MODIFIER_META['golden-chaos'].cssHex, '#fbbf24'); // Royal Gold Rare
});

test('underwater kart slows down significantly unless Blue Hydro Jet modifier is active', async () => {
  const dryNodes = Array.from({ length: 30 }, (_, i) => ({
    x: 0,
    y: 8,
    z: -i * 15,
    dist: i * 15,
    isBoost: false,
  }));
  const submergedNodes = Array.from({ length: 30 }, (_, i) => ({
    x: 0,
    y: -4.5,
    z: -i * 15,
    dist: i * 15,
    isBoost: false,
  }));
  const hydroSubmergedNodes = Array.from({ length: 30 }, (_, i) => ({
    x: 0,
    y: -4.5,
    z: -i * 15,
    dist: i * 15,
    isBoost: i === 2,
    modifier: i === 2 ? ('hydro-jet' as const) : undefined,
  }));

  let dryKart = createInitialKartState(dryNodes);
  let wetKart = createInitialKartState(submergedNodes);
  let hydroKart = createInitialKartState(hydroSubmergedNodes);

  for (let i = 0; i < 120; i++) {
    dryKart = stepKartOnRoad(
      dryKart,
      dryNodes,
      { throttle: true, brake: false, steerX: 0, drift: false },
      0.03,
    ).next;
    wetKart = stepKartOnRoad(
      wetKart,
      submergedNodes,
      { throttle: true, brake: false, steerX: 0, drift: false },
      0.03,
    ).next;
    hydroKart = stepKartOnRoad(
      hydroKart,
      hydroSubmergedNodes,
      { throttle: true, brake: false, steerX: 0, drift: false },
      0.03,
    ).next;
  }

  assert.equal(dryKart.isSubmerged, false);
  assert.equal(wetKart.isSubmerged, true);
  assert.ok(
    wetKart.speed < dryKart.speed * 0.68,
    `Expected submerged speed (${wetKart.speed.toFixed(2)}) < 68% of dry speed (${dryKart.speed.toFixed(2)})`,
  );
  assert.ok(
    hydroKart.speed > wetKart.speed * 1.45,
    `Expected Hydro Jet underwater speed (${hydroKart.speed.toFixed(2)}) to crush submerged drag (${wetKart.speed.toFixed(2)})`,
  );
});

test('all 6 creative modifiers trigger distinct physics effects on the Spirit Kart', () => {
  // 1. Moon Bounce launches kart skyward with low gravity
  const moonTrack = Array.from({ length: 24 }, (_, i) => ({
    x: 0,
    y: 12,
    z: -i * 12,
    dist: i * 12,
    isBoost: i === 3,
    modifier: i === 3 ? ('moon-bounce' as const) : undefined,
  }));
  let moonKart = createInitialKartState(moonTrack);
  let moonLaunched = false;
  let peakMoonY = 12;
  for (let i = 0; i < 110; i++) {
    const res = stepKartOnRoad(
      moonKart,
      moonTrack,
      { throttle: true, brake: false, steerX: 0, drift: false },
      0.03,
    );
    moonKart = res.next;
    if (res.hitModifier === 'moon-bounce') moonLaunched = true;
    if (moonKart.y > peakMoonY) peakMoonY = moonKart.y;
  }
  assert.equal(moonLaunched, true);
  assert.ok(peakMoonY > 14.2, `Expected Moon Bounce hop peak > 14.2m, got ${peakMoonY.toFixed(2)}`);

  // 2. Drift Blaze supercharges drift meter significantly faster than normal
  const blazeTrack = Array.from({ length: 30 }, (_, i) => ({
    x: 0,
    y: 12,
    z: -i * 12,
    dist: i * 12,
    isBoost: i === 2,
    modifier: i === 2 ? ('drift-blaze' as const) : undefined,
  }));
  const normalTrack = blazeTrack.map((n) => ({ ...n, isBoost: false, modifier: undefined }));
  let blazeKart = createInitialKartState(blazeTrack);
  let baseKart = createInitialKartState(normalTrack);
  for (let i = 0; i < 38; i++) {
    blazeKart = stepKartOnRoad(
      blazeKart,
      blazeTrack,
      { throttle: true, brake: false, steerX: 0, drift: false },
      0.025,
      undefined,
      true,
    ).next;
    baseKart = stepKartOnRoad(
      baseKart,
      normalTrack,
      { throttle: true, brake: false, steerX: 0, drift: false },
      0.025,
      undefined,
      true,
    ).next;
  }
  for (let i = 0; i < 20; i++) {
    blazeKart = stepKartOnRoad(
      blazeKart,
      blazeTrack,
      { throttle: true, brake: false, steerX: 0.7, drift: true },
      0.025,
      undefined,
      true,
    ).next;
    baseKart = stepKartOnRoad(
      baseKart,
      normalTrack,
      { throttle: true, brake: false, steerX: 0.7, drift: true },
      0.025,
      undefined,
      true,
    ).next;
  }
  assert.ok(
    blazeKart.driftCharge > baseKart.driftCharge * 1.4,
    `Expected Drift Blaze charge (${blazeKart.driftCharge.toFixed(2)}) > 1.4x base (${baseKart.driftCharge.toFixed(2)})`,
  );

  // 3. Magnet Rail & Chrono Pulse activate their timers cleanly
  for (const mod of ['magnet-grip', 'chrono-pulse'] as const) {
    const track = Array.from({ length: 24 }, (_, i) => ({
      x: 0,
      y: 12,
      z: -i * 12,
      dist: i * 12,
      isBoost: i === 2,
      modifier: i === 2 ? mod : undefined,
    }));
    let k = createInitialKartState(track);
    let sawMod = false;
    for (let i = 0; i < 70; i++) {
      const res = stepKartOnRoad(
        k,
        track,
        { throttle: true, brake: false, steerX: 0, drift: false },
        0.03,
        undefined,
        true,
      );
      k = res.next;
      if (res.hitModifier === mod) sawMod = true;
    }
    assert.equal(sawMod, true, `Expected ${mod} modifier to trigger on track`);
  }
});

test('per-level road rules gate Finish unlock until both required rings and special level rule are satisfied', async () => {
  const { evaluateInkRoadRule, isInkFinishUnlocked } = await import('./inkRoadMode');
  const map = getWorldMapData('azure-horizon');

  // Every one of the 10 campaign levels must define a roadRule and fixed-color modifier rings
  for (let lvlNum = 1; lvlNum <= 10; lvlNum++) {
    const lvl = generateInkCampaignLevel(lvlNum, 'azure-horizon', map.groundHeightAt, 0);
    assert.ok(lvl.roadRule.title.length > 0, `Lv ${lvlNum} should have a roadRule title`);
    assert.ok(lvl.roadRule.description.length > 0, `Lv ${lvlNum} should have a roadRule description`);
    assert.ok(lvl.boostPads.length >= 1, `Lv ${lvlNum} should have fixed-color modifier rings`);
  }

  // Test Lv 2 (require-modifier: must paint a Green Nitro Boost ring):
  // Finish must remain hidden/locked even after collecting all required Gold rings if rule isn't satisfied!
  const lvl2 = generateInkCampaignLevel(2, 'azure-horizon', map.groundHeightAt, 0);
  const draw2 = createInitialInkDrawState(lvl2);
  assert.equal(isInkFinishUnlocked(lvl2, draw2), false);

  // Draw at least 4 nodes and mark all required keystones collected, WITHOUT painting the required boost modifier
  for (let s = 1; s <= 4; s++) {
    draw2.nodes.push({
      x: lvl2.start.x + s * 4,
      y: lvl2.start.y - ROAD_Y_OFFSET,
      z: lvl2.start.z - s * 4,
      dist: s * 5.65,
      isBoost: false,
    });
    draw2.totalLength = s * 5.65;
  }
  lvl2.keystones.forEach((k) => {
    k.collected = true;
  });
  const statusBefore = evaluateInkRoadRule(lvl2, draw2);
  assert.equal(statusBefore.satisfied, false);
  assert.equal(isInkFinishUnlocked(lvl2, draw2), false);

  // Attempting to fly into finish should be blocked with finishNeedsRuleTimer
  const blockedFin = updateInkDrawingStep(
    draw2,
    lvl2,
    lvl2.finish.x,
    lvl2.finish.y,
    lvl2.finish.z,
    0.016,
  );
  assert.equal(blockedFin.finishedDraw, false);
  assert.ok(draw2.finishNeedsRuleTimer > 0);

  // Now paint a node with the required modifier
  draw2.nodes.push({
    x: lvl2.boostPads[0].x,
    y: lvl2.boostPads[0].y - ROAD_Y_OFFSET,
    z: lvl2.boostPads[0].z,
    dist: draw2.totalLength + 5,
    isBoost: true,
    modifier: lvl2.roadRule.requiredModifier ?? 'boost',
  });
  assert.equal(evaluateInkRoadRule(lvl2, draw2).satisfied, true);
  assert.equal(isInkFinishUnlocked(lvl2, draw2), true);

  // Now flying into Finish succeeds
  const unlockedFin = updateInkDrawingStep(
    draw2,
    lvl2,
    lvl2.finish.x,
    lvl2.finish.y,
    lvl2.finish.z,
    0.016,
  );
  assert.equal(unlockedFin.finishedDraw, true);
});

test('Sci-Fi Mode Hologram Road delivers high-speed hyper-car launch & cruise while preserving underwater slowdown', () => {
  const dryRoad = Array.from({ length: 60 }, (_, i) => ({
    x: 0,
    y: 12,
    z: -i * 18,
    dist: i * 18,
    isBoost: false,
  }));
  const wetRoad = Array.from({ length: 60 }, (_, i) => ({
    x: 0,
    y: -4.5,
    z: -i * 18,
    dist: i * 18,
    isBoost: false,
  }));

  let classicKart = createInitialKartState(dryRoad);
  let sciFiDryKart = createInitialKartState(dryRoad);
  let sciFiWetKart = createInitialKartState(wetRoad);

  for (let i = 0; i < 120; i++) {
    classicKart = stepKartOnRoad(
      classicKart,
      dryRoad,
      { throttle: true, brake: false, steerX: 0, drift: false },
      0.03,
      undefined,
      false,
      false,
    ).next;
    sciFiDryKart = stepKartOnRoad(
      sciFiDryKart,
      dryRoad,
      { throttle: true, brake: false, steerX: 0, drift: false },
      0.03,
      undefined,
      false,
      true,
    ).next;
    sciFiWetKart = stepKartOnRoad(
      sciFiWetKart,
      wetRoad,
      { throttle: true, brake: false, steerX: 0, drift: false },
      0.03,
      undefined,
      false,
      true,
    ).next;
  }

  assert.ok(
    sciFiDryKart.speed > 40.0,
    `Expected Sci-Fi Hologram Road top cruise > 40 m/s (~296 km/h), got ${sciFiDryKart.speed.toFixed(2)}`,
  );
  assert.ok(
    sciFiDryKart.speed > classicKart.speed * 1.45,
    `Expected Sci-Fi speed (${sciFiDryKart.speed.toFixed(2)}) > 1.45x classic speed (${classicKart.speed.toFixed(2)})`,
  );
  assert.ok(
    sciFiWetKart.speed < sciFiDryKart.speed * 0.60,
    `Expected Sci-Fi underwater speed (${sciFiWetKart.speed.toFixed(2)}) < 60% of dry speed (${sciFiDryKart.speed.toFixed(2)})`,
  );
});

test('all 10 Ink Road campaign levels are substantially longer and feature Golden Rare Wildcard rings', async () => {
  const { INK_LEVELS, generateInkCampaignLevel } = await import('./inkRoadMode');
  const map = getWorldMapData('azure-horizon');

  assert.equal(INK_LEVELS.length, 10);
  assert.ok(INK_LEVELS[0].chordDist >= 330, `Lv 1 should be >= 330m, got ${INK_LEVELS[0].chordDist}`);
  assert.ok(INK_LEVELS[9].chordDist >= 980, `Lv 10 should be >= 980m, got ${INK_LEVELS[9].chordDist}`);

  for (let i = 1; i < INK_LEVELS.length; i++) {
    assert.ok(
      INK_LEVELS[i].chordDist > INK_LEVELS[i - 1].chordDist,
      `Level ${i + 1} chordDist (${INK_LEVELS[i].chordDist}) must exceed Level ${i} (${INK_LEVELS[i - 1].chordDist})`,
    );
  }

  for (const spec of INK_LEVELS) {
    const lvl = generateInkCampaignLevel(spec.levelNumber, 'azure-horizon', map.groundHeightAt, 0);
    assert.ok(
      lvl.boostPads.some((bp) => bp.modifierType === 'golden-chaos'),
      `Level ${spec.levelNumber} should include a Golden Rare Wildcard ring`,
    );
    assert.ok(
      Math.abs(lvl.finish.x) < 960 && Math.abs(lvl.finish.z) < 960,
      `Lv ${spec.levelNumber} finish inside map`,
    );
  }
});

test('Golden Rare Wildcard ring rolls all 6 fair-yet-wild effects cleanly without breaking physics', async () => {
  const { GOLDEN_CHAOS_ORDER, GOLDEN_CHAOS_EFFECTS, rollGoldenChaosEffect } = await import('./inkRoadMode');

  assert.equal(GOLDEN_CHAOS_ORDER.length, 6);
  const rolledIds = new Set(
    GOLDEN_CHAOS_ORDER.map((_, idx) => rollGoldenChaosEffect((idx + 0.5) / 6).id),
  );
  assert.equal(rolledIds.size, 6, 'rollGoldenChaosEffect should reach all 6 wildcard effects');

  const positiveCount = GOLDEN_CHAOS_ORDER.filter((id) => GOLDEN_CHAOS_EFFECTS[id].isPositive).length;
  const wildCount = GOLDEN_CHAOS_ORDER.length - positiveCount;
  assert.equal(positiveCount, 3, 'Should have 3 dramatic lucky buffs');
  assert.equal(wildCount, 3, 'Should have 3 spicy survivable twists');

  const chaosTrack = Array.from({ length: 30 }, (_, i) => ({
    x: 0,
    y: 12,
    z: -i * 14,
    dist: i * 14,
    isBoost: i === 3,
    modifier: i === 3 ? ('golden-chaos' as const) : undefined,
  }));

  const speedsByEffect: Record<string, number> = {};
  for (let idx = 0; idx < 6; idx++) {
    let k = createInitialKartState(chaosTrack);
    let triggeredId: string | null = null;
    for (let s = 0; s < 75; s++) {
      const res = stepKartOnRoad(
        k,
        chaosTrack,
        { throttle: true, brake: false, steerX: 0, drift: false },
        0.03,
        undefined,
        true,
        false,
        (idx + 0.5) / 6,
      );
      k = res.next;
      if (res.hitChaosEffect) triggeredId = res.hitChaosEffect.id;
      assert.ok(Number.isFinite(k.x) && Number.isFinite(k.y) && Number.isFinite(k.speed));
    }
    assert.equal(triggeredId, GOLDEN_CHAOS_ORDER[idx]);
    speedsByEffect[triggeredId!] = k.speed;
  }

  assert.ok(
    speedsByEffect['solar-overdrive'] > speedsByEffect['heavy-anvil'] + 7.5,
    `Solar Overdrive (${speedsByEffect['solar-overdrive'].toFixed(1)}) should be much faster on flat than Heavy Anvil (${speedsByEffect['heavy-anvil'].toFixed(1)})`,
  );
  assert.ok(
    speedsByEffect['heavy-anvil'] > 12.0,
    `Heavy Anvil (${speedsByEffect['heavy-anvil'].toFixed(1)}) must still be completely drivable and never game-breaking`,
  );

  // Verify Mirror Steer inverts yaw direction compared to normal steering while granting adrenaline speed
  let normalSteer = createInitialKartState(chaosTrack);
  let mirrorSteer = createInitialKartState(chaosTrack);
  for (let s = 0; s < 90; s++) {
    normalSteer = stepKartOnRoad(
      normalSteer,
      chaosTrack,
      { throttle: true, brake: false, steerX: s > 55 ? 0.55 : 0, drift: false },
      0.03,
      undefined,
      true,
      false,
      0.05,
    ).next;
    mirrorSteer = stepKartOnRoad(
      mirrorSteer,
      chaosTrack,
      { throttle: true, brake: false, steerX: s > 55 ? 0.55 : 0, drift: false },
      0.03,
      undefined,
      true,
      false,
      0.95,
    ).next;
  }
  assert.ok(
    normalSteer.yaw < -0.02 && mirrorSteer.yaw > 0.02,
    `Mirror Steer should invert yaw direction (normal=${normalSteer.yaw.toFixed(3)}, mirror=${mirrorSteer.yaw.toFixed(3)})`,
  );
});

test('asymmetric climb-vs-dive gravity trade-off: short hump is slower than flat, long climb+dive+runoff beats flat', () => {
  const buildRoadFromProfile = (
    totalHoriz: number,
    stepLen: number,
    heightFn: (d: number) => number,
  ) => {
    const nodes: Array<{ x: number; y: number; z: number; dist: number; isBoost: boolean }> = [];
    let dist = 0;
    const count = Math.round(totalHoriz / stepLen);
    for (let i = 0; i <= count; i++) {
      const z = -i * stepLen;
      const y = heightFn(i * stepLen);
      if (i > 0) {
        const prev = nodes[i - 1];
        dist += Math.hypot(0, y - prev.y, z - prev.z);
      }
      nodes.push({ x: 0, y, z, dist, isBoost: false });
    }
    return nodes;
  };

  const timeRoad = (nodes: ReturnType<typeof buildRoadFromProfile>) => {
    let k = createInitialKartState(nodes);
    const dt = 0.02;
    let peakDownhillOverdrive = 0;
    for (let s = 0; s < 2500 && !k.finished; s++) {
      k = stepKartOnRoad(
        k,
        nodes,
        { throttle: true, brake: false, steerX: 0, drift: false },
        dt,
        undefined,
        true,
        false,
      ).next;
      if (k.downhillOverdrive > peakDownhillOverdrive) peakDownhillOverdrive = k.downhillOverdrive;
    }
    assert.equal(k.finished, true, 'Kart should finish profile road');
    return { time: k.elapsedTime, peakDownhillOverdrive };
  };

  // Case 1: SHORT 140m course — flat line vs quick up-and-down hump (too short to repay the climb penalty!)
  const shortFlat = buildRoadFromProfile(140, 5, () => 14);
  const shortHump = buildRoadFromProfile(140, 5, (d) => {
    if (d < 20 || d > 120) return 14;
    const u = (d - 20) / 100;
    return 14 + Math.sin(u * Math.PI) * 14.5;
  });
  const shortFlatRes = timeRoad(shortFlat);
  const shortHumpRes = timeRoad(shortHump);
  assert.ok(
    shortHumpRes.time > shortFlatRes.time + 0.15,
    `Short hump (${shortHumpRes.time.toFixed(2)}s) should be SLOWER than flat line (${shortFlatRes.time.toFixed(2)}s)`,
  );

  // Case 2: LONG 440m course — flat line vs tall climb + sustained long downhill dive & overdrive flat runoff!
  const longFlat = buildRoadFromProfile(440, 5, () => 14);
  const longClimbDive = buildRoadFromProfile(440, 5, (d) => {
    if (d <= 20) return 14;
    if (d <= 120) {
      const u = (d - 20) / 100;
      return 14 + (0.5 - 0.5 * Math.cos(u * Math.PI)) * 22;
    }
    if (d <= 360) {
      const u = (d - 120) / 240;
      return 36 - (0.5 - 0.5 * Math.cos(u * Math.PI)) * 30;
    }
    return 6;
  });
  const longFlatRes = timeRoad(longFlat);
  const longDiveRes = timeRoad(longClimbDive);
  assert.ok(
    longDiveRes.peakDownhillOverdrive > 0.65,
    `Long dive should build high downhillOverdrive, got ${longDiveRes.peakDownhillOverdrive.toFixed(2)}`,
  );
  assert.ok(
    longDiveRes.time < longFlatRes.time - 0.25,
    `Long climb-then-dive (${longDiveRes.time.toFixed(2)}s) should BEAT flat line (${longFlatRes.time.toFixed(2)}s)`,
  );
});

test('stepInkTopDownBrush moves screen-relative, pauses calmly when idle, and supports Rise/Dive + target height guidance', () => {
  const flatGround = () => 0;
  let state: InkTopDownBrushState = {
    x: 0,
    y: 16,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    yawRate: 0,
    pitchRate: 0,
    rollRate: 0,
    speed: 0,
    accel: 0,
    elapsed: 0,
    slipAngle: 0,
    angleOfAttack: 0,
    gLoad: 0,
    windStreamFactor: 0,
    skimIntensity: 0,
    surgeFactor: 0,
    cloudFactor: 0,
    thermalFactor: 0,
    flapIntensity: 0.12,
    tailPhase: 0,
    isSwimming: false,
    swimFactor: 0,
    submersionDepth: 0,
  };

  // 1. Screen-space movement rotated by cameraYaw = Math.PI / 2 (camera facing -X)
  const camYaw = Math.PI / 2;
  for (let i = 0; i < 30; i++) {
    state = stepInkTopDownBrush(
      state,
      { screenX: 0, screenForward: 1, verticalInput: 0, cameraYaw: camYaw },
      flatGround,
      [],
      500,
      0.02,
    );
  }
  assert.ok(state.x < -5, `Expected screenForward=1 at cameraYaw=PI/2 to move -X, got x=${state.x.toFixed(2)}`);
  assert.ok(Math.abs(state.z) < 0.25, `Expected negligible Z drift, got z=${state.z.toFixed(2)}`);
  assert.ok(Math.abs(state.roll) <= 0.28 + 1e-4, `Expected gentle non-intense roll, got ${state.roll.toFixed(3)}`);

  // Screen-right at cameraYaw = PI/2 points toward -Z
  const zBeforeRight = state.z;
  for (let i = 0; i < 25; i++) {
    state = stepInkTopDownBrush(
      state,
      { screenX: 1, screenForward: 0, verticalInput: 0, cameraYaw: camYaw },
      flatGround,
      [],
      500,
      0.02,
    );
  }
  assert.ok(state.z < zBeforeRight - 3, `Expected screenX=1 at cameraYaw=PI/2 to steer -Z`);

  // 2. Releasing input calmly pauses the brush to rest (chill puzzle hover)
  for (let i = 0; i < 60; i++) {
    state = stepInkTopDownBrush(
      state,
      { screenX: 0, screenForward: 0, verticalInput: 0, cameraYaw: camYaw },
      flatGround,
      [],
      500,
      0.02,
    );
  }
  assert.equal(state.speed, 0, 'Brush should settle to a calm stop when no direction is pressed');

  // 3. Manual Rise/Dive changes altitude smoothly (and supports diving below WATER_LEVEL)
  const yStart = state.y;
  for (let i = 0; i < 40; i++) {
    state = stepInkTopDownBrush(
      state,
      { screenX: 0, screenForward: 0, verticalInput: 1, cameraYaw: 0 },
      flatGround,
      [],
      500,
      0.02,
    );
  }
  assert.ok(state.y > yStart + 6, `Rise input should climb cleanly, got y=${state.y.toFixed(2)}`);

  const yHigh = state.y;
  for (let i = 0; i < 130; i++) {
    state = stepInkTopDownBrush(
      state,
      { screenX: 0, screenForward: 0, verticalInput: -1, cameraYaw: -Math.PI / 2 },
      () => -8,
      [],
      500,
      0.02,
    );
  }
  assert.ok(state.y < yHigh - 12 && state.isSwimming, `Dive input should descend cleanly into water, got y=${state.y.toFixed(2)}`);

  // 4. Gentle auto-guidance steers altitude toward a nearby target ring when verticalInput = 0
  const yBeforeGuide = state.y;
  const nearTarget = [{ x: state.x + 12, y: 20, z: state.z }];
  for (let i = 0; i < 45; i++) {
    state = stepInkTopDownBrush(
      state,
      { screenX: 1, screenForward: 0, verticalInput: 0, cameraYaw: 0 },
      () => -8,
      nearTarget,
      500,
      0.02,
    );
  }
  assert.ok(
    state.y > yBeforeGuide + 3.5,
    `Expected gentle vertical guidance toward nearby ring at y=20, moved from ${yBeforeGuide.toFixed(2)} to ${state.y.toFixed(2)}`,
  );
});



