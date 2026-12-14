import { LevelDifficulty, WATER_LEVEL, WorldMapId } from './worldLayout';
export { WATER_LEVEL };

export type InkRoadStage = 'drawing' | 'racing';
export type InkRaceOutcome = 'racing' | 'won' | 'fell';

export const ROAD_HALF_WIDTH = 9.5;
export const ROAD_CURB_WIDTH = 0.85;
export const ROAD_Y_OFFSET = 1.65;
export const DRAW_NODE_SPACING = 1.35;

export type RoadModifierType =
  | 'boost'
  | 'moon-bounce'
  | 'magnet-grip'
  | 'hydro-jet'
  | 'drift-blaze'
  | 'chrono-pulse'
  | 'golden-chaos';

export type GoldenChaosEffectId =
  | 'solar-overdrive'
  | 'zero-g-glide'
  | 'aqua-phase'
  | 'heavy-anvil'
  | 'ice-skater'
  | 'mirror-steer';

export interface GoldenChaosEffectMeta {
  readonly id: GoldenChaosEffectId;
  readonly label: string;
  readonly shortLabel: string;
  readonly isPositive: boolean;
  readonly duration: number;
  readonly accentHex: string;
  readonly description: string;
}

/**
 * Six wild yet fair Golden Rare Ring outcomes (3 dramatic buffs, 3 spicy survivable twists).
 * None make a race impossible or an automatic win — skilled drivers can even turn twists into speed!
 */
export const GOLDEN_CHAOS_EFFECTS: Readonly<Record<GoldenChaosEffectId, GoldenChaosEffectMeta>> = {
  'solar-overdrive': {
    id: 'solar-overdrive',
    label: 'Solar Overdrive',
    shortLabel: '+34% Hyper Surge',
    isPositive: true,
    duration: 4.5,
    accentHex: '#fbbf24',
    description: 'Blazing golden velocity surge +34% top speed!',
  },
  'zero-g-glide': {
    id: 'zero-g-glide',
    label: 'Zero-G Sky Glide',
    shortLabel: 'Feather Flight +20%',
    isPositive: true,
    duration: 4.8,
    accentHex: '#38bdf8',
    description: 'Low-gravity sky glide +20% cruise speed!',
  },
  'aqua-phase': {
    id: 'aqua-phase',
    label: 'Aqua-Rail Phase',
    shortLabel: 'Hydro + Rail Grip',
    isPositive: true,
    duration: 5.2,
    accentHex: '#2dd4bf',
    description: 'Zero water drag + 2.2x magnetic rail grip!',
  },
  'heavy-anvil': {
    id: 'heavy-anvil',
    label: 'Heavy Anvil',
    shortLabel: 'Heavy Climb · Rocket Drop',
    isPositive: false,
    duration: 4.2,
    accentHex: '#fb7185',
    description: '-24% flat/climb speed, BUT 1.65x monster downhill acceleration!',
  },
  'ice-skater': {
    id: 'ice-skater',
    label: 'Ice-Skater Tires',
    shortLabel: 'Slippery · 2.5x Turbo',
    isPositive: false,
    duration: 4.2,
    accentHex: '#93c5fd',
    description: 'Wild low-grip slides, BUT 2.5x hyper-fast drift turbo charge!',
  },
  'mirror-steer': {
    id: 'mirror-steer',
    label: 'Mirror Steer!',
    shortLabel: 'Inverted · +16% Speed',
    isPositive: false,
    duration: 3.4,
    accentHex: '#f472b6',
    description: 'Left & Right flipped for 3.4s — with +16% adrenaline speed!',
  },
};

export const GOLDEN_CHAOS_ORDER: readonly GoldenChaosEffectId[] = [
  'solar-overdrive',
  'zero-g-glide',
  'aqua-phase',
  'heavy-anvil',
  'ice-skater',
  'mirror-steer',
];

/** Deterministically or randomly picks one of the 6 balanced Golden Rare Ring wildcard effects. */
export function rollGoldenChaosEffect(seedOrRoll: number): GoldenChaosEffectMeta {
  if (!Number.isFinite(seedOrRoll)) {
    return GOLDEN_CHAOS_EFFECTS[GOLDEN_CHAOS_ORDER[0]];
  }
  const len = GOLDEN_CHAOS_ORDER.length;
  const idx =
    seedOrRoll > 0 && seedOrRoll < 1
      ? Math.min(len - 1, Math.floor(seedOrRoll * len))
      : Math.abs(Math.floor(seedOrRoll)) % len;
  return GOLDEN_CHAOS_EFFECTS[GOLDEN_CHAOS_ORDER[idx]];
}

export interface RoadModifierMeta {
  readonly id: RoadModifierType;
  readonly label: string;
  readonly shortLabel: string;
  readonly colorHex: number;
  readonly emissiveHex: number;
  readonly cssHex: string;
  readonly description: string;
}

/**
 * Fixed, unmistakable color coding for every creative car Modifier Ring:
 * - Green:   Nitro Boost (burst speed & turbo flames)
 * - Violet:  Moon Bounce (low-gravity sky launch hop)
 * - Cyan:    Magnet Rail (2.2x ultra-sticky cornering grip)
 * - Blue:    Hydro Jet (cuts underwater drag + aqua turbine boost)
 * - Orange:  Drift Blaze (2.2x faster drift charge + mega mini-turbo)
 * - Magenta: Chrono Pulse (overclocked triple speed pulses)
 * - Gold:    Golden Wildcard (Rare! Rolls a crazy balanced buff or wild twist)
 */
export const ROAD_MODIFIER_META: Readonly<Record<RoadModifierType, RoadModifierMeta>> = {
  boost: {
    id: 'boost',
    label: 'Nitro Boost',
    shortLabel: 'Boost',
    colorHex: 0x22c55e,
    emissiveHex: 0x16a34a,
    cssHex: '#22c55e',
    description: 'Green · High-speed nitro burst',
  },
  'moon-bounce': {
    id: 'moon-bounce',
    label: 'Moon Bounce',
    shortLabel: 'Jump',
    colorHex: 0xa855f7,
    emissiveHex: 0x7e22ce,
    cssHex: '#a855f7',
    description: 'Violet · Low-gravity sky launch',
  },
  'magnet-grip': {
    id: 'magnet-grip',
    label: 'Magnet Rail',
    shortLabel: 'Grip',
    colorHex: 0x06b6d4,
    emissiveHex: 0x0891b2,
    cssHex: '#06b6d4',
    description: 'Cyan · Ultra-sticky rail cornering',
  },
  'hydro-jet': {
    id: 'hydro-jet',
    label: 'Hydro Jet',
    shortLabel: 'Hydro',
    colorHex: 0x2563eb,
    emissiveHex: 0x1d4ed8,
    cssHex: '#2563eb',
    description: 'Blue · Cuts underwater car slowdown',
  },
  'drift-blaze': {
    id: 'drift-blaze',
    label: 'Drift Blaze',
    shortLabel: 'Blaze',
    colorHex: 0xf97316,
    emissiveHex: 0xc2410c,
    cssHex: '#f97316',
    description: 'Orange · 2.2x drift turbo charge',
  },
  'chrono-pulse': {
    id: 'chrono-pulse',
    label: 'Chrono Pulse',
    shortLabel: 'Pulse',
    colorHex: 0xec4899,
    emissiveHex: 0xbe185d,
    cssHex: '#ec4899',
    description: 'Magenta · Triple overclock speed waves',
  },
  'golden-chaos': {
    id: 'golden-chaos',
    label: 'Golden Wildcard',
    shortLabel: '★ Rare',
    colorHex: 0xffd026,
    emissiveHex: 0xf59e0b,
    cssHex: '#fbbf24',
    description: 'Rare Gold · Wild balanced buff or risky twist!',
  },
};

export const ROAD_MODIFIER_ORDER: readonly RoadModifierType[] = [
  'boost',
  'moon-bounce',
  'magnet-grip',
  'hydro-jet',
  'drift-blaze',
  'chrono-pulse',
  'golden-chaos',
];

export type RoadRuleKind =
  | 'max-altitude'
  | 'require-modifier'
  | 'min-underwater-length'
  | 'min-peak-altitude'
  | 'sea-and-sky'
  | 'unique-modifiers'
  | 'max-road-length'
  | 'min-total-turn'
  | 'peak-and-modifiers'
  | 'grand-master';

export interface RoadRuleSpec {
  readonly kind: RoadRuleKind;
  readonly title: string;
  readonly description: string;
  readonly targetValue: number;
  readonly secondaryValue?: number;
  readonly requiredModifier?: RoadModifierType;
}

export interface RoadRuleStatus {
  readonly title: string;
  readonly description: string;
  readonly satisfied: boolean;
  readonly violated: boolean;
  readonly progressText: string;
}

export interface InkObstacle {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}

export interface InkKeystone {
  id: number;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  radius: number;
  collected: boolean;
  isUnderwater?: boolean;
}

export interface InkBoostPad {
  id: number;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  radius: number;
  modifierType: RoadModifierType;
}

export interface InkOrb {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  inkRestore: number;
  collected: boolean;
}

export interface InkLevelSpec {
  levelNumber: number;
  title: string;
  subtitle: string;
  difficulty: LevelDifficulty;
  chordDist: number;
  worldRadius: number;
  ringRadius: number;
  ringCount: number;
  obstacleCount: number;
  boostCount: number;
  estimatedLengthLabel: string;
  roadRule: RoadRuleSpec;
  /** Waypoints along normalized start->finish corridor: t in [0..1], lateral meters, altitude delta */
  ringCoords: Array<{ t: number; lat: number; alt: number }>;
  obstacleCoords: Array<{ t: number; lat: number; radius: number; height: number }>;
  boostCoords: Array<{ t: number; lat: number; alt: number; modifierType?: RoadModifierType }>;
  orbCoords: Array<{ t: number; lat: number; alt: number }>;
  startAlt: number;
  finishAlt: number;
}

export interface InkRoadLevel {
  seed: number;
  mapId: WorldMapId;
  levelNumber?: number;
  title?: string;
  difficulty?: LevelDifficulty;
  roadRule: RoadRuleSpec;
  start: { x: number; y: number; z: number; yaw: number };
  finish: { x: number; y: number; z: number; radius: number; yaw?: number };
  obstacles: InkObstacle[];
  keystones: InkKeystone[];
  boostPads: InkBoostPad[];
  inkOrbs: InkOrb[];
  inkMax: number;
  worldRadius: number;
}

export interface RoadNode {
  x: number;
  y: number;
  z: number;
  dist: number;
  /** Bank / roll rotation (radians, matching Three.js YXZ flight.roll) so the road tilts identically with the flyer! */
  roll?: number;
  isBoost: boolean;
  modifier?: RoadModifierType;
  roadType?: 'speed' | 'aerial' | 'control';
  gapBreak?: boolean;
  orbCollectedId?: number;
  keystoneCollectedId?: number;
}

export interface InkDrawState {
  nodes: RoadNode[];
  inkRemaining: number;
  inkMax: number;
  totalLength: number;
  blockedWarningTimer: number;
  finishNeedsKeystonesTimer: number;
  finishNeedsRuleTimer: number;
  outOfInk: boolean;
  completedDraw: boolean;
  isPainting?: boolean;
  wasGapPending?: boolean;
}

export const KART_KMH_SCALE = 7.4;

export interface KartState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  speed: number;
  yaw: number;
  pitch: number;
  roll: number;
  steerAngle: number;
  wheelAngle: number;
  grounded: boolean;
  onRoad: boolean;
  onCurb: boolean;
  isSubmerged: boolean;
  isDrifting: boolean;
  driftCharge: number;
  driftDir: number; // -1 left drift, 0 none, +1 right drift
  driftTier: 0 | 1 | 2 | 3;
  boostTimer: number;
  boostPadCooldown: number;
  activeModifier: RoadModifierType | null;
  activeModifierTimer: number;
  activeChaosEffect: GoldenChaosEffectId | null;
  chronoPulseAccum: number;
  downhillOverdrive: number; // 0..1 momentum built from sustained descent
  downhillMomentumTimer: number; // seconds remaining of flat-runoff momentum carry
  progressDist: number;
  elapsedTime: number;
  finished: boolean;
  fellOut: boolean;
  raceOutcome: InkRaceOutcome;
  boostsHit: number;
  // PC Arcade-Sim Vehicle Dynamics Telemetry
  yawRate: number;
  slipAngle: number;
  lateralG: number;
  longitudinalG: number;
  gear: number; // -1 reverse, 1..6 forward
  rpm: number; // 0..1 normalized (0.16 idle .. 1.0 redline)
  shiftTimer: number;
  wheelieAmount?: number; // 0..1 Motorcycle wheelie lift pitch factor
  wheelieBalance?: number; // 0..1.05 continuous balance gauge (0.42..0.78 sweet spot, >0.76 danger, >=1.0 loop-out fall)
  wheelieVel?: number; // inverted-pendulum angular velocity for realistic hard-to-balance wheelie feel
  wheelieRisk?: number; // 0..1 danger zone proximity for visual wobble & audio tension
  wheelieWobble?: number; // -1..+1 live lateral/pitch imbalance sway while balancing a wheelie
  wheelieWipeoutTimer?: number; // seconds remaining after a motorcycle wheelie loop-out fall
  driftBlend?: number; // 0..1 progressive drift entry/exit blend for silky smooth car & rally drifting
  airTime?: number; // seconds spent airborne on hill-crest jumps
  suspensionY: number;
  suspensionVel: number;
  suspensionPitch: number;
  suspensionRoll: number;
  curbRumble: number;
  tireSlipIntensity: number;
  brakeIntensity: number;
}

export interface KartInput {
  throttle: boolean;
  brake: boolean;
  steerX: number; // -1 left .. +1 right
  drift: boolean;
}

/** Deterministic seeded PRNG (Mulberry32) for replayable random levels */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function normalizeAngle(a: number): number {
  let res = a;
  while (res > Math.PI) res -= Math.PI * 2;
  while (res < -Math.PI) res += Math.PI * 2;
  return res;
}

/**
 * Generates a fresh, guaranteed-solvable creative road-drawing puzzle with random
 * start/finish positions, straight-line-blocking obstacles, mandatory off-axis Keystone Shrines,
 * optional Boost Pads, and Ink Dewdrop Orbs.
 */
