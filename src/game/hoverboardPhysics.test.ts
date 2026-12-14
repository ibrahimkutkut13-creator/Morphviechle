import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROAD_INK_TYPE_META,
  ROAD_INK_TYPE_ORDER,
  RoadInkType,
  createInitialHoverboardState,
  cycleRoadInkType,
  predictHoverboardLanding,
  queryHoverboardRoadSurface,
  rateLandingError,
  stepHoverboardOnRoad,
} from './hoverboardPhysics';
import {
  applyAxisDeadzone,
  createEmptyGamepadSnapshot,
  mapRawGamepad,
} from './gamepadInput';
import {
  INK_LEVELS,
  RoadNode,
  createInitialInkDrawState,
  generateInkCampaignLevel,
  rewindInkRoad,
  smoothRoadNodesForRacing,
  updateInkDrawingStep,
} from './inkRoadMode';
import {
  DEFAULT_LOADOUT,
  formatLoadoutSummary,
  normalizeLoadout,
} from './loadout';

function buildStraightRoad(
  count: number,
  stepLen: number,
  roadType: RoadInkType,
  y = 14,
): RoadNode[] {
  return Array.from({ length: count }, (_, i) => ({
    x: 0,
    y,
    z: -i * stepLen,
    dist: i * stepLen,
    isBoost: false,
    roadType,
  }));
}

test('3-color holo ink metadata and cycling cover Cyan Speed, Gold Aerial, and Emerald Control', () => {
  assert.deepEqual(ROAD_INK_TYPE_ORDER, ['speed', 'aerial', 'control']);
  assert.equal(cycleRoadInkType('speed', 1), 'aerial');
  assert.equal(cycleRoadInkType('aerial', 1), 'control');
  assert.equal(cycleRoadInkType('control', 1), 'speed');
  assert.equal(cycleRoadInkType('speed', -1), 'control');

  // Verify distinct mechanical trade-offs
  assert.ok(ROAD_INK_TYPE_META.speed.speedMult > ROAD_INK_TYPE_META.aerial.speedMult);
  assert.ok(ROAD_INK_TYPE_META.speed.speedMult > ROAD_INK_TYPE_META.control.speedMult);
  assert.ok(ROAD_INK_TYPE_META.aerial.perfectBoostMult > ROAD_INK_TYPE_META.speed.perfectBoostMult);
  assert.ok(ROAD_INK_TYPE_META.aerial.jumpMult > ROAD_INK_TYPE_META.speed.jumpMult);
  assert.ok(ROAD_INK_TYPE_META.control.gripMult > ROAD_INK_TYPE_META.speed.gripMult * 2.0);
  assert.ok(ROAD_INK_TYPE_META.control.gripMult > ROAD_INK_TYPE_META.aerial.gripMult * 2.0);
});

