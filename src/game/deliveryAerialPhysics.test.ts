import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AERIAL_HARD_CEILING_AGL,
  AERIAL_LOW_BAND_MAX_AGL,
  DRONE_LIMP_SPEED_SCALE,
  PLANE_RESERVE_GLIDE_SPEED_SCALE,
  SKY_FUEL_REFILL_AMOUNT,
  createInitialDroneBatteryState,
  createInitialPlaneFuelState,
  evaluatePlaneAndBirdAltitude,
  getAerialObstacles,
  isPlaneOrBirdVehicle,
  refillPlaneFuel,
  resolveAerialObstacleCollisions,
  stepDroneBatteryAndInduction,
  stepPlaneFuel,
} from './deliveryAerialPhysics';
import { getDeliveryChargeNodes, getDeliveryCottages } from '../world/deliveryInfrastructure';

test('Plane and Spirit Bird share identical Ground-Effect low-altitude bonus and 44m AGL ceiling', () => {
  assert.equal(isPlaneOrBirdVehicle('plane'), true);
  assert.equal(isPlaneOrBirdVehicle('bird'), true);
  assert.equal(isPlaneOrBirdVehicle('drone'), false);
  assert.equal(isPlaneOrBirdVehicle('car'), false);

  const groundY = 12;
  const lowSkim = evaluatePlaneAndBirdAltitude(groundY + 5, groundY);
  const midCruise = evaluatePlaneAndBirdAltitude(groundY + 22, groundY);
  const highBand = evaluatePlaneAndBirdAltitude(groundY + 36, groundY);
  const aboveCeiling = evaluatePlaneAndBirdAltitude(groundY + 62, groundY);

  assert.equal(lowSkim.band, 'low');
  assert.ok(lowSkim.speedMultiplier > 1.2, `Low skim should grant strong ground-effect speed (${lowSkim.speedMultiplier})`);
  assert.equal(midCruise.band, 'mid');
  assert.ok(lowSkim.speedMultiplier > midCruise.speedMultiplier);
  assert.equal(highBand.band, 'high');
  assert.ok(highBand.speedMultiplier <= midCruise.speedMultiplier);

  // Hard ceiling clamps world Y cleanly and applies downward aerodynamic push
  assert.equal(aboveCeiling.agl, AERIAL_HARD_CEILING_AGL);
  assert.equal(aboveCeiling.clampedWorldY, groundY + AERIAL_HARD_CEILING_AGL);
  assert.equal(aboveCeiling.atCeiling, true);
  assert.ok(aboveCeiling.ceilingPushDown > 15);
});

test('Altitude-tiered obstacles span low, mid, and high bands, stay clear of cottages, and allow arch underpasses', () => {
  const obstacles = getAerialObstacles();
  const low = obstacles.filter((o) => o.band === 'low');
  const mid = obstacles.filter((o) => o.band === 'mid');
  const high = obstacles.filter((o) => o.band === 'high');

  assert.ok(low.length >= 8, `Expected >= 8 low-band sky-arches, got ${low.length}`);
  assert.ok(mid.length >= 8, `Expected >= 8 mid-band balloons, got ${mid.length}`);
  assert.ok(high.length >= 8, `Expected >= 8 high-band storm buoys, got ${high.length}`);

  const cottages = getDeliveryCottages();
  for (const arch of low) {
    for (const c of cottages) {
      const d = Math.hypot(arch.x - c.dropZone.x, arch.z - c.dropZone.z);
      assert.ok(d >= 20, `Low arch ${arch.id} too close to drop bay ${c.id} (${d.toFixed(1)}m)`);
    }
  }

  // Flying right into a mid-band lantern balloon triggers non-lethal deflection + cargo damage
  const balloon = mid[0];
  const hitRes = resolveAerialObstacleCollisions(balloon.x + 1, balloon.y, balloon.z, 1.4, 0);
  assert.equal(hitRes.hit, true);
  assert.equal(hitRes.obstacleKind, 'lantern-balloon');
  assert.ok(hitRes.damage >= 10);
  assert.ok(Math.hypot(hitRes.pushX, hitRes.pushY, hitRes.pushZ) > 1);

  // Flying skillfully UNDER a low sky-arch beam clears it with zero hit!
  const arch = low[0];
  const underRes = resolveAerialObstacleCollisions(
    arch.x,
    arch.underpassClearanceY - 1.5,
    arch.z,
    1.2,
    0,
  );
  assert.equal(underRes.hit, false);
  assert.ok(arch.y - arch.underpassClearanceY <= AERIAL_LOW_BAND_MAX_AGL);
});

