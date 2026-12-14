import {
  DELIVERY_WORLD_Y_OFFSET,
  getDeliveryCottages,
  getDeliveryRoads,
  sampleGladeMeshSurfaceY,
} from '../world/deliveryInfrastructure';
import type { DeliveryContract } from './deliveryMode';

// ---------------------------------------------------------------------------
// Skyline Courier — Task 6 Complete Pickups Ecosystem (Pure Deterministic Logic)
//  * Good (Common & Tactical):
//      - nitro_cell: +25% boost/battery / +35% plane fuel + acceleration burst
//      - bubble_wrap: 0% damage on next collision or hard landing
//      - magnet_pulse: 8s attraction of nearby Cash Tips, Nitro, Sky Fuel & Good orbs
//      - cash_tip: +$45 instant courier tip orb (pulled by Magnet Pulse)
//      - sky_fuel: +45% Plane/Spirit Bird Aviation Fuel (+ short Fuel Surge), also refills drone/ground turbo
//  * Legendary (Very Rare & Powerful):
//      - apex_overdrive (10s): Obstacle-immune phase + 1.42x ultra-high speed
//      - low_g_thruster (10s): Near-zero gravity (0.18x) + full air-control + boost steering
//  * Bad (Avoidable Hazard Orbs — Zero Permadeath):
//      - emp_shock (3.5s): Stalls speed (0.55x) & disables boost/turbo
//      - glitch_orb (5s): Inverts left/right steering & aerial up/down pitch
//      - ice_tires (5s): Removes tire grip for wild sliding
//      - hyper_torque (5s): Forces uncontrollable max surge speed with wide turns
//      - smoke_canister (5s): Covers center of viewport with smoke/mud (navigate via edges & minimap)
//  * Rare Off-Route Exploration:
//      - sunburst_vault: Hidden off-route treasure crate awarding +1 Sunburst Seal + $150 Cash
// ---------------------------------------------------------------------------

export type PickupCategory = 'good' | 'legendary' | 'bad' | 'vault';

export type PickupKind =
  | 'nitro_cell'
  | 'bubble_wrap'
  | 'magnet_pulse'
  | 'cash_tip'
  | 'sky_fuel'
  | 'apex_overdrive'
  | 'low_g_thruster'
  | 'emp_shock'
  | 'glitch_orb'
  | 'ice_tires'
  | 'hyper_torque'
  | 'smoke_canister'
  | 'sunburst_vault';

export interface PickupSpec {
  readonly kind: PickupKind;
  readonly category: PickupCategory;
  readonly label: string;
  readonly shortLabel: string;
  readonly bannerDetail: string;
  readonly durationSec: number;
  readonly colorHex: string;
  readonly colorNum: number;
  readonly respawnSec: number;
  readonly magnetizable: boolean;
}

