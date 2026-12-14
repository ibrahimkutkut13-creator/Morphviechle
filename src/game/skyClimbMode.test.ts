import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SKY_CLIMB_POWERUP_META,
  activateSkyClimbPowerUp,
  computeCliffBasis,
  createInitialSkyClimbState,
  createSkyClimbCliff,
  ensureSkyClimbTiers,
  projectOntoCliffDeck,
  resolveCliffRockBodyCollision,
  sampleSkyClimbSurface,
  stepSkyClimb,
} from './skyClimbMode';
import { createInitialOpenWorldHoverboardState } from './openWorldVehiclePhysics';
import { HoverboardInput } from './hoverboardPhysics';

const flatMeadow = () => 6.0;

function neutralInput(overrides: Partial<HoverboardInput> = {}): HoverboardInput {
  return {
    steerX: 0,
    jumpPressed: false,
    flipHold: false,
    dropHold: false,
    brakeHold: false,
    boostHold: false,
    airRoll: 0,
    ...overrides,
  };
}

test('Sky Climb generates low ground starter cliffs and infinite procedural rotated tiers above', () => {
  const { skyState } = createInitialSkyClimbState(flatMeadow, 7731, 0);
  const starters = skyState.cliffs.filter((c) => c.tier === 0);
  assert.ok(starters.length >= 5, 'Should create multiple low starter cliffs encircling base hills');

  // Verify hero starter cliff rises smoothly right from ground level
  const hero = starters.find((c) => c.id === 'cliff-t0-hero');
  assert.ok(hero, 'Hero starter cliff should exist directly ahead of spawn');
  assert.ok(hero.pitch > 0.2, 'Hero starter cliff should pitch upward for launch');

  // Verify rotated higher tiers exist and climb steadily
  const tier10 = skyState.cliffs.find((c) => c.tier === 10 && c.role === 'primary');
  const tier20 = skyState.cliffs.find((c) => c.tier === 20 && c.role === 'primary');
  assert.ok(tier10 && tier20, 'Should pre-build high spiral cliff tiers');
  assert.ok(tier20.y > tier10.y + 58, 'Higher tiers should climb steadily upward with reachable vertical spacing');

  // Verify infinite tier streaming above initial generation
  const prevCount = skyState.cliffs.length;
  const streamed = ensureSkyClimbTiers(skyState, 35, flatMeadow);
  assert.ok(streamed.newCliffs.length > 20, 'Should stream new cliffs infinitely upward');
  assert.equal(skyState.highestGeneratedTier, 35);
  assert.ok(skyState.cliffs.length > prevCount);
});

test('3D oriented cliff surface query matches YXZ tilt normals and never snaps rider upward through undersides', () => {
  const cliff = createSkyClimbCliff({
    id: 'test-tilted',
    tier: 3,
    role: 'primary',
    x: 0,
    y: 25,
    z: 0,
    yaw: 0,
    pitch: 0.32,
    roll: 0.18,
    halfWidth: 6,
    halfLength: 12,
    rockDepth: 10,
    foliageVariant: 'sakura',
    hasRoots: true,
  });

  // Basis must be orthonormal
  const b = cliff.basis;
  const dotUN = b.ux * b.nx + b.uy * b.ny + b.uz * b.nz;
  const dotNW = b.nx * b.wx + b.ny * b.wy + b.nz * b.wz;
  assert.ok(Math.abs(dotUN) < 1e-6);
  assert.ok(Math.abs(dotNW) < 1e-6);

  // Moving toward -Z (forward) should ramp UPWARD on positive pitch!
  const hitCenter = projectOntoCliffDeck(cliff, 0, 0);
  const hitFront = projectOntoCliffDeck(cliff, 0, -6);
  const hitBack = projectOntoCliffDeck(cliff, 0, 6);
  assert.ok(hitCenter && hitFront && hitBack);
  assert.ok(hitFront.topY > hitCenter.topY + 1.5, 'Forward -Z end of cliff should be higher');
  assert.ok(hitBack.topY < hitCenter.topY - 1.5, 'Rear +Z end of cliff should be lower');

  // Rider ABOVE cliff lands on cliff deck with tilted normal
  const aboveHit = sampleSkyClimbSurface(0, 26.5, 0, [cliff], [], flatMeadow);
  assert.equal(aboveHit.cliff?.id, 'test-tilted');
  assert.ok(Math.abs(aboveHit.surface.surfaceY - 25) < 0.05);
  assert.ok(aboveHit.surface.nz > 0.25, 'Pitched cliff normal tilts backward (+Z)');

  // Rider UNDERNEATH cliff (on meadow at y=6.34) must stay on base ground and NOT snap up to y=25!
  const belowHit = sampleSkyClimbSurface(0, 6.34, 0, [cliff], [], flatMeadow);
  assert.equal(belowHit.cliff, null);
  assert.ok(Math.abs(belowHit.surface.surfaceY - 6.0) < 0.05);
});

