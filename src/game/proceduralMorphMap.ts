import type { DeliverySurfaceKind, DeliveryRoadSurfaceSample } from '../world/deliveryInfrastructure';
import type { MorphTerrain } from './deliverySettings';

// ---------------------------------------------------------------------------
// Procedural Bizarre Morph-World Generator (Pure Deterministic Logic)
// Generates a complete, self-contained 460m x 460m surreal 3D map per level,
// explicitly built around chaining all 4 Morph Domains:
//   Road (Motorcycle / Car) -> Off-Road (Hoverboard / Rally Car) ->
//   Air (Plane / Drone) -> Underwater (Spirit Bird)
// Zero Three.js or DOM dependencies — 100% unit-testable with node:test.
// ---------------------------------------------------------------------------

export const PROC_WORLD_SIZE = 960;
export const PROC_WORLD_HALF = PROC_WORLD_SIZE * 0.5;
export const PROC_PLAYABLE_RADIUS = 415;
export const PROC_GRID_SEGMENTS = 128;
export const PROC_GRID_STRIDE = PROC_GRID_SEGMENTS + 1;
export const PROC_CELL_SIZE = PROC_WORLD_SIZE / PROC_GRID_SEGMENTS;
export const PROC_WATER_LEVEL = 0;

export type BizarreBiomeId =
  | 'clockwork-origami'
  | 'inverted-spires'
  | 'neon-mycelium'
  | 'checkerboard-reef'
  | 'porcelain-vaults'
  | 'crystal-dunes'
  | 'autumn-glade-wilds'
  | 'sakura-river-highlands';

export interface BizarreBiomeSpec {
  readonly id: BizarreBiomeId;
  readonly name: string;
  readonly shortName: string;
  readonly anomalyLabel: string;
  readonly tagline: string;
  /** When true, populates the procedural terrain with the real Stylized AA Autumn Glade foliage, trees, wildflowers & rocks. */
  readonly isNatureBiome?: boolean;
  readonly groundLowHex: number;
  readonly groundMidHex: number;
  readonly groundHighHex: number;
  readonly cliffHex: number;
  readonly roadHex: number;
  readonly roadStripeHex: number;
  readonly accentHex: string;
  readonly accentNum: number;
  readonly secondaryNum: number;
  readonly waterDeepHex: number;
  readonly waterShallowHex: number;
  readonly skyTopHex: number;
  readonly skyHorizonHex: number;
  readonly fogHex: number;
  readonly fogDensity: number;
  readonly sunHex: number;
  readonly hemiSkyHex: number;
  readonly hemiGroundHex: number;
  readonly terrainRoughnessScale: number;
  readonly ridgeStyle: 'stepped' | 'waves' | 'origami' | 'dunes' | 'spires' | 'terraced';
  readonly stopPrefixes: readonly string[];
  readonly stopSuffixes: readonly string[];
}

