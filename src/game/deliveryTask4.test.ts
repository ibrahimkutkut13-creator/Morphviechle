import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getDeliveryBumps,
  getDeliveryCottages,
  getDeliveryRoads,
  queryDeliveryRoadSurface,
} from '../world/deliveryInfrastructure';
import {
  GROUND_PARK_MAX_SPEED,
  checkDeliverySpeedBump,
  computeSurfaceModifiers,
  createDeliveryTrafficRoster,
  getWorldObstacleIndex,
  resolveTrafficInteractions,
  resolveWorldObstacleCollisions,
  stepDeliveryTraffic,
  stepParkToDeliver,
} from './deliveryWorldPhysics';
import {
  computeVehiclePhysicsModifiers,
  createDefaultVehicleUpgradeMap,
  normalizeVehicleUpgradeMap,
  updateVehicleCustomization,
} from './courierGarage';
import { createInitialOpenWorldCarState, stepOpenWorldCar } from './openWorldVehiclePhysics';

test('Widened cobblestone & dirt roads preserve tight motorcycle alleys and query surface accurately', () => {
  const roads = getDeliveryRoads();
  const cobbles = roads.filter((r) => r.type === 'cobblestone');
  const dirts = roads.filter((r) => r.type === 'dirt-shortcut');
  const alleys = roads.filter((r) => r.type === 'tight-alley');

  assert.ok(cobbles.length >= 4);
  for (const r of cobbles) {
    assert.ok(r.width >= 8.0, `Cobblestone road ${r.id} should be widened >= 8.0m, got ${r.width}`);
  }
  for (const r of dirts) {
    assert.ok(r.width >= 6.8, `Dirt road ${r.id} should be widened >= 6.8m, got ${r.width}`);
  }
  for (const a of alleys) {
    assert.ok(a.width >= 4.0 && a.width <= 4.8, `Tight alley ${a.id} stays sleek at ${a.width}m`);
  }

  // Center of a cobblestone road reports cobblestone & onRoad=true
  const sample = cobbles[0].samples[Math.floor(cobbles[0].samples.length / 2)];
  const roadSurface = queryDeliveryRoadSurface(sample.x, sample.z);
  assert.equal(roadSurface.onRoad, true);
  assert.equal(roadSurface.surfaceKind, 'cobblestone');

  // Deep wilderness point reports offroad & onRoad=false
  const offroad = queryDeliveryRoadSurface(380, 380);
  assert.equal(offroad.onRoad, false);
  assert.equal(offroad.surfaceKind, 'offroad');
});

test('Road speed advantage and higher off-road damage scale correctly across vehicles', () => {
  const carRoad = computeSurfaceModifiers('car', 'cobblestone');
  const carOff = computeSurfaceModifiers('car', 'offroad');
  assert.ok(carRoad.speedScale > 1.12, 'Car should get strong speed bonus on cobblestone road');
  assert.ok(carOff.speedScale < 0.9, 'Car should slow down noticeably off-road');
  assert.ok(carOff.damageMultiplier > carRoad.damageMultiplier + 0.35, 'Off-road car damage must exceed road damage');

  const motoRoad = computeSurfaceModifiers('motorcycle', 'cobblestone', false);
  const motoAlley = computeSurfaceModifiers('motorcycle', 'tight-alley', false);
  const motoOff = computeSurfaceModifiers('motorcycle', 'offroad', false);
  const motoOffWheelie = computeSurfaceModifiers('motorcycle', 'offroad', true);
  assert.ok(motoAlley.speedScale >= motoRoad.speedScale, 'Motorcycle excels in tight alleys');
  assert.ok(motoOff.damageMultiplier > motoRoad.damageMultiplier + 0.25);
  assert.ok(motoOffWheelie.damageMultiplier < motoOff.damageMultiplier, 'Wheelie softens off-road cargo damage');
  assert.ok(motoOffWheelie.speedScale > motoOff.speedScale, 'Wheelie cushions off-road drag');

  const hoverRoad = computeSurfaceModifiers('hoverboard', 'cobblestone');
  const hoverOff = computeSurfaceModifiers('hoverboard', 'offroad');
  assert.ok(hoverOff.speedScale >= hoverRoad.speedScale, 'Hoverboard is an Off-Road specialist');
  assert.ok(hoverOff.damageMultiplier <= hoverRoad.damageMultiplier);
  assert.ok(hoverOff.speedScale > carOff.speedScale, 'Hoverboard handles off-road far better than Car');

  const rallyRoad = computeSurfaceModifiers('rally', 'cobblestone');
  const rallyOff = computeSurfaceModifiers('rally', 'offroad');
  assert.ok(rallyOff.speedScale > rallyRoad.speedScale, 'Classic Rally Car excels off-road');
  assert.ok(rallyOff.damageMultiplier < 1.0, 'Rally suspension absorbs off-road bumps');
});

