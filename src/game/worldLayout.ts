import { getMyMapWorldHeight } from '../world/myMapWorld';
import { GLADE_LAKES } from '../world/gladeBiomes';

export const WATER_LEVEL = 0;
export const WORLD_SOFT_RADIUS = 420;

export type WorldMapId = 'glacial-sakura' | 'emerald-meadow' | 'azure-horizon';

export type LevelDifficulty =
  | 'Gentle'
  | 'Flowing'
  | 'Skilled'
  | 'Soaring'
  | 'Master'
  | 'Grand Finale';

export interface IslandSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  hasSakura: boolean;
  hasIceArch: boolean;
  archAngle?: number;
  crystalCount: number;
  sakuraCount: number;
}

export interface GateSpec {
  id: number;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number; // Direction the gate faces (spirit flies along -sin(yaw), -cos(yaw))
  radius: number;
  hasUpdraft: boolean;
  isUnderwater?: boolean;
}

export interface WindStreamPoint {
  x: number;
  y: number;
  z: number;
}

export interface WindStreamSpec {
  id: string;
  points: WindStreamPoint[];
  radius: number;
  boostSpeed: number;
}

export interface CloudSpec {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  puffs: Array<{ ox: number; oy: number; oz: number; r: number }>;
}

export interface ThermalSpec {
  id: string;
  x: number;
  z: number;
  baseY: number;
  topY: number;
  radius: number;
  liftStrength: number;
}

export interface PerimeterPeakSpec {
  x: number;
  z: number;
  radius: number;
  height: number;
}

export interface BreezeRingSpec {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  radius: number;
  boost: number;
  lift: number;
  isUnderwater?: boolean;
}

export interface LagoonDraftSpec {
  id: string;
  x: number;
  z: number;
  radius: number;
  topY: number;
  liftStrength: number;
  forwardPush: number;
}

export interface WorldThemeSpec {
  id: WorldMapId;
  name: string;
  subtitle: string;
  swatchColors: [string, string, string];
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  skyBottom: number;
  fogColor: number;
  fogBaseDensity: number;
  sunColor: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  waterColor: number;
  shoreColor: number;
  midTerrainColor: number;
  highTerrainColor: number;
  outcropColor: number;
  outcropHueBase: number;
  outcropSat: number;
  outcropLight: number;
  petalColor: number;
  streamColorA: number;
  streamColorB: number;
  thermalColor: number;
  ribbonHeadColor: number;
  ribbonTailColor: number;
  gateRecommendedColor: number;
  gateRecommendedEmissive: number;
  gateIdleColor: number;
  gateIdleEmissive: number;
  isMeadowNature: boolean;
  isHorizonSanctuary?: boolean;
}

export interface LevelSpec {
  levelNumber: number;
  title: string;
  subtitle: string;
  difficulty: LevelDifficulty;
  mapId: WorldMapId;
  softRadius: number;
  ceilingHeight: number;
  gateCount: number;
  gateRadius: number;
  fogDensityScale: number;
  streamBoostOffset: number;
  scaleLabel: string;
}

export interface WorldMapData {
  id: WorldMapId;
  levelNumber: number;
  levelTitle: string;
  difficulty: LevelDifficulty;
  softRadius: number;
  ceilingHeight: number;
  theme: WorldThemeSpec;
  islands: IslandSpec[];
  perimeterPeaks: PerimeterPeakSpec[];
  spawnPose: typeof SPAWN_POSE;
  gates: GateSpec[];
  windStreams: WindStreamSpec[];
  clouds: CloudSpec[];
  thermals: ThermalSpec[];
  breezeRings: BreezeRingSpec[];
  lagoonDrafts: LagoonDraftSpec[];
  groundHeightAt: (x: number, z: number) => number;
}

export const SPAWN_POSE = {
  x: 0,
  y: 15.5,
  z: 36,
  yaw: 0, // Faces -Z directly along Crimson Maple Trail toward Gate 1, River Bridge & Stone Archway
  pitch: 0.02,
};

// ---------------- Base Archipelago 1: Glacial Sakura ----------------

export const ISLANDS: IslandSpec[] = [
  {
    id: 'sanctuary',
    name: 'First Blossom Shelf',
    x: 0,
    z: -48,
    radius: 34,
    height: 9.5,
    hasSakura: true,
    hasIceArch: false,
    crystalCount: 5,
    sakuraCount: 3,
  },
  {
    id: 'arch-north',
    name: 'Crystal Archway',
    x: 68,
    z: -112,
    radius: 28,
    height: 12.0,
    hasSakura: true,
    hasIceArch: true,
    archAngle: 0.6,
    crystalCount: 6,
    sakuraCount: 2,
  },
  {
    id: 'sakura-atoll',
    name: 'Petal Lagoon',
    x: 138,
    z: -56,
    radius: 36,
    height: 14.5,
    hasSakura: true,
    hasIceArch: false,
    crystalCount: 4,
    sakuraCount: 5,
  },
  {
    id: 'spire-east',
    name: 'Glacial Spire',
    x: 142,
    z: 48,
    radius: 30,
    height: 22.0,
    hasSakura: false,
    hasIceArch: true,
    archAngle: -0.4,
    crystalCount: 8,
    sakuraCount: 0,
  },
  {
    id: 'south-cove',
    name: 'Stillwater Cove',
    x: 56,
    z: 128,
    radius: 38,
    height: 11.0,
    hasSakura: true,
    hasIceArch: false,
    crystalCount: 5,
    sakuraCount: 4,
  },
  {
    id: 'twin-bridge',
    name: 'Frost Bridge',
    x: -58,
    z: 132,
    radius: 32,
    height: 15.0,
    hasSakura: true,
    hasIceArch: true,
    archAngle: 1.2,
    crystalCount: 6,
    sakuraCount: 2,
  },
  {
    id: 'west-peak',
    name: 'Cloudcrest Peak',
    x: -145,
    z: 52,
    radius: 40,
    height: 26.0,
    hasSakura: true,
    hasIceArch: false,
    crystalCount: 7,
    sakuraCount: 3,
  },
  {
    id: 'mist-shelf',
    name: 'Whispering Shelf',
    x: -124,
    z: -74,
    radius: 34,
    height: 13.0,
    hasSakura: true,
    hasIceArch: true,
    archAngle: -0.9,
    crystalCount: 5,
    sakuraCount: 4,
  },
  {
    id: 'crown-isle',
    name: 'Sakura Crown Sanctuary',
    x: -24,
    z: -162,
    radius: 44,
    height: 19.0,
    hasSakura: true,
    hasIceArch: false,
    crystalCount: 7,
    sakuraCount: 6,
  },
];

export const PERIMETER_PEAKS: PerimeterPeakSpec[] = [
  { x: 0, z: -325, radius: 95, height: 48 },
  { x: 230, z: -240, radius: 90, height: 44 },
  { x: 330, z: -40, radius: 100, height: 52 },
  { x: 265, z: 215, radius: 95, height: 46 },
  { x: 45, z: 330, radius: 105, height: 45 },
  { x: -200, z: 270, radius: 95, height: 50 },
  { x: -330, z: 55, radius: 100, height: 55 },
  { x: -245, z: -225, radius: 92, height: 47 },
];

export function computeGroundHeightAt(
  x: number,
  z: number,
  islands: IslandSpec[],
  perimeterPeaks: PerimeterPeakSpec[],
): number {
  // Deep ocean floor (~ -20.5m) with gentle abyssal dunes so diving & underwater rings have real depth
  const deepFloor =
    -20.5 +
    Math.sin(x * 0.026) * Math.cos(z * 0.026) * 1.45 +
    Math.sin(x * 0.065 + z * 0.048) * 0.5;
  let h = deepFloor;

  for (let i = 0; i < islands.length; i++) {
    const isl = islands[i];
    const dx = x - isl.x;
    const dz = z - isl.z;
    const distSq = dx * dx + dz * dz;
    const r = isl.radius;
    const skirtR = r * 1.48;
    if (distSq < skirtR * skirtR) {
      const dist = Math.sqrt(distSq);
      let candidate: number;
      if (dist < r) {
        const t = 1 - dist / r;
        const smooth = t * t * (3 - 2 * t);
        const ridge = Math.sin(x * 0.08 + i) * Math.cos(z * 0.08 - i) * 1.1 * t;
        candidate = -5.2 + (isl.height + 5.2) * smooth + ridge;
      } else {
        const u = (dist - r) / (skirtR - r);
        const dropSmooth = u * u * (3 - 2 * u);
        candidate = -5.2 - 15.3 * dropSmooth;
      }
      if (candidate > h) h = candidate;
    }
  }

  for (let i = 0; i < perimeterPeaks.length; i++) {
    const pk = perimeterPeaks[i];
    const dx = x - pk.x;
    const dz = z - pk.z;
    const distSq = dx * dx + dz * dz;
    const r = pk.radius;
    const skirtR = r * 1.32;
    if (distSq < skirtR * skirtR) {
      const dist = Math.sqrt(distSq);
      let candidate: number;
      if (dist < r) {
        const t = 1 - dist / r;
        const smooth = t * t * (2.6 - 1.6 * t);
        const ridge = Math.sin(x * 0.045 + i * 2.1) * Math.cos(z * 0.045) * 4.5 * t;
        candidate = -5.6 + (pk.height + 5.6) * smooth + ridge;
      } else {
        const u = (dist - r) / (skirtR - r);
        const dropSmooth = u * u * (3 - 2 * u);
        candidate = -5.6 - 14.9 * dropSmooth;
      }
      if (candidate > h) h = candidate;
    }
  }

  return h;
}

