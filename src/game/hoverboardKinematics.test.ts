import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RIDER_SHIN_LEN,
  RIDER_THIGH_LEN,
  computeBackflipSpinRate,
  computeHoverboardRiderPose,
  expDamp,
  expDampAngle,
  solveTwoBoneLegIK,
  stepSpring1D,
} from './hoverboardKinematics';

test('expDamp and expDampAngle are frame-rate independent and shortest-arc wrapped', () => {
  // Single step of 0.1s should match ten 0.01s substeps to floating-point precision
  const oneBig = expDamp(0, 10, 6.0, 0.1);
  let tenSmall = 0;
  for (let i = 0; i < 10; i++) {
    tenSmall = expDamp(tenSmall, 10, 6.0, 0.01);
  }
  assert.ok(Math.abs(oneBig - tenSmall) < 1e-6, `Expected ${oneBig} ≈ ${tenSmall}`);

  // Angle damping across the +PI / -PI wrap boundary should take the short path
  const startAngle = Math.PI - 0.1;
  const targetAngle = -Math.PI + 0.1;
  const nextAngle = expDampAngle(startAngle, targetAngle, 12.0, 0.05);
  assert.ok(nextAngle > startAngle, 'Should cross PI boundary positively instead of going all the way around');
});

test('stepSpring1D smoothly converges to target without exploding', () => {
  let value = -0.3;
  let velocity = 3.5;
  for (let i = 0; i < 240; i++) {
    const res = stepSpring1D(value, velocity, 0, 140, 18, 1 / 60, 0.45);
    value = res.value;
    velocity = res.velocity;
    assert.ok(Number.isFinite(value) && Number.isFinite(velocity));
    assert.ok(Math.abs(value) <= 0.4501);
  }
  assert.ok(Math.abs(value) < 0.005, `Spring should settle near 0, got ${value}`);
});

test('solveTwoBoneLegIK keeps exact segment lengths and bends knee along pole hint', () => {
  const hip = { x: -0.1, y: 0.72, z: -0.05 };
  const foot = { x: -0.06, y: 0.135, z: -0.39 };
  const pole = { x: -0.6, y: 0.05, z: -0.8 };

  const ik = solveTwoBoneLegIK(hip, foot, RIDER_THIGH_LEN, RIDER_SHIN_LEN, pole);
  const thighActual = Math.hypot(ik.knee.x - ik.hip.x, ik.knee.y - ik.hip.y, ik.knee.z - ik.hip.z);
  const shinActual = Math.hypot(ik.foot.x - ik.knee.x, ik.foot.y - ik.knee.y, ik.foot.z - ik.knee.z);

  assert.ok(
    Math.abs(thighActual - RIDER_THIGH_LEN) < 1e-4,
    `Thigh length mismatch: ${thighActual} vs ${RIDER_THIGH_LEN}`,
  );
  assert.ok(
    Math.abs(shinActual - RIDER_SHIN_LEN) < 1e-4,
    `Shin length mismatch: ${shinActual} vs ${RIDER_SHIN_LEN}`,
  );
  assert.ok(ik.bendRatio > 0.15 && ik.bendRatio < 0.95, `Expected realistic knee flexion, got ${ik.bendRatio}`);
  // Knee should bend toward negative Z (forward) and negative X (open surf stance)
  assert.ok(ik.knee.z < (hip.z + foot.z) * 0.5, 'Knee should flex forward along pole hint');
});

