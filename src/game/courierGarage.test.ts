import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COURIER_VEHICLES,
  advanceDeliveryStop,
  applyCargoImpact,
  createDefaultCourierProfile,
  createDeliveryRunState,
  generateDispatchBoard,
  getActiveDeliveryStop,
  normalizeCourierProfile,
} from './deliveryMode';
import {
  MAX_UPGRADE_LEVEL,
  VISUAL_KITS,
  computeVehicleDisplayStats,
  computeVehiclePhysicsModifiers,
  getNextStatUpgradeCost,
  purchaseOrEquipVisualKit,
  purchaseVehicleStatUpgrade,
} from './courierGarage';

test('Multi-stop dispatch contracts provide substantial multi-leg distances across tiers', () => {
  const board = generateDispatchBoard(2048, 0);
  assert.equal(board.length, 3);

  const [local, valley, highland] = board;
  assert.equal(local.stops.length, 4);
  assert.equal(valley.stops.length, 5);
  assert.equal(highland.stops.length, 6);

  // Expanded 960m procedural morph realms provide substantial multi-leg courier routes
  assert.ok(local.routeDistanceMeters >= 320, `Expected local >= 320m, got ${local.routeDistanceMeters}`);
  assert.ok(valley.routeDistanceMeters >= 420, `Expected valley >= 420m, got ${valley.routeDistanceMeters}`);
  assert.ok(highland.routeDistanceMeters >= 520, `Expected highland >= 520m, got ${highland.routeDistanceMeters}`);
  assert.ok(local.parTimeSec >= 22);

  // Advancing through intermediate stops only finishes on the final cottage
  const run = createDeliveryRunState(valley, true, 'bird');
  assert.equal(getActiveDeliveryStop(run).cottageId, valley.stops[0].cottageId);
  for (let i = 1; i < valley.stops.length; i += 1) {
    const res = advanceDeliveryStop(run);
    assert.equal(res.finished, false);
    assert.equal(res.nextStop?.cottageId, valley.stops[i].cottageId);
  }
  const finalStop = advanceDeliveryStop(run);
  assert.equal(finalStop.finished, true);
});

test('Cash upgrades deduct accurately, scale real physics modifiers, and dampen cargo damage', () => {
  let profile = createDefaultCourierProfile();
  profile.cash = 5000;

  const baseMods = computeVehiclePhysicsModifiers(profile.vehicleUpgrades.bird);
  assert.equal(baseMods.speedScale, 1);
  assert.equal(baseMods.handlingScale, 1);
  assert.equal(baseMods.cargoDamageScale, 1);
  assert.equal(baseMods.aeroTier, 0);

  // Upgrade Speed, Handling, and Suspension across Spirit Bird
  const speedCost = getNextStatUpgradeCost('speed', 0)!;
  const r1 = purchaseVehicleStatUpgrade(profile, 'bird', 'speed');
  assert.equal(r1.ok, true);
  assert.equal(r1.profile.cash, 5000 - speedCost);
  assert.equal(r1.profile.vehicleUpgrades.bird.speed, 1);
  profile = r1.profile;

  for (let i = 0; i < 4; i += 1) {
    profile = purchaseVehicleStatUpgrade(profile, 'bird', 'speed').profile;
  }
  assert.equal(profile.vehicleUpgrades.bird.speed, MAX_UPGRADE_LEVEL);
  // Attempting beyond max fails cleanly without deducting cash
  const cashAtMax = profile.cash;
  const overMax = purchaseVehicleStatUpgrade(profile, 'bird', 'speed');
  assert.equal(overMax.ok, false);
  assert.equal(overMax.profile.cash, cashAtMax);

  // Upgrade Suspension to Lv 3 and verify real cargo dampening
  for (let i = 0; i < 3; i += 1) {
    profile = purchaseVehicleStatUpgrade(profile, 'bird', 'suspension').profile;
  }
  const upgradedMods = computeVehiclePhysicsModifiers(profile.vehicleUpgrades.bird);
  assert.ok(upgradedMods.speedScale > 1.2);
  assert.ok(upgradedMods.cargoDamageScale <= 0.7);
  assert.equal(upgradedMods.aeroTier, 2); // 5 + 3 = 8 total levels -> Stage II

  const board = generateDispatchBoard(505, 0);
  const stockRun = createDeliveryRunState(board[0], false, 'bird');
  const upgradedRun = createDeliveryRunState(board[0], false, 'bird');
  stockRun.impactCooldown = 0;
  upgradedRun.impactCooldown = 0;

  const stockDmg = applyCargoImpact(stockRun, 20, 'Wall Scrape', 0.5, baseMods.cargoDamageScale);
  const dampenedDmg = applyCargoImpact(
    upgradedRun,
    20,
    'Wall Scrape',
    0.5,
    upgradedMods.cargoDamageScale,
  );
  assert.ok(dampenedDmg < stockDmg, `Expected dampened damage (${dampenedDmg}) < stock (${stockDmg})`);
});

