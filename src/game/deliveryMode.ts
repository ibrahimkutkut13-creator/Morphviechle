import {
  getDeliveryCottageById,
  getDeliveryCottages,
} from '../world/deliveryInfrastructure';
import type { GladeWeatherId } from '../world/gladeWeather';
import type { VehicleLoadout } from './loadout';
import type { MorphTerrain } from './deliverySettings';
import {
  BIZARRE_BIOMES,
  generateProceduralMorphMap,
  type BizarreBiomeId,
  type ProceduralMorphMap,
} from './proceduralMorphMap';
import {
  createDefaultVehicleUpgradeMap,
  normalizeVehicleUpgradeMap,
  type VehicleUpgradeMap,
} from './courierGarage';

export type OpenWorldTravelMode = 'fly' | 'ride';

// ---------------------------------------------------------------------------
// Skyline Courier — Pure Delivery Mode Core Logic, Economy & Persistence
// Zero Three.js / DOM rendering dependencies; fully deterministic & testable.
// ---------------------------------------------------------------------------

export type CourierVehicleId =
  | 'hoverboard'
  | 'car'
  | 'motorcycle'
  | 'rally'
  | 'drone'
  | 'classic-plane'
  | 'plane'
  | 'watercraft'
  | 'bird';

export type CourierVehicleCategory = 'ground' | 'air';

export type CourierVehicleDomain = 'road' | 'air' | 'offroad' | 'water';

export type CourierFlightRuleClass = 'ground' | 'drone' | 'plane';

export interface CourierVehicleSpec {
  readonly id: CourierVehicleId;
  readonly name: string;
  readonly shortName: string;
  readonly domain: CourierVehicleDomain;
  readonly category: CourierVehicleCategory;
  /** Shared physics rule class (Spirit Bird shares Plane low-altitude & underwater swim rules). */
  readonly flightRuleClass: CourierFlightRuleClass;
  readonly openWorldMode: OpenWorldTravelMode;
  readonly loadoutPatch: Partial<VehicleLoadout>;
  readonly specialty: string;
  /** Preview speed scale (m/s) used for par-time normalization. */
  readonly nominalSpeedMps: number;
  readonly unlockCashCost: number;
  readonly unlockSealCost: number;
  /** All vehicles start unlocked for testing per user brief. */
  readonly unlockedByDefault: boolean;
}

export const COURIER_VEHICLES: readonly CourierVehicleSpec[] = [
  {
    id: 'hoverboard',
    name: 'Aero Hoverboard',
    shortName: 'Hoverboard',
    domain: 'offroad',
    category: 'ground',
    flightRuleClass: 'ground',
    openWorldMode: 'ride',
    loadoutPatch: { rider: 'hoverboard' },
    specialty: 'Off-Road surf · Perfect-landing surge over grass & hills',
    nominalSpeedMps: 27,
    unlockCashCost: 0,
    unlockSealCost: 0,
    unlockedByDefault: true,
  },
  {
    id: 'car',
    name: 'Hypercar',
    shortName: 'Car',
    domain: 'road',
    category: 'ground',
    flightRuleClass: 'ground',
    openWorldMode: 'ride',
    loadoutPatch: { rider: 'scifi-car' },
    specialty: 'Road specialist · Smooth cobble drifting builds turbo boost',
    nominalSpeedMps: 28,
    unlockCashCost: 650,
    unlockSealCost: 0,
    unlockedByDefault: true,
  },
  {
    id: 'motorcycle',
    name: 'Alley Moto',
    shortName: 'Motorcycle',
    domain: 'road',
    category: 'ground',
    flightRuleClass: 'ground',
    openWorldMode: 'ride',
    loadoutPatch: { rider: 'classic-kart' },
    specialty: 'Road specialist · Squeeze tight alleys & wheelie boosts',
    nominalSpeedMps: 27,
    unlockCashCost: 900,
    unlockSealCost: 1,
    unlockedByDefault: true,
  },
  {
    id: 'rally',
    name: 'Classic Rally Car',
    shortName: 'Rally Car',
    domain: 'offroad',
    category: 'ground',
    flightRuleClass: 'ground',
    openWorldMode: 'ride',
    loadoutPatch: { rider: 'classic-kart' },
    specialty: 'Off-Road specialist · Rugged suspension & wild-grass grip',
    nominalSpeedMps: 27,
    unlockCashCost: 800,
    unlockSealCost: 0,
    unlockedByDefault: true,
  },
  {
    id: 'drone',
    name: 'Holo Drone',
    shortName: 'Drone',
    domain: 'air',
    category: 'air',
    flightRuleClass: 'drone',
    openWorldMode: 'fly',
    loadoutPatch: { flyer: 'drone' },
    specialty: 'Air specialist · Wireless charging near powerlines & roofs',
    nominalSpeedMps: 26,
    unlockCashCost: 1100,
    unlockSealCost: 1,
    unlockedByDefault: true,
  },
  {
    id: 'classic-plane',
    name: 'Classic Prop Plane',
    shortName: 'Classic Plane',
    domain: 'air',
    category: 'air',
    flightRuleClass: 'plane',
    openWorldMode: 'fly',
    loadoutPatch: { flyer: 'classic-plane' },
    specialty: 'Air specialist · Original sky-courier prop plane with agile banking',
    nominalSpeedMps: 29,
    unlockCashCost: 1300,
    unlockSealCost: 1,
    unlockedByDefault: true,
  },
  {
    id: 'plane',
    name: 'Sci-Fi Sky Jet',
    shortName: 'Sci-Fi Jet',
    domain: 'air',
    category: 'air',
    flightRuleClass: 'plane',
    openWorldMode: 'fly',
    loadoutPatch: { flyer: 'jet' },
    specialty: 'Air specialist · Blistering forward-swept sci-fi sky jet',
    nominalSpeedMps: 31,
    unlockCashCost: 1500,
    unlockSealCost: 2,
    unlockedByDefault: true,
  },
  {
    id: 'watercraft',
    name: 'Aqua Hydro-Sub',
    shortName: 'Hydro-Sub',
    domain: 'water',
    category: 'air',
    flightRuleClass: 'plane',
    openWorldMode: 'fly',
    loadoutPatch: { flyer: 'watercraft' },
    specialty: 'Water specialist · Hydrofoil jet-sub that skims waves & dives underwater',
    nominalSpeedMps: 30,
    unlockCashCost: 1400,
    unlockSealCost: 1,
    unlockedByDefault: true,
  },
  {
    id: 'bird',
    name: 'Spirit Bird',
    shortName: 'Spirit Bird',
    domain: 'water',
    category: 'air',
    flightRuleClass: 'plane',
    openWorldMode: 'fly',
    loadoutPatch: { flyer: 'spirit' },
    specialty: 'Underwater swimmer · Glides smoothly beneath lakes & rivers',
    nominalSpeedMps: 30,
    unlockCashCost: 1500,
    unlockSealCost: 2,
    unlockedByDefault: true,
  },
] as const;