export function groundHeightAt(x: number, z: number): number {
  return getMyMapWorldHeight(x, z);
}

const RAW_BASE_GATES: GateSpec[] = [
  { id: 1, name: 'Awakening Breeze', x: 0, y: 15.5, z: -12, yaw: -0.15, radius: 7.5, hasUpdraft: true },
  { id: 2, name: 'Crystal Archway', x: 52, y: 24.0, z: -84, yaw: -0.78, radius: 7.5, hasUpdraft: false },
  { id: 3, name: 'Petal Lagoon', x: 118, y: 29.0, z: -68, yaw: -1.65, radius: 7.5, hasUpdraft: true },
  { id: 4, name: 'Glacial Spire', x: 142, y: 31.0, z: 22, yaw: -2.55, radius: 7.5, hasUpdraft: false },
  { id: 5, name: 'Stillwater Skim', x: 74, y: 27.5, z: 108, yaw: -3.25, radius: 8.0, hasUpdraft: true },
  { id: 6, name: 'Frost Bridge', x: -38, y: 27.0, z: 128, yaw: -4.15, radius: 7.5, hasUpdraft: false },
  { id: 7, name: 'Cloudcrest Rise', x: -132, y: 34.0, z: 62, yaw: -5.1, radius: 7.5, hasUpdraft: true },
  { id: 8, name: 'Whispering Mist', x: -122, y: 28.0, z: -56, yaw: -5.85, radius: 7.5, hasUpdraft: false },
  { id: 9, name: 'Sakura Crown', x: -24, y: 29.0, z: -148, yaw: -6.15, radius: 8.5, hasUpdraft: true },
];

export const GATES: GateSpec[] = RAW_BASE_GATES.map((g) => ({
  ...g,
  y: Number(Math.max(g.y, Math.max(WATER_LEVEL, getMyMapWorldHeight(g.x, g.z)) + 5.5).toFixed(1)),
}));

export const WIND_STREAMS: WindStreamSpec[] = [
  {
    id: 'stream-east',
    radius: 10.5,
    boostSpeed: 29.5,
    points: [
      { x: 4, y: 15.5, z: -20 },
      { x: 26, y: 17.5, z: -56 },
      { x: 58, y: 19.5, z: -90 },
      { x: 96, y: 21.5, z: -84 },
      { x: 128, y: 22.5, z: -52 },
      { x: 144, y: 27.5, z: 8 },
    ],
  },
  {
    id: 'stream-south',
    radius: 10.5,
    boostSpeed: 28.5,
    points: [
      { x: 136, y: 24.0, z: 48 },
      { x: 108, y: 14.5, z: 92 },
      { x: 64, y: 10.5, z: 118 },
      { x: 10, y: 14.0, z: 130 },
      { x: -46, y: 19.5, z: 124 },
    ],
  },
  {
    id: 'stream-west',
    radius: 11.0,
    boostSpeed: 30.5,
    points: [
      { x: -78, y: 23.0, z: 104 },
      { x: -124, y: 29.5, z: 68 },
      { x: -142, y: 31.0, z: 12 },
      { x: -128, y: 23.5, z: -46 },
      { x: -84, y: 24.5, z: -108 },
      { x: -24, y: 27.0, z: -146 },
    ],
  },
];

interface CloudPlacementContext {
  islands?: IslandSpec[];
  gates?: GateSpec[];
  breezeRings?: BreezeRingSpec[];
  windStreams?: WindStreamSpec[];
  ceilingHeight?: number;
}

function isCloudClear(
  cx: number,
  cy: number,
  cz: number,
  cloudRadius: number,
  placed: CloudSpec[],
  ctx: CloudPlacementContext,
): boolean {
  const islands = ctx.islands ?? [];
  for (let i = 0; i < islands.length; i++) {
    const isl = islands[i];
    const dXZ = Math.hypot(cx - isl.x, cz - isl.z);
    if (dXZ < isl.radius + cloudRadius + 16 && cy < isl.height + 28) {
      return false;
    }
  }

  const gates = ctx.gates ?? [];
  for (let i = 0; i < gates.length; i++) {
    const g = gates[i];
    const d3 = Math.hypot(cx - g.x, cy - g.y, cz - g.z);
    if (d3 < g.radius + cloudRadius + 14) {
      return false;
    }
  }

  const rings = ctx.breezeRings ?? [];
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    const d3 = Math.hypot(cx - r.x, cy - r.y, cz - r.z);
    if (d3 < r.radius + cloudRadius + 12) {
      return false;
    }
  }

  const streams = ctx.windStreams ?? [];
  for (let s = 0; s < streams.length; s++) {
    const stream = streams[s];
    for (let p = 0; p < stream.points.length; p++) {
      const pt = stream.points[p];
      if (Math.hypot(cx - pt.x, cy - pt.y, cz - pt.z) < stream.radius + cloudRadius + 12) {
        return false;
      }
    }
  }

  for (let i = 0; i < placed.length; i++) {
    const other = placed[i];
    const dXZ = Math.hypot(cx - other.x, cz - other.z);
    if (dXZ < other.radius + cloudRadius + 8 && Math.abs(cy - other.y) < 13) {
      return false;
    }
  }

  return true;
}

function createCloudRing(
  count: number,
  minDist: number,
  maxDist: number,
  minY: number,
  maxY: number,
  baseR: number,
  seedOffset = 0,
  ctx: CloudPlacementContext = {},
): CloudSpec[] {
  const span = Math.max(10, maxDist - minDist);
  const ySpan = Math.max(8, maxY - minY);
  const cloudRadius = baseR * 2.55;
  const maxSafeY = Math.max(maxY + 14, ctx.ceilingHeight ?? maxY + 14);
  const placed: CloudSpec[] = [];

  for (let c = 0; c < count; c++) {
    const baseAngle = (c / count) * Math.PI * 2 + (c % 3) * 0.4 + seedOffset;
    const baseDist = minDist + ((c * 43) % span);
    const baseY = minY + ((c * 17) % ySpan);

    let chosenX = Math.cos(baseAngle) * baseDist;
    let chosenZ = Math.sin(baseAngle) * baseDist;
    let chosenY = baseY;
    let found = false;

    for (let attempt = 0; attempt < 28; attempt++) {
      const angle = baseAngle + attempt * 0.27;
      const distRange = Math.max(20, maxDist - minDist);
      const dist = minDist + (((baseDist - minDist) + attempt * 23) % distRange);
      const candX = Math.cos(angle) * dist;
      const candZ = Math.sin(angle) * dist;
      const yBump = Math.floor(attempt / 4) * 7.5;
      const candY = Math.min(maxSafeY, baseY + yBump);

      if (isCloudClear(candX, candY, candZ, cloudRadius, placed, ctx)) {
        chosenX = candX;
        chosenZ = candZ;
        chosenY = candY;
        found = true;
        break;
      }
    }

    if (!found) {
      chosenY = maxSafeY;
      // Find a clear sky-ceiling slot along the outer halo
      for (let fallbackStep = 0; fallbackStep < 18; fallbackStep++) {
        const ang = baseAngle + fallbackStep * 0.35;
        const dist = maxDist * (0.72 + (fallbackStep % 3) * 0.11);
        const fx = Math.cos(ang) * dist;
        const fz = Math.sin(ang) * dist;
        if (isCloudClear(fx, chosenY, fz, cloudRadius, placed, ctx)) {
          chosenX = fx;
          chosenZ = fz;
          break;
        }
      }
    }

    const puffs = Array.from({ length: 4 }, (_, p) => ({
      ox: (p - 1.5) * (baseR * 1.05) + Math.sin(c + p + seedOffset) * 2.5,
      oy: Math.cos(p * 1.4 + c) * 1.6,
      oz: Math.sin(p * 2.1 + c) * 3.8,
      r: baseR + ((c + p * 3) % 5) * 1.45,
    }));

    placed.push({
      id: c,
      x: Number(chosenX.toFixed(1)),
      y: Number(chosenY.toFixed(1)),
      z: Number(chosenZ.toFixed(1)),
      radius: cloudRadius,
      puffs,
    });
  }

  return placed;
}

const BASE_UNDERWATER_SPOTS: ReadonlyArray<{
  x: number;
  z: number;
  yaw: number;
  depth: number;
}> = [
  { x: 34, z: 12, yaw: -0.65, depth: -6.2 },
  { x: 88, z: -12, yaw: -1.45, depth: -8.6 },
  { x: -12, z: 78, yaw: -3.2, depth: -7.4 },
  { x: -78, z: -18, yaw: -5.1, depth: -9.8 },
  { x: 14, z: -102, yaw: -0.3, depth: -7.8 },
];