test('Drone hold-to-paint consumes finite ink, creates clean floating gaps when released, and refills via orbs & rewind', () => {
  const flatGround = () => 2;
  const level = generateInkCampaignLevel(1, 'glacial-sakura', flatGround);
  // Every level must ship with generous ink (> 1.4x start-to-finish chord distance)
  for (const spec of INK_LEVELS) {
    const lvl = generateInkCampaignLevel(spec.levelNumber, 'glacial-sakura', flatGround);
    const chord = Math.hypot(
      lvl.finish.x - lvl.start.x,
      lvl.finish.z - lvl.start.z,
    );
    assert.ok(
      lvl.inkMax >= chord * 1.4,
      `Level ${spec.levelNumber} inkMax (${lvl.inkMax}) must exceed 1.4x chord (${chord.toFixed(0)})`,
    );
  }

  const draw = createInitialInkDrawState(level);
  const startInk = draw.inkRemaining;
  assert.ok(startInk > 0);

  // Paint 40m of Cyan Speed road while holding ink button
  for (let i = 1; i <= 10; i++) {
    updateInkDrawingStep(
      draw,
      level,
      level.start.x,
      level.start.y + 4,
      level.start.z - i * 4,
      0.016,
      flatGround,
      { limitedInk: true, paintHeld: true, activeRoadType: 'speed' },
    );
  }
  const inkAfterFirstStrip = draw.inkRemaining;
  const nodesAfterFirstStrip = draw.nodes.length;
  assert.ok(inkAfterFirstStrip < startInk - 25, 'Painting with limitedInk should consume ink');
  assert.equal(draw.nodes[draw.nodes.length - 1].roadType, 'speed');

  // Release ink button and fly 24m across air gap -> MUST NOT spend ink or add road nodes
  for (let i = 11; i <= 16; i++) {
    updateInkDrawingStep(
      draw,
      level,
      level.start.x,
      level.start.y + 4,
      level.start.z - i * 4,
      0.016,
      flatGround,
      { limitedInk: true, paintHeld: false, activeRoadType: 'aerial' },
    );
  }
  assert.equal(draw.inkRemaining, inkAfterFirstStrip, 'Releasing ink must not consume ink');
  assert.equal(draw.nodes.length, nodesAfterFirstStrip, 'Releasing ink must not place road nodes');
  assert.equal(draw.wasGapPending, true, 'Gap break flag should be armed while coasting');

  // Hold ink again in Gold Aerial color -> creates disconnected node with gapBreak = true!
  updateInkDrawingStep(
    draw,
    level,
    level.start.x,
    level.start.y + 4,
    level.start.z - 17 * 4,
    0.016,
    flatGround,
    { limitedInk: true, paintHeld: true, activeRoadType: 'aerial' },
  );
  const gapNode = draw.nodes[draw.nodes.length - 1];
  assert.equal(gapNode.gapBreak, true, 'Resuming ink after coasting must mark a floating gapBreak');
  assert.equal(gapNode.roadType, 'aerial');
  assert.ok(
    inkAfterFirstStrip - draw.inkRemaining <= 2.0,
    `Bridging across 28m empty air gap should only cost anchor pad (<=2m), spent ${(inkAfterFirstStrip - draw.inkRemaining).toFixed(2)}m`,
  );

  // Paint another 20m of Emerald Control road
  for (let i = 18; i <= 22; i++) {
    updateInkDrawingStep(
      draw,
      level,
      level.start.x,
      level.start.y + 4,
      level.start.z - i * 4,
      0.016,
      flatGround,
      { limitedInk: true, paintHeld: true, activeRoadType: 'control' },
    );
  }

  // Rewind should refund ink in limitedInk mode
  const inkBeforeRewind = draw.inkRemaining;
  const rw = rewindInkRoad(draw, level, 14, true);
  assert.equal(rw.rewound, true);
  assert.ok(draw.inkRemaining > inkBeforeRewind, 'Rewinding road should refund finite ink');

  // Verify smoothRoadNodesForRacing preserves gapBreak and roadTypes cleanly
  const smoothed = smoothRoadNodesForRacing(draw.nodes);
  assert.ok(
    smoothed.some((n) => n.gapBreak === true),
    'Smoothed road must preserve disconnected floating gap breaks',
  );
  assert.ok(
    smoothed.some((n) => n.roadType === 'speed') &&
      smoothed.some((n) => n.roadType === 'aerial'),
    'Smoothed road must preserve 3-color road types',
  );
});