export const BIZARRE_BIOMES: readonly BizarreBiomeSpec[] = [
  {
    id: 'clockwork-origami',
    name: 'Clockwork Origami',
    shortName: 'Clockwork',
    anomalyLabel: 'Giant Brass Gears & Paper Cranes',
    tagline: 'Folded terracotta ridges beneath spinning sky-gears and sunken brass canals',
    groundLowHex: 0xd9b37c,
    groundMidHex: 0x89b36b,
    groundHighHex: 0xe69c5b,
    cliffHex: 0x8f553c,
    roadHex: 0x5c5752,
    roadStripeHex: 0xf4c456,
    accentHex: '#d97706',
    accentNum: 0xf59e0b,
    secondaryNum: 0x38bdf8,
    waterDeepHex: 0x0d5d73,
    waterShallowHex: 0x26b5c4,
    skyTopHex: 0x2f7cb8,
    skyHorizonHex: 0xf9dcb2,
    fogHex: 0xead8be,
    fogDensity: 0.00125,
    sunHex: 0xfff0cc,
    hemiSkyHex: 0x8fd2f7,
    hemiGroundHex: 0x9c724d,
    terrainRoughnessScale: 1.05,
    ridgeStyle: 'origami',
    stopPrefixes: ['Brass', 'Origami', 'Pendulum', 'Paper', 'Cogwheel', 'Sunfold'],
    stopSuffixes: ['Terrace', 'Watchtower', 'Slipway', 'Aerie', 'Dock', 'Belfry'],
  },
  {
    id: 'inverted-spires',
    name: 'Inverted Spire Basin',
    shortName: 'Spires',
    anomalyLabel: 'Upside-Down Floating Pyramids',
    tagline: 'Colossal inverted glass monoliths hovering above iridescent dunes and crystal waters',
    groundLowHex: 0x7cb8b6,
    groundMidHex: 0x9e83c7,
    groundHighHex: 0xdf9fc6,
    cliffHex: 0x4c3f73,
    roadHex: 0x3b3d54,
    roadStripeHex: 0x6ef2ff,
    accentHex: '#7c3aed',
    accentNum: 0xa855f7,
    secondaryNum: 0x38e8ff,
    waterDeepHex: 0x1a3f6e,
    waterShallowHex: 0x44c7d6,
    skyTopHex: 0x4a3b8c,
    skyHorizonHex: 0xf7b9ce,
    fogHex: 0xd9bad8,
    fogDensity: 0.0013,
    sunHex: 0xffd7c2,
    hemiSkyHex: 0xd0a8f5,
    hemiGroundHex: 0x524678,
    terrainRoughnessScale: 1.18,
    ridgeStyle: 'spires',
    stopPrefixes: ['Prism', 'Mirage', 'Zenith', 'Obsidian', 'Refract', 'Halo'],
    stopSuffixes: ['Spire', 'Plinth', 'Overlook', 'Citadel', 'Lagoon', 'Vault'],
  },
  {
    id: 'neon-mycelium',
    name: 'Luminous Mycelium',
    shortName: 'Mycelium',
    anomalyLabel: 'Giant Glowing Fungal Canopies',
    tagline: 'Towering bioluminescent mushroom vaults arching over mossy hills and kelp trenches',
    groundLowHex: 0x2b6e6c,
    groundMidHex: 0x3fa378,
    groundHighHex: 0x72cc96,
    cliffHex: 0x294854,
    roadHex: 0x435361,
    roadStripeHex: 0x52ffc4,
    accentHex: '#059669',
    accentNum: 0x10b981,
    secondaryNum: 0xff7396,
    waterDeepHex: 0x0b4354,
    waterShallowHex: 0x23c2a5,
    skyTopHex: 0x1e5c6b,
    skyHorizonHex: 0x9debd3,
    fogHex: 0x87d4c4,
    fogDensity: 0.00135,
    sunHex: 0xd9ffe8,
    hemiSkyHex: 0x8bf2d4,
    hemiGroundHex: 0x28544f,
    terrainRoughnessScale: 1.0,
    ridgeStyle: 'waves',
    stopPrefixes: ['Spore', 'Canopy', 'Kelp', 'Glowcap', 'Lichen', 'Dew'],
    stopSuffixes: ['Hollow', 'Grotto', 'Bridge', 'Perch', 'Trench', 'Grove'],
  },
  {
    id: 'checkerboard-reef',
    name: 'Checkerboard Reef',
    shortName: 'Reef',
    anomalyLabel: 'Gravity-Bent Floating Cubes',
    tagline: 'Sun-drenched stepped coral mesas beneath hovering monolith cubes and turquoise reefs',
    groundLowHex: 0xf0c9a8,
    groundMidHex: 0xf08c84,
    groundHighHex: 0x6ed4b8,
    cliffHex: 0xc25d69,
    roadHex: 0x374151,
    roadStripeHex: 0xffffff,
    accentHex: '#e11d48',
    accentNum: 0xf43f5e,
    secondaryNum: 0x2dd4bf,
    waterDeepHex: 0x0d738a,
    waterShallowHex: 0x3fe0d0,
    skyTopHex: 0x2b95d6,
    skyHorizonHex: 0xffd7c4,
    fogHex: 0xf5d6cc,
    fogDensity: 0.0011,
    sunHex: 0xfff3d9,
    hemiSkyHex: 0xa3e0ff,
    hemiGroundHex: 0xc77d7d,
    terrainRoughnessScale: 1.12,
    ridgeStyle: 'stepped',
    stopPrefixes: ['Coral', 'Checkered', 'Ribbon', 'Tide', 'Atoll', 'Prism'],
    stopSuffixes: ['Mesa', 'Promenade', 'Arch', 'Deck', 'Caldera', 'Pier'],
  },
  {
    id: 'porcelain-vaults',
    name: 'Kintsugi Sky-Vaults',
    shortName: 'Kintsugi',
    anomalyLabel: 'Cracked Porcelain Gold Rings',
    tagline: 'White-and-cobalt ceramic highlands stitched with glowing gold veins and sapphire lagoons',
    groundLowHex: 0xb5d0e8,
    groundMidHex: 0xe8edf5,
    groundHighHex: 0x7ba5d6,
    cliffHex: 0x3b5c8c,
    roadHex: 0x2f4361,
    roadStripeHex: 0xffcb47,
    accentHex: '#2563eb',
    accentNum: 0x3b82f6,
    secondaryNum: 0xfbbf24,
    waterDeepHex: 0x164482,
    waterShallowHex: 0x4ca8eb,
    skyTopHex: 0x2d68b5,
    skyHorizonHex: 0xffe0b8,
    fogHex: 0xdfeaf5,
    fogDensity: 0.00115,
    sunHex: 0xfff1cf,
    hemiSkyHex: 0xbad9ff,
    hemiGroundHex: 0x6783ab,
    terrainRoughnessScale: 1.08,
    ridgeStyle: 'terraced',
    stopPrefixes: ['Kintsugi', 'Cobalt', 'Kiln', 'Porcelain', 'Azure', 'Gilded'],
    stopSuffixes: ['Courtyard', 'Pavilion', 'Archway', 'Sanctum', 'Basin', 'Spire'],
  },
  {
    id: 'crystal-dunes',
    name: 'Singing Crystal Dunes',
    shortName: 'Crystal',
    anomalyLabel: 'Giant Quartz Tuning Forks',
    tagline: 'Sweeping rose-gold sandwaves resonating with colossal quartz monoliths and emerald oases',
    groundLowHex: 0xd9a15b,
    groundMidHex: 0xeba770,
    groundHighHex: 0xf7cf9c,
    cliffHex: 0xa6533c,
    roadHex: 0x6b4f45,
    roadStripeHex: 0x38f2d0,
    accentHex: '#ea580c',
    accentNum: 0xf97316,
    secondaryNum: 0x14b8a6,
    waterDeepHex: 0x0b6b63,
    waterShallowHex: 0x2ad9b6,
    skyTopHex: 0x3482b8,
    skyHorizonHex: 0xffd49e,
    fogHex: 0xf5d6b0,
    fogDensity: 0.00115,
    sunHex: 0xffe8b5,
    hemiSkyHex: 0xffd9a6,
    hemiGroundHex: 0xb06c43,
    terrainRoughnessScale: 1.15,
    ridgeStyle: 'dunes',
    stopPrefixes: ['Quartz', 'Dune', 'Mirage', 'Amber', 'Resonant', 'Oasis'],
    stopSuffixes: ['Crest', 'Viaduct', 'Spire', 'Sands', 'Spring', 'Beacon'],
  },
  {
    id: 'autumn-glade-wilds',
    name: 'Autumn Glade Wilds',
    shortName: 'Glade Wilds',
    anomalyLabel: 'Maple Forests, Floating Meadows & Sunlit Rivers',
    tagline: 'Procedural sunlit autumn woodlands filled with crimson maples, birch groves, and crystal river crossings',
    isNatureBiome: true,
    groundLowHex: 0xc2b282,
    groundMidHex: 0x6ea64f,
    groundHighHex: 0xa8b852,
    cliffHex: 0x736c63,
    roadHex: 0x6c655c,
    roadStripeHex: 0xf7e3a8,
    accentHex: '#d97706',
    accentNum: 0xe66430,
    secondaryNum: 0x38bdf8,
    waterDeepHex: 0x105b78,
    waterShallowHex: 0x2ec4cc,
    skyTopHex: 0x3487cf,
    skyHorizonHex: 0xfff0cc,
    fogHex: 0xe9eef0,
    fogDensity: 0.00105,
    sunHex: 0xfff3d4,
    hemiSkyHex: 0xaad9ff,
    hemiGroundHex: 0x6d7d47,
    terrainRoughnessScale: 0.96,
    ridgeStyle: 'waves',
    stopPrefixes: ['Maple', 'Birch', 'Sunlit', 'Cedar', 'Meadow', 'Brook'],
    stopSuffixes: ['Glade', 'Crossing', 'Overlook', 'Shrine', 'Hollow', 'Landing'],
  },
  {
    id: 'sakura-river-highlands',
    name: 'Sakura River Highlands',
    shortName: 'Sakura Valley',
    anomalyLabel: 'Cherry Blossom Groves & Floating Forest Isles',
    tagline: 'Procedural blossom-lined hills, emerald river valleys, and floating sakura sanctuaries built for chaining morphs',
    isNatureBiome: true,
    groundLowHex: 0xb8c796,
    groundMidHex: 0x5ca65c,
    groundHighHex: 0x7dc26b,
    cliffHex: 0x697078,
    roadHex: 0x5d626b,
    roadStripeHex: 0xffc7d9,
    accentHex: '#db2777',
    accentNum: 0xf472b6,
    secondaryNum: 0x38bdf8,
    waterDeepHex: 0x115f80,
    waterShallowHex: 0x3ad0d9,
    skyTopHex: 0x3a92d9,
    skyHorizonHex: 0xffe4ec,
    fogHex: 0xf0eaf0,
    fogDensity: 0.0010,
    sunHex: 0xfff5e4,
    hemiSkyHex: 0xc2e2ff,
    hemiGroundHex: 0x678556,
    terrainRoughnessScale: 0.94,
    ridgeStyle: 'terraced',
    stopPrefixes: ['Sakura', 'Blossom', 'Jade', 'Petal', 'Spring', 'Willow'],
    stopSuffixes: ['Bridge', 'Terrace', 'Grove', 'Pavilion', 'Cove', 'Shrine'],
  },
] as const;