function getLakeBasinSpot(lakeIndex: number): { x: number; z: number; yaw: number } {
  const lake = GLADE_LAKES[lakeIndex % GLADE_LAKES.length];
  // Lakes with a central blossom island keep their deepest water in the outer ring
  const offsetX = lake.islandRadius ? lake.radiusX * 0.56 : 0;
  return {
    x: Math.round(lake.x + offsetX),
    z: Math.round(lake.z),
    yaw: -0.65 - lakeIndex * 1.1,
  };
}

function buildUnderwaterBreezeRings(
  _spreadScale: number,
  targetRadius: number,
  maxRings: number,
  idPrefix: string,
  mirrorX: boolean,
  groundHeightFn: (x: number, z: number) => number,
): BreezeRingSpec[] {
  const out: BreezeRingSpec[] = [];
  const sign = mirrorX ? -1 : 1;
  const rSize = Number(Math.max(4.4, Math.min(5.8, targetRadius * 0.66)).toFixed(1));

  for (let i = 0; i < GLADE_LAKES.length && out.length < maxRings; i++) {
    const spot = getLakeBasinSpot(mirrorX ? (GLADE_LAKES.length - 1 - i) : i);
    const sx = spot.x;
    const sz = spot.z;
    const g = groundHeightFn(sx, sz);
    if (g <= WATER_LEVEL - 2.0) {
      const midY = (WATER_LEVEL + g) * 0.5;
      const clampedY = Math.max(g + 1.1, Math.min(WATER_LEVEL - 1.1, midY));
      out.push({
        id: `${idPrefix}-uw${out.length + 1}`,
        x: sx,
        y: Number(clampedY.toFixed(1)),
        z: sz,
        yaw: spot.yaw * sign,
        radius: rSize,
        boost: 6.4,
        lift: 0.4,
        isUnderwater: true,
      });
    }
  }
  return out;
}

export const THERMALS: ThermalSpec[] = ISLANDS.filter((isl) => isl.hasSakura).map((isl) => ({
  id: `thermal-${isl.id}`,
  x: isl.x,
  z: isl.z,
  baseY: Math.max(WATER_LEVEL + 2, groundHeightAt(isl.x, isl.z) + 1),
  topY: 56,
  radius: 17.5,
  liftStrength: 8.2,
}));

export const BREEZE_RINGS: BreezeRingSpec[] = [
  { id: 'ring-g1', x: 14, y: 14.0, z: -30, yaw: -0.42, radius: 5.8, boost: 5.5, lift: 1.8 },
  { id: 'ring-g2', x: 38, y: 7.2, z: -64, yaw: -0.75, radius: 5.6, boost: 6.2, lift: 3.0 },
  { id: 'ring-g3', x: 90, y: 16.5, z: -86, yaw: -1.35, radius: 5.8, boost: 5.8, lift: 2.2 },
  { id: 'ring-g4', x: 136, y: 23.0, z: -18, yaw: -2.2, radius: 5.8, boost: 6.0, lift: 2.8 },
  { id: 'ring-g5', x: 108, y: 6.0, z: 86, yaw: -2.95, radius: 6.0, boost: 6.5, lift: 3.2 },
  { id: 'ring-g6', x: 16, y: 7.5, z: 126, yaw: -3.75, radius: 5.8, boost: 6.0, lift: 2.6 },
  { id: 'ring-g7', x: -92, y: 22.0, z: 96, yaw: -4.65, radius: 5.8, boost: 5.8, lift: 2.5 },
  { id: 'ring-g8', x: -138, y: 27.0, z: 6, yaw: -5.45, radius: 5.8, boost: 6.0, lift: 2.4 },
  { id: 'ring-g9', x: -82, y: 17.5, z: -112, yaw: -5.95, radius: 6.0, boost: 6.2, lift: 2.8 },
  { id: 'ring-g10', x: -8, y: 11.5, z: -98, yaw: -0.25, radius: 6.0, boost: 6.0, lift: 2.4 },
];

export const CLOUDS: CloudSpec[] = createCloudRing(26, 55, 270, 24, 58, 6.2, 0, {
  islands: ISLANDS,
  gates: GATES,
  breezeRings: BREEZE_RINGS,
  windStreams: WIND_STREAMS,
  ceilingHeight: 85,
});

export const LAGOON_DRAFTS: LagoonDraftSpec[] = [
  { id: 'draft-g1', x: 42, z: 22, radius: 14, topY: 22, liftStrength: 9.5, forwardPush: 3.5 },
  { id: 'draft-g2', x: 96, z: 8, radius: 15, topY: 24, liftStrength: 10.0, forwardPush: 3.8 },
  { id: 'draft-g3', x: 4, z: 86, radius: 16, topY: 22, liftStrength: 9.5, forwardPush: 3.5 },
  { id: 'draft-g4', x: -86, z: 12, radius: 15, topY: 24, liftStrength: 9.8, forwardPush: 3.6 },
  { id: 'draft-g5', x: -46, z: -92, radius: 15, topY: 24, liftStrength: 9.5, forwardPush: 3.5 },
];

// ---------------- Base Archipelago 2: Emerald Meadow ----------------

export const MEADOW_ISLANDS: IslandSpec[] = [
  {
    id: 'meadow-glade',
    name: 'Sunlit Glade',
    x: 0,
    z: -48,
    radius: 36,
    height: 9.0,
    hasSakura: true,
    hasIceArch: false,
    crystalCount: 5,
    sakuraCount: 4,
  },
  {
    id: 'moss-arch',
    name: 'Mossy Stone Arch',
    x: -64,
    z: -108,
    radius: 30,
    height: 12.5,
    hasSakura: true,
    hasIceArch: true,
    archAngle: -0.55,
    crystalCount: 6,
    sakuraCount: 3,
  },
  {
    id: 'jade-lagoon',
    name: 'Jade Lagoon',
    x: -136,
    z: -48,
    radius: 38,
    height: 14.0,
    hasSakura: true,
    hasIceArch: false,
    crystalCount: 5,
    sakuraCount: 5,
  },
  {
    id: 'canopy-ridge',
    name: 'Canopy Ridge',
    x: -138,
    z: 58,
    radius: 34,
    height: 21.0,
    hasSakura: true,
    hasIceArch: true,
    archAngle: 0.45,
    crystalCount: 6,
    sakuraCount: 4,
  },
  {
    id: 'mirror-shallows',
    name: 'Mirror Shallows',
    x: -46,
    z: 132,
    radius: 36,
    height: 10.5,
    hasSakura: true,
    hasIceArch: false,
    crystalCount: 4,
    sakuraCount: 4,
  },
  {
    id: 'fern-bridge',
    name: 'Fern Overlook',
    x: 64,
    z: 126,
    radius: 33,
    height: 15.5,
    hasSakura: true,
    hasIceArch: true,
    archAngle: -1.1,
    crystalCount: 6,
    sakuraCount: 3,
  },
  {
    id: 'breeze-highland',
    name: 'Breeze Highland',
    x: 146,
    z: 44,
    radius: 40,
    height: 23.0,
    hasSakura: true,
    hasIceArch: false,
    crystalCount: 7,
    sakuraCount: 5,
  },
  {
    id: 'wildflower-terrace',
    name: 'Wildflower Terrace',
    x: 118,
    z: -74,
    radius: 34,
    height: 13.5,
    hasSakura: true,
    hasIceArch: true,
    archAngle: 0.85,
    crystalCount: 5,
    sakuraCount: 4,
  },
  {
    id: 'sunburst-crown',
    name: 'Sunburst Crown Sanctuary',
    x: 22,
    z: -162,
    radius: 44,
    height: 18.0,
    hasSakura: true,
    hasIceArch: false,
    crystalCount: 7,
    sakuraCount: 6,
  },
];

export const MEADOW_GATES: GateSpec[] = [
  { id: 1, name: 'Sunlit Glade', x: 0, y: 15.5, z: -12, yaw: 0.15, radius: 7.5, hasUpdraft: true },
  { id: 2, name: 'Mossy Stone Arch', x: -50, y: 19.0, z: -84, yaw: 0.78, radius: 7.5, hasUpdraft: false },
  { id: 3, name: 'Jade Lagoon', x: -116, y: 21.5, z: -64, yaw: 1.65, radius: 7.5, hasUpdraft: true },
  { id: 4, name: 'Canopy Ridge', x: -136, y: 27.5, z: 28, yaw: 2.55, radius: 7.5, hasUpdraft: false },
  { id: 5, name: 'Mirror Shallows', x: -64, y: 12.0, z: 112, yaw: 3.25, radius: 8.0, hasUpdraft: true },
  { id: 6, name: 'Fern Overlook', x: 46, y: 20.5, z: 124, yaw: 4.15, radius: 7.5, hasUpdraft: false },
  { id: 7, name: 'Breeze Highland', x: 134, y: 29.5, z: 54, yaw: 5.1, radius: 7.5, hasUpdraft: true },
  { id: 8, name: 'Wildflower Terrace', x: 114, y: 22.0, z: -56, yaw: 5.85, radius: 7.5, hasUpdraft: false },
  { id: 9, name: 'Sunburst Crown', x: 22, y: 26.5, z: -148, yaw: 6.15, radius: 8.5, hasUpdraft: true },
];