test('Solid world collisions push vehicles cleanly outside Cottages, Trees, and Rocks without trapping', () => {
  const index = getWorldObstacleIndex();
  assert.equal(index.houses.length, 10, 'All 10 delivery cottages must have OBB colliders');
  assert.ok(index.circles.length > 200, 'Glade trees and rocks must populate the spatial collider grid');

  // 1. Driving straight into a cottage wall pushes the vehicle outside and reflects velocity
  const cottage = getDeliveryCottages()[0];
  const resHouse = resolveWorldObstacleCollisions(
    cottage.x + 0.5,
    cottage.z + 0.5,
    -15,
    0,
    1.15,
    cottage.worldY + 1.0,
    false,
  );
  assert.equal(resHouse.hit, true);
  assert.equal(resHouse.obstacleKind, 'house');
  // Re-testing at resolved position should no longer collide
  const resHouseAfter = resolveWorldObstacleCollisions(
    resHouse.x,
    resHouse.z,
    resHouse.vx,
    resHouse.vz,
    1.15,
    cottage.worldY + 1.0,
    false,
  );
  assert.equal(resHouseAfter.hit, false, 'Resolved position must be cleanly outside the cottage OBB');

  // 2. Driving into a Glade tree trunk pushes out cleanly
  const tree = index.circles.find((c) => c.kind === 'tree');
  assert.ok(tree);
  const resTree = resolveWorldObstacleCollisions(
    tree.x + tree.radius * 0.4,
    tree.z,
    -14,
    0,
    1.0,
    tree.maxHeightY - 5,
    false,
  );
  assert.equal(resTree.hit, true);
  assert.equal(resTree.obstacleKind, 'tree');
  assert.ok(resTree.impactSpeed > 10);

  // 3. Flying high above cottages does not collide
  const resAerial = resolveWorldObstacleCollisions(
    cottage.x,
    cottage.z,
    0,
    -20,
    1.0,
    cottage.worldY + 25,
    true,
  );
  assert.equal(resAerial.hit, false);
});

test('Motorcycle Wheelie bounces over speed bumps with 0% cargo damage and lifts pitch', () => {
  const bump = getDeliveryBumps()[0];
  assert.ok(bump);

  const hitNoWheelie = checkDeliverySpeedBump(bump.x, bump.z, 22, 'motorcycle', false, null);
  assert.equal(hitNoWheelie.hit, true);
  assert.equal(hitNoWheelie.dodgedByWheelie, false);
  assert.ok(hitNoWheelie.rawCargoDamage > 0);

  const hitWithWheelie = checkDeliverySpeedBump(bump.x, bump.z, 22, 'motorcycle', true, null);
  assert.equal(hitWithWheelie.hit, true);
  assert.equal(hitWithWheelie.dodgedByWheelie, true);
  assert.equal(hitWithWheelie.rawCargoDamage, 0);
  assert.ok(hitWithWheelie.bounceBoost > 0);

  // Physics wheelie activation when holding wheelie while moving
  let st = createInitialOpenWorldCarState(0, 0, 0, () => 0);
  st.speed = 16;
  let lastRes = stepOpenWorldCar(
    st,
    { throttle: true, brake: false, steerX: 0, drift: false },
    () => 0,
    400,
    false,
    0.05,
    { isMotorcycle: true, wheelieHold: true },
  );
  for (let i = 0; i < 8; i += 1) {
    lastRes = stepOpenWorldCar(
      lastRes.next,
      { throttle: true, brake: false, steerX: 0, drift: false },
      () => 0,
      400,
      false,
      0.05,
      { isMotorcycle: true, wheelieHold: true },
    );
  }
  assert.equal(lastRes.wheelieActive, true);
  assert.ok(lastRes.wheeliePitch > 0.25);
});