export function generateInkRoadLevel(
  seed: number,
  mapId: WorldMapId,
  groundHeightFn: (x: number, z: number) => number,
): InkRoadLevel {
  const rng = createSeededRng(seed);
  const startAngle = rng() * Math.PI * 2;
  const startR = 65 + rng() * 30;
  const sx = Math.cos(startAngle) * startR;
  const sz = Math.sin(startAngle) * startR;

  // Place finish roughly across the arena (145m - 190m away)
  const finishAngle = startAngle + Math.PI + (rng() - 0.5) * 0.75;
  const finishR = 72 + rng() * 32;
  const fx = Math.cos(finishAngle) * finishR;
  const fz = Math.sin(finishAngle) * finishR;

  const sy = Math.max(WATER_LEVEL + 10.5, groundHeightFn(sx, sz) + 9.5);
  const fy = Math.max(WATER_LEVEL + 11.0, groundHeightFn(fx, fz) + 9.5);

  const dx = fx - sx;
  const dz = fz - sz;
  const chordLen = Math.max(80, Math.hypot(dx, dz));
  const dirX = dx / chordLen;
  const dirZ = dz / chordLen;
  // Perpendicular vector (to the right of start->finish)
  const perpX = -dirZ;
  const perpZ = dirX;

  // Yaw in Three.js YXZ where forward is (-sin(yaw), 0, -cos(yaw))
  const startYaw = Math.atan2(-dirX, -dirZ);

  // Place 3-4 blocker monoliths across the straight corridor while keeping spawn sightline clear
  const obstacles: InkObstacle[] = [];
  const blockerCount = 3 + (rng() > 0.45 ? 1 : 0);
  const sideFlip = rng() > 0.5 ? 1 : -1;

  for (let i = 0; i < blockerCount; i++) {
    const t = 0.29 + (i / Math.max(1, blockerCount - 1)) * 0.49;
    // Middle blocker sits dead-center on the straight line; others stagger slightly
    const centerBias = i === 1 ? 0 : (i % 2 === 0 ? 1 : -1) * sideFlip * (11 + rng() * 13);
    const ox = sx + dx * t + perpX * centerBias;
    const oz = sz + dz * t + perpZ * centerBias;
    const radius = 9.5 + rng() * 4.2;
    const baseGround = Math.max(WATER_LEVEL, groundHeightFn(ox, oz));
    obstacles.push({
      id: i + 1,
      x: ox,
      y: baseGround,
      z: oz,
      radius,
      height: 30 + rng() * 10,
    });
  }

  const isClearOfObstacles = (px: number, pz: number, extraMargin: number): boolean => {
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      if (Math.hypot(px - ob.x, pz - ob.z) < ob.radius + extraMargin) {
        return false;
      }
    }
    return true;
  };

  // Place 2 off-axis Ink Rings that force S-curve / artistic routing
  const keystones: InkKeystone[] = [];
  const kSpecs = [
    { t: 0.34, side: sideFlip, dist: 38 + rng() * 16 },
    { t: 0.68, side: -sideFlip, dist: 38 + rng() * 16 },
  ];
  for (let i = 0; i < kSpecs.length; i++) {
    const spec = kSpecs[i];
    let kx = sx + dx * spec.t + perpX * spec.side * spec.dist;
    let kz = sz + dz * spec.t + perpZ * spec.side * spec.dist;
    // Push outward gently if too close to any blocker
    for (let step = 0; step < 5 && !isClearOfObstacles(kx, kz, 10); step++) {
      kx += perpX * spec.side * 8;
      kz += perpZ * spec.side * 8;
    }
    const ky = Math.max(WATER_LEVEL + 10.5, groundHeightFn(kx, kz) + 9.0) + rng() * 3.0;
    keystones.push({
      id: i + 1,
      x: kx,
      y: ky,
      z: kz,
      yaw: startYaw,
      radius: 8.5,
      collected: false,
    });
  }
  for (let i = 0; i < keystones.length; i++) {
    const prevPt = i === 0 ? { x: sx, z: sz } : keystones[i - 1];
    const nextPt = i === keystones.length - 1 ? { x: fx, z: fz } : keystones[i + 1];
    keystones[i].yaw = Math.atan2(-(nextPt.x - prevPt.x), -(nextPt.z - prevPt.z));
  }

  // Place 3 color-coded Modifier Rings along creative risk/reward arcs
  const boostPads: InkBoostPad[] = [];
  const randomMods: RoadModifierType[] = [
    'boost',
    ROAD_MODIFIER_ORDER[1 + Math.floor(rng() * (ROAD_MODIFIER_ORDER.length - 1))],
    ROAD_MODIFIER_ORDER[Math.floor(rng() * ROAD_MODIFIER_ORDER.length)],
  ];
  const boostSpecs = [
    { t: 0.50, side: 0, dist: 6 + rng() * 6, mod: randomMods[0] },
    { t: 0.26, side: -sideFlip, dist: 28 + rng() * 10, mod: randomMods[1] },
    { t: 0.84, side: -sideFlip, dist: 16 + rng() * 10, mod: randomMods[2] },
    { t: 0.64, side: sideFlip, dist: 38 + rng() * 12, mod: 'golden-chaos' as RoadModifierType },
  ];
  for (let i = 0; i < boostSpecs.length; i++) {
    const spec = boostSpecs[i];
    let bx = sx + dx * spec.t + perpX * spec.side * spec.dist;
    let bz = sz + dz * spec.t + perpZ * spec.side * spec.dist;
    for (let step = 0; step < 5 && !isClearOfObstacles(bx, bz, 8); step++) {
      bx += perpX * spec.side * 7;
      bz += perpZ * spec.side * 7;
    }
    const by = Math.max(WATER_LEVEL + 10.5, groundHeightFn(bx, bz) + 9.0);
    boostPads.push({
      id: i + 1,
      x: bx,
      y: by,
      z: bz,
      yaw: startYaw,
      radius: 8.2,
      modifierType: spec.mod,
    });
  }

  // Place 2 Ink Dewdrop Orbs on tempting outer curves to reward bold scenic paths
  const inkOrbs: InkOrb[] = [];
  const orbSpecs = [
    { t: 0.2, side: sideFlip, dist: 30 + rng() * 12 },
    { t: 0.52, side: -sideFlip, dist: 42 + rng() * 12 },
  ];
  for (let i = 0; i < orbSpecs.length; i++) {
    const spec = orbSpecs[i];
    let ox = sx + dx * spec.t + perpX * spec.side * spec.dist;
    let oz = sz + dz * spec.t + perpZ * spec.side * spec.dist;
    for (let step = 0; step < 5 && !isClearOfObstacles(ox, oz, 8); step++) {
      ox += perpX * spec.side * 7;
      oz += perpZ * spec.side * 7;
    }
    const oy = Math.max(WATER_LEVEL + 10.5, groundHeightFn(ox, oz) + 9.0);
    inkOrbs.push({
      id: i + 1,
      x: ox,
      y: oy,
      z: oz,
      radius: 6.5,
      inkRestore: 42,
      collected: false,
    });
  }

  // Estimate optimal S-curve path length through Start -> Rings -> Finish
  const k1 = keystones[0];
  const k2 = keystones[1];
  const optimalRouteLen =
    Math.hypot(k1.x - sx, k1.z - sz) +
    Math.hypot(k2.x - k1.x, k2.z - k1.z) +
    Math.hypot(fx - k2.x, fz - k2.z);

  const inkMax = Math.round(optimalRouteLen * 1.65);

  return {
    seed,
    mapId,
    roadRule: {
      kind: 'unique-modifiers',
      title: 'Modifier Spark',
      description: 'Pass through at least 1 colored Modifier Ring',
      targetValue: 1,
    },
    start: { x: sx, y: sy, z: sz, yaw: startYaw },
    finish: { x: fx, y: fy, z: fz, radius: 14.0, yaw: startYaw },
    obstacles,
    keystones,
    boostPads,
    inkOrbs,
    inkMax,
    worldRadius: 215,
  };
}

export const INK_LEVELS: InkLevelSpec[] = [
  {
    levelNumber: 1,
    title: 'First Brushstroke',
    subtitle: 'Sweeping 420m opening arc: choose a direct water-skimming line, a safe dry curve, or gamble on the Rare Golden Ring!',
    difficulty: 'Gentle',
    chordDist: 340,
    worldRadius: 340,
    ringRadius: 10.5,
    ringCount: 1,
    obstacleCount: 1,
    boostCount: 3,
    estimatedLengthLabel: '~420m Grand Sketch',
    roadRule: {
      kind: 'max-altitude',
      title: 'Low Cruiser',
      description: 'Keep your road below 38m altitude',
      targetValue: 38,
    },
    startAlt: 12.5,
    finishAlt: 12.5,
    ringCoords: [{ t: 0.48, lat: 46, alt: 13.0 }],
    obstacleCoords: [{ t: 0.5, lat: -26, radius: 9.5, height: 30 }],
    boostCoords: [
      { t: 0.28, lat: 24, alt: 12.8, modifierType: 'boost' },
      { t: 0.62, lat: -48, alt: 14.5, modifierType: 'golden-chaos' },
      { t: 0.78, lat: 22, alt: 12.8, modifierType: 'magnet-grip' },
    ],
    orbCoords: [{ t: 0.24, lat: 28, alt: 12.8 }],
  },
  {
    levelNumber: 2,
    title: 'Twin Ribbon Bend',
    subtitle: 'Carve a 530m S-curve around sanctuary monoliths — climb early for a long Downhill Overdrive drop or chase the Rare Gold Ring!',
    difficulty: 'Gentle',
    chordDist: 415,
    worldRadius: 385,
    ringRadius: 9.8,
    ringCount: 2,
    obstacleCount: 2,
    boostCount: 3,
    estimatedLengthLabel: '~530m S-Bend',
    roadRule: {
      kind: 'require-modifier',
      title: 'Green Boost',
      description: 'Pass through a Green Nitro Boost ring',
      targetValue: 1,
      requiredModifier: 'boost',
    },
    startAlt: 13.0,
    finishAlt: 11.5,
    ringCoords: [
      { t: 0.34, lat: 62, alt: 20.5 },
      { t: 0.70, lat: -58, alt: 11.5 },
    ],
    obstacleCoords: [
      { t: 0.36, lat: -10, radius: 10.0, height: 32 },
      { t: 0.64, lat: 12, radius: 10.0, height: 32 },
    ],
    boostCoords: [
      { t: 0.52, lat: 0, alt: 16.0, modifierType: 'boost' },
      { t: 0.66, lat: 46, alt: 15.0, modifierType: 'golden-chaos' },
      { t: 0.86, lat: -26, alt: 12.0, modifierType: 'drift-blaze' },
    ],
    orbCoords: [
      { t: 0.18, lat: 36, alt: 15.0 },
      { t: 0.84, lat: -30, alt: 12.2 },
    ],
  },
  {
    levelNumber: 3,
    title: 'Lagoon Plunge Slalom',
    subtitle: 'Trade-off run: slice shorter straight through the deep lagoon (slower without Blue Hydro Jet) or swing wider across dry air!',
    difficulty: 'Flowing',
    chordDist: 485,
    worldRadius: 430,
    ringRadius: 9.4,
    ringCount: 2,
    obstacleCount: 3,
    boostCount: 4,
    estimatedLengthLabel: '~640m Sub-Lagoon Dive',
    roadRule: {
      kind: 'min-underwater-length',
      title: 'Deep Dive',
      description: 'Draw at least 30m of road underwater',
      targetValue: 30,
    },
    startAlt: 12.5,
    finishAlt: 18.0,
    ringCoords: [
      { t: 0.36, lat: -64, alt: -5.2 },
      { t: 0.72, lat: 68, alt: 18.0 },
    ],
    obstacleCoords: [
      { t: 0.28, lat: 8, radius: 10.5, height: 34 },
      { t: 0.52, lat: -6, radius: 11.5, height: 36 },
      { t: 0.74, lat: -12, radius: 10.5, height: 34 },
    ],
    boostCoords: [
      { t: 0.22, lat: -40, alt: 4.5, modifierType: 'hydro-jet' },
      { t: 0.52, lat: 16, alt: 8.5, modifierType: 'boost' },
      { t: 0.62, lat: -58, alt: 12.5, modifierType: 'golden-chaos' },
      { t: 0.88, lat: 26, alt: 18.0, modifierType: 'moon-bounce' },
    ],
    orbCoords: [
      { t: 0.18, lat: -40, alt: 7.0 },
      { t: 0.54, lat: 58, alt: 14.5 },
    ],
  },
  {
    levelNumber: 4,
    title: 'Skycrest Dive Coaster',
    subtitle: 'Climb-vs-Dive trade-off: scale the high sky crest early and rocket down the 340m descent with Downhill Overdrive!',
    difficulty: 'Flowing',
    chordDist: 555,
    worldRadius: 470,
    ringRadius: 8.8,
    ringCount: 3,
    obstacleCount: 3,
    boostCount: 4,
    estimatedLengthLabel: '~740m Sky Coaster',
    roadRule: {
      kind: 'min-peak-altitude',
      title: 'Sky Crest',
      description: 'Climb your road above 28m altitude',
      targetValue: 28,
    },
    startAlt: 11.0,
    finishAlt: 10.5,
    ringCoords: [
      { t: 0.24, lat: 68, alt: 28.5 },
      { t: 0.56, lat: 78, alt: 18.0 },
      { t: 0.82, lat: -62, alt: 11.5 },
    ],
    obstacleCoords: [
      { t: 0.32, lat: 4, radius: 11.0, height: 38 },
      { t: 0.58, lat: 12, radius: 12.0, height: 38 },
      { t: 0.78, lat: 20, radius: 10.5, height: 36 },
    ],
    boostCoords: [
      { t: 0.38, lat: 74, alt: 23.0, modifierType: 'moon-bounce' },
      { t: 0.66, lat: 16, alt: 15.0, modifierType: 'boost' },
      { t: 0.50, lat: -56, alt: 18.5, modifierType: 'golden-chaos' },
      { t: 0.90, lat: -24, alt: 11.0, modifierType: 'chrono-pulse' },
    ],
    orbCoords: [
      { t: 0.14, lat: 38, alt: 18.0 },
      { t: 0.68, lat: 20, alt: 15.0 },
    ],
  },
  {
    levelNumber: 5,
    title: 'Abyssal Trench Gorge',
    subtitle: 'Plunge from a high canyon ridge straight into the deep underwater sanctuary trench — weigh direct wet speed vs dry detours!',
    difficulty: 'Skilled',
    chordDist: 625,
    worldRadius: 515,
    ringRadius: 8.6,
    ringCount: 3,
    obstacleCount: 4,
    boostCount: 4,
    estimatedLengthLabel: '~850m Deep Trench',
    roadRule: {
      kind: 'sea-and-sky',
      title: 'Sea to Sky',
      description: 'Touch underwater (20m) & climb above 24m',
      targetValue: 20,
      secondaryValue: 24,
    },
    startAlt: 14.5,
    finishAlt: 16.5,
    ringCoords: [
      { t: 0.24, lat: -76, alt: 25.0 },
      { t: 0.52, lat: 74, alt: -5.8 },
      { t: 0.80, lat: -68, alt: 17.5 },
    ],
    obstacleCoords: [
      { t: 0.28, lat: -10, radius: 11.0, height: 36 },
      { t: 0.48, lat: 14, radius: 11.0, height: 36 },
      { t: 0.56, lat: -20, radius: 10.5, height: 34 },
      { t: 0.78, lat: 12, radius: 11.5, height: 38 },
    ],
    boostCoords: [
      { t: 0.38, lat: 8, alt: 5.5, modifierType: 'hydro-jet' },
      { t: 0.66, lat: 10, alt: 7.0, modifierType: 'magnet-grip' },
      { t: 0.72, lat: 64, alt: 13.5, modifierType: 'golden-chaos' },
      { t: 0.91, lat: -26, alt: 17.0, modifierType: 'boost' },
    ],
    orbCoords: [
      { t: 0.14, lat: -48, alt: 19.0 },
      { t: 0.66, lat: -70, alt: 15.0 },
    ],
  },
  {
    levelNumber: 6,
    title: 'Skybridge Crossover',
    subtitle: 'Paint a grand 1,020m skybridge figure-eight crossing high above your entry highway, with a blistering high-to-low dive!',
    difficulty: 'Skilled',
    chordDist: 695,
    worldRadius: 560,
    ringRadius: 8.4,
    ringCount: 4,
    obstacleCount: 4,
    boostCount: 5,
    estimatedLengthLabel: '~1,020m Overpass',
    roadRule: {
      kind: 'unique-modifiers',
      title: 'Modifier Mix',
      description: 'Link at least 2 different colored Modifiers',
      targetValue: 2,
    },
    startAlt: 10.5,
    finishAlt: 14.0,
    ringCoords: [
      { t: 0.46, lat: 0, alt: 9.5 },
      { t: 0.70, lat: 74, alt: 15.0 },
      { t: 0.54, lat: 142, alt: 25.5 },
      { t: 0.38, lat: -112, alt: 27.5 },
    ],
    obstacleCoords: [
      { t: 0.24, lat: -52, radius: 10.5, height: 36 },
      { t: 0.24, lat: 52, radius: 10.5, height: 36 },
      { t: 0.76, lat: -20, radius: 11.5, height: 38 },
      { t: 0.86, lat: 34, radius: 10.5, height: 36 },
    ],
    boostCoords: [
      { t: 0.26, lat: 0, alt: 10.0, modifierType: 'boost' },
      { t: 0.58, lat: 38, alt: 12.5, modifierType: 'moon-bounce' },
      { t: 0.48, lat: 36, alt: 26.0, modifierType: 'magnet-grip' },
      { t: 0.72, lat: -56, alt: 21.0, modifierType: 'drift-blaze' },
      { t: 0.82, lat: 64, alt: 16.5, modifierType: 'golden-chaos' },
    ],
    orbCoords: [
      { t: 0.62, lat: 104, alt: 20.5 },
      { t: 0.44, lat: -22, alt: 26.5 },
      { t: 0.86, lat: -28, alt: 17.0 },
    ],
  },
  {
    levelNumber: 7,
    title: 'Submerged Reef Circuit',
    subtitle: 'An epic 1,140m coastal-and-reef circuit: cut tight across deep water to save road length or ride the outer ridge!',
    difficulty: 'Soaring',
    chordDist: 765,
    worldRadius: 610,
    ringRadius: 8.0,
    ringCount: 4,
    obstacleCount: 5,
    boostCount: 5,
    estimatedLengthLabel: '~1,140m Reef Circuit',
    roadRule: {
      kind: 'max-road-length',
      title: 'Ink Saver',
      description: 'Keep total road length under 1680m',
      targetValue: 1680,
    },
    startAlt: 13.0,
    finishAlt: 15.0,
    ringCoords: [
      { t: 0.20, lat: -92, alt: 11.5 },
      { t: 0.44, lat: 96, alt: 24.5 },
      { t: 0.68, lat: 86, alt: -5.4 },
      { t: 0.86, lat: -80, alt: 19.0 },
    ],
    obstacleCoords: [
      { t: 0.22, lat: -14, radius: 11.5, height: 38 },
      { t: 0.36, lat: 26, radius: 11.5, height: 38 },
      { t: 0.54, lat: 0, radius: 12.5, height: 42 },
      { t: 0.72, lat: -18, radius: 11.5, height: 38 },
      { t: 0.84, lat: 14, radius: 10.5, height: 36 },
    ],
    boostCoords: [
      { t: 0.32, lat: -16, alt: 15.5, modifierType: 'boost' },
      { t: 0.56, lat: 90, alt: 8.0, modifierType: 'hydro-jet' },
      { t: 0.58, lat: -72, alt: 16.0, modifierType: 'golden-chaos' },
      { t: 0.77, lat: 6, alt: 7.0, modifierType: 'chrono-pulse' },
      { t: 0.93, lat: -32, alt: 16.5, modifierType: 'magnet-grip' },
    ],
    orbCoords: [
      { t: 0.10, lat: -54, alt: 11.5 },
      { t: 0.44, lat: 38, alt: 21.0 },
      { t: 0.77, lat: 20, alt: 9.0 },
    ],
  },
  {
    levelNumber: 8,
    title: 'Serpentine Chicane',
    subtitle: 'High-speed 1,280m grand S-chicanes weaving through six sentinel spires — link drifts & long valley descents!',
    difficulty: 'Soaring',
    chordDist: 840,
    worldRadius: 655,
    ringRadius: 7.8,
    ringCount: 5,
    obstacleCount: 6,
    boostCount: 5,
    estimatedLengthLabel: '~1,280m Grand Chicane',
    roadRule: {
      kind: 'min-total-turn',
      title: 'Corner Carver',
      description: 'Carve at least 180° of total road turns',
      targetValue: 180,
    },
    startAlt: 14.0,
    finishAlt: 15.0,
    ringCoords: [
      { t: 0.18, lat: 88, alt: 17.0 },
      { t: 0.36, lat: -90, alt: 24.0 },
      { t: 0.54, lat: 94, alt: 11.0 },
      { t: 0.72, lat: -90, alt: 23.5 },
      { t: 0.88, lat: 72, alt: 15.0 },
    ],
    obstacleCoords: [
      { t: 0.18, lat: 14, radius: 11.5, height: 38 },
      { t: 0.32, lat: -14, radius: 11.5, height: 38 },
      { t: 0.45, lat: 16, radius: 12.5, height: 42 },
      { t: 0.58, lat: -14, radius: 12.0, height: 40 },
      { t: 0.72, lat: 16, radius: 11.5, height: 38 },
      { t: 0.85, lat: -14, radius: 11.0, height: 38 },
    ],
    boostCoords: [
      { t: 0.27, lat: 0, alt: 19.5, modifierType: 'magnet-grip' },
      { t: 0.45, lat: 64, alt: 16.0, modifierType: 'drift-blaze' },
      { t: 0.63, lat: -18, alt: 16.5, modifierType: 'boost' },
      { t: 0.78, lat: 70, alt: 19.0, modifierType: 'golden-chaos' },
      { t: 0.94, lat: 28, alt: 15.5, modifierType: 'chrono-pulse' },
    ],
    orbCoords: [
      { t: 0.09, lat: 48, alt: 14.5 },
      { t: 0.46, lat: -72, alt: 16.5 },
      { t: 0.80, lat: -28, alt: 19.0 },
    ],
  },
  {
    levelNumber: 9,
    title: 'Cloudcrest Coaster',
    subtitle: 'Master dramatic 1,420m alpine climbs and monster gravity dives where long descents obliterate flat-line times!',
    difficulty: 'Master',
    chordDist: 920,
    worldRadius: 710,
    ringRadius: 7.6,
    ringCount: 5,
    obstacleCount: 7,
    boostCount: 6,
    estimatedLengthLabel: '~1,420m Sky Coaster',
    roadRule: {
      kind: 'peak-and-modifiers',
      title: 'Stratosphere',
      description: 'Reach 34m altitude & link 2 Modifiers',
      targetValue: 34,
      secondaryValue: 2,
    },
    startAlt: 12.5,
    finishAlt: 18.0,
    ringCoords: [
      { t: 0.18, lat: -96, alt: 26.0 },
      { t: 0.37, lat: 98, alt: 8.5 },
      { t: 0.55, lat: -102, alt: 34.5 },
      { t: 0.73, lat: 96, alt: 10.5 },
      { t: 0.89, lat: -76, alt: 22.0 },
    ],
    obstacleCoords: [
      { t: 0.16, lat: -18, radius: 11.5, height: 42 },
      { t: 0.28, lat: 20, radius: 12.0, height: 44 },
      { t: 0.40, lat: -20, radius: 12.0, height: 44 },
      { t: 0.52, lat: 18, radius: 12.5, height: 46 },
      { t: 0.64, lat: -20, radius: 12.0, height: 44 },
      { t: 0.76, lat: 20, radius: 11.5, height: 42 },
      { t: 0.88, lat: 8, radius: 11.0, height: 40 },
    ],
    boostCoords: [
      { t: 0.27, lat: -26, alt: 16.5, modifierType: 'moon-bounce' },
      { t: 0.46, lat: 38, alt: 20.5, modifierType: 'boost' },
      { t: 0.64, lat: -30, alt: 21.5, modifierType: 'drift-blaze' },
      { t: 0.76, lat: -78, alt: 16.0, modifierType: 'golden-chaos' },
      { t: 0.82, lat: 30, alt: 17.5, modifierType: 'magnet-grip' },
      { t: 0.94, lat: -30, alt: 19.5, modifierType: 'chrono-pulse' },
    ],
    orbCoords: [
      { t: 0.10, lat: -58, alt: 19.0 },
      { t: 0.46, lat: 80, alt: 19.0 },
      { t: 0.81, lat: 68, alt: 18.0 },
    ],
  },
  {
    levelNumber: 10,
    title: 'Grand Celestial Ribbon',
    subtitle: 'Epic 1,620m+ grand finale: abyssal underwater shortcuts, stratospheric gravity dives, 6 Ink Rings & a Rare Golden Wildcard!',
    difficulty: 'Grand Finale',
    chordDist: 1010,
    worldRadius: 760,
    ringRadius: 7.5,
    ringCount: 6,
    obstacleCount: 8,
    boostCount: 6,
    estimatedLengthLabel: '~1,620m Grand Finale',
    roadRule: {
      kind: 'grand-master',
      title: 'Grand Master',
      description: 'Dive 20m underwater, climb 32m & link 2 Modifiers',
      targetValue: 32,
      secondaryValue: 2,
    },
    startAlt: 14.0,
    finishAlt: 24.0,
    ringCoords: [
      { t: 0.15, lat: 98, alt: 18.0 },
      { t: 0.31, lat: -104, alt: -5.8 },
      { t: 0.47, lat: 108, alt: 32.0 },
      { t: 0.62, lat: -110, alt: -5.2 },
      { t: 0.77, lat: 102, alt: 30.0 },
      { t: 0.90, lat: -76, alt: 21.0 },
    ],
    obstacleCoords: [
      { t: 0.14, lat: 16, radius: 12.0, height: 44 },
      { t: 0.25, lat: -18, radius: 12.0, height: 44 },
      { t: 0.37, lat: 20, radius: 12.5, height: 46 },
      { t: 0.48, lat: -16, radius: 13.0, height: 48 },
      { t: 0.59, lat: 20, radius: 12.5, height: 46 },
      { t: 0.70, lat: -20, radius: 12.0, height: 46 },
      { t: 0.81, lat: 16, radius: 12.0, height: 44 },
      { t: 0.91, lat: 6, radius: 11.0, height: 42 },
    ],
    boostCoords: [
      { t: 0.23, lat: 12, alt: 5.5, modifierType: 'hydro-jet' },
      { t: 0.39, lat: -14, alt: 12.5, modifierType: 'moon-bounce' },
      { t: 0.55, lat: 18, alt: 11.5, modifierType: 'boost' },
      { t: 0.68, lat: 84, alt: 19.0, modifierType: 'golden-chaos' },
      { t: 0.70, lat: -18, alt: 14.0, modifierType: 'drift-blaze' },
      { t: 0.84, lat: 26, alt: 26.0, modifierType: 'chrono-pulse' },
    ],
    orbCoords: [
      { t: 0.08, lat: 58, alt: 16.0 },
      { t: 0.39, lat: -82, alt: 12.0 },
      { t: 0.69, lat: -82, alt: 14.0 },
      { t: 0.84, lat: 80, alt: 26.5 },
    ],
  },
];