test('Hoverboard 3-color road physics: Cyan is fastest, Emerald carves sharpest, Gold grants huge Perfect Landing boost', () => {
  const cyanRoad = buildStraightRoad(80, 10, 'speed');
  const goldRoad = buildStraightRoad(80, 10, 'aerial');
  const emeraldRoad = buildStraightRoad(80, 10, 'control');

  // 1. Top speed comparison: Cyan Speed > Gold Aero > Emerald Control
  let hbCyan = createInitialHoverboardState(cyanRoad);
  let hbGold = createInitialHoverboardState(goldRoad);
  let hbEmerald = createInitialHoverboardState(emeraldRoad);

  for (let i = 0; i < 180; i++) {
    hbCyan = stepHoverboardOnRoad(
      hbCyan,
      cyanRoad,
      { steerX: 0, jumpPressed: false, flipHold: false, dropHold: false, airRoll: 0 },
      0.03,
    ).next;
    hbGold = stepHoverboardOnRoad(
      hbGold,
      goldRoad,
      { steerX: 0, jumpPressed: false, flipHold: false, dropHold: false, airRoll: 0 },
      0.03,
    ).next;
    hbEmerald = stepHoverboardOnRoad(
      hbEmerald,
      emeraldRoad,
      { steerX: 0, jumpPressed: false, flipHold: false, dropHold: false, airRoll: 0 },
      0.03,
    ).next;
  }

  assert.ok(
    hbCyan.speed > hbGold.speed + 2.0 && hbCyan.speed > hbEmerald.speed + 2.8,
    `Cyan (${hbCyan.speed.toFixed(1)}) should be fastest vs Gold (${hbGold.speed.toFixed(1)}) and Emerald (${hbEmerald.speed.toFixed(1)})`,
  );
  // Controllable surf pace check: cruise speeds stay calm (~17-28 m/s = ~61-100 km/h)
  assert.ok(
    hbGold.speed >= 17 && hbGold.speed <= 26,
    `Recalibrated hoverboard Gold cruise (${hbGold.speed.toFixed(1)} m/s) should stay in controllable surf band [17, 26]`,
  );

  // 2. Carving Grip comparison: Emerald Control aligns velocity tightly to board heading vs slippery Cyan
  let carveCyan = createInitialHoverboardState(cyanRoad);
  let carveEmerald = createInitialHoverboardState(emeraldRoad);
  carveCyan.speed = 36;
  carveCyan.vz = -36;
  carveEmerald.speed = 36;
  carveEmerald.vz = -36;

  for (let i = 0; i < 20; i++) {
    carveCyan = stepHoverboardOnRoad(
      carveCyan,
      cyanRoad,
      { steerX: 0.75, jumpPressed: false, flipHold: false, dropHold: false, airRoll: 0 },
      0.025,
    ).next;
    carveEmerald = stepHoverboardOnRoad(
      carveEmerald,
      emeraldRoad,
      { steerX: 0.75, jumpPressed: false, flipHold: false, dropHold: false, airRoll: 0 },
      0.025,
    ).next;
  }
  const headingSlip = (s: typeof carveCyan) => {
    const fx = -Math.sin(s.yaw);
    const fz = -Math.cos(s.yaw);
    const vLen = Math.hypot(s.vx, s.vz) || 1;
    const dot = (s.vx * fx + s.vz * fz) / vLen;
    return 1 - dot; // 0 = zero lateral slide, higher = slipperier drift
  };
  assert.ok(
    headingSlip(carveEmerald) < headingSlip(carveCyan) * 0.75,
    `Emerald slip (${headingSlip(carveEmerald).toFixed(4)}) should be significantly lower than slippery Cyan (${headingSlip(carveCyan).toFixed(4)})`,
  );

  // 3. Perfect Landing boost: Gold Aero grants significantly bigger speed burst than Emerald/Cyan
  const measurePerfectBoost = (road: RoadNode[]) => {
    let hb = createInitialHoverboardState(road);
    hb.speed = 34;
    hb.vz = -34;
    // Jump cleanly, stay aligned, land cleanly
    let jumped = false;
    let speedBeforeLand = 0;
    let speedAfterLand = 0;
    let landedRating: string | null = null;
    for (let i = 0; i < 140; i++) {
      const res = stepHoverboardOnRoad(
        hb,
        road,
        { steerX: 0, jumpPressed: i === 2, flipHold: false, dropHold: false, airRoll: 0 },
        0.025,
      );
      if (res.jumped) jumped = true;
      if (!hb.onSurface && res.landedRating) {
        speedBeforeLand = hb.speed;
        speedAfterLand = res.next.speed;
        landedRating = res.landedRating;
        hb = res.next;
        break;
      }
      hb = res.next;
    }
    assert.equal(jumped, true);
    assert.equal(landedRating, 'perfect');
    return speedAfterLand - speedBeforeLand;
  };

  const goldGain = measurePerfectBoost(goldRoad);
  const emeraldGain = measurePerfectBoost(emeraldRoad);
  assert.ok(
    goldGain > emeraldGain + 2.5,
    `Gold Aerial Perfect Landing speed gain (+${goldGain.toFixed(2)}) must beat Emerald (+${emeraldGain.toFixed(2)})`,
  );
});

