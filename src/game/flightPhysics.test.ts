import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBreezeRingBoost,
  computeContinuousWingKinematics,
  createInitialFlightState,
  evaluateBreezeRingPassage,
  sampleClouds,
  sampleLagoonDrafts,
  sampleRidgeLift,
  sampleThermals,
  shapeControlInput,
  simulateFlightTelemetryCurve,
  stepFlightPhysics,
  DEFAULT_FLIGHT_CONFIG,
  FLIGHT_PRESETS,
} from './flightPhysics';
import {
  BREEZE_RINGS,
  CLOUDS,
  GATES,
  LAGOON_DRAFTS,
  SPAWN_POSE,
  THERMALS,
  WATER_LEVEL,
  WIND_STREAMS,
  groundHeightAt,
} from './worldLayout';
import { createInitialJourneyState, evaluateGatePassage } from './journeyRules';

test('non-linear expo input shaping gives fine center precision and full edge authority', () => {
  assert.ok(shapeControlInput(0.25) < 0.15, 'quarter deflection should be gentle for precision');
  assert.ok(shapeControlInput(0.25) > 0.08, 'quarter deflection should still respond');
  assert.equal(shapeControlInput(1), 1);
  assert.equal(shapeControlInput(-1), -1);
  assert.equal(shapeControlInput(0), 0);
});

test('spawned spirit glides forward effortlessly with zero input and survives', () => {
  let state = createInitialFlightState(SPAWN_POSE);
  const neutralInput = { steerX: 0, steerY: 0, surge: false };

  for (let i = 0; i < 180; i++) {
    state = stepFlightPhysics(state, neutralInput, groundHeightAt, WIND_STREAMS, 1 / 60);
  }

  assert.ok(state.z < SPAWN_POSE.z - 30, `expected forward motion along -Z, got z=${state.z}`);
  assert.ok(state.y > WATER_LEVEL + 2, `expected spirit safely above water, got y=${state.y}`);
  assert.ok(
    state.speed >= DEFAULT_FLIGHT_CONFIG.minSpeed,
    `expected speed >= minSpeed, got ${state.speed}`,
  );
});

test('left/right stick moves and steers level without Z-axis roll, while explicit rollInput tilts smoothly', () => {
  let state = createInitialFlightState(SPAWN_POSE);
  const turnRight = { steerX: 1, steerY: 0, surge: false };

  for (let i = 0; i < 36; i++) {
    state = stepFlightPhysics(state, turnRight, groundHeightAt, WIND_STREAMS, 1 / 60);
  }

  assert.ok(state.x > 3.0, `expected strong rightward lateral movement +X, got x=${state.x}`);
  assert.ok(
    Math.abs(state.roll) < 0.08,
    `steerX should keep wings level without Z-axis roll, got roll=${state.roll}`,
  );
  assert.ok(
    state.headLookYaw < -0.1,
    `expected headLookYaw to anticipate right steer, got ${state.headLookYaw}`,
  );

  // Explicit rollInput (Q/E or LB/RB) tilts the craft on its roll axis like the hoverboard
  let rolled = createInitialFlightState(SPAWN_POSE);
  for (let i = 0; i < 24; i++) {
    rolled = stepFlightPhysics(
      rolled,
      { steerX: 0, steerY: 0, surge: false, rollInput: 1 },
      groundHeightAt,
      WIND_STREAMS,
      1 / 60,
    );
  }
  assert.ok(rolled.roll > 0.45, `explicit rollInput=+1 should tilt left smoothly, got roll=${rolled.roll}`);
});

test('dive builds conserved kinetic energy that carries into an effortless upward climb', () => {
  let state = createInitialFlightState({ x: 0, y: 42, z: 20, yaw: 0, pitch: -0.35 });
  const diveInput = { steerX: 0, steerY: -1, surge: false };

  for (let i = 0; i < 75; i++) {
    state = stepFlightPhysics(state, diveInput, groundHeightAt, WIND_STREAMS, 1 / 60);
  }
  const diveSpeed = state.speed;
  assert.ok(
    diveSpeed > DEFAULT_FLIGHT_CONFIG.cruiseSpeed + 4,
    `dive should build momentum, got ${diveSpeed}`,
  );

  // Pull up into a soaring climb without pressing surge
  const pullUpInput = { steerX: 0, steerY: 1, surge: false };
  for (let i = 0; i < 45; i++) {
    state = stepFlightPhysics(state, pullUpInput, groundHeightAt, WIND_STREAMS, 1 / 60);
  }
  assert.ok(state.vy > 2.5, `pulling out of dive should lift trajectory upward, got vy=${state.vy}`);
  assert.ok(state.speed > DEFAULT_FLIGHT_CONFIG.minSpeed + 3, 'climb should retain smooth momentum');
});