test('Sunburst Seal Prestige Visual Kits gate behind Seals, equip cleanly, and persist via normalization', () => {
  let profile = createDefaultCourierProfile();
  assert.equal(profile.sunburstSeals, 0);

  // Cannot unlock Sakura Aero (1 Seal) with 0 Seals
  const failUnlock = purchaseOrEquipVisualKit(profile, 'hoverboard', 'sakura-aero');
  assert.equal(failUnlock.ok, false);
  assert.equal(failUnlock.profile.vehicleUpgrades.hoverboard.equippedKit, 'glade-stock');

  // Grant 3 Seals -> unlock Sakura Aero (1) and Cobalt Pulse (2), then freely swap back
  profile = { ...profile, sunburstSeals: 3 };
  const unlockSakura = purchaseOrEquipVisualKit(profile, 'hoverboard', 'sakura-aero');
  assert.equal(unlockSakura.ok, true);
  assert.equal(unlockSakura.profile.sunburstSeals, 2);
  assert.equal(unlockSakura.profile.vehicleUpgrades.hoverboard.equippedKit, 'sakura-aero');

  const unlockCobalt = purchaseOrEquipVisualKit(unlockSakura.profile, 'hoverboard', 'cobalt-pulse');
  assert.equal(unlockCobalt.ok, true);
  assert.equal(unlockCobalt.profile.sunburstSeals, 0);
  assert.equal(unlockCobalt.profile.vehicleUpgrades.hoverboard.equippedKit, 'cobalt-pulse');

  // Re-equipping already-unlocked Sakura Aero costs 0 Seals
  const reEquip = purchaseOrEquipVisualKit(unlockCobalt.profile, 'hoverboard', 'sakura-aero');
  assert.equal(reEquip.ok, true);
  assert.equal(reEquip.profile.sunburstSeals, 0);
  assert.equal(reEquip.profile.vehicleUpgrades.hoverboard.equippedKit, 'sakura-aero');

  // Normalization preserves all 9 vehicles (including Classic Plane & Hydro-Sub), upgrades, and kits safely
  const roundTripped = normalizeCourierProfile(JSON.parse(JSON.stringify(reEquip.profile)));
  assert.equal(roundTripped.vehicleUpgrades.hoverboard.equippedKit, 'sakura-aero');
  assert.ok(roundTripped.vehicleUpgrades.hoverboard.unlockedKits.includes('cobalt-pulse'));
  assert.equal(COURIER_VEHICLES.length, 9);
  assert.equal(VISUAL_KITS.length, 4);

  const stats = computeVehicleDisplayStats('hoverboard', roundTripped.vehicleUpgrades.hoverboard);
  assert.equal(stats.maxTotalLevels, 15);
  assert.ok(stats.speedScore > 0 && stats.handlingScore > 0 && stats.protectionScore > 0);
});

test('Every courier vehicle has its own tailored Visual Kits, Posters/Decals, and workshop labels', async () => {
  const {
    getGarageSectionLabelsForVehicle,
    getVehiclePostersForVehicle,
    getVisualKitsForVehicle,
  } = await import('./courierGarage');

  const seenKitNames = new Set<string>();
  const seenPosterIds = new Set<string>();

  for (const v of COURIER_VEHICLES) {
    const kits = getVisualKitsForVehicle(v.id);
    const posters = getVehiclePostersForVehicle(v.id);
    const labels = getGarageSectionLabelsForVehicle(v.id);

    assert.equal(kits.length, 4, `Vehicle ${v.id} should have 4 tailored kits`);
    assert.equal(posters.length, 6, `Vehicle ${v.id} should have 6 tailored posters (none + 5 bespoke)`);
    assert.equal(posters[0].id, 'none');
    assert.ok(labels.kitsTitle.length > 0 && labels.postersTitle.length > 0);

    // Non-stock kits and non-none posters must be unique per vehicle (no identical shared items!)
    for (const k of kits.slice(1)) {
      assert.ok(!seenKitNames.has(k.name), `Duplicate kit name "${k.name}" on ${v.id}`);
      seenKitNames.add(k.name);
    }
    for (const p of posters.slice(1)) {
      assert.ok(!seenPosterIds.has(p.id), `Duplicate poster id "${p.id}" on ${v.id}`);
      seenPosterIds.add(p.id);
      assert.equal(p.vehicleId, v.id);
    }
  }

  // Verify vehicle-specific modifier resolution picks vehicle-tailored kit & poster
  const profile = createDefaultCourierProfile();
  const birdMods = computeVehiclePhysicsModifiers(profile.vehicleUpgrades.bird, 'bird');
  const motoMods = computeVehiclePhysicsModifiers(profile.vehicleUpgrades.motorcycle, 'motorcycle');
  const boardMods = computeVehiclePhysicsModifiers(profile.vehicleUpgrades.hoverboard, 'hoverboard');
  assert.equal(birdMods.poster.style, 'talisman');
  assert.equal(motoMods.poster.style, 'number-plate');
  assert.equal(boardMods.poster.style, 'deck-art');
  assert.notEqual(birdMods.kit.name, motoMods.kit.name);
});