test('Hoverboard Sword-of-the-Sea controls: Jump, Backflip score, Fast-Drop, Air-Roll, Landing Ratings & Crash Recovery', () => {
  // Rating thresholds
  assert.equal(rateLandingError(0.08), 'perfect');
  assert.equal(rateLandingError(0.35), 'ok');
  assert.equal(rateLandingError(0.9), 'rough');
  assert.equal(rateLandingError(1.5), 'crash');

  const road = buildStraightRoad(100, 10, 'aerial');

  // 1. Backflip + Air Roll + Landing Preview + Score
  let hb = createInitialHoverboardState(road);
  hb.speed = 24;
  hb.vz = -24;
  let peakAirY = hb.y;
  let sawPreview = false;
  let landedFlips = 0;

  for (let i = 0; i < 160; i++) {
    // Jump on step 1, hold flip until we finish 1 full flip (~1.16s at 5.4 rad/s), then level out
    const wantFlip = i >= 2 && hb.flipRot < Math.PI * 1.95;
    const res = stepHoverboardOnRoad(
      hb,
      road,
      {
        steerX: 0,
        jumpPressed: i === 1,
        flipHold: wantFlip,
        dropHold: false,
        airRoll: i >= 4 && i <= 8 ? 1 : i >= 9 && i <= 13 ? -1 : 0,
      },
      0.025,
    );
    hb = res.next;
    if (hb.y > peakAirY) peakAirY = hb.y;
    if (!hb.onSurface) {
      const preview = predictHoverboardLanding(hb, road, false);
      if (preview.visible && !preview.isVoid) sawPreview = true;
    }
    if (res.landedRating) {
      landedFlips = res.flipsCount;
      break;
    }
  }
  assert.ok(peakAirY > 17.0, `Expected clean jump arc peak > 17.0m, got ${peakAirY.toFixed(2)}`);
  assert.equal(sawPreview, true, 'Landing alignment ring prediction should be visible while airborne');
  assert.ok(landedFlips >= 1, `Expected at least 1 backflip landed, got ${landedFlips}`);
  assert.ok(hb.score >= 300, `Expected flip landing score >= 300, got ${hb.score}`);

  // 2. Fast-Drop (S / LT) reaches ground significantly faster than normal fall
  const timeAirborne = (useDrop: boolean) => {
    let s = createInitialHoverboardState(road);
    s.speed = 36;
    s.vz = -36;
    let steps = 0;
    for (let i = 0; i < 160; i++) {
      const res = stepHoverboardOnRoad(
        s,
        road,
        {
          steerX: 0,
          jumpPressed: i === 1,
          flipHold: false,
          dropHold: useDrop && i >= 6,
          airRoll: 0,
        },
        0.025,
      );
      s = res.next;
      if (i > 1 && res.landedRating) {
        steps = i;
        break;
      }
    }
    return steps;
  };
  assert.ok(
    timeAirborne(true) < timeAirborne(false) - 8,
    'Holding Drop in air should bring Hoverboard down significantly faster',
  );

  // 3. Landing nose-down (~PI rad pitch error) triggers Crash wipeout and cleanly auto-recovers
  let crashHb = createInitialHoverboardState(road);
  crashHb.speed = 34;
  crashHb.vz = -34;
  crashHb.onSurface = false;
  crashHb.onRoad = false;
  crashHb.y = 16.5;
  crashHb.vy = -10;
  crashHb.airTime = 0.6;
  crashHb.totalAirTime = 0.6;
  crashHb.pitch = Math.PI; // upside down!

  let crashed = false;
  for (let i = 0; i < 100; i++) {
    const res = stepHoverboardOnRoad(
      crashHb,
      road,
      { steerX: 0, jumpPressed: false, flipHold: false, dropHold: false, airRoll: 0 },
      0.03,
    );
    crashHb = res.next;
    if (res.crashedNow) crashed = true;
  }
  assert.equal(crashed, true, 'Upside-down landing should trigger a crash wipeout');
  assert.equal(crashHb.crashed, false, 'Hoverboard should cleanly auto-recover after crash tumble');
  assert.equal(crashHb.onRoad, true, 'Recovered hoverboard should be placed safely back on road');
});

test('Hoverboard respects floating gapBreak segments without snapping to phantom road', () => {
  const gappedRoad: RoadNode[] = [
    { x: 0, y: 14, z: 0, dist: 0, isBoost: false, roadType: 'speed' },
    { x: 0, y: 14, z: -15, dist: 15, isBoost: false, roadType: 'speed' },
    // 30m floating gap!
    { x: 0, y: 14, z: -45, dist: 15, isBoost: false, roadType: 'aerial', gapBreak: true },
    { x: 0, y: 14, z: -65, dist: 35, isBoost: false, roadType: 'aerial' },
  ];

  const onFirst = queryHoverboardRoadSurface(gappedRoad, 0, 14, -8);
  const insideGap = queryHoverboardRoadSurface(gappedRoad, 0, 14, -30);
  const onSecond = queryHoverboardRoadSurface(gappedRoad, 0, 14, -55);

  assert.equal(onFirst.onRoad, true);
  assert.equal(insideGap.onRoad, false, 'Floating gap must return onRoad = false');
  assert.equal(onSecond.onRoad, true);
  assert.equal(onSecond.roadType, 'aerial');
});