export const PICKUP_SPECS: Readonly<Record<PickupKind, PickupSpec>> = {
  nitro_cell: {
    kind: 'nitro_cell',
    category: 'good',
    label: 'Nitro Cell',
    shortLabel: 'Nitro',
    bannerDetail: '+25% Boost / Battery · Speed Surge',
    durationSec: 2.2,
    colorHex: '#10c7e8',
    colorNum: 0x10c7e8,
    respawnSec: 22,
    magnetizable: true,
  },
  bubble_wrap: {
    kind: 'bubble_wrap',
    category: 'good',
    label: 'Bubble-Wrap Shield',
    shortLabel: 'Shield',
    bannerDetail: 'Next Impact Deals 0% Cargo Damage',
    durationSec: 0,
    colorHex: '#22c997',
    colorNum: 0x22c997,
    respawnSec: 60,
    magnetizable: true,
  },
  magnet_pulse: {
    kind: 'magnet_pulse',
    category: 'good',
    label: 'Magnet Pulse',
    shortLabel: 'Magnet',
    bannerDetail: '8s Tip & Orb Magnetic Pull',
    durationSec: 8.0,
    colorHex: '#f43f72',
    colorNum: 0xf43f72,
    respawnSec: 64,
    magnetizable: true,
  },
  cash_tip: {
    kind: 'cash_tip',
    category: 'good',
    label: 'Courier Tip',
    shortLabel: '+$45',
    bannerDetail: '+$45 Bonus Tip',
    durationSec: 0,
    colorHex: '#f5b027',
    colorNum: 0xf5b027,
    respawnSec: 68,
    magnetizable: true,
  },
  sky_fuel: {
    kind: 'sky_fuel',
    category: 'good',
    label: 'Sky Fuel Canister',
    shortLabel: 'Fuel +45%',
    bannerDetail: '+45% Aviation Fuel · Surge',
    durationSec: 2.4,
    colorHex: '#ff9e1b',
    colorNum: 0xff9e1b,
    respawnSec: 46,
    magnetizable: true,
  },
  apex_overdrive: {
    kind: 'apex_overdrive',
    category: 'legendary',
    label: 'Apex Overdrive',
    shortLabel: 'APEX 10s',
    bannerDetail: '10s Obstacle-Immune Ultra Speed!',
    durationSec: 10.0,
    colorHex: '#ffca28',
    colorNum: 0xffca28,
    respawnSec: 0,
    magnetizable: false,
  },
  low_g_thruster: {
    kind: 'low_g_thruster',
    category: 'legendary',
    label: 'Low-G Thruster',
    shortLabel: 'LOW-G 10s',
    bannerDetail: '10s Near-Zero Gravity + Full Air Control!',
    durationSec: 10.0,
    colorHex: '#9b6bff',
    colorNum: 0x9b6bff,
    respawnSec: 0,
    magnetizable: false,
  },
  emp_shock: {
    kind: 'emp_shock',
    category: 'bad',
    label: 'EMP Shock',
    shortLabel: 'EMP Stall',
    bannerDetail: 'Slowed · Boost Disabled (3.5s)',
    durationSec: 3.5,
    colorHex: '#e1493e',
    colorNum: 0xe1493e,
    respawnSec: 48,
    magnetizable: false,
  },
  glitch_orb: {
    kind: 'glitch_orb',
    category: 'bad',
    label: 'Glitch Orb',
    shortLabel: 'INVERTED',
    bannerDetail: 'Controls Inverted for 5s!',
    durationSec: 5.0,
    colorHex: '#d938c7',
    colorNum: 0xd938c7,
    respawnSec: 48,
    magnetizable: false,
  },
  ice_tires: {
    kind: 'ice_tires',
    category: 'bad',
    label: 'Ice Tires',
    shortLabel: 'ICE SLIDE',
    bannerDetail: 'Zero Tire Grip · Drift Wildly (5s)',
    durationSec: 5.0,
    colorHex: '#56c2ff',
    colorNum: 0x56c2ff,
    respawnSec: 48,
    magnetizable: false,
  },
  hyper_torque: {
    kind: 'hyper_torque',
    category: 'bad',
    label: 'Hyper-Torque',
    shortLabel: 'OVER-TORQUE',
    bannerDetail: 'Uncontrollable Max Surge · Wide Turns (5s)',
    durationSec: 5.0,
    colorHex: '#ff642e',
    colorNum: 0xff642e,
    respawnSec: 48,
    magnetizable: false,
  },
  smoke_canister: {
    kind: 'smoke_canister',
    category: 'bad',
    label: 'Smoke Canister',
    shortLabel: 'SMOKE',
    bannerDetail: 'Center Vision Blocked · Use Edges & Minimap!',
    durationSec: 5.0,
    colorHex: '#636c77',
    colorNum: 0x636c77,
    respawnSec: 48,
    magnetizable: false,
  },
  sunburst_vault: {
    kind: 'sunburst_vault',
    category: 'vault',
    label: 'Sunburst Vault Drop',
    shortLabel: '+1 ★ Seal',
    bannerDetail: 'Rare Cache · +1 Sunburst Seal & +$150!',
    durationSec: 0,
    colorHex: '#ffd147',
    colorNum: 0xffd147,
    respawnSec: 0,
    magnetizable: false,
  },
};

