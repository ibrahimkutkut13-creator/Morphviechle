import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COURIER_VEHICLES,
  applyCargoImpact,
  applyReceiptToProfile,
  createDefaultCourierProfile,
  createDeliveryRunState,
  estimateContractPayoutPreview,
  evaluateDeliveryReceipt,
  generateDispatchBoard,
  getContractSpawnPose,
  getCourierVehicleSpec,
  isExpressGuaranteeStillValid,
  normalizeCourierProfile,
  stepDeliveryRunTimers,
} from './deliveryMode';
import { getDeliveryCottageById } from '../world/deliveryInfrastructure';

test('COURIER_VEHICLES includes all 9 4-domain vehicles unlocked at start, with Classic Plane, Sci-Fi Plane, Hydro-Sub & Spirit Bird sharing Plane flight rules', () => {
  assert.equal(COURIER_VEHICLES.length, 9);
  const ids = COURIER_VEHICLES.map((v) => v.id);
  assert.deepEqual(ids, [
    'hoverboard',
    'car',
    'motorcycle',
    'rally',
    'drone',
    'classic-plane',
    'plane',
    'watercraft',
    'bird',
  ]);
  for (const v of COURIER_VEHICLES) {
    assert.equal(v.unlockedByDefault, true, `${v.id} must be unlocked at start for testing`);
  }
  const classicPlane = getCourierVehicleSpec('classic-plane');
  const plane = getCourierVehicleSpec('plane');
  const watercraft = getCourierVehicleSpec('watercraft');
  const bird = getCourierVehicleSpec('bird');
  assert.equal(classicPlane.flightRuleClass, 'plane');
  assert.equal(classicPlane.loadoutPatch.flyer, 'classic-plane');
  assert.equal(plane.flightRuleClass, 'plane');
  assert.equal(plane.loadoutPatch.flyer, 'jet');
  assert.equal(watercraft.flightRuleClass, 'plane');
  assert.equal(watercraft.domain, 'water');
  assert.equal(watercraft.loadoutPatch.flyer, 'watercraft');
  assert.equal(bird.flightRuleClass, 'plane');
  assert.equal(bird.openWorldMode, 'fly');
  assert.equal(bird.loadoutPatch.flyer, 'spirit');
});

test('generateDispatchBoard creates 3 distinct procedural bizarre morph-world contracts across tiers, biomes, and weathers', () => {
  const board = generateDispatchBoard(1042, 0);
  assert.equal(board.length, 3);
  assert.deepEqual(
    board.map((c) => c.tier),
    ['local', 'valley', 'highland'],
  );

  const destIds = new Set<string>();
  const biomes = new Set<string>();
  const worldSeeds = new Set<number>();
  const weathers = new Set<string>();
  for (const contract of board) {
    assert.equal(contract.isProceduralRealm, true);
    assert.notEqual(contract.originId, contract.destinationId);
    assert.ok(contract.realmName.length > 3);
    assert.ok(contract.anomalyLabel.length > 3);
    assert.ok(contract.morphSequence.length >= 4, 'every procedural realm should span all 4 morph terrains');
    assert.ok(contract.routeCottageIds.length >= 3);
    assert.ok(contract.routeDistanceMeters >= 180);
    assert.ok(contract.parTimeSec >= 16);
    assert.ok(contract.sRankTimeSec < contract.parTimeSec);
    assert.ok(contract.expressTimeLimitSec < contract.parTimeSec);
    assert.ok(contract.basePayout >= 150);
    destIds.add(contract.destinationId);
    biomes.add(contract.biomeId);
    worldSeeds.add(contract.worldSeed);
    weathers.add(contract.weatherId);

    const spawn = getContractSpawnPose(contract);
    assert.ok(Number.isFinite(spawn.x) && Number.isFinite(spawn.z) && Number.isFinite(spawn.yaw));
    assert.ok(spawn.destRadius >= 5);
  }
  assert.equal(destIds.size, 3, 'All 3 contracts should target distinct destinations');
  assert.equal(biomes.size, 3, 'All 3 contracts should generate 3 distinct bizarre biomes');
  assert.equal(worldSeeds.size, 3, 'All 3 contracts should use distinct procedural world seeds');
  assert.equal(weathers.size, 3, 'All 3 contracts should showcase distinct weathers');

  // Re-rolling with a new seed produces a fresh board
  const nextBoard = generateDispatchBoard(2099, 1);
  assert.notEqual(
    board.map((c) => c.id).join(','),
    nextBoard.map((c) => c.id).join(','),
  );
});