test('Gamepad input module handles deadzones, D-pad fallback, triggers, and rising-edge buttons', () => {
  assert.equal(applyAxisDeadzone(0.05), 0);
  assert.equal(applyAxisDeadzone(-0.1), 0);
  assert.ok(applyAxisDeadzone(0.8) > 0.5);
  assert.ok(applyAxisDeadzone(-1) <= -0.99);

  const empty = createEmptyGamepadSnapshot();
  const makeButtons = (pressedIndices: number[], triggers?: { lt?: number; rt?: number }) =>
    Array.from({ length: 16 }, (_, idx) => {
      if (idx === 6 && triggers?.lt !== undefined) {
        return { pressed: triggers.lt > 0.35, value: triggers.lt };
      }
      if (idx === 7 && triggers?.rt !== undefined) {
        return { pressed: triggers.rt > 0.35, value: triggers.rt };
      }
      const p = pressedIndices.includes(idx);
      return { pressed: p, value: p ? 1 : 0 };
    });

  // Frame 1: press A (0), RB (5), D-Pad Left (14), Start (9), RT=0.85
  const frame1 = mapRawGamepad(
    {
      connected: true,
      id: 'Xbox Wireless Controller',
      axes: [0.02, -0.03, 0.75, -0.5],
      buttons: makeButtons([0, 5, 9, 14], { lt: 0, rt: 0.85 }),
    },
    empty,
  );
  assert.equal(frame1.connected, true);
  assert.equal(frame1.moveX, -1, 'D-Pad Left should supply moveX = -1 when stick is centered');
  assert.ok(frame1.lookX > 0.5, 'Right stick X should map to lookX');
  assert.equal(frame1.primaryHeld, true);
  assert.equal(frame1.primaryJustPressed, true);
  assert.equal(frame1.rightBumperJustPressed, true);
  assert.equal(frame1.startJustPressed, true);
  assert.ok(frame1.rightTrigger > 0.8);

  // Frame 2: continue holding A (0) and RB (5) -> JustPressed MUST be false
  const frame2 = mapRawGamepad(
    {
      connected: true,
      id: 'Xbox Wireless Controller',
      axes: [0.85, -0.8, 0, 0],
      buttons: makeButtons([0, 5, 9]),
    },
    frame1,
  );
  assert.equal(frame2.primaryHeld, true);
  assert.equal(frame2.primaryJustPressed, false);
  assert.equal(frame2.rightBumperJustPressed, false);
  assert.equal(frame2.startJustPressed, false);
  assert.ok(frame2.moveX > 0.7, 'Left stick X overrides D-Pad');
  assert.ok(frame2.moveY > 0.6, 'Left stick Up (-0.8 raw) maps to positive moveY');
});

test('Hoverboard boostHold accelerates smoothly and brakeHold slows cleanly on road', () => {
  const road = buildStraightRoad(80, 10, 'control');
  let cruise = createInitialHoverboardState(road);
  let boosted = createInitialHoverboardState(road);
  let braked = createInitialHoverboardState(road);

  for (let i = 0; i < 120; i++) {
    cruise = stepHoverboardOnRoad(
      cruise,
      road,
      { steerX: 0, jumpPressed: false, flipHold: false, dropHold: false, airRoll: 0 },
      0.025,
    ).next;
    boosted = stepHoverboardOnRoad(
      boosted,
      road,
      { steerX: 0, jumpPressed: false, flipHold: false, dropHold: false, airRoll: 0, boostHold: true },
      0.025,
    ).next;
    braked = stepHoverboardOnRoad(
      braked,
      road,
      { steerX: 0, jumpPressed: false, flipHold: false, dropHold: false, airRoll: 0, brakeHold: true },
      0.025,
    ).next;
  }

  assert.ok(
    boosted.speed > cruise.speed + 1.8,
    `boostHold (${boosted.speed.toFixed(1)}) should outpace cruise (${cruise.speed.toFixed(1)})`,
  );
  assert.ok(
    braked.speed < cruise.speed - 5.0 && braked.speed >= 7.0,
    `brakeHold (${braked.speed.toFixed(1)}) should decelerate smoothly toward ~7.5 m/s`,
  );
});

