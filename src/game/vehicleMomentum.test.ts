import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialFlightState,
  getAerialMomentumProfile,
  stepFlightPhysics,
  type AerialFlyerProfileId,
} from './flightPhysics';
import {
  createInitialOpenWorldCarState,
  createInitialOpenWorldHoverboardState,
  shapeAnalogSteer,
  stepOpenWorldCar,
  stepOpenWorldHoverboard,
} from './openWorldVehiclePhysics';
import { applyAxisDeadzone } from './gamepadInput';

const flatGround = () => 6.0;
const DT = 1 / 60;

describe('Vehicle Forward Linear Momentum & Proportional Analog Precision', () => {
  it('locks aircraft velocity cleanly along the forward nose vector while carrying realistic wide turn-radius momentum (especially Sci-Fi Jet)', () => {
    const runOneSecRightTurn = (flyerType: AerialFlyerProfileId, arcadeBankTurn: boolean, surge = false) => {
      let state = createInitialFlightState({ x: 0, y: 42, z: 0, yaw: 0, pitch: 0 });
      if (surge) {
        state.speed = 34;
        state.vz = -34;
      }
      let maxSlip = 0;
      // Hold right turn (e.g., R1 / full stick right) for 1.0 second (60 frames)
      for (let i = 0; i < 60; i += 1) {
        state = stepFlightPhysics(
          state,
          { steerX: 1, steerY: 0, surge, arcadeBankTurn, flyerType },
          flatGround,
          [],
          DT,
        );
        maxSlip = Math.max(maxSlip, Math.abs(state.slipAngle));
      }
      const velYaw = Math.atan2(-state.vx, -state.vz);
      return {
        noseTurnRad: Math.abs(state.yaw),
        velTurnRad: Math.abs(velYaw),
        slipRad: Math.abs(state.slipAngle),
        maxSlipRad: maxSlip,
        forwardMomentumLeft: -state.vz / Math.max(0.001, Math.hypot(state.vx, state.vz)),
      };
    };

    const jet = runOneSecRightTurn('jet', true);
    const jetFast = runOneSecRightTurn('jet', true, true);
    const watercraft = runOneSecRightTurn('watercraft', true);
    const classic = runOneSecRightTurn('classic-plane', true);
    const spirit = runOneSecRightTurn('spirit', true);
    const drone = runOneSecRightTurn('drone', false);

    // 1. Fixed-wing aircraft & watercraft MUST ALWAYS fly along their forward nose vector (zero sideways crabbing!)
    for (const [label, res] of [
      ['jet', jet],
      ['jetFast', jetFast],
      ['watercraft', watercraft],
      ['classic-plane', classic],
      ['spirit', spirit],
    ] as const) {
      assert.ok(
        res.maxSlipRad < 0.08,
        `${label} must fly strictly along its forward nose vector (maxSlip=${res.maxSlipRad.toFixed(4)} rad, expected < 0.08)`,
      );
      assert.ok(
        Math.abs(res.noseTurnRad - res.velTurnRad) < 0.08,
        `${label} velocity heading (${res.velTurnRad.toFixed(3)}) must track nose heading (${res.noseTurnRad.toFixed(3)})`,
      );
    }

    // 2. Heavy Sci-Fi Jet curves in a realistic wide, weighty arc (does NOT snap 90 deg in 1s!)
    assert.ok(
      jet.velTurnRad > 0.45 && jet.velTurnRad < 1.05,
      `Sci-Fi Jet should carve a sweeping weighty arc in 1s (turn=${jet.velTurnRad.toFixed(3)} rad)`,
    );
    assert.ok(
      jet.forwardMomentumLeft > 0.55,
      `Sci-Fi Jet should still retain forward (-Z) momentum after 1s of R1 (cos=${jet.forwardMomentumLeft.toFixed(3)})`,
    );

    // 3. Higher airspeed creates a WIDER turn radius (real v^2/R momentum!)
    assert.ok(
      jetFast.velTurnRad < jet.velTurnRad,
      `High-speed Sci-Fi Jet (${jetFast.velTurnRad.toFixed(3)}) must carve a wider arc than cruise (${jet.velTurnRad.toFixed(3)})`,
    );

    // 4. Clear vehicle weight hierarchy: Sci-Fi Jet widest arc -> Watercraft -> Classic Plane -> Spirit -> Drone
    assert.ok(
      jet.velTurnRad < watercraft.velTurnRad &&
        watercraft.velTurnRad < classic.velTurnRad &&
        classic.velTurnRad < spirit.velTurnRad &&
        spirit.velTurnRad < drone.velTurnRad,
      `Turn radius hierarchy should follow craft weight (jet=${jet.velTurnRad.toFixed(3)}, sub=${watercraft.velTurnRad.toFixed(3)}, classic=${classic.velTurnRad.toFixed(3)}, spirit=${spirit.velTurnRad.toFixed(3)}, drone=${drone.velTurnRad.toFixed(3)})`,
    );
    assert.ok(
      getAerialMomentumProfile('jet').turnRateScale < getAerialMomentumProfile('classic-plane').turnRateScale,
      'Sci-Fi Jet must have a wider realistic turn radius than Classic Plane',
    );
  });

  it('provides strictly proportional analog steering precision (small vs medium vs full stick) across all 5 aerial vehicles', () => {
    const flyers: Array<{ id: AerialFlyerProfileId; banked: boolean }> = [
      { id: 'jet', banked: true },
      { id: 'classic-plane', banked: true },
      { id: 'watercraft', banked: true },
      { id: 'spirit', banked: true },
      { id: 'drone', banked: false },
    ];

    for (const { id, banked } of flyers) {
      const runSteer = (steerX: number) => {
        let s = createInitialFlightState({ x: 0, y: 42, z: 0, yaw: 0, pitch: 0 });
        for (let i = 0; i < 45; i += 1) {
          s = stepFlightPhysics(
            s,
            { steerX, steerY: 0, surge: false, arcadeBankTurn: banked, flyerType: id },
            flatGround,
            [],
            DT,
          );
        }
        return { absYaw: Math.abs(s.yaw), absRoll: Math.abs(s.roll) };
      };

      const small = runSteer(0.25);
      const med = runSteer(0.6);
      const full = runSteer(1.0);

      assert.ok(
        small.absYaw > 0.01 && small.absYaw < med.absYaw && med.absYaw < full.absYaw,
        `${id} must turn proportionally with stick deflection (0.25=${small.absYaw.toFixed(3)}, 0.6=${med.absYaw.toFixed(3)}, 1.0=${full.absYaw.toFixed(3)})`,
      );
      assert.ok(
        small.absYaw < full.absYaw * 0.25,
        `${id} small 25% stick nudge must be gentle (< 25% of full turn) for fine accuracy (small=${small.absYaw.toFixed(3)}, full=${full.absYaw.toFixed(3)})`,
      );
      if (banked) {
        assert.ok(
          small.absRoll < med.absRoll && med.absRoll < full.absRoll,
          `${id} bank angle must scale smoothly with stick deflection`,
        );
      }
    }
  });

  it('delivers proportional analog precision and realistic road grip (vs drift slide) on Car, Rally Car, and Motorcycle', () => {
    for (const isMotorcycle of [false, true]) {
      const label = isMotorcycle ? 'Motorcycle' : 'Car/Rally';
      const runSteer = (steerX: number, drift = false) => {
        let c = createInitialOpenWorldCarState(0, 0, 0, flatGround);
        c.speed = 24;
        c.vz = -24;
        for (let i = 0; i < 35; i += 1) {
          c = stepOpenWorldCar(
            c,
            { throttle: true, brake: false, steerX, drift },
            flatGround,
            905,
            true,
            DT,
            { isMotorcycle },
          ).next;
        }
        const velYaw = Math.atan2(-c.vx, -c.vz);
        return { absYaw: Math.abs(c.yaw), velLag: Math.abs(c.yaw - velYaw) };
      };

      const small = runSteer(0.25);
      const med = runSteer(0.6);
      const full = runSteer(1.0);

      assert.ok(
        small.absYaw > 0.02 && small.absYaw < med.absYaw && med.absYaw < full.absYaw,
        `${label} must scale steering proportionally (0.25=${small.absYaw.toFixed(3)}, 0.6=${med.absYaw.toFixed(3)}, 1.0=${full.absYaw.toFixed(3)})`,
      );
      assert.ok(
        small.absYaw < full.absYaw * 0.25,
        `${label} small 25% stick nudge should allow delicate lane accuracy`,
      );
      // Normal non-drifting tires grip cleanly along nose heading (no sideways ice-skating!)
      assert.ok(
        full.velLag < 0.22,
        `${label} normal non-drifting tires should track nose heading cleanly (velLag=${full.velLag.toFixed(3)} rad)`,
      );
      if (!isMotorcycle) {
        const drifting = runSteer(1.0, true);
        assert.ok(
          drifting.velLag > full.velLag + 0.12,
          `Car drifting should smoothly increase tail slip vs normal grip (drift=${drifting.velLag.toFixed(3)}, normal=${full.velLag.toFixed(3)})`,
        );
      }
    }
  });

  it('delivers proportional analog precision with crisp lightweight tracking on Hoverboard', () => {
    const runDirectLateral = (lateral: number) => {
      let b = createInitialOpenWorldHoverboardState(0, 0, 0, flatGround);
      b.speed = 22;
      b.vz = -22;
      for (let i = 0; i < 25; i += 1) {
        b = stepOpenWorldHoverboard(
          b,
          {
            steerX: lateral,
            jumpPressed: false,
            flipHold: false,
            dropHold: false,
            brakeHold: false,
            boostHold: true,
            airRoll: 0,
            directMoveX: lateral,
            directMoveZ: -Math.sqrt(Math.max(0, 1 - lateral * lateral)),
            autoAlign: true,
          },
          flatGround,
          905,
          DT,
        ).next;
      }
      const velYaw = Math.atan2(-b.vx, -b.vz);
      return { absYaw: Math.abs(b.yaw), velLag: Math.abs(b.yaw - velYaw) };
    };

    const small = runDirectLateral(0.2);
    const med = runDirectLateral(0.55);
    const full = runDirectLateral(0.98);
    assert.ok(
      small.absYaw > 0.01 && small.absYaw < med.absYaw && med.absYaw < full.absYaw,
      `Hoverboard forward+lateral stick must scale smoothly (0.2=${small.absYaw.toFixed(3)}, 0.55=${med.absYaw.toFixed(3)}, 0.98=${full.absYaw.toFixed(3)})`,
    );
    assert.ok(
      full.velLag < 0.02,
      `Hoverboard should stay nimble and track its heading crisply without heavy plane-like momentum lag (velLag=${full.velLag.toFixed(4)} rad)`,
    );
  });

  it('keeps gamepad deadzone and analog shaping curves strictly monotonic and progressive', () => {
    const samples = [0.2, 0.35, 0.55, 0.75, 0.9, 1.0];
    let prevGp = 0;
    let prevSteer = 0;
    for (const s of samples) {
      const gp = applyAxisDeadzone(s);
      const st = shapeAnalogSteer(s);
      assert.ok(gp > prevGp, `applyAxisDeadzone must strictly increase at ${s}`);
      assert.ok(st > prevSteer, `shapeAnalogSteer must strictly increase at ${s}`);
      prevGp = gp;
      prevSteer = st;
    }
    assert.ok(applyAxisDeadzone(0.25) < 0.14, 'small gamepad nudge should remain fine & controllable');
    assert.equal(applyAxisDeadzone(1), 1);
    assert.equal(shapeAnalogSteer(1), 1);
  });

  it('transitions smoothly without snapping when flicking joystick right -> left across all aerial vehicles', () => {
    const flyers: Array<{ id: AerialFlyerProfileId; banked: boolean; minZeroCrossFrames: number }> = [
      { id: 'jet', banked: true, minZeroCrossFrames: 18 },
      { id: 'watercraft', banked: true, minZeroCrossFrames: 16 },
      { id: 'classic-plane', banked: true, minZeroCrossFrames: 14 },
      { id: 'spirit', banked: true, minZeroCrossFrames: 13 },
      { id: 'drone', banked: false, minZeroCrossFrames: 10 },
    ];

    for (const { id, banked, minZeroCrossFrames } of flyers) {
      let s = createInitialFlightState({ x: 0, y: 42, z: 0, yaw: 0, pitch: 0 });
      // Establish a steady full right turn for 0.8s (48 frames)
      for (let i = 0; i < 48; i += 1) {
        s = stepFlightPhysics(
          s,
          { steerX: 1, steerY: 0, surge: false, arcadeBankTurn: banked, flyerType: id },
          flatGround,
          [],
          DT,
        );
      }
      assert.ok(
        s.yawRate < -0.58,
        `${id} should reach steady right yawRate before reversal (got ${s.yawRate.toFixed(3)})`,
      );

      // Immediately flick joystick full right (+1) -> full left (-1) and inspect every frame
      let zeroCrossFrame = -1;
      let maxFrameYawRateJump = 0;
      let maxFrameRollJump = 0;
      let counterBankYawFrames = 0;
      let maxReversalSlip = 0;

      for (let f = 1; f <= 60; f += 1) {
        const prevYawRate = s.yawRate;
        const prevRoll = s.roll;
        s = stepFlightPhysics(
          s,
          { steerX: -1, steerY: 0, surge: false, arcadeBankTurn: banked, flyerType: id },
          flatGround,
          [],
          DT,
        );
        maxFrameYawRateJump = Math.max(maxFrameYawRateJump, Math.abs(s.yawRate - prevYawRate));
        maxFrameRollJump = Math.max(maxFrameRollJump, Math.abs(s.roll - prevRoll));
        maxReversalSlip = Math.max(maxReversalSlip, Math.abs(s.slipAngle));
        if (zeroCrossFrame === -1 && s.yawRate >= 0) {
          zeroCrossFrame = f;
        }
        // Banked aircraft must NEVER yaw strongly left while wings are still steeply banked right!
        if (banked && s.roll < -0.25 && s.yawRate > 0.12) {
          counterBankYawFrames += 1;
        }
      }

      assert.ok(
        zeroCrossFrame >= minZeroCrossFrames,
        `${id} right->left reversal must smoothly unwind instead of snapping (crossed 0 on frame ${zeroCrossFrame}, expected >= ${minZeroCrossFrames})`,
      );
      assert.ok(
        zeroCrossFrame <= 45,
        `${id} right->left reversal must still transition cleanly without feeling stuck (crossed 0 on frame ${zeroCrossFrame})`,
      );
      assert.ok(
        maxFrameYawRateJump < 0.14,
        `${id} single-frame yawRate jump must stay silky smooth (max=${maxFrameYawRateJump.toFixed(4)} rad/s)`,
      );
      assert.ok(
        maxFrameRollJump < 0.065,
        `${id} single-frame roll step must stay silky smooth (max=${maxFrameRollJump.toFixed(4)} rad)`,
      );
      if (banked) {
        assert.ok(
          maxReversalSlip < 0.08,
          `${id} must NEVER slide sideways off its nose during right->left reversal (maxSlip=${maxReversalSlip.toFixed(4)} rad)`,
        );
      }
      assert.equal(
        counterBankYawFrames,
        0,
        `${id} must not yaw left while wings are still banked hard right (counterBankFrames=${counterBankYawFrames})`,
      );
      assert.ok(
        s.yawRate > 0.58,
        `${id} should build steady left turn after smoothly completing the reversal (got ${s.yawRate.toFixed(3)})`,
      );
    }
  });

  it('transitions smoothly without snapping when flicking joystick right -> left on Car, Rally, Motorcycle, and Hoverboard', () => {
    // 1. Car/Rally & Motorcycle right -> left reversal
    for (const isMotorcycle of [false, true]) {
      const label = isMotorcycle ? 'Motorcycle' : 'Car/Rally';
      let c = createInitialOpenWorldCarState(0, 0, 0, flatGround);
      c.speed = 24;
      c.vz = -24;
      for (let i = 0; i < 40; i += 1) {
        c = stepOpenWorldCar(
          c,
          { throttle: true, brake: false, steerX: 1, drift: false },
          flatGround,
          905,
          true,
          DT,
          { isMotorcycle },
        ).next;
      }
      assert.ok(c.yawRate < -1.1, `${label} should establish full right turn before reversal`);

      let zeroCrossFrame = -1;
      let maxYawJump = 0;
      for (let f = 1; f <= 50; f += 1) {
        const prevYawRate = c.yawRate;
        c = stepOpenWorldCar(
          c,
          { throttle: true, brake: false, steerX: -1, drift: false },
          flatGround,
          905,
          true,
          DT,
          { isMotorcycle },
        ).next;
        maxYawJump = Math.max(maxYawJump, Math.abs(c.yawRate - prevYawRate));
        if (zeroCrossFrame === -1 && c.yawRate >= 0) zeroCrossFrame = f;
      }
      assert.ok(
        zeroCrossFrame >= 12 && zeroCrossFrame <= 36,
        `${label} right->left reversal must smoothly unwind through center (crossed 0 on frame ${zeroCrossFrame})`,
      );
      assert.ok(
        maxYawJump < 0.13,
        `${label} single-frame yawRate step must stay smooth (max=${maxYawJump.toFixed(4)})`,
      );
      assert.ok(
        c.yawRate > 1.0,
        `${label} should cleanly reach full left cornering after smooth reversal (got ${c.yawRate.toFixed(3)})`,
      );
    }

    // 2. Hoverboard direct-move right -> left reversal (crisp & nimble, NOT heavy like planes/cars!)
    let b = createInitialOpenWorldHoverboardState(0, 0, 0, flatGround);
    b.speed = 20;
    b.vz = -20;
    for (let i = 0; i < 18; i += 1) {
      b = stepOpenWorldHoverboard(
        b,
        {
          steerX: 1,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: true,
          airRoll: 0,
          directMoveX: 0.9,
          directMoveZ: -0.43,
          autoAlign: true,
        },
        flatGround,
        905,
        DT,
      ).next;
    }
    assert.ok((b.yawRate ?? 0) < -0.5, `Hoverboard should establish crisp right carve before reversal (got ${(b.yawRate ?? 0).toFixed(3)})`);

    let hoverCrossFrame = -1;
    for (let f = 1; f <= 30; f += 1) {
      b = stepOpenWorldHoverboard(
        b,
        {
          steerX: -1,
          jumpPressed: false,
          flipHold: false,
          dropHold: false,
          brakeHold: false,
          boostHold: true,
          airRoll: 0,
          directMoveX: -0.9,
          directMoveZ: -0.43,
          autoAlign: true,
        },
        flatGround,
        905,
        DT,
      ).next;
      if (hoverCrossFrame === -1 && (b.yawRate ?? 0) >= 0) hoverCrossFrame = f;
    }
    assert.ok(
      hoverCrossFrame >= 2 && hoverCrossFrame <= 8,
      `Hoverboard right->left reversal must stay nimble and lightweight (crossed 0 on frame ${hoverCrossFrame})`,
    );
    assert.ok(
      b.yaw > 0.5,
      `Hoverboard should briskly carve into the new left direction after reversal (yaw=${b.yaw.toFixed(3)})`,
    );
  });
});