test('Drone battery drains to non-lethal Limp-Crawl at 0% and charges rapidly via inductive powerlines, streetlights, and glass roofs', () => {
  const drone = createInitialDroneBatteryState();
  assert.equal(drone.battery, 100);
  assert.equal(drone.isLimpMode, false);

  // Cruise far away from any energized anchor until depleted
  for (let i = 0; i < 40; i += 1) {
    stepDroneBatteryAndInduction(drone, 420, 35, 420, 1.0, true, 1.0);
  }
  assert.equal(drone.battery, 0);
  assert.equal(drone.isLimpMode, true);
  assert.equal(drone.speedMultiplier, DRONE_LIMP_SPEED_SCALE);
  assert.equal(drone.isCharging, false);

  // Verify inductive charging locks onto all 3 energized anchor kinds: powerline, streetlight, sunlit-glass-roof
  const nodes = getDeliveryChargeNodes();
  const powerline = nodes.find((n) => n.kind === 'powerline');
  const streetlight = nodes.find((n) => n.kind === 'streetlight');
  const glassRoof = nodes.find((n) => n.kind === 'sunlit-glass-roof');
  assert.ok(powerline && streetlight && glassRoof, 'All 3 inductive charge anchor kinds must exist');

  // Skim near a powerline -> exits limp mode, charges rapidly, exposes anchor for 3D electric arc
  stepDroneBatteryAndInduction(drone, powerline.x + 2, powerline.worldY + 2, powerline.z, 1.0, false, 1.0);
  assert.equal(drone.isCharging, true);
  assert.equal(drone.chargeSourceKind, 'powerline');
  assert.ok(drone.chargeAnchor !== null);
  const rechargedBattery: number = drone.battery;
  assert.ok(rechargedBattery > 15, `Powerline should rapidly recharge drone (${rechargedBattery.toFixed(1)}%)`);
  assert.equal(drone.isLimpMode, false);
  assert.ok(drone.speedMultiplier > 1.0);

  // Skim a sunlit glass rooftop -> charges even faster
  const beforeGlass = drone.battery;
  stepDroneBatteryAndInduction(drone, glassRoof.x, glassRoof.worldY + 3, glassRoof.z, 0.5, false, 1.0);
  assert.equal(drone.isCharging, true);
  assert.equal(drone.chargeSourceKind, 'sunlit-glass-roof');
  assert.ok(drone.battery > beforeGlass);

  // Skim a village streetlight -> locks and charges cleanly
  drone.battery = 40;
  stepDroneBatteryAndInduction(drone, streetlight.x + 1, streetlight.worldY + 2, streetlight.z, 0.5, false, 1.0);
  assert.equal(drone.isCharging, true);
  assert.equal(drone.chargeSourceKind, 'streetlight');
  assert.ok(drone.battery > 40);
});

test('Plane and Spirit Bird require Aviation Fuel for high speed, drop to non-lethal Reserve Glide at 0%, and refill via Sky Fuel canisters', () => {
  const fuel = createInitialPlaneFuelState();
  assert.equal(fuel.fuel, 100);
  assert.equal(fuel.isReserveGlide, false);

  // Flying low in ground-effect + boosting drains fuel down to 0% Reserve Glide (never dies)
  for (let i = 0; i < 25; i += 1) {
    stepPlaneFuel(fuel, 1.0, 1.0, true, 1.0);
  }
  assert.equal(fuel.fuel, 0);
  assert.equal(fuel.isReserveGlide, true);
  assert.equal(fuel.fuelSpeedMultiplier, PLANE_RESERVE_GLIDE_SPEED_SCALE);

  // Without fuel, Ground-Effect speed surge is disabled
  const drySkim = evaluatePlaneAndBirdAltitude(24, 20, false);
  assert.equal(drySkim.groundEffectFactor, 0);
  assert.equal(drySkim.speedMultiplier, PLANE_RESERVE_GLIDE_SPEED_SCALE);

  // Scooping a Sky Fuel canister restores +45% fuel and re-enables high-speed Ground-Effect + Fuel Surge
  refillPlaneFuel(fuel, SKY_FUEL_REFILL_AMOUNT, 2.5);
  const refilledFuel: number = fuel.fuel;
  assert.ok(refilledFuel >= 44.5);
  assert.equal(fuel.isReserveGlide, false);
  assert.ok(fuel.fuelSpeedMultiplier > 1.0);

  const fueledSkim = evaluatePlaneAndBirdAltitude(24, 20, true);
  assert.ok(fueledSkim.speedMultiplier >= 1.24);
});