test('VehicleLoadout supports independent mix-and-match combinations and falls back safely on invalid input', () => {
  const custom = normalizeLoadout({
    flyer: 'jet',
    rider: 'classic-kart',
    road: 'holo-3color',
  });
  assert.deepEqual(custom, {
    flyer: 'jet',
    rider: 'classic-kart',
    road: 'holo-3color',
  });
  assert.equal(formatLoadoutSummary(custom), 'Sci-Fi Jet · Street Kart · 3-Color Holo');

  const fallback = normalizeLoadout({
    flyer: 'invalid' as never,
    rider: undefined,
    road: 'street-asphalt',
  });
  assert.deepEqual(fallback, {
    flyer: DEFAULT_LOADOUT.flyer,
    rider: DEFAULT_LOADOUT.rider,
    road: 'street-asphalt',
  });
});

test('Hoverboard supports unrestricted >90° and full 360° barrel-roll flips via airRoll', () => {
  const road = buildStraightRoad(100, 10, 'aerial');
  let hb = createInitialHoverboardState(road);
  hb.speed = 26;
  hb.vz = -26;

  // Give generous airtime so holding airRoll completes >90°, >180°, and a full 360° barrel roll
  hb.onSurface = false;
  hb.onRoad = false;
  hb.y = 26;
  hb.vy = 11.5;

  let maxAbsRoll = 0;
  let maxRollFlipRot = 0;
  let landedFlips = 0;

  for (let i = 0; i < 200; i++) {
    // Hold airRoll continuously until completing 1 full 360° barrel roll, then level cleanly
    const holdRoll = (hb.rollFlipRot ?? 0) < Math.PI * 1.92 ? 1 : 0;
    const res = stepHoverboardOnRoad(
      hb,
      road,
      {
        steerX: 0,
        jumpPressed: false,
        flipHold: false,
        dropHold: false,
        airRoll: holdRoll,
      },
      0.025,
    );
    hb = res.next;
    maxAbsRoll = Math.max(maxAbsRoll, Math.abs(hb.roll));
    maxRollFlipRot = Math.max(maxRollFlipRot, hb.rollFlipRot ?? 0);
    if (res.landedRating) {
      landedFlips = res.flipsCount;
      break;
    }
  }

  assert.ok(
    maxAbsRoll > Math.PI * 0.85,
    `Board roll must exceed 90° smoothly (reached ${(maxAbsRoll * 180 / Math.PI).toFixed(1)}°)`,
  );
  assert.ok(
    maxRollFlipRot > Math.PI * 1.8,
    `Board should accumulate full 360° barrel-roll rotation (got ${maxRollFlipRot.toFixed(2)} rad)`,
  );
  assert.ok(landedFlips >= 1, `Expected barrel-roll flip to count toward landed flips, got ${landedFlips}`);
});