export function getBizarreBiomeSpec(id: BizarreBiomeId): BizarreBiomeSpec {
  return BIZARRE_BIOMES.find((b) => b.id === id) ?? BIZARRE_BIOMES[0];
}

export interface Vec2Point {
  readonly x: number;
  readonly z: number;
}

export interface ProceduralRoadRibbon {
  readonly id: string;
  readonly type: Exclude<DeliverySurfaceKind, 'offroad' | 'glade-trail'>;
  readonly width: number;
  readonly waypoints: readonly Vec2Point[];
}

export interface ProceduralRamp {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly length: number;
  readonly width: number;
  readonly baseY: number;
  readonly topY: number;
  readonly launchBoostMps: number;
}

export interface ProceduralSkyIsland {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly thickness: number;
  readonly hasStopPad: boolean;
}

export interface ProceduralMorphGate {
  readonly id: string;
  readonly kind: 'air-ring' | 'water-arch';
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly radius: number;
}

export interface ProceduralLandmark {
  readonly id: string;
  readonly biomeId: BizarreBiomeId;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly scale: number;
  readonly variant: number;
}

export interface ProceduralStopNode {
  readonly id: string;
  readonly name: string;
  readonly district: string;
  readonly terrainDomain: MorphTerrain;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly legDistanceMeters: number;
}

export interface ProceduralWaterTrench {
  readonly waypoints: readonly Vec2Point[];
  readonly halfWidth: number;
  readonly bedDepth: number;
}

export interface ProceduralWaterLake {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly bedDepth: number;
}

export interface ProceduralSpawnPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export interface ProceduralMorphMap {
  readonly seed: number;
  readonly biome: BizarreBiomeSpec;
  readonly worldSize: number;
  readonly playableRadius: number;
  readonly waterLevel: number;
  readonly morphSequence: readonly MorphTerrain[];
  readonly spawnPose: ProceduralSpawnPose;
  readonly stops: readonly ProceduralStopNode[];
  readonly roads: readonly ProceduralRoadRibbon[];
  readonly ramps: readonly ProceduralRamp[];
  readonly skyIslands: readonly ProceduralSkyIsland[];
  readonly morphGates: readonly ProceduralMorphGate[];
  readonly waterTrench: ProceduralWaterTrench;
  readonly waterLakes: readonly ProceduralWaterLake[];
  readonly landmarks: readonly ProceduralLandmark[];
  readonly heightGrid: Float32Array;
  readonly groundHeightAt: (x: number, z: number, refY?: number) => number;
  readonly queryRoadSurface: (x: number, z: number) => DeliveryRoadSurfaceSample;
  readonly sampleRampAt: (
    x: number,
    z: number,
  ) => { readonly onRamp: boolean; readonly surfaceY: number; readonly ramp: ProceduralRamp | null; readonly progress: number };
}

// ---------------------------------------------------------------------------
// Deterministic Seeded PRNG & Smooth Value Noise
// ---------------------------------------------------------------------------

function createSeededRng(seed: number): () => number {
  let s = (Math.abs(Math.floor(seed)) || 1337) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2i(ix: number, iz: number, seed: number): number {
  let h = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function valueNoise2D(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const n00 = hash2i(ix, iz, seed);
  const n10 = hash2i(ix + 1, iz, seed);
  const n01 = hash2i(ix, iz + 1, seed);
  const n11 = hash2i(ix + 1, iz + 1, seed);
  const nx0 = n00 + (n10 - n00) * ux;
  const nx1 = n01 + (n11 - n01) * ux;
  return nx0 + (nx1 - nx0) * uz;
}

function fbm2D(x: number, z: number, seed: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += (valueNoise2D(x * freq, z * freq, seed + i * 97) * 2 - 1) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.05;
  }
  return norm > 0 ? sum / norm : 0;
}

function distToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): { distSq: number; t: number } {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) {
    const ox = px - ax;
    const oz = pz - az;
    return { distSq: ox * ox + oz * oz, t: 0 };
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const cx = ax + dx * t;
  const cz = az + dz * t;
  const ox = px - cx;
  const oz = pz - cz;
  return { distSq: ox * ox + oz * oz, t };
}

function distToPolyline(px: number, pz: number, pts: readonly Vec2Point[]): number {
  let bestSq = Infinity;
  for (let i = 0; i + 1 < pts.length; i += 1) {
    const res = distToSegmentSq(px, pz, pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z);
    if (res.distSq < bestSq) bestSq = res.distSq;
  }
  return Math.sqrt(bestSq);
}