test('No-death cargo impact clamps condition to [0, 100], respects cooldown, and never fails the run', () => {
  const [contract] = generateDispatchBoard(333, 0);
  const run = createDeliveryRunState(contract, true, 'hoverboard');

  // Launch grace period blocks immediate damage at t=0
  assert.equal(applyCargoImpact(run, 15, 'Initial Jolt'), 0);
  assert.equal(run.packageCondition, 100);

  stepDeliveryRunTimers(run, 1.0);
  const dealt = applyCargoImpact(run, 20, 'Hard Wipeout');
  assert.ok(dealt >= 14 && dealt <= 35);
  assert.equal(run.completed, false);
  assert.equal(run.impactCount, 1);

  // Cooldown prevents instant multi-frame drain
  assert.equal(applyCargoImpact(run, 20, 'Follow-up Scrape'), 0);

  // Repeated heavy hits bottom out at 0% cleanly without killing or terminating the run
  for (let i = 0; i < 12; i += 1) {
    stepDeliveryRunTimers(run, 1.0);
    applyCargoImpact(run, 40, 'Crash');
  }
  assert.equal(run.packageCondition, 0);
  assert.equal(run.completed, false);

  // Even a 0% condition slow run still completes with a D grade and positive payout (no permadeath)
  stepDeliveryRunTimers(run, 120);
  const receipt = evaluateDeliveryReceipt(run);
  assert.equal(receipt.grade, 'D');
  assert.equal(receipt.expressMet, false);
  assert.equal(receipt.expressBonus, 0);
  assert.ok(receipt.totalCash >= contract.basePayout);
  assert.equal(receipt.sunburstSealsEarned, 0);
});

test('Express Guarantee doubles total cash on hit, forfeits only the bonus on miss, and S-Rank exclusively awards Sunburst Seals', () => {
  const [contract] = generateDispatchBoard(505, 0);

  // 1. S-Rank WITHOUT Express Guarantee -> 1 Sunburst Seal, no 2× bonus
  const cleanStd = createDeliveryRunState(contract, false, 'bird');
  stepDeliveryRunTimers(cleanStd, Math.max(4, contract.sRankTimeSec - 2));
  const stdReceipt = evaluateDeliveryReceipt(cleanStd);
  assert.equal(stdReceipt.grade, 'S');
  assert.equal(stdReceipt.expressBonus, 0);
  assert.equal(stdReceipt.sunburstSealsEarned, 1);

  // 2. S-Rank WITH Express Guarantee -> Exact 2× cash & 2 Sunburst Seals
  const cleanExpress = createDeliveryRunState(contract, true, 'bird');
  stepDeliveryRunTimers(cleanExpress, Math.max(4, Math.min(contract.sRankTimeSec, contract.expressTimeLimitSec) - 2));
  assert.equal(isExpressGuaranteeStillValid(cleanExpress), true);
  const expressReceipt = evaluateDeliveryReceipt(cleanExpress);
  assert.equal(expressReceipt.grade, 'S');
  assert.equal(expressReceipt.expressMet, true);
  assert.equal(expressReceipt.totalCash, stdReceipt.totalCash * 2);
  assert.equal(expressReceipt.sunburstSealsEarned, 2);

  // 3. Missed Express Guarantee -> forfeits bonus cleanly (same cash as standard, 0 penalty, 0 Seals if not S)
  const lateExpress = createDeliveryRunState(contract, true, 'car');
  stepDeliveryRunTimers(lateExpress, contract.parTimeSec + 1);
  assert.equal(isExpressGuaranteeStillValid(lateExpress), false);
  const lateReceipt = evaluateDeliveryReceipt(lateExpress);
  assert.equal(lateReceipt.expressEnabled, true);
  assert.equal(lateReceipt.expressMet, false);
  assert.equal(lateReceipt.expressBonus, 0);
  assert.notEqual(lateReceipt.grade, 'S');
  assert.equal(lateReceipt.sunburstSealsEarned, 0);

  // Preview helper matches 2× Express scaling
  const prevOff = estimateContractPayoutPreview(contract, false);
  const prevOn = estimateContractPayoutPreview(contract, true);
  assert.equal(prevOn.displayedPayout, prevOff.displayedPayout * 2);
});