test('gentle low approach over water triggers hydro-skim cushion while deliberate plunge dives into swimming', () => {
  // 1. Gentle low-angle approach over MyMap's Emerald Lake glides cleanly on hydro-skim cushion
  let skimState = createInitialFlightState({ x: 208, y: 3.2, z: 215, yaw: 0, pitch: -0.22 });
  const shallowInput = { steerX: 0, steerY: -0.32, surge: false };
  let peakSkim = 0;
  for (let i = 0; i < 100; i++) {
    skimState = stepFlightPhysics(skimState, shallowInput, groundHeightAt, WIND_STREAMS, 1 / 60);
    peakSkim = Math.max(peakSkim, skimState.skimIntensity);
  }
  assert.equal(skimState.isSwimming, false, 'gentle low skim should stay airborne on water cushion');
  assert.ok(skimState.y >= WATER_LEVEL + 0.95, `water cushion must keep spirit above water, got y=${skimState.y}`);
  assert.ok(peakSkim > 0.15, `expected active water skim mist intensity, got peak=${peakSkim}`);

  // 2. Deliberate deep dive plunge into Emerald Lake enters smooth underwater swimming
  let swimState = createInitialFlightState({ x: 208, y: 6.2, z: 212, yaw: 0, pitch: -0.45 });
  const plungeInput = { steerX: 0, steerY: -1, surge: false, tuck: true };
  let enteredSwim = false;
  for (let i = 0; i < 85; i++) {
    swimState = stepFlightPhysics(swimState, plungeInput, groundHeightAt, WIND_STREAMS, 1 / 60);
    if (swimState.isSwimming) enteredSwim = true;
  }
  assert.ok(enteredSwim && swimState.isSwimming, 'deep plunge into open water should enter swimming mode');
  assert.ok(swimState.y < WATER_LEVEL, `swimming spirit should submerge below water level, got y=${swimState.y}`);
  const seabed = groundHeightAt(swimState.x, swimState.z);
  assert.ok(swimState.y >= seabed + 1.0, `seabed floor must prevent sinking under ground, y=${swimState.y}, seabed=${seabed}`);
});

test('wing-beat impulse fires on surgeJustPressed and surge hold stays within maxSpeed', () => {
  let state = createInitialFlightState(SPAWN_POSE);
  state = stepFlightPhysics(
    state,
    { steerX: 0, steerY: 0, surge: true, surgeJustPressed: true },
    groundHeightAt,
    WIND_STREAMS,
    1 / 60,
  );
  assert.ok(state.flapTimer > 0.4, 'wing-beat flapTimer should engage on surgeJustPressed');
  assert.ok(state.flapIntensity > 0, 'flapIntensity should rise on downstroke');

  for (let i = 0; i < 90; i++) {
    state = stepFlightPhysics(state, { steerX: 0, steerY: 0, surge: true }, groundHeightAt, WIND_STREAMS, 1 / 60);
  }

  assert.ok(state.speed > DEFAULT_FLIGHT_CONFIG.cruiseSpeed + 5, `expected boosted speed, got ${state.speed}`);
  assert.ok(state.speed <= DEFAULT_FLIGHT_CONFIG.maxSpeed + 0.01, `speed must stay capped <= maxSpeed`);
});

test('clouds generate immersion cloudFactor and gentle buoyancy without input', () => {
  const cloud = CLOUDS[0];
  assert.ok(sampleClouds(cloud.x, cloud.y, cloud.z, CLOUDS) > 0.9);
  let state = createInitialFlightState({ x: cloud.x, y: cloud.y, z: cloud.z, yaw: 0, pitch: 0 });
  for (let i = 0; i < 20; i++) {
    state = stepFlightPhysics(
      state,
      { steerX: 0, steerY: 0, surge: false },
      groundHeightAt,
      WIND_STREAMS,
      1 / 60,
      undefined,
      CLOUDS,
      THERMALS,
    );
  }
  assert.ok(state.cloudFactor > 0.25, `expected active cloudFactor inside cloud, got ${state.cloudFactor}`);
});