export const MEADOW_WIND_STREAMS: WindStreamSpec[] = [
  {
    id: 'meadow-west',
    radius: 10.5,
    boostSpeed: 29.5,
    points: [
      { x: -4, y: 15.5, z: -20 },
      { x: -26, y: 17.5, z: -56 },
      { x: -56, y: 19.5, z: -88 },
      { x: -96, y: 21.5, z: -82 },
      { x: -126, y: 22.5, z: -48 },
      { x: -138, y: 27.0, z: 14 },
    ],
  },
  {
    id: 'meadow-south',
    radius: 10.5,
    boostSpeed: 28.5,
    points: [
      { x: -132, y: 24.0, z: 54 },
      { x: -102, y: 15.0, z: 96 },
      { x: -56, y: 11.5, z: 120 },
      { x: 4, y: 15.0, z: 128 },
      { x: 54, y: 20.5, z: 122 },
    ],
  },
  {
    id: 'meadow-east',
    radius: 11.0,
    boostSpeed: 30.5,
    points: [
      { x: 86, y: 23.0, z: 98 },
      { x: 128, y: 28.5, z: 62 },
      { x: 144, y: 29.0, z: 8 },
      { x: 122, y: 23.0, z: -48 },
      { x: 78, y: 24.5, z: -108 },
      { x: 22, y: 26.5, z: -146 },
    ],
  },
];

export const MEADOW_CLOUDS: CloudSpec[] = createCloudRing(26, 58, 268, 26, 60, 6.4, 0.35, {
  islands: MEADOW_ISLANDS,
  gates: MEADOW_GATES,
  windStreams: MEADOW_WIND_STREAMS,
  ceilingHeight: 90,
});

export const MEADOW_THERMALS: ThermalSpec[] = MEADOW_ISLANDS.map((isl) => ({
  id: `thermal-${isl.id}`,
  x: isl.x,
  z: isl.z,
  baseY: Math.max(WATER_LEVEL + 2, computeGroundHeightAt(isl.x, isl.z, MEADOW_ISLANDS, PERIMETER_PEAKS) + 1),
  topY: 56,
  radius: 17.5,
  liftStrength: 8.4,
}));

export const MEADOW_BREEZE_RINGS: BreezeRingSpec[] = [
  { id: 'ring-m1', x: -14, y: 14.0, z: -30, yaw: 0.42, radius: 5.8, boost: 5.5, lift: 1.8 },
  { id: 'ring-m2', x: -36, y: 7.5, z: -64, yaw: 0.75, radius: 5.6, boost: 6.2, lift: 3.0 },
  { id: 'ring-m3', x: -90, y: 16.5, z: -84, yaw: 1.35, radius: 5.8, boost: 5.8, lift: 2.2 },
  { id: 'ring-m4', x: -134, y: 23.0, z: -14, yaw: 2.2, radius: 5.8, boost: 6.0, lift: 2.8 },
  { id: 'ring-m5', x: -102, y: 6.5, z: 92, yaw: 2.95, radius: 6.0, boost: 6.5, lift: 3.2 },
  { id: 'ring-m6', x: -12, y: 8.0, z: 126, yaw: 3.75, radius: 5.8, boost: 6.0, lift: 2.6 },
  { id: 'ring-m7', x: 92, y: 22.0, z: 92, yaw: 4.65, radius: 5.8, boost: 5.8, lift: 2.5 },
  { id: 'ring-m8', x: 136, y: 26.5, z: 6, yaw: 5.45, radius: 5.8, boost: 6.0, lift: 2.4 },
  { id: 'ring-m9', x: 78, y: 18.0, z: -110, yaw: 5.95, radius: 6.0, boost: 6.2, lift: 2.8 },
  { id: 'ring-m10', x: 10, y: 11.5, z: -98, yaw: 0.25, radius: 6.0, boost: 6.0, lift: 2.4 },
];

export const MEADOW_LAGOON_DRAFTS: LagoonDraftSpec[] = [
  { id: 'draft-m1', x: -42, z: 22, radius: 14, topY: 22, liftStrength: 9.5, forwardPush: 3.5 },
  { id: 'draft-m2', x: -94, z: 8, radius: 15, topY: 24, liftStrength: 10.0, forwardPush: 3.8 },
  { id: 'draft-m3', x: -4, z: 86, radius: 16, topY: 22, liftStrength: 9.5, forwardPush: 3.5 },
  { id: 'draft-m4', x: 86, z: 12, radius: 15, topY: 24, liftStrength: 9.8, forwardPush: 3.6 },
  { id: 'draft-m5', x: 46, z: -92, radius: 15, topY: 24, liftStrength: 9.5, forwardPush: 3.5 },
];

// ---------------- Base Archipelago 3 (NEW!): Azure Horizon (Expansive Open-Sky Freedom) ----------------

export const AZURE_ISLANDS: IslandSpec[] = [
  {
    id: 'azure-sunreach',
    name: 'Sunreach Shoal',
    x: 0,
    z: -62,
    radius: 42,
    height: 11.5,
    hasSakura: true,
    hasIceArch: false,
    crystalCount: 6,
    sakuraCount: 4,
  },
  {
    id: 'azure-canyon-east',
    name: 'Sapphire Canyon',
    x: 115,
    z: -158,
    radius: 46,
    height: 22.0,
    hasSakura: true,
    hasIceArch: true,
    archAngle: 0.55,
    crystalCount: 8,
    sakuraCount: 4,
  },
  {
    id: 'azure-coral-stack',
    name: 'Coral Sea Stack',
    x: 245,
    z: -132,
    radius: 44,
    height: 32.0,
    hasSakura: true,
    hasIceArch: false,
    crystalCount: 9,
    sakuraCount: 5,
  },
  {
    id: 'azure-temple-east',
    name: 'Jade Temple Reef',
    x: 345,
    z: 18,
    radius: 52,
    height: 28.0,
    hasSakura: true,
    hasIceArch: true,
    archAngle: -0.45,
    crystalCount: 8,
    sakuraCount: 6,
  },
  {
    id: 'azure-zephyr-south',
    name: 'Zephyr Lagoon',
    x: 255,
    z: 215,
    radius: 48,
    height: 15.0,
    hasSakura: true,
    hasIceArch: false,
    crystalCount: 6,
    sakuraCount: 5,
  },
  {
    id: 'azure-saffron-mesa',
    name: 'Saffron Mesa',
    x: 82,
    z: 315,
    radius: 54,
    height: 36.0,
    hasSakura: true,
    hasIceArch: true,
    archAngle: 1.05,
    crystalCount: 9,
    sakuraCount: 4,
  },
  {
    id: 'azure-cobalt-arch',
    name: 'Cobalt Horizon Arch',
    x: -115,
    z: 305,
    radius: 48,
    height: 24.0,
    hasSakura: true,
    hasIceArch: true,
    archAngle: -0.9,
    crystalCount: 7,
    sakuraCount: 5,
  },
  {
    id: 'azure-starfall-west',
    name: 'Starfall Atoll',
    x: -290,
    z: 185,
    radius: 50,
    height: 19.0,
    hasSakura: true,
    hasIceArch: false,
    crystalCount: 7,
    sakuraCount: 6,
  },
  {
    id: 'azure-skybridge',
    name: 'Skybridge Pillar',
    x: -365,
    z: -12,
    radius: 54,
    height: 40.0,
    hasSakura: true,
    hasIceArch: true,
    archAngle: 0.25,
    crystalCount: 10,
    sakuraCount: 5,
  },
  {
    id: 'azure-aurora-key',
    name: 'Aurora Key',
    x: -255,
    z: -210,
    radius: 46,
    height: 21.0,
    hasSakura: true,
    hasIceArch: false,
    crystalCount: 7,
    sakuraCount: 5,
  },
  {
    id: 'azure-wind-terrace',
    name: 'Windward Terrace',
    x: -115,
    z: -335,
    radius: 52,
    height: 34.0,
    hasSakura: true,
    hasIceArch: true,
    archAngle: -0.65,
    crystalCount: 8,
    sakuraCount: 5,
  },
  {
    id: 'azure-celestial-crown',
    name: 'Celestial Crown Sanctuary',
    x: 18,
    z: -415,
    radius: 62,
    height: 44.0,
    hasSakura: true,
    hasIceArch: true,
    archAngle: 0.0,
    crystalCount: 11,
    sakuraCount: 7,
  },
];

export const AZURE_PERIMETER_PEAKS: PerimeterPeakSpec[] = [
  { x: 0, z: -640, radius: 145, height: 78 },
  { x: 430, z: -480, radius: 140, height: 72 },
  { x: 650, z: -80, radius: 155, height: 84 },
  { x: 520, z: 420, radius: 145, height: 74 },
  { x: 90, z: 640, radius: 160, height: 70 },
  { x: -390, z: 530, radius: 150, height: 80 },
  { x: -650, z: 105, radius: 155, height: 86 },
  { x: -490, z: -440, radius: 145, height: 76 },
];