export function getInkLevelSpec(levelNumber: number): InkLevelSpec {
  const idx = Math.max(1, Math.min(INK_LEVELS.length, Math.round(levelNumber))) - 1;
  return INK_LEVELS[idx];
}

/** Collects the unique modifier types stamped onto a drawn road. */
export function getDrawnModifierTypes(nodes: ReadonlyArray<RoadNode>): RoadModifierType[] {
  const seen = new Set<RoadModifierType>();
  for (let i = 0; i < nodes.length; i++) {
    const mod = nodes[i].modifier;
    if (mod) seen.add(mod);
  }
  return Array.from(seen);
}

/**
 * Evaluates a level's special per-level road rule live against the drawn road nodes.
 */
export function evaluateInkRoadRule(
  level: InkRoadLevel,
  draw: InkDrawState,
): RoadRuleStatus {
  const rule = level.roadRule;
  const nodes = draw.nodes;

  let peakAlt = -Infinity;
  let underwaterLen = 0;
  let totalTurnRad = 0;
  const mods = new Set<RoadModifierType>();

  let prevYaw: number | null = null;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.y > peakAlt) peakAlt = n.y;
    if (n.modifier) mods.add(n.modifier);
    if (i > 0) {
      const prev = nodes[i - 1];
      const segLen = Math.hypot(n.x - prev.x, n.y - prev.y, n.z - prev.z);
      if ((n.y + prev.y) * 0.5 < WATER_LEVEL) {
        underwaterLen += segLen;
      }
      const dx = n.x - prev.x;
      const dz = n.z - prev.z;
      if (dx * dx + dz * dz > 0.25) {
        const yaw = Math.atan2(-dx, -dz);
        if (prevYaw !== null) {
          totalTurnRad += Math.abs(normalizeAngle(yaw - prevYaw));
        }
        prevYaw = yaw;
      }
    }
  }
  if (!Number.isFinite(peakAlt)) peakAlt = 0;
  const totalTurnDeg = (totalTurnRad * 180) / Math.PI;

  switch (rule.kind) {
    case 'max-altitude': {
      const violated = peakAlt > rule.targetValue;
      return {
        title: rule.title,
        description: rule.description,
        satisfied: !violated,
        violated,
        progressText: `Peak ${Math.round(peakAlt)}m / ${rule.targetValue}m max`,
      };
    }
    case 'require-modifier': {
      const req = rule.requiredModifier ?? 'boost';
      const hasMod = mods.has(req);
      const modLabel = ROAD_MODIFIER_META[req].label;
      return {
        title: rule.title,
        description: rule.description,
        satisfied: hasMod,
        violated: false,
        progressText: hasMod ? `${modLabel} linked` : `Need ${modLabel}`,
      };
    }
    case 'min-underwater-length': {
      const satisfied = underwaterLen >= rule.targetValue;
      return {
        title: rule.title,
        description: rule.description,
        satisfied,
        violated: false,
        progressText: `${Math.round(underwaterLen)}m / ${rule.targetValue}m underwater`,
      };
    }
    case 'min-peak-altitude': {
      const satisfied = peakAlt >= rule.targetValue;
      return {
        title: rule.title,
        description: rule.description,
        satisfied,
        violated: false,
        progressText: `Peak ${Math.round(peakAlt)}m / ${rule.targetValue}m`,
      };
    }
    case 'sea-and-sky': {
      const targetPeak = rule.secondaryValue ?? 24;
      const seaOk = underwaterLen >= rule.targetValue;
      const skyOk = peakAlt >= targetPeak;
      return {
        title: rule.title,
        description: rule.description,
        satisfied: seaOk && skyOk,
        violated: false,
        progressText: `Water ${Math.round(underwaterLen)}/${rule.targetValue}m · Sky ${Math.round(peakAlt)}/${targetPeak}m`,
      };
    }
    case 'unique-modifiers': {
      const satisfied = mods.size >= rule.targetValue;
      return {
        title: rule.title,
        description: rule.description,
        satisfied,
        violated: false,
        progressText: `${mods.size} / ${rule.targetValue} modifiers`,
      };
    }
    case 'max-road-length': {
      const violated = draw.totalLength > rule.targetValue;
      return {
        title: rule.title,
        description: rule.description,
        satisfied: !violated,
        violated,
        progressText: `${Math.round(draw.totalLength)}m / ${rule.targetValue}m max`,
      };
    }
    case 'min-total-turn': {
      const satisfied = totalTurnDeg >= rule.targetValue;
      return {
        title: rule.title,
        description: rule.description,
        satisfied,
        violated: false,
        progressText: `${Math.round(totalTurnDeg)}° / ${rule.targetValue}° turns`,
      };
    }
    case 'peak-and-modifiers': {
      const targetMods = rule.secondaryValue ?? 2;
      const peakOk = peakAlt >= rule.targetValue;
      const modsOk = mods.size >= targetMods;
      return {
        title: rule.title,
        description: rule.description,
        satisfied: peakOk && modsOk,
        violated: false,
        progressText: `Peak ${Math.round(peakAlt)}/${rule.targetValue}m · Mods ${mods.size}/${targetMods}`,
      };
    }
    case 'grand-master': {
      const targetMods = rule.secondaryValue ?? 2;
      const seaOk = underwaterLen >= 20;
      const peakOk = peakAlt >= rule.targetValue;
      const modsOk = mods.size >= targetMods;
      return {
        title: rule.title,
        description: rule.description,
        satisfied: seaOk && peakOk && modsOk,
        violated: false,
        progressText: `Dive ${Math.round(underwaterLen)}/20m · Peak ${Math.round(peakAlt)}/${rule.targetValue}m · Mods ${mods.size}/${targetMods}`,
      };
    }
  }
}

/**
 * The Finish Arch remains hidden and locked until ALL required Ink Rings are collected
 * AND the level's special road rule is satisfied!
 */
export function isInkFinishUnlocked(level: InkRoadLevel, draw: InkDrawState): boolean {
  const allRingsDone = level.keystones.every((k) => k.collected);
  if (!allRingsDone) return false;
  return evaluateInkRoadRule(level, draw).satisfied;
}

/**
 * Builds one of the 10 curated progressive Ink Road campaign levels onto the chosen sanctuary map,
 * orienting all Ink Rings cleanly along the course corridor and ensuring every obstacle & ring clears terrain.
 * Supports underwater Ink Rings (`rc.alt < 0`) positioned inside deep water basins (`ground < -9.5m`).
 */
export function generateInkCampaignLevel(
  levelNumber: number,
  mapId: WorldMapId,
  groundHeightFn: (x: number, z: number) => number,
  seedVariant = 0,
): InkRoadLevel {
  const spec = getInkLevelSpec(levelNumber);
  const rng = createSeededRng((levelNumber * 7919 + seedVariant * 104729) >>> 0);
  // Deterministic orientation on variant 0 so each level starts on a scenic lagoon sightline
  const azimuth =
    seedVariant === 0
      ? -Math.PI * 0.48 + (levelNumber - 1) * 0.38
      : rng() * Math.PI * 2;
  const sideFlip = seedVariant === 0 ? (levelNumber % 2 === 0 ? -1 : 1) : rng() > 0.5 ? 1 : -1;

  const halfChord = spec.chordDist * 0.5;
  const sx = Math.cos(azimuth + Math.PI) * halfChord;
  const sz = Math.sin(azimuth + Math.PI) * halfChord;
  const fx = Math.cos(azimuth) * halfChord;
  const fz = Math.sin(azimuth) * halfChord;

  const dx = fx - sx;
  const dz = fz - sz;
  const chordLen = Math.max(60, Math.hypot(dx, dz));
  const dirX = dx / chordLen;
  const dirZ = dz / chordLen;
  const perpX = -dirZ;
  const perpZ = dirX;
  const startYaw = Math.atan2(-dirX, -dirZ);

  const sy = Math.max(WATER_LEVEL + spec.startAlt, groundHeightFn(sx, sz) + 7.5);
  const fy = Math.max(WATER_LEVEL + spec.finishAlt, groundHeightFn(fx, fz) + 7.5);

  const obstacles: InkObstacle[] = spec.obstacleCoords.map((oc, idx) => {
    const ox = sx + dx * oc.t + perpX * sideFlip * oc.lat;
    const oz = sz + dz * oc.t + perpZ * sideFlip * oc.lat;
    const baseGround = Math.max(WATER_LEVEL, groundHeightFn(ox, oz));
    return {
      id: idx + 1,
      x: Number(ox.toFixed(1)),
      y: Number(baseGround.toFixed(1)),
      z: Number(oz.toFixed(1)),
      radius: oc.radius,
      height: oc.height,
    };
  });

  const isClear = (px: number, pz: number, extra: number): boolean => {
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      if (Math.hypot(px - ob.x, pz - ob.z) < ob.radius + extra) return false;
    }
    return true;
  };

  const keystones: InkKeystone[] = spec.ringCoords.map((rc, idx) => {
    let kx = sx + dx * rc.t + perpX * sideFlip * rc.lat;
    let kz = sz + dz * rc.t + perpZ * sideFlip * rc.lat;
    const latSign = rc.lat >= 0 ? sideFlip : -sideFlip;
    for (let step = 0; step < 5 && !isClear(kx, kz, 9.5); step++) {
      kx += perpX * latSign * 7;
      kz += perpZ * latSign * 7;
    }

    let ky: number;
    const wantsUnderwater = rc.alt < 0;
    if (wantsUnderwater) {
      // Search nearby radial offsets for deep water while preserving smooth forward track flow
      const prevW = idx === 0 ? { x: sx, z: sz } : { x: sx + dx * spec.ringCoords[idx - 1].t, z: sz + dz * spec.ringCoords[idx - 1].t };
      const chordLenSq = Math.max(1, dx * dx + dz * dz);
      const minProjT = Math.max(0.08, rc.t - 0.22);
      const maxProjT = Math.min(0.92, rc.t + 0.22);
      let bestX = kx;
      let bestZ = kz;
      const scoreWaterCandidate = (cx: number, cz: number) => {
        const gRing = groundHeightFn(cx, cz);
        const gMid1 = groundHeightFn((prevW.x + cx) * 0.5, (prevW.z + cz) * 0.5);
        const gMid2 = groundHeightFn(prevW.x * 0.25 + cx * 0.75, prevW.z * 0.25 + cz * 0.75);
        const detour = Math.hypot(cx - kx, cz - kz);
        const projT = ((cx - sx) * dx + (cz - sz) * dz) / chordLenSq;
        const projPenalty =
          projT < minProjT
            ? (minProjT - projT) * 28
            : projT > maxProjT
              ? (projT - maxProjT) * 28
              : 0;
        return gRing + Math.max(0, gMid1 + 2) * 1.2 + Math.max(0, gMid2 + 2) * 1.6 + detour * 0.025 + projPenalty;
      };
      let bestScore = Infinity;
      let bestGround = groundHeightFn(kx, kz);
      if (bestGround <= -2.2) {
        bestScore = scoreWaterCandidate(kx, kz);
      }
      if (bestGround > -2.4 || bestScore > -1.0) {
        for (let r = 14; r <= 340; r += 14) {
          for (let a = 0; a < 20; a++) {
            const ang = (a / 20) * Math.PI * 2;
            const cx = kx + Math.cos(ang) * r;
            const cz = kz + Math.sin(ang) * r;
            if (!isClear(cx, cz, 10.5)) continue;
            const g = groundHeightFn(cx, cz);
            if (g > -2.2) continue;
            const sc = scoreWaterCandidate(cx, cz);
            if (sc < bestScore) {
              bestScore = sc;
              bestGround = g;
              bestX = cx;
              bestZ = cz;
            }
          }
          if (bestGround <= -2.4 && bestScore < 6.0) break;
        }
      }
      kx = bestX;
      kz = bestZ;
      if (bestGround <= -7.0) {
        ky = Math.max(bestGround + 3.8, Math.min(WATER_LEVEL - 3.2, WATER_LEVEL + rc.alt));
      } else {
        const midY = (WATER_LEVEL + bestGround) * 0.5;
        ky = Math.max(bestGround + 1.0, Math.min(WATER_LEVEL - 1.0, midY));
      }
    } else {
      ky = Math.max(WATER_LEVEL + rc.alt, groundHeightFn(kx, kz) + 6.5);
    }

    return {
      id: idx + 1,
      x: Number(kx.toFixed(1)),
      y: Number(ky.toFixed(1)),
      z: Number(kz.toFixed(1)),
      yaw: startYaw,
      radius: spec.ringRadius,
      collected: false,
      isUnderwater: ky < WATER_LEVEL,
    };
  });

  // Align each Ink Ring to face smoothly along the local flight tangent
  for (let i = 0; i < keystones.length; i++) {
    const prevPt = i === 0 ? { x: sx, z: sz } : keystones[i - 1];
    const nextPt = i === keystones.length - 1 ? { x: fx, z: fz } : keystones[i + 1];
    keystones[i].yaw = Math.atan2(-(nextPt.x - prevPt.x), -(nextPt.z - prevPt.z));
  }

  const boostPads: InkBoostPad[] = spec.boostCoords.map((bc, idx) => {
    let bx = sx + dx * bc.t + perpX * sideFlip * bc.lat;
    let bz = sz + dz * bc.t + perpZ * sideFlip * bc.lat;
    const latSign = bc.lat >= 0 ? sideFlip : -sideFlip;
    for (let step = 0; step < 4 && !isClear(bx, bz, 7); step++) {
      bx += perpX * latSign * 6;
      bz += perpZ * latSign * 6;
    }
    const by =
      bc.alt < 0
        ? Math.max(groundHeightFn(bx, bz) + 3.0, WATER_LEVEL + bc.alt)
        : Math.max(WATER_LEVEL + bc.alt, groundHeightFn(bx, bz) + 6.0);
    const modifierType: RoadModifierType =
      bc.modifierType ?? ROAD_MODIFIER_ORDER[idx % ROAD_MODIFIER_ORDER.length];
    return {
      id: idx + 1,
      x: Number(bx.toFixed(1)),
      y: Number(by.toFixed(1)),
      z: Number(bz.toFixed(1)),
      yaw: startYaw,
      radius: 8.6,
      modifierType,
    };
  });

  const inkOrbs: InkOrb[] = spec.orbCoords.map((oc, idx) => {
    let ox = sx + dx * oc.t + perpX * sideFlip * oc.lat;
    let oz = sz + dz * oc.t + perpZ * sideFlip * oc.lat;
    const latSign = oc.lat >= 0 ? sideFlip : -sideFlip;
    for (let step = 0; step < 4 && !isClear(ox, oz, 6.5); step++) {
      ox += perpX * latSign * 6;
      oz += perpZ * latSign * 6;
    }
    const oy =
      oc.alt < 0
        ? Math.max(groundHeightFn(ox, oz) + 3.2, WATER_LEVEL + oc.alt)
        : Math.max(WATER_LEVEL + oc.alt, groundHeightFn(ox, oz) + 6.0);
    return {
      id: idx + 1,
      x: Number(ox.toFixed(1)),
      y: Number(oy.toFixed(1)),
      z: Number(oz.toFixed(1)),
      radius: 6.5,
      inkRestore: 45,
      collected: false,
    };
  });

  // Compute route length estimate through Start -> all Ink Rings -> Finish
  let estLen = 0;
  let prevP = { x: sx, y: sy, z: sz };
  for (const ks of keystones) {
    estLen += Math.hypot(ks.x - prevP.x, ks.y - prevP.y, ks.z - prevP.z);
    prevP = ks;
  }
  estLen += Math.hypot(fx - prevP.x, fy - prevP.y, fz - prevP.z);

  const lastRing = keystones[keystones.length - 1];
  const finishYaw = lastRing
    ? Math.atan2(-(fx - lastRing.x), -(fz - lastRing.z))
    : startYaw;

  return {
    seed: (spec.levelNumber * 1000 + seedVariant) >>> 0,
    mapId,
    levelNumber: spec.levelNumber,
    title: spec.title,
    difficulty: spec.difficulty,
    roadRule: spec.roadRule,
    start: { x: Number(sx.toFixed(1)), y: Number(sy.toFixed(1)), z: Number(sz.toFixed(1)), yaw: startYaw },
    finish: {
      x: Number(fx.toFixed(1)),
      y: Number(fy.toFixed(1)),
      z: Number(fz.toFixed(1)),
      radius: 14.0,
      yaw: finishYaw,
    },
    obstacles,
    keystones,
    boostPads,
    inkOrbs,
    inkMax: Math.round(estLen * 1.65),
    worldRadius: spec.worldRadius,
  };
}