test('sakura thermals provide upward lift and gentle spiral swirl', () => {
  const th = THERMALS[0];
  const sample = sampleThermals(th.x + 5, th.baseY + 8, th.z, THERMALS);
  assert.ok(sample.strength > 0.4, 'expected thermal strength inside column');
  assert.ok(sample.lift > 5, 'expected positive thermal lift');
  assert.ok(Math.abs(sample.swirlZ) > 0.3, 'expected counterclockwise spiral swirl component');

  let state = createInitialFlightState({ x: th.x + 2, y: th.baseY + 6, z: th.z, yaw: 0, pitch: 0 });
  const startY = state.y;
  let peakThermalFactor = 0;
  for (let i = 0; i < 40; i++) {
    state = stepFlightPhysics(
      state,
      { steerX: 0, steerY: 0, surge: false },
      groundHeightAt,
      WIND_STREAMS,
      1 / 60,
      undefined,
      CLOUDS,
      THERMALS,
    );
    if (state.thermalFactor > peakThermalFactor) {
      peakThermalFactor = state.thermalFactor;
    }
  }
  assert.ok(peakThermalFactor > 0.55, `expected peakThermalFactor > 0.55 inside thermal, got ${peakThermalFactor}`);
  assert.ok(state.y > startY + 1.2, `thermal should gently lift spirit upward, startY=${startY}, endY=${state.y}`);
});

test('journey allows passing gates in any order without penalty', () => {
  const journey = createInitialJourneyState(GATES);
  const gate3 = GATES[2];
  const res = evaluateGatePassage(journey, gate3.x, gate3.y, gate3.z, GATES);

  assert.equal(res.newlyPassedGate?.id, gate3.id);
  assert.deepEqual(res.journey.passedGateIds, [gate3.id]);
  assert.equal(res.journey.nextRecommendedGateId, GATES[0].id);
  assert.equal(res.journey.completed, false);
});

test('pitch control responds smoothly without violent snapping and holds aimed glide slope', () => {
  let state = createInitialFlightState({ x: 0, y: 30, z: 20, yaw: 0, pitch: 0 });
  for (let i = 0; i < 18; i++) {
    state = stepFlightPhysics(
      state,
      { steerX: 0, steerY: -0.45, surge: false },
      groundHeightAt,
      WIND_STREAMS,
      1 / 60,
    );
  }
  assert.ok(
    state.pitch < -0.02 && state.pitch > -0.22,
    `gentle pitch input should stay accurate and non-twitchy, got pitch=${state.pitch}`,
  );
  const aimedPitch = state.pitch;

  for (let i = 0; i < 30; i++) {
    state = stepFlightPhysics(
      state,
      { steerX: 0, steerY: 0, surge: false },
      groundHeightAt,
      WIND_STREAMS,
      1 / 60,
    );
  }
  assert.ok(
    state.pitch < aimedPitch * 0.5,
    `aimed glide angle should hold steadily on release, aimed=${aimedPitch}, held=${state.pitch}`,
  );
});

test('harmonic wing-beat timing window rewards timed beat with Flow Chain & momentum without punishing late beats', () => {
  let state = createInitialFlightState({ x: 0, y: 35, z: 20, yaw: 0, pitch: 0 });

  // Initial wing-beat
  state = stepFlightPhysics(
    state,
    { steerX: 0, steerY: 0, surge: false, surgeJustPressed: true },
    () => -4,
    [],
    1 / 60,
  );
  assert.equal(state.lastMoveTag, 'beat');

  // Glide ~0.72s (43 frames) until harmonicReady opens cleanly
  let sawReady = false;
  for (let i = 0; i < 43; i++) {
    state = stepFlightPhysics(state, { steerX: 0, steerY: 0, surge: false }, () => -4, [], 1 / 60);
    if (state.harmonicReady > 0.5) sawReady = true;
  }
  assert.ok(sawReady, 'harmonic timing window should open cleanly after wing-beat');

  // Trigger 2nd beat inside harmonic timing window
  const speedBefore = state.speed;
  state = stepFlightPhysics(
    state,
    { steerX: 0, steerY: 0, surge: false, surgeJustPressed: true },
    () => -4,
    [],
    1 / 60,
  );
  assert.equal(state.lastMoveTag, 'harmonic');
  assert.equal(state.flowChain, 1);
  assert.ok(state.flowMomentum > 1.0);
  assert.ok(state.speed > speedBefore + 1.5, 'harmonic beat should grant noticeable speed surge');

  // Wait past window expiration (1.4s): normal beat still executes with zero penalty
  for (let i = 0; i < 84; i++) {
    state = stepFlightPhysics(state, { steerX: 0, steerY: 0, surge: false }, () => -4, [], 1 / 60);
  }
  state = stepFlightPhysics(
    state,
    { steerX: 0, steerY: 0, surge: false, surgeJustPressed: true },
    () => -4,
    [],
    1 / 60,
  );
  assert.equal(state.lastMoveTag, 'beat');
  assert.ok(state.speed >= DEFAULT_FLIGHT_CONFIG.cruiseSpeed - 0.5);
});