export const AZURE_GATES: GateSpec[] = [
  { id: 1, name: 'Sunreach Threshold', x: 0, y: 16.5, z: -18, yaw: -0.22, radius: 7.4, hasUpdraft: true },
  { id: 2, name: 'Sapphire Canyon', x: 94, y: 31.0, z: -132, yaw: -0.82, radius: 7.2, hasUpdraft: false },
  { id: 3, name: 'Coral Sea Stack', x: 222, y: 42.5, z: -124, yaw: -1.55, radius: 7.0, hasUpdraft: true },
  { id: 4, name: 'Jade Temple Reef', x: 325, y: 37.5, z: -6, yaw: -2.25, radius: 7.0, hasUpdraft: false },
  { id: 5, name: 'Zephyr Sea-Skim', x: 245, y: 11.0, z: 152, yaw: -2.95, radius: 7.4, hasUpdraft: true },
  { id: 6, name: 'Saffron Mesa Rise', x: 105, y: 46.0, z: 292, yaw: -3.55, radius: 6.8, hasUpdraft: false },
  { id: 7, name: 'Cobalt Horizon Arch', x: -95, y: 33.5, z: 292, yaw: -4.2, radius: 6.8, hasUpdraft: true },
  { id: 8, name: 'Starfall Skim', x: -245, y: 12.5, z: 185, yaw: -4.95, radius: 7.2, hasUpdraft: true },
  { id: 9, name: 'Skybridge Spire', x: -348, y: 51.0, z: 14, yaw: -5.45, radius: 6.6, hasUpdraft: false },
  { id: 10, name: 'Aurora Channel', x: -245, y: 29.0, z: -185, yaw: -5.85, radius: 6.6, hasUpdraft: true },
  { id: 11, name: 'Windward Terrace', x: -112, y: 46.5, z: -310, yaw: -6.12, radius: 6.4, hasUpdraft: false },
  { id: 12, name: 'Celestial Crown', x: 18, y: 58.0, z: -388, yaw: -6.28, radius: 7.6, hasUpdraft: true },
];

export const AZURE_WIND_STREAMS: WindStreamSpec[] = [
  {
    id: 'azure-jet-east',
    radius: 13.0,
    boostSpeed: 33.5,
    points: [
      { x: 6, y: 17.5, z: -28 },
      { x: 48, y: 24.0, z: -84 },
      { x: 112, y: 32.0, z: -140 },
      { x: 215, y: 41.0, z: -128 },
      { x: 305, y: 38.0, z: -32 },
    ],
  },
  {
    id: 'azure-jet-south',
    radius: 13.5,
    boostSpeed: 33.0,
    points: [
      { x: 325, y: 33.0, z: 32 },
      { x: 268, y: 14.5, z: 138 },
      { x: 185, y: 24.0, z: 238 },
      { x: 96, y: 44.0, z: 298 },
      { x: -84, y: 34.0, z: 296 },
    ],
  },
  {
    id: 'azure-jet-west',
    radius: 13.5,
    boostSpeed: 34.5,
    points: [
      { x: -158, y: 23.0, z: 256 },
      { x: -265, y: 15.0, z: 176 },
      { x: -348, y: 46.0, z: 32 },
      { x: -302, y: 38.0, z: -115 },
      { x: -235, y: 29.0, z: -195 },
    ],
  },
  {
    id: 'azure-jet-crown',
    radius: 14.0,
    boostSpeed: 36.0,
    points: [
      { x: -215, y: 32.0, z: -225 },
      { x: -128, y: 45.0, z: -312 },
      { x: -45, y: 54.0, z: -368 },
      { x: 18, y: 58.0, z: -395 },
    ],
  },
];

export const AZURE_CLOUDS: CloudSpec[] = createCloudRing(44, 85, 520, 32, 92, 8.2, 0.25, {
  islands: AZURE_ISLANDS,
  gates: AZURE_GATES,
  windStreams: AZURE_WIND_STREAMS,
  ceilingHeight: 130,
});

export const AZURE_THERMALS: ThermalSpec[] = AZURE_ISLANDS.map((isl) => ({
  id: `thermal-${isl.id}`,
  x: isl.x,
  z: isl.z,
  baseY: Math.max(
    WATER_LEVEL + 2,
    computeGroundHeightAt(isl.x, isl.z, AZURE_ISLANDS, AZURE_PERIMETER_PEAKS) + 1,
  ),
  topY: Math.max(76, isl.height + 46),
  radius: 22.0,
  liftStrength: 10.2,
}));

export const AZURE_BREEZE_RINGS: BreezeRingSpec[] = [
  { id: 'ring-a1', x: 24, y: 17.5, z: -58, yaw: -0.45, radius: 6.2, boost: 6.4, lift: 2.2 },
  { id: 'ring-a2', x: 64, y: 24.5, z: -102, yaw: -0.78, radius: 6.0, boost: 6.8, lift: 2.8 },
  { id: 'ring-a3', x: 158, y: 36.0, z: -135, yaw: -1.25, radius: 6.0, boost: 7.0, lift: 3.0 },
  { id: 'ring-a4', x: 278, y: 39.0, z: -78, yaw: -1.95, radius: 6.0, boost: 6.8, lift: 2.6 },
  { id: 'ring-a5', x: 306, y: 18.0, z: 78, yaw: -2.65, radius: 6.2, boost: 7.2, lift: 3.2 },
  { id: 'ring-a6', x: 192, y: 9.5, z: 228, yaw: -3.25, radius: 6.2, boost: 7.2, lift: 3.6 },
  { id: 'ring-a7', x: 12, y: 39.0, z: 302, yaw: -3.88, radius: 6.0, boost: 7.0, lift: 2.8 },
  { id: 'ring-a8', x: -178, y: 19.0, z: 245, yaw: -4.65, radius: 6.2, boost: 7.2, lift: 3.2 },
  { id: 'ring-a9', x: -312, y: 26.0, z: 105, yaw: -5.18, radius: 6.0, boost: 7.0, lift: 3.4 },
  { id: 'ring-a10', x: -325, y: 42.0, z: -92, yaw: -5.65, radius: 6.0, boost: 7.4, lift: 3.0 },
  { id: 'ring-a11', x: -182, y: 36.5, z: -260, yaw: -6.02, radius: 6.0, boost: 7.6, lift: 3.2 },
  { id: 'ring-a12', x: -46, y: 52.0, z: -358, yaw: -6.22, radius: 6.2, boost: 8.0, lift: 3.6 },
  { id: 'ring-a13', x: 18, y: 18.0, z: -188, yaw: -0.15, radius: 6.4, boost: 7.2, lift: 3.4 },
  { id: 'ring-a14', x: -48, y: 26.0, z: -245, yaw: -0.35, radius: 6.2, boost: 7.4, lift: 3.5 },
];

export const AZURE_LAGOON_DRAFTS: LagoonDraftSpec[] = [
  { id: 'draft-a1', x: 64, z: 28, radius: 17, topY: 28, liftStrength: 10.8, forwardPush: 4.0 },
  { id: 'draft-a2', x: 176, z: 18, radius: 18, topY: 32, liftStrength: 11.2, forwardPush: 4.2 },
  { id: 'draft-a3', x: 162, z: 122, radius: 18, topY: 28, liftStrength: 11.0, forwardPush: 4.2 },
  { id: 'draft-a4', x: 0, z: 175, radius: 19, topY: 30, liftStrength: 11.0, forwardPush: 4.2 },
  { id: 'draft-a5', x: -165, z: 95, radius: 18, topY: 30, liftStrength: 11.2, forwardPush: 4.2 },
  { id: 'draft-a6', x: -175, z: -85, radius: 18, topY: 32, liftStrength: 11.2, forwardPush: 4.4 },
  { id: 'draft-a7', x: 112, z: -260, radius: 20, topY: 42, liftStrength: 12.2, forwardPush: 4.8 },
  { id: 'draft-a8', x: -24, z: -265, radius: 20, topY: 46, liftStrength: 12.6, forwardPush: 5.0 },
];

// ---------------- Themes ----------------

export const GLACIAL_THEME: WorldThemeSpec = {
  id: 'glacial-sakura',
  name: 'Glacial Sakura',
  subtitle: 'Calm polar frost, mirror ice lagoons & pink blossoms',
  swatchColors: ['#7c9dc4', '#e8f2fa', '#ee9db6'],
  skyTop: 0x7c9dc4,
  skyMid: 0xc1d5e8,
  skyHorizon: 0xeadbe2,
  skyBottom: 0xd5e3ef,
  fogColor: 0xdce6f0,
  fogBaseDensity: 0.003,
  sunColor: 0xffeadb,
  hemiSkyColor: 0xd7e8fa,
  hemiGroundColor: 0x7c9cb5,
  waterColor: 0x4f839c,
  shoreColor: 0x9bc7dd,
  midTerrainColor: 0xd2e4f0,
  highTerrainColor: 0xeef4fa,
  outcropColor: 0xa6d5ea,
  outcropHueBase: 0.55,
  outcropSat: 0.45,
  outcropLight: 0.78,
  petalColor: 0xf6c2d3,
  streamColorA: 0xdcf3fc,
  streamColorB: 0xf7cfe0,
  thermalColor: 0xf7c9d8,
  ribbonHeadColor: 0xfcf6fa,
  ribbonTailColor: 0xf1a9c0,
  gateRecommendedColor: 0xf6bfd0,
  gateRecommendedEmissive: 0xee8fab,
  gateIdleColor: 0xa5ddf2,
  gateIdleEmissive: 0x7ac7e8,
  isMeadowNature: false,
};