export interface WorldPickupEntity {
  readonly id: string;
  readonly kind: PickupKind;
  readonly category: PickupCategory;
  readonly baseX: number;
  readonly baseY: number;
  readonly baseZ: number;
  /** Current world coordinates (moves toward player during Magnet Pulse). */
  x: number;
  y: number;
  z: number;
  readonly isAerial: boolean;
  readonly radius: number;
  readonly phase: number;
  collected: boolean;
  respawnTimer: number;
}

export interface ActivePickupTimers {
  nitroSurge: number;
  magnetPulse: number;
  apexOverdrive: number;
  lowGThruster: number;
  empShock: number;
  glitchOrb: number;
  iceTires: number;
  hyperTorque: number;
  smokeCanister: number;
}

export interface ActivePickupHudBadge {
  readonly kind: PickupKind;
  readonly label: string;
  readonly remainingSec: number;
  readonly durationSec: number;
  readonly category: PickupCategory;
  readonly colorHex: string;
}

export interface DeliveryPickupRunState {
  readonly entities: WorldPickupEntity[];
  bubbleWrapActive: boolean;
  timers: ActivePickupTimers;
  bonusCashTips: number;
  vaultSealsFound: number;
  goodCollectedCount: number;
  legendaryCollectedCount: number;
  badTriggeredCount: number;
  shieldAbsorbedCount: number;
}

export interface PickupCollectionEvent {
  readonly entityId: string;
  readonly kind: PickupKind;
  readonly category: PickupCategory;
  readonly label: string;
  readonly detail: string;
  readonly cashDelta: number;
  readonly sealDelta: number;
  readonly boostBatteryDelta: number;
  readonly planeFuelDelta: number;
}

export interface ActivePickupModifiers {
  readonly speedMultiplier: number;
  readonly gravityScale: number;
  readonly gripScale: number;
  readonly turnRateScale: number;
  readonly invertControls: boolean;
  readonly boostDisabled: boolean;
  readonly obstacleImmune: boolean;
  readonly forceMaxSurge: boolean;
  readonly smokeAlpha: number;
  readonly lowGActive: boolean;
  readonly lowGWarning: boolean;
  readonly apexActive: boolean;
  readonly magnetActive: boolean;
  readonly bubbleWrapActive: boolean;
}

export const MAGNET_PULL_RADIUS = 29;
export const CASH_TIP_VALUE = 45;
export const VAULT_CASH_VALUE = 150;