test('hydro-vault over water launches graceful upward leap and advances flowChain', () => {
  let state = createInitialFlightState({ x: 35, y: 2.0, z: 30, yaw: 0, pitch: 0 });
  // Skim briefly over open water so skimIntensity > 0.22
  for (let i = 0; i < 15; i++) {
    state = stepFlightPhysics(state, { steerX: 0, steerY: 0, surge: false }, () => -2.8, [], 1 / 60);
  }
  assert.ok(state.skimIntensity > 0.25);

  const vyBefore = state.vy;
  state = stepFlightPhysics(
    state,
    { steerX: 0, steerY: 0, surge: false, surgeJustPressed: true },
    () => -2.8,
    [],
    1 / 60,
  );
  assert.equal(state.lastMoveTag, 'hydro-vault');
  assert.ok(state.vy > vyBefore + 4.0, `hydro-vault should lift vy cleanly, got vy=${state.vy}`);
  assert.equal(state.flowChain, 1);
});

test('silk spiral roll initiates smooth 360 corkscrew, boosts speed, and chains cleanly', () => {
  let state = createInitialFlightState({ x: 0, y: 30, z: 0, yaw: 0, pitch: 0 });
  const speedBefore = state.speed;

  state = stepFlightPhysics(
    state,
    { steerX: 0, steerY: 0, surge: false, spiralRight: true },
    () => -4,
    [],
    1 / 60,
  );
  assert.equal(state.lastMoveTag, 'spiral');
  assert.equal(state.spiralDir, -1);
  assert.ok(state.speed > speedBefore + 3.0);

  let maxAbsSpiral = 0;
  for (let i = 0; i < 36; i++) {
    state = stepFlightPhysics(state, { steerX: 0, steerY: 0, surge: false }, () => -4, [], 1 / 60);
    maxAbsSpiral = Math.max(maxAbsSpiral, Math.abs(state.spiralAngle));
  }
  assert.ok(maxAbsSpiral > Math.PI * 1.5, 'spiralAngle should sweep smoothly across full roll');
  assert.equal(state.spiralAngle, 0, 'spiralAngle should settle cleanly back to 0 when complete');
});

test('dive tuck cuts air drag and accelerates faster than untucked dive', () => {
  let tucked = createInitialFlightState({ x: 0, y: 65, z: 0, yaw: 0, pitch: -0.45 });
  let untucked = createInitialFlightState({ x: 0, y: 65, z: 0, yaw: 0, pitch: -0.45 });
  tucked.speed = 30;
  tucked.vy = -12;
  tucked.vz = -27.5;
  untucked.speed = 30;
  untucked.vy = -12;
  untucked.vz = -27.5;

  for (let i = 0; i < 60; i++) {
    tucked = stepFlightPhysics(
      tucked,
      { steerX: 0, steerY: -1, surge: false, tuck: true },
      () => -4,
      [],
      1 / 60,
    );
    untucked = stepFlightPhysics(
      untucked,
      { steerX: 0, steerY: -1, surge: false, tuck: false },
      () => -4,
      [],
      1 / 60,
    );
  }
  assert.ok(tucked.tuckFactor > 0.85);
  assert.ok(
    tucked.speed > untucked.speed + 0.8,
    `tucked dive (${tucked.speed}) should out-accelerate untucked (${untucked.speed})`,
  );
});

test('breeze rings, lagoon drafts, and hillside ridge-lift boost momentum and vertical lift', () => {
  const ring = BREEZE_RINGS[0];
  const cooldowns = new Float32Array(BREEZE_RINGS.length);
  const hit = evaluateBreezeRingPassage(ring.x + 1, ring.y, ring.z, BREEZE_RINGS, cooldowns);
  assert.equal(hit?.id, ring.id);
  assert.ok(cooldowns[0] >= 5.0);

  const initial = createInitialFlightState({ x: ring.x, y: ring.y, z: ring.z, yaw: 0, pitch: 0 });
  const boosted = applyBreezeRingBoost(initial, ring);
  assert.ok(boosted.speed > initial.speed + 4.0);
  assert.equal(boosted.flowChain, 1);
  assert.equal(boosted.lastMoveTag, 'ring');

  const draft = LAGOON_DRAFTS[0];
  const draftSample = sampleLagoonDrafts(draft.x, 4, draft.z, LAGOON_DRAFTS);
  assert.ok(draftSample.strength > 0.8 && draftSample.lift > 5);

  // Upslope ground ahead should yield positive ridge lift
  const upslopeGround = (x: number, z: number) => Math.max(0, -z * 0.45);
  const ridge = sampleRidgeLift(0, 5, 0, 0, -20, upslopeGround);
  assert.ok(ridge > 0.3, `expected positive hillside ridge-lift, got ${ridge}`);
});