test('computeHoverboardRiderPose adapts crouch, knee flexion, rail-drag arms, and flip tuck dynamically', () => {
  const cruise = computeHoverboardRiderPose({
    speed: 20,
    vy: 0,
    grounded: true,
    carve: 0,
    pitch: 0,
    roll: 0,
    landingSquash: 0,
    tuck: 0,
    dropCrouch: 0,
    throttleBoost: 0,
    boostTimer: 0,
    isCrashing: false,
    elapsed: 1.0,
  });

  const leftCarve = computeHoverboardRiderPose({
    speed: 24,
    vy: 0,
    grounded: true,
    carve: 0.85,
    pitch: 0,
    roll: 0.2,
    landingSquash: 0,
    tuck: 0,
    dropCrouch: 0,
    throttleBoost: 0,
    boostTimer: 0,
    isCrashing: false,
    elapsed: 1.0,
  });

  const flipPose = computeHoverboardRiderPose({
    speed: 24,
    vy: 4,
    grounded: false,
    carve: 0,
    pitch: 1.4,
    roll: 0,
    landingSquash: 0,
    tuck: 1.0,
    dropCrouch: 0,
    throttleBoost: 0,
    boostTimer: 0,
    isCrashing: false,
    elapsed: 1.0,
  });

  const landSquash = computeHoverboardRiderPose({
    speed: 22,
    vy: 0,
    grounded: true,
    carve: 0,
    pitch: 0,
    roll: 0,
    landingSquash: 0.42,
    tuck: 0,
    dropCrouch: 0,
    throttleBoost: 0,
    boostTimer: 0,
    isCrashing: false,
    elapsed: 1.0,
  });

  // Carving leans board & shifts hip into the turn while dropping inside arm
  assert.ok(leftCarve.boardCarveRoll > 0.45, 'Deep left carve should roll board cleanly');
  assert.ok(leftCarve.pelvisPos.x < cruise.pelvisPos.x - 0.08, 'Hip should shift laterally into turn');
  assert.ok(
    leftCarve.leftShoulderRot.z > cruise.leftShoulderRot.z + 0.18,
    'Inside surf arm should drop low toward the wave/deck on deep carve (+Z lowers left arm)',
  );
  assert.ok(
    leftCarve.rightShoulderRot.z > cruise.rightShoulderRot.z + 0.15,
    'Outside trailing arm should lift outward for counterbalance on deep carve (+Z raises right arm)',
  );

  // Backflip tuck curls torso, drops hips deeper, bends knees tightly, and reaches lead hand toward board
  assert.ok(flipPose.crouchFactor > cruise.crouchFactor + 0.45);
  assert.ok(flipPose.frontLegIK.bendRatio > cruise.frontLegIK.bendRatio + 0.15);
  assert.ok(flipPose.torsoRot.x > cruise.torsoRot.x + 0.45);
  assert.ok(flipPose.leftShoulderRot.x > cruise.leftShoulderRot.x + 0.5);

  // Landing squash compresses hips and increases knee bend without moving feet off board
  assert.ok(landSquash.pelvisPos.y < cruise.pelvisPos.y - 0.06);
  assert.equal(landSquash.frontLegIK.foot.y, 0.135);
  assert.equal(landSquash.backLegIK.foot.y, 0.135);
});

test('computeHoverboardRiderPose choreographs 4-phase backflip grab, barrel-roll tuck, asymmetric carving & secondary cloth/hair', () => {
  const baseInput = {
    speed: 24,
    vy: 2,
    grounded: false,
    carve: 0,
    carveVel: 0,
    pitch: 0,
    roll: 0,
    flipRot: 0,
    rollFlipRot: 0,
    rollSpinRate: 0,
    landingSquash: 0,
    tuck: 1.0,
    dropCrouch: 0,
    throttleBoost: 0,
    boostTimer: 0,
    airTime: 0.4,
    perfectPulse: 0,
    isCrashing: false,
    elapsed: 1.2,
  };

  // Phase 1: Launch pop & chest-open back-arch (flipRot ~ 0.45 rad)
  const flipLaunch = computeHoverboardRiderPose({ ...baseInput, flipRot: 0.45, vy: 8 });
  // Phase 2: Apex Method/Indy board-grab tuck (flipRot ~ 2.6 rad)
  const flipApexGrab = computeHoverboardRiderPose({ ...baseInput, flipRot: 2.6, vy: 0.5 });
  // Phase 3: Kick-out & landing spot (flipRot ~ 5.5 rad)
  const flipKickout = computeHoverboardRiderPose({ ...baseInput, flipRot: 5.5, vy: -6 });

  assert.ok(
    flipApexGrab.flipGrabFactor > 0.7,
    `Expected strong apex Method-grab blend > 0.7, got ${flipApexGrab.flipGrabFactor.toFixed(3)}`,
  );
  assert.ok(
    flipLaunch.flipGrabFactor < 0.2 && flipKickout.flipGrabFactor < 0.25,
    'Launch and kick-out phases should not stay locked in apex grab',
  );
  assert.ok(
    Math.abs(flipApexGrab.boardGrabTweakYaw) > 0.14 && Math.abs(flipApexGrab.boardGrabTweakRoll) > 0.1,
    'Apex Method-grab should stylishly tweak board yaw & roll',
  );
  assert.ok(
    flipApexGrab.torsoRot.x > flipLaunch.torsoRot.x + 0.45,
    'Apex tuck should curl torso much tighter than chest-open launch pop',
  );
  // Natural relaxed arms when idle/cruising (no awkward raised arms!)
  const relaxedIdle = computeHoverboardRiderPose({
    ...baseInput,
    grounded: true,
    speed: 0,
    vy: 0,
    tuck: 0,
    flipRot: 0,
    airTime: 0,
  });
  assert.ok(
    Math.abs(relaxedIdle.leftShoulderRot.z) < 0.18 &&
      Math.abs(relaxedIdle.rightShoulderRot.z) < 0.18,
    `Idle Nomad arms must hang naturally at sides, got L=${relaxedIdle.leftShoulderRot.z.toFixed(2)}, R=${relaxedIdle.rightShoulderRot.z.toFixed(2)}`,
  );
  assert.ok(
    flipLaunch.rightShoulderRot.z > 0.72 &&
      flipLaunch.leftShoulderRot.z < -0.72 &&
      flipApexGrab.leftShoulderRot.x > flipLaunch.leftShoulderRot.x + 0.9 &&
      flipApexGrab.leftElbowRot.x > 0.85,
    'Backflip should spread both arms wide on launch, then tuck tightly and reach forward onto board rail at apex',
  );
  assert.ok(
    flipLaunch.riderFlipLeadPitch < -0.15 && flipApexGrab.riderFlipLeadPitch > 0.25,
    'Upper body should arch back on launch and whip into a tight tuck at apex',
  );

  // Barrel-roll corkscrew tuck (high rollSpinRate)
  const barrelRollPose = computeHoverboardRiderPose({
    ...baseInput,
    tuck: 0,
    flipRot: 0,
    rollFlipRot: 2.4,
    rollSpinRate: 4.7,
  });
  assert.ok(
    barrelRollPose.crouchFactor > 0.35,
    'Active 360° barrel roll should pull rider into compact aerodynamic corkscrew tuck',
  );
  assert.ok(
    Math.abs(barrelRollPose.hairTailRot.z) > 0.15 &&
      Math.abs(barrelRollPose.coatLeftRot.z - barrelRollPose.coatRightRot.z) > 0.1,
    'Ponytail and split coat-tails should react dynamically to high-speed barrel roll',
  );

  // Asymmetric heelside (+carve) vs toeside (-carve) carving + carveVel edge-transition anticipation
  const heelCarve = computeHoverboardRiderPose({
    ...baseInput,
    grounded: true,
    tuck: 0,
    vy: 0,
    carve: 0.9,
    carveVel: 0,
  });
  const toeCarve = computeHoverboardRiderPose({
    ...baseInput,
    grounded: true,
    tuck: 0,
    vy: 0,
    carve: -0.9,
    carveVel: 0,
  });
  const edgeSteady = computeHoverboardRiderPose({
    ...baseInput,
    grounded: true,
    tuck: 0,
    vy: 0,
    carve: 0.2,
    carveVel: 0,
  });
  const edgeSnap = computeHoverboardRiderPose({
    ...baseInput,
    grounded: true,
    tuck: 0,
    vy: 0,
    carve: 0.2,
    carveVel: 2.8,
  });
  assert.ok(
    toeCarve.torsoRot.x > heelCarve.torsoRot.x + 0.08,
    'Toeside carve should lean chest further forward over toe edge than open heelside carve',
  );
  assert.ok(
    edgeSnap.headRot.y - edgeSteady.headRot.y > 0.14 &&
      edgeSnap.torsoRot.y - edgeSteady.torsoRot.y > 0.14,
    'Fast edge-transition carveVel should lead with anticipatory head & shoulder rotation',
  );
});