export const DEFAULT_COURIER_VEHICLE_ID: CourierVehicleId = 'hoverboard';

export function getCourierVehicleSpec(id: CourierVehicleId): CourierVehicleSpec {
  return COURIER_VEHICLES.find((v) => v.id === id) ?? COURIER_VEHICLES[0];
}

export function isCourierVehicleId(value: unknown): value is CourierVehicleId {
  return typeof value === 'string' && COURIER_VEHICLES.some((v) => v.id === value);
}

// ---------------------------------------------------------------------------
// Cargo Archetypes & Weather Labels
// ---------------------------------------------------------------------------

export type CargoTypeId = 'standard' | 'fragile' | 'thermal' | 'heavy' | 'sovereign';

export interface CargoTypeSpec {
  readonly id: CargoTypeId;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
  /** Multiplier applied to raw impact damage. */
  readonly fragility: number;
  /** Multiplier applied to base cash payout. */
  readonly payoutMultiplier: number;
  /** Multiplier applied to par time (< 1 means tighter clock). */
  readonly timeTightness: number;
  readonly accentHex: string;
}

export const CARGO_TYPES: Readonly<Record<CargoTypeId, CargoTypeSpec>> = {
  standard: {
    id: 'standard',
    label: 'Standard Parcel',
    shortLabel: 'Standard',
    description: 'Balanced courier crate with padded foam lining',
    fragility: 1.0,
    payoutMultiplier: 1.0,
    timeTightness: 1.0,
    accentHex: '#2f6f8f',
  },
  fragile: {
    id: 'fragile',
    label: 'Fragile Glassware',
    shortLabel: 'Fragile',
    description: 'Hand-blown lanterns; extra sensitive to hard jolts',
    fragility: 1.55,
    payoutMultiplier: 1.32,
    timeTightness: 1.04,
    accentHex: '#b9523c',
  },
  thermal: {
    id: 'thermal',
    label: 'Thermal Express',
    shortLabel: 'Hot Cargo',
    description: 'Piping-hot hearth bento with a tighter delivery clock',
    fragility: 1.08,
    payoutMultiplier: 1.24,
    timeTightness: 0.88,
    accentHex: '#c8741e',
  },
  heavy: {
    id: 'heavy',
    label: 'Artisan Relic',
    shortLabel: 'Sturdy',
    description: 'Reinforced timber chest that shrugs off light scrapes',
    fragility: 0.72,
    payoutMultiplier: 1.18,
    timeTightness: 1.05,
    accentHex: '#4f6d4a',
  },
  sovereign: {
    id: 'sovereign',
    label: 'Sovereign Charter',
    shortLabel: 'Priority',
    description: 'High-value royal seal demanding speed and pristine care',
    fragility: 1.35,
    payoutMultiplier: 1.52,
    timeTightness: 0.9,
    accentHex: '#8d5b1f',
  },
};

export const DELIVERY_WEATHER_LABELS: Readonly<Record<GladeWeatherId, string>> = {
  sunny: 'Clear Day',
  'sakura-breeze': 'Sakura Breeze',
  'golden-sunset': 'Golden Sunset',
  rain: 'Autumn Rain',
  mist: 'Morning Mist',
};

const CONTRACT_WEATHER_POOL: readonly GladeWeatherId[] = [
  'sunny',
  'sakura-breeze',
  'golden-sunset',
  'rain',
  'mist',
];

// ---------------------------------------------------------------------------
// Deterministic Seeded PRNG (Mulberry32)
// ---------------------------------------------------------------------------

function createRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Delivery Contract & Dispatch Board Generator
// ---------------------------------------------------------------------------

export type ContractTierId = 'local' | 'valley' | 'highland';

export type DeliveryRequirementKind = 'speed' | 'condition' | 'precision' | 'relaxed';

export type PrecisionRequirementFlavor = 'low-bumps' | 'timed-morphs';

export interface DeliveryRequirementSpec {
  readonly kind: DeliveryRequirementKind;
  readonly precisionFlavor?: PrecisionRequirementFlavor;
  /** Short title shown on Dispatch Board, HUD, and Receipt (e.g. "Speed Rush", "Fragile Care"). */
  readonly title: string;
  /** Ultra-compact badge text for Dispatch Board cards (e.g. "Rush · <1:12", "Fragile · ≥90%"). */
  readonly shortBadge: string;
  /** Clear human-readable rule shown on the Receipt Waybill. */
  readonly ruleSummary: string;
  /** Target time in seconds for 'speed' contracts. */
  readonly targetTimeSec?: number;
  /** Minimum cargo integrity % for 'condition' contracts. */
  readonly targetMinCondition?: number;
  /** Maximum bump count allowed for 'precision' ('low-bumps') contracts. */
  readonly maxBumps?: number;
  /** Minimum timed (Perfect/Great) morphs required for 'precision' ('timed-morphs') contracts. */
  readonly minTimedMorphs?: number;
  /** Bonus cash payout awarded when a strict contract requirement is met. */
  readonly bonusCash: number;
  readonly accentHex: string;
}

export interface DeliveryStopSpec {
  readonly cottageId: string;
  readonly name: string;
  readonly district: string;
  readonly terrainDomain?: MorphTerrain;
  readonly x: number;
  readonly z: number;
  readonly worldY: number;
  readonly radius: number;
  /** Road-graph leg distance from previous point to this stop in meters. */
  readonly legDistanceMeters: number;
}