test('simulateFlightTelemetryCurve reflects speed surge, dive acceleration, and finite telemetry', () => {
  const curve = simulateFlightTelemetryCurve(DEFAULT_FLIGHT_CONFIG);
  assert.ok(curve.length >= 90, `expected >= 90 sample points, got ${curve.length}`);

  const peakSpeed = Math.max(...curve.map((p) => p.speed));
  const peakAccel = Math.max(...curve.map((p) => p.accel));
  const minAccel = Math.min(...curve.map((p) => p.accel));

  assert.ok(
    peakSpeed > DEFAULT_FLIGHT_CONFIG.cruiseSpeed + 5,
    `simulated curve should surge/dive above cruise, got peakSpeed=${peakSpeed}`,
  );
  assert.ok(peakAccel > 2.0, `expected positive surge/dive accel, got ${peakAccel}`);
  assert.ok(minAccel < -1.0, `expected negative deceleration on climb/coast, got ${minAccel}`);
  for (const pt of curve) {
    assert.ok(Number.isFinite(pt.speed) && Number.isFinite(pt.accel) && Number.isFinite(pt.altitude));
  }
});

test('all FLIGHT_PRESETS produce stable bounded flight telemetry', () => {
  for (const preset of FLIGHT_PRESETS) {
    const curve = simulateFlightTelemetryCurve(preset.config);
    assert.ok(curve.length > 50);
    for (const pt of curve) {
      assert.ok(
        pt.speed >= preset.config.minSpeed - 0.01 && pt.speed <= preset.config.maxSpeed + 6.5,
        `Preset ${preset.id} speed ${pt.speed} out of bounds [${preset.config.minSpeed}, ${preset.config.maxSpeed + 6.5}]`,
      );
    }
  }
});

test('continuous wing kinematics produce smooth non-freezing up/down strokes, climb cadence boost, and dive tuck damping', () => {
  let phase = 0;
  let minFlap = Infinity;
  let maxFlap = -Infinity;
  let maxFrameDelta = 0;
  let prevFlap: number | null = null;

  for (let i = 0; i < 90; i++) {
    const k = computeContinuousWingKinematics(
      phase,
      {
        pitch: 0,
        tuckFactor: 0,
        surgeFactor: 0,
        flapIntensity: 0,
        gLoad: 0,
        thermalFactor: 0,
        lagoonDraftFactor: 0,
        ridgeLiftFactor: 0,
        skimIntensity: 0,
        isInkDrawing: false,
      },
      1 / 60,
    );
    phase = k.nextPhase;
    minFlap = Math.min(minFlap, k.shoulderFlap);
    maxFlap = Math.max(maxFlap, k.shoulderFlap);
    if (prevFlap !== null) {
      maxFrameDelta = Math.max(maxFrameDelta, Math.abs(k.shoulderFlap - prevFlap));
    }
    prevFlap = k.shoulderFlap;
  }

  assert.ok(minFlap < -0.25 && maxFlap > 0.25, `expected full continuous up/down stroke range, got [${minFlap}, ${maxFlap}]`);
  assert.ok(maxFrameDelta < 0.08, `expected smooth frame-to-frame stroke without discontinuities, got maxDelta=${maxFrameDelta}`);

  const climbStep = computeContinuousWingKinematics(
    0,
    {
      pitch: 0.5,
      tuckFactor: 0,
      surgeFactor: 0.4,
      flapIntensity: 0,
      gLoad: 0,
      thermalFactor: 0,
      lagoonDraftFactor: 0,
      ridgeLiftFactor: 0,
      skimIntensity: 0,
      isInkDrawing: true,
    },
    1 / 60,
  );
  const cruiseStep = computeContinuousWingKinematics(
    0,
    {
      pitch: 0,
      tuckFactor: 0,
      surgeFactor: 0,
      flapIntensity: 0,
      gLoad: 0,
      thermalFactor: 0,
      lagoonDraftFactor: 0,
      ridgeLiftFactor: 0,
      skimIntensity: 0,
      isInkDrawing: false,
    },
    1 / 60,
  );
  assert.ok(climbStep.nextPhase > cruiseStep.nextPhase, 'climbing/ink-drawing should quicken wingbeat cadence');

  // Verify dive tuck folds/reduces continuous flapping amplitude smoothly
  let tuckPeak = 0;
  let tuckPhase = 0;
  for (let i = 0; i < 90; i++) {
    const k = computeContinuousWingKinematics(
      tuckPhase,
      {
        pitch: -0.4,
        tuckFactor: 1,
        surgeFactor: 0,
        flapIntensity: 0,
        gLoad: 0,
        thermalFactor: 0,
        lagoonDraftFactor: 0,
        ridgeLiftFactor: 0,
        skimIntensity: 0,
        isInkDrawing: false,
      },
      1 / 60,
    );
    tuckPhase = k.nextPhase;
    tuckPeak = Math.max(tuckPeak, Math.abs(k.shoulderFlap));
  }
  assert.ok(tuckPeak < maxFlap * 0.45, `dive tuck should damp stroke amplitude, tuckPeak=${tuckPeak}, cruiseMax=${maxFlap}`);

  // Verify swimming transitions smoothly into wide horizontal manta-fin sweep
  let maxAirSweep = 0;
  let maxSwimSweep = 0;
  let pAir = 0;
  let pSwim = 0;
  for (let i = 0; i < 90; i++) {
    const kAir = computeContinuousWingKinematics(
      pAir,
      {
        pitch: 0,
        tuckFactor: 0,
        surgeFactor: 0,
        flapIntensity: 0,
        gLoad: 0,
        thermalFactor: 0,
        lagoonDraftFactor: 0,
        ridgeLiftFactor: 0,
        skimIntensity: 0,
        isInkDrawing: false,
        speed: 34,
        swimFactor: 0,
      },
      1 / 60,
    );
    const kSwim = computeContinuousWingKinematics(
      pSwim,
      {
        pitch: 0,
        tuckFactor: 0,
        surgeFactor: 0,
        flapIntensity: 0,
        gLoad: 0,
        thermalFactor: 0,
        lagoonDraftFactor: 0,
        ridgeLiftFactor: 0,
        skimIntensity: 0,
        isInkDrawing: false,
        speed: 13,
        swimFactor: 1,
      },
      1 / 60,
    );
    pAir = kAir.nextPhase;
    pSwim = kSwim.nextPhase;
    maxAirSweep = Math.max(maxAirSweep, Math.abs(kAir.shoulderSweepY));
    maxSwimSweep = Math.max(maxSwimSweep, Math.abs(kSwim.shoulderSweepY));
  }
  assert.ok(
    maxSwimSweep > maxAirSweep * 2.0,
    `swimming should drive wide horizontal breaststroke sweep, swim=${maxSwimSweep}, air=${maxAirSweep}`,
  );
});