test('3D flying road records flyer roll, unwraps corkscrew roll in smoothing, and tilts Hoverboard surface normal', () => {
  const flatGround = () => 0;
  const level = generateInkCampaignLevel(1, 'glacial-sakura', flatGround);
  const draw = createInitialInkDrawState(level);

  // Paint a road that continuously corkscrew-rolls from 0 -> 2*PI across the ±PI wrap seam
  for (let i = 1; i <= 24; i++) {
    const rawRoll = (i / 24) * Math.PI * 2.0;
    // Simulate wrapped flight roll in [-PI, PI]
    const wrappedRoll = Math.atan2(Math.sin(rawRoll), Math.cos(rawRoll));
    updateInkDrawingStep(
      draw,
      level,
      level.start.x,
      level.start.y + 18,
      level.start.z - i * 4.5,
      0.016,
      flatGround,
      { limitedInk: false, paintHeld: true, activeRoadType: 'speed', roll: wrappedRoll },
    );
  }

  assert.ok(
    draw.nodes.some((n) => Math.abs(n.roll ?? 0) > 1.0),
    'Drawn road nodes must preserve flyer roll rotation',
  );

  const smoothed = smoothRoadNodesForRacing(draw.nodes);
  // Check continuity of smoothed roll (no sudden 2*PI jump glitches)
  let maxStepJump = 0;
  for (let i = 1; i < smoothed.length; i++) {
    const d = Math.abs((smoothed[i].roll ?? 0) - (smoothed[i - 1].roll ?? 0));
    if (d > maxStepJump) maxStepJump = d;
  }
  assert.ok(
    maxStepJump < 0.75,
    `Smoothed corkscrew road roll should unwrap continuously without ±PI snap (max jump ${maxStepJump.toFixed(2)} rad)`,
  );

  // Query Hoverboard road surface on a 60° (PI/3) rolled road straight along -Z:
  // Right vector R0 = (+1,0,0), U0 = (0,1,0); rotated by roll = +60° -> U = (-sin60, cos60, 0)
  const bankedRoad: RoadNode[] = Array.from({ length: 12 }, (_, i) => ({
    x: 0,
    y: 20,
    z: -i * 8,
    dist: i * 8,
    isBoost: false,
    roadType: 'control',
    roll: Math.PI / 3,
  }));
  const surf = queryHoverboardRoadSurface(bankedRoad, 0, 20, -32);
  assert.equal(surf.onRoad, true);
  assert.ok(
    Math.abs(surf.nx - -Math.sin(Math.PI / 3)) < 0.05 && Math.abs(surf.ny - Math.cos(Math.PI / 3)) < 0.05,
    `Expected surface normal rotated by +60° (~(-0.866, 0.5, 0)), got (${surf.nx.toFixed(3)}, ${surf.ny.toFixed(3)}, ${surf.nz.toFixed(3)})`,
  );
  // Lateral offset along the tilted deck plane (x = +2, y = 20 + 2*tan(60°) = 23.46) should stay onRoad
  const surfEdge = queryHoverboardRoadSurface(bankedRoad, 1.5, 20 + 1.5 * Math.tan(Math.PI / 3), -32);
  assert.equal(surfEdge.onRoad, true, 'Rider positioned along tilted road plane should remain onRoad');
});

test('Road-mode Hoverboard is non-magnetic: rider can steer off edges, fall freely without underside snap, aim left/right midair, and hold chosen angles', () => {
  const road = buildStraightRoad(80, 10, 'aerial', 22);

  // 1. Steering off the edge must let rider genuinely fall off the road with zero magnetism
  let hb = createInitialHoverboardState(road);
  hb.speed = 24;
  hb.vz = -24;
  let fellOff = false;
  for (let i = 0; i < 90; i++) {
    const res = stepHoverboardOnRoad(
      hb,
      road,
      { steerX: 1.0, jumpPressed: false, flipHold: false, dropHold: false, airRoll: 0 },
      1 / 60,
    );
    hb = res.next;
    if (!hb.onRoad && hb.y < 19.5) {
      fellOff = true;
      break;
    }
  }
  assert.equal(fellOff, true, 'Steering hard off the edge of the road must allow genuine free-fall off the road');

  // 2. Underside non-magnetic check: rider passing below the deck must NOT snap upward onto it
  const under = queryHoverboardRoadSurface(road, 0, 22 - 1.2, -40);
  assert.equal(under.onRoad, false, 'Rider 1.2m underneath the road deck must not magnetically snap back up');

  // 3. Airborne left/right aiming (steerX) genuinely shifts X laterally, and releasing pitch/roll holds angle
  let air = createInitialHoverboardState(road);
  air.onSurface = false;
  air.onRoad = false;
  air.y = 40;
  air.vy = 6;
  air.speed = 20;
  air.vz = -20;
  air.pitch = 0.55;
  air.roll = 0.72;
  air.flipAngularVel = 0;
  air.rollSpinRate = 0;

  const startX = air.x;
  for (let i = 0; i < 30; i++) {
    air = stepHoverboardOnRoad(
      air,
      road,
      { steerX: 1.0, jumpPressed: false, flipHold: false, dropHold: false, airRoll: 0 },
      1 / 60,
    ).next;
  }
  assert.ok(
    air.x > startX + 1.2,
    `Holding steerX=1 midair must shift rider laterally right to aim for road (dx=${(air.x - startX).toFixed(2)}m)`,
  );
  assert.ok(
    Math.abs(air.pitch - 0.55) < 0.08 && Math.abs(air.roll - 0.72) < 0.08,
    `Releasing pitch/roll midair must hold chosen orientation without magnetic auto-leveling (pitch=${air.pitch.toFixed(2)}, roll=${air.roll.toFixed(2)})`,
  );

  // 4. 3-axis landing evaluation: yaw misalignment worsens rating & landing preview error
  let yawAligned = createInitialHoverboardState(road);
  yawAligned.onSurface = false;
  yawAligned.onRoad = false;
  yawAligned.y = 22.8;
  yawAligned.vy = -8;
  yawAligned.speed = 22;
  yawAligned.vz = -22;
  yawAligned.yaw = 0;
  yawAligned.pitch = 0;
  yawAligned.roll = 0;
  yawAligned.airTime = 0.4;
  yawAligned.totalAirTime = 0.4;

  const yawCrooked = { ...yawAligned, yaw: 1.35 }; // ~77° sideways to road!
  const previewGood = predictHoverboardLanding(yawAligned, road, false);
  const previewCrooked = predictHoverboardLanding(yawCrooked, road, false);
  assert.equal(previewGood.rating, 'perfect');
  assert.equal(
    previewCrooked.rating,
    'rough',
    `Landing ~77° sideways to road must be rated rough (got ${previewCrooked.rating})`,
  );

  // Also verify actual touchdown step evaluates yaw misalignment on landing
  let crookedTouchdown: string | null = null;
  let sim = yawCrooked;
  for (let i = 0; i < 30; i++) {
    const res = stepHoverboardOnRoad(
      sim,
      road,
      { steerX: 0, jumpPressed: false, flipHold: false, dropHold: false, airRoll: 0 },
      1 / 60,
    );
    sim = res.next;
    if (res.landedRating) {
      crookedTouchdown = res.landedRating;
      break;
    }
  }
  assert.notEqual(
    crookedTouchdown,
    'perfect',
    `Actual touchdown 77° sideways must not be rated perfect (got ${crookedTouchdown})`,
  );
});