test('Bird Form power-up transforms rider into soaring bird, climbs upward, and exits cleanly back to hoverboard', () => {
  const { skyState, spawnX, spawnZ, spawnYaw } = createInitialSkyClimbState(flatMeadow, 7731, 0);
  let hover = createInitialOpenWorldHoverboardState(spawnX, spawnZ, spawnYaw, flatMeadow, 'speed');
  let sky = skyState;

  const act = activateSkyClimbPowerUp(sky, hover, 'bird');
  assert.equal(act.birdEntered, true);
  assert.equal(sky.bird.active, true);
  const startY = sky.bird.y;

  // Fly upward for 2.0 seconds holding ascend/flap
  for (let i = 0; i < 60; i += 1) {
    const res = stepSkyClimb(
      hover,
      sky,
      {
        hoverInput: neutralInput(),
        birdAscend: true,
        birdDescend: false,
        birdFlapPressed: i % 15 === 0,
        birdSteerX: 0.15,
        birdPitchY: 0.4,
      },
      flatMeadow,
      400,
      1 / 30,
    );
    hover = res.hoverState;
    sky = res.skyState;
  }

  assert.equal(sky.bird.active, true);
  assert.ok(hover.y > startY + 18, `Expected bird form to gain significant altitude, got +${(hover.y - startY).toFixed(1)}m`);

  // Step until bird duration expires -> must transform smoothly back to hoverboard!
  let exited = false;
  for (let i = 0; i < 180; i += 1) {
    const res = stepSkyClimb(
      hover,
      sky,
      {
        hoverInput: neutralInput(),
        birdAscend: false,
        birdDescend: false,
        birdFlapPressed: false,
        birdSteerX: 0,
        birdPitchY: 0,
      },
      flatMeadow,
      400,
      1 / 30,
    );
    hover = res.hoverState;
    sky = res.skyState;
    if (res.birdTransformed === 'exit') {
      exited = true;
      break;
    }
  }
  assert.equal(exited, true, 'Bird form should exit cleanly after duration expires');
  assert.equal(sky.bird.active, false);
});