test('swimming supports neutral surface float, Aqua Dash acceleration, and Dolphin Breach back into flight', () => {
  // Use continuous deep lakebed bathymetry (matching MyMap's Emerald Lake depth) for multi-stage swim verification
  const openLakeGround = () => -3.35;
  let state = createInitialFlightState({ x: 208, y: 5, z: 215, yaw: 0, pitch: -0.5 });
  for (let i = 0; i < 90; i++) {
    state = stepFlightPhysics(
      state,
      { steerX: 0, steerY: -1, surge: false, tuck: true },
      openLakeGround,
      WIND_STREAMS,
      1 / 60,
    );
  }
  assert.equal(state.isSwimming, true);

  // Neutral input floats gracefully up toward calm surface swim height
  for (let i = 0; i < 150; i++) {
    state = stepFlightPhysics(state, { steerX: 0, steerY: 0, surge: false }, openLakeGround, WIND_STREAMS, 1 / 60);
  }
  assert.equal(state.isSwimming, true, 'neutral buoyancy should keep spirit swimming smoothly at surface');
  assert.ok(
    state.y <= WATER_LEVEL + 0.1 && state.y >= WATER_LEVEL - 0.8,
    `expected cozy surface swim height near 0, got y=${state.y}`,
  );

  // Dive deep then fire Aqua Dash (Space)
  for (let i = 0; i < 45; i++) {
    state = stepFlightPhysics(state, { steerX: 0, steerY: -1, surge: false }, openLakeGround, WIND_STREAMS, 1 / 60);
  }
  const speedBeforeDash = state.speed;
  state = stepFlightPhysics(
    state,
    { steerX: 0, steerY: 0, surge: true, surgeJustPressed: true },
    openLakeGround,
    WIND_STREAMS,
    1 / 60,
  );
  assert.equal(state.lastMoveTag, 'swim-dash');
  assert.ok(state.speed > speedBeforeDash + 3.0, 'swim-dash should surge forward underwater');

  // Aim upward near surface and breach out of water back into flight
  for (let i = 0; i < 110; i++) {
    state = stepFlightPhysics(
      state,
      { steerX: 0, steerY: 1, surge: i === 25, surgeJustPressed: i === 25 },
      openLakeGround,
      WIND_STREAMS,
      1 / 60,
    );
    if (!state.isSwimming) break;
  }
  assert.equal(state.isSwimming, false, 'climbing or bursting upward through surface should breach back into flight');
  assert.equal(state.lastMoveTag, 'breach');
  assert.ok(state.y > WATER_LEVEL + 0.5 && state.vy > 4.0, `breach should launch cleanly into sky, y=${state.y}, vy=${state.vy}`);
});