test('CourierProfileState normalizes safely and accumulates Cash, Sunburst Seals, and best cottage grades', () => {
  const fresh = createDefaultCourierProfile();
  assert.equal(fresh.unlockedVehicles.length, 9);
  assert.ok(fresh.unlockedVehicles.includes('rally'));
  assert.ok(fresh.unlockedVehicles.includes('classic-plane'));
  assert.ok(fresh.unlockedVehicles.includes('watercraft'));
  assert.ok(fresh.unlockedVehicles.includes('bird'));

  const [contract] = generateDispatchBoard(777, 0);
  const run = createDeliveryRunState(contract, true, 'plane');
  stepDeliveryRunTimers(run, Math.max(4, contract.sRankTimeSec - 1));
  const receipt = evaluateDeliveryReceipt(run);

  const updated = applyReceiptToProfile(fresh, receipt);
  assert.equal(updated.cash, fresh.cash + receipt.totalCash);
  assert.equal(updated.sunburstSeals, receipt.sunburstSealsEarned);
  assert.equal(updated.deliveriesCompleted, 1);
  assert.equal(updated.sRanksEarned, 1);
  assert.equal(updated.bestGradeByCottage[contract.destinationId], 'S');

  // Normalization defensively handles malformed storage data
  const normalized = normalizeCourierProfile({
    cash: -50,
    sunburstSeals: 3,
    selectedVehicleId: 'bird',
    bestGradeByCottage: { [contract.destinationId]: 'A', bad: 'Z' },
  });
  assert.equal(normalized.cash, 0);
  assert.equal(normalized.sunburstSeals, 3);
  assert.equal(normalized.selectedVehicleId, 'bird');
  assert.equal(normalized.unlockedVehicles.length, 9);
  assert.equal(normalized.bestGradeByCottage[contract.destinationId], 'A');
  assert.equal(normalized.bestGradeByCottage.bad, undefined);
});

test('Dispatch board guarantees 3 distinct delivery requirements and receipts clearly report met, missed, and open verdicts', () => {
  const board = generateDispatchBoard(9090, 0);
  const kinds = new Set(board.map((c) => c.requirement.kind));
  assert.equal(kinds.size, 3, 'All 3 contracts on the board should have distinct requirement kinds');

  // Verify condition requirement met vs missed
  const condContract =
    board.find((c) => c.requirement.kind === 'condition') ??
    generateDispatchBoard(9091, 0).find((c) => c.requirement.kind === 'condition');
  assert.ok(condContract, 'Should generate a condition-focused contract');
  const cleanCond = createDeliveryRunState(condContract, false, 'car');
  stepDeliveryRunTimers(cleanCond, condContract.parTimeSec * 0.8);
  const cleanCondReceipt = evaluateDeliveryReceipt(cleanCond);
  assert.equal(cleanCondReceipt.requirementStatus, 'met');
  assert.ok(cleanCondReceipt.requirementBonus > 0);
  assert.ok(cleanCondReceipt.requirementResultText.includes('%'));

  const damagedCond = createDeliveryRunState(condContract, false, 'car');
  stepDeliveryRunTimers(damagedCond, 2);
  applyCargoImpact(damagedCond, 45, 'Crash');
  stepDeliveryRunTimers(damagedCond, 2);
  applyCargoImpact(damagedCond, 45, 'Crash');
  const damagedCondReceipt = evaluateDeliveryReceipt(damagedCond);
  assert.equal(damagedCondReceipt.requirementStatus, 'missed');
  assert.equal(damagedCondReceipt.requirementBonus, 0);

  // Verify relaxed/open contract reports 'open'
  let openContract = board.find((c) => c.requirement.kind === 'relaxed');
  for (let s = 1; !openContract && s < 20; s += 1) {
    openContract = generateDispatchBoard(9090 + s, s).find((c) => c.requirement.kind === 'relaxed');
  }
  assert.ok(openContract, 'Should generate an Open Courier contract with no strict requirement');
  const openRun = createDeliveryRunState(openContract, false, 'rally');
  stepDeliveryRunTimers(openRun, openContract.parTimeSec * 0.9);
  const openReceipt = evaluateDeliveryReceipt(openRun);
  assert.equal(openReceipt.requirementStatus, 'open');
  assert.equal(openReceipt.requirementBonus, 0);
});