/** Builds a smooth S-curve Catmull-Rom polyline through Start -> all Ink Rings -> Finish for racing & previews */
export function buildScenicTestRoadNodes(
  level: InkRoadLevel,
  groundHeightFn?: (x: number, z: number) => number,
): RoadNode[] {
  const rawWaypoints: Array<{ x: number; y: number; z: number }> = [
    { x: level.start.x, y: level.start.y - ROAD_Y_OFFSET, z: level.start.z },
  ];

  // Weave cleanly through every Ink Ring in sequence, inserting boost pads that sit on that segment's deck
  const usedBoosts = new Set<number>();
  for (let k = 0; k < level.keystones.length; k++) {
    const ks = level.keystones[k];
    const prev = rawWaypoints[rawWaypoints.length - 1];
    const segDx = ks.x - prev.x;
    const segDz = ks.z - prev.z;
    const segLen = Math.hypot(segDx, segDz);
    const segMatches: Array<{ idx: number; proj: number; x: number; y: number; z: number }> = [];
    if (segLen > 12) {
      for (let b = 0; b < level.boostPads.length; b++) {
        if (usedBoosts.has(b)) continue;
        const bp = level.boostPads[b];
        const proj = ((bp.x - prev.x) * segDx + (bp.z - prev.z) * segDz) / (segLen * segLen);
        const perp = Math.abs((bp.x - prev.x) * (-segDz / segLen) + (bp.z - prev.z) * (segDx / segLen));
        const expectedDeckY = (prev.y + ROAD_Y_OFFSET) + (ks.y - (prev.y + ROAD_Y_OFFSET)) * proj;
        const dy = Math.abs(bp.y - expectedDeckY);
        if (proj > 0.18 && proj < 0.82 && perp < 28 && dy < 7.5) {
          segMatches.push({ idx: b, proj, x: bp.x, y: bp.y - ROAD_Y_OFFSET, z: bp.z });
        }
      }
      segMatches.sort((a, b) => a.proj - b.proj);
      for (const m of segMatches) {
        rawWaypoints.push({ x: m.x, y: m.y, z: m.z });
        usedBoosts.add(m.idx);
      }
    }
    rawWaypoints.push({ x: ks.x, y: ks.y - ROAD_Y_OFFSET, z: ks.z });
  }
  rawWaypoints.push({ x: level.finish.x, y: level.finish.y - ROAD_Y_OFFSET, z: level.finish.z });

  // Insert mid-segment crest control points if an island hill sits between two waypoints so the road arches over terrain!
  const waypoints: Array<{ x: number; y: number; z: number }> = [rawWaypoints[0]];
  for (let i = 0; i < rawWaypoints.length - 1; i++) {
    const a = rawWaypoints[i];
    const b = rawWaypoints[i + 1];
    if (groundHeightFn) {
      const mx = (a.x + b.x) * 0.5;
      const mz = (a.z + b.z) * 0.5;
      const myLinear = (a.y + b.y) * 0.5;
      const gMid = groundHeightFn(mx, mz);
      if (gMid + 2.8 > myLinear) {
        waypoints.push({ x: mx, y: gMid + 3.2, z: mz });
      }
    }
    waypoints.push(b);
  }

  const nodes: RoadNode[] = [];
  let total = 0;
  const subSteps = 28;
  for (let seg = 0; seg < waypoints.length - 1; seg++) {
    const p0 = waypoints[Math.max(0, seg - 1)];
    const p1 = waypoints[seg];
    const p2 = waypoints[seg + 1];
    const p3 = waypoints[Math.min(waypoints.length - 1, seg + 2)];
    const startStep = seg === 0 ? 0 : 1;
    for (let s = startStep; s <= subSteps; s++) {
      const t = s / subSteps;
      const t2 = t * t;
      const t3 = t2 * t;
      const catmull = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b +
          (-a + c) * t +
          (2 * a - 5 * b + 4 * c - d) * t2 +
          (-a + 3 * b - 3 * c + d) * t3);
      const x = catmull(p0.x, p1.x, p2.x, p3.x);
      const z = catmull(p0.z, p1.z, p2.z, p3.z);
      // Allow road deck to dive smoothly underwater over deep basins while clearing solid terrain/seafloor!
      const minFloorY = groundHeightFn ? groundHeightFn(x, z) + 1.8 : -16.5;
      const y = Math.max(minFloorY, catmull(p0.y, p1.y, p2.y, p3.y));
      if (nodes.length > 0) {
        const prev = nodes[nodes.length - 1];
        total += Math.hypot(x - prev.x, y - prev.y, z - prev.z);
      }
      let matchedMod: RoadModifierType | undefined;
      for (let b = 0; b < level.boostPads.length; b++) {
        const bp = level.boostPads[b];
        if (Math.hypot(x - bp.x, z - bp.z) <= bp.radius + 5.0) {
          matchedMod = bp.modifierType;
          break;
        }
      }
      // Cycle across Cyan Speed, Gold Aero, and Emerald Control lanes so preview roads showcase all 3 hologram road types
      const zonePhase = Math.floor(total / 55) % 3;
      const previewRoadType: 'speed' | 'aerial' | 'control' =
        zonePhase === 0 ? 'speed' : zonePhase === 1 ? 'aerial' : 'control';
      nodes.push({
        x,
        y,
        z,
        dist: total,
        isBoost: Boolean(matchedMod),
        modifier: matchedMod,
        roadType: previewRoadType,
      });
    }
  }
  return nodes;
}

/**
 * Smooths raw drawn polyline nodes via Catmull-Rom spline subdivision before kart racing
 * so hand-drawn bends (above or below water) become crisp sweeping highway curves with clean normals & curbs.
 */
export function smoothRoadNodesForRacing(rawNodes: ReadonlyArray<RoadNode>): RoadNode[] {
  if (rawNodes.length <= 2) {
    return rawNodes.map((n) => ({ ...n }));
  }

  // Split into continuous road chunks at intentional `gapBreak` boundaries so floating jump gaps stay crisp!
  const chunks: RoadNode[][] = [];
  let currentChunk: RoadNode[] = [rawNodes[0]];
  for (let i = 1; i < rawNodes.length; i++) {
    const node = rawNodes[i];
    if (node.gapBreak) {
      chunks.push(currentChunk);
      currentChunk = [node];
    } else {
      currentChunk.push(node);
    }
  }
  chunks.push(currentChunk);

  const out: RoadNode[] = [];
  let total = 0;

  for (let c = 0; c < chunks.length; c++) {
    const chunk = chunks[c];
    if (chunk.length <= 2) {
      for (let i = 0; i < chunk.length; i++) {
        const n = chunk[i];
        const isChunkStartGap = c > 0 && i === 0;
        if (out.length > 0 && !isChunkStartGap) {
          const prev = out[out.length - 1];
          total += Math.hypot(n.x - prev.x, n.y - prev.y, n.z - prev.z);
        } else if (isChunkStartGap) {
          total += 2.0; // small monotonic dist step across floating jump gap
        }
        out.push({ ...n, dist: total, gapBreak: isChunkStartGap ? true : undefined });
      }
      continue;
    }

    // Downsample very close points (< 3.4m) inside this continuous chunk while preserving road-type & roll twists!
    const control: RoadNode[] = [chunk[0]];
    for (let i = 1; i < chunk.length - 1; i++) {
      const prev = control[control.length - 1];
      const cur = chunk[i];
      const roadTypeChanged = cur.roadType !== prev.roadType;
      const rollDelta = Math.abs(normalizeAngle((cur.roll ?? 0) - (prev.roll ?? 0)));
      if (
        roadTypeChanged ||
        rollDelta >= 0.22 ||
        Math.hypot(cur.x - prev.x, cur.y - prev.y, cur.z - prev.z) >= 3.4
      ) {
        control.push(cur);
      }
    }
    control.push(chunk[chunk.length - 1]);

    if (control.length < 3) {
      for (let i = 0; i < chunk.length; i++) {
        const n = chunk[i];
        const isChunkStartGap = c > 0 && i === 0;
        if (out.length > 0 && !isChunkStartGap) {
          const prev = out[out.length - 1];
          total += Math.hypot(n.x - prev.x, n.y - prev.y, n.z - prev.z);
        } else if (isChunkStartGap) {
          total += 2.0;
        }
        out.push({ ...n, dist: total, gapBreak: isChunkStartGap ? true : undefined });
      }
      continue;
    }

    // Unwrap control node roll angles continuously so 360-degree corkscrew rolls interpolate smoothly with zero ±PI jump!
    const unwrappedRolls: number[] = new Array(control.length);
    unwrappedRolls[0] = control[0].roll ?? 0;
    for (let i = 1; i < control.length; i++) {
      const prevR = unwrappedRolls[i - 1];
      const rawR = control[i].roll ?? 0;
      unwrappedRolls[i] = prevR + normalizeAngle(rawR - prevR);
    }

    for (let seg = 0; seg < control.length - 1; seg++) {
      const i0 = Math.max(0, seg - 1);
      const i1 = seg;
      const i2 = seg + 1;
      const i3 = Math.min(control.length - 1, seg + 2);
      const p0 = control[i0];
      const p1 = control[i1];
      const p2 = control[i2];
      const p3 = control[i3];
      const r0 = unwrappedRolls[i0];
      const r1 = unwrappedRolls[i1];
      const r2 = unwrappedRolls[i2];
      const r3 = unwrappedRolls[i3];
      const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z);
      const subSteps = Math.max(2, Math.min(8, Math.ceil(segLen / 1.8)));
      const startStep = seg === 0 ? 0 : 1;

      for (let s = startStep; s <= subSteps; s++) {
        const t = s / subSteps;
        const t2 = t * t;
        const t3 = t2 * t;
        const catmull = (a: number, b: number, cVal: number, d: number) =>
          0.5 *
          (2 * b +
            (-a + cVal) * t +
            (2 * a - 5 * b + 4 * cVal - d) * t2 +
            (-a + 3 * b - 3 * cVal + d) * t3);
        const x = catmull(p0.x, p1.x, p2.x, p3.x);
        const y = Math.max(-16.5, catmull(p0.y, p1.y, p2.y, p3.y));
        const z = catmull(p0.z, p1.z, p2.z, p3.z);
        const roll = catmull(r0, r1, r2, r3);
        const isChunkStartGap = c > 0 && seg === 0 && s === 0;
        if (out.length > 0 && !isChunkStartGap) {
          const prev = out[out.length - 1];
          total += Math.hypot(x - prev.x, y - prev.y, z - prev.z);
        } else if (isChunkStartGap) {
          total += 2.0;
        }
        // Preserve boost, modifier & 3-color roadType from original dense nodes near this sample
        let modifier: RoadModifierType | undefined = p1.modifier ?? p2.modifier;
        let isBoost = p1.isBoost || p2.isBoost || Boolean(modifier);
        const roadType = t < 0.5 ? (p1.roadType ?? p2.roadType) : (p2.roadType ?? p1.roadType);
        if (!modifier) {
          for (let k = 0; k < rawNodes.length; k++) {
            if (rawNodes[k].modifier || rawNodes[k].isBoost) {
              const dx = x - rawNodes[k].x;
              const dz = z - rawNodes[k].z;
              if (dx * dx + dz * dz <= 42) {
                modifier = rawNodes[k].modifier ?? 'boost';
                isBoost = true;
                break;
              }
            }
          }
        }
        out.push({
          x,
          y,
          z,
          dist: total,
          roll,
          isBoost,
          modifier,
          roadType,
          gapBreak: isChunkStartGap ? true : undefined,
        });
      }
    }
  }
  return out;
}

export function createInitialInkDrawState(level: InkRoadLevel): InkDrawState {
  const startRoadY = Math.max(-16.5, level.start.y - ROAD_Y_OFFSET);
  return {
    nodes: [
      {
        x: level.start.x,
        y: startRoadY,
        z: level.start.z,
        dist: 0,
        roll: 0,
        isBoost: false,
        roadType: 'speed',
      },
    ],
    inkRemaining: level.inkMax,
    inkMax: level.inkMax,
    totalLength: 0,
    blockedWarningTimer: 0,
    finishNeedsKeystonesTimer: 0,
    finishNeedsRuleTimer: 0,
    outOfInk: false,
    completedDraw: false,
    isPainting: false,
    wasGapPending: false,
  };
}

export function checkObstacleHit(
  x: number,
  y: number,
  z: number,
  obstacles: InkObstacle[],
  margin = 1.6,
): InkObstacle | null {
  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    if (y > ob.y + ob.height) continue;
    const dx = x - ob.x;
    const dz = z - ob.z;
    const r = ob.radius + margin;
    if (dx * dx + dz * dz <= r * r) {
      return ob;
    }
  }
  return null;
}

/**
 * Resolves spirit movement in Ink Road drawing phase:
 * - Pushes spirit softly outside obstacle cylinders and flags warning if touched.
 * - Appends road nodes below the spirit (`spiritY - ROAD_Y_OFFSET`) every 1.35m (including underwater dives!).
 * - Collects Ink Orbs, marks Keystone Shrines, and marks Boost segments.
 * - Completes draw stage when reaching Finish Line with all Keystones linked!
 */