function sampleCatmullRom2D(controlPts: readonly Vec2Point[], stepsPerSeg: number): Vec2Point[] {
  if (controlPts.length < 2) return [...controlPts];
  const out: Vec2Point[] = [];
  for (let i = 0; i < controlPts.length - 1; i += 1) {
    const p0 = controlPts[Math.max(0, i - 1)];
    const p1 = controlPts[i];
    const p2 = controlPts[i + 1];
    const p3 = controlPts[Math.min(controlPts.length - 1, i + 2)];
    for (let s = 0; s < stepsPerSeg; s += 1) {
      const t = s / stepsPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const z =
        0.5 *
        (2 * p1.z +
          (-p0.z + p2.z) * t +
          (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
          (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3);
      out.push({ x, z });
    }
  }
  out.push(controlPts[controlPts.length - 1]);
  return out;
}

// ---------------------------------------------------------------------------
// Core Procedural Morph-Map Generator
// ---------------------------------------------------------------------------

export interface GenerateProceduralMorphMapOptions {
  readonly seed: number;
  readonly stopCount?: 2 | 3 | 4 | 5 | 6;
  readonly forceBiomeId?: BizarreBiomeId;
}

/**
 * Deterministically builds a sprawling 960m x 960m procedural realm with wide boulevards,
 * huge navigable river channels & lagoons, wild off-road highlands, and sky islands
 * engineered around chaining Road -> Off-Road -> Air -> Underwater morphs for extended runs!
 */
export function generateProceduralMorphMap(
  options: GenerateProceduralMorphMapOptions,
): ProceduralMorphMap {
  const seed = (Math.abs(Math.floor(options.seed)) || 701) >>> 0;
  const rand = createSeededRng(seed);
  const stopCount = options.stopCount ?? 4;

  const biome = options.forceBiomeId
    ? getBizarreBiomeSpec(options.forceBiomeId)
    : BIZARRE_BIOMES[Math.floor(rand() * BIZARRE_BIOMES.length) % BIZARRE_BIOMES.length];

  // Rotate the entire course layout by a random seed angle so every level flows in a fresh direction!
  const baseAngle = rand() * Math.PI * 2;
  const turnSign = rand() < 0.5 ? 1 : -1;
  const rotPt = (lx: number, lz: number): Vec2Point => {
    const c = Math.cos(baseAngle);
    const s = Math.sin(baseAngle);
    return {
      x: lx * c - lz * s,
      z: lx * s + lz * c,
    };
  };

  // Pick one of 3 distinct 4-terrain morph chain permutations (always starting on Road so launch is crisp!)
  const sequenceTemplates: readonly (readonly MorphTerrain[])[] = [
    ['road', 'offroad', 'air', 'water'],
    ['road', 'air', 'water', 'offroad'],
    ['road', 'offroad', 'water', 'air'],
  ];
  const fullChain = sequenceTemplates[Math.floor(rand() * sequenceTemplates.length) % sequenceTemplates.length];

  // Key spatial anchors inside a sprawling ±380m playable realm (inside a 960m x 960m world!)
  // Spawn sits on a wide, sunlit starting boulevard facing straight into the grand vista & morph zones.
  const jitter = (amt: number) => (rand() - 0.5) * 2 * amt;

  const pSpawn = rotPt(jitter(18), 310 + jitter(16));
  const pRoadMid = rotPt(turnSign * (64 + jitter(18)), 186 + jitter(18));
  const pRoadEnd = rotPt(turnSign * (152 + jitter(24)), 56 + jitter(22));

  // Scenic coastal boulevard spur curving out to the eastern ridge & off-road valley
  const pCoastalSpur = rotPt(turnSign * (238 + jitter(20)), 176 + jitter(20));

  // Off-road wild highland zone (sprawling rolling dunes / folded ridges / glowing hills)
  const pOffroadMid = rotPt(turnSign * (262 + jitter(26)), -62 + jitter(24));
  const pOffroadEnd = rotPt(turnSign * (168 + jitter(26)), -226 + jitter(24));

  // Air chasm + Floating Sky Islands perched high above the northern abyssal lagoon
  const pSkyRampBase = rotPt(turnSign * (76 + jitter(20)), -252 + jitter(20));
  const pSkyIsland = rotPt(-turnSign * (86 + jitter(24)), -238 + jitter(22));
  const pSkyIsland2 = rotPt(turnSign * (24 + jitter(20)), -76 + jitter(20));

  // Grand Deep River Trench carving a sweeping 92m-wide navigable waterway across the western realm
  const pTrenchStart = rotPt(-turnSign * (204 + jitter(22)), -164 + jitter(22));
  const pTrenchMid = rotPt(-turnSign * (248 + jitter(24)), 28 + jitter(24));
  const pTrenchEnd = rotPt(-turnSign * (132 + jitter(22)), 194 + jitter(20));

  // Secondary Return Avenue & Waterfront Lagoon Basin
  const pReturnMid = rotPt(-turnSign * (16 + jitter(18)), 88 + jitter(20));
  const pEmeraldBay = rotPt(-turnSign * (112 + jitter(16)), -42 + jitter(16));

  // Build 3 Wide, Sweeping Road Ribbons (Grand Boulevard 24m + Scenic Return Avenue 19.5m + Coastal Causeway 18m)
  // Extend a 38m starting runway apron behind pSpawn so the road flows continuously beneath the camera at launch.
  const startDx = pRoadMid.x - pSpawn.x;
  const startDz = pRoadMid.z - pSpawn.z;
  const startLen = Math.max(1, Math.hypot(startDx, startDz));
  const pSpawnApron: Vec2Point = {
    x: pSpawn.x - (startDx / startLen) * 38,
    z: pSpawn.z - (startDz / startLen) * 38,
  };
  const mainRoadCtrl: Vec2Point[] = [pSpawnApron, pSpawn, pRoadMid, pRoadEnd];
  const mainRoadWaypoints = sampleCatmullRom2D(mainRoadCtrl, 14);

  const returnRoadCtrl: Vec2Point[] = [
    pTrenchEnd,
    pReturnMid,
    pRoadMid,
  ];
  const returnRoadWaypoints = sampleCatmullRom2D(returnRoadCtrl, 12);

  const coastalRoadCtrl: Vec2Point[] = [
    pRoadMid,
    pCoastalSpur,
    pRoadEnd,
  ];
  const coastalRoadWaypoints = sampleCatmullRom2D(coastalRoadCtrl, 12);

  const roads: ProceduralRoadRibbon[] = [
    {
      id: `proc_road_main_${seed}`,
      type: 'cobblestone',
      width: 24.0,
      waypoints: mainRoadWaypoints,
    },
    {
      id: `proc_road_return_${seed}`,
      type: 'cobblestone',
      width: 19.5,
      waypoints: returnRoadWaypoints,
    },
    {
      id: `proc_road_coastal_${seed}`,
      type: 'dirt-shortcut',
      width: 18.0,
      waypoints: coastalRoadWaypoints,
    },
  ];

  // Build Grand Deep Navigable River Trench (46m half-width -> 92m wide!) + 2 Huge Scenic Lagoons
  const trenchWaypoints = sampleCatmullRom2D(
    [
      rotPt(-turnSign * 318, -290),
      pTrenchStart,
      pTrenchMid,
      pTrenchEnd,
      rotPt(-turnSign * 265, 336),
    ],
    12,
  );
  const waterTrench: ProceduralWaterTrench = {
    waypoints: trenchWaypoints,
    halfWidth: 46,
    bedDepth: -9.5,
  };

  const waterLakes: ProceduralWaterLake[] = [
    {
      id: `proc_lake_chasm_${seed}`,
      x: pSkyIsland.x,
      z: pSkyIsland.z,
      radius: 92,
      bedDepth: -8.8,
    },
    {
      id: `proc_lake_bay_${seed}`,
      x: pEmeraldBay.x,
      z: pEmeraldBay.z,
      radius: 82,
      bedDepth: -8.4,
    },
  ];

  // Sculpt the complete 129x129 procedural heightfield (`heightGrid`) matching biome ridgeStyle
  const heightGrid = new Float32Array(PROC_GRID_STRIDE * PROC_GRID_STRIDE);
  const offroadClusterCenter = {
    x: (pOffroadMid.x + pOffroadEnd.x) * 0.5,
    z: (pOffroadMid.z + pOffroadEnd.z) * 0.5,
  };

  const evaluateRawTerrainY = (x: number, z: number): number => {
    const radial = Math.hypot(x, z);
    const n1 = fbm2D(x * 0.0068, z * 0.0068, seed + 17, 3);
    const n2 = fbm2D(x * 0.017, z * 0.017, seed + 211, 2);

    // Base biome landform profile with sweeping hills & dramatic valleys
    let h = 4.8 + n1 * 12.2 * biome.terrainRoughnessScale + n2 * 3.6;
    if (biome.ridgeStyle === 'stepped') {
      h = Math.round(h / 2.6) * 2.6 * 0.62 + h * 0.38;
    } else if (biome.ridgeStyle === 'origami') {
      h = 4.2 + Math.abs(n1) * 14.5 + Math.abs(n2) * 3.4;
    } else if (biome.ridgeStyle === 'dunes') {
      const wave = Math.sin((x * 0.028 + z * 0.021) + n1 * 2.4) * 4.2;
      h = 5.0 + wave + n1 * 8.2;
    } else if (biome.ridgeStyle === 'spires') {
      const crest = Math.pow(Math.max(0, Math.abs(n1)), 1.35) * 18.0;
      h = 3.8 + crest + n2 * 3.0;
    } else if (biome.ridgeStyle === 'terraced') {
      const step = Math.floor((h + 2) / 3.4) * 3.4;
      h = step * 0.52 + h * 0.48;
    }

    // Accentuate expansive Off-Road ridge swells in the Off-Road zone so Hoverboard/Rally Car soar!
    const offDist = Math.hypot(x - offroadClusterCenter.x, z - offroadClusterCenter.z);
    const offWeight = 1 - smoothstep(55, 185, offDist);
    if (offWeight > 0.01) {
      const duneSwell = Math.sin(x * 0.048 + z * 0.04) * 2.8 + 3.0;
      h += offWeight * duneSwell;
    }

    // Carve the Grand Deep Navigable River Trench (92m wide, -9.5m deep!)
    const dTrench = distToPolyline(x, z, trenchWaypoints);
    const trenchFactor = 1 - smoothstep(waterTrench.halfWidth * 0.52, waterTrench.halfWidth + 24, dTrench);
    if (trenchFactor > 0.001) {
      const bedY = waterTrench.bedDepth + n2 * 1.2;
      h = h * (1 - trenchFactor) + bedY * trenchFactor;
    }

    // Carve the 2 Huge Navigable Scenic Lagoons / Lakes for extended boat, sub & plane water runs
    for (let li = 0; li < waterLakes.length; li += 1) {
      const lake = waterLakes[li];
      const dLake = Math.hypot(x - lake.x, z - lake.z);
      const lakeFactor = 1 - smoothstep(lake.radius * 0.48, lake.radius + 22, dLake);
      if (lakeFactor > 0.001) {
        const bedY = lake.bedDepth + n2 * 1.0;
        h = h * (1 - lakeFactor) + bedY * lakeFactor;
      }
    }

    // Smoothly grade all 3 Wide Road Corridors AFTER water carving so boulevards & causeways stay crisp, dry & smooth!
    const dMainRoad = distToPolyline(x, z, mainRoadWaypoints);
    const roadBlend = 1 - smoothstep(13.5, 29.0, dMainRoad);
    if (roadBlend > 0.001) {
      const targetRoadY = 4.2 + Math.sin(x * 0.009 + z * 0.009) * 1.6;
      h = h * (1 - roadBlend) + targetRoadY * roadBlend;
    }

    const dRetRoad = distToPolyline(x, z, returnRoadWaypoints);
    const retBlend = 1 - smoothstep(11.0, 24.5, dRetRoad);
    if (retBlend > 0.001) {
      const targetRetY = 4.4 + Math.cos(x * 0.009 - z * 0.009) * 1.4;
      h = h * (1 - retBlend) + targetRetY * retBlend;
    }

    const dCoastalRoad = distToPolyline(x, z, coastalRoadWaypoints);
    const coastalBlend = 1 - smoothstep(10.2, 23.0, dCoastalRoad);
    if (coastalBlend > 0.001) {
      const targetCoastalY = 4.8 + Math.sin(x * 0.011 - z * 0.008) * 1.8;
      h = h * (1 - coastalBlend) + targetCoastalY * coastalBlend;
    }

    // Natural ocean perimeter ring beyond playable radius (> 372m sinks gracefully into wide open sea)
    const outerSea = smoothstep(372, 452, radial);
    if (outerSea > 0.001) {
      h = h * (1 - outerSea) + (-8.8) * outerSea;
    }

    return h;
  };

  for (let iz = 0; iz <= PROC_GRID_SEGMENTS; iz += 1) {
    const vz = -PROC_WORLD_HALF + iz * PROC_CELL_SIZE;
    const row = iz * PROC_GRID_STRIDE;
    for (let ix = 0; ix <= PROC_GRID_SEGMENTS; ix += 1) {
      const vx = -PROC_WORLD_HALF + ix * PROC_CELL_SIZE;
      heightGrid[row + ix] = evaluateRawTerrainY(vx, vz);
    }
  }

  // Exact Three.js PlaneGeometry triangle height interpolation (matches rendered terrain mesh bit-for-bit!)
  const sampleGridHeight = (x: number, z: number): number => {
    const cx = Math.max(-PROC_WORLD_HALF, Math.min(PROC_WORLD_HALF, x));
    const cz = Math.max(-PROC_WORLD_HALF, Math.min(PROC_WORLD_HALF, z));
    const fx = (cx + PROC_WORLD_HALF) / PROC_CELL_SIZE;
    const fz = (cz + PROC_WORLD_HALF) / PROC_CELL_SIZE;
    const ix = Math.min(PROC_GRID_SEGMENTS - 1, Math.max(0, Math.floor(fx)));
    const iz = Math.min(PROC_GRID_SEGMENTS - 1, Math.max(0, Math.floor(fz)));
    const u = fx - ix;
    const v = fz - iz;

    const r0 = iz * PROC_GRID_STRIDE;
    const r1 = (iz + 1) * PROC_GRID_STRIDE;
    const h00 = heightGrid[r0 + ix];
    const h10 = heightGrid[r0 + ix + 1];
    const h01 = heightGrid[r1 + ix];
    const h11 = heightGrid[r1 + ix + 1];

    if (u + v <= 1) {
      return h00 + u * (h10 - h00) + v * (h01 - h00);
    }
    return h11 + (1 - u) * (h01 - h11) + (1 - v) * (h10 - h11);
  };

  // Build 3 Wide Sky Launch Ramps aimed across the Air Chasm, Off-Road Hills & Emerald Bay!
  const aimYaw = (from: Vec2Point, to: Vec2Point): number => {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    // Fuyukaze forward vector is (-sin(yaw), 0, -cos(yaw))
    return Math.atan2(-dx, -dz);
  };

  const ramp1BaseY = Math.max(1.2, sampleGridHeight(pSkyRampBase.x, pSkyRampBase.z));
  const ramp2Pos = {
    x: pRoadEnd.x + (pOffroadMid.x - pRoadEnd.x) * 0.14,
    z: pRoadEnd.z + (pOffroadMid.z - pRoadEnd.z) * 0.14,
  };
  const ramp2BaseY = Math.max(1.2, sampleGridHeight(ramp2Pos.x, ramp2Pos.z));
  const ramp3Pos = {
    x: pReturnMid.x + (pEmeraldBay.x - pReturnMid.x) * 0.25,
    z: pReturnMid.z + (pEmeraldBay.z - pReturnMid.z) * 0.25,
  };
  const ramp3BaseY = Math.max(1.4, sampleGridHeight(ramp3Pos.x, ramp3Pos.z));

  const ramps: ProceduralRamp[] = [
    {
      id: `proc_ramp_sky_${seed}`,
      x: pSkyRampBase.x,
      z: pSkyRampBase.z,
      yaw: aimYaw(pSkyRampBase, pSkyIsland),
      length: 28,
      width: 17.5,
      baseY: ramp1BaseY,
      topY: ramp1BaseY + 9.2,
      launchBoostMps: 40,
    },
    {
      id: `proc_ramp_launch_${seed}`,
      x: ramp2Pos.x,
      z: ramp2Pos.z,
      yaw: aimYaw(ramp2Pos, pOffroadMid),
      length: 22,
      width: 16.0,
      baseY: ramp2BaseY,
      topY: ramp2BaseY + 5.8,
      launchBoostMps: 34,
    },
    {
      id: `proc_ramp_bay_${seed}`,
      x: ramp3Pos.x,
      z: ramp3Pos.z,
      yaw: aimYaw(ramp3Pos, pSkyIsland2),
      length: 22,
      width: 15.5,
      baseY: ramp3BaseY,
      topY: ramp3BaseY + 6.4,
      launchBoostMps: 36,
    },
  ];

  // Build 4 Floating Sky Islands (Primary Air Drop-Off Island + Secondary Air Platform + 2 scenic stepping-stones)
  const skyIslands: ProceduralSkyIsland[] = [
    {
      id: `proc_island_main_${seed}`,
      x: pSkyIsland.x,
      y: 21.0 + rand() * 5,
      z: pSkyIsland.z,
      radius: 26,
      thickness: 13,
      hasStopPad: true,
    },
    {
      id: `proc_island_secondary_${seed}`,
      x: pSkyIsland2.x,
      y: 24.5 + rand() * 5,
      z: pSkyIsland2.z,
      radius: 20,
      thickness: 10.5,
      hasStopPad: true,
    },
    {
      id: `proc_island_sat1_${seed}`,
      x: (pSkyRampBase.x + pSkyIsland.x) * 0.5 + jitter(24),
      y: 23.0 + rand() * 6,
      z: (pSkyRampBase.z + pSkyIsland.z) * 0.5 + jitter(24),
      radius: 15.5,
      thickness: 8.5,
      hasStopPad: false,
    },
    {
      id: `proc_island_sat2_${seed}`,
      x: pEmeraldBay.x + turnSign * 26,
      y: 28.0 + rand() * 6,
      z: pEmeraldBay.z - 28,
      radius: 16.5,
      thickness: 9.0,
      hasStopPad: false,
    },
  ];

  // Build Glowing Air Morph Rings & Underwater Trench Arch Gates to visually telegraph morph routes!
  const morphGates: ProceduralMorphGate[] = [];
  const mainIsland = skyIslands[0];
  const secondIsland = skyIslands[1];
  // 5 Air Rings arching from Sky Ramp -> Main Sky Island -> Central Sky Island
  for (let i = 0; i < 3; i += 1) {
    const t = (i + 1) / 4;
    const gx = pSkyRampBase.x + (mainIsland.x - pSkyRampBase.x) * t;
    const gz = pSkyRampBase.z + (mainIsland.z - pSkyRampBase.z) * t;
    const gy = ramps[0].topY + Math.sin(t * Math.PI) * 11.5 + (mainIsland.y - ramps[0].topY) * t + 3.0;
    morphGates.push({
      id: `proc_air_ring_${i}_${seed}`,
      kind: 'air-ring',
      x: gx,
      y: gy,
      z: gz,
      yaw: ramps[0].yaw,
      radius: 7.4,
    });
  }
  for (let i = 0; i < 2; i += 1) {
    const t = (i + 1) / 3;
    const gx = mainIsland.x + (secondIsland.x - mainIsland.x) * t;
    const gz = mainIsland.z + (secondIsland.z - mainIsland.z) * t;
    const gy = mainIsland.y + (secondIsland.y - mainIsland.y) * t + 5.0;
    morphGates.push({
      id: `proc_air_ring_cross_${i}_${seed}`,
      kind: 'air-ring',
      x: gx,
      y: gy,
      z: gz,
      yaw: aimYaw(mainIsland, secondIsland),
      radius: 7.6,
    });
  }
  // 6 Submerged Underwater Arch Gates spaced along the grand River Trench & Emerald Bay!
  const trenchGateIndices = [
    Math.floor(trenchWaypoints.length * 0.18),
    Math.floor(trenchWaypoints.length * 0.34),
    Math.floor(trenchWaypoints.length * 0.5),
    Math.floor(trenchWaypoints.length * 0.66),
    Math.floor(trenchWaypoints.length * 0.82),
  ];
  for (let i = 0; i < trenchGateIndices.length; i += 1) {
    const idx = Math.max(1, Math.min(trenchWaypoints.length - 2, trenchGateIndices[i]));
    const curr = trenchWaypoints[idx];
    const next = trenchWaypoints[idx + 1];
    morphGates.push({
      id: `proc_water_arch_${i}_${seed}`,
      kind: 'water-arch',
      x: curr.x,
      y: -1.8,
      z: curr.z,
      yaw: aimYaw(curr, next),
      radius: 8.2,
    });
  }
  morphGates.push({
    id: `proc_water_arch_bay_${seed}`,
    kind: 'water-arch',
    x: pEmeraldBay.x,
    y: -1.8,
    z: pEmeraldBay.z,
    yaw: aimYaw(pEmeraldBay, pTrenchMid),
    radius: 8.5,
  });

  // Ramp surface sampler (exact oriented rectangle + smooth quadratic upward curve)
  const sampleRampAt = (
    x: number,
    z: number,
  ): { onRamp: boolean; surfaceY: number; ramp: ProceduralRamp | null; progress: number } => {
    for (let i = 0; i < ramps.length; i += 1) {
      const r = ramps[i];
      const dx = x - r.x;
      const dz = z - r.z;
      const maxR = r.length * 0.65 + r.width;
      if (dx * dx + dz * dz > maxR * maxR) continue;
      // Local forward = (-sin(yaw), -cos(yaw)), right = (cos(yaw), -sin(yaw))
      const fx = -Math.sin(r.yaw);
      const fz = -Math.cos(r.yaw);
      const rx = Math.cos(r.yaw);
      const rz = -Math.sin(r.yaw);
      const along = dx * fx + dz * fz; // [-length/2 .. +length/2]
      const lateral = dx * rx + dz * rz;
      if (Math.abs(lateral) <= r.width * 0.54 && along >= -r.length * 0.5 && along <= r.length * 0.52) {
        const t = Math.max(0, Math.min(1, (along + r.length * 0.5) / r.length));
        const surfaceY = r.baseY + (r.topY - r.baseY) * Math.pow(t, 1.25);
        return { onRamp: true, surfaceY, ramp: r, progress: t };
      }
    }
    return { onRamp: false, surfaceY: -999, ramp: null, progress: 0 };
  };

  // Unified Ground + Ramp + Floating Sky Island Deck height query!
  const groundHeightAt = (x: number, z: number, refY?: number): number => {
    let h = sampleGridHeight(x, z);
    const rampHit = sampleRampAt(x, z);
    if (rampHit.onRamp && rampHit.surfaceY > h) {
      h = rampHit.surfaceY;
    }
    // Floating Sky Island solid top decks (only snap onto top when caller passes a high refY near/above deck!)
    if (refY !== undefined) {
      for (let i = 0; i < skyIslands.length; i += 1) {
        const isl = skyIslands[i];
        const d = Math.hypot(x - isl.x, z - isl.z);
        if (d <= isl.radius * 0.96 && refY >= isl.y - 3.2) {
          const rimTaper = 1 - smoothstep(isl.radius * 0.72, isl.radius * 0.96, d) * 0.35;
          const deckY = isl.y * rimTaper + (isl.y - 1.2) * (1 - rimTaper);
          if (deckY > h) h = deckY;
        }
      }
    }
    return h;
  };

  // Road vs Off-Road surface classifier matching the rendered 3D roads & launch ramps!
  const queryRoadSurface = (x: number, z: number): DeliveryRoadSurfaceSample => {
    const rampHit = sampleRampAt(x, z);
    if (rampHit.onRamp && rampHit.ramp) {
      return {
        onRoad: true,
        surfaceKind: 'cobblestone',
        roadId: rampHit.ramp.id,
        distFromCenter: 0,
        halfWidth: rampHit.ramp.width * 0.5,
      };
    }

    for (let i = 0; i < roads.length; i += 1) {
      const road = roads[i];
      const d = distToPolyline(x, z, road.waypoints);
      const hw = road.width * 0.5;
      if (d <= hw + 0.25) {
        return {
          onRoad: true,
          surfaceKind: road.type,
          roadId: road.id,
          distFromCenter: d,
          halfWidth: hw,
        };
      }
    }

    return {
      onRoad: false,
      surfaceKind: 'offroad',
      roadId: null,
      distFromCenter: 99,
      halfWidth: 0,
    };
  };

  // Build Named Multi-Domain Stops tailored directly to the 4 Morph Terrains!
  const makeStopName = (idx: number): string => {
    const pre = biome.stopPrefixes[(Math.floor(rand() * 99) + idx) % biome.stopPrefixes.length];
    const suf = biome.stopSuffixes[(Math.floor(rand() * 99) + idx * 2) % biome.stopSuffixes.length];
    return `${pre} ${suf}`;
  };

  const stopCandidates: Record<MorphTerrain, { x: number; y: number; z: number; radius: number }> = {
    road: {
      x: pRoadEnd.x,
      y: Math.max(1.5, sampleGridHeight(pRoadEnd.x, pRoadEnd.z)),
      z: pRoadEnd.z,
      radius: 10.5,
    },
    offroad: {
      x: pOffroadEnd.x,
      y: Math.max(1.5, sampleGridHeight(pOffroadEnd.x, pOffroadEnd.z)),
      z: pOffroadEnd.z,
      radius: 11.5,
    },
    air: {
      x: mainIsland.x,
      y: mainIsland.y + 0.5,
      z: mainIsland.z,
      radius: 15.0,
    },
    water: {
      x: pTrenchMid.x,
      y: -1.4,
      z: pTrenchMid.z,
      radius: 14.5,
    },
  };

  // Order stops so every level takes the player across all 4 distinct morph domains
  // with long, expansive legs (4, 5, or 6 stops) to thoroughly enjoy every vehicle & terrain!
  const orderedStopTerrains: MorphTerrain[] =
    stopCount === 2
      ? [fullChain[1], fullChain[2]]
      : stopCount === 3
        ? [fullChain[1], fullChain[2], fullChain[3]]
        : stopCount === 4
          ? [fullChain[1], fullChain[2], fullChain[3], 'road']
          : stopCount === 5
            ? [fullChain[1], fullChain[2], fullChain[3], 'road', 'water']
            : [fullChain[1], fullChain[2], fullChain[3], 'road', 'water', 'air'];

  const morphSequence: MorphTerrain[] = ['road', ...orderedStopTerrains.filter((t, i, arr) => i === 0 || arr[i - 1] !== t)];

  const stops: ProceduralStopNode[] = [];
  let prevX = pSpawn.x;
  let prevZ = pSpawn.z;
  const domainVisitCount: Record<MorphTerrain, number> = { road: 0, offroad: 0, air: 0, water: 0 };
  for (let i = 0; i < orderedStopTerrains.length; i += 1) {
    const dom = orderedStopTerrains[i];
    const visitIdx = domainVisitCount[dom];
    domainVisitCount[dom] += 1;
    let pt = stopCandidates[dom];
    if (dom === 'road' && visitIdx > 0) {
      pt = {
        x: pReturnMid.x,
        y: Math.max(1.5, sampleGridHeight(pReturnMid.x, pReturnMid.z)),
        z: pReturnMid.z,
        radius: 13,
      };
    } else if (dom === 'road' && i === orderedStopTerrains.length - 1) {
      pt = {
        x: pReturnMid.x,
        y: Math.max(1.5, sampleGridHeight(pReturnMid.x, pReturnMid.z)),
        z: pReturnMid.z,
        radius: 13,
      };
    } else if (dom === 'water' && visitIdx > 0) {
      pt = {
        x: pEmeraldBay.x,
        y: -1.4,
        z: pEmeraldBay.z,
        radius: 16.5,
      };
    } else if (dom === 'air' && visitIdx > 0) {
      pt = {
        x: secondIsland.x,
        y: secondIsland.y + 0.5,
        z: secondIsland.z,
        radius: 16.0,
      };
    } else if (dom === 'offroad' && visitIdx > 0) {
      pt = {
        x: pCoastalSpur.x,
        y: Math.max(1.5, sampleGridHeight(pCoastalSpur.x, pCoastalSpur.z)),
        z: pCoastalSpur.z,
        radius: 13.5,
      };
    }
    const legDist = Math.max(145, Math.round(Math.hypot(pt.x - prevX, pt.z - prevZ) * 1.16));
    stops.push({
      id: `proc_stop_${seed}_${i}_${dom}`,
      name: makeStopName(i),
      district: `${biome.shortName} · ${dom === 'water' ? 'Lagoon & River' : dom === 'offroad' ? 'Off-Road' : dom === 'air' ? 'Sky Island' : 'Grand Boulevard'}`,
      terrainDomain: dom,
      x: pt.x,
      y: pt.y,
      z: pt.z,
      radius: pt.radius,
      legDistanceMeters: legDist,
    });
    prevX = pt.x;
    prevZ = pt.z;
  }

  // Spawn Pose: grounded cleanly on the wide paved starting boulevard facing along the road into the first vista!
  const spawnLookPt = mainRoadWaypoints[Math.min(18, mainRoadWaypoints.length - 1)] ?? pRoadMid;
  const spawnPose: ProceduralSpawnPose = {
    x: pSpawn.x,
    y: Math.max(1.6, sampleGridHeight(pSpawn.x, pSpawn.z)),
    z: pSpawn.z,
    yaw: aimYaw(pSpawn, spawnLookPt),
  };

  // Place 28 Bizarre Surreal Megastructures framing the wide horizons & lagoons without blocking roads!
  const landmarks: ProceduralLandmark[] = [];
  const targetLandmarkCount = 28;
  let attempts = 0;
  while (landmarks.length < targetLandmarkCount && attempts < 260) {
    attempts += 1;
    const ang = rand() * Math.PI * 2;
    const rad = 45 + rand() * 320;
    const lx = Math.cos(ang) * rad;
    const lz = Math.sin(ang) * rad;

    // Keep generously clear of spawn, wide roads, ramps, and drop-off pads
    if (Math.hypot(lx - pSpawn.x, lz - pSpawn.z) < 34) continue;
    if (distToPolyline(lx, lz, mainRoadWaypoints) < 23) continue;
    if (distToPolyline(lx, lz, returnRoadWaypoints) < 20) continue;
    if (distToPolyline(lx, lz, coastalRoadWaypoints) < 19) continue;
    if (sampleRampAt(lx, lz).onRamp) continue;
    let tooCloseStop = false;
    for (let s = 0; s < stops.length; s += 1) {
      if (Math.hypot(lx - stops[s].x, lz - stops[s].z) < 28) {
        tooCloseStop = true;
        break;
      }
    }
    if (tooCloseStop) continue;
    let tooCloseOther = false;
    for (let j = 0; j < landmarks.length; j += 1) {
      if (Math.hypot(lx - landmarks[j].x, lz - landmarks[j].z) < 42) {
        tooCloseOther = true;
        break;
      }
    }
    if (tooCloseOther) continue;

    const gy = sampleGridHeight(lx, lz);
    landmarks.push({
      id: `proc_lm_${seed}_${landmarks.length}`,
      biomeId: biome.id,
      x: lx,
      y: gy,
      z: lz,
      yaw: rand() * Math.PI * 2,
      scale: 0.95 + rand() * 0.85,
      variant: landmarks.length % 3,
    });
  }

  // Guarantee 1 dramatic hero landmark visible right ahead of the starting vista!
  const vistaX = pRoadMid.x + (pRoadEnd.x - pRoadMid.x) * 0.65 - turnSign * 44;
  const vistaZ = pRoadMid.z + (pRoadEnd.z - pRoadMid.z) * 0.65;
  landmarks.unshift({
    id: `proc_lm_hero_${seed}`,
    biomeId: biome.id,
    x: vistaX,
    y: Math.max(0.5, sampleGridHeight(vistaX, vistaZ)),
    z: vistaZ,
    yaw: spawnPose.yaw + 0.4,
    scale: 1.75,
    variant: 0,
  });

  return {
    seed,
    biome,
    worldSize: PROC_WORLD_SIZE,
    playableRadius: PROC_PLAYABLE_RADIUS,
    waterLevel: PROC_WATER_LEVEL,
    morphSequence,
    spawnPose,
    stops,
    roads,
    ramps,
    skyIslands,
    morphGates,
    waterTrench,
    waterLakes,
    landmarks,
    heightGrid,
    groundHeightAt,
    queryRoadSurface,
    sampleRampAt,
  };
}
