import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialDroneBatteryState,
  createInitialPlaneFuelState,
} from './deliveryAerialPhysics';
import {
  HOVERBOARD_TRICK_CHARGE_REWARD,
  createInitialVehicleResourceBank,
  getActiveVehicleResourceSnapshot,
  refillAllVehiclesOnDeliveryStop,
  refillVehicleResource,
  stepVehicleResourceBank,
} from './deliveryVehicleResources';

test('Motorcycle & Car burn Gas while driving and drop to Coast Limp (boost disabled) at 0% Gas', () => {
  const bank = createInitialVehicleResourceBank();

  // Drive Motorcycle hard with boost for 25 seconds -> drains to 0%
  for (let i = 0; i < 25; i += 1) {
    stepVehicleResourceBank(bank, {
      dt: 1.0,
      activeVehicleId: 'motorcycle',
      speedMps: 26,
      throttleActive: true,
      isBoosting: true,
      isSwimming: false,
    });
  }

  const emptyMoto = getActiveVehicleResourceSnapshot(bank, 'motorcycle');
  assert.equal(emptyMoto.kind, 'gas');
  assert.equal(emptyMoto.level, 0);
  assert.equal(emptyMoto.isDepleted, true);
  assert.equal(emptyMoto.boostDisabled, true);
  assert.ok(emptyMoto.speedMultiplier < 0.75, '0% Gas should enforce non-lethal coast limp speed');

  // Car has its own independent full tank (100%)
  const fullCar = getActiveVehicleResourceSnapshot(bank, 'car');
  assert.equal(fullCar.level, 100);
  assert.equal(fullCar.isDepleted, false);

  // Scooping a Fuel/Gas canister refills Motorcycle and triggers brief speed surge
  refillVehicleResource(bank, 'motorcycle', 45, { triggerSurge: true });
  const refueledMoto = getActiveVehicleResourceSnapshot(bank, 'motorcycle');
  assert.equal(refueledMoto.level, 45);
  assert.equal(refueledMoto.isDepleted, false);
  assert.ok(refueledMoto.speedMultiplier > 1.05);
});

test('Hoverboard drains Mag-Cell Charge while riding and recharges on tricks & pickups', () => {
  const bank = createInitialVehicleResourceBank();

  for (let i = 0; i < 12; i += 1) {
    stepVehicleResourceBank(bank, {
      dt: 1.0,
      activeVehicleId: 'hoverboard',
      speedMps: 22,
      throttleActive: true,
      isBoosting: false,
      isSwimming: false,
    });
  }
  const afterRide = getActiveVehicleResourceSnapshot(bank, 'hoverboard');
  assert.equal(afterRide.kind, 'charge');
  assert.ok(afterRide.level < 75 && afterRide.level > 40);

  const beforeTrick = afterRide.level;
  refillVehicleResource(bank, 'hoverboard', HOVERBOARD_TRICK_CHARGE_REWARD);
  const afterTrick = getActiveVehicleResourceSnapshot(bank, 'hoverboard');
  assert.ok(afterTrick.level >= beforeTrick + 17.5);
});

test('Spirit Bird has independent Spirit Stamina that drains in flight and recovers underwater', () => {
  const bank = createInitialVehicleResourceBank();
  const planeFuel = createInitialPlaneFuelState();
  planeFuel.fuel = 10; // Plane is nearly empty

  // Spirit Bird starts at 100% stamina independent of Plane fuel!
  const startBird = getActiveVehicleResourceSnapshot(bank, 'bird', false, planeFuel);
  assert.equal(startBird.kind, 'stamina');
  assert.equal(startBird.level, 100);

  // Flying drains stamina
  for (let i = 0; i < 15; i += 1) {
    stepVehicleResourceBank(bank, {
      dt: 1.0,
      activeVehicleId: 'bird',
      speedMps: 24,
      throttleActive: true,
      isBoosting: true,
      isSwimming: false,
      planeFuel,
    });
  }
  const lowBird = getActiveVehicleResourceSnapshot(bank, 'bird', false, planeFuel);
  assert.ok(lowBird.level < 40);

  // Diving underwater swiftly recovers Spirit Stamina!
  for (let i = 0; i < 4; i += 1) {
    stepVehicleResourceBank(bank, {
      dt: 1.0,
      activeVehicleId: 'bird',
      speedMps: 20,
      throttleActive: true,
      isBoosting: false,
      isSwimming: true,
      planeFuel,
    });
  }
  const swamBird = getActiveVehicleResourceSnapshot(bank, 'bird', true, planeFuel);
  assert.ok(swamBird.level > lowBird.level + 40);
  assert.equal(swamBird.isRecovering, true);
});

test('Inactive vehicles gently recover when morphed out, and Delivery Stops refill active & reserve vehicles', () => {
  const bank = createInitialVehicleResourceBank();
  const planeFuel = createInitialPlaneFuelState();
  const droneBattery = createInitialDroneBatteryState();

  bank.levels.motorcycle = 10;
  planeFuel.fuel = 20;
  droneBattery.battery = 15;

  // Ride Hoverboard for 10s -> inactive Motorcycle, Plane, and Drone passively recover
  for (let i = 0; i < 10; i += 1) {
    stepVehicleResourceBank(bank, {
      dt: 1.0,
      activeVehicleId: 'hoverboard',
      speedMps: 20,
      throttleActive: true,
      isBoosting: false,
      isSwimming: false,
      planeFuel,
      droneBattery,
    });
  }
  assert.ok(bank.levels.motorcycle > 40);
  assert.ok(planeFuel.fuel > 50);
  assert.ok(droneBattery.battery > 45);

  // Completing a stop gives +38% to active vehicle and +22% to reserve vehicles
  const hoverBeforeStop = bank.levels.hoverboard;
  refillAllVehiclesOnDeliveryStop(bank, 'hoverboard', planeFuel, droneBattery);
  assert.equal(bank.levels.hoverboard, Math.min(100, hoverBeforeStop + 38));
});