export function updateInkDrawingStep(
  draw: InkDrawState,
  level: InkRoadLevel,
  spiritX: number,
  spiritY: number,
  spiritZ: number,
  dt: number,
  groundHeightFn?: (x: number, z: number) => number,
  options?: {
    limitedInk?: boolean;
    paintHeld?: boolean;
    activeRoadType?: 'speed' | 'aerial' | 'control';
    roll?: number;
  },
): {
  pushX: number | null;
  pushZ: number | null;
  nodeAdded: boolean;
  orbCollected: InkOrb | null;
  keystoneCollected: InkKeystone | null;
  boostMarked: boolean;
  modifierMarked: RoadModifierType | null;
  finishedDraw: boolean;
} {
  draw.blockedWarningTimer = Math.max(0, draw.blockedWarningTimer - dt);
  draw.finishNeedsKeystonesTimer = Math.max(0, draw.finishNeedsKeystonesTimer - dt);
  draw.finishNeedsRuleTimer = Math.max(0, draw.finishNeedsRuleTimer - dt);

  const limitedInk = Boolean(options?.limitedInk);
  const paintHeld = options?.paintHeld ?? true;
  const activeRoadType = options?.activeRoadType;
  const flyerRoll = options?.roll ?? 0;

  let resolvedX = spiritX;
  let resolvedZ = spiritZ;
  let pushX: number | null = null;
  let pushZ: number | null = null;

  // 1. Obstacle collision push-out (keeps spirit/drone gliding smoothly around pillars)
  const hitOb = checkObstacleHit(resolvedX, spiritY, resolvedZ, level.obstacles, 1.8);
  if (hitOb) {
    const dx = resolvedX - hitOb.x;
    const dz = resolvedZ - hitOb.z;
    const d = Math.max(0.01, Math.hypot(dx, dz));
    const pushR = hitOb.radius + 2.1;
    resolvedX = hitOb.x + (dx / d) * pushR;
    resolvedZ = hitOb.z + (dz / d) * pushR;
    pushX = resolvedX;
    pushZ = resolvedZ;
    draw.blockedWarningTimer = 0.8;
  }

  let orbCollected: InkOrb | null = null;
  let keystoneCollected: InkKeystone | null = null;
  let boostMarked = false;
  let modifierMarked: RoadModifierType | null = null;

  // Check Ink Dewdrop Orb collection (refills +28% ink in limited-ink mode, or keeps full in unlimited mode)
  for (let i = 0; i < level.inkOrbs.length; i++) {
    const orb = level.inkOrbs[i];
    if (orb.collected) continue;
    const d = Math.hypot(resolvedX - orb.x, spiritY - orb.y, resolvedZ - orb.z);
    if (d <= orb.radius + 2.4) {
      orb.collected = true;
      if (limitedInk) {
        const refill = Math.max(orb.inkRestore, Math.round(draw.inkMax * 0.28));
        draw.inkRemaining = Math.min(draw.inkMax, draw.inkRemaining + refill);
      } else {
        draw.inkRemaining = draw.inkMax;
      }
      draw.outOfInk = draw.inkRemaining <= 0.5;
      orbCollected = orb;
    }
  }

  // Check Keystone Shrine linking (above or below water!)
  for (let i = 0; i < level.keystones.length; i++) {
    const ks = level.keystones[i];
    if (ks.collected) continue;
    const d = Math.hypot(resolvedX - ks.x, spiritY - ks.y, resolvedZ - ks.z);
    if (d <= ks.radius + 3.0) {
      ks.collected = true;
      keystoneCollected = ks;
    }
  }

  // Check if passing through a fixed-color Modifier Ring
  let nearModifier: RoadModifierType | undefined;
  for (let i = 0; i < level.boostPads.length; i++) {
    const bp = level.boostPads[i];
    const d = Math.hypot(resolvedX - bp.x, spiritY - bp.y, resolvedZ - bp.z);
    if (d <= bp.radius + 3.4) {
      nearModifier = bp.modifierType;
      break;
    }
  }

  const minFloorY = groundHeightFn ? groundHeightFn(resolvedX, resolvedZ) + 1.0 : -16.5;
  const roadY = Math.max(minFloorY, spiritY - ROAD_Y_OFFSET);

  // 2. Append road node: in limitedInk mode, only lay ink while holding the Paint button and ink remains!
  let nodeAdded = false;
  const lastNode = draw.nodes[draw.nodes.length - 1];
  const segDist = Math.hypot(
    resolvedX - lastNode.x,
    roadY - lastNode.y,
    resolvedZ - lastNode.z,
  );

  if (limitedInk) {
    if (!paintHeld) {
      draw.isPainting = false;
      // Only flag a real floating jump gap if we already drew past the starting launch pad
      if (draw.nodes.length >= 2) {
        draw.wasGapPending = true;
      }
    } else if (draw.inkRemaining <= 0.5) {
      draw.isPainting = false;
      draw.outOfInk = true;
    } else {
      draw.isPainting = true;
      draw.outOfInk = false;
      const startingFreshIsland = Boolean(draw.wasGapPending);
      if (startingFreshIsland) {
        if (segDist >= DRAW_NODE_SPACING * 1.4) {
          // Create a clean floating jump gap — don't waste ink on empty air, only charge a tiny 1.2m anchor!
          const anchorCost = Math.min(draw.inkRemaining, 1.2);
          draw.inkRemaining = Math.max(0, draw.inkRemaining - anchorCost);
          const nextTotal = draw.totalLength + 2.0;
          draw.nodes.push({
            x: resolvedX,
            y: roadY,
            z: resolvedZ,
            dist: nextTotal,
            roll: flyerRoll,
            isBoost: Boolean(nearModifier),
            modifier: nearModifier,
            roadType: activeRoadType ?? 'speed',
            gapBreak: true,
            orbCollectedId: orbCollected?.id,
            keystoneCollectedId: keystoneCollected?.id,
          });
          draw.totalLength = nextTotal;
          draw.wasGapPending = false;
          draw.outOfInk = draw.inkRemaining <= 0.5;
          nodeAdded = true;
          if (nearModifier) {
            boostMarked = true;
            modifierMarked = nearModifier;
          }
        }
      } else if (segDist >= DRAW_NODE_SPACING) {
        const inkCost = Math.min(draw.inkRemaining, segDist);
        draw.inkRemaining = Math.max(0, draw.inkRemaining - inkCost);
        const nextTotal = draw.totalLength + segDist;
        draw.nodes.push({
          x: resolvedX,
          y: roadY,
          z: resolvedZ,
          dist: nextTotal,
          roll: flyerRoll,
          isBoost: Boolean(nearModifier),
          modifier: nearModifier,
          roadType: activeRoadType ?? 'speed',
          orbCollectedId: orbCollected?.id,
          keystoneCollectedId: keystoneCollected?.id,
        });
        draw.totalLength = nextTotal;
        draw.outOfInk = draw.inkRemaining <= 0.5;
        nodeAdded = true;
        if (nearModifier) {
          boostMarked = true;
          modifierMarked = nearModifier;
        }
      }
    }
  } else {
    draw.isPainting = true;
    draw.wasGapPending = false;
    if (segDist >= DRAW_NODE_SPACING) {
      const nextTotal = draw.totalLength + segDist;
      draw.nodes.push({
        x: resolvedX,
        y: roadY,
        z: resolvedZ,
        dist: nextTotal,
        roll: flyerRoll,
        isBoost: Boolean(nearModifier),
        modifier: nearModifier,
        roadType: activeRoadType,
        orbCollectedId: orbCollected?.id,
        keystoneCollectedId: keystoneCollected?.id,
      });
      draw.inkRemaining = draw.inkMax;
      draw.outOfInk = false;
      draw.totalLength = nextTotal;
      nodeAdded = true;
      if (nearModifier) {
        boostMarked = true;
        modifierMarked = nearModifier;
      }
    }
  }

  // 3. Check Finish Portal arrival (only active when ALL required rings & the level road rule are met!)
  let finishedDraw = false;
  const distToFinish = Math.hypot(
    resolvedX - level.finish.x,
    spiritY - level.finish.y,
    resolvedZ - level.finish.z,
  );
  if (distToFinish <= level.finish.radius + 1.5 && draw.nodes.length >= 4) {
    const allKeystonesDone = level.keystones.every((k) => k.collected);
    const ruleStatus = evaluateInkRoadRule(level, draw);
    if (allKeystonesDone && ruleStatus.satisfied) {
      // Snap final road node cleanly to the Finish Portal deck height
      const tail = draw.nodes[draw.nodes.length - 1];
      const finishDeckY = Math.max(-16.5, level.finish.y - ROAD_Y_OFFSET);
      const finalSeg = Math.hypot(
        level.finish.x - tail.x,
        finishDeckY - tail.y,
        level.finish.z - tail.z,
      );
      if (finalSeg > 0.5) {
        const wasGap = Boolean(draw.wasGapPending && finalSeg > 14);
        draw.nodes.push({
          x: level.finish.x,
          y: finishDeckY,
          z: level.finish.z,
          dist: draw.totalLength + (wasGap ? 2.0 : finalSeg),
          roll: 0,
          isBoost: false,
          roadType: activeRoadType ?? tail.roadType,
          gapBreak: wasGap ? true : undefined,
        });
        draw.totalLength += wasGap ? 2.0 : finalSeg;
      }
      draw.completedDraw = true;
      finishedDraw = true;
    } else if (!allKeystonesDone) {
      draw.finishNeedsKeystonesTimer = 1.6;
    } else {
      draw.finishNeedsRuleTimer = 1.8;
    }
  }

  return {
    pushX,
    pushZ,
    nodeAdded,
    orbCollected,
    keystoneCollected,
    boostMarked,
    modifierMarked,
    finishedDraw,
  };
}

export interface InkTopDownBrushInput {
  /** Horizontal screen direction: -1 = left on screen, +1 = right on screen */
  screenX: number;
  /** Vertical screen direction: +1 = up/forward on screen, -1 = down/back on screen */
  screenForward: number;
  /** Manual vertical altitude control: +1 = rise up toward sky, -1 = dive underwater */
  verticalInput: number;
  /** Optional gentle glide boost (Shift / RT) */
  fastGlide?: boolean;
  /** Top-down camera forward yaw (radians) */
  cameraYaw: number;
}

export interface InkTopDownTarget {
  x: number;
  y: number;
  z: number;
}

export interface InkTopDownBrushState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  yawRate: number;
  pitchRate: number;
  rollRate: number;
  speed: number;
  accel: number;
  elapsed: number;
  slipAngle: number;
  angleOfAttack: number;
  gLoad: number;
  windStreamFactor: number;
  skimIntensity: number;
  surgeFactor: number;
  cloudFactor: number;
  thermalFactor: number;
  flapIntensity: number;
  tailPhase: number;
  isSwimming: boolean;
  swimFactor: number;
  submersionDepth: number;
}

/**
 * Serene, chill top-down puzzle brush physics for Ink Road Drawing:
 * - WASD / Left Stick moves directly across the top-down canvas (screen-space XZ).
 * - Releasing input glides calmly to a stop so the player can pause, think, and plan curves.
 * - Q/E (or LB/RB / mobile Rise & Dive) adjusts 3D elevation smoothly, while nearby rings & orbs
 *   provide gentle vertical guidance so you never miss targets vertically from overhead view.
 */
export function stepInkTopDownBrush<T extends InkTopDownBrushState>(
  prev: T,
  input: InkTopDownBrushInput,
  groundHeightAt: (x: number, z: number) => number,
  targets: ReadonlyArray<InkTopDownTarget>,
  worldRadius: number,
  dt: number,
  ceilingHeight = 58,
): T {
  const cdt = Math.min(0.05, Math.max(0.001, dt));
  const dampVal = (cur: number, tgt: number, rate: number) =>
    cur + (tgt - cur) * (1 - Math.exp(-rate * cdt));
  const dampAng = (cur: number, tgt: number, rate: number) =>
    cur + normalizeAngle(tgt - cur) * (1 - Math.exp(-rate * cdt));

  const sx = clamp(input.screenX, -1, 1);
  const sf = clamp(input.screenForward, -1, 1);
  const vIn = clamp(input.verticalInput, -1, 1);

  const camFwdX = -Math.sin(input.cameraYaw);
  const camFwdZ = -Math.cos(input.cameraYaw);
  const camRightX = Math.cos(input.cameraYaw);
  const camRightZ = -Math.sin(input.cameraYaw);

  const rawDirX = camRightX * sx + camFwdX * sf;
  const rawDirZ = camRightZ * sx + camFwdZ * sf;
  const rawMag = Math.hypot(rawDirX, rawDirZ);
  const clampedMag = Math.min(1, rawMag);

  const maxSpeed = input.fastGlide ? 24.5 : 18.5;
  let targetVx = 0;
  let targetVz = 0;
  let targetYaw = prev.yaw;

  if (rawMag > 0.04) {
    const nx = rawDirX / rawMag;
    const nz = rawDirZ / rawMag;
    const targetHorizSpeed = maxSpeed * Math.pow(clampedMag, 0.85);
    targetVx = nx * targetHorizSpeed;
    targetVz = nz * targetHorizSpeed;
    targetYaw = Math.atan2(-nx, -nz);
  }

  const accelRate = rawMag > 0.04 ? 6.4 : 6.8;
  let vx = dampVal(prev.vx, targetVx, accelRate);
  let vz = dampVal(prev.vz, targetVz, accelRate);
  if (rawMag <= 0.04 && Math.hypot(vx, vz) < 0.08) {
    vx = 0;
    vz = 0;
  }

  const prevYaw = prev.yaw;
  const yaw = rawMag > 0.04 ? dampAng(prev.yaw, targetYaw, 7.6) : prev.yaw;
  const yawDelta = normalizeAngle(yaw - prevYaw);
  const yawRate = yawDelta / cdt;

  // Vertical elevation: explicit Rise/Dive takes priority; otherwise gently guide toward nearby ring/orb height
  let targetVy = 0;
  if (Math.abs(vIn) > 0.04) {
    targetVy = vIn * 14.0;
  } else if (targets.length > 0) {
    let bestTarget: InkTopDownTarget | null = null;
    let bestD2 = 34 * 34;
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      const dx = t.x - prev.x;
      const dz = t.z - prev.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestTarget = t;
      }
    }
    if (bestTarget) {
      const altDiff = bestTarget.y - prev.y;
      const moveWeight = rawMag > 0.04 ? 1.0 : 0.35;
      targetVy = clamp(altDiff * 2.1 * moveWeight, -8.5, 8.5);
    }
  }

  let vy = dampVal(prev.vy, targetVy, Math.abs(vIn) > 0.04 ? 8.5 : 5.5);
  if (Math.abs(vIn) <= 0.04 && Math.abs(targetVy) < 0.12 && Math.abs(vy) < 0.06) {
    vy = 0;
  }

  let x = prev.x + vx * cdt;
  let y = prev.y + vy * cdt;
  let z = prev.z + vz * cdt;

  // Soft circular boundary so painter stays cleanly inside puzzle airspace
  const maxR = Math.max(80, worldRadius);
  const horizR = Math.hypot(x, z);
  if (horizR > maxR) {
    const scale = maxR / horizR;
    x *= scale;
    z *= scale;
    const nx = x / maxR;
    const nz = z / maxR;
    const outward = vx * nx + vz * nz;
    if (outward > 0) {
      vx -= nx * outward;
      vz -= nz * outward;
    }
  }

  const groundY = groundHeightAt(x, z);
  const minFloorY = groundY + 2.2;
  const maxCeilY = Math.max(minFloorY + 12, ceilingHeight);
  if (y < minFloorY) {
    y = minFloorY;
    if (vy < 0) vy = 0;
  } else if (y > maxCeilY) {
    y = maxCeilY;
    if (vy > 0) vy = 0;
  }

  const horizSpeed = Math.hypot(vx, vz);
  const speed = Math.hypot(vx, vy, vz);
  const accel = (speed - prev.speed) / cdt;

  // Gentle, chill lean & pitch (never violent fighter-jet banking!)
  const targetRoll = clamp(yawRate * 0.14, -0.28, 0.28);
  const targetPitch = clamp(Math.atan2(vy, Math.max(7.5, horizSpeed)) * 0.55, -0.45, 0.45);
  const roll = dampVal(prev.roll, targetRoll, 7.5);
  const pitch = dampVal(prev.pitch, targetPitch, 7.5);
  const pitchRate = (pitch - prev.pitch) / cdt;
  const rollRate = (roll - prev.roll) / cdt;

  const isSwimming = y < WATER_LEVEL - 0.15;
  const submersionDepth = isSwimming ? clamp((WATER_LEVEL - y) / 8.0, 0, 1) : 0;
  const swimFactor = dampVal(prev.swimFactor, isSwimming ? 1 : 0, 5.5);
  const elapsed = prev.elapsed + cdt;
  const tailPhase = prev.tailPhase + cdt * (2.6 + horizSpeed * 0.14);
  const flapIntensity = dampVal(prev.flapIntensity, 0.12 + clampedMag * 0.24, 5.0);

  return {
    ...prev,
    x,
    y,
    z,
    vx,
    vy,
    vz,
    yaw,
    pitch,
    roll,
    yawRate,
    pitchRate,
    rollRate,
    speed,
    accel,
    elapsed,
    slipAngle: 0,
    angleOfAttack: 0,
    gLoad: 0,
    windStreamFactor: 0,
    skimIntensity: 0,
    surgeFactor: input.fastGlide && clampedMag > 0.1 ? 0.35 : 0,
    cloudFactor: 0,
    thermalFactor: 0,
    flapIntensity,
    tailPhase,
    isSwimming,
    swimFactor,
    submersionDepth,
  };
}