test('Path Builder creates a solid upward bridge; Speed surges faster while Slow & Slippery curses hinder the rider', () => {
  const { skyState, spawnX, spawnZ, spawnYaw } = createInitialSkyClimbState(flatMeadow, 7731, 0);
  const hoverA = createInitialOpenWorldHoverboardState(spawnX, spawnZ, spawnYaw, flatMeadow, 'speed');

  // 1. Path Builder spawns a solid, rideable bridge ahead of the rider
  const pathAct = activateSkyClimbPowerUp(skyState, hoverA, 'path');
  assert.ok(pathAct.pathBuilt, 'Path power-up should create a Sky-Root bridge');
  assert.equal(skyState.builtBridges.length, 1);
  const bridge = pathAct.pathBuilt.cliff;
  const hitBridge = sampleSkyClimbSurface(
    bridge.x,
    bridge.y + 1.0,
    bridge.z,
    [],
    skyState.builtBridges,
    flatMeadow,
  );
  assert.equal(hitBridge.cliff?.id, bridge.id, 'Built sky path bridge must be solidly rideable');

  // 2. Compare Speed Surge vs Slow Curse over 1.2s of throttle
  const runWithEffect = (type: 'speed' | 'slow') => {
    const init = createInitialSkyClimbState(flatMeadow, 7731, 0);
    let h = createInitialOpenWorldHoverboardState(0, 60, 0, flatMeadow, 'speed');
    let s = init.skyState;
    activateSkyClimbPowerUp(s, h, type);
    for (let i = 0; i < 36; i += 1) {
      const res = stepSkyClimb(
        h,
        s,
        {
          hoverInput: neutralInput({ boostHold: true }),
          birdAscend: false,
          birdDescend: false,
          birdFlapPressed: false,
          birdSteerX: 0,
          birdPitchY: 0,
        },
        flatMeadow,
        400,
        1 / 30,
      );
      h = res.hoverState;
      s = res.skyState;
    }
    return h.speed;
  };
  const speedBoosted = runWithEffect('speed');
  const speedCursed = runWithEffect('slow');
  assert.ok(
    speedBoosted > speedCursed + 12,
    `Speed Surge (${speedBoosted.toFixed(1)}) should vastly exceed Slow Curse (${speedCursed.toFixed(1)})`,
  );

  // 3. Slippery Ice metadata & lateral slide behavior on a banked cliff
  assert.equal(SKY_CLIMB_POWERUP_META.slippery.isBad, true);
  assert.equal(SKY_CLIMB_POWERUP_META.slow.isBad, true);
  assert.equal(SKY_CLIMB_POWERUP_META.bird.isBad, false);
  assert.equal(SKY_CLIMB_POWERUP_META.path.isBad, false);
  assert.equal(SKY_CLIMB_POWERUP_META.speed.isBad, false);

  const bankedCliff = createSkyClimbCliff({
    id: 'banked-ice',
    tier: 1,
    role: 'primary',
    x: 0,
    y: 20,
    z: 0,
    yaw: 0,
    pitch: 0,
    roll: 0.25,
    halfWidth: 10,
    halfLength: 20,
    rockDepth: 8,
    foliageVariant: 'meadow',
    hasRoots: false,
  });
  const initIce = createInitialSkyClimbState(flatMeadow, 7731, 0);
  initIce.skyState.cliffs = [bankedCliff];
  let hIce = createInitialOpenWorldHoverboardState(0, 0, 0, () => 20, 'speed');
  hIce.y = 20.34;
  let sIce = initIce.skyState;
  activateSkyClimbPowerUp(sIce, hIce, 'slippery');
  for (let i = 0; i < 30; i += 1) {
    const res = stepSkyClimb(
      hIce,
      sIce,
      {
        hoverInput: neutralInput(),
        birdAscend: false,
        birdDescend: false,
        birdFlapPressed: false,
        birdSteerX: 0,
        birdPitchY: 0,
      },
      flatMeadow,
      400,
      1 / 30,
    );
    hIce = res.hoverState;
    sIce = res.skyState;
  }
  assert.ok(Math.abs(hIce.x) > 0.35, `Slippery ice on a banked cliff should cause sideways slide (x=${hIce.x.toFixed(2)})`);
});