export interface DeliveryContract {
  readonly id: string;
  readonly seed: number;
  /** Dedicated seed used to deterministically reconstruct this contract's bizarre procedural map. */
  readonly worldSeed: number;
  readonly isProceduralRealm: boolean;
  readonly biomeId: BizarreBiomeId;
  readonly realmName: string;
  readonly anomalyLabel: string;
  readonly morphSequence: readonly MorphTerrain[];
  readonly spawnPose?: {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly yaw: number;
  };
  readonly tier: ContractTierId;
  readonly tierLabel: string;
  readonly originId: string;
  readonly originName: string;
  readonly originDistrict: string;
  readonly destinationId: string;
  readonly destinationName: string;
  readonly destinationDistrict: string;
  /** Ordered delivery drop-off stops built across distinct morph terrains. */
  readonly stops: readonly DeliveryStopSpec[];
  /** Ordered stop IDs across all legs. */
  readonly routeCottageIds: readonly string[];
  /** Total multi-leg route distance in meters. */
  readonly routeDistanceMeters: number;
  /** Sum of direct leg distances in meters. */
  readonly directDistanceMeters: number;
  readonly weatherId: GladeWeatherId;
  readonly weatherLabel: string;
  readonly cargoType: CargoTypeId;
  readonly cargoLabel: string;
  /** Per-delivery requirement distinguishing Speed Rush, Fragile Care, Precision, and Open Courier runs. */
  readonly requirement: DeliveryRequirementSpec;
  /** Target par time in seconds for A-grade pace. */
  readonly parTimeSec: number;
  /** Strict time limit in seconds for S-Rank. */
  readonly sRankTimeSec: number;
  /** Minimum cargo condition % for S-Rank. */
  readonly sRankMinCondition: number;
  /** Express Guarantee ("Double or Nothing") strict time limit in seconds. */
  readonly expressTimeLimitSec: number;
  /** Express Guarantee ("Double or Nothing") minimum cargo condition %. */
  readonly expressMinCondition: number;
  /** Base cash payout before speed, condition, requirement, and Express 2× bonuses. */
  readonly basePayout: number;
}