/**
 * Rewinds the drawn road by `rewindMeters` (for puzzle iteration & artist undo),
 * refunding spent ink and restoring any unlinked orbs/keystones past the cut point.
 */
export function rewindInkRoad(
  draw: InkDrawState,
  level: InkRoadLevel,
  rewindMeters = 14,
  limitedInk = false,
): { rewound: boolean; anchorNode: RoadNode } {
  if (draw.nodes.length <= 2) {
    const root = draw.nodes[0];
    draw.inkRemaining = level.inkMax;
    draw.totalLength = 0;
    draw.outOfInk = false;
    draw.wasGapPending = false;
    level.keystones.forEach((k) => {
      k.collected = false;
    });
    level.inkOrbs.forEach((o) => {
      o.collected = false;
    });
    return { rewound: false, anchorNode: root };
  }

  const prevTotal = draw.totalLength;
  const targetDist = Math.max(0, draw.totalLength - rewindMeters);
  while (draw.nodes.length > 1 && draw.nodes[draw.nodes.length - 1].dist > targetDist) {
    const removed = draw.nodes.pop()!;
    if (removed.keystoneCollectedId != null) {
      const ks = level.keystones.find((k) => k.id === removed.keystoneCollectedId);
      if (ks) ks.collected = false;
    }
    if (removed.orbCollectedId != null) {
      const orb = level.inkOrbs.find((o) => o.id === removed.orbCollectedId);
      if (orb) orb.collected = false;
    }
  }

  const anchor = draw.nodes[draw.nodes.length - 1];
  const refunded = Math.max(0, prevTotal - anchor.dist);
  draw.totalLength = anchor.dist;
  draw.inkRemaining = limitedInk
    ? Math.min(draw.inkMax, draw.inkRemaining + refunded)
    : draw.inkMax;
  draw.outOfInk = draw.inkRemaining <= 0.5;
  draw.wasGapPending = false;
  draw.completedDraw = false;

  return { rewound: true, anchorNode: anchor };
}

export interface RoadSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  yaw: number;
  slope: number;
  isBoost: boolean;
  curvature: number;
}

/** Samples position, forward tangent, slope, curvature & boost status along the drawn road */
export function sampleRoadAtDistance(nodes: ReadonlyArray<RoadNode>, progressDist: number): RoadSample {
  if (nodes.length < 2) {
    const n = nodes[0] ?? { x: 0, y: 8, z: 0, dist: 0, isBoost: false };
    return {
      x: n.x,
      y: n.y,
      z: n.z,
      tx: 0,
      ty: 0,
      tz: -1,
      yaw: 0,
      slope: 0,
      isBoost: false,
      curvature: 0,
    };
  }

  const maxDist = nodes[nodes.length - 1].dist;
  const d = clamp(progressDist, 0, maxDist);

  let idx = 0;
  for (let i = 0; i < nodes.length - 1; i++) {
    if (d <= nodes[i + 1].dist || i === nodes.length - 2) {
      idx = i;
      break;
    }
  }

  const a = nodes[idx];
  const b = nodes[idx + 1];
  const span = Math.max(0.001, b.dist - a.dist);
  const t = clamp((d - a.dist) / span, 0, 1);

  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const z = a.z + (b.z - a.z) * t;

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const len = Math.max(0.001, Math.hypot(dx, dy, dz));
  const tx = dx / len;
  const ty = dy / len;
  const tz = dz / len;
  const yaw = Math.atan2(-tx, -tz);

  let curvature = 0;
  if (idx + 2 < nodes.length) {
    const c = nodes[idx + 2];
    const yawNext = Math.atan2(-(c.x - b.x), -(c.z - b.z));
    curvature = normalizeAngle(yawNext - yaw) / Math.max(2, span);
  }

  return {
    x,
    y,
    z,
    tx,
    ty,
    tz,
    yaw,
    slope: ty,
    isBoost: a.isBoost || b.isBoost,
    curvature,
  };
}

export interface ClosestRoadMatch {
  x: number;
  y: number;
  z: number;
  dist: number;
  latDist: number;
  slope: number;
  yaw: number;
  isBoost: boolean;
  modifier?: RoadModifierType;
}

/**
 * Finds the closest 3D road deck surface beneath/near the car, preferring segments
 * matching the car's altitude and progress hint so overlapping spiral loops behave cleanly.
 */
export function findClosestPointOnRoad(
  nodes: ReadonlyArray<RoadNode>,
  x: number,
  y: number,
  z: number,
  hintDist: number,
): ClosestRoadMatch {
  if (nodes.length < 2) {
    const n = nodes[0] ?? { x: 0, y: 8, z: 0, dist: 0, isBoost: false };
    return {
      x: n.x,
      y: n.y,
      z: n.z,
      dist: 0,
      latDist: Math.hypot(x - n.x, z - n.z),
      slope: 0,
      yaw: 0,
      isBoost: false,
      modifier: n.modifier,
    };
  }

  let bestScore = Infinity;
  let best: ClosestRoadMatch = {
    x: nodes[0].x,
    y: nodes[0].y,
    z: nodes[0].z,
    dist: 0,
    latDist: Infinity,
    slope: 0,
    yaw: 0,
    isBoost: false,
    modifier: nodes[0].modifier,
  };

  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const xzLenSq = dx * dx + dz * dz;
    const t =
      xzLenSq > 0.0001
        ? clamp(((x - a.x) * dx + (z - a.z) * dz) / xzLenSq, 0, 1)
        : 0;
    const px = a.x + dx * t;
    const py = a.y + (b.y - a.y) * t;
    const pz = a.z + dz * t;
    const latDist = Math.hypot(x - px, z - pz);
    const segDist = a.dist + (b.dist - a.dist) * t;
    const dy = y - py;

    // Penalize road decks far above or below the car (bridges/loops) and far from current progress
    const heightPenalty = dy < -1.8 || dy > 5.5 ? Math.abs(dy) * 4.5 : Math.abs(dy) * 0.2;
    const progressPenalty = Math.abs(segDist - hintDist) * 0.025;
    const score = latDist + heightPenalty + progressPenalty;

    if (score < bestScore) {
      bestScore = score;
      const segLen = Math.max(0.001, Math.hypot(dx, b.y - a.y, dz));
      const slope = (b.y - a.y) / segLen;
      const yaw = Math.atan2(-dx, -dz);
      const segModifier = t <= 0.5 ? a.modifier ?? b.modifier : b.modifier ?? a.modifier;
      const segBoost =
        Boolean(segModifier) ||
        (a.isBoost && b.isBoost) ||
        (a.isBoost && t <= 0.5) ||
        (b.isBoost && t >= 0.5);
      best = {
        x: px,
        y: py,
        z: pz,
        dist: segDist,
        latDist,
        slope,
        yaw,
        isBoost: segBoost,
        modifier: segModifier ?? (segBoost ? 'boost' : undefined),
      };
    }
  }

  return best;
}

export function createInitialKartState(nodes: ReadonlyArray<RoadNode>): KartState {
  const sample = sampleRoadAtDistance(nodes, 0);
  const startY = sample.y + 0.06;
  return {
    x: sample.x,
    y: startY,
    z: sample.z,
    vx: 0,
    vy: 0,
    vz: 0,
    speed: 0,
    yaw: sample.yaw,
    pitch: Math.asin(clamp(sample.slope, -0.7, 0.7)),
    roll: 0,
    steerAngle: 0,
    wheelAngle: 0,
    grounded: true,
    onRoad: true,
    onCurb: false,
    isSubmerged: startY < WATER_LEVEL - 0.1,
    isDrifting: false,
    driftCharge: 0,
    driftDir: 0,
    driftTier: 0,
    boostTimer: 0,
    boostPadCooldown: 0,
    activeModifier: null,
    activeModifierTimer: 0,
    activeChaosEffect: null,
    chronoPulseAccum: 0,
    downhillOverdrive: 0,
    downhillMomentumTimer: 0,
    progressDist: 0,
    elapsedTime: 0,
    finished: false,
    fellOut: false,
    raceOutcome: 'racing',
    boostsHit: 0,
    yawRate: 0,
    slipAngle: 0,
    lateralG: 0,
    longitudinalG: 0,
    gear: 1,
    rpm: 0.16,
    shiftTimer: 0,
    suspensionY: 0,
    suspensionVel: 0,
    suspensionPitch: 0,
    suspensionRoll: 0,
    curbRumble: 0,
    tireSlipIntensity: 0,
    brakeIntensity: 0,
  };
}

interface GearSpec {
  min: number;
  max: number;
  torque: number;
}

const KART_GEARS: ReadonlyArray<GearSpec> = [
  { min: 0.0, max: 6.4, torque: 1.32 }, // Gear 1 — punchy launch
  { min: 4.8, max: 11.4, torque: 1.18 }, // Gear 2
  { min: 9.5, max: 16.4, torque: 1.08 }, // Gear 3
  { min: 14.4, max: 21.4, torque: 1.0 }, // Gear 4
  { min: 19.2, max: 26.8, torque: 0.94 }, // Gear 5 — top cruise (~198 km/h)
  { min: 24.4, max: 39.5, torque: 0.9 }, // Gear 6 — Overdrive / Turbo (~272 km/h)
];

function computeDriftTier(charge: number): 0 | 1 | 2 | 3 {
  if (charge >= 2.1) return 3;
  if (charge >= 1.35) return 2;
  if (charge >= 0.65) return 1;
  return 0;
}

/**
 * Steps the Spirit Kart with PC arcade-sim 3D vehicle physics:
 * - Speed-sensitive progressive steering with rotational yaw inertia & slip-angle stability.
 * - 6-speed close-ratio sequential transmission with torque curve, RPM redline & shift pops.
 * - Authentic counter-steerable 3-tier Drift system (Blue -> Amber -> Cyan Overdrive) with Mini-Turbo launch.
 * - Real damped harmonic spring-damper chassis suspension with longitudinal dive/squat, lateral-G body roll,
 *   crest unweighting, landing compression, and curb rumble telemetry.
 * - Full amphibious hydro-grip along submerged road segments & gravity fall when leaving the deck edge.
 */