test('Moving traffic cruises smoothly on cobblestone roads and triggers Motorcycle Near-Miss boost', () => {
  const cars = createDeliveryTrafficRoster();
  assert.ok(cars.length >= 6, `Expected >=6 moving traffic cars, got ${cars.length}`);
  const startX = cars[0].x;
  const startZ = cars[0].z;

  for (let i = 0; i < 20; i += 1) {
    stepDeliveryTraffic(cars, 0.05);
  }
  const moved = Math.hypot(cars[0].x - startX, cars[0].z - startZ);
  assert.ok(moved > 5.0, 'Traffic cars must advance smoothly along cobblestone roads');

  // Position motorcycle within near-miss envelope (just outside collision radius)
  const targetCar = cars[0];
  const motoRadius = 0.72;
  const nearDist = targetCar.radius + motoRadius + 0.9;
  const nearRes = resolveTrafficInteractions(
    targetCar.x + nearDist,
    targetCar.z,
    0,
    -18,
    18,
    'motorcycle',
    motoRadius,
    cars,
    10.0,
  );
  assert.equal(nearRes.hit, false);
  assert.equal(nearRes.nearMissTriggered, true);
  assert.ok(nearRes.nearMissBoostAdd >= 5);

  // Cooldown prevents spamming the exact same car immediately
  const repeatRes = resolveTrafficInteractions(
    targetCar.x + nearDist,
    targetCar.z,
    0,
    -18,
    18,
    'motorcycle',
    motoRadius,
    cars,
    10.5,
  );
  assert.equal(repeatRes.nearMissTriggered, false);
});

test('Park-to-Deliver requires ground vehicles to slow down inside drop bay before parcel handoff', () => {
  // Fast drive-through (> GROUND_PARK_MAX_SPEED) prompts slow-down and does NOT deliver
  const fastPass = stepParkToDeliver({
    inZone: true,
    speed: GROUND_PARK_MAX_SPEED + 8,
    isAerial: false,
    currentProgress: 0,
    dt: 0.05,
  });
  assert.equal(fastPass.prompt, 'slow-down');
  assert.equal(fastPass.delivered, false);
  assert.equal(fastPass.progress, 0);

  // Slowing down / stopping fills park progress to 1.0 and delivers
  let prog = 0;
  let delivered = false;
  for (let i = 0; i < 25; i += 1) {
    const step = stepParkToDeliver({
      inZone: true,
      speed: 1.5,
      isAerial: false,
      currentProgress: prog,
      dt: 0.05,
    });
    prog = step.progress;
    if (step.delivered) {
      delivered = true;
      break;
    }
  }
  assert.equal(delivered, true);
  assert.equal(prog, 1);

  // Aerial vehicles deliver smoothly on a quick swoop
  let airProg = 0;
  let airDelivered = false;
  for (let i = 0; i < 8; i += 1) {
    const step = stepParkToDeliver({
      inZone: true,
      speed: 24,
      isAerial: true,
      currentProgress: airProg,
      dt: 0.05,
    });
    airProg = step.progress;
    if (step.delivered) {
      airDelivered = true;
      break;
    }
  }
  assert.equal(airDelivered, true);
});

test('Vehicle customization (paint, poster, nitro) updates immutably and normalizes cleanly', () => {
  const baseProfile = {
    cash: 500,
    sunburstSeals: 2,
    vehicleUpgrades: createDefaultVehicleUpgradeMap(),
  };

  const customized = updateVehicleCustomization(baseProfile, 'motorcycle', {
    paintId: 'crimson',
    posterId: 'maple-express',
    nitroId: 'solar-gold',
  });

  // Immutable check
  assert.equal(baseProfile.vehicleUpgrades.motorcycle.customization.paintId, 'factory');
  assert.equal(customized.vehicleUpgrades.motorcycle.customization.paintId, 'crimson');
  assert.equal(customized.vehicleUpgrades.motorcycle.customization.posterId, 'maple-express');
  assert.equal(customized.vehicleUpgrades.motorcycle.customization.nitroId, 'solar-gold');

  const mods = computeVehiclePhysicsModifiers(customized.vehicleUpgrades.motorcycle);
  assert.equal(mods.paint.id, 'crimson');
  assert.equal(mods.poster.id, 'maple-express');
  assert.equal(mods.resolvedNitroColorNum, 0xffbe30);

  // Normalization recovers gracefully from missing or invalid customization fields
  const normalized = normalizeVehicleUpgradeMap({
    car: { speed: 2, customization: { paintId: 'invalid-color', nitroId: 'violet-nova' } },
  });
  assert.equal(normalized.car.customization.paintId, 'factory');
  assert.equal(normalized.car.customization.nitroId, 'violet-nova');
});