test('L1/R1 strafeX moves flyer laterally without spinning yaw, and far map regions/thermals never hijack yaw', () => {
  const flatGround = () => 0;

  // 1. strafeX moves cleanly right (+X when yaw = 0 facing -Z) without rotating yaw
  let s = createInitialFlightState({ x: 0, y: 40, z: 0, yaw: 0, pitch: 0 });
  for (let i = 0; i < 60; i++) {
    s = stepFlightPhysics(
      s,
      { steerX: 0, steerY: 0, strafeX: 1, surge: false },
      flatGround,
      [],
      1 / 60,
    );
  }
  assert.ok(s.x > 6.0, `Expected strafeX=+1 to move flyer right (+X), got x=${s.x.toFixed(2)}`);
  assert.ok(Math.abs(s.yaw) < 0.001, `strafeX must not rotate yaw, got yaw=${s.yaw.toFixed(4)}`);

  // 2. Flying far past softRadius (e.g. 520m out) with neutral input causes ZERO involuntary yaw rotation
  let far = createInitialFlightState({ x: 520, y: 48, z: -480, yaw: 0.42, pitch: 0 });
  const initialYaw = far.yaw;
  for (let i = 0; i < 120; i++) {
    far = stepFlightPhysics(
      far,
      { steerX: 0, steerY: 0, surge: false },
      flatGround,
      WIND_STREAMS,
      1 / 60,
    );
  }
  assert.ok(
    Math.abs(far.yaw - initialYaw) < 0.0005,
    `Far map region must never auto-rotate yaw (start=${initialYaw.toFixed(4)}, end=${far.yaw.toFixed(4)})`,
  );

  // 3. Passing straight through a thermal lifts vertically without twisting yaw or horizontal heading
  const thermal = { id: 'test-th', x: 0, z: -20, radius: 40, baseY: 0, topY: 120, liftStrength: 18 };
  let th = createInitialFlightState({ x: 0, y: 35, z: -20, yaw: 0, pitch: 0 });
  const startY = th.y;
  for (let i = 0; i < 45; i++) {
    th = stepFlightPhysics(
      th,
      { steerX: 0, steerY: 0, surge: false },
      flatGround,
      [],
      1 / 60,
      undefined,
      [],
      [thermal],
    );
  }
  assert.ok(th.y > startY + 2.0, `Thermal should lift vertically (startY=${startY}, y=${th.y.toFixed(2)})`);
  assert.ok(Math.abs(th.yaw) < 0.0005, `Thermal must not self-rotate yaw (yaw=${th.yaw.toFixed(4)})`);
  assert.ok(Math.abs(th.x) < 0.05, `Thermal must not push sideways horizontally (x=${th.x.toFixed(3)})`);
});

test('arcadeBankTurn banks wings & coordinates yaw smoothly on steer/L1-R1, auto-levels on release, and isWatercraft accelerates underwater', () => {
  const flatGround = () => -4.0;
  let plane = createInitialFlightState({ x: 0, y: 36, z: 0, yaw: 0, pitch: 0 });
  for (let i = 0; i < 40; i++) {
    plane = stepFlightPhysics(
      plane,
      { steerX: 1, steerY: 0, surge: false, arcadeBankTurn: true },
      flatGround,
      [],
      1 / 60,
    );
  }
  assert.ok(
    plane.roll < -0.35,
    `Right turn with arcadeBankTurn must automatically bank right wing down (roll=${plane.roll.toFixed(3)})`,
  );
  assert.ok(
    plane.yaw < -0.5,
    `Right turn with arcadeBankTurn must smoothly rotate yaw right (yaw=${plane.yaw.toFixed(3)})`,
  );

  // Release stick -> wings smoothly auto-level back near 0 roll
  for (let i = 0; i < 90; i++) {
    plane = stepFlightPhysics(
      plane,
      { steerX: 0, steerY: 0, surge: false, arcadeBankTurn: true },
      flatGround,
      [],
      1 / 60,
    );
  }
  assert.ok(
    Math.abs(plane.roll) < 0.05,
    `Releasing stick must smoothly auto-level plane wings (roll=${plane.roll.toFixed(3)})`,
  );

  // Watercraft swims substantially faster underwater than a regular air flyer
  const lakeFloor = () => -6.0;
  let bird = createInitialFlightState({ x: 0, y: -1.8, z: 0, yaw: 0, pitch: 0 });
  bird.isSwimming = true;
  let sub = createInitialFlightState({ x: 0, y: -1.8, z: 0, yaw: 0, pitch: 0 });
  sub.isSwimming = true;
  for (let i = 0; i < 90; i++) {
    bird = stepFlightPhysics(
      bird,
      { steerX: 0, steerY: 0, surge: true, arcadeBankTurn: true },
      lakeFloor,
      [],
      1 / 60,
    );
    sub = stepFlightPhysics(
      sub,
      { steerX: 0, steerY: 0, surge: true, arcadeBankTurn: true, isWatercraft: true },
      lakeFloor,
      [],
      1 / 60,
    );
  }
  assert.equal(sub.isSwimming, true);
  assert.ok(
    sub.speed > bird.speed + 5.0,
    `Hydro-Sub watercraft must swim much faster than standard bird (sub=${sub.speed.toFixed(1)}, bird=${bird.speed.toFixed(1)})`,
  );
});