test('Falling from a high cliff drops smoothly back onto base hills with fall alert and zero forced teleport', () => {
  const { skyState } = createInitialSkyClimbState(flatMeadow, 7731, 0);
  // Start high in midair over empty meadow (x=80, z=80 has no floating cliffs)
  let h = createInitialOpenWorldHoverboardState(80, 80, 0, flatMeadow, 'speed');
  h.y = 38.0;
  h.onSurface = false;
  h.vy = -4.0;
  let s = skyState;
  s.fallDropPeakY = 38.0;

  let fellBackTriggered = false;
  for (let i = 0; i < 120; i += 1) {
    const res = stepSkyClimb(
      h,
      s,
      {
        hoverInput: neutralInput(),
        birdAscend: false,
        birdDescend: false,
        birdFlapPressed: false,
        birdSteerX: 0,
        birdPitchY: 0,
      },
      flatMeadow,
      400,
      1 / 30,
    );
    h = res.hoverState;
    s = res.skyState;
    if (res.fellBack) fellBackTriggered = true;
    if (h.onSurface) break;
  }

  assert.equal(h.onSurface, true, 'Rider should land cleanly on the base hills');
  assert.equal(fellBackTriggered, true, 'Should register a continuous fall-back event');
  assert.ok(Math.abs(h.x - 80) < 2.0, 'Must NOT teleport rider away on fall — player keeps riding freely to find a low cliff');
  assert.equal(s.fallsCount, 1);
  assert.ok(s.fallNoticeText.length > 0);
});

test('computeCliffBasis stays normalized across arbitrary yaw, pitch, roll rotations', () => {
  const b = computeCliffBasis(1.23, 0.37, -0.24);
  assert.ok(Math.abs(Math.hypot(b.ux, b.uy, b.uz) - 1) < 1e-6);
  assert.ok(Math.abs(Math.hypot(b.nx, b.ny, b.nz) - 1) < 1e-6);
  assert.ok(Math.abs(Math.hypot(b.wx, b.wy, b.wz) - 1) < 1e-6);
});

test('Hero starter cliff launches smoothly with zero edge nose-dive and Sky Draft Ring triggers mid-air updraft surge', () => {
  const { skyState, spawnX, spawnY, spawnZ, spawnYaw } = createInitialSkyClimbState(flatMeadow, 7731, 0);
  let hover = createInitialOpenWorldHoverboardState(spawnX, spawnZ, spawnYaw, flatMeadow, 'speed');
  hover.y = spawnY;
  let sky = skyState;

  assert.ok(sky.draftRings.length >= 20, 'Should generate Sky Draft Updraft Rings along tier jump arcs');

  // Ride straight up the Hero Starter Cliff holding throttle: pitch must stay positive (no cliff-edge nose-dive!)
  let lipLaunched = false;
  let minPitchOnCliff = Infinity;
  let maxAltitudeReached = 0;

  for (let i = 0; i < 280; i += 1) {
    const res = stepSkyClimb(
      hover,
      sky,
      {
        hoverInput: neutralInput({ boostHold: true }),
        birdAscend: false,
        birdDescend: false,
        birdFlapPressed: false,
        birdSteerX: 0,
        birdPitchY: 0,
      },
      flatMeadow,
      400,
      1 / 60,
    );
    hover = res.hoverState;
    sky = res.skyState;
    if (i === 0) {
      assert.ok(
        Math.abs(sky.nextCliffBearingDeg) < 15,
        `Compass at spawn should point straight up Hero Starter Cliff (got ${sky.nextCliffBearingDeg.toFixed(1)}°)`,
      );
    }
    if (sky.currentCliffId === 'cliff-t0-hero' && hover.onSurface) {
      minPitchOnCliff = Math.min(minPitchOnCliff, hover.pitch);
    }
    if (res.cliffLipLaunched) {
      lipLaunched = true;
    }
    maxAltitudeReached = Math.max(maxAltitudeReached, sky.currentAltitude);
  }

  assert.equal(lipLaunched, true, 'Riding up Hero Starter Cliff must cleanly trigger cliff-lip launch');
  assert.ok(
    minPitchOnCliff > -0.15,
    `Analytic cliff surface sampler must prevent cliff-edge nose-dive (minPitch=${minPitchOnCliff.toFixed(3)})`,
  );
  assert.ok(
    maxAltitudeReached > 12.0,
    `Cliff-lip launch with floaty sky gravity should soar past Tier 1 height (peak=${maxAltitudeReached.toFixed(1)}m)`,
  );

  // Verify flying through a Sky Draft Ring grants an immediate mid-air updraft surge & combo increment
  const ring = sky.draftRings[0];
  ring.cooldown = 0;
  hover.x = ring.x;
  hover.y = ring.y - 0.6;
  hover.z = ring.z;
  hover.onSurface = false;
  hover.vy = 2.0;
  hover.speed = 14.0;
  const prevScore = hover.score;
  const ringRes = stepSkyClimb(
    hover,
    sky,
    {
      hoverInput: neutralInput(),
      birdAscend: false,
      birdDescend: false,
      birdFlapPressed: false,
      birdSteerX: 0,
      birdPitchY: 0,
    },
    flatMeadow,
    400,
    1 / 60,
  );
  assert.equal(ringRes.ringTriggered, true, 'Passing through an active Sky Draft Ring must trigger updraft');
  assert.ok(ringRes.hoverState.vy >= 11.8, `Draft ring must surge upward vy >= 11.8 (got ${ringRes.hoverState.vy.toFixed(2)})`);
  assert.equal(ringRes.skyState.ringsPassed, 1);
  assert.ok(ringRes.hoverState.score > prevScore, 'Draft ring should award bonus points');
  assert.equal(ringRes.skyState.landingBannerRating, 'ring');
});