export function stepKartOnRoad(
  kart: KartState,
  nodes: ReadonlyArray<RoadNode>,
  input: KartInput,
  rawDt: number,
  groundHeightFn: (x: number, z: number) => number = () => WATER_LEVEL - 12,
  guardrailsEnabled = false,
  sciFiMode = false,
  chaosRollOverride?: number,
): {
  next: KartState;
  hitBoostPad: boolean;
  hitModifier: RoadModifierType | null;
  hitChaosEffect: GoldenChaosEffectMeta | null;
  downhillRushTriggered: boolean;
  miniTurboTriggered: boolean;
  driftTierReleased: 0 | 1 | 2 | 3;
  justShiftedUp: boolean;
  justShiftedDown: boolean;
  justLanded: number;
  scrapedCurb: boolean;
  fellOffEdge: boolean;
  crossedFinish: boolean;
} {
  const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);
  if (kart.finished || kart.fellOut || nodes.length < 2) {
    return {
      next: kart,
      hitBoostPad: false,
      hitModifier: null,
      hitChaosEffect: null,
      downhillRushTriggered: false,
      miniTurboTriggered: false,
      driftTierReleased: 0,
      justShiftedUp: false,
      justShiftedDown: false,
      justLanded: 0,
      scrapedCurb: false,
      fellOffEdge: false,
      crossedFinish: false,
    };
  }

  const endNode = nodes[nodes.length - 1];
  const totalDist = Math.max(1, endNode.dist);

  let boostTimer = Math.max(0, kart.boostTimer - dt);
  let boostPadCooldown = Math.max(0, kart.boostPadCooldown - dt);
  let activeModifierTimer = Math.max(0, kart.activeModifierTimer - dt);
  let activeModifier: RoadModifierType | null =
    activeModifierTimer > 0 ? kart.activeModifier : null;
  let activeChaosEffect: GoldenChaosEffectId | null =
    activeModifier === 'golden-chaos' && activeModifierTimer > 0
      ? kart.activeChaosEffect
      : null;
  let chronoPulseAccum = activeModifier === 'chrono-pulse' ? kart.chronoPulseAccum + dt : 0;
  let downhillOverdrive = kart.downhillOverdrive;
  let downhillMomentumTimer = Math.max(0, kart.downhillMomentumTimer - dt);
  let shiftTimer = Math.max(0, kart.shiftTimer - dt);
  let hitBoostPad = false;
  let hitModifier: RoadModifierType | null = null;
  let hitChaosEffect: GoldenChaosEffectMeta | null = null;
  let downhillRushTriggered = false;
  let miniTurboTriggered = false;
  let driftTierReleased: 0 | 1 | 2 | 3 = 0;
  let justShiftedUp = false;
  let justShiftedDown = false;
  let justLanded = 0;
  let boostsHit = kart.boostsHit;

  // Progressive speed-sensitive front-wheel steering rack (Mirror Steer wildcard flips left/right!)
  const mirrorFlip = activeChaosEffect === 'mirror-steer' ? -1 : 1;
  const rawSteerIn = clamp(input.steerX * mirrorFlip, -1, 1);
  const curvedSteer = Math.sign(rawSteerIn) * Math.pow(Math.abs(rawSteerIn), 1.12);
  const absPreSpeed = Math.abs(kart.speed);
  const steerSpeedNorm = clamp(absPreSpeed / 28.0, 0, 1);
  const isReturningToCenter = Math.abs(curvedSteer) < Math.abs(kart.steerAngle);
  const steerRate = isReturningToCenter ? 16.5 : 13.5 - steerSpeedNorm * 3.2;
  const steerAlpha = 1 - Math.exp(-steerRate * dt);
  const steerAngle = kart.steerAngle + (curvedSteer - kart.steerAngle) * steerAlpha;

  const brakeAlpha = 1 - Math.exp(-16 * dt);
  const brakeIntensity =
    kart.brakeIntensity + ((input.brake && kart.speed > 0.6 ? 1 : 0) - kart.brakeIntensity) * brakeAlpha;

  let {
    x,
    y,
    z,
    vx,
    vy,
    vz,
    yaw,
    pitch,
    roll,
    grounded,
    driftCharge,
    driftDir,
    progressDist,
    yawRate,
    gear,
    rpm,
    suspensionY,
    suspensionVel,
    suspensionPitch,
    suspensionRoll,
  } = kart;

  let isDrifting = false;
  let onRoad = false;
  let onCurb = false;
  let scrapedCurb = false;
  let fellOffEdge = false;
  let slipAngle = 0;
  let lateralG = 0;
  let longitudinalG = 0;
  let curbRumble = 0;
  let tireSlipIntensity = 0;

  const closest = findClosestPointOnRoad(nodes, x, y, z, progressDist);
  const effectiveHalfWidth = ROAD_HALF_WIDTH + 0.45;
  const isMoonJumping = activeModifier === 'moon-bounce' && activeModifierTimer > 0 && !grounded;

  if (guardrailsEnabled && !grounded && !isMoonJumping) {
    grounded = true;
    vy = 0;
  }

  if (grounded) {
    const stillOverDeck =
      guardrailsEnabled ||
      (closest.latDist <= effectiveHalfWidth && y >= closest.y - 1.8 && y <= closest.y + 3.0);
    if (!stillOverDeck) {
      // Car drove off the edge of the sky-road -> go airborne with current momentum!
      grounded = false;
      onRoad = false;
      driftDir = 0;
      vy = Math.max(-2, kart.speed * closest.slope * 0.45);
    } else {
      onRoad = true;
      onCurb = closest.latDist >= ROAD_HALF_WIDTH - 0.72;
      if (onCurb) scrapedCurb = true;

      const oldFx = -Math.sin(yaw);
      const oldFz = -Math.cos(yaw);

      // Fixed-color Modifier Strip Trigger!
      if ((closest.isBoost || closest.modifier) && boostPadCooldown <= 0) {
        const modType: RoadModifierType = closest.modifier ?? 'boost';
        hitBoostPad = true;
        hitModifier = modType;
        boostPadCooldown = 1.15;
        boostsHit += 1;
        activeModifier = modType;

        if (modType === 'boost') {
          activeModifierTimer = 2.2;
          boostTimer = Math.max(boostTimer, 2.2);
          vx += oldFx * 5.2;
          vz += oldFz * 5.2;
          suspensionVel -= 0.48;
        } else if (modType === 'moon-bounce') {
          activeModifierTimer = 2.4;
          boostTimer = Math.max(boostTimer, 1.15);
          grounded = false;
          vy = 8.6;
          vx += oldFx * 3.2;
          vz += oldFz * 3.2;
          suspensionVel += 0.85;
        } else if (modType === 'magnet-grip') {
          activeModifierTimer = 3.8;
          boostTimer = Math.max(boostTimer, 0.85);
        } else if (modType === 'hydro-jet') {
          activeModifierTimer = 4.6;
          const isWetNow = y < WATER_LEVEL - 0.1;
          boostTimer = Math.max(boostTimer, isWetNow ? 2.2 : 0.75);
          const hydroKick = isWetNow ? 4.8 : 1.6;
          vx += oldFx * hydroKick;
          vz += oldFz * hydroKick;
        } else if (modType === 'drift-blaze') {
          activeModifierTimer = 4.6;
          boostTimer = Math.max(boostTimer, 0.95);
        } else if (modType === 'chrono-pulse') {
          activeModifierTimer = 3.6;
          chronoPulseAccum = 0;
          boostTimer = Math.max(boostTimer, 1.15);
          vx += oldFx * 4.2;
          vz += oldFz * 4.2;
        } else if (modType === 'golden-chaos') {
          const chaosSeed =
            chaosRollOverride !== undefined
              ? chaosRollOverride
              : Math.abs(Math.round(x * 17 + z * 23 + kart.elapsedTime * 1000 + boostsHit * 131));
          const rolled = rollGoldenChaosEffect(chaosSeed);
          hitChaosEffect = rolled;
          activeChaosEffect = rolled.id;
          activeModifierTimer = rolled.duration;
          if (rolled.id === 'solar-overdrive') {
            boostTimer = Math.max(boostTimer, 3.2);
            vx += oldFx * 6.8;
            vz += oldFz * 6.8;
            suspensionVel -= 0.56;
          } else if (rolled.id === 'zero-g-glide') {
            boostTimer = Math.max(boostTimer, 1.8);
            grounded = false;
            vy = 7.4;
            vx += oldFx * 4.0;
            vz += oldFz * 4.0;
            suspensionVel += 0.72;
          } else if (rolled.id === 'aqua-phase') {
            boostTimer = Math.max(boostTimer, 1.6);
            vx += oldFx * 3.8;
            vz += oldFz * 3.8;
          } else if (rolled.id === 'heavy-anvil') {
            suspensionVel -= 0.85;
          } else if (rolled.id === 'mirror-steer') {
            boostTimer = Math.max(boostTimer, 1.4);
            vx += oldFx * 2.8;
            vz += oldFz * 2.8;
          }
        }
      }

      // Chrono Pulse rhythmic overclock wave every 0.9s while active
      if (activeModifier === 'chrono-pulse' && chronoPulseAccum >= 0.9) {
        chronoPulseAccum -= 0.9;
        boostTimer = Math.max(boostTimer, 0.72);
        vx += oldFx * 4.0;
        vz += oldFz * 4.0;
        suspensionVel -= 0.34;
      }

      if (!grounded) {
        // Moon Bounce just launched skyward! Advance airborne arc smoothly this tick.
        x += vx * dt;
        y += vy * dt;
        z += vz * dt;
      } else {
        // Compute pre-step forward & lateral velocity in current chassis frame
        const preFwdSpeed = vx * oldFx + vz * oldFz;
        const speedNorm = clamp(Math.abs(preFwdSpeed) / 28.0, 0, 1);

        // Authentic counter-steerable Drift State Machine
        const canMaintainDrift = input.drift && preFwdSpeed > 5.4;
        if (canMaintainDrift) {
          if (driftDir === 0) {
            if (preFwdSpeed > 7.0 && Math.abs(steerAngle) > 0.11) {
              driftDir = Math.sign(steerAngle);
              isDrifting = true;
            }
          } else {
            isDrifting = true;
          }
        } else {
          if (driftCharge >= 0.65) {
            const tier = computeDriftTier(driftCharge);
            driftTierReleased = tier;
            const blazeMult = activeModifier === 'drift-blaze' ? 1.45 : 1.0;
            const tierBoostDur = (tier === 3 ? 2.15 : tier === 2 ? 1.55 : 1.12) * blazeMult;
            boostTimer = Math.max(boostTimer, tierBoostDur);
            miniTurboTriggered = true;
            // Immediate visceral turbo launch kick along car nose
            const launchImpulse = (tier === 3 ? 4.2 : tier === 2 ? 3.1 : 2.2) * blazeMult;
            vx += oldFx * launchImpulse;
            vz += oldFz * launchImpulse;
            suspensionVel -= 0.42; // rear squat on mini-turbo launch
          }
          driftCharge = 0;
          driftDir = 0;
        }

        // 1. Speed-sensitive steering & rotational yaw inertia (weighted, never robotic!)
        const lowSpeedRamp = clamp(Math.abs(preFwdSpeed) / 4.8, 0, 1);
        const dirSign = preFwdSpeed >= -0.25 ? 1 : -1;
        const highSpeedAuthority = 1.0 - speedNorm * 0.30;

        let effectiveSteer = steerAngle;
        if (isDrifting && driftDir !== 0) {
          const steerInto = steerAngle * driftDir;
          if (steerInto >= 0) {
            effectiveSteer = driftDir * (0.16 + steerInto * 0.98);
          } else {
            effectiveSteer = driftDir * Math.max(-0.34, 0.16 + steerInto * 0.54);
          }
        }

        const magnetTurnBonus = activeModifier === 'magnet-grip' ? 1.18 : 1.0;
        const baseTurnRate = (isDrifting ? 2.85 : 2.48) * magnetTurnBonus;
        const targetYawRate = -effectiveSteer * baseTurnRate * highSpeedAuthority * dirSign * lowSpeedRamp;
        const yawResponse = isDrifting ? 9.5 : activeModifier === 'magnet-grip' ? 19.0 : 15.0;
        yawRate += (targetYawRate - yawRate) * (1 - Math.exp(-yawResponse * dt));
        yaw = normalizeAngle(yaw + yawRate * dt);

        // 2. Project existing momentum onto NEW car frame (authentic tire slip & counter-steer drift!)
        const fx = -Math.sin(yaw);
        const fz = -Math.cos(yaw);
        const rx = Math.cos(yaw);
        const rz = -Math.sin(yaw);

        let fwdVel = vx * fx + vz * fz;
        let latVel = vx * rx + vz * rz;
        const prevFwdVel = fwdVel;

        // 3. 6-Speed Sequential Gearbox & Torque Curve + Sci-Fi Mag-Lev + Underwater Slowdown
        //    + Asymmetric Climb-vs-Dive Gravity Momentum Trade-Off + Golden Wildcard Modifiers!
        const isSubmergedNow = y < WATER_LEVEL - 0.1;
        const hydroActive =
          activeModifier === 'hydro-jet' || activeChaosEffect === 'aqua-phase';
        const chronoTopBonus = activeModifier === 'chrono-pulse' ? (sciFiMode ? 6.5 : 4.5) : 0;

        // Slope aligned with car heading (> 0 = climbing uphill, < 0 = diving downhill)
        const roadFx = -Math.sin(closest.yaw);
        const roadFz = -Math.cos(closest.yaw);
        const headingAlign = fx * roadFx + fz * roadFz;
        const signedSlope = closest.slope * headingAlign;

        // Asymmetric Climb-vs-Dive Gravity Momentum:
        // - Climbing uphill slows the car and drains downhill overdrive (short humps cost time!)
        // - Sustained downhill dives build Downhill Overdrive that rockets ABOVE normal top speed
        //   and carries onto the flat runoff (long climb-then-dive routes beat flat straight lines!)
        const prevDownhill = downhillOverdrive;
        if (signedSlope < -0.025 && fwdVel > 4.0) {
          const descentRate = (-signedSlope) * (activeChaosEffect === 'heavy-anvil' ? 3.2 : 2.35);
          downhillOverdrive = clamp(downhillOverdrive + descentRate * dt, 0, 1.0);
          downhillMomentumTimer = Math.max(downhillMomentumTimer, 2.45);
          if (prevDownhill < 0.38 && downhillOverdrive >= 0.38) {
            downhillRushTriggered = true;
          }
        } else if (signedSlope > 0.025) {
          downhillOverdrive = Math.max(0, downhillOverdrive - dt * (1.25 + signedSlope * 2.8));
          downhillMomentumTimer = Math.max(0, downhillMomentumTimer - dt * 2.5);
        } else {
          // Flat runoff carries downhill momentum smoothly for ~2.4s before decaying back to cruise
          const decayRate = downhillMomentumTimer > 0 ? 0.22 : 0.72;
          downhillOverdrive = Math.max(0, downhillOverdrive - dt * decayRate);
        }

        const chaosSpeedMult =
          activeChaosEffect === 'solar-overdrive'
            ? 1.34
            : activeChaosEffect === 'zero-g-glide'
              ? 1.2
              : activeChaosEffect === 'aqua-phase'
                ? 1.14
                : activeChaosEffect === 'mirror-steer'
                  ? 1.16
                  : activeChaosEffect === 'heavy-anvil'
                    ? signedSlope < -0.03
                      ? 1.12
                      : 0.76
                    : 1.0;

        const baseMaxForward =
          (isSubmergedNow
            ? hydroActive
              ? sciFiMode
                ? 50.0
                : 29.8
              : sciFiMode
                ? 20.5
                : 14.8
            : sciFiMode
              ? 48.0
              : 26.8) * chaosSpeedMult;
        const uphillCapPenalty =
          signedSlope > 0.03
            ? clamp(signedSlope * (sciFiMode ? 28.0 : 21.0), 0, sciFiMode ? 12.0 : 8.2)
            : 0;
        const downhillSpeedBonus =
          downhillOverdrive * (sciFiMode ? 18.5 : 13.0) * (isSubmergedNow && !hydroActive ? 0.45 : 1.0);
        const boostMaxBonus =
          boostTimer > 0
            ? isSubmergedNow && !hydroActive
              ? sciFiMode
                ? 7.5
                : 4.8
              : sciFiMode
                ? 15.0
                : 10.2
            : 0;
        const maxForward = Math.max(
          8.5,
          baseMaxForward - uphillCapPenalty + downhillSpeedBonus + boostMaxBonus + chronoTopBonus,
        );
        const maxReverse = isSubmergedNow && !hydroActive ? -6.5 : sciFiMode ? -14.0 : -10.5;
        const gearScale = sciFiMode ? 1.65 : 1.0;

        let torqueMult = 1.0;
        if (fwdVel < -0.45 && input.brake && !input.throttle) {
          gear = -1;
          rpm = clamp(0.18 + (Math.abs(fwdVel) / Math.abs(maxReverse)) * 0.72, 0.16, 0.94);
        } else {
          if (gear < 1) gear = 1;
          const curSpec = KART_GEARS[gear - 1];
          if (fwdVel > curSpec.max * gearScale * 0.95 && gear < KART_GEARS.length) {
            gear += 1;
            shiftTimer = sciFiMode ? 0.045 : 0.095;
            justShiftedUp = true;
            suspensionVel -= 0.16;
          } else if (gear > 1 && fwdVel < KART_GEARS[gear - 1].min * gearScale * 0.92) {
            gear -= 1;
            justShiftedDown = true;
          }
          const activeSpec = KART_GEARS[gear - 1];
          const gearSpan = Math.max(2.0, (activeSpec.max - activeSpec.min) * gearScale);
          const gearProg = clamp((Math.max(0, fwdVel) - activeSpec.min * gearScale * 0.72) / gearSpan, 0, 1);
          const powerBand = 0.86 + Math.sin(clamp(gearProg, 0, 1) * Math.PI * 0.85) * 0.24;
          torqueMult = activeSpec.torque * powerBand;
          const targetRpm = clamp(
            0.16 +
              gearProg * 0.80 +
              (input.throttle && fwdVel < 3.5 ? 0.12 : 0) +
              (boostTimer > 0 || downhillOverdrive > 0.3 ? 0.08 : 0) -
              (shiftTimer > 0 ? 0.18 : 0),
            0.16,
            1.0,
          );
          rpm += (targetRpm - rpm) * (1 - Math.exp(-16 * dt));
        }

        // 4. Longitudinal drive, braking, aero + hydrodynamic water drag, boost & asymmetric slope gravity
        let driveAccel = 0;
        const shiftCut = shiftTimer > 0 ? (sciFiMode ? 0.9 : 0.55) : 1.0;
        const waterDriveScale = isSubmergedNow ? (hydroActive ? 1.18 : 0.66) : 1.0;
        const launchTorqueRamp = 0.52 + 0.48 * clamp(Math.abs(fwdVel) / 11.0, 0, 1);
        const sciFiAccelMult = sciFiMode ? 1.32 : 1.0;
        if (input.throttle) {
          const baseDrive = Math.abs(fwdVel) < (sciFiMode ? 18 : 12) ? 23.0 : 19.5;
          driveAccel +=
            baseDrive *
            launchTorqueRamp *
            torqueMult *
            shiftCut *
            waterDriveScale *
            sciFiAccelMult *
            chaosSpeedMult;
        }
        if (input.brake) {
          driveAccel -= fwdVel > 1.2 ? (sciFiMode ? 44.0 : 36.0) : 16.5;
        }
        if (boostTimer > 0 && input.throttle) {
          driveAccel += (isSubmergedNow && !hydroActive ? 11.5 : 17.5) * (sciFiMode ? 1.25 : 1.0);
        }

        // Idle parking hold: never creep or rocket downhill at start when player is not accelerating!
        const idleParked = !input.throttle && !input.brake && Math.abs(fwdVel) < 0.85;

        // Asymmetric Climb-vs-Dive Gravity Acceleration (only when actively moving or throttling)
        if (!idleParked) {
          if (signedSlope > 0.015) {
            const uphillGravity =
              (sciFiMode ? 22.0 : 26.5) * (activeChaosEffect === 'heavy-anvil' ? 1.35 : 1.0);
            driveAccel -= signedSlope * uphillGravity;
          } else if (signedSlope < -0.015) {
            const coastSlopeScale = input.throttle ? 1.0 : 0.38;
            const downhillGravity =
              (sciFiMode ? 32.0 : 34.0) *
              coastSlopeScale *
              (activeChaosEffect === 'heavy-anvil' ? 1.65 : 1.0);
            driveAccel += -signedSlope * downhillGravity;
          } else if (downhillOverdrive > 0.05 && input.throttle) {
            // Flat-runoff gravity momentum carry after a long drop!
            driveAccel += downhillOverdrive * (sciFiMode ? 10.5 : 9.0);
          }
        }

        // Quadratic aerodynamic drag + strong hydrodynamic water drag when submerged without Hydro Jet
        const dragCoeff = isSubmergedNow && !hydroActive ? 0.036 : sciFiMode ? 0.0055 : 0.0115;
        const aeroDrag = dragCoeff * fwdVel * Math.abs(fwdVel);
        const rollingDrag =
          ((input.throttle || input.brake ? (sciFiMode ? 0.07 : 0.14) : 1.45) +
            (isSubmergedNow && !hydroActive ? 0.65 : 0)) *
          fwdVel;
        fwdVel += (driveAccel - aeroDrag - rollingDrag) * dt;

        if (
          onCurb &&
          Math.abs(fwdVel) > 8 &&
          activeModifier !== 'magnet-grip' &&
          activeChaosEffect !== 'aqua-phase'
        ) {
          fwdVel *= Math.max(0.86, 1 - (sciFiMode ? 0.2 : 0.44) * dt);
        }
        fwdVel = clamp(fwdVel, maxReverse, maxForward);

        if (idleParked) {
          fwdVel = 0;
        }

        // 5. Lateral tire grip (Magnet Rail & Aqua Phase boost grip; Ice-Skater slashes grip for wild drifts!)
        const chaosGripMult =
          activeChaosEffect === 'ice-skater'
            ? 0.42
            : activeChaosEffect === 'aqua-phase'
              ? 2.2
              : activeChaosEffect === 'heavy-anvil'
                ? 1.45
                : 1.0;
        const magnetGripMult =
          (activeModifier === 'magnet-grip' ? 2.2 : 1.0) *
          (sciFiMode ? 1.22 : 1.0) *
          chaosGripMult;
        const lateralGrip =
          (isDrifting
            ? 4.4 + (1 - speedNorm) * 1.4
            : onCurb
              ? 12.2
              : 15.4 - speedNorm * 1.8) * magnetGripMult;
        if (isDrifting && Math.abs(fwdVel) > 6.5) {
          latVel += yawRate * Math.min(18, Math.abs(fwdVel)) * 0.24 * dt;
        }
        latVel *= Math.exp(-lateralGrip * dt);

        // Compute live slip angle, G-forces, tire slip & drift charge
        const horizSpdNow = Math.hypot(fwdVel, latVel);
        slipAngle =
          horizSpdNow > 2.2 ? clamp(Math.atan2(latVel, Math.max(2.5, Math.abs(fwdVel))), -0.78, 0.78) : 0;
        lateralG = clamp((-yawRate * fwdVel) / 9.81, -3.2, 3.2);
        longitudinalG = clamp((fwdVel - prevFwdVel) / (9.81 * dt), -3.5, 3.5);

        if (isDrifting) {
          const slipBonus = 1.0 + Math.min(0.45, Math.abs(slipAngle) * 1.25);
          const blazeChargeMult =
            activeChaosEffect === 'ice-skater'
              ? 2.5
              : activeModifier === 'drift-blaze'
                ? 2.2
                : 1.0;
          driftCharge = Math.min(2.5, driftCharge + dt * slipBonus * blazeChargeMult);
        }

        const slipLatRatio = clamp((Math.abs(latVel) - 1.35) / 5.2, 0, 1);
        const brakeLockup = input.brake && fwdVel > 9.0 ? clamp((fwdVel - 9) / 14, 0, 0.65) : 0;
        const launchWheelspin =
          input.throttle && gear === 1 && fwdVel > 1.8 && fwdVel < 6.0 ? 0.36 : 0;
        tireSlipIntensity = clamp(
          Math.max(slipLatRatio, isDrifting ? 0.55 + Math.abs(slipAngle) * 0.8 : 0, brakeLockup, launchWheelspin),
          0,
          1,
        );
        curbRumble = onCurb ? clamp(Math.abs(fwdVel) / 16.0, 0, 1) : 0;

        vx = fx * fwdVel + rx * latVel;
        vz = fz * fwdVel + rz * latVel;

        x += vx * dt;
        z += vz * dt;

        // Sample updated road height beneath moved car position with windowed elevation/slope smoothing
        let afterMove = findClosestPointOnRoad(nodes, x, y, z, progressDist);

        // Magnet Rail subtly nudges the kart away from falling off the outer road edge
        if (activeModifier === 'magnet-grip' && afterMove.latDist > ROAD_HALF_WIDTH - 1.2) {
          const magRx = Math.cos(afterMove.yaw);
          const magRz = -Math.sin(afterMove.yaw);
          const signedLat = (x - afterMove.x) * magRx + (z - afterMove.z) * magRz;
          const pull = Math.sign(signedLat) * (afterMove.latDist - (ROAD_HALF_WIDTH - 1.2)) * Math.min(1, dt * 8.0);
          x -= magRx * pull;
          z -= magRz * pull;
          afterMove = findClosestPointOnRoad(nodes, x, y, z, progressDist);
        }

        // If side guardrail barriers are enabled, clamp the kart cleanly inside the barrier walls so it can never fall off!
        if (guardrailsEnabled) {
          const wallRx = Math.cos(afterMove.yaw);
          const wallRz = -Math.sin(afterMove.yaw);
          const wallFx = -Math.sin(afterMove.yaw);
          const wallFz = -Math.cos(afterMove.yaw);
          const signedLat = (x - afterMove.x) * wallRx + (z - afterMove.z) * wallRz;
          const wallLimit = ROAD_HALF_WIDTH - 0.16;
          if (Math.abs(signedLat) > wallLimit) {
            const wallSign = Math.sign(signedLat);
            x = afterMove.x + wallRx * (wallSign * wallLimit);
            z = afterMove.z + wallRz * (wallSign * wallLimit);
            const vWallFwd = vx * wallFx + vz * wallFz;
            const vWallLat = vx * wallRx + vz * wallRz;
            if (vWallLat * wallSign > 0) {
              const nextVLat = -vWallLat * 0.18;
              const nextVFwd = vWallFwd * 0.95;
              vx = wallFx * nextVFwd + wallRx * nextVLat;
              vz = wallFz * nextVFwd + wallRz * nextVLat;
              const yawToRoad = normalizeAngle(afterMove.yaw - yaw);
              yaw = normalizeAngle(yaw + yawToRoad * Math.min(1, dt * 9.0));
              yawRate *= 0.45;
              suspensionVel -= Math.min(0.4, Math.abs(vWallLat) * 0.08);
            }
            onCurb = true;
            scrapedCurb = true;
            curbRumble = Math.max(curbRumble, 0.85);
            afterMove = findClosestPointOnRoad(nodes, x, y, z, progressDist);
          }
        }

        if (
          guardrailsEnabled ||
          (afterMove.latDist <= effectiveHalfWidth && y >= afterMove.y - 1.8)
        ) {
          const behindDist = Math.max(0, afterMove.dist - 2.2);
          const aheadDist = Math.min(totalDist, afterMove.dist + 2.2);
          const sBehind = sampleRoadAtDistance(nodes, behindDist);
          const sAhead = sampleRoadAtDistance(nodes, aheadDist);
          const smoothRoadY = afterMove.y * 0.5 + (sBehind.y + sAhead.y) * 0.25;
          const smoothSpan = Math.max(0.4, aheadDist - behindDist);
          const smoothSlope = (sAhead.y - sBehind.y) / smoothSpan;

          const targetY = smoothRoadY + 0.02;
          const roadDeltaY = targetY - y;
          const yAlpha = 1 - Math.exp(-32 * dt);
          y = Math.abs(roadDeltaY) > 0.35 ? targetY : y + roadDeltaY * yAlpha;
          vy = 0;

          // Feed vertical road undulation into spring-damper chassis suspension
          suspensionVel += clamp(-roadDeltaY * 3.8, -1.2, 1.2) * dt * 14;

          // Advance race progress monotonically (anti-shortcut guard on crossing segments)
          if (afterMove.dist >= progressDist && afterMove.dist <= progressDist + 32) {
            progressDist = afterMove.dist;
          }
          const targetPitch = Math.asin(clamp(smoothSlope * headingAlign, -0.65, 0.65));
          const targetRoll = clamp(-lateralG * 0.032, -0.14, 0.14);
          const bodyAlpha = 1 - Math.exp(-14 * dt);
          pitch += (targetPitch - pitch) * bodyAlpha;
          roll += (targetRoll - roll) * bodyAlpha;
        } else {
          grounded = false;
          onRoad = false;
          driftDir = 0;
          vy = Math.max(-2, fwdVel * afterMove.slope * 0.45);
        }
      }
    }
  } else {
    // Airborne / Moon Bounce Jump / Falling off the Sky-Road!
    driftCharge = 0;
    driftDir = 0;
    const isZeroGGlide = activeChaosEffect === 'zero-g-glide';
    const airSteerAuthority =
      activeModifier === 'moon-bounce' || isZeroGGlide ? 1.85 : 0.35;
    yaw = normalizeAngle(yaw - steerAngle * airSteerAuthority * dt);
    yawRate *= Math.exp(-4.0 * dt);
    const isSubmergedAir = y < WATER_LEVEL - 0.1;
    const moonLowGrav = activeModifier === 'moon-bounce' || isZeroGGlide ? 0.52 : 1.0;
    vy -= (isSubmergedAir ? 15.0 : 25.0) * moonLowGrav * dt;
    vx *= Math.exp(-(isSubmergedAir ? 0.72 : 0.16) * dt);
    vz *= Math.exp(-(isSubmergedAir ? 0.72 : 0.16) * dt);
    if (activeModifier === 'moon-bounce' || isZeroGGlide) {
      // Mid-air low-gravity gliding control: curve horizontal flight vector smoothly toward steered heading
      const horizSpeedNow = Math.hypot(vx, vz);
      const airFx = -Math.sin(yaw);
      const airFz = -Math.cos(yaw);
      const airBlend = 1 - Math.exp(-4.2 * dt);
      vx += (airFx * horizSpeedNow - vx) * airBlend;
      vz += (airFz * horizSpeedNow - vz) * airBlend;
    }
    x += vx * dt;
    y += vy * dt;
    z += vz * dt;

    const airRpmTarget = input.throttle ? 0.92 : 0.22;
    rpm += (airRpmTarget - rpm) * (1 - Math.exp(-7 * dt));

    const horizSpd = Math.hypot(vx, vz);
    const airPitch = clamp(Math.atan2(vy, Math.max(4, horizSpd)) * 0.7, -0.85, 0.45);
    const airAlpha = 1 - Math.exp(-6 * dt);
    pitch += (airPitch - pitch) * airAlpha;
    roll += (-steerAngle * 0.16 - roll) * airAlpha;

    const afterAir = findClosestPointOnRoad(nodes, x, y, z, progressDist);
    if (afterAir.dist >= progressDist && afterAir.dist <= progressDist + 36) {
      progressDist = afterAir.dist;
    }

    // Recover onto road deck cleanly (including Moon Bounce landing!)
    if (
      vy < 0 &&
      afterAir.latDist <= effectiveHalfWidth &&
      y >= afterAir.y - 0.9 &&
      y <= afterAir.y + 1.4
    ) {
      grounded = true;
      onRoad = true;
      justLanded = clamp(Math.abs(vy) / 14.0, 0.15, 1.0);
      suspensionVel = -justLanded * 1.65;
      y = afterAir.y + 0.06;
      vy = 0;
    } else {
      const floorY = groundHeightFn(x, z) + 0.4;
      if (y <= floorY || y < afterAir.y - 14.0) {
        fellOffEdge = true;
      }
    }
  }

  // Spring-damper sprung chassis dynamics (vertical travel, weight-transfer pitch & lateral-G roll)
  const springK = 145.0;
  const damperC = 17.5;
  const springAccel = -springK * suspensionY - damperC * suspensionVel;
  suspensionVel += springAccel * dt;
  suspensionY = clamp(suspensionY + suspensionVel * dt, -0.14, 0.12);

  const targetSuspPitch = grounded
    ? clamp(
        longitudinalG * 0.028 +
          (boostTimer > 0 ? 0.036 : 0) +
          (shiftTimer > 0 ? 0.022 : 0) -
          brakeIntensity * 0.048,
        -0.095,
        0.095,
      )
    : 0;
  const targetSuspRoll = grounded
    ? clamp(
        -lateralG * 0.048 - (isDrifting && driftDir !== 0 ? driftDir * 0.028 : 0),
        -0.145,
        0.145,
      )
    : 0;
  const suspRotAlpha = 1 - Math.exp(-13.5 * dt);
  suspensionPitch += (targetSuspPitch - suspensionPitch) * suspRotAlpha;
  suspensionRoll += (targetSuspRoll - suspensionRoll) * suspRotAlpha;

  const fxNow = -Math.sin(yaw);
  const fzNow = -Math.cos(yaw);
  const signedSpeed = vx * fxNow + vz * fzNow;
  const wheelAngle = kart.wheelAngle + (signedSpeed * dt) / 0.29;
  const driftTier = computeDriftTier(driftCharge);
  const isSubmerged = y < WATER_LEVEL - 0.1;

  const distToFinish = Math.hypot(x - endNode.x, y - endNode.y, z - endNode.z);
  const crossedFinish =
    !fellOffEdge &&
    grounded &&
    ((distToFinish <= 13.0 && progressDist >= totalDist * 0.62) ||
      progressDist >= totalDist - 2.5);

  const raceOutcome: InkRaceOutcome = fellOffEdge ? 'fell' : crossedFinish ? 'won' : 'racing';

  return {
    next: {
      x,
      y,
      z,
      vx,
      vy,
      vz,
      speed: signedSpeed,
      yaw,
      pitch,
      roll,
      steerAngle,
      wheelAngle,
      grounded,
      onRoad,
      onCurb,
      isSubmerged,
      isDrifting,
      driftCharge,
      driftDir,
      driftTier,
      boostTimer,
      boostPadCooldown,
      activeModifier,
      activeModifierTimer,
      activeChaosEffect,
      chronoPulseAccum,
      downhillOverdrive,
      downhillMomentumTimer,
      progressDist: crossedFinish ? totalDist : progressDist,
      elapsedTime: kart.elapsedTime + dt,
      finished: crossedFinish,
      fellOut: fellOffEdge,
      raceOutcome,
      boostsHit,
      yawRate,
      slipAngle,
      lateralG,
      longitudinalG,
      gear,
      rpm,
      shiftTimer,
      suspensionY,
      suspensionVel,
      suspensionPitch,
      suspensionRoll,
      curbRumble,
      tireSlipIntensity,
      brakeIntensity,
    },
    hitBoostPad,
    hitModifier,
    hitChaosEffect,
    downhillRushTriggered,
    miniTurboTriggered,
    driftTierReleased,
    justShiftedUp,
    justShiftedDown,
    justLanded,
    scrapedCurb,
    fellOffEdge,
    crossedFinish,
  };
}