test('Accurate 3D collisions respect minHeightY/maxHeightY, OBB traffic bounds, and glancing vs head-on physics', async () => {
  const { getVehicleCollisionProfile, resolveCircleObstaclesCollision } = await import(
    './deliveryWorldPhysics'
  );

  // 1. Per-vehicle collision profiles match sleek motorcycle vs wide car
  const motoCol = getVehicleCollisionProfile('motorcycle');
  const carCol = getVehicleCollisionProfile('car');
  assert.ok(motoCol.radius < carCol.radius, 'Motorcycle hitbox must be narrower than Car hitbox');

  // 2. minHeightY prevents elevated sky-island trees/arches from colliding with ground drivers below!
  const skyTreeCollider = [
    {
      kind: 'tree' as const,
      id: 'sky_island_tree',
      label: 'Sky Tree',
      x: 0,
      z: 0,
      radius: 0.75,
      minHeightY: 22.0,
      maxHeightY: 32.0,
    },
  ];
  const groundUnderSky = resolveCircleObstaclesCollision(0, 0, 0, -20, 1.0, 2.0, skyTreeCollider, false, 1.5);
  assert.equal(groundUnderSky.hit, false, 'Ground vehicle underneath a sky-island tree must not collide with air');

  const airAtSkyTree = resolveCircleObstaclesCollision(0.5, 0, -18, 0, 1.0, 25.0, skyTreeCollider, true, 1.1);
  assert.equal(airAtSkyTree.hit, true, 'Aircraft at sky-island height must collide with the sky-island tree');

  // 3. Glancing scrape retains high tangential speed & sets isGlancing=true, while head-on hit absorbs momentum
  const wallPost = [
    {
      kind: 'rock' as const,
      id: 'boulder_1',
      label: 'Boulder',
      x: 0,
      z: 0,
      radius: 1.5,
      minHeightY: -1,
      maxHeightY: 5,
    },
  ];
  // Glancing contact along +X normal (moving almost parallel along -Z at 20 m/s with small -X drift)
  const glance = resolveCircleObstaclesCollision(2.3, 0, -3.0, -20.0, 1.0, 1.0, wallPost, false, 1.4);
  assert.equal(glance.hit, true);
  assert.equal(glance.isGlancing, true);
  assert.ok(glance.newSpeed > 16.5, `Glancing scrape should preserve smooth sliding speed, got ${glance.newSpeed}`);

  // Head-on impact along +X normal (moving straight -X at 20 m/s)
  const headOn = resolveCircleObstaclesCollision(2.3, 0, -20.0, 0, 1.0, 1.0, wallPost, false, 1.4);
  assert.equal(headOn.hit, true);
  assert.equal(headOn.isGlancing, false);
  assert.ok(headOn.vx > 0, 'Head-on impact should reverse/rebound velocity away from obstacle');
  assert.ok(headOn.newSpeed < 7.5, `Head-on impact should absorb most speed cleanly, got ${headOn.newSpeed}`);

  // 4. OBB traffic hitbox: a car facing -Z (yaw=0, halfW=0.88, halfD=1.64) must NOT collide at side x=1.7m
  // (where the old crude 1.48m sphere collided with invisible air!) while colliding cleanly at front bumper z=-2.1m!
  const mockSedan = [
    {
      id: 'sedan_obb',
      roadId: 'r1',
      colorHex: 0xffffff,
      style: 'sedan' as const,
      halfW: 0.88,
      halfD: 1.64,
      radius: 1.38,
      speed: 8,
      laneOffset: 2,
      distanceAlong: 20,
      direction: 1 as const,
      x: 0,
      z: 0,
      yaw: 0,
      wheelAngle: 0,
      lastNearMissAt: -10,
      lastHitAt: -10,
    },
  ];
  // Side pass at x=1.70 with motorcycle radius 0.62 -> clearance = 1.70 - 0.88 - 0.62 = +0.20m (NO invisible-air hit!)
  const sidePass = resolveTrafficInteractions(1.7, 0, 0, -18, 18, 'motorcycle', 0.62, mockSedan, 5);
  assert.equal(sidePass.hit, false, 'Sleek side pass outside sedan width should not hit invisible air');
  assert.equal(sidePass.nearMissTriggered, true, 'Close clean side pass should trigger Near Miss');

  // Front bumper hit at z=-2.05 (within halfD 1.64 + radius 0.62 = 2.26m)
  const frontHit = resolveTrafficInteractions(0, -2.05, 0, 14, 14, 'motorcycle', 0.62, mockSedan, 10);
  assert.equal(frontHit.hit, true, 'Direct front bumper contact must register solid traffic collision');
});