test('video-matched backflip choreography: variable angular velocity, pre-lip crouch, wide launch & landing-spot open-out', () => {
  // Conservation of angular momentum: tight inverted tuck spins faster than open launch or open-out
  const launchRate = computeBackflipSpinRate(0.35, 1.0);
  const tuckRate = computeBackflipSpinRate(2.65, 1.0);
  const openOutRate = computeBackflipSpinRate(5.6, 1.0);
  assert.ok(
    tuckRate > launchRate + 1.4 && tuckRate > openOutRate + 1.4,
    `Expected tuck spin rate (${tuckRate.toFixed(2)}) >> launch (${launchRate.toFixed(2)}) and open-out (${openOutRate.toFixed(2)})`,
  );

  // Pre-lip kicker crouch on upward slope (Video 00:00)
  const flatCruise = computeHoverboardRiderPose({
    speed: 20,
    vy: 0,
    grounded: true,
    carve: 0,
    pitch: 0.2,
    roll: 0,
    landingSquash: 0,
    tuck: 0,
    dropCrouch: 0,
    throttleBoost: 0,
    boostTimer: 0,
    crestPopCharge: 0,
    isCrashing: false,
    elapsed: 1.0,
  });
  const lipCoil = computeHoverboardRiderPose({
    speed: 20,
    vy: 0,
    grounded: true,
    carve: 0,
    pitch: 0.2,
    roll: 0,
    landingSquash: 0,
    tuck: 0,
    dropCrouch: 0,
    throttleBoost: 0,
    boostTimer: 0,
    crestPopCharge: 0.92,
    isCrashing: false,
    elapsed: 1.0,
  });
  assert.ok(lipCoil.crouchFactor > flatCruise.crouchFactor + 0.35, 'Approaching lip should coil legs deeply');
  assert.ok(lipCoil.pelvisPos.y < flatCruise.pelvisPos.y - 0.1, 'Approaching lip should lower rider hips');

  // Launch pop (Video 00:01): wide symmetric arms & backward arch
  const launchPose = computeHoverboardRiderPose({
    speed: 22,
    vy: 12,
    grounded: false,
    carve: 0,
    pitch: 0.55,
    roll: 0,
    flipRot: 0.55,
    landingSquash: -0.2,
    tuck: 1.0,
    dropCrouch: 0,
    throttleBoost: 0,
    boostTimer: 0,
    isCrashing: false,
    elapsed: 1.2,
  });
  // Open-out landing spot (Video 00:03): wide symmetric arms & head pitching forward to spot ground
  const openOutPose = computeHoverboardRiderPose({
    speed: 22,
    vy: -7,
    grounded: false,
    carve: 0,
    pitch: 5.55,
    roll: 0,
    flipRot: 5.55,
    landingSquash: 0,
    tuck: 1.0,
    dropCrouch: 0,
    throttleBoost: 0,
    boostTimer: 0,
    isCrashing: false,
    elapsed: 1.8,
  });

  assert.ok(launchPose.flipLaunchPopFactor > 0.55, 'Launch pop factor should peak right after lip release');
  assert.ok(
    launchPose.leftShoulderRot.z < -0.5 && launchPose.rightShoulderRot.z > 0.5,
    'Launch pop should spread BOTH arms wide like wings',
  );
  assert.ok(launchPose.headRot.x < -0.25, 'Rider head should arch back during launch pop');

  assert.ok(openOutPose.flipOpenOutFactor > 0.65, 'Open-out factor should peak as flip completes');
  assert.ok(
    openOutPose.leftShoulderRot.z < -0.45 && openOutPose.rightShoulderRot.z > 0.45,
    'Open-out should flare BOTH arms symmetrically wide for balance before touchdown',
  );
  assert.ok(openOutPose.headRot.x > 0.14, 'Rider head should look forward/down to spot landing during open-out');
});