test('fixed-wing planes (jet and classic-plane) crash into solid earth when diving low, while spirit bird retains safe cushion', () => {
  const solidEarth = () => 6.0;

  for (const flyerType of ['jet', 'classic-plane'] as const) {
    let plane = createInitialFlightState({ x: 0, y: 14.0, z: 0, yaw: 0, pitch: -0.35 });
    let crashed = false;
    let sawDangerWarning = false;
    let speedBeforeCrash = plane.speed;
    let speedAtCrash = plane.speed;

    for (let i = 0; i < 120; i++) {
      const prevCrashSeq = plane.groundCrashSeq ?? 0;
      const prevSpeed = plane.speed;
      plane = stepFlightPhysics(
        plane,
        { steerX: 0, steerY: -1, surge: true, arcadeBankTurn: true, flyerType },
        solidEarth,
        [],
        1 / 60,
      );
      if ((plane.terrainDanger ?? 0) > 0.35 && !crashed) {
        sawDangerWarning = true;
      }
      if ((plane.groundCrashSeq ?? 0) > prevCrashSeq) {
        crashed = true;
        speedBeforeCrash = prevSpeed;
        speedAtCrash = plane.speed;
        assert.equal(plane.lastMoveTag, 'ground-crash');
        assert.ok((plane.groundCrashIntensity ?? 0) >= 0.45, 'crash intensity must be significant');
        assert.ok((plane.crashRecoveryTimer ?? 0) > 1.0, 'crash must trigger recovery grace window');
        assert.ok(plane.y > solidEarth() + 2.0, 'plane must rebound cleanly above terrain after impact');
        break;
      }
    }

    assert.equal(crashed, true, `${flyerType} must genuinely crash when diving into solid earth`);
    assert.equal(sawDangerWarning, true, `${flyerType} must raise terrainDanger warning near ground`);
    assert.ok(
      speedAtCrash < speedBeforeCrash * 0.85,
      `${flyerType} terrain crash must scrub airspeed heavily (before=${speedBeforeCrash.toFixed(1)}, after=${speedAtCrash.toFixed(1)})`,
    );
  }

  // Steep dive straight into water in a jet triggers splash-crash instead of underwater swimming
  const deepOcean = () => -8.0;
  let jetWater = createInitialFlightState({ x: 0, y: 9.0, z: 0, yaw: 0, pitch: -0.52 });
  let waterCrashed = false;
  for (let i = 0; i < 100; i++) {
    jetWater = stepFlightPhysics(
      jetWater,
      { steerX: 0, steerY: -1, surge: true, arcadeBankTurn: true, flyerType: 'jet' },
      deepOcean,
      [],
      1 / 60,
    );
    if ((jetWater.groundCrashSeq ?? 0) > 0) {
      waterCrashed = true;
      break;
    }
  }
  assert.equal(waterCrashed, true, 'steep high-speed water dive in jet must trigger crash');
  assert.equal(jetWater.isSwimming, false, 'fixed-wing jet must never swim underwater');

  // Spirit Bird retains gentle ground cushion and never triggers plane ground-crash
  let spirit = createInitialFlightState({ x: 0, y: 12.0, z: 0, yaw: 0, pitch: -0.35 });
  for (let i = 0; i < 90; i++) {
    spirit = stepFlightPhysics(
      spirit,
      { steerX: 0, steerY: -1, surge: false, arcadeBankTurn: true, flyerType: 'spirit' },
      solidEarth,
      [],
      1 / 60,
    );
  }
  assert.equal(spirit.groundCrashSeq ?? 0, 0, 'Spirit Bird must keep safe terrain cushion');
});