export const MEADOW_THEME: WorldThemeSpec = {
  id: 'emerald-meadow',
  name: 'Emerald Meadow',
  subtitle: 'Sunlit green hills, jade lagoons & golden wildflowers',
  swatchColors: ['#4a8fd4', '#3b8e47', '#f4cc58'],
  skyTop: 0x4c8dd0,
  skyMid: 0x99cde8,
  skyHorizon: 0xf7e7c6,
  skyBottom: 0xc2e6da,
  fogColor: 0xd6ece4,
  fogBaseDensity: 0.0022,
  sunColor: 0xfff1cf,
  hemiSkyColor: 0xd6eefc,
  hemiGroundColor: 0x4b8759,
  waterColor: 0x1e7d82,
  shoreColor: 0xd6cd96,
  midTerrainColor: 0x3b8e47,
  highTerrainColor: 0x62ae4a,
  outcropColor: 0x6f7f69,
  outcropHueBase: 0.28,
  outcropSat: 0.2,
  outcropLight: 0.42,
  petalColor: 0xf9d663,
  streamColorA: 0xbaf2de,
  streamColorB: 0xfbe082,
  thermalColor: 0xf6d16d,
  ribbonHeadColor: 0xfefdf7,
  ribbonTailColor: 0x5ccca8,
  gateRecommendedColor: 0xf6d16a,
  gateRecommendedEmissive: 0xe3ad36,
  gateIdleColor: 0x8de0c4,
  gateIdleEmissive: 0x44b894,
  isMeadowNature: true,
};

export const AZURE_THEME: WorldThemeSpec = {
  id: 'azure-horizon',
  name: 'Azure Horizon',
  subtitle: 'Vast open-sky sea stacks, sunlit canyon arches & endless wind lanes',
  swatchColors: ['#2a76cf', '#1ea3b8', '#f2bd63'],
  skyTop: 0x2c78cf,
  skyMid: 0x76c4f2,
  skyHorizon: 0xffe6c2,
  skyBottom: 0xb0e8ec,
  fogColor: 0xd5eff5,
  fogBaseDensity: 0.00145,
  sunColor: 0xfff3d4,
  hemiSkyColor: 0xe2f5ff,
  hemiGroundColor: 0x4c9699,
  waterColor: 0x158ca8,
  shoreColor: 0xeed488,
  midTerrainColor: 0x38a666,
  highTerrainColor: 0xd9a268,
  outcropColor: 0xdba96b,
  outcropHueBase: 0.09,
  outcropSat: 0.48,
  outcropLight: 0.62,
  petalColor: 0xffd166,
  streamColorA: 0x9ef6ff,
  streamColorB: 0xffda75,
  thermalColor: 0xffd46b,
  ribbonHeadColor: 0xfffef7,
  ribbonTailColor: 0x46e0c5,
  gateRecommendedColor: 0xffca57,
  gateRecommendedEmissive: 0xeb9b23,
  gateIdleColor: 0x72ebea,
  gateIdleEmissive: 0x26bdbb,
  isMeadowNature: true,
  isHorizonSanctuary: true,
};

export const WORLD_THEMES: WorldThemeSpec[] = [GLACIAL_THEME, MEADOW_THEME, AZURE_THEME];

export function getWorldTheme(mapId: WorldMapId): WorldThemeSpec {
  if (mapId === 'emerald-meadow') return MEADOW_THEME;
  if (mapId === 'azure-horizon') return AZURE_THEME;
  return GLACIAL_THEME;
}

// ---------------- Polished 10-Level Campaign Curve ----------------

export const LEVELS: LevelSpec[] = [
  {
    levelNumber: 1,
    title: 'Awakening Cove',
    subtitle: 'Gentle opening glide across the sunlit alpine valley, meadow hills, and wide sakura rings.',
    difficulty: 'Gentle',
    mapId: 'glacial-sakura',
    softRadius: 325,
    ceilingHeight: 82,
    gateCount: 5,
    gateRadius: 9.5,
    fogDensityScale: 0.96,
    streamBoostOffset: -1.5,
    scaleLabel: '650m Grand Valley',
  },
  {
    levelNumber: 2,
    title: 'Blossom Slalom',
    subtitle: 'Smooth banked turns around terraced hills, river bridges, and low stillwater skims.',
    difficulty: 'Gentle',
    mapId: 'glacial-sakura',
    softRadius: 350,
    ceilingHeight: 86,
    gateCount: 6,
    gateRadius: 8.8,
    fogDensityScale: 0.95,
    streamBoostOffset: -0.5,
    scaleLabel: '700m Grand Valley',
  },
  {
    levelNumber: 3,
    title: 'Sunlit Glades',
    subtitle: 'Climb over emerald terraces and ride warm meadow ridge lifts.',
    difficulty: 'Flowing',
    mapId: 'emerald-meadow',
    softRadius: 375,
    ceilingHeight: 92,
    gateCount: 7,
    gateRadius: 8.3,
    fogDensityScale: 0.95,
    streamBoostOffset: 0.5,
    scaleLabel: '750m Glades',
  },
  {
    levelNumber: 4,
    title: 'Jade Lagoon Run',
    subtitle: 'Chain water-skim vaults and misty drafts across the emerald lake and alpine cliffs.',
    difficulty: 'Flowing',
    mapId: 'emerald-meadow',
    softRadius: 400,
    ceilingHeight: 98,
    gateCount: 8,
    gateRadius: 7.8,
    fogDensityScale: 0.92,
    streamBoostOffset: 1.2,
    scaleLabel: '800m Highlands',
  },
  {
    levelNumber: 5,
    title: 'Horizon Arrival',
    subtitle: 'Enter the vast Azure Horizon cliffs with sweeping open-sky wind lanes.',
    difficulty: 'Skilled',
    mapId: 'azure-horizon',
    softRadius: 460,
    ceilingHeight: 108,
    gateCount: 8,
    gateRadius: 7.5,
    fogDensityScale: 1.0,
    streamBoostOffset: 1.5,
    scaleLabel: '920m Open Sea',
  },
  {
    levelNumber: 6,
    title: 'Frost Crown Gauntlet',
    subtitle: 'Full valley expedition with steep crest climbs, northern lake skims, and quick dives.',
    difficulty: 'Skilled',
    mapId: 'glacial-sakura',
    softRadius: 510,
    ceilingHeight: 112,
    gateCount: 9,
    gateRadius: 7.1,
    fogDensityScale: 0.85,
    streamBoostOffset: 2.4,
    scaleLabel: '1020m Alpine Ring',
  },
  {
    levelNumber: 7,
    title: 'Canyon Jetstream',
    subtitle: 'High-speed arcs linking towering alpine ridges and deep canyon arches.',
    difficulty: 'Soaring',
    mapId: 'azure-horizon',
    softRadius: 580,
    ceilingHeight: 120,
    gateCount: 10,
    gateRadius: 6.8,
    fogDensityScale: 0.92,
    streamBoostOffset: 2.8,
    scaleLabel: '1160m Horizon',
  },
  {
    levelNumber: 8,
    title: 'Grand Meadow Odyssey',
    subtitle: 'Expanded outer-ridge emerald sanctuary with a soaring high-canopy ascent.',
    difficulty: 'Soaring',
    mapId: 'emerald-meadow',
    softRadius: 650,
    ceilingHeight: 124,
    gateCount: 10,
    gateRadius: 6.6,
    fogDensityScale: 0.82,
    streamBoostOffset: 3.0,
    scaleLabel: '1300m Highlands',
  },
  {
    levelNumber: 9,
    title: 'Skyward Archipelago',
    subtitle: 'Long-range mastery across distant coastal cliffs, lagoon skims & wind spires.',
    difficulty: 'Master',
    mapId: 'azure-horizon',
    softRadius: 740,
    ceilingHeight: 132,
    gateCount: 11,
    gateRadius: 6.3,
    fogDensityScale: 0.86,
    streamBoostOffset: 4.0,
    scaleLabel: '1480m Vast Sky',
  },
  {
    levelNumber: 10,
    title: 'Celestial Endless Horizon',
    subtitle: 'Full 1680m open-world sky expedition from razor sea-skims to alpine temples.',
    difficulty: 'Grand Finale',
    mapId: 'azure-horizon',
    softRadius: 840,
    ceilingHeight: 144,
    gateCount: 12,
    gateRadius: 6.0,
    fogDensityScale: 0.82,
    streamBoostOffset: 5.2,
    scaleLabel: '1680m Endless Sky',
  },
];

