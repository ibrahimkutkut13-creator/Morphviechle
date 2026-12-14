import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialOpenWorldCarState,
  createInitialOpenWorldHoverboardState,
  predictOpenWorldHoverboardLanding,
  sampleOpenWorldSurface,
  stepOpenWorldCar,
  stepOpenWorldHoverboard,
} from './openWorldVehiclePhysics';
import { WATER_LEVEL } from './worldLayout';
import { getGladeGroundHeight, getGladeLandmarkById } from '../world/gladeBiomes';
import { getMyMapWorldHeight, pickNextRandomWeather } from '../world/myMapWorld';

const flatHillGround = (x: number, z: number): number => {
  return 6.0 + Math.sin(x * 0.05) * 3.0 + Math.cos(z * 0.05) * 2.5;
};

const lakeGround = (_x: number, _z: number): number => WATER_LEVEL - 4.5;

describe('Open-World Vehicle Physics', () => {
  it('samples terrain surface normal and skims over water for hoverboards', () => {
    const hill = sampleOpenWorldSurface(10, 10, flatHillGround, true);
    assert.equal(hill.isWater, false);
    assert.ok(hill.ny > 0.7);
    assert.ok(Math.abs(Math.hypot(hill.nx, hill.ny, hill.nz) - 1) < 1e-4);

    const lakeHover = sampleOpenWorldSurface(0, 0, lakeGround, true);
    assert.equal(lakeHover.isWater, true);
    assert.ok(lakeHover.surfaceY > WATER_LEVEL);

    const lakeCar = sampleOpenWorldSurface(0, 0, lakeGround, false);
    assert.equal(lakeCar.isWater, true);
    assert.ok(lakeCar.surfaceY < WATER_LEVEL);
  });

  it('surfs across hills, jumps, predicts landing ring, and awards perfect landing boost on Hoverboard', () => {
    let state = createInitialOpenWorldHoverboardState(0, 0, 0, flatHillGround);
    assert.equal(state.onSurface, true);

    // Accelerate forward with boost
    for (let i = 0; i < 45; i++) {
      const res = stepOpenWorldHoverboard(
        state,
        {
          steerX: 0.2,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: true,
          airRoll: 0,
        },
        flatHillGround,
        240,
        1 / 60,
      );
      state = res.next;
    }
    assert.ok(state.progressDist > 10, 'Hoverboard should travel forward across open terrain');
    assert.ok(state.speed > 18 && state.speed < 34, 'Hoverboard speed should remain smooth & controlled');

    // Trigger jump
    const jumpRes = stepOpenWorldHoverboard(
      state,
      {
        steerX: 0,
        jumpPressed: true,
        flipHold: false,
        dropHold: false,
        brakeHold: false,
        boostHold: true,
        airRoll: 0,
      },
      flatHillGround,
      240,
      1 / 60,
    );
    state = jumpRes.next;
    assert.equal(jumpRes.jumped, true);
    assert.equal(state.onSurface, false);

    // Landing preview should be visible midair
    const preview = predictOpenWorldHoverboardLanding(state, false, flatHillGround);
    assert.equal(preview.visible, true);

    // Hold fast-drop to level & land cleanly
    let landed = false;
    for (let i = 0; i < 180; i++) {
      const res = stepOpenWorldHoverboard(
        state,
        {
          steerX: 0,
          jumpPressed: false,
          flipHold: false,
          dropHold: true,
          brakeHold: false,
          boostHold: false,
          airRoll: 0,
        },
        flatHillGround,
        240,
        1 / 60,
      );
      state = res.next;
      if (res.landedRating) {
        landed = true;
        break;
      }
    }
    assert.equal(landed, true);
    assert.equal(state.onSurface, true);
  });

  it('skims calmly across open-world lakes on Hoverboard', () => {
    let state = createInitialOpenWorldHoverboardState(0, 0, 0, lakeGround);
    let sawSkim = false;
    for (let i = 0; i < 30; i++) {
      const res = stepOpenWorldHoverboard(
        state,
        {
          steerX: 0,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: false,
          airRoll: 0,
        },
        lakeGround,
        240,
        1 / 60,
      );
      state = res.next;
      if (res.waterSkimming) sawSkim = true;
    }
    assert.equal(sawSkim, true);
    assert.ok(state.y > WATER_LEVEL, 'Hoverboard should glide cleanly atop water');
  });

  it('drives, steers, drifts for mini-turbo, and handles underwater in Open-World Car mode', () => {
    let car = createInitialOpenWorldCarState(0, 0, 0, flatHillGround);
    assert.equal(car.grounded, true);

    // Accelerate in Sci-Fi Hypercar
    for (let i = 0; i < 90; i++) {
      car = stepOpenWorldCar(
        car,
        { throttle: true, brake: false, steerX: 0, drift: false },
        flatHillGround,
        240,
        true,
        1 / 60,
      ).next;
    }
    assert.ok(car.speed > 18, 'Hypercar should accelerate strongly on open terrain');
    assert.ok(car.gear >= 3, 'Hypercar gearbox should upshift smoothly');

    // Charge a drift and release for turbo
    for (let i = 0; i < 55; i++) {
      car = stepOpenWorldCar(
        car,
        { throttle: true, brake: false, steerX: 0.85, drift: true },
        flatHillGround,
        240,
        true,
        1 / 60,
      ).next;
    }
    assert.equal(car.isDrifting, true);
    assert.ok(car.driftTier >= 1);

    const releaseRes = stepOpenWorldCar(
      car,
      { throttle: true, brake: false, steerX: 0, drift: false },
      flatHillGround,
      240,
      true,
      1 / 60,
    );
    assert.equal(releaseRes.boostTriggered, true);
    assert.ok(releaseRes.next.boostTimer > 0.8);

    // Underwater check
    let subCar = createInitialOpenWorldCarState(0, 0, 0, lakeGround);
    subCar = stepOpenWorldCar(
      subCar,
      { throttle: true, brake: false, steerX: 0, drift: false },
      lakeGround,
      240,
      true,
      1 / 60,
    ).next;
    assert.equal(subCar.isSubmerged, true);
  });

  it('allows unrestricted >90° and full 360° barrel-roll flips on Open-World Hoverboard', () => {
    let state = createInitialOpenWorldHoverboardState(0, 0, 0, flatHillGround);
    state.onSurface = false;
    state.y += 18;
    state.vy = 11.5;

    let maxAbsRoll = 0;
    let maxRollFlipRot = 0;
    let landedFlips = 0;

    for (let i = 0; i < 240; i++) {
      const holdRoll = (state.rollFlipRot ?? 0) < Math.PI * 1.92 ? 1 : 0;
      const res = stepOpenWorldHoverboard(
        state,
        {
          steerX: 0,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: false,
          airRoll: holdRoll,
        },
        flatHillGround,
        240,
        1 / 60,
      );
      state = res.next;
      maxAbsRoll = Math.max(maxAbsRoll, Math.abs(state.roll));
      maxRollFlipRot = Math.max(maxRollFlipRot, state.rollFlipRot ?? 0);
      if (res.landedRating) {
        landedFlips = state.flipsLanded;
        break;
      }
    }

    assert.ok(
      maxAbsRoll > Math.PI * 0.85,
      `Open-world Hoverboard roll must exceed 90° freely (reached ${(maxAbsRoll * 180 / Math.PI).toFixed(1)}°)`,
    );
    assert.ok(
      maxRollFlipRot > Math.PI * 1.8,
      `Expected full 360° barrel-roll rotation, got ${maxRollFlipRot.toFixed(2)} rad`,
    );
    assert.ok(landedFlips >= 1, `Expected barrel-roll flip to be counted on landing, got ${landedFlips}`);
  });

  it('automatically launches into high airtime when an upward slope or cliff finishes (no jump button required) and completes a variable-rate backflip', () => {
    // Kicker ramp climbing along -Z (forward when yaw = 0) from z = 0 to z = -22, then dropping off a cliff!
    const kickerCliffGround = (_x: number, z: number): number => {
      if (z > -22) {
        const d = Math.max(0, -z);
        return 6.0 + d * 0.34; // ~19° upward kicker ramp
      }
      // Cliff lip finishes cleanly into a wide downhill landing bowl
      return 2.0;
    };

    let state = createInitialOpenWorldHoverboardState(0, -4, 0, kickerCliffGround);
    state.speed = 18.5;

    let maxCrestPop = 0;
    let crestLaunched = false;
    let launchVy = 0;
    let maxFlipRot = 0;
    let maxFlipVel = 0;
    let minFlipVelWhileFlipping = Infinity;

    for (let i = 0; i < 220; i++) {
      const airborne = !state.onSurface;
      const shouldFlip = airborne && state.flipRot < Math.PI * 1.85;
      const res = stepOpenWorldHoverboard(
        state,
        {
          steerX: 0,
          jumpPressed: false, // NO manual jump input!
          flipHold: shouldFlip,
          dropHold: false,
          brakeHold: false,
          boostHold: true,
          airRoll: 0,
        },
        kickerCliffGround,
        240,
        1 / 60,
      );
      state = res.next;
      maxCrestPop = Math.max(maxCrestPop, state.crestPopCharge ?? 0);
      if (res.crestLaunched) {
        crestLaunched = true;
        launchVy = state.vy;
      }
      if (shouldFlip && state.flipRot > 0.15) {
        const w = state.flipAngularVel ?? 0;
        maxFlipVel = Math.max(maxFlipVel, w);
        minFlipVelWhileFlipping = Math.min(minFlipVelWhileFlipping, w);
      }
      maxFlipRot = Math.max(maxFlipRot, state.flipRot);
      if (crestLaunched && res.landedRating) {
        break;
      }
    }

    assert.ok(maxCrestPop > 0.25, `Expected pre-lip crouch charge before crest launch, got ${maxCrestPop.toFixed(3)}`);
    assert.equal(crestLaunched, true, 'Hoverboard must launch automatically when the upward slope/cliff finishes');
    assert.ok(launchVy >= 10.0, `Expected strong crest launch upward velocity >= 10.0, got ${launchVy.toFixed(2)}`);
    assert.ok(maxFlipRot > Math.PI * 1.75, `Expected full backflip airtime off crest launch, got ${maxFlipRot.toFixed(2)} rad`);
    assert.ok(
      maxFlipVel - minFlipVelWhileFlipping > 0.9,
      `Expected variable conservation-of-angular-momentum spin rate (min=${minFlipVelWhileFlipping.toFixed(2)}, max=${maxFlipVel.toFixed(2)})`,
    );
  });

  it('starts at rest with zero unwanted pushing, brakes cleanly to 0, and never hijacks steering far from center', () => {
    const flat = () => 6.0;
    let state = createInitialOpenWorldHoverboardState(460, -180, 0.4, flat);
    assert.equal(state.speed, 0, 'Open-world hoverboard should start cleanly at rest (0 m/s)');
    const startX = state.x;
    const startZ = state.z;
    const startYaw = state.yaw;

    // 60 frames with zero input at r > 490m (far past the old 305m boundary pull!)
    for (let i = 0; i < 60; i++) {
      state = stepOpenWorldHoverboard(
        state,
        {
          steerX: 0,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: false,
          airRoll: 0,
        },
        flat,
        905,
        1 / 60,
      ).next;
    }
    assert.equal(state.speed, 0, 'Hands-off hoverboard on flat terrain must stay at 0 m/s');
    assert.ok(
      Math.hypot(state.x - startX, state.z - startZ) < 1e-3,
      'Hands-off hoverboard must not drift or get pushed anywhere',
    );
    assert.ok(
      Math.abs(state.yaw - startYaw) < 1e-4,
      'Open-world hoverboard must not hijack steering yaw toward map center',
    );

    // Accelerate with W, then brake cleanly all the way to 0 with S
    for (let i = 0; i < 40; i++) {
      state = stepOpenWorldHoverboard(
        state,
        {
          steerX: 0,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: true,
          airRoll: 0,
        },
        flat,
        905,
        1 / 60,
      ).next;
    }
    assert.ok(state.speed > 14, 'Holding W should accelerate briskly from rest');

    for (let i = 0; i < 120; i++) {
      state = stepOpenWorldHoverboard(
        state,
        {
          steerX: 0,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: true,
          boostHold: false,
          airRoll: 0,
        },
        flat,
        905,
        1 / 60,
      ).next;
    }
    assert.ok(state.speed <= 0.05, `Holding S should brake cleanly to 0 m/s (got ${state.speed.toFixed(2)})`);
  });

  it('launches strictly along rider forward heading on diagonal ramps and never false-launches on gentle hills', () => {
    const yaw = 0.78; // diagonal heading
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);

    // Diagonal kicker ramp climbing along (fx, fz), ending cleanly at s = 22m
    const diagonalKicker = (x: number, z: number): number => {
      const s = x * fx + z * fz;
      if (s < 22) {
        return 6.0 + Math.max(0, s) * 0.36;
      }
      return 2.0;
    };

    let state = createInitialOpenWorldHoverboardState(fx * 4, fz * 4, yaw, diagonalKicker);
    state.speed = 19;
    let launched = false;
    let launchDirDot = 0;

    for (let i = 0; i < 140; i++) {
      const res = stepOpenWorldHoverboard(
        state,
        {
          steerX: 0,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: true,
          airRoll: 0,
        },
        diagonalKicker,
        905,
        1 / 60,
      );
      state = res.next;
      if (res.crestLaunched) {
        launched = true;
        const horiz = Math.hypot(state.vx, state.vz) || 1;
        launchDirDot = (state.vx * fx + state.vz * fz) / horiz;
        break;
      }
    }
    assert.equal(launched, true, 'Diagonal steep kicker lip must trigger crest launch');
    assert.ok(
      launchDirDot > 0.995,
      `Launch horizontal velocity must match exact rider forward direction (dot=${launchDirDot.toFixed(4)})`,
    );

    // Gentle hill (< 6°): must NOT falsely auto-launch
    const gentleHill = (_x: number, z: number): number => 6.0 + Math.sin(z * 0.04) * 1.6;
    let gentle = createInitialOpenWorldHoverboardState(0, 0, 0, gentleHill);
    gentle.speed = 18;
    let falseLaunched = false;
    for (let i = 0; i < 150; i++) {
      const res = stepOpenWorldHoverboard(
        gentle,
        {
          steerX: 0,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: true,
          airRoll: 0,
        },
        gentleHill,
        905,
        1 / 60,
      );
      gentle = res.next;
      if (res.crestLaunched) falseLaunched = true;
    }
    assert.equal(falseLaunched, false, 'Gentle rolling hill must not falsely launch hoverboard');
  });

  it('prevents terrain penetration into rising hillsides and matches arched bridge deck height in getMyMapWorldHeight', () => {
    // Rising steep hillside along -Z: airborne rider with positive vy hitting slope must not clip underground
    const risingWall = (_x: number, z: number): number => {
      if (z > -10) return 6.0;
      return 6.0 + (-z - 10) * 0.72;
    };
    let state = createInitialOpenWorldHoverboardState(0, -6, 0, risingWall);
    state.onSurface = false;
    state.y = 7.4;
    state.vy = 2.0; // still rising slightly while flying straight into steeper hill!
    state.speed = 24;
    state.vx = 0;
    state.vz = -24;

    for (let i = 0; i < 45; i++) {
      state = stepOpenWorldHoverboard(
        state,
        {
          steerX: 0,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: false,
          airRoll: 0,
        },
        risingWall,
        905,
        1 / 60,
      ).next;
      const surf = sampleOpenWorldSurface(state.x, state.z, risingWall, true);
      assert.ok(
        state.y >= surf.surfaceY - 0.05,
        `Hoverboard must never clip below rising hillside (y=${state.y.toFixed(2)} < surf=${surf.surfaceY.toFixed(2)})`,
      );
    }

    // Bridge deck collider height check over river-bridge landmark
    const bridge = getGladeLandmarkById('river-bridge');
    assert.ok(bridge, 'river-bridge landmark should exist');
    const rawRiverBed = getGladeGroundHeight(bridge.x, bridge.z);
    const colliderY = getMyMapWorldHeight(bridge.x, bridge.z);
    assert.ok(
      colliderY > rawRiverBed + 1.5,
      `getMyMapWorldHeight at river-bridge (${colliderY.toFixed(2)}) must sit cleanly on the arched bridge deck above riverbed (${rawRiverBed.toFixed(2)})`,
    );
  });

  it('keeps R2 boostHold move-only (zero air pitch flip) and supports L1/R1 airStrafe + Joystick airPitch/airYaw', () => {
    const flat = () => 6.0;
    let air = createInitialOpenWorldHoverboardState(0, 0, 0, flat);
    air.onSurface = false;
    air.y = 32;
    air.vy = 10;
    air.speed = 20;
    air.vz = -20;
    air.pitch = 0;
    air.roll = 0;

    // 1. Holding R2 (boostHold=true) alone in midair must cause ZERO pitch flip
    for (let i = 0; i < 45; i++) {
      air = stepOpenWorldHoverboard(
        air,
        {
          steerX: 0,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: true,
          airRoll: 0,
        },
        flat,
        905,
        1 / 60,
      ).next;
    }
    assert.ok(
      Math.abs(air.pitch) < 0.001,
      `Holding R2 boostHold midair must NOT pitch/flip hoverboard (got pitch=${air.pitch.toFixed(4)})`,
    );

    // 2. L1/R1 (airStrafe=+1) shifts right without spinning yaw
    const startX = air.x;
    const startYaw = air.yaw;
    for (let i = 0; i < 30; i++) {
      air = stepOpenWorldHoverboard(
        air,
        {
          steerX: 0,
          airStrafe: 1,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: false,
          airRoll: 0,
        },
        flat,
        905,
        1 / 60,
      ).next;
    }
    assert.ok(air.x > startX + 1.0, `airStrafe=+1 must move board right (+X), dx=${(air.x - startX).toFixed(2)}`);
    assert.ok(Math.abs(air.yaw - startYaw) < 0.001, `airStrafe must not spin yaw, dyaw=${(air.yaw - startYaw).toFixed(4)}`);

    // 3. Joystick airPitch & airYaw rotate smoothly in midair
    for (let i = 0; i < 20; i++) {
      air = stepOpenWorldHoverboard(
        air,
        {
          steerX: 0,
          airPitch: 1,
          airYaw: 1,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: false,
          airRoll: 0,
        },
        flat,
        905,
        1 / 60,
      ).next;
    }
    assert.ok(air.pitch > 0.8, `Joystick airPitch=+1 should pitch back cleanly, pitch=${air.pitch.toFixed(2)}`);
    assert.ok(Math.abs(air.yaw - startYaw) > 0.4, `Joystick airYaw=+1 should rotate yaw cleanly, yaw=${air.yaw.toFixed(2)}`);
  });

  it('cycles through random weather presets without repeating the current weather', () => {
    const pool = ['sunny', 'sakura-breeze', 'golden-sunset', 'rain', 'mist'] as const;
    for (const current of pool) {
      for (const r of [0, 0.25, 0.5, 0.75, 0.99]) {
        const next = pickNextRandomWeather(current, r);
        assert.notEqual(next, current, `pickNextRandomWeather(${current}, ${r}) must change weather`);
        assert.ok(pool.includes(next), `pickNextRandomWeather returned unknown weather: ${next}`);
      }
    }
  });

  it('glides forward automatically when mobile autoCruise is enabled and brakes cleanly when Drop/Brake is held', () => {
    const flat = () => 6.0;
    let state = createInitialOpenWorldHoverboardState(0, 0, 0, flat);
    assert.equal(state.speed, 0);

    // Phone/touch autoCruise glides forward smoothly without needing W or R2
    for (let i = 0; i < 60; i++) {
      state = stepOpenWorldHoverboard(
        state,
        {
          steerX: 0,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: false,
          autoCruise: true,
          airRoll: 0,
        },
        flat,
        905,
        1 / 60,
      ).next;
    }
    assert.ok(
      state.speed > 13.0 && state.z < -8.0,
      `Phone autoCruise should glide forward smoothly (speed=${state.speed.toFixed(2)}, z=${state.z.toFixed(2)})`,
    );

    // Holding Brake/Drop on phone slows cleanly to a full stop
    for (let i = 0; i < 90; i++) {
      state = stepOpenWorldHoverboard(
        state,
        {
          steerX: 0,
          jumpPressed: false,
          flipHold: false,
          dropHold: true,
          brakeHold: true,
          boostHold: false,
          autoCruise: true,
          airRoll: 0,
        },
        flat,
        905,
        1 / 60,
      ).next;
    }
    assert.ok(
      state.speed <= 0.05,
      `Holding Brake/Drop during phone autoCruise should stop smoothly (speed=${state.speed.toFixed(2)})`,
    );
  });

  it('supports Jump Input Buffering (early tap before landing) and Coyote Time (late tap just after leaving ground)', () => {
    const flat = () => 6.0;

    // 1. Coyote Time: pressing Jump within 0.12s after leaving surface still launches cleanly!
    let coyote = createInitialOpenWorldHoverboardState(0, 0, 0, flat);
    coyote.onSurface = false;
    coyote.y = 6.9;
    coyote.vy = -1.2;
    coyote.airTime = 0.08;
    const coyoteRes = stepOpenWorldHoverboard(
      coyote,
      {
        steerX: 0,
        jumpPressed: true,
        flipHold: false,
        dropHold: false,
        brakeHold: false,
        boostHold: true,
        airRoll: 0,
      },
      flat,
      905,
      1 / 60,
    );
    assert.equal(coyoteRes.jumped, true, 'Coyote time must allow crisp jump right after leaving surface');
    assert.ok(coyoteRes.next.vy > 11.0, `Coyote jump should impart strong upward pop (vy=${coyoteRes.next.vy.toFixed(2)})`);

    // 2. Jump Input Buffering: tapping Jump ~0.08s before touchdown fires automatically on contact!
    let buf = createInitialOpenWorldHoverboardState(0, 0, 0, flat);
    buf.onSurface = false;
    buf.y = 6.95;
    buf.vy = -9.0;
    buf.airTime = 0.65; // well past coyote window -> queues jump buffer instead
    let autoJumpedOnLand = false;
    for (let i = 0; i < 12; i += 1) {
      const res = stepOpenWorldHoverboard(
        buf,
        {
          steerX: 0,
          jumpPressed: i === 0, // tap once right before landing!
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: true,
          airRoll: 0,
        },
        flat,
        905,
        1 / 60,
      );
      buf = res.next;
      if (i > 0 && res.jumped) {
        autoJumpedOnLand = true;
        break;
      }
    }
    assert.equal(autoJumpedOnLand, true, 'Buffered jump tap just before touchdown must auto-pop on landing');
  });

  it('supports direct joystick movement (directMoveX/Z) with automatic yaw rotation and automatic airborne leveling', () => {
    const flat = () => 6.0;
    let board = createInitialOpenWorldHoverboardState(0, 0, 0, flat); // facing -Z (yaw = 0)

    // Push joystick purely right (+X): board must accelerate right AND automatically rotate yaw toward +X (-PI/2)
    for (let i = 0; i < 50; i += 1) {
      board = stepOpenWorldHoverboard(
        board,
        {
          steerX: 1,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: false,
          airRoll: 0,
          directMoveX: 1,
          directMoveZ: 0,
          autoAlign: true,
        },
        flat,
        905,
        1 / 60,
      ).next;
    }
    assert.ok(board.x > 6.0, `Direct stick right must move Hoverboard toward +X (x=${board.x.toFixed(2)})`);
    assert.ok(board.speed > 10.0, `Direct stick right must build smooth speed (speed=${board.speed.toFixed(2)})`);
    assert.ok(
      Math.abs(board.yaw - -Math.PI / 2) < 0.35,
      `Board yaw must auto-rotate toward +X movement direction (yaw=${board.yaw.toFixed(3)})`,
    );

    // Airborne with roll/pitch tilt + autoAlign: true -> automatically levels out while directMove translates smoothly
    let air = createInitialOpenWorldHoverboardState(0, 0, 0, flat);
    air.onSurface = false;
    air.y = 22.0;
    air.vy = 6.0;
    air.roll = 0.85;
    air.pitch = 0.55;
    for (let i = 0; i < 40; i += 1) {
      air = stepOpenWorldHoverboard(
        air,
        {
          steerX: 1,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: false,
          airRoll: 0,
          directMoveX: 1,
          directMoveZ: 0,
          autoAlign: true,
        },
        flat,
        905,
        1 / 60,
      ).next;
    }
    assert.ok(air.x > 2.0, `Airborne directMoveX=+1 must move board right without rolling (x=${air.x.toFixed(2)})`);
    assert.ok(
      Math.abs(air.roll) < 0.12 && Math.abs(air.pitch) < 0.12,
      `autoAlign must automatically level airborne roll & pitch (roll=${air.roll.toFixed(3)}, pitch=${air.pitch.toFixed(3)})`,
    );
  });

  it('causes a risky Motorcycle wheelie loop-out fall when held too long, while feathering maintains balance', () => {
    const flat = () => 6.0;
    let moto = createInitialOpenWorldCarState(0, 0, 0, flat);
    moto.speed = 18;

    // Holding wheelie continuously without releasing must exceed balance limit and loop out!
    let wipedOut = false;
    let sawDangerRisk = false;
    let maxWobble = 0;
    for (let i = 0; i < 160; i += 1) {
      const res = stepOpenWorldCar(
        moto,
        { throttle: true, brake: false, steerX: 0, drift: false },
        flat,
        905,
        false,
        1 / 60,
        { isMotorcycle: true, wheelieHold: true },
      );
      moto = res.next;
      maxWobble = Math.max(maxWobble, Math.abs(res.wheelieWobble ?? 0));
      if ((res.wheelieRisk ?? 0) > 0.35) sawDangerRisk = true;
      if (res.wheelieWipeout) {
        wipedOut = true;
        break;
      }
    }
    assert.equal(sawDangerRisk, true, 'Holding wheelie long should enter the high-risk danger zone');
    assert.ok(maxWobble > 0.015, `High wheelie should exhibit live imbalance wobble (maxWobble=${maxWobble.toFixed(4)})`);
    assert.equal(wipedOut, true, 'Holding wheelie too long must trigger a loop-out fall');
    assert.ok(moto.speed < 12, `Loop-out wipeout should sharply drop bike speed (got ${moto.speed.toFixed(2)})`);

    // Stepping forward after loop-out must drive the 1.55s fall & scramble-up recovery animation progress smoothly
    let sawMidWipeout = false;
    for (let i = 0; i < 110; i += 1) {
      const res = stepOpenWorldCar(
        moto,
        { throttle: false, brake: false, steerX: 0, drift: false },
        flat,
        905,
        false,
        1 / 60,
        { isMotorcycle: true, wheelieHold: false },
      );
      moto = res.next;
      if ((res.wheelieWipeoutProgress ?? 0) > 0.25 && (res.wheelieWipeoutProgress ?? 0) < 0.85) {
        sawMidWipeout = true;
      }
    }
    assert.equal(sawMidWipeout, true, 'Loop-out must produce smooth wipeout animation progress (0 -> 1)');
    assert.equal(moto.wheelieWipeoutTimer ?? 0, 0, 'Motorcycle should finish scramble-up recovery cleanly');

    // Feathering the wheelie button keeps balance in the sweet spot with zero wipeouts!
    let balanced = createInitialOpenWorldCarState(0, 0, 0, flat);
    balanced.speed = 18;
    let balancedWipeout = false;
    let sweetSpotFrames = 0;
    for (let i = 0; i < 180; i += 1) {
      const hold = (balanced.wheelieBalance ?? 0) < 0.62;
      const res = stepOpenWorldCar(
        balanced,
        { throttle: true, brake: false, steerX: 0, drift: false },
        flat,
        905,
        false,
        1 / 60,
        { isMotorcycle: true, wheelieHold: hold },
      );
      balanced = res.next;
      if (res.wheelieActive) sweetSpotFrames += 1;
      if (res.wheelieWipeout) balancedWipeout = true;
    }
    assert.equal(balancedWipeout, false, 'Feathering wheelie balance must avoid loop-out falls');
    assert.ok(sweetSpotFrames > 80, `Expected sustained sweet-spot wheelie (frames=${sweetSpotFrames})`);
  });

  it('launches Cars and Motorcycles naturally off hill crests with ballistic physics instead of snapping to ground', () => {
    // Hill climbing smoothly up to z = -20 then cresting sharply downhill
    const hillCrest = (_x: number, z: number): number => {
      if (z > -20) {
        return 6.0 + Math.max(0, -z) * 0.28;
      }
      return 6.0 + 20 * 0.28 - (-z - 20) * 0.24;
    };

    let car = createInitialOpenWorldCarState(0, -4, 0, hillCrest);
    car.speed = 24;
    let jumped = false;
    let maxHeightAboveGround = 0;
    let landed = false;

    for (let i = 0; i < 180; i += 1) {
      const res = stepOpenWorldCar(
        car,
        { throttle: true, brake: false, steerX: 0, drift: false },
        hillCrest,
        905,
        true,
        1 / 60,
      );
      car = res.next;
      if (res.jumpedOffCrest || !car.grounded) jumped = true;
      maxHeightAboveGround = Math.max(maxHeightAboveGround, car.y - hillCrest(car.x, car.z));
      if (res.landedFromJump) {
        landed = true;
        break;
      }
    }
    assert.equal(jumped, true, 'Fast car cresting a hill must naturally become airborne');
    assert.ok(
      maxHeightAboveGround > 0.65,
      `Car should fly smoothly in a ballistic arc above hill crest (maxAGL=${maxHeightAboveGround.toFixed(2)}m)`,
    );
    assert.equal(landed, true, 'Airborne car should detect suspension touchdown on landing');
  });

  it('keeps Car drifting smooth and sustained during counter-steering without abrupt snapping', () => {
    const flat = () => 6.0;
    let car = createInitialOpenWorldCarState(0, 0, 0, flat);
    car.speed = 22;

    // Enter right drift smoothly
    for (let i = 0; i < 20; i += 1) {
      car = stepOpenWorldCar(
        car,
        { throttle: true, brake: false, steerX: 0.9, drift: true },
        flat,
        905,
        true,
        1 / 60,
      ).next;
    }
    assert.equal(car.isDrifting, true);
    const driftDir = car.driftDir;
    const prevSlip = car.slipAngle;

    // Now counter-steer slightly while holding drift -> must stay smoothly drifting, NOT abruptly cancel!
    for (let i = 0; i < 18; i += 1) {
      car = stepOpenWorldCar(
        car,
        { throttle: true, brake: false, steerX: -0.45, drift: true },
        flat,
        905,
        true,
        1 / 60,
      ).next;
    }
    assert.equal(car.isDrifting, true, 'Counter-steering while holding Drift should widen arc smoothly without canceling');
    assert.equal(car.driftDir, driftDir, 'Drift direction should stay locked until Drift is released');
    assert.ok(Math.abs(car.slipAngle - prevSlip) < 0.22, 'Slip angle transition should be smooth, never snapping');
  });

  it('keeps Hoverboard smoothly grounded on small/moderate slopes and only launches on big steep hills', () => {
    // 12° moderate hill (~0.21 slope) peaking at z = -22 then gently descending -> must NOT launch!
    const moderateHill = (_x: number, z: number): number => {
      if (z > -22) return 6.0 + Math.max(0, -z) * 0.21;
      return 6.0 + 22 * 0.21 - Math.max(0, -z - 22) * 0.14;
    };
    let board = createInitialOpenWorldHoverboardState(0, -2, 0, moderateHill);
    board.speed = 20;
    let launchedOnSmallSlope = false;
    let leftSurfaceOnSmallSlope = false;
    for (let i = 0; i < 120; i += 1) {
      const res = stepOpenWorldHoverboard(
        board,
        {
          steerX: 0,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: true,
          airRoll: 0,
        },
        moderateHill,
        905,
        1 / 60,
      );
      board = res.next;
      if (res.crestLaunched) launchedOnSmallSlope = true;
      if (!board.onSurface) leftSurfaceOnSmallSlope = true;
    }
    assert.equal(launchedOnSmallSlope, false, 'Moderate ~12° slope must NOT trigger Hoverboard crest launch');
    assert.equal(leftSurfaceOnSmallSlope, false, 'Hoverboard must stay planted on small/moderate slopes');
  });

  it('keeps Hoverboard joystick turning smooth and gentle on small stick deflections', () => {
    const flat = () => 6.0;
    // Small sideways joystick nudge (24% right) for 0.25s (15 frames) -> gentle smooth turn, NOT snapping 90°!
    let gentle = createInitialOpenWorldHoverboardState(0, 0, 0, flat);
    gentle.speed = 18;
    const yawSteps: number[] = [];
    for (let i = 0; i < 15; i += 1) {
      const prevYaw = gentle.yaw;
      gentle = stepOpenWorldHoverboard(
        gentle,
        {
          steerX: 0.24,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: true,
          airRoll: 0,
          directMoveX: 0.24,
          directMoveZ: 0,
          autoAlign: true,
        },
        flat,
        905,
        1 / 60,
      ).next;
      yawSteps.push(Math.abs(gentle.yaw - prevYaw));
    }
    const totalGentleTurn = Math.abs(gentle.yaw);
    assert.ok(
      totalGentleTurn > 0.02 && totalGentleTurn < 0.22,
      `Small 24% joystick nudge over 0.25s should turn gently, not whip around (got ${totalGentleTurn.toFixed(3)} rad)`,
    );
    // Smooth ramp-in: first frame step must be smaller than later frames (no hard instant snap)
    assert.ok(
      yawSteps[0] < yawSteps[10],
      `Turn velocity must ease in smoothly via damping (frame0=${yawSteps[0].toFixed(4)} < frame10=${yawSteps[10].toFixed(4)})`,
    );

    // Classic steerX gentle nudge (25% right) should also turn progressively much slower than full deflection
    let softSteer = createInitialOpenWorldHoverboardState(0, 0, 0, flat);
    let fullSteer = createInitialOpenWorldHoverboardState(0, 0, 0, flat);
    softSteer.speed = 16;
    fullSteer.speed = 16;
    for (let i = 0; i < 20; i += 1) {
      softSteer = stepOpenWorldHoverboard(
        softSteer,
        { steerX: 0.25, jumpPressed: false, flipHold: false, dropHold: false, brakeHold: false, boostHold: true, airRoll: 0 },
        flat,
        905,
        1 / 60,
      ).next;
      fullSteer = stepOpenWorldHoverboard(
        fullSteer,
        { steerX: 1.0, jumpPressed: false, flipHold: false, dropHold: false, brakeHold: false, boostHold: true, airRoll: 0 },
        flat,
        905,
        1 / 60,
      ).next;
    }
    assert.ok(
      Math.abs(softSteer.yaw) < Math.abs(fullSteer.yaw) * 0.22,
      `25% steer input should produce a progressive gentle turn vs full deflection (soft=${Math.abs(softSteer.yaw).toFixed(3)}, full=${Math.abs(fullSteer.yaw).toFixed(3)})`,
    );
  });

  it('keeps Sci-Fi Car completely stationary when not accelerating (even downhill) and launches smoothly under throttle', () => {
    // Downhill slope descending along -Z (forward when yaw = 0)
    const downhillSlope = (_x: number, z: number): number => 12.0 + z * 0.16;
    let car = createInitialOpenWorldCarState(0, 0, 0, downhillSlope);
    assert.equal(car.speed, 0);

    // 1. Hands-off for 2 seconds on a downhill slope (even if boostTimer is active!) -> must stay parked at 0 m/s!
    car.boostTimer = 1.5;
    for (let i = 0; i < 120; i += 1) {
      car = stepOpenWorldCar(
        car,
        { throttle: false, brake: false, steerX: 0, drift: false },
        downhillSlope,
        905,
        true,
        1 / 60,
      ).next;
    }
    assert.equal(car.speed, 0, `Parked Sci-Fi Car with no throttle must not roll or accelerate (got ${car.speed.toFixed(3)})`);

    // 2. Smooth progressive launch from rest when holding throttle (0.5s should be controlled, not 100 km/h rocket)
    const flat = () => 6.0;
    let launchCar = createInitialOpenWorldCarState(0, 0, 0, flat);
    for (let i = 0; i < 30; i += 1) {
      launchCar = stepOpenWorldCar(
        launchCar,
        { throttle: true, brake: false, steerX: 0, drift: false },
        flat,
        905,
        true,
        1 / 60,
      ).next;
    }
    assert.ok(
      launchCar.speed > 4.0 && launchCar.speed < 11.5,
      `Sci-Fi Car 0.5s launch speed should ease in smoothly (got ${launchCar.speed.toFixed(2)} m/s)`,
    );
  });
});


