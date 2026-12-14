import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CASH_TIP_VALUE,
  VAULT_CASH_VALUE,
  applyPickupKindToState,
  computeActivePickupModifiers,
  consumeBubbleWrapShield,
  createDeliveryPickupsForContract,
  getActivePickupBadges,
  stepDeliveryPickups,
} from './deliveryPickups';
import { generateDispatchBoard } from './deliveryMode';

test('Delivery pickups spawn sparsely across roads, sky fuel lanes, rare legendaries, hazards, and hidden vaults', () => {
  const board = generateDispatchBoard(2026);
  const run = createDeliveryPickupsForContract(board[0]);

  const skyFuels = run.entities.filter((e) => e.kind === 'sky_fuel');
  const legendaries = run.entities.filter((e) => e.category === 'legendary');
  const vaults = run.entities.filter((e) => e.kind === 'sunburst_vault');
  const goodOrbs = run.entities.filter((e) => e.category === 'good');
  const badOrbs = run.entities.filter((e) => e.category === 'bad');

  assert.ok(skyFuels.length >= 10 && skyFuels.length <= 16, `Expected sparse 10..16 Sky Fuel canisters, got ${skyFuels.length}`);
  assert.equal(legendaries.length, 2, 'Expected 2 rare legendary pickups');
  assert.equal(vaults.length, 2, 'Expected 2 hidden Sunburst Vault Drops');
  assert.ok(goodOrbs.length >= 16 && goodOrbs.length <= 42, `Expected sparser tactical good pickups, got ${goodOrbs.length}`);
  assert.ok(badOrbs.length >= 2, 'Expected avoidable hazard orbs');
});

test('Good pickups: Nitro refills boost/battery/fuel, Bubble-Wrap absorbs 0% damage once, and Magnet Pulse pulls nearby orbs', () => {
  const board = generateDispatchBoard(2026);
  const run = createDeliveryPickupsForContract(board[0]);

  // 1. Nitro Cell refills boost/battery + plane fuel
  const nitroEvt = applyPickupKindToState(run, 'nitro_cell');
  assert.equal(nitroEvt.boostBatteryDelta, 25);
  assert.equal(nitroEvt.planeFuelDelta, 35);
  assert.ok(computeActivePickupModifiers(run).speedMultiplier > 1.1);

  // 2. Bubble-Wrap Shield absorbs next collision cleanly and consumes itself
  applyPickupKindToState(run, 'bubble_wrap');
  assert.equal(run.bubbleWrapActive, true);
  assert.equal(consumeBubbleWrapShield(run), true);
  assert.equal(run.bubbleWrapActive, false);
  assert.equal(consumeBubbleWrapShield(run), false);
  assert.equal(run.shieldAbsorbedCount, 1);

  // 3. Magnet Pulse (8s) pulls a nearby Cash Tip toward the player and collects it
  const tip = run.entities.find((e) => e.kind === 'cash_tip');
  assert.ok(tip, 'Cash tip should exist');
  const startX = tip.x;
  const playerX = startX + 14;
  const playerY = tip.y;
  const playerZ = tip.z;
  applyPickupKindToState(run, 'magnet_pulse');
  assert.equal(computeActivePickupModifiers(run).magnetActive, true);

  let collected = false;
  for (let i = 0; i < 20; i += 1) {
    const evts = stepDeliveryPickups(run, playerX, playerY, playerZ, 0.1, false);
    if (evts.some((e) => e.entityId === tip.id)) {
      collected = true;
      break;
    }
  }
  assert.equal(collected, true, 'Magnet Pulse must pull nearby Cash Tip into player');
  assert.ok(run.bonusCashTips >= CASH_TIP_VALUE);
});

test('Legendary pickups: 10s Apex Overdrive grants obstacle immunity + high speed; 10s Low-G drops gravity to near-zero', () => {
  const board = generateDispatchBoard(2026);
  const run = createDeliveryPickupsForContract(board[0]);

  // First afflict Glitch Orb, then pick up Apex Overdrive -> clears debuffs + 10s immunity & 1.42x speed
  applyPickupKindToState(run, 'glitch_orb');
  assert.equal(computeActivePickupModifiers(run).invertControls, true);

  applyPickupKindToState(run, 'apex_overdrive');
  const apexMods = computeActivePickupModifiers(run);
  assert.equal(apexMods.apexActive, true);
  assert.equal(apexMods.obstacleImmune, true);
  assert.equal(apexMods.invertControls, false, 'Apex Overdrive clears bad debuffs');
  assert.ok(apexMods.speedMultiplier >= 1.4);

  // Bad pickup triggered while Apex is active has zero effect
  applyPickupKindToState(run, 'emp_shock');
  assert.equal(computeActivePickupModifiers(run).boostDisabled, false);

  // Low-G Thruster (10s) drops gravity to 0.18x and warns in final 2.5s
  applyPickupKindToState(run, 'low_g_thruster');
  const lowGMods = computeActivePickupModifiers(run);
  assert.equal(lowGMods.lowGActive, true);
  assert.ok(lowGMods.gravityScale <= 0.2);
  assert.equal(lowGMods.lowGWarning, false);

  stepDeliveryPickups(run, 9999, 50, 9999, 8.2, false);
  const lateLowG = computeActivePickupModifiers(run);
  assert.equal(lateLowG.lowGActive, true);
  assert.equal(lateLowG.lowGWarning, true);
});

test('All Bad pickups (EMP, Glitch, Ice Tires, Hyper-Torque, Smoke) apply non-lethal debuffs & Rare Vault awards +1 Sunburst Seal', () => {
  const board = generateDispatchBoard(2026);
  const run = createDeliveryPickupsForContract(board[0]);

  applyPickupKindToState(run, 'emp_shock');
  let mods = computeActivePickupModifiers(run);
  assert.equal(mods.boostDisabled, true);
  assert.ok(mods.speedMultiplier < 0.65);

  applyPickupKindToState(run, 'glitch_orb');
  applyPickupKindToState(run, 'ice_tires');
  applyPickupKindToState(run, 'smoke_canister');
  mods = computeActivePickupModifiers(run);
  assert.equal(mods.invertControls, true);
  assert.ok(mods.gripScale < 0.25);
  assert.ok(mods.smokeAlpha > 0.9);

  applyPickupKindToState(run, 'hyper_torque');
  mods = computeActivePickupModifiers(run);
  assert.equal(mods.forceMaxSurge, true);
  assert.ok(mods.turnRateScale < 0.7);

  const badges = getActivePickupBadges(run);
  assert.ok(badges.length >= 4);

  // Hidden Sunburst Vault Drop awards rare S-Rank currency (+1 Seal) & +$150 Cash
  const vaultEvt = applyPickupKindToState(run, 'sunburst_vault');
  assert.equal(vaultEvt.sealDelta, 1);
  assert.equal(vaultEvt.cashDelta, VAULT_CASH_VALUE);
  assert.equal(run.vaultSealsFound, 1);
  assert.equal(run.bonusCashTips, VAULT_CASH_VALUE);
});