function formatCompactDuration(sec: number): string {
  const sTotal = Math.max(0, Math.round(sec));
  const m = Math.floor(sTotal / 60);
  const s = sTotal % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function buildDeliveryRequirement(
  kind: DeliveryRequirementKind,
  parTimeSec: number,
  basePayout: number,
  seedBits: number,
): DeliveryRequirementSpec {
  if (kind === 'speed') {
    const targetTimeSec = Math.max(22, Math.round(parTimeSec * 0.88));
    const bonusCash = Math.round((basePayout * 0.28) / 10) * 10;
    return {
      kind: 'speed',
      title: 'Speed Rush',
      shortBadge: `Rush · <${formatCompactDuration(targetTimeSec)}`,
      ruleSummary: `Deliver all stops under ${formatCompactDuration(targetTimeSec)}`,
      targetTimeSec,
      bonusCash,
      accentHex: '#e14932',
    };
  }
  if (kind === 'condition') {
    const targetMinCondition = 90;
    const bonusCash = Math.round((basePayout * 0.28) / 10) * 10;
    return {
      kind: 'condition',
      title: 'Fragile Care',
      shortBadge: `Fragile · ≥${targetMinCondition}%`,
      ruleSummary: `Keep parcel integrity at ${targetMinCondition}% or higher`,
      targetMinCondition,
      bonusCash,
      accentHex: '#1f9d68',
    };
  }
  if (kind === 'precision') {
    const flavor: PrecisionRequirementFlavor = (seedBits & 1) === 0 ? 'low-bumps' : 'timed-morphs';
    const bonusCash = Math.round((basePayout * 0.32) / 10) * 10;
    if (flavor === 'low-bumps') {
      const maxBumps = 1;
      return {
        kind: 'precision',
        precisionFlavor: 'low-bumps',
        title: 'Clean Run',
        shortBadge: `No-Bump · ≤${maxBumps} hit`,
        ruleSummary: `Finish the route with at most ${maxBumps} bump`,
        maxBumps,
        bonusCash,
        accentHex: '#b56d07',
      };
    }
    const minTimedMorphs = 2;
    return {
      kind: 'precision',
      precisionFlavor: 'timed-morphs',
      title: 'Morph Mastery',
      shortBadge: `Morph · ${minTimedMorphs}+ timed`,
      ruleSummary: `Land at least ${minTimedMorphs} Perfect or Great timed morphs`,
      minTimedMorphs,
      bonusCash,
      accentHex: '#1a8fa3',
    };
  }
  return {
    kind: 'relaxed',
    title: 'Open Courier',
    shortBadge: 'Open · Any Pace',
    ruleSummary: 'No strict requirement — deliver at your own pace',
    bonusCash: 0,
    accentHex: '#556070',
  };
}

function buildProceduralContract(
  map: ProceduralMorphMap,
  slotIndex: number,
  boardSeed: number,
  tier: ContractTierId,
  tierLabel: string,
  weatherId: GladeWeatherId,
  cargoType: CargoTypeId,
  requirementKind: DeliveryRequirementKind,
): DeliveryContract {
  const cargo = CARGO_TYPES[cargoType];
  const stops: DeliveryStopSpec[] = map.stops.map((s) => ({
    cottageId: s.id,
    name: s.name,
    district: s.district,
    terrainDomain: s.terrainDomain,
    x: s.x,
    z: s.z,
    worldY: s.y,
    radius: s.radius,
    legDistanceMeters: s.legDistanceMeters,
  }));

  const routeDistanceMeters = Math.max(
    180,
    stops.reduce((acc, s) => acc + s.legDistanceMeters, 0),
  );
  const directDistanceMeters = Math.round(routeDistanceMeters * 0.86);
  const finalStop = stops[stops.length - 1];
  const originId = `proc_origin_${map.seed}`;
  const originName = `${map.biome.shortName} Causeway`;

  const stopTransitionBonus = Math.max(0, stops.length - 1) * 5.2;
  const reqTimeMult =
    requirementKind === 'speed' ? 0.92 : requirementKind === 'condition' ? 1.12 : 1.0;
  const rawPar =
    (routeDistanceMeters / 16.5 + 14.0 + stopTransitionBonus) * cargo.timeTightness * reqTimeMult;
  const parTimeSec = Math.max(28, Math.round(rawPar));
  const sRankTimeSec = Math.max(
    20,
    Math.round(parTimeSec * (requirementKind === 'condition' ? 0.92 : 0.84)),
  );
  const sRankMinCondition =
    requirementKind === 'condition'
      ? 92
      : requirementKind === 'speed'
        ? 70
        : cargoType === 'sovereign'
          ? 90
          : 85;
  const expressTimeLimitSec = Math.max(22, Math.round(parTimeSec * 0.9));
  const expressMinCondition =
    requirementKind === 'condition' ? 90 : requirementKind === 'speed' ? 70 : 85;

  const weatherBonus = weatherId === 'rain' || weatherId === 'mist' ? 1.12 : 1.0;
  const tierBonus = tier === 'highland' ? 1.28 : tier === 'valley' ? 1.14 : 1.0;
  const rawPay =
    (180 + routeDistanceMeters * 0.42 + stops.length * 65) *
    cargo.payoutMultiplier *
    weatherBonus *
    tierBonus;
  const basePayout = Math.round(rawPay / 10) * 10;
  const requirement = buildDeliveryRequirement(
    requirementKind,
    parTimeSec,
    basePayout,
    map.seed ^ (slotIndex * 37),
  );

  return {
    id: `c-${boardSeed}-${slotIndex}-${map.biome.id}-${map.seed}`,
    seed: boardSeed,
    worldSeed: map.seed,
    isProceduralRealm: true,
    biomeId: map.biome.id,
    realmName: map.biome.name,
    anomalyLabel: map.biome.anomalyLabel,
    morphSequence: map.morphSequence,
    spawnPose: {
      x: map.spawnPose.x,
      y: map.spawnPose.y,
      z: map.spawnPose.z,
      yaw: map.spawnPose.yaw,
    },
    tier,
    tierLabel,
    originId,
    originName,
    originDistrict: map.biome.name,
    destinationId: finalStop.cottageId,
    destinationName: map.biome.name,
    destinationDistrict: finalStop.district,
    stops,
    routeCottageIds: [originId, ...stops.map((s) => s.cottageId)],
    routeDistanceMeters,
    directDistanceMeters,
    weatherId,
    weatherLabel: DELIVERY_WEATHER_LABELS[weatherId],
    cargoType,
    cargoLabel: cargo.label,
    requirement,
    parTimeSec,
    sRankTimeSec,
    sRankMinCondition,
    expressTimeLimitSec,
    expressMinCondition,
    basePayout,
  };
}

/**
 * Reconstructs the deterministic ProceduralMorphMap for any procedural DeliveryContract.
 */
export function buildProceduralMapForContract(contract: DeliveryContract): ProceduralMorphMap {
  const stopCount = (Math.max(2, Math.min(6, contract.stops.length)) as 2 | 3 | 4 | 5 | 6);
  return generateProceduralMorphMap({
    seed: contract.worldSeed || contract.seed,
    stopCount,
    forceBiomeId: contract.biomeId,
  });
}

/**
 * Generates 3 completely distinct procedurally generated bizarre Morph-World contracts:
 * - Slot 0: Local Morph Run (3 stops across all 4 terrains, compact surreal realm)
 * - Slot 1: Valley Morph Express (3 stops, distinct bizarre biome & route seed)
 * - Slot 2: Grand Morph Circuit (4 stops looping through Road -> Off-Road -> Air -> Water -> Road)
 */
export function generateDispatchBoard(
  seed: number,
  completedDeliveries = 0,
): DeliveryContract[] {
  const normalizedSeed = (Math.abs(Math.floor(seed)) || 101) >>> 0;
  const rand = createRng(normalizedSeed ^ ((completedDeliveries + 1) * 2654435761));

  // Always include 1 lush Nature procedural realm (using existing Stylized AA Glade foliage!)
  // alongside 2 distinct surreal Bizarre procedural realms so players can enjoy both!
  const naturePool = BIZARRE_BIOMES.filter((b) => b.isNatureBiome);
  const bizarrePool = BIZARRE_BIOMES.filter((b) => !b.isNatureBiome);
  const pickFrom = (pool: typeof bizarrePool): BizarreBiomeId => {
    if (pool.length === 0) return BIZARRE_BIOMES[0].id;
    const idx = Math.floor(rand() * pool.length) % pool.length;
    return (pool.splice(idx, 1)[0] ?? BIZARRE_BIOMES[0]).id;
  };
  const biome0 = naturePool.length > 0 ? pickFrom(naturePool) : pickFrom(bizarrePool);
  const biome1 = pickFrom(bizarrePool);
  const biome2 = pickFrom(bizarrePool);

  // Pick 3 distinct weathers for variety across the board
  const weatherPool = [...CONTRACT_WEATHER_POOL];
  const pickWeather = (): GladeWeatherId => {
    const idx = Math.floor(rand() * weatherPool.length) % weatherPool.length;
    return weatherPool.splice(idx, 1)[0] ?? 'sunny';
  };

  // Assign 3 distinct requirement types across the 3 contracts so every delivery feels different!
  const reqPool: DeliveryRequirementKind[] = ['speed', 'condition', 'precision', 'relaxed'];
  const pickReq = (): DeliveryRequirementKind => {
    const idx = Math.floor(rand() * reqPool.length) % reqPool.length;
    return reqPool.splice(idx, 1)[0] ?? 'relaxed';
  };
  const req0 = pickReq();
  const req1 = pickReq();
  const req2 = pickReq();

  const cargoForRequirement = (req: DeliveryRequirementKind): CargoTypeId => {
    if (req === 'speed') return 'thermal';
    if (req === 'condition') return 'fragile';
    if (req === 'precision') return 'sovereign';
    return rand() < 0.5 ? 'standard' : 'heavy';
  };

  const seed0 = ((normalizedSeed * 31 + 107 + completedDeliveries * 977) >>> 0) || 107;
  const seed1 = ((normalizedSeed * 67 + 419 + completedDeliveries * 1301) >>> 0) || 419;
  const seed2 = ((normalizedSeed * 131 + 883 + completedDeliveries * 1993) >>> 0) || 883;

  const map0 = generateProceduralMorphMap({ seed: seed0, stopCount: 4, forceBiomeId: biome0 });
  const map1 = generateProceduralMorphMap({ seed: seed1, stopCount: 5, forceBiomeId: biome1 });
  const map2 = generateProceduralMorphMap({ seed: seed2, stopCount: 6, forceBiomeId: biome2 });

  return [
    buildProceduralContract(
      map0,
      0,
      normalizedSeed,
      'local',
      'Grand Sprint',
      pickWeather(),
      cargoForRequirement(req0),
      req0,
    ),
    buildProceduralContract(
      map1,
      1,
      normalizedSeed,
      'valley',
      'Horizon Express',
      pickWeather(),
      cargoForRequirement(req1),
      req1,
    ),
    buildProceduralContract(
      map2,
      2,
      normalizedSeed,
      'highland',
      'Epic Odyssey',
      pickWeather(),
      cargoForRequirement(req2),
      req2,
    ),
  ];
}

// ---------------------------------------------------------------------------
// Active Delivery Run State (No-Death Simulation)
// ---------------------------------------------------------------------------

export interface DeliveryRunState {
  readonly contract: DeliveryContract;
  readonly expressGuarantee: boolean;
  /** Active vehicle ID (can change mid-run via Context Morph). */
  vehicleId: CourierVehicleId;
  /** Active drop-off stop index (`0 .. contract.stops.length - 1`). */
  currentStopIndex: number;
  elapsedTime: number;
  /** Package integrity from 0 to 100. Reaching 0 NEVER kills the player. */
  packageCondition: number;
  /** Trailing condition value for smooth HUD damage-ghost feedback. */
  conditionGhost: number;
  impactCount: number;
  /** Cooldown preventing a single wall scrape from draining condition repeatedly. */
  impactCooldown: number;
  lastImpactReason: string;
  lastImpactTimer: number;
  bonusCashTips: number;
  vaultSealsFound: number;
  flowBonusCash: number;
  peakFlowTier: number;
  longestCleanStreakSec: number;
  /** Total morphs and accurate (Perfect/Great) morphs recorded during the run. */
  totalMorphCount: number;
  timedMorphCount: number;
  completed: boolean;
  receipt: DeliveryReceipt | null;
}

export function createDeliveryRunState(
  contract: DeliveryContract,
  expressGuarantee: boolean,
  vehicleId: CourierVehicleId,
): DeliveryRunState {
  return {
    contract,
    expressGuarantee,
    vehicleId,
    currentStopIndex: 0,
    elapsedTime: 0,
    packageCondition: 100,
    conditionGhost: 100,
    impactCount: 0,
    impactCooldown: 0.75, // brief launch grace period
    lastImpactReason: '',
    lastImpactTimer: 0,
    bonusCashTips: 0,
    vaultSealsFound: 0,
    flowBonusCash: 0,
    peakFlowTier: 0,
    longestCleanStreakSec: 0,
    totalMorphCount: 0,
    timedMorphCount: 0,
    completed: false,
    receipt: null,
  };
}

export interface LiveRequirementHudStatus {
  readonly kind: DeliveryRequirementKind;
  readonly status: 'on-track' | 'at-risk' | 'missed' | 'open';
  readonly label: string;
  readonly accentHex: string;
}

export function evaluateLiveRequirementStatus(
  state: Pick<
    DeliveryRunState,
    'contract' | 'elapsedTime' | 'packageCondition' | 'impactCount' | 'timedMorphCount'
  >,
): LiveRequirementHudStatus {
  const req = state.contract.requirement;
  if (req.kind === 'speed') {
    const limit = req.targetTimeSec ?? state.contract.parTimeSec;
    const rem = limit - state.elapsedTime;
    if (rem < 0) {
      return {
        kind: 'speed',
        status: 'missed',
        label: `Rush Over · ${formatCompactDuration(state.elapsedTime)}/${formatCompactDuration(limit)}`,
        accentHex: '#ef5b47',
      };
    }
    return {
      kind: 'speed',
      status: rem <= 12 ? 'at-risk' : 'on-track',
      label: `Rush · ${formatCompactDuration(rem)} left`,
      accentHex: rem <= 12 ? '#f59e3d' : '#35c989',
    };
  }
  if (req.kind === 'condition') {
    const minCond = req.targetMinCondition ?? 90;
    const cur = Math.round(state.packageCondition);
    if (cur < minCond) {
      return {
        kind: 'condition',
        status: 'missed',
        label: `Fragile Missed · ${cur}%/${minCond}%`,
        accentHex: '#ef5b47',
      };
    }
    return {
      kind: 'condition',
      status: cur <= minCond + 5 ? 'at-risk' : 'on-track',
      label: `Fragile · ${cur}% (≥${minCond}%)`,
      accentHex: cur <= minCond + 5 ? '#f59e3d' : '#35c989',
    };
  }
  if (req.kind === 'precision') {
    if (req.precisionFlavor === 'low-bumps') {
      const maxB = req.maxBumps ?? 1;
      const missed = state.impactCount > maxB;
      return {
        kind: 'precision',
        status: missed ? 'missed' : state.impactCount === maxB ? 'at-risk' : 'on-track',
        label: missed
          ? `Clean Missed · ${state.impactCount}/${maxB} hits`
          : `Clean · ${state.impactCount}/${maxB} hits`,
        accentHex: missed ? '#ef5b47' : state.impactCount === maxB ? '#f59e3d' : '#f4be37',
      };
    }
    const minM = req.minTimedMorphs ?? 2;
    const met = state.timedMorphCount >= minM;
    return {
      kind: 'precision',
      status: met ? 'on-track' : 'at-risk',
      label: `Timed Morphs · ${state.timedMorphCount}/${minM}`,
      accentHex: met ? '#35c989' : '#4ac7de',
    };
  }
  return {
    kind: 'relaxed',
    status: 'open',
    label: 'Open Courier · Any Pace',
    accentHex: '#c9c3b6',
  };
}

export function getActiveDeliveryStop(state: DeliveryRunState): DeliveryStopSpec {
  const stops = state.contract.stops;
  const idx = Math.max(0, Math.min(stops.length - 1, state.currentStopIndex));
  return stops[idx];
}

/**
 * Advances to the next drop-off stop in a multi-stop route.
 * Returns `{ finished: true }` when the final drop-off is reached,
 * or `{ finished: false, nextStop }` when moving to the next cottage.
 */
export function advanceDeliveryStop(state: DeliveryRunState): {
  readonly finished: boolean;
  readonly nextStop: DeliveryStopSpec | null;
} {
  if (state.currentStopIndex + 1 < state.contract.stops.length) {
    state.currentStopIndex += 1;
    return {
      finished: false,
      nextStop: getActiveDeliveryStop(state),
    };
  }
  return { finished: true, nextStop: null };
}

export function stepDeliveryRunTimers(state: DeliveryRunState, dt: number): void {
  if (state.completed || dt <= 0) return;
  state.elapsedTime += dt;
  if (state.impactCooldown > 0) {
    state.impactCooldown = Math.max(0, state.impactCooldown - dt);
  }
  if (state.lastImpactTimer > 0) {
    state.lastImpactTimer = Math.max(0, state.lastImpactTimer - dt);
  }
  if (state.conditionGhost > state.packageCondition) {
    state.conditionGhost = Math.max(
      state.packageCondition,
      state.conditionGhost - dt * 26,
    );
  } else {
    state.conditionGhost = state.packageCondition;
  }
}

/**
 * Applies a non-lethal cargo impact. Never kills or fails the run;
 * only lowers package condition (clamped to `[0, 100]`) and updates UI cues.
 * `cargoDamageScale` applies Garage Suspension dampening (`1.0` stock -> `0.45` Lv 5).
 */
export function applyCargoImpact(
  state: DeliveryRunState,
  rawDamage: number,
  reason: string,
  cooldownSec = 0.7,
  cargoDamageScale = 1.0,
): number {
  if (state.completed || rawDamage <= 0 || state.impactCooldown > 0) {
    return 0;
  }
  const cargo = CARGO_TYPES[state.contract.cargoType];
  const dampenedScale = Math.max(0.25, Math.min(1.5, cargoDamageScale));
  const scaled = Math.max(1, Math.round(rawDamage * cargo.fragility * dampenedScale));
  const prev = state.packageCondition;
  state.packageCondition = Math.max(0, prev - scaled);
  state.impactCount += 1;
  state.impactCooldown = Math.max(0.25, cooldownSec);
  state.lastImpactReason = reason;
  state.lastImpactTimer = 1.4;
  return prev - state.packageCondition;
}

export function isExpressGuaranteeStillValid(state: DeliveryRunState): boolean {
  if (!state.expressGuarantee) return false;
  return (
    state.elapsedTime <= state.contract.expressTimeLimitSec &&
    state.packageCondition >= state.contract.expressMinCondition
  );
}

// ---------------------------------------------------------------------------
// Payout & Rank Grading Engine
// ---------------------------------------------------------------------------

export type DeliveryGrade = 'S' | 'A' | 'B' | 'C' | 'D';

const GRADE_ORDER: Record<DeliveryGrade, number> = {
  D: 1,
  C: 2,
  B: 3,
  A: 4,
  S: 5,
};

export function isBetterDeliveryGrade(
  candidate: DeliveryGrade,
  existing: DeliveryGrade | undefined,
): boolean {
  if (!existing) return true;
  return GRADE_ORDER[candidate] > GRADE_ORDER[existing];
}

export interface DeliveryReceipt {
  readonly contractId: string;
  readonly originId: string;
  readonly originName: string;
  readonly destinationId: string;
  readonly destinationName: string;
  readonly cargoLabel: string;
  readonly weatherLabel: string;
  readonly vehicleId: CourierVehicleId;
  readonly elapsedTimeSec: number;
  readonly parTimeSec: number;
  readonly finalCondition: number;
  readonly impactCount: number;
  readonly timedMorphCount: number;
  readonly totalMorphCount: number;
  readonly requirementKind: DeliveryRequirementKind;
  readonly requirementTitle: string;
  readonly requirementRuleSummary: string;
  readonly requirementResultText: string;
  readonly requirementStatus: 'met' | 'missed' | 'open';
  readonly requirementBonus: number;
  readonly expressEnabled: boolean;
  readonly expressMet: boolean;
  readonly grade: DeliveryGrade;
  readonly basePay: number;
  readonly timeBonus: number;
  readonly conditionBonus: number;
  readonly expressBonus: number;
  readonly bonusCashTips: number;
  readonly flowBonusCash: number;
  readonly peakFlowTier: number;
  readonly longestCleanStreakSec: number;
  readonly vaultSealsFound: number;
  readonly totalCash: number;
  /** Exclusive rare currency awarded ONLY for S-Rank finishes or rare Vault Drops. */
  readonly sunburstSealsEarned: number;
}

export function evaluateDeliveryReceipt(state: DeliveryRunState): DeliveryReceipt {
  const { contract, elapsedTime, packageCondition, expressGuarantee, vehicleId } = state;
  const condition = Math.max(0, Math.min(100, Math.round(packageCondition)));
  const timeSec = Math.max(0.1, Number(elapsedTime.toFixed(2)));
  const timedMorphCount = Math.max(0, Math.floor(state.timedMorphCount || 0));
  const totalMorphCount = Math.max(0, Math.floor(state.totalMorphCount || 0));

  const req = contract.requirement;
  let requirementStatus: 'met' | 'missed' | 'open' = 'open';
  let requirementResultText = `Delivered in ${formatCompactDuration(timeSec)} at ${condition}% cargo`;
  let requirementBonus = 0;

  if (req.kind === 'speed') {
    const limit = req.targetTimeSec ?? contract.parTimeSec;
    const delta = limit - timeSec;
    if (delta >= 0) {
      requirementStatus = 'met';
      requirementBonus = req.bonusCash;
      requirementResultText = `Finished in ${formatCompactDuration(timeSec)} (${delta.toFixed(1)}s under target)`;
    } else {
      requirementStatus = 'missed';
      requirementResultText = `Finished in ${formatCompactDuration(timeSec)} (${Math.abs(delta).toFixed(1)}s over target)`;
    }
  } else if (req.kind === 'condition') {
    const minCond = req.targetMinCondition ?? 90;
    if (condition >= minCond) {
      requirementStatus = 'met';
      requirementBonus = req.bonusCash;
      requirementResultText = `Delivered at ${condition}% integrity (${state.impactCount} ${state.impactCount === 1 ? 'bump' : 'bumps'})`;
    } else {
      requirementStatus = 'missed';
      requirementResultText = `Delivered at ${condition}% (needed ${minCond}% · ${state.impactCount} ${state.impactCount === 1 ? 'bump' : 'bumps'})`;
    }
  } else if (req.kind === 'precision') {
    if (req.precisionFlavor === 'low-bumps') {
      const maxB = req.maxBumps ?? 1;
      if (state.impactCount <= maxB) {
        requirementStatus = 'met';
        requirementBonus = req.bonusCash;
        requirementResultText =
          state.impactCount === 0
            ? 'Zero bumps across the entire route'
            : `Only ${state.impactCount} bump (limit ${maxB})`;
      } else {
        requirementStatus = 'missed';
        requirementResultText = `${state.impactCount} bumps recorded (limit ${maxB})`;
      }
    } else {
      const minM = req.minTimedMorphs ?? 2;
      if (timedMorphCount >= minM) {
        requirementStatus = 'met';
        requirementBonus = req.bonusCash;
        requirementResultText = `Landed ${timedMorphCount} timed morphs (${totalMorphCount} total)`;
      } else {
        requirementStatus = 'missed';
        requirementResultText = `Landed ${timedMorphCount}/${minM} timed morphs (${totalMorphCount} total)`;
      }
    }
  }

  let grade: DeliveryGrade;
  const reqOkForS = requirementStatus !== 'missed';
  if (timeSec <= contract.sRankTimeSec && condition >= contract.sRankMinCondition && reqOkForS) {
    grade = 'S';
  } else if (timeSec <= contract.parTimeSec * 1.15 && condition >= (req.kind === 'speed' ? 55 : 75)) {
    grade = 'A';
  } else if (timeSec <= contract.parTimeSec * 1.45 && condition >= 45) {
    grade = 'B';
  } else if (timeSec <= contract.parTimeSec * 1.9 && condition >= 20) {
    grade = 'C';
  } else {
    grade = 'D';
  }

  const basePay = contract.basePayout;

  // Weight speed vs condition bonus according to contract archetype so each contract truly feels distinct!
  const timeWeight = req.kind === 'speed' ? 0.52 : req.kind === 'condition' ? 0.22 : 0.4;
  const condWeight = req.kind === 'condition' ? 0.52 : req.kind === 'speed' ? 0.2 : 0.35;

  const timeRatio = Math.max(
    0,
    Math.min(1, (contract.parTimeSec * 1.35 - timeSec) / (contract.parTimeSec * 0.7)),
  );
  const timeBonus = Math.round((basePay * timeWeight * timeRatio) / 5) * 5;
  const conditionBonus = Math.round((basePay * condWeight * (condition / 100)) / 5) * 5;

  const subtotal = basePay + timeBonus + conditionBonus + requirementBonus;

  // Express Guarantee ("Double or Nothing"): meet strict target -> 2× total cash; miss -> forfeit bonus cleanly
  const expressMet =
    expressGuarantee &&
    timeSec <= contract.expressTimeLimitSec &&
    condition >= contract.expressMinCondition;
  const expressBonus = expressMet ? subtotal : 0;

  const bonusCashTips = Math.max(0, Math.round(state.bonusCashTips || 0));
  const flowBonusCash = Math.max(0, Math.round(state.flowBonusCash || 0));
  const peakFlowTier = Math.max(0, Math.min(4, Math.floor(state.peakFlowTier || 0)));
  const longestCleanStreakSec = Math.max(
    0,
    Number((state.longestCleanStreakSec || 0).toFixed(1)),
  );
  const vaultSealsFound = Math.max(0, Math.round(state.vaultSealsFound || 0));
  const totalCash = subtotal + expressBonus + bonusCashTips + flowBonusCash;

  // Sunburst Seals: exclusive S-Rank currency (1 Seal for S-Rank, 2 Seals for S-Rank + Express) + rare Vault Drops
  const sunburstSealsEarned = (grade === 'S' ? (expressMet ? 2 : 1) : 0) + vaultSealsFound;

  return {
    contractId: contract.id,
    originId: contract.originId,
    originName: contract.originName,
    destinationId: contract.destinationId,
    destinationName: contract.destinationName,
    cargoLabel: contract.cargoLabel,
    weatherLabel: contract.weatherLabel,
    vehicleId,
    elapsedTimeSec: timeSec,
    parTimeSec: contract.parTimeSec,
    finalCondition: condition,
    impactCount: state.impactCount,
    timedMorphCount,
    totalMorphCount,
    requirementKind: req.kind,
    requirementTitle: req.title,
    requirementRuleSummary: req.ruleSummary,
    requirementResultText,
    requirementStatus,
    requirementBonus,
    expressEnabled: expressGuarantee,
    expressMet,
    grade,
    basePay,
    timeBonus,
    conditionBonus,
    expressBonus,
    bonusCashTips,
    flowBonusCash,
    peakFlowTier,
    longestCleanStreakSec,
    vaultSealsFound,
    totalCash,
    sunburstSealsEarned,
  };
}

/**
 * Estimates maximum possible Express 2× payout shown on the Dispatch Board preview.
 */
export function estimateContractPayoutPreview(
  contract: DeliveryContract,
  expressGuarantee: boolean,
): { standardMax: number; displayedPayout: number } {
  const standardEstimate =
    contract.basePayout +
    Math.round((contract.basePayout * 0.35) / 5) * 5 +
    Math.round((contract.basePayout * 0.25) / 5) * 5 +
    contract.requirement.bonusCash;
  return {
    standardMax: standardEstimate,
    displayedPayout: expressGuarantee ? standardEstimate * 2 : standardEstimate,
  };
}

/**
 * Computes safe world-space spawn coordinates & facing yaw from origin cottage toward the first stop.
 */
export function getContractSpawnPose(contract: DeliveryContract): {
  x: number;
  z: number;
  worldY: number;
  yaw: number;
  destX: number;
  destZ: number;
  destWorldY: number;
  destRadius: number;
} {
  const firstStop = contract.stops[0];
  if (contract.isProceduralRealm && contract.spawnPose && firstStop) {
    return {
      x: contract.spawnPose.x,
      z: contract.spawnPose.z,
      worldY: contract.spawnPose.y,
      yaw: contract.spawnPose.yaw,
      destX: firstStop.x,
      destZ: firstStop.z,
      destWorldY: firstStop.worldY,
      destRadius: firstStop.radius,
    };
  }

  const origin = getDeliveryCottageById(contract.originId) ?? getDeliveryCottages()[0];
  const fallbackDest = getDeliveryCottageById(contract.destinationId) ?? getDeliveryCottages()[1];
  const destX = firstStop?.x ?? fallbackDest.dropZone.x;
  const destZ = firstStop?.z ?? fallbackDest.dropZone.z;
  const destWorldY = firstStop?.worldY ?? fallbackDest.dropZone.worldY;
  const destRadius = firstStop?.radius ?? fallbackDest.dropZone.radius;

  // Outward normal from origin cottage center through its front drop-zone apron
  const rawOutX = origin.dropZone.x - origin.x;
  const rawOutZ = origin.dropZone.z - origin.z;
  const rawOutLen = Math.hypot(rawOutX, rawOutZ);
  const outX = rawOutLen > 0.01 ? rawOutX / rawOutLen : Math.sin(origin.yaw);
  const outZ = rawOutLen > 0.01 ? rawOutZ / rawOutLen : Math.cos(origin.yaw);

  // Place vehicle cleanly on the open road apron clear of porch eaves & chase-camera wall clipping
  const spawnX = origin.dropZone.x + outX * 4.5;
  const spawnZ = origin.dropZone.z + outZ * 4.5;

  const dx = destX - spawnX;
  const dz = destZ - spawnZ;
  const dLen = Math.hypot(dx, dz) || 1;
  let aimX = dx / dLen;
  let aimZ = dz / dLen;

  // Never spawn facing back into the origin cottage wall if Stop 1 lies behind the house
  const outwardDot = aimX * outX + aimZ * outZ;
  if (outwardDot < 0.25) {
    const perpX = -outZ;
    const perpZ = outX;
    const sideSign = aimX * perpX + aimZ * perpZ >= 0 ? 1 : -1;
    aimX = outX * 0.42 + perpX * sideSign * 0.91;
    aimZ = outZ * 0.42 + perpZ * sideSign * 0.91;
  }

  // In Fuyukaze flight/ground coords, forward vector is (-sin(yaw), 0, -cos(yaw))
  const yaw = Math.atan2(-aimX, -aimZ);

  return {
    x: spawnX,
    z: spawnZ,
    worldY: origin.dropZone.worldY,
    yaw,
    destX,
    destZ,
    destWorldY,
    destRadius,
  };
}

// ---------------------------------------------------------------------------
// Persistent Courier Profile (`localStorage`)
// ---------------------------------------------------------------------------

export const COURIER_PROFILE_STORAGE_KEY = 'fuyukaze_courier_profile_v1';

export interface CourierProfileState {
  cash: number;
  sunburstSeals: number;
  selectedVehicleId: CourierVehicleId;
  unlockedVehicles: CourierVehicleId[];
  vehicleUpgrades: VehicleUpgradeMap;
  deliveriesCompleted: number;
  sRanksEarned: number;
  totalCashEarned: number;
  bestFlowStreakSec: number;
  bestGradeByCottage: Record<string, DeliveryGrade>;
  boardSeed: number;
  expressDefault: boolean;
}

export function createDefaultCourierProfile(): CourierProfileState {
  return {
    cash: 250,
    sunburstSeals: 0,
    selectedVehicleId: DEFAULT_COURIER_VEHICLE_ID,
    unlockedVehicles: COURIER_VEHICLES.map((v) => v.id),
    vehicleUpgrades: createDefaultVehicleUpgradeMap(),
    deliveriesCompleted: 0,
    sRanksEarned: 0,
    totalCashEarned: 0,
    bestFlowStreakSec: 0,
    bestGradeByCottage: {},
    boardSeed: 1042,
    expressDefault: false,
  };
}

export function normalizeCourierProfile(raw: unknown): CourierProfileState {
  const base = createDefaultCourierProfile();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const unlockedSet = new Set<CourierVehicleId>(base.unlockedVehicles);
  if (Array.isArray(obj.unlockedVehicles)) {
    for (const id of obj.unlockedVehicles) {
      if (isCourierVehicleId(id)) unlockedSet.add(id);
    }
  }
  // Ensure all testing-unlocked vehicles remain accessible
  for (const v of COURIER_VEHICLES) {
    if (v.unlockedByDefault) unlockedSet.add(v.id);
  }

  const bestGrades: Record<string, DeliveryGrade> = {};
  if (obj.bestGradeByCottage && typeof obj.bestGradeByCottage === 'object') {
    for (const [k, v] of Object.entries(obj.bestGradeByCottage as Record<string, unknown>)) {
      if (v === 'S' || v === 'A' || v === 'B' || v === 'C' || v === 'D') {
        bestGrades[k] = v;
      }
    }
  }

  return {
    cash: typeof obj.cash === 'number' && Number.isFinite(obj.cash) ? Math.max(0, Math.round(obj.cash)) : base.cash,
    sunburstSeals:
      typeof obj.sunburstSeals === 'number' && Number.isFinite(obj.sunburstSeals)
        ? Math.max(0, Math.round(obj.sunburstSeals))
        : base.sunburstSeals,
    selectedVehicleId: isCourierVehicleId(obj.selectedVehicleId)
      ? obj.selectedVehicleId
      : base.selectedVehicleId,
    unlockedVehicles: Array.from(unlockedSet),
    vehicleUpgrades: normalizeVehicleUpgradeMap(obj.vehicleUpgrades),
    deliveriesCompleted:
      typeof obj.deliveriesCompleted === 'number' && Number.isFinite(obj.deliveriesCompleted)
        ? Math.max(0, Math.floor(obj.deliveriesCompleted))
        : base.deliveriesCompleted,
    sRanksEarned:
      typeof obj.sRanksEarned === 'number' && Number.isFinite(obj.sRanksEarned)
        ? Math.max(0, Math.floor(obj.sRanksEarned))
        : base.sRanksEarned,
    totalCashEarned:
      typeof obj.totalCashEarned === 'number' && Number.isFinite(obj.totalCashEarned)
        ? Math.max(0, Math.round(obj.totalCashEarned))
        : base.totalCashEarned,
    bestFlowStreakSec:
      typeof obj.bestFlowStreakSec === 'number' && Number.isFinite(obj.bestFlowStreakSec)
        ? Math.max(0, Number(obj.bestFlowStreakSec.toFixed(1)))
        : base.bestFlowStreakSec,
    bestGradeByCottage: bestGrades,
    boardSeed:
      typeof obj.boardSeed === 'number' && Number.isFinite(obj.boardSeed) && obj.boardSeed > 0
        ? Math.floor(obj.boardSeed)
        : base.boardSeed,
    expressDefault: typeof obj.expressDefault === 'boolean' ? obj.expressDefault : base.expressDefault,
  };
}

export function applyReceiptToProfile(
  profile: CourierProfileState,
  receipt: DeliveryReceipt,
): CourierProfileState {
  const nextGrades = { ...profile.bestGradeByCottage };
  if (isBetterDeliveryGrade(receipt.grade, nextGrades[receipt.destinationId])) {
    nextGrades[receipt.destinationId] = receipt.grade;
  }
  return {
    ...profile,
    cash: profile.cash + receipt.totalCash,
    sunburstSeals: profile.sunburstSeals + receipt.sunburstSealsEarned,
    deliveriesCompleted: profile.deliveriesCompleted + 1,
    sRanksEarned: profile.sRanksEarned + (receipt.grade === 'S' ? 1 : 0),
    totalCashEarned: profile.totalCashEarned + receipt.totalCash,
    bestFlowStreakSec: Math.max(
      profile.bestFlowStreakSec ?? 0,
      receipt.longestCleanStreakSec ?? 0,
    ),
    bestGradeByCottage: nextGrades,
    boardSeed: ((profile.boardSeed + 137) % 99991) + 1,
  };
}

export function loadCourierProfile(): CourierProfileState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultCourierProfile();
    }
    const raw = window.localStorage.getItem(COURIER_PROFILE_STORAGE_KEY);
    if (!raw) return createDefaultCourierProfile();
    return normalizeCourierProfile(JSON.parse(raw));
  } catch {
    return createDefaultCourierProfile();
  }
}

export function saveCourierProfile(profile: CourierProfileState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(COURIER_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota or private-mode errors cleanly
  }
}