test('Sky Climb cliffs are spacious, detach cleanly off side edges, deflect solid rock undersides, and keep pace calm & forgiving', () => {
  const { skyState } = createInitialSkyClimbState(flatMeadow, 7731, 0);

  // 1. Spacious floating islands across Hero, Base Starters, and Primary Spiral Tiers
  const hero = skyState.cliffs.find((c) => c.id === 'cliff-t0-hero')!;
  assert.ok(hero.halfWidth >= 13.0 && hero.halfLength >= 21.0, `Hero cliff should be spacious (${hero.halfWidth}x${hero.halfLength})`);
  const primaryTiers = skyState.cliffs.filter((c) => c.role === 'primary');
  assert.ok(primaryTiers.length >= 20);
  for (const c of primaryTiers) {
    assert.ok(c.halfWidth >= 11.0, `Primary cliff ${c.id} halfWidth (${c.halfWidth.toFixed(1)}) should be >= 11m`);
    assert.ok(c.halfLength >= 16.0, `Primary cliff ${c.id} halfLength (${c.halfLength.toFixed(1)}) should be >= 16m`);
  }

  // 2. Clean side-edge detach (no vacuum drop with onSurface=true when riding off side edge of a high cliff)
  const highCliff = createSkyClimbCliff({
    id: 'high-deck',
    tier: 5,
    role: 'primary',
    x: 0,
    y: 45,
    z: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    halfWidth: 12,
    halfLength: 18,
    rockDepth: 16,
    foliageVariant: 'meadow',
    hasRoots: false,
  });
  const initEdge = createInitialSkyClimbState(flatMeadow, 7731, 0);
  initEdge.skyState.cliffs = [highCliff];
  // Start near the right (+X) edge heading right (+X -> yaw = -PI/2)
  let hEdge = createInitialOpenWorldHoverboardState(12.2, 0, -Math.PI * 0.5, () => 45, 'speed');
  hEdge.y = 45.34;
  hEdge.speed = 11.0;
  hEdge.vx = 11.0;
  hEdge.vz = 0;
  hEdge.onSurface = true;
  let sEdge = initEdge.skyState;

  let detachedCleanly = false;
  for (let i = 0; i < 18; i += 1) {
    const res = stepSkyClimb(
      hEdge,
      sEdge,
      {
        hoverInput: neutralInput({ boostHold: true }),
        birdAscend: false,
        birdDescend: false,
        birdFlapPressed: false,
        birdSteerX: 0,
        birdPitchY: 0,
      },
      flatMeadow,
      400,
      1 / 60,
    );
    hEdge = res.hoverState;
    sEdge = res.skyState;
    if (!hEdge.onSurface) {
      assert.ok(hEdge.y > 43.5, `Rider detaching off cliff side edge must stay near cliff height (y=${hEdge.y.toFixed(2)})`);
      detachedCleanly = true;
      break;
    }
  }
  assert.equal(detachedCleanly, true, 'Riding off a cliff side edge must cleanly transition to airborne');

  // 3. Solid rock-body outward deflection + forgiving 3.2m rim mantle
  const rimHit = sampleSkyClimbSurface(0, 42.2, 0, [highCliff], [], flatMeadow);
  assert.equal(rimHit.cliff?.id, 'high-deck', 'Rider grazing within 3.0m below deck lip should mantle onto the cliff');

  const hRock = createInitialOpenWorldHoverboardState(6.0, 0, 0, flatMeadow, 'speed');
  hRock.onSurface = false;
  hRock.x = 6.0;
  hRock.y = 38.5; // 6.5m below top deck -> inside solid tapered rock wall
  hRock.z = 0;
  hRock.vx = -8.0;
  const deflected = resolveCliffRockBodyCollision(hRock, [highCliff]);
  assert.equal(deflected, true, 'Airborne rider hitting solid cliff rock body must be deflected outward');
  assert.ok(hRock.x > 6.5, `Rider should be pushed outward away from solid rock interior (x=${hRock.x.toFixed(2)})`);
  assert.ok(hRock.vx >= 0, 'Inward horizontal velocity into rock face must be damped/reflected outward');

  // 4. Calm controlled top speed + generous landing angle tolerance in Sky Climb
  const initCalm = createInitialSkyClimbState(flatMeadow, 7731, 0);
  initCalm.skyState.cliffs = [];
  let hCalm = createInitialOpenWorldHoverboardState(0, 0, 0, flatMeadow, 'speed');
  let sCalm = initCalm.skyState;
  for (let i = 0; i < 180; i += 1) {
    const res = stepSkyClimb(
      hCalm,
      sCalm,
      {
        hoverInput: neutralInput({ boostHold: true }),
        birdAscend: false,
        birdDescend: false,
        birdFlapPressed: false,
        birdSteerX: 0,
        birdPitchY: 0,
      },
      flatMeadow,
      400,
      1 / 60,
    );
    hCalm = res.hoverState;
    sCalm = res.skyState;
  }
  assert.ok(
    hCalm.speed <= 19.8,
    `Sky Climb normal throttle top speed should feel calm & controllable (got ${hCalm.speed.toFixed(1)} m/s)`,
  );

  // Drop onto flat ground with ~1.0 rad pitch misalignment: generous 1.6x tolerance should save the landing!
  let hLand = createInitialOpenWorldHoverboardState(0, 0, 0, flatMeadow, 'speed');
  hLand.y = 6.55;
  hLand.onSurface = false;
  hLand.vy = -5.5;
  hLand.airTime = 0.6;
  hLand.flipRot = 1.0; // ~57 degrees tilted!
  let sLand = initCalm.skyState;
  let landingRes: string | null = null;
  for (let i = 0; i < 20; i += 1) {
    const res = stepSkyClimb(
      hLand,
      sLand,
      {
        hoverInput: neutralInput(),
        birdAscend: false,
        birdDescend: false,
        birdFlapPressed: false,
        birdSteerX: 0,
        birdPitchY: 0,
      },
      flatMeadow,
      400,
      1 / 60,
    );
    hLand = res.hoverState;
    sLand = res.skyState;
    if (res.landedRating) {
      landingRes = res.landedRating;
      break;
    }
  }
  assert.ok(
    landingRes === 'clean' || landingRes === 'perfect' || landingRes === 'sketchy',
    `Generous Sky Climb landing tolerance should save a 1.0 rad tilted landing (got ${landingRes})`,
  );
  assert.equal(hLand.crashed, false, 'Forgiving landing should not crash the rider');
});