export interface AiKartState {
  id: number;
  name: string;
  colorHex: string;
  bodyHex: number;
  trimHex: number;
  accentHex: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  speed: number;
  yaw: number;
  pitch: number;
  roll: number;
  steerAngle: number;
  wheelAngle: number;
  progressDist: number;
  latOffset: number;
  targetLatOffset: number;
  laneSwitchTimer: number;
  boostTimer: number;
  baseSpeed: number;
  finished: boolean;
}

export function createInitialAiKarts(
  nodes: ReadonlyArray<RoadNode>,
  startBaseDist = 0,
): AiKartState[] {
  const specs = [
    {
      id: 1,
      name: 'Azure Comet',
      colorHex: '#2b8cf5',
      bodyHex: 0xd9ecff,
      trimHex: 0x2585f2,
      accentHex: 0x3ef2dc,
      leadDist: 3.4,
      latOffset: -1.35,
      baseSpeed: 24.8,
    },
    {
      id: 2,
      name: 'Amber Kitsune',
      colorHex: '#f27d38',
      bodyHex: 0xfff0d9,
      trimHex: 0xf07830,
      accentHex: 0xffcf48,
      leadDist: 6.2,
      latOffset: 1.35,
      baseSpeed: 25.6,
    },
  ];

  const totalDist = nodes.length >= 2 ? Math.max(1, nodes[nodes.length - 1].dist) : 100;

  return specs.map((sp) => {
    const d = Math.min(totalDist - 3, Math.max(0, startBaseDist + sp.leadDist));
    const sample = sampleRoadAtDistance(nodes, d);
    const rx = Math.cos(sample.yaw);
    const rz = -Math.sin(sample.yaw);
    return {
      id: sp.id,
      name: sp.name,
      colorHex: sp.colorHex,
      bodyHex: sp.bodyHex,
      trimHex: sp.trimHex,
      accentHex: sp.accentHex,
      x: sample.x + rx * sp.latOffset,
      y: sample.y + 0.02,
      z: sample.z + rz * sp.latOffset,
      vx: 0,
      vz: 0,
      speed: 0,
      yaw: sample.yaw,
      pitch: Math.asin(clamp(sample.slope, -0.65, 0.65)),
      roll: 0,
      steerAngle: 0,
      wheelAngle: 0,
      progressDist: d,
      latOffset: sp.latOffset,
      targetLatOffset: sp.latOffset,
      laneSwitchTimer: 1.5 + sp.id * 0.8,
      boostTimer: 0,
      baseSpeed: sp.baseSpeed,
      finished: false,
    };
  });
}

/**
 * Steps the AI Rival Spirit Karts along the 3D Sky-Highway with smooth lane weaving,
 * boost pad triggers, cornering suspension lean, and competitive rubber-banding.
 */
export function stepAiKartsOnRoad(
  aiKarts: ReadonlyArray<AiKartState>,
  nodes: ReadonlyArray<RoadNode>,
  playerDist: number,
  playerX: number,
  playerZ: number,
  rawDt: number,
): AiKartState[] {
  const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);
  if (nodes.length < 2) return aiKarts.map((a) => ({ ...a }));
  const totalDist = Math.max(1, nodes[nodes.length - 1].dist);

  return aiKarts.map((ai) => {
    if (ai.finished) {
      return ai;
    }

    let boostTimer = Math.max(0, ai.boostTimer - dt);
    let laneSwitchTimer = ai.laneSwitchTimer - dt;
    let targetLatOffset = ai.targetLatOffset;

    if (laneSwitchTimer <= 0) {
      laneSwitchTimer = 1.8 + ((ai.id * 1.37 + ai.progressDist * 0.05) % 1.8);
      // Weave smoothly across the wider 19m highway lanes
      const phase = Math.sin(ai.progressDist * 0.045 + ai.id * 2.1);
      targetLatOffset = clamp(phase * 3.1, -3.4, 3.4);
    }

    // Gentle side-avoidance if close to the player kart
    const distToPlayer = Math.hypot(ai.x - playerX, ai.z - playerZ);
    if (distToPlayer < 4.2) {
      const sNow = sampleRoadAtDistance(nodes, ai.progressDist);
      const rx = Math.cos(sNow.yaw);
      const rz = -Math.sin(sNow.yaw);
      const playerLat = (playerX - sNow.x) * rx + (playerZ - sNow.z) * rz;
      targetLatOffset = playerLat >= 0 ? -3.1 : 3.1;
    }

    const latRate = 1 - Math.exp(-3.6 * dt);
    const nextLat = ai.latOffset + (targetLatOffset - ai.latOffset) * latRate;
    const latVel = (nextLat - ai.latOffset) / dt;

    // Competitive rubber-banding + underwater slowdown so AI karts stay fair underwater
    const gapToPlayer = playerDist - ai.progressDist;
    const rubberBand = clamp(gapToPlayer * 0.14, -2.2, 3.2);
    const isSubmerged = ai.y < WATER_LEVEL - 0.1;
    const targetSpeed =
      (isSubmerged ? ai.baseSpeed * 0.60 : ai.baseSpeed) +
      rubberBand +
      (boostTimer > 0 ? 7.8 : 0);

    const speedAlpha = 1 - Math.exp(-4.5 * dt);
    const speed = ai.speed + (targetSpeed - ai.speed) * speedAlpha;
    const nextDist = Math.min(totalDist, ai.progressDist + speed * dt);
    const finished = nextDist >= totalDist - 1.8;

    const sCur = sampleRoadAtDistance(nodes, nextDist);
    const sBehind = sampleRoadAtDistance(nodes, Math.max(0, nextDist - 2.2));
    const sAhead = sampleRoadAtDistance(nodes, Math.min(totalDist, nextDist + 2.2));

    if (sCur.isBoost && boostTimer <= 0.2) {
      boostTimer = 1.45;
    }

    const rx = Math.cos(sCur.yaw);
    const rz = -Math.sin(sCur.yaw);
    const nextX = sCur.x + rx * nextLat;
    const nextZ = sCur.z + rz * nextLat;
    const smoothRoadY = sCur.y * 0.5 + (sBehind.y + sAhead.y) * 0.25;
    const nextY = smoothRoadY + 0.02;

    const smoothSpan = Math.max(0.4, Math.min(totalDist, nextDist + 2.2) - Math.max(0, nextDist - 2.2));
    const smoothSlope = (sAhead.y - sBehind.y) / smoothSpan;

    const yawHeadingOffset = clamp(-latVel * 0.045, -0.25, 0.25);
    const nextYaw = normalizeAngle(sCur.yaw + yawHeadingOffset);
    const targetPitch = Math.asin(clamp(smoothSlope, -0.65, 0.65));
    const rawSteer = clamp(-sCur.curvature * 14.0 + latVel * 0.35, -1, 1);
    const steerAngle = ai.steerAngle + (rawSteer - ai.steerAngle) * (1 - Math.exp(-10 * dt));
    const targetRoll = clamp(-steerAngle * 0.06, -0.14, 0.14);

    const bodyAlpha = 1 - Math.exp(-14 * dt);
    const pitch = ai.pitch + (targetPitch - ai.pitch) * bodyAlpha;
    const roll = ai.roll + (targetRoll - ai.roll) * bodyAlpha;
    const wheelAngle = ai.wheelAngle + (speed * dt) / 0.29;

    const fx = -Math.sin(nextYaw);
    const fz = -Math.cos(nextYaw);

    return {
      ...ai,
      x: nextX,
      y: nextY,
      z: nextZ,
      vx: fx * speed,
      vz: fz * speed,
      speed,
      yaw: nextYaw,
      pitch,
      roll,
      steerAngle,
      wheelAngle,
      progressDist: nextDist,
      latOffset: nextLat,
      targetLatOffset,
      laneSwitchTimer,
      boostTimer,
      finished,
    };
  });
}