function seededRng(seed: number): () => number {
  let s = (seed >>> 0) || 1337;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isNearAnyCottageCenter(x: number, z: number, minDist: number): boolean {
  const cottages = getDeliveryCottages();
  const minSq = minDist * minDist;
  for (let i = 0; i < cottages.length; i += 1) {
    const c = cottages[i];
    const d1 = (x - c.x) * (x - c.x) + (z - c.z) * (z - c.z);
    const d2 =
      (x - c.dropZone.x) * (x - c.dropZone.x) + (z - c.dropZone.z) * (z - c.dropZone.z);
    if (d1 < minSq || d2 < minSq) return true;
  }
  return false;
}

function createEmptyTimers(): ActivePickupTimers {
  return {
    nitroSurge: 0,
    magnetPulse: 0,
    apexOverdrive: 0,
    lowGThruster: 0,
    empShock: 0,
    glitchOrb: 0,
    iceTires: 0,
    hyperTorque: 0,
    smokeCanister: 0,
  };
}

/**
 * Deterministically generates the complete world pickup layout for a Delivery Contract:
 *  - Tactical Good orbs (Nitro Cells, Bubble-Wrap Shields, Magnet Pulses, Cash Tips) along roads & alleys
 *  - 22 Aerial & Roadside Sky Fuel Canisters so Plane & Spirit Bird can stay fast across every valley route
 *  - 3 Rare Legendary pickups (Apex Overdrive & Low-G Thruster) on exciting lines
 *  - Avoidable Bad Hazard Orbs (EMP Shock, Glitch Orb, Ice Tires, Hyper-Torque, Smoke Canister) offset slightly off centerlines
 *  - 3 Hidden off-route Sunburst Vault Drops granting bonus S-Rank Sunburst Seals
 */
export function createDeliveryPickupsForContract(
  contract: Pick<DeliveryContract, 'seed' | 'stops'>,
  proceduralMap?: {
    readonly roads: readonly { readonly waypoints: readonly { readonly x: number; readonly z: number }[] }[];
    readonly ramps: readonly { readonly x: number; readonly z: number; readonly topY: number }[];
    readonly skyIslands: readonly { readonly x: number; readonly y: number; readonly z: number }[];
    readonly morphGates: readonly { readonly kind: 'air-ring' | 'water-arch'; readonly x: number; readonly y: number; readonly z: number }[];
    readonly groundHeightAt: (x: number, z: number, refY?: number) => number;
  } | null,
): DeliveryPickupRunState {
  const rng = seededRng(contract.seed * 31 + 97);
  const entities: WorldPickupEntity[] = [];
  let seq = 0;

  const pushPickup = (
    kind: PickupKind,
    x: number,
    y: number,
    z: number,
    isAerial: boolean,
    radius = 3.2,
  ) => {
    const spec = PICKUP_SPECS[kind];
    entities.push({
      id: `pk_${contract.seed}_${seq++}_${kind}`,
      kind,
      category: spec.category,
      baseX: x,
      baseY: y,
      baseZ: z,
      x,
      y,
      z,
      isAerial,
      radius,
      phase: rng() * Math.PI * 2,
      collected: false,
      respawnTimer: 0,
    });
  };

  if (proceduralMap) {
    const goodPool: PickupKind[] = ['sky_fuel', 'nitro_cell', 'cash_tip', 'bubble_wrap', 'magnet_pulse'];
    // Sparse, meaningful pickups along procedural roads (stride 8 — genuinely rare!)
    for (let r = 0; r < proceduralMap.roads.length; r += 1) {
      const pts = proceduralMap.roads[r].waypoints;
      for (let i = 4; i < pts.length - 2; i += 8) {
        if (rng() > 0.62) continue;
        const pt = pts[i];
        const gy = Math.max(0.6, proceduralMap.groundHeightAt(pt.x, pt.z));
        pushPickup(goodPool[(i + r) % goodPool.length], pt.x, gy + 1.35, pt.z, false, 3.2);
      }
    }
    // Only ~40% of Air Rings & Underwater Arches hold a rare boost orb
    for (let g = 0; g < proceduralMap.morphGates.length; g += 2) {
      if (g > 0 && rng() > 0.72) continue;
      const gate = proceduralMap.morphGates[g];
      if (gate.kind === 'air-ring') {
        pushPickup('sky_fuel', gate.x, gate.y, gate.z, true, 4.3);
      } else {
        pushPickup('nitro_cell', gate.x, gate.y + 0.4, gate.z, false, 4.0);
      }
    }
    // At most 1 rare Legendary OR 1 hidden Sunburst Vault on distant satellite Sky Islands
    if (proceduralMap.skyIslands.length >= 2) {
      const sat = proceduralMap.skyIslands[1];
      const rareKind: PickupKind = rng() < 0.5 ? 'apex_overdrive' : 'low_g_thruster';
      pushPickup(rareKind, sat.x, sat.y + 2.0, sat.z, true, 4.0);
    }
    if (proceduralMap.skyIslands.length >= 3 && rng() < 0.7) {
      const sat2 = proceduralMap.skyIslands[2];
      pushPickup('sunburst_vault', sat2.x, sat2.y + 2.0, sat2.z, true, 4.2);
    }
    return {
      entities,
      bubbleWrapActive: false,
      timers: createEmptyTimers(),
      bonusCashTips: 0,
      vaultSealsFound: 0,
      goodCollectedCount: 0,
      legendaryCollectedCount: 0,
      badTriggeredCount: 0,
      shieldAbsorbedCount: 0,
    };
  }

  const roads = getDeliveryRoads();

  // 1. Sparse Road-aligned Good Pickups, Cash Tips, and Avoidable Bad Orbs (~55-60% fewer!)
  const goodCycle: PickupKind[] = ['nitro_cell', 'cash_tip', 'bubble_wrap', 'magnet_pulse', 'cash_tip'];
  const badCycle: PickupKind[] = ['emp_shock', 'glitch_orb', 'ice_tires', 'hyper_torque', 'smoke_canister'];
  let goodIdx = 0;
  let badIdx = 0;

  for (let r = 0; r < roads.length; r += 1) {
    const road = roads[r];
    if (road.samples.length < 6) continue;
    const stride = road.type === 'tight-alley' ? 10 : 12;
    for (let i = 4; i < road.samples.length - 3; i += stride) {
      const pt = road.samples[i];
      const next = road.samples[Math.min(road.samples.length - 1, i + 1)];
      if (isNearAnyCottageCenter(pt.x, pt.z, 19)) continue;

      const tx = next.x - pt.x;
      const tz = next.z - pt.z;
      const tLen = Math.hypot(tx, tz) || 1;
      const nx = -tz / tLen;
      const nz = tx / tLen;

      const roll = rng();
      if (roll < 0.62) {
        const kind = goodCycle[goodIdx % goodCycle.length];
        goodIdx += 1;
        const offset = (rng() - 0.5) * Math.min(2.4, road.width * 0.26);
        const px = pt.x + nx * offset;
        const pz = pt.z + nz * offset;
        const py = Math.max(0.2, sampleGladeMeshSurfaceY(px, pz) + DELIVERY_WORLD_Y_OFFSET) + 1.45;
        pushPickup(kind, px, py, pz, false, kind === 'cash_tip' ? 3.0 : 3.2);
      } else if (road.type !== 'tight-alley' && roll < 0.84) {
        const kind = badCycle[badIdx % badCycle.length];
        badIdx += 1;
        const side = badIdx % 2 === 0 ? 1 : -1;
        const offset = side * Math.min(3.4, road.width * 0.34);
        const px = pt.x + nx * offset;
        const pz = pt.z + nz * offset;
        const py = Math.max(0.2, sampleGladeMeshSurfaceY(px, pz) + DELIVERY_WORLD_Y_OFFSET) + 1.5;
        pushPickup(kind, px, py, pz, false, 2.55);
      }
    }
  }

  // 2. Scarce Sky Fuel Canisters across valley flight lanes (10 well-spaced stations + 2 roadside)
  const skyFuelCoords: ReadonlyArray<readonly [number, number, number]> = [
    [-162, 124, 11],
    [-48, 130, 12],
    [78, 122, 11],
    [176, 18, 12],
    [138, -74, 10],
    [22, -120, 10],
    [-112, -112, 12],
    [-168, -42, 10],
    [-34, 24, 11],
    [72, -32, 10],
  ];
  for (let i = 0; i < skyFuelCoords.length; i += 1) {
    const [fx, fz, agl] = skyFuelCoords[i];
    const groundY = Math.max(0, sampleGladeMeshSurfaceY(fx, fz) + DELIVERY_WORLD_Y_OFFSET);
    pushPickup('sky_fuel', fx, groundY + agl, fz, true, 5.2);
  }

  let lowFuelCount = 0;
  for (let r = 0; r < roads.length && lowFuelCount < 2; r += 2) {
    const road = roads[r];
    if (road.type !== 'cobblestone' || road.samples.length < 8) continue;
    const mid = road.samples[Math.floor(road.samples.length * 0.5)];
    if (isNearAnyCottageCenter(mid.x, mid.z, 20)) continue;
    const groundY = Math.max(0, sampleGladeMeshSurfaceY(mid.x, mid.z) + DELIVERY_WORLD_Y_OFFSET);
    pushPickup('sky_fuel', mid.x, groundY + 4.2, mid.z, true, 4.8);
    lowFuelCount += 1;
  }

  // 3. Very Rare Legendary Pickups (2 across the entire valley!)
  const legendarySpots: ReadonlyArray<readonly [number, number, PickupKind, number]> = [
    [-76, 62, 'apex_overdrive', 2.2],
    [88, 56, 'low_g_thruster', 2.2],
  ];
  for (let i = 0; i < legendarySpots.length; i += 1) {
    const [lx, lz, kind, h] = legendarySpots[i];
    const groundY = Math.max(0.2, sampleGladeMeshSurfaceY(lx, lz) + DELIVERY_WORLD_Y_OFFSET);
    pushPickup(kind, lx, groundY + h, lz, false, 4.0);
  }

  // 4. Hidden Off-Route Sunburst Vault Drops (2 secret distant vistas)
  const vaultSpots: ReadonlyArray<readonly [number, number]> = [
    [-212, 162], // High northern maple terrace
    [224, -128], // Sunlit eastern birch ridge
  ];
  for (let i = 0; i < vaultSpots.length; i += 1) {
    const [vx, vz] = vaultSpots[i];
    const groundY = Math.max(0.2, sampleGladeMeshSurfaceY(vx, vz) + DELIVERY_WORLD_Y_OFFSET);
    pushPickup('sunburst_vault', vx, groundY + 1.7, vz, false, 4.6);
  }

  return {
    entities,
    bubbleWrapActive: false,
    timers: createEmptyTimers(),
    bonusCashTips: 0,
    vaultSealsFound: 0,
    goodCollectedCount: 0,
    legendaryCollectedCount: 0,
    badTriggeredCount: 0,
    shieldAbsorbedCount: 0,
  };
}

/**
 * Applies a pickup kind directly to run state (used both by collision detection and deterministic test hooks).
 */
export function applyPickupKindToState(
  state: DeliveryPickupRunState,
  kind: PickupKind,
  entityId = `direct_${kind}`,
): PickupCollectionEvent {
  const spec = PICKUP_SPECS[kind];
  let cashDelta = 0;
  let sealDelta = 0;
  let boostBatteryDelta = 0;
  let planeFuelDelta = 0;

  switch (kind) {
    case 'nitro_cell':
      state.timers.nitroSurge = Math.max(state.timers.nitroSurge, spec.durationSec);
      boostBatteryDelta = 25;
      planeFuelDelta = 35;
      state.goodCollectedCount += 1;
      break;
    case 'bubble_wrap':
      state.bubbleWrapActive = true;
      state.goodCollectedCount += 1;
      break;
    case 'magnet_pulse':
      state.timers.magnetPulse = Math.max(state.timers.magnetPulse, spec.durationSec);
      state.goodCollectedCount += 1;
      break;
    case 'cash_tip':
      cashDelta = CASH_TIP_VALUE;
      state.bonusCashTips += CASH_TIP_VALUE;
      state.goodCollectedCount += 1;
      break;
    case 'sky_fuel':
      state.timers.nitroSurge = Math.max(state.timers.nitroSurge, 1.8);
      boostBatteryDelta = 30;
      planeFuelDelta = 45;
      state.goodCollectedCount += 1;
      break;
    case 'apex_overdrive':
      state.timers.apexOverdrive = Math.max(state.timers.apexOverdrive, spec.durationSec);
      // Legendary Apex Overdrive clears active bad debuffs cleanly
      state.timers.empShock = 0;
      state.timers.glitchOrb = 0;
      state.timers.iceTires = 0;
      state.timers.hyperTorque = 0;
      state.timers.smokeCanister = 0;
      boostBatteryDelta = 35;
      planeFuelDelta = 40;
      state.legendaryCollectedCount += 1;
      break;
    case 'low_g_thruster':
      state.timers.lowGThruster = Math.max(state.timers.lowGThruster, spec.durationSec);
      boostBatteryDelta = 30;
      planeFuelDelta = 35;
      state.legendaryCollectedCount += 1;
      break;
    case 'emp_shock':
      if (state.timers.apexOverdrive <= 0) {
        state.timers.empShock = Math.max(state.timers.empShock, spec.durationSec);
        state.timers.nitroSurge = 0;
        state.badTriggeredCount += 1;
      }
      break;
    case 'glitch_orb':
      if (state.timers.apexOverdrive <= 0) {
        state.timers.glitchOrb = Math.max(state.timers.glitchOrb, spec.durationSec);
        state.badTriggeredCount += 1;
      }
      break;
    case 'ice_tires':
      if (state.timers.apexOverdrive <= 0) {
        state.timers.iceTires = Math.max(state.timers.iceTires, spec.durationSec);
        state.badTriggeredCount += 1;
      }
      break;
    case 'hyper_torque':
      if (state.timers.apexOverdrive <= 0) {
        state.timers.hyperTorque = Math.max(state.timers.hyperTorque, spec.durationSec);
        state.badTriggeredCount += 1;
      }
      break;
    case 'smoke_canister':
      if (state.timers.apexOverdrive <= 0) {
        state.timers.smokeCanister = Math.max(state.timers.smokeCanister, spec.durationSec);
        state.badTriggeredCount += 1;
      }
      break;
    case 'sunburst_vault':
      cashDelta = VAULT_CASH_VALUE;
      sealDelta = 1;
      state.bonusCashTips += VAULT_CASH_VALUE;
      state.vaultSealsFound += 1;
      break;
  }

  return {
    entityId,
    kind,
    category: spec.category,
    label: spec.label,
    detail: spec.bannerDetail,
    cashDelta,
    sealDelta,
    boostBatteryDelta,
    planeFuelDelta,
  };
}

/**
 * Consumes the Bubble-Wrap Shield if active so the next collision or rough landing deals 0% cargo damage.
 */
export function consumeBubbleWrapShield(state: DeliveryPickupRunState): boolean {
  if (!state.bubbleWrapActive) return false;
  state.bubbleWrapActive = false;
  state.shieldAbsorbedCount += 1;
  return true;
}

/**
 * Steps active pickup timers, respawns, Magnet Pulse attraction, and 3D pickup collection checks.
 */
export function stepDeliveryPickups(
  state: DeliveryPickupRunState,
  playerX: number,
  playerY: number,
  playerZ: number,
  dt: number,
  isAerialVehicle: boolean,
): PickupCollectionEvent[] {
  const events: PickupCollectionEvent[] = [];
  if (dt <= 0) return events;

  // 1. Decay all active effect timers
  const t = state.timers;
  t.nitroSurge = Math.max(0, t.nitroSurge - dt);
  t.magnetPulse = Math.max(0, t.magnetPulse - dt);
  t.apexOverdrive = Math.max(0, t.apexOverdrive - dt);
  t.lowGThruster = Math.max(0, t.lowGThruster - dt);
  t.empShock = Math.max(0, t.empShock - dt);
  t.glitchOrb = Math.max(0, t.glitchOrb - dt);
  t.iceTires = Math.max(0, t.iceTires - dt);
  t.hyperTorque = Math.max(0, t.hyperTorque - dt);
  t.smokeCanister = Math.max(0, t.smokeCanister - dt);

  const magnetActive = t.magnetPulse > 0;
  const magnetRadiusSq = MAGNET_PULL_RADIUS * MAGNET_PULL_RADIUS;

  // 2. Step world pickup entities (respawn, magnet pull, collect)
  for (let i = 0; i < state.entities.length; i += 1) {
    const e = state.entities[i];
    if (e.collected) {
      if (e.respawnTimer > 0) {
        e.respawnTimer = Math.max(0, e.respawnTimer - dt);
        if (e.respawnTimer === 0) {
          e.collected = false;
          e.x = e.baseX;
          e.y = e.baseY;
          e.z = e.baseZ;
        }
      }
      continue;
    }

    const dx = playerX - e.x;
    const dy = playerY - e.y;
    const dz = playerZ - e.z;
    const distSq = dx * dx + dy * dy + dz * dz;

    // Magnet Pulse pulls nearby Cash Tips, Nitro/Fuel Orbs, and Good pickups smoothly to the vehicle
    if (magnetActive && PICKUP_SPECS[e.kind].magnetizable && distSq < magnetRadiusSq && distSq > 0.04) {
      const dist = Math.sqrt(distSq);
      const pullSpeed = 24 + (1 - dist / MAGNET_PULL_RADIUS) * 26;
      const step = Math.min(dist, pullSpeed * dt);
      e.x += (dx / dist) * step;
      e.y += (dy / dist) * step;
      e.z += (dz / dist) * step;
    } else if (!magnetActive && (e.x !== e.baseX || e.z !== e.baseZ)) {
      // Gently drift uncollected magnetized orbs back to home anchor when Magnet expires
      const settle = Math.min(1, dt * 3.2);
      e.x += (e.baseX - e.x) * settle;
      e.y += (e.baseY - e.y) * settle;
      e.z += (e.baseZ - e.z) * settle;
    }

    // Collection check (generous horizontal + vertical envelope for smooth high-speed feel)
    const cx = playerX - e.x;
    const cy = playerY - e.y;
    const cz = playerZ - e.z;
    const horizDistSq = cx * cx + cz * cz;
    const collectR = e.radius + (isAerialVehicle ? 1.4 : 0.7);
    const maxVertDelta = e.isAerial || isAerialVehicle ? collectR * 1.15 : 3.4;

    if (horizDistSq <= collectR * collectR && Math.abs(cy) <= maxVertDelta) {
      e.collected = true;
      e.respawnTimer = PICKUP_SPECS[e.kind].respawnSec;
      // Bad orbs simply shatter harmlessly if Apex Overdrive is active!
      if (e.category === 'bad' && state.timers.apexOverdrive > 0) {
        continue;
      }
      events.push(applyPickupKindToState(state, e.kind, e.id));
    }
  }

  return events;
}

/**
 * Computes combined real-time vehicle physics & visual modifiers from all active pickups.
 */
export function computeActivePickupModifiers(
  state: DeliveryPickupRunState,
): ActivePickupModifiers {
  const t = state.timers;
  const apexActive = t.apexOverdrive > 0;
  const lowGActive = t.lowGThruster > 0;
  const empActive = !apexActive && t.empShock > 0;
  const glitchActive = !apexActive && t.glitchOrb > 0;
  const iceActive = !apexActive && t.iceTires > 0;
  const hyperActive = !apexActive && t.hyperTorque > 0;
  const smokeActive = !apexActive && t.smokeCanister > 0;

  let speedMultiplier = 1.0;
  if (apexActive) {
    speedMultiplier *= 1.42;
  } else {
    if (t.nitroSurge > 0) speedMultiplier *= 1.18;
    if (lowGActive) speedMultiplier *= 1.16;
    if (hyperActive) speedMultiplier *= 1.32;
    if (empActive) speedMultiplier *= 0.55;
  }

  const gravityScale = lowGActive ? 0.18 : 1.0;
  const gripScale = iceActive ? 0.16 : hyperActive ? 0.58 : 1.0;
  const turnRateScale = hyperActive ? 0.56 : iceActive ? 0.72 : lowGActive ? 1.18 : 1.0;

  // Smooth fade-out in final 0.8s of Smoke Canister
  const smokeAlpha = smokeActive ? Math.min(1, t.smokeCanister / 0.85) : 0;

  return {
    speedMultiplier,
    gravityScale,
    gripScale,
    turnRateScale,
    invertControls: glitchActive,
    boostDisabled: empActive,
    obstacleImmune: apexActive,
    forceMaxSurge: hyperActive,
    smokeAlpha,
    lowGActive,
    lowGWarning: lowGActive && t.lowGThruster <= 2.5,
    apexActive,
    magnetActive: t.magnetPulse > 0,
    bubbleWrapActive: state.bubbleWrapActive,
  };
}

/**
 * Returns active timed pickup/debuff badges ordered with Legendaries first, then Good, then Bad.
 */
export function getActivePickupBadges(
  state: DeliveryPickupRunState,
): ActivePickupHudBadge[] {
  const badges: ActivePickupHudBadge[] = [];
  const entries: ReadonlyArray<readonly [PickupKind, number]> = [
    ['apex_overdrive', state.timers.apexOverdrive],
    ['low_g_thruster', state.timers.lowGThruster],
    ['magnet_pulse', state.timers.magnetPulse],
    ['nitro_cell', state.timers.nitroSurge],
    ['emp_shock', state.timers.empShock],
    ['glitch_orb', state.timers.glitchOrb],
    ['ice_tires', state.timers.iceTires],
    ['hyper_torque', state.timers.hyperTorque],
    ['smoke_canister', state.timers.smokeCanister],
  ];

  for (let i = 0; i < entries.length; i += 1) {
    const [kind, rem] = entries[i];
    if (rem <= 0.05) continue;
    const spec = PICKUP_SPECS[kind];
    badges.push({
      kind,
      label: spec.shortLabel,
      remainingSec: rem,
      durationSec: Math.max(1, spec.durationSec),
      category: spec.category,
      colorHex: spec.colorHex,
    });
  }

  return badges;
}