test('idle and cruise hoverboard stance stays natural, upright, un-crossed, and free of exaggerated twists', () => {
  const idle = computeHoverboardRiderPose({
    speed: 0,
    vy: 0,
    grounded: true,
    carve: 0,
    pitch: 0,
    roll: 0,
    landingSquash: 0,
    tuck: 0,
    dropCrouch: 0,
    throttleBoost: 0,
    boostTimer: 0,
    isCrashing: false,
    elapsed: 0.5,
  });

  // Un-crossed hips: front hip sits forward of back hip (matching frontFoot z < 0, backFoot z > 0)
  assert.ok(
    idle.frontLegIK.hip.z < idle.backLegIK.hip.z,
    `Hips must not cross: frontHip.z=${idle.frontLegIK.hip.z.toFixed(3)} should be < backHip.z=${idle.backLegIK.hip.z.toFixed(3)}`,
  );
  // Natural shoulder-width foot spacing (~0.57m, not an extreme 0.80m split)
  const stanceSpan = Math.hypot(
    idle.frontFootPos.x - idle.backFootPos.x,
    idle.frontFootPos.z - idle.backFootPos.z,
  );
  assert.ok(stanceSpan > 0.48 && stanceSpan < 0.65, `Expected natural stance span ~0.58m, got ${stanceSpan.toFixed(2)}m`);

  // Knees flex gently forward (-Z) and slightly right (+X) matching toes, not sharply bent 90 deg
  assert.ok(idle.frontLegIK.bendRatio < 0.35 && idle.backLegIK.bendRatio < 0.35, 'Idle knees should be softly athletic, not sharply bent');
  assert.ok(idle.frontLegIK.knee.x > idle.frontLegIK.hip.x, 'Front knee should flex along forward-right toe alignment');
  assert.ok(idle.backLegIK.knee.x > idle.backLegIK.hip.x, 'Back knee should flex along forward-right toe alignment');

  // Calm upright posture & level forward gaze (pelvis + torso + head yaw sum ≈ 0, pitch sum ≈ 0)
  const netYaw = idle.pelvisRot.y + idle.torsoRot.y + idle.headRot.y;
  const netPitch = idle.pelvisRot.x + idle.torsoRot.x + idle.headRot.x;
  assert.ok(Math.abs(netYaw) < 0.05, `Idle gaze should face cleanly forward, got netYaw=${netYaw.toFixed(3)}`);
  assert.ok(Math.abs(netPitch) < 0.05, `Idle head should stay level, got netPitch=${netPitch.toFixed(3)}`);
  assert.ok(idle.torsoRot.x >= 0 && idle.torsoRot.x < 0.12, `Idle torso lean should be gentle, got ${idle.torsoRot.x.toFixed(3)}`);

  // Cloak & hip drapes hang calmly with gravity at rest instead of jutting stiffly backward
  assert.ok(idle.cloakPitch < 0.08, `Idle cloak should hang naturally downward, got cloakPitch=${idle.cloakPitch.toFixed(3)}`);
});