export function getLevelSpec(levelNumber: number): LevelSpec {
  const clamped = Math.max(1, Math.min(LEVELS.length, Math.round(levelNumber)));
  return LEVELS[clamped - 1];
}

export function getDefaultLevelForMap(mapId: WorldMapId): number {
  if (mapId === 'emerald-meadow') return 3;
  if (mapId === 'azure-horizon') return 5;
  return 1;
}

function scaleIslandsForLevel(
  baseIslands: IslandSpec[],
  spreadScale: number,
  heightScale: number,
): IslandSpec[] {
  return baseIslands.map((isl, idx) => ({
    ...isl,
    x: Math.round(isl.x * (idx === 0 ? 1 : spreadScale)),
    z: Math.round(isl.z * (idx === 0 ? 1 : spreadScale)),
    radius: Math.round(isl.radius * (idx === 0 ? 1 : Math.max(0.95, spreadScale * 0.92))),
    height: Number((isl.height * (idx === 0 ? 1 : heightScale)).toFixed(1)),
  }));
}

function scalePerimeterForLevel(
  peaks: PerimeterPeakSpec[],
  spreadScale: number,
): PerimeterPeakSpec[] {
  return peaks.map((pk) => ({
    ...pk,
    x: Math.round(pk.x * spreadScale),
    z: Math.round(pk.z * spreadScale),
    radius: Math.round(pk.radius * Math.max(0.92, spreadScale)),
    height: Math.round(pk.height * Math.max(0.92, spreadScale * 0.96)),
  }));
}

function scaleStreams(
  streams: WindStreamSpec[],
  spreadScale: number,
  heightScale: number,
  boostOffset: number,
  groundHeightFn: (x: number, z: number) => number,
): WindStreamSpec[] {
  return streams.map((s) => ({
    ...s,
    boostSpeed: Number((s.boostSpeed + boostOffset).toFixed(1)),
    points: s.points.map((pt, idx) => {
      const sx = idx === 0 && Math.abs(pt.x) < 12 ? pt.x : pt.x * spreadScale;
      const sz = idx === 0 && Math.abs(pt.z) < 40 ? pt.z : pt.z * spreadScale;
      const floor = Math.max(WATER_LEVEL + 4, groundHeightFn(sx, sz) + 4.5);
      return {
        x: Math.round(sx),
        z: Math.round(sz),
        y: Number(Math.max(floor, pt.y * heightScale).toFixed(1)),
      };
    }),
  }));
}

function scaleBreezeRings(
  rings: BreezeRingSpec[],
  spreadScale: number,
  heightScale: number,
  targetRadius: number,
  groundHeightFn: (x: number, z: number) => number,
): BreezeRingSpec[] {
  return rings.map((r, idx) => {
    const sx = idx === 0 ? r.x : r.x * spreadScale;
    const sz = idx === 0 ? r.z : r.z * spreadScale;
    const floor = Math.max(WATER_LEVEL, groundHeightFn(sx, sz));
    return {
      ...r,
      x: Math.round(sx),
      z: Math.round(sz),
      y: Number(Math.max(floor + 3.2, r.y * heightScale).toFixed(1)),
      radius: Number(Math.max(5.0, Math.min(7.2, targetRadius * 0.8)).toFixed(1)),
    };
  });
}

function scaleLagoonDrafts(
  _drafts: LagoonDraftSpec[],
  spreadScale: number,
  groundHeightFn: (x: number, z: number) => number,
): LagoonDraftSpec[] {
  return GLADE_LAKES.map((lake, idx) => {
    const spot = getLakeBasinSpot(idx);
    return {
      id: `draft-glade-${lake.id}`,
      x: spot.x,
      z: spot.z,
      radius: 16,
      topY: Math.round(24 * Math.max(1, spreadScale * 0.95)),
      liftStrength: 10.2,
      forwardPush: 3.8,
    };
  }).filter((d) => groundHeightFn(d.x, d.z) <= WATER_LEVEL + 0.35);
}

function buildGatesSafely(
  baseGates: GateSpec[],
  count: number,
  spreadScale: number,
  heightScale: number,
  gateRadius: number,
  groundHeightFn: (x: number, z: number) => number,
  levelNumber = 1,
): GateSpec[] {
  const selected = baseGates.slice(0, count);
  let underwaterPick = 0;
  return selected.map((g, idx) => {
    let sx = idx === 0 ? g.x : g.x * spreadScale;
    let sz = idx === 0 ? g.z : g.z * spreadScale;

    // Selected Journey campaign levels require diving underwater through a submerged Sanctuary Gate
    // placed inside one of Autumn Glade's 5 scenic crystal lakes!
    const wantsUnderwater =
      (idx === 4 && (levelNumber === 4 || levelNumber === 6 || levelNumber === 8 || levelNumber === 10)) ||
      (idx === 7 && levelNumber === 10);

    if (wantsUnderwater) {
      // Pick nearest available MyMap lake basin
      let bestSpot = getLakeBasinSpot(underwaterPick);
      let bestDist = Infinity;
      for (let li = 0; li < GLADE_LAKES.length; li++) {
        const cand = getLakeBasinSpot((li + underwaterPick) % GLADE_LAKES.length);
        const d = Math.hypot(cand.x - sx, cand.z - sz);
        if (d < bestDist && groundHeightFn(cand.x, cand.z) <= WATER_LEVEL - 2.0) {
          bestDist = d;
          bestSpot = cand;
        }
      }
      underwaterPick += 1;
      sx = bestSpot.x;
      sz = bestSpot.z;
      const bestGround = groundHeightFn(sx, sz);
      const midY = (WATER_LEVEL + bestGround) * 0.5;
      const uwY = Math.max(bestGround + 1.1, Math.min(WATER_LEVEL - 1.1, midY));
      return {
        ...g,
        id: idx + 1,
        name: g.name.includes('Submerged') ? g.name : `Submerged ${g.name}`,
        x: Math.round(sx),
        z: Math.round(sz),
        y: Number(uwY.toFixed(1)),
        radius: gateRadius,
        isUnderwater: true,
      };
    }

    const floor = Math.max(WATER_LEVEL, groundHeightFn(sx, sz));
    const minClearY = floor + 4.5;
    const scaledY = idx === 0 ? g.y : g.y * heightScale;
    return {
      ...g,
      id: idx + 1,
      x: Math.round(sx),
      z: Math.round(sz),
      y: Number(Math.max(minClearY, scaledY).toFixed(1)),
      radius: gateRadius,
      isUnderwater: false,
    };
  });
}