test('Road Hoverboard R2 boostHold never pitches/flips in midair while airStrafe and joystick airPitch/airYaw work cleanly', () => {
  const road = buildStraightRoad(80, 10, 'aerial');
  let air = createInitialHoverboardState(road);
  air.onSurface = false;
  air.onRoad = false;
  air.y = 35;
  air.vy = 10;
  air.speed = 20;
  air.vz = -20;
  air.pitch = 0;
  air.roll = 0;

  // Holding boostHold (R2) midair causes ZERO pitch rotation
  for (let i = 0; i < 45; i++) {
    air = stepHoverboardOnRoad(
      air,
      road,
      { steerX: 0, jumpPressed: false, flipHold: false, dropHold: false, boostHold: true, airRoll: 0 },
      1 / 60,
    ).next;
  }
  assert.ok(
    Math.abs(air.pitch) < 0.001,
    `Road Hoverboard R2 boostHold midair must NOT flip/pitch (got pitch=${air.pitch.toFixed(4)})`,
  );

  // L1/R1 airStrafe shifts laterally without spinning yaw
  const x0 = air.x;
  const yaw0 = air.yaw;
  for (let i = 0; i < 30; i++) {
    air = stepHoverboardOnRoad(
      air,
      road,
      { steerX: 0, airStrafe: -1, jumpPressed: false, flipHold: false, dropHold: false, airRoll: 0 },
      1 / 60,
    ).next;
  }
  assert.ok(air.x < x0 - 1.0, `airStrafe=-1 must move left (-X), dx=${(air.x - x0).toFixed(2)}`);
  assert.ok(Math.abs(air.yaw - yaw0) < 0.001, `airStrafe must not spin yaw, dyaw=${(air.yaw - yaw0).toFixed(4)}`);

  // Joystick airPitch & airYaw rotate cleanly midair
  for (let i = 0; i < 20; i++) {
    air = stepHoverboardOnRoad(
      air,
      road,
      { steerX: 0, airPitch: -1, airYaw: -1, jumpPressed: false, flipHold: false, dropHold: false, airRoll: 0 },
      1 / 60,
    ).next;
  }
  assert.ok(air.pitch < -0.5, `Joystick airPitch=-1 should pitch nose down cleanly, pitch=${air.pitch.toFixed(2)}`);
  assert.ok(Math.abs(air.yaw - yaw0) > 0.4, `Joystick airYaw=-1 should rotate yaw cleanly, yaw=${air.yaw.toFixed(2)}`);
});