export function getLevelWorldData(levelNumber: number): WorldMapData {
  const spec = getLevelSpec(levelNumber);
  const baseTheme = getWorldTheme(spec.mapId);
  const theme: WorldThemeSpec = {
    ...baseTheme,
    fogBaseDensity: Number((baseTheme.fogBaseDensity * spec.fogDensityScale).toFixed(5)),
  };

  if (spec.mapId === 'glacial-sakura') {
    // Base Glacial softRadius = 290; Lv1=0.71, Lv2=0.84, Lv6=1.17
    const spreadScale = spec.levelNumber === 1 ? 0.72 : spec.levelNumber === 2 ? 0.85 : 1.16;
    const heightScale = spec.levelNumber === 1 ? 0.88 : spec.levelNumber === 2 ? 0.95 : 1.14;
    const islands = scaleIslandsForLevel(ISLANDS, spreadScale, heightScale);
    const perimeterPeaks = scalePerimeterForLevel(PERIMETER_PEAKS, Math.max(0.95, spreadScale));
    const groundFn = getMyMapWorldHeight;

    const gates = buildGatesSafely(GATES, spec.gateCount, spreadScale, heightScale, spec.gateRadius, groundFn, spec.levelNumber);
    const windStreams = scaleStreams(
      WIND_STREAMS.slice(0, spec.levelNumber === 1 ? 2 : 3),
      spreadScale,
      heightScale,
      spec.streamBoostOffset,
      groundFn,
    );
    const skyRings = scaleBreezeRings(
      BREEZE_RINGS.slice(0, spec.levelNumber === 1 ? 6 : spec.levelNumber === 2 ? 8 : 10),
      spreadScale,
      heightScale,
      spec.gateRadius,
      groundFn,
    );
    const uwRings = buildUnderwaterBreezeRings(
      spreadScale,
      spec.gateRadius,
      spec.levelNumber === 1 ? 3 : 4,
      `lv${spec.levelNumber}-g`,
      false,
      groundFn,
    );
    const breezeRings = [...skyRings, ...uwRings];
    const lagoonDrafts = scaleLagoonDrafts(LAGOON_DRAFTS, spreadScale, groundFn);
    const clouds = createCloudRing(
      spec.levelNumber === 6 ? 30 : 22,
      48 * spreadScale,
      spec.softRadius * 0.94,
      24,
      spec.levelNumber === 6 ? 68 : 54,
      6.2,
      0,
      {
        islands,
        gates,
        breezeRings,
        windStreams,
        ceilingHeight: spec.ceilingHeight,
      },
    );
    const thermals: ThermalSpec[] = islands
      .filter((isl) => isl.hasSakura)
      .map((isl) => ({
        id: `thermal-${isl.id}`,
        x: isl.x,
        z: isl.z,
        baseY: Math.max(WATER_LEVEL + 2, groundFn(isl.x, isl.z) + 1),
        topY: spec.levelNumber === 6 ? 66 : 54,
        radius: 17.5,
        liftStrength: spec.levelNumber === 6 ? 9.2 : 8.2,
      }));

    return {
      id: spec.mapId,
      levelNumber: spec.levelNumber,
      levelTitle: spec.title,
      difficulty: spec.difficulty,
      softRadius: spec.softRadius,
      ceilingHeight: spec.ceilingHeight,
      theme,
      islands,
      perimeterPeaks,
      spawnPose: SPAWN_POSE,
      gates,
      windStreams,
      clouds,
      thermals,
      breezeRings,
      lagoonDrafts,
      groundHeightAt: groundFn,
    };
  }

  if (spec.mapId === 'emerald-meadow') {
    // Lv3=0.92, Lv4=1.03, Lv8=1.30 (expanded highlands + 10th Sky Canopy Crown!)
    const isGrand = spec.levelNumber === 8;
    const spreadScale = spec.levelNumber === 3 ? 0.92 : spec.levelNumber === 4 ? 1.03 : 1.28;
    const heightScale = spec.levelNumber === 3 ? 0.95 : spec.levelNumber === 4 ? 1.02 : 1.22;

    const baseIslands = isGrand
      ? [
          ...MEADOW_ISLANDS,
          {
            id: 'meadow-sky-sanctum',
            name: 'High Canopy Sanctum',
            x: 118,
            z: -165,
            radius: 42,
            height: 28.0,
            hasSakura: true,
            hasIceArch: true,
            archAngle: 0.45,
            crystalCount: 7,
            sakuraCount: 6,
          },
        ]
      : MEADOW_ISLANDS;

    const baseGates = isGrand
      ? [
          ...MEADOW_GATES,
          { id: 10, name: 'High Canopy Sanctum', x: 118, y: 38.0, z: -156, yaw: 6.22, radius: 6.6, hasUpdraft: true },
        ]
      : MEADOW_GATES;

    const extraRings = isGrand
      ? [
          ...MEADOW_BREEZE_RINGS,
          { id: 'ring-m11', x: 74, y: 31.0, z: -158, yaw: 0.35, radius: 5.8, boost: 6.8, lift: 3.2 },
          { id: 'ring-m12', x: 142, y: 24.0, z: -98, yaw: 5.9, radius: 5.8, boost: 6.6, lift: 2.8 },
        ]
      : MEADOW_BREEZE_RINGS;

    const islands = scaleIslandsForLevel(baseIslands, spreadScale, heightScale);
    const perimeterPeaks = scalePerimeterForLevel(PERIMETER_PEAKS, Math.max(1.0, spreadScale));
    const groundFn = getMyMapWorldHeight;

    const gates = buildGatesSafely(baseGates, spec.gateCount, spreadScale, heightScale, spec.gateRadius, groundFn, spec.levelNumber);
    const windStreams = scaleStreams(
      MEADOW_WIND_STREAMS,
      spreadScale,
      heightScale,
      spec.streamBoostOffset,
      groundFn,
    );
    const skyRings = scaleBreezeRings(
      extraRings.slice(0, spec.levelNumber === 3 ? 8 : spec.levelNumber === 4 ? 10 : 12),
      spreadScale,
      heightScale,
      spec.gateRadius,
      groundFn,
    );
    const uwRings = buildUnderwaterBreezeRings(
      spreadScale,
      spec.gateRadius,
      isGrand ? 5 : 4,
      `lv${spec.levelNumber}-m`,
      true,
      groundFn,
    );
    const breezeRings = [...skyRings, ...uwRings];
    const lagoonDrafts = scaleLagoonDrafts(MEADOW_LAGOON_DRAFTS, spreadScale, groundFn);
    const clouds = createCloudRing(
      isGrand ? 34 : 26,
      54 * spreadScale,
      spec.softRadius * 0.94,
      26,
      isGrand ? 74 : 60,
      6.6,
      0.35,
      {
        islands,
        gates,
        breezeRings,
        windStreams,
        ceilingHeight: spec.ceilingHeight,
      },
    );
    const thermals: ThermalSpec[] = islands.map((isl) => ({
      id: `thermal-${isl.id}`,
      x: isl.x,
      z: isl.z,
      baseY: Math.max(WATER_LEVEL + 2, groundFn(isl.x, isl.z) + 1),
      topY: isGrand ? 72 : 58,
      radius: 18.5,
      liftStrength: isGrand ? 9.5 : 8.4,
    }));

    return {
      id: spec.mapId,
      levelNumber: spec.levelNumber,
      levelTitle: spec.title,
      difficulty: spec.difficulty,
      softRadius: spec.softRadius,
      ceilingHeight: spec.ceilingHeight,
      theme,
      islands,
      perimeterPeaks,
      spawnPose: SPAWN_POSE,
      gates,
      windStreams,
      clouds,
      thermals,
      breezeRings,
      lagoonDrafts,
      groundHeightAt: groundFn,
    };
  }

  // Azure Horizon levels: Lv5 (0.68x), Lv7 (0.82x), Lv9 (0.93x), Lv10 (1.03x -> 1100m Endless Sky)
  const spreadScale =
    spec.levelNumber === 5
      ? 0.68
      : spec.levelNumber === 7
        ? 0.82
        : spec.levelNumber === 9
          ? 0.94
          : 1.03;
  const heightScale =
    spec.levelNumber === 5
      ? 0.82
      : spec.levelNumber === 7
        ? 0.92
        : spec.levelNumber === 9
          ? 1.0
          : 1.08;

  const islands = scaleIslandsForLevel(AZURE_ISLANDS, spreadScale, heightScale);
  const perimeterPeaks = scalePerimeterForLevel(AZURE_PERIMETER_PEAKS, Math.max(0.76, spreadScale));
  const groundFn = getMyMapWorldHeight;

  const gates = buildGatesSafely(AZURE_GATES, spec.gateCount, spreadScale, heightScale, spec.gateRadius, groundFn, spec.levelNumber);
  const streamCount = spec.levelNumber === 5 ? 3 : 4;
  const windStreams = scaleStreams(
    AZURE_WIND_STREAMS.slice(0, streamCount),
    spreadScale,
    heightScale,
    spec.streamBoostOffset,
    groundFn,
  );
  const ringSlice =
    spec.levelNumber === 5
      ? 10
      : spec.levelNumber === 7
        ? 12
        : AZURE_BREEZE_RINGS.length;
  const skyRings = scaleBreezeRings(
    AZURE_BREEZE_RINGS.slice(0, ringSlice),
    spreadScale,
    heightScale,
    spec.gateRadius,
    groundFn,
  );
  const uwRings = buildUnderwaterBreezeRings(
    Math.max(1.0, spreadScale * 1.35),
    spec.gateRadius,
    spec.levelNumber >= 9 ? 5 : 4,
    `lv${spec.levelNumber}-a`,
    false,
    groundFn,
  );
  const breezeRings = [...skyRings, ...uwRings];
  const lagoonDrafts = scaleLagoonDrafts(AZURE_LAGOON_DRAFTS, spreadScale, groundFn);
  const clouds = createCloudRing(
    spec.levelNumber >= 9 ? 44 : 34,
    68 * spreadScale,
    spec.softRadius * 0.95,
    30,
    Math.round(92 * heightScale),
    8.2,
    0.25,
    {
      islands,
      gates,
      breezeRings,
      windStreams,
      ceilingHeight: spec.ceilingHeight,
    },
  );
  const thermals: ThermalSpec[] = islands.map((isl) => ({
    id: `thermal-${isl.id}`,
    x: isl.x,
    z: isl.z,
    baseY: Math.max(WATER_LEVEL + 2, groundFn(isl.x, isl.z) + 1),
    topY: Math.max(74, Math.round(isl.height + 52)),
    radius: 22.0,
    liftStrength: 10.5,
  }));

  return {
    id: spec.mapId,
    levelNumber: spec.levelNumber,
    levelTitle: spec.title,
    difficulty: spec.difficulty,
    softRadius: spec.softRadius,
    ceilingHeight: spec.ceilingHeight,
    theme,
    islands,
    perimeterPeaks,
    spawnPose: SPAWN_POSE,
    gates,
    windStreams,
    clouds,
    thermals,
    breezeRings,
    lagoonDrafts,
    groundHeightAt: groundFn,
  };
}

export function getWorldMapData(mapId: WorldMapId): WorldMapData {
  if (mapId === 'emerald-meadow') {
    return getLevelWorldData(8);
  }
  if (mapId === 'azure-horizon') {
    return getLevelWorldData(10);
  }
  return getLevelWorldData(6);
}
