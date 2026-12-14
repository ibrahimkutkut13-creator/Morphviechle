import {
  GLADE_HALF_SIZE,
  GLADE_SEGMENTS,
  GLADE_SIZE,
  GLADE_TRAIL_HALF_WIDTH,
  GLADE_WATER_LEVEL,
  type GladeBiomeId,
  getGladeGroundHeight,
  getGladeLandmarkAnchors,
  getGladeTrailDistance,
  isPointInGladeWater,
} from './gladeBiomes';

// ---------------------------------------------------------------------------
// Skyline Courier — Delivery World Infrastructure Graph & Spatial Queries
// Pure deterministic module (zero WebGL / DOM dependencies) shared by:
//   - 3D scene builder (`deliveryInfrastructureScene.ts`)
//   - Foliage exclusion (`gladeLevel.ts`)
//   - Contract route generator & minimap (Task 2+)
//   - Motorcycle alley near-miss & bump detection (Task 4+)
//   - Drone wireless inductive charging network (Task 5+)
// ---------------------------------------------------------------------------

/** Matches `MY_MAP_WATER_Y_OFFSET = -GLADE_WATER_LEVEL` (+1.75m) in `myMapWorld.ts`. */
export const DELIVERY_WORLD_Y_OFFSET = -GLADE_WATER_LEVEL;

export type CottageRoofStyle = 'vermilion' | 'teal-tile' | 'thatch' | 'sunlit-glass';

export interface DeliveryCottageSpec {
  readonly id: string;
  readonly name: string;
  readonly district: string;
  readonly biome: GladeBiomeId;
  /** Glade-local X coordinate. */
  readonly x: number;
  /** Glade-local Z coordinate. */
  readonly z: number;
  /** Glade-local terrain Y at cottage center. */
  readonly gladeY: number;
  /** Fuyukaze world Y (`gladeY + DELIVERY_WORLD_Y_OFFSET`, water = 0). */
  readonly worldY: number;
  /** Facing angle in radians (local +Z is the front door / porch face). */
  readonly yaw: number;
  /** Main building footprint width (local X) and depth (local Z) in meters. */
  readonly width: number;
  readonly depth: number;
  /** Story count (1 = cozy cottage, 2 = timbered village house). */
  readonly stories: 1 | 2;
  /** Clearance radius keeping trees, rocks, and bushes off the courtyard. */
  readonly clearRadius: number;
  readonly roofStyle: CottageRoofStyle;
  /** True when the cottage features a sunlit conservatory glass roof for Drone charging. */
  readonly hasSunlitGlassRoof: boolean;
  /** Accent hex color for awnings, shutters, and parcel drop signs. */
  readonly accentColor: string;
  /** Clear drop-off pad positioned directly in front of the cottage porch. */
  readonly dropZone: {
    readonly x: number;
    readonly z: number;
    readonly gladeY: number;
    readonly worldY: number;
    readonly radius: number;
  };
}

export type DeliveryRoadType = 'cobblestone' | 'dirt-shortcut' | 'tight-alley';

export interface RoadPoint2D {
  readonly x: number;
  readonly z: number;
}

export interface DeliveryRoadSpec {
  readonly id: string;
  readonly name: string;
  readonly type: DeliveryRoadType;
  /** Driveable width of the road / alley surface in meters. */
  readonly width: number;
  /** Additional foliage exclusion padding outside half-width. */
  readonly clearPad: number;
  /** Control polyline waypoints in Glade-local XZ coordinates. */
  readonly waypoints: readonly RoadPoint2D[];
  /** Dense resampled centerline points (~3.5m spacing) used for geometry and fast queries. */
  readonly samples: readonly RoadPoint2D[];
  /** Total horizontal length of the road in meters. */
  readonly length: number;
  /** Cottage IDs directly served by or adjacent to this road. */
  readonly connectedCottageIds: readonly string[];
}

export interface DeliveryBumpSpec {
  readonly id: string;
  readonly roadId: string;
  readonly x: number;
  readonly z: number;
  readonly gladeY: number;
  readonly worldY: number;
  /** Heading along the road in radians (`atan2(dx, dz)`). */
  readonly yaw: number;
  /** Width across the road in meters. */
  readonly width: number;
  /** Length along travel direction in meters. */
  readonly length: number;
  /** Peak vertical rise in meters. */
  readonly height: number;
}

export interface PowerlinePoleSpec {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly gladeY: number;
  readonly worldY: number;
  /** Pole height from ground to cable cross-arm in meters. */
  readonly height: number;
  /** Yaw aligning cross-arm perpendicular to the line direction. */
  readonly yaw: number;
}

export interface DeliveryPowerlineRunSpec {
  readonly id: string;
  readonly name: string;
  readonly poles: readonly PowerlinePoleSpec[];
  /** Cable vertical sag at span midpoint in meters. */
  readonly sag: number;
}

export interface DeliveryStreetlightSpec {
  readonly id: string;
  readonly roadId: string;
  readonly x: number;
  readonly z: number;
  readonly gladeY: number;
  readonly worldY: number;
  /** Direction the lamp arm extends (toward the road centerline). */
  readonly yaw: number;
  /** Lamp lantern height above ground in meters. */
  readonly lampHeight: number;
}

export type InductiveChargeNodeKind = 'powerline' | 'streetlight' | 'sunlit-glass-roof';

export interface InductiveChargeNode {
  readonly id: string;
  readonly kind: InductiveChargeNodeKind;
  readonly label: string;
  readonly x: number;
  /** Glade-local Y of the energized emitter point (cable, bulb, or glass roof ridge). */
  readonly gladeY: number;
  /** Fuyukaze world Y (`gladeY + DELIVERY_WORLD_Y_OFFSET`). */
  readonly worldY: number;
  readonly z: number;
  /** Wireless induction capture radius in meters. */
  readonly chargeRadius: number;
  /** Charge rate multiplier (sunlit roofs & powerlines charge faster than streetlights). */
  readonly chargeRate: number;
}

export interface DeliveryRoadHit {
  readonly dist: number;
  readonly roadId: string | null;
  readonly roadType: DeliveryRoadType | null;
  readonly halfWidth: number;
}

export interface DeliveryRouteEdge {
  readonly fromId: string;
  readonly toId: string;
  readonly distance: number;
  readonly viaRoadId: string;
}

// ---------------------------------------------------------------------------
// Exact Glade PlaneGeometry Triangle Height Sampler (matches ground mesh bit-for-bit)
// ---------------------------------------------------------------------------

const GRID_STRIDE = GLADE_SEGMENTS + 1;
const CELL_SIZE = GLADE_SIZE / GLADE_SEGMENTS;
let cachedGladeMeshGrid: Float32Array | null = null;

function getGladeMeshGrid(): Float32Array {
  if (cachedGladeMeshGrid) return cachedGladeMeshGrid;
  const grid = new Float32Array(GRID_STRIDE * GRID_STRIDE);
  for (let iz = 0; iz <= GLADE_SEGMENTS; iz += 1) {
    const vz = -GLADE_HALF_SIZE + iz * CELL_SIZE;
    const rowOffset = iz * GRID_STRIDE;
    for (let ix = 0; ix <= GLADE_SEGMENTS; ix += 1) {
      const vx = -GLADE_HALF_SIZE + ix * CELL_SIZE;
      grid[rowOffset + ix] = getGladeGroundHeight(vx, vz);
    }
  }
  cachedGladeMeshGrid = grid;
  return grid;
}

/**
 * Samples the exact interpolated Y height of the rendered Glade `PlaneGeometry`
 * in Glade-local coordinates. Using this for road ribbons, curbs, poles, and
 * cottage plinths ensures zero floating edges and zero clipping beneath terrain
 * triangles.
 */
export function sampleGladeMeshSurfaceY(x: number, z: number): number {
  const cx = Math.max(-GLADE_HALF_SIZE, Math.min(GLADE_HALF_SIZE, x));
  const cz = Math.max(-GLADE_HALF_SIZE, Math.min(GLADE_HALF_SIZE, z));
  const grid = getGladeMeshGrid();

  const fx = (cx + GLADE_HALF_SIZE) / CELL_SIZE;
  const fz = (cz + GLADE_HALF_SIZE) / CELL_SIZE;
  const ix = Math.min(GLADE_SEGMENTS - 1, Math.max(0, Math.floor(fx)));
  const iz = Math.min(GLADE_SEGMENTS - 1, Math.max(0, Math.floor(fz)));
  const u = fx - ix;
  const v = fz - iz;

  const row0 = iz * GRID_STRIDE;
  const row1 = (iz + 1) * GRID_STRIDE;
  const h00 = grid[row0 + ix];
  const h10 = grid[row0 + ix + 1];
  const h01 = grid[row1 + ix];
  const h11 = grid[row1 + ix + 1];

  if (u + v <= 1) {
    return h00 + u * (h10 - h00) + v * (h01 - h00);
  }
  return h11 + (1 - u) * (h01 - h11) + (1 - v) * (h10 - h11);
}

// ---------------------------------------------------------------------------
// Polyline Smoothing & Geometry Math Helpers
// ---------------------------------------------------------------------------

function resampleCatmullPolyline(
  waypoints: readonly RoadPoint2D[],
  stepMeters = 3.2,
): { samples: RoadPoint2D[]; length: number } {
  if (waypoints.length < 2) {
    return { samples: [...waypoints], length: 0 };
  }

  // Build smooth dense curve via centripetal-like Catmull-Rom interpolation
  const dense: RoadPoint2D[] = [];
  const n = waypoints.length;
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = waypoints[Math.max(0, i - 1)];
    const p1 = waypoints[i];
    const p2 = waypoints[i + 1];
    const p3 = waypoints[Math.min(n - 1, i + 2)];
    const segLen = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    const subSteps = Math.max(4, Math.ceil(segLen / 1.5));

    for (let s = 0; s < subSteps; s += 1) {
      const t = s / subSteps;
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
      dense.push({ x, z });
    }
  }
  dense.push(waypoints[n - 1]);

  // Arc-length resample at uniform `stepMeters`
  const samples: RoadPoint2D[] = [dense[0]];
  let accum = 0;
  let totalLength = 0;
  for (let i = 1; i < dense.length; i += 1) {
    const prev = dense[i - 1];
    const curr = dense[i];
    const seg = Math.hypot(curr.x - prev.x, curr.z - prev.z);
    totalLength += seg;
    accum += seg;
    if (accum >= stepMeters) {
      samples.push(curr);
      accum = 0;
    }
  }
  const lastDense = dense[dense.length - 1];
  const lastSample = samples[samples.length - 1];
  if (Math.hypot(lastDense.x - lastSample.x, lastDense.z - lastSample.z) > 0.6) {
    samples.push(lastDense);
  }
  return { samples, length: totalLength };
}

function pointToSegmentDistSq2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-8) return wx * wx + wz * wz;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  const dx = px - (ax + vx * t);
  const dz = pz - (az + vz * t);
  return dx * dx + dz * dz;
}

function samplePolylineAtFraction(
  samples: readonly RoadPoint2D[],
  fraction: number,
): { x: number; z: number; dx: number; dz: number } {
  const clamped = Math.max(0.02, Math.min(0.98, fraction));
  const idxF = clamped * (samples.length - 1);
  const i0 = Math.min(samples.length - 2, Math.floor(idxF));
  const i1 = i0 + 1;
  const t = idxF - i0;
  const a = samples[i0];
  const b = samples[i1];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz) || 1;
  return {
    x: a.x + dx * t,
    z: a.z + dz * t,
    dx: dx / len,
    dz: dz / len,
  };
}

// ---------------------------------------------------------------------------
// 1. Handcrafted Delivery Cottages / Drop-Off Hubs (10 across all 5 biomes)
// ---------------------------------------------------------------------------

interface RawCottageDef {
  readonly id: string;
  readonly name: string;
  readonly district: string;
  readonly biome: GladeBiomeId;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly width: number;
  readonly depth: number;
  readonly stories: 1 | 2;
  readonly clearRadius: number;
  readonly roofStyle: CottageRoofStyle;
  readonly accentColor: string;
  readonly dropDistance: number;
}

const RAW_COTTAGES: readonly RawCottageDef[] = [
  // Central Maple Village (immediately visible from spawn & north of the River Bridge)
  {
    id: 'maple-depot',
    name: 'Maple Crossroads Post',
    district: 'Maple Village South',
    biome: 'crimson-trail',
    x: 36,
    z: 46,
    yaw: -Math.PI * 0.46,
    width: 8.6,
    depth: 6.8,
    stories: 2,
    clearRadius: 12.5,
    roofStyle: 'vermilion',
    accentColor: '#d9483b',
    dropDistance: 7.4,
  },
  {
    id: 'bridgeview-conservatory',
    name: 'Bridgeview Sunroom Bakery',
    district: 'Maple Village West',
    biome: 'crimson-trail',
    x: -26,
    z: -24,
    yaw: Math.PI * 0.42,
    width: 8.4,
    depth: 6.6,
    stories: 1,
    clearRadius: 12.0,
    roofStyle: 'sunlit-glass',
    accentColor: '#3ab8c4',
    dropDistance: 7.2,
  },
  {
    id: 'alley-tea-cottage',
    name: 'Lantern Alley Tea House',
    district: 'Maple Lantern Quarter',
    biome: 'crimson-trail',
    x: 42,
    z: -40,
    yaw: -Math.PI * 0.52,
    width: 7.8,
    depth: 6.2,
    stories: 1,
    clearRadius: 11.5,
    roofStyle: 'teal-tile',
    accentColor: '#e69b3a',
    dropDistance: 7.0,
  },

  // Sakura Blossom Sanctuary
  {
    id: 'sakura-florist',
    name: 'Blossom Terrace Florist',
    district: 'Sakura Terrace',
    biome: 'sakura-sanctuary',
    x: -148,
    z: -12,
    yaw: 0.25,
    width: 8.6,
    depth: 6.8,
    stories: 1,
    clearRadius: 12.5,
    roofStyle: 'sunlit-glass',
    accentColor: '#e87ca8',
    dropDistance: 7.4,
  },
  {
    id: 'blossom-bell-inn',
    name: 'Twilight Blossom Cottage',
    district: 'South Sakura Hills',
    biome: 'sakura-sanctuary',
    x: -186,
    z: 158,
    yaw: 0.72,
    width: 8.4,
    depth: 6.8,
    stories: 2,
    clearRadius: 12.5,
    roofStyle: 'vermilion',
    accentColor: '#e35d52',
    dropDistance: 7.4,
  },

  // Golden Birch Highlands
  {
    id: 'golden-sunhouse',
    name: 'Sunhill Glass Millhouse',
    district: 'Golden Meadow Overlook',
    biome: 'golden-meadow',
    x: 280,
    z: -98,
    yaw: -Math.PI * 0.72,
    width: 8.8,
    depth: 7.0,
    stories: 1,
    clearRadius: 12.5,
    roofStyle: 'sunlit-glass',
    accentColor: '#f2b830',
    dropDistance: 7.5,
  },
  {
    id: 'highland-orchard',
    name: 'Birchcrest Cider House',
    district: 'Golden Birch Ridge',
    biome: 'golden-meadow',
    x: 336,
    z: -158,
    yaw: -Math.PI * 0.72,
    width: 8.8,
    depth: 7.0,
    stories: 2,
    clearRadius: 13.0,
    roofStyle: 'thatch',
    accentColor: '#d98436',
    dropDistance: 7.6,
  },

  // Whispering Riverlands
  {
    id: 'riverbend-boathouse',
    name: 'Emerald Cove Courier Lodge',
    district: 'Emerald Riverbank',
    biome: 'riverlands',
    x: 112,
    z: 146,
    yaw: Math.PI * 0.34,
    width: 8.4,
    depth: 6.8,
    stories: 2,
    clearRadius: 12.5,
    roofStyle: 'teal-tile',
    accentColor: '#2ea89c',
    dropDistance: 7.4,
  },

  // Misty Pine Highlands
  {
    id: 'pinecrest-chalet',
    name: 'Pinecrest Alpine Chalet',
    district: 'West Pine Ridge',
    biome: 'pine-highlands',
    x: -78,
    z: -178,
    yaw: Math.PI * 0.24,
    width: 8.8,
    depth: 7.2,
    stories: 2,
    clearRadius: 13.0,
    roofStyle: 'teal-tile',
    accentColor: '#548c6e',
    dropDistance: 7.6,
  },
  {
    id: 'starlight-greenhouse',
    name: 'Highland Glass Conservatory',
    district: 'North Alpine Terrace',
    biome: 'pine-highlands',
    x: 38,
    z: -214,
    yaw: -Math.PI * 0.28,
    width: 9.0,
    depth: 7.2,
    stories: 1,
    clearRadius: 13.0,
    roofStyle: 'sunlit-glass',
    accentColor: '#4ec6e0',
    dropDistance: 7.6,
  },
];

// ---------------------------------------------------------------------------
// 2. Stylized Roads, Tight Village Alleys & Dirt Shortcuts
// ---------------------------------------------------------------------------

interface RawRoadDef {
  readonly id: string;
  readonly name: string;
  readonly type: DeliveryRoadType;
  readonly width: number;
  readonly clearPad: number;
  readonly waypoints: readonly RoadPoint2D[];
  readonly connectedCottageIds: readonly string[];
}

const RAW_ROADS: readonly RawRoadDef[] = [
  // South village cobblestone lane serving Maple Crossroads Post right near spawn
  {
    id: 'south-depot-lane',
    name: 'Maple Depot Cobble Lane',
    type: 'cobblestone',
    width: 8.4,
    clearPad: 2.0,
    waypoints: [
      { x: 6, z: 68 },
      { x: 28, z: 62 },
      { x: 29, z: 46 },
      { x: 28, z: 30 },
      { x: 24, z: 22 },
      { x: 8, z: 22 },
    ],
    connectedCottageIds: ['maple-depot'],
  },
  // North village cobblestone boulevard serving Bridgeview Bakery & Lantern Alley
  {
    id: 'north-village-loop',
    name: 'Bridgeview Village Boulevard',
    type: 'cobblestone',
    width: 8.4,
    clearPad: 2.0,
    waypoints: [
      { x: 0, z: -8 },
      { x: -14, z: -14 },
      { x: -18, z: -26 },
      { x: -12, z: -42 },
      { x: 2, z: -50 },
      { x: 20, z: -50 },
      { x: 32, z: -42 },
    ],
    connectedCottageIds: ['bridgeview-conservatory', 'alley-tea-cottage'],
  },
  // Tight walled cobblestone village alleyway — designed for Motorcycle near-miss squeezes
  {
    id: 'maple-lantern-alley',
    name: 'Maple Lantern Alleyway',
    type: 'tight-alley',
    width: 4.4,
    clearPad: 2.2,
    waypoints: [
      { x: 12, z: -12 },
      { x: 24, z: -20 },
      { x: 32, z: -32 },
      { x: 34, z: -48 },
      { x: 24, z: -64 },
      { x: 6, z: -86 },
    ],
    connectedCottageIds: ['alley-tea-cottage'],
  },
  // Sakura Terrace cobblestone lane connecting West Sakura Road to Blossom Florist
  {
    id: 'sakura-florist-lane',
    name: 'Blossom Terrace Lane',
    type: 'cobblestone',
    width: 8.2,
    clearPad: 1.9,
    waypoints: [
      { x: -18, z: -26 },
      { x: -58, z: -22 },
      { x: -104, z: -16 },
      { x: -146, z: -2 },
      { x: -178, z: -18 },
    ],
    connectedCottageIds: ['bridgeview-conservatory', 'sakura-florist'],
  },
  // Scenic southern Sakura dirt shortcut road to Twilight Blossom Cottage
  {
    id: 'sakura-south-shortcut',
    name: 'Blossom Hill Shortcut',
    type: 'dirt-shortcut',
    width: 7.0,
    clearPad: 1.8,
    waypoints: [
      { x: -6, z: 54 },
      { x: -48, z: 74 },
      { x: -96, z: 98 },
      { x: -142, z: 128 },
      { x: -178, z: 164 },
    ],
    connectedCottageIds: ['maple-depot', 'blossom-bell-inn'],
  },
  // Golden Meadow cobblestone road & tight hillside alley leading past Sunhill Millhouse
  {
    id: 'golden-mill-cobble',
    name: 'Sunhill Mill Road',
    type: 'cobblestone',
    width: 8.4,
    clearPad: 2.0,
    waypoints: [
      { x: 148, z: -20 },
      { x: 174, z: -26 },
      { x: 196, z: -42 },
      { x: 214, z: -60 },
      { x: 232, z: -70 },
    ],
    connectedCottageIds: ['golden-sunhouse'],
  },
  {
    id: 'golden-alley-cut',
    name: 'Sunhill Timber Alley',
    type: 'tight-alley',
    width: 4.4,
    clearPad: 2.0,
    waypoints: [
      { x: 176, z: -10 },
      { x: 192, z: -22 },
      { x: 204, z: -40 },
      { x: 222, z: -58 },
    ],
    connectedCottageIds: ['golden-sunhouse'],
  },
  // Eastern rolling dirt shortcut connecting Windmill ridge to Birchcrest Cider House
  {
    id: 'orchard-ridge-shortcut',
    name: 'Birchcrest Ridge Trail',
    type: 'dirt-shortcut',
    width: 6.8,
    clearPad: 1.8,
    waypoints: [
      { x: 242, z: -88 },
      { x: 272, z: -108 },
      { x: 302, z: -134 },
      { x: 328, z: -162 },
    ],
    connectedCottageIds: ['golden-sunhouse', 'highland-orchard'],
  },
  // Whispering Riverlands cobblestone lane to Emerald Cove Courier Lodge
  {
    id: 'riverbend-lane',
    name: 'Emerald Cove Causeway',
    type: 'cobblestone',
    width: 8.2,
    clearPad: 1.8,
    waypoints: [
      { x: 28, z: 58 },
      { x: 52, z: 84 },
      { x: 78, z: 112 },
      { x: 102, z: 140 },
      { x: 120, z: 152 },
    ],
    connectedCottageIds: ['maple-depot', 'riverbend-boathouse'],
  },
  // Northern Misty Pine switchback connecting Stone Archway -> Pinecrest Chalet -> Highland Glass Conservatory
  {
    id: 'pinecrest-switchback',
    name: 'Pinecrest Alpine Switchback',
    type: 'dirt-shortcut',
    width: 7.0,
    clearPad: 2.0,
    waypoints: [
      { x: -10, z: -96 },
      { x: -34, z: -126 },
      { x: -64, z: -162 },
      { x: -72, z: -186 },
      { x: -34, z: -206 },
      { x: 4, z: -214 },
      { x: 30, z: -214 },
    ],
    connectedCottageIds: ['pinecrest-chalet', 'starlight-greenhouse'],
  },
];

// ---------------------------------------------------------------------------
// 3. Overhead Powerline Runs (Energized Drone Induction Corridors)
// ---------------------------------------------------------------------------

interface RawPowerlineRun {
  readonly id: string;
  readonly name: string;
  readonly poleHeight: number;
  readonly sag: number;
  readonly coords: readonly RoadPoint2D[];
}

const RAW_POWERLINES: readonly RawPowerlineRun[] = [
  {
    id: 'maple-valley-line',
    name: 'Maple Valley Powerline',
    poleHeight: 10.2,
    sag: 1.35,
    coords: [
      { x: 24, z: 68 },
      { x: 25, z: 32 },
      { x: 17, z: -4 },
      { x: 20, z: -44 },
      { x: 10, z: -88 },
      { x: -24, z: -128 },
      { x: -64, z: -168 },
    ],
  },
  {
    id: 'sakura-blossom-line',
    name: 'Sakura Terrace Powerline',
    poleHeight: 9.8,
    sag: 1.25,
    coords: [
      { x: -16, z: -32 },
      { x: -56, z: -28 },
      { x: -100, z: -22 },
      { x: -140, z: -12 },
    ],
  },
  {
    id: 'golden-meadow-line',
    name: 'Golden Highland Powerline',
    poleHeight: 11.8,
    sag: 1.25,
    coords: [
      { x: 150, z: -28 },
      { x: 178, z: -34 },
      { x: 204, z: -50 },
      { x: 224, z: -68 },
      { x: 256, z: -96 },
      { x: 292, z: -126 },
      { x: 326, z: -154 },
    ],
  },
];

// ---------------------------------------------------------------------------
// Cached Built Infrastructure Graph
// ---------------------------------------------------------------------------

interface BuiltDeliveryInfrastructure {
  readonly cottages: readonly DeliveryCottageSpec[];
  readonly roads: readonly DeliveryRoadSpec[];
  readonly alleys: readonly DeliveryRoadSpec[];
  readonly bumps: readonly DeliveryBumpSpec[];
  readonly powerlines: readonly DeliveryPowerlineRunSpec[];
  readonly streetlights: readonly DeliveryStreetlightSpec[];
  readonly chargeNodes: readonly InductiveChargeNode[];
  readonly routeGraph: ReadonlyMap<string, readonly DeliveryRouteEdge[]>;
}

let cachedInfra: BuiltDeliveryInfrastructure | null = null;

function buildDeliveryInfrastructure(): BuiltDeliveryInfrastructure {
  // 1. Cottages
  const cottages: DeliveryCottageSpec[] = RAW_COTTAGES.map((def) => {
    const gladeY = sampleGladeMeshSurfaceY(def.x, def.z);
    const dropX = def.x + Math.sin(def.yaw) * def.dropDistance;
    const dropZ = def.z + Math.cos(def.yaw) * def.dropDistance;
    const dropGladeY = sampleGladeMeshSurfaceY(dropX, dropZ);
    return {
      id: def.id,
      name: def.name,
      district: def.district,
      biome: def.biome,
      x: def.x,
      z: def.z,
      gladeY,
      worldY: gladeY + DELIVERY_WORLD_Y_OFFSET,
      yaw: def.yaw,
      width: def.width,
      depth: def.depth,
      stories: def.stories,
      clearRadius: def.clearRadius,
      roofStyle: def.roofStyle,
      hasSunlitGlassRoof: def.roofStyle === 'sunlit-glass',
      accentColor: def.accentColor,
      dropZone: {
        x: dropX,
        z: dropZ,
        gladeY: dropGladeY,
        worldY: dropGladeY + DELIVERY_WORLD_Y_OFFSET,
        radius: 5.5,
      },
    };
  });

  // 2. Roads & Alleys
  const roads: DeliveryRoadSpec[] = RAW_ROADS.map((def) => {
    const { samples, length } = resampleCatmullPolyline(def.waypoints, 2.2);
    return {
      id: def.id,
      name: def.name,
      type: def.type,
      width: def.width,
      clearPad: def.clearPad,
      waypoints: def.waypoints,
      samples,
      length,
      connectedCottageIds: def.connectedCottageIds,
    };
  });

  const alleys = roads.filter((r) => r.type === 'tight-alley');
  const roadById = new Map(roads.map((r) => [r.id, r]));

  // 3. Speed Bumps & Village Curbs (for Motorcycle wheelie-bounce mechanics in Task 4)
  const bumpPlacements: ReadonlyArray<{ roadId: string; fraction: number }> = [
    { roadId: 'south-depot-lane', fraction: 0.28 },
    { roadId: 'south-depot-lane', fraction: 0.74 },
    { roadId: 'north-village-loop', fraction: 0.22 },
    { roadId: 'north-village-loop', fraction: 0.68 },
    { roadId: 'maple-lantern-alley', fraction: 0.18 },
    { roadId: 'maple-lantern-alley', fraction: 0.56 },
    { roadId: 'maple-lantern-alley', fraction: 0.84 },
    { roadId: 'sakura-florist-lane', fraction: 0.48 },
    { roadId: 'golden-mill-cobble', fraction: 0.45 },
    { roadId: 'golden-alley-cut', fraction: 0.5 },
    { roadId: 'riverbend-lane', fraction: 0.62 },
  ];

  const bumps: DeliveryBumpSpec[] = [];
  for (let i = 0; i < bumpPlacements.length; i += 1) {
    const spec = bumpPlacements[i];
    const road = roadById.get(spec.roadId);
    if (!road) continue;
    const pt = samplePolylineAtFraction(road.samples, spec.fraction);
    const gladeY = sampleGladeMeshSurfaceY(pt.x, pt.z);
    if (isPointInGladeWater(pt.x, pt.z, 0.35)) continue;
    bumps.push({
      id: `bump_${spec.roadId}_${i}`,
      roadId: spec.roadId,
      x: pt.x,
      z: pt.z,
      gladeY,
      worldY: gladeY + DELIVERY_WORLD_Y_OFFSET,
      yaw: Math.atan2(pt.dx, pt.dz),
      width: road.width * 0.9,
      length: 1.35,
      height: 0.26,
    });
  }

  // 4. Overhead Powerlines (utility poles + sagging energized cables)
  const powerlines: DeliveryPowerlineRunSpec[] = RAW_POWERLINES.map((run) => {
    const poles: PowerlinePoleSpec[] = run.coords.map((pt, idx) => {
      const prev = run.coords[Math.max(0, idx - 1)];
      const next = run.coords[Math.min(run.coords.length - 1, idx + 1)];
      const dx = next.x - prev.x;
      const dz = next.z - prev.z;
      const yaw = Math.atan2(dx, dz);
      const gladeY = sampleGladeMeshSurfaceY(pt.x, pt.z);
      return {
        id: `${run.id}_pole_${idx}`,
        x: pt.x,
        z: pt.z,
        gladeY,
        worldY: gladeY + DELIVERY_WORLD_Y_OFFSET,
        height: run.poleHeight,
        yaw,
      };
    });
    return {
      id: run.id,
      name: run.name,
      poles,
      sag: run.sag,
    };
  });

  // 5. Glowing Village Streetlights along cobblestone streets & alleys
  const streetlights: DeliveryStreetlightSpec[] = [];
  const landmarks = getGladeLandmarkAnchors();

  for (const road of roads) {
    if (road.type === 'dirt-shortcut') continue;
    const spacing = road.type === 'tight-alley' ? 18 : 26;
    let accum = spacing * 0.45;
    let sideToggle = 1;
    let lampIdx = 0;

    for (let i = 1; i < road.samples.length - 1; i += 1) {
      const prev = road.samples[i - 1];
      const curr = road.samples[i];
      const segLen = Math.hypot(curr.x - prev.x, curr.z - prev.z);
      accum += segLen;
      if (accum < spacing) continue;
      accum = 0;

      const dx = (curr.x - prev.x) / (segLen || 1);
      const dz = (curr.z - prev.z) / (segLen || 1);
      // Right-hand perpendicular vector
      const rx = -dz;
      const rz = dx;
      const offset = road.width * 0.5 + 1.15;
      const lx = curr.x + rx * offset * sideToggle;
      const lz = curr.z + rz * offset * sideToggle;
      sideToggle *= -1;

      if (isPointInGladeWater(lx, lz, 1.45)) continue;
      // Avoid placing a lamppost right inside a cottage footprint or landmark
      let blocked = false;
      for (const c of cottages) {
        if (Math.hypot(lx - c.x, lz - c.z) < Math.max(c.width, c.depth) * 0.72) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        for (const lm of landmarks) {
          if (Math.hypot(lx - lm.x, lz - lm.z) < lm.clearRadius * 0.85) {
            blocked = true;
            break;
          }
        }
      }
      if (blocked) continue;

      const gladeY = sampleGladeMeshSurfaceY(lx, lz);
      // Face inward toward the road centerline
      const towardRoadYaw = Math.atan2(curr.x - lx, curr.z - lz);
      streetlights.push({
        id: `lamp_${road.id}_${lampIdx++}`,
        roadId: road.id,
        x: lx,
        z: lz,
        gladeY,
        worldY: gladeY + DELIVERY_WORLD_Y_OFFSET,
        yaw: towardRoadYaw,
        lampHeight: 4.6,
      });
    }
  }

  // 6. Unified Inductive Charge Nodes (Powerline spans + Streetlights + Sunlit Glass Roofs)
  const chargeNodes: InductiveChargeNode[] = [];

  for (const c of cottages) {
    if (!c.hasSunlitGlassRoof) continue;
    const roofHeight = c.stories === 2 ? 7.8 : 5.2;
    const gladeY = c.gladeY + roofHeight;
    chargeNodes.push({
      id: `charge_roof_${c.id}`,
      kind: 'sunlit-glass-roof',
      label: `${c.name} Solar Glass Roof`,
      x: c.x,
      gladeY,
      worldY: gladeY + DELIVERY_WORLD_Y_OFFSET,
      z: c.z,
      chargeRadius: 15.5,
      chargeRate: 1.35,
    });
  }

  for (const run of powerlines) {
    for (let i = 0; i < run.poles.length; i += 1) {
      const p = run.poles[i];
      const poleTopGladeY = p.gladeY + p.height;
      chargeNodes.push({
        id: `charge_${p.id}`,
        kind: 'powerline',
        label: `${run.name} Pylon`,
        x: p.x,
        gladeY: poleTopGladeY,
        worldY: poleTopGladeY + DELIVERY_WORLD_Y_OFFSET,
        z: p.z,
        chargeRadius: 14.0,
        chargeRate: 1.25,
      });
      if (i < run.poles.length - 1) {
        const next = run.poles[i + 1];
        const midX = (p.x + next.x) * 0.5;
        const midZ = (p.z + next.z) * 0.5;
        const midGladeY = ((p.gladeY + p.height) + (next.gladeY + next.height)) * 0.5 - run.sag;
        chargeNodes.push({
          id: `charge_${run.id}_span_${i}`,
          kind: 'powerline',
          label: `${run.name} Cable Span`,
          x: midX,
          gladeY: midGladeY,
          worldY: midGladeY + DELIVERY_WORLD_Y_OFFSET,
          z: midZ,
          chargeRadius: 14.5,
          chargeRate: 1.25,
        });
      }
    }
  }

  for (const lamp of streetlights) {
    const bulbGladeY = lamp.gladeY + lamp.lampHeight;
    chargeNodes.push({
      id: `charge_${lamp.id}`,
      kind: 'streetlight',
      label: 'Village Streetlight',
      x: lamp.x,
      gladeY: bulbGladeY,
      worldY: bulbGladeY + DELIVERY_WORLD_Y_OFFSET,
      z: lamp.z,
      chargeRadius: 10.5,
      chargeRate: 0.9,
    });
  }

  // 7. Connected Delivery Route Graph between all 10 Cottages (used by Contract Generator in Task 2)
  const rawLinks: ReadonlyArray<readonly [string, string, string]> = [
    ['maple-depot', 'bridgeview-conservatory', 'crimson-spine'],
    ['maple-depot', 'alley-tea-cottage', 'maple-lantern-alley'],
    ['maple-depot', 'riverbend-boathouse', 'riverbend-lane'],
    ['maple-depot', 'blossom-bell-inn', 'sakura-south-shortcut'],
    ['bridgeview-conservatory', 'alley-tea-cottage', 'north-village-loop'],
    ['bridgeview-conservatory', 'sakura-florist', 'sakura-florist-lane'],
    ['bridgeview-conservatory', 'pinecrest-chalet', 'pinecrest-switchback'],
    ['alley-tea-cottage', 'golden-sunhouse', 'golden-mill-cobble'],
    ['alley-tea-cottage', 'starlight-greenhouse', 'pinecrest-switchback'],
    ['sakura-florist', 'blossom-bell-inn', 'sakura-south-shortcut'],
    ['sakura-florist', 'pinecrest-chalet', 'pinecrest-switchback'],
    ['golden-sunhouse', 'highland-orchard', 'orchard-ridge-shortcut'],
    ['golden-sunhouse', 'riverbend-boathouse', 'riverbend-lane'],
    ['golden-sunhouse', 'starlight-greenhouse', 'golden-mill-cobble'],
    ['pinecrest-chalet', 'starlight-greenhouse', 'pinecrest-switchback'],
  ];

  const cottageMap = new Map(cottages.map((c) => [c.id, c]));
  const adj = new Map<string, DeliveryRouteEdge[]>();
  for (const c of cottages) adj.set(c.id, []);

  for (const [aId, bId, viaRoadId] of rawLinks) {
    const a = cottageMap.get(aId);
    const b = cottageMap.get(bId);
    if (!a || !b) continue;
    const distance = Math.hypot(b.x - a.x, b.z - a.z);
    adj.get(aId)!.push({ fromId: aId, toId: bId, distance, viaRoadId });
    adj.get(bId)!.push({ fromId: bId, toId: aId, distance, viaRoadId });
  }

  return {
    cottages,
    roads,
    alleys,
    bumps,
    powerlines,
    streetlights,
    chargeNodes,
    routeGraph: adj,
  };
}

function getInfra(): BuiltDeliveryInfrastructure {
  if (!cachedInfra) {
    cachedInfra = buildDeliveryInfrastructure();
  }
  return cachedInfra;
}

// ---------------------------------------------------------------------------
// Public Spatial Query API
// ---------------------------------------------------------------------------

export function getDeliveryCottages(): readonly DeliveryCottageSpec[] {
  return getInfra().cottages;
}

export function getDeliveryCottageById(id: string): DeliveryCottageSpec | undefined {
  return getInfra().cottages.find((c) => c.id === id);
}

export function getDeliveryRoads(): readonly DeliveryRoadSpec[] {
  return getInfra().roads;
}

export function getDeliveryAlleys(): readonly DeliveryRoadSpec[] {
  return getInfra().alleys;
}

export function getDeliveryBumps(): readonly DeliveryBumpSpec[] {
  return getInfra().bumps;
}

export function getDeliveryPowerlines(): readonly DeliveryPowerlineRunSpec[] {
  return getInfra().powerlines;
}

export function getDeliveryStreetlights(): readonly DeliveryStreetlightSpec[] {
  return getInfra().streetlights;
}

export function getDeliveryChargeNodes(): readonly InductiveChargeNode[] {
  return getInfra().chargeNodes;
}

export function getDeliveryRouteGraph(): ReadonlyMap<string, readonly DeliveryRouteEdge[]> {
  return getInfra().routeGraph;
}

/**
 * Returns the distance from `(x, z)` to the nearest delivery road/alley centerline.
 */
export function getDistanceToDeliveryRoad(x: number, z: number): DeliveryRoadHit {
  const { roads } = getInfra();
  let bestDistSq = Infinity;
  let bestRoad: DeliveryRoadSpec | null = null;

  for (let r = 0; r < roads.length; r += 1) {
    const road = roads[r];
    const pts = road.samples;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const dSq = pointToSegmentDistSq2D(x, z, pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestRoad = road;
      }
    }
  }

  return {
    dist: Math.sqrt(bestDistSq),
    roadId: bestRoad?.id ?? null,
    roadType: bestRoad?.type ?? null,
    halfWidth: bestRoad ? bestRoad.width * 0.5 : 0,
  };
}

export type DeliverySurfaceKind =
  | 'cobblestone'
  | 'tight-alley'
  | 'dirt-shortcut'
  | 'glade-trail'
  | 'offroad';

export interface DeliveryRoadSurfaceSample {
  readonly onRoad: boolean;
  readonly surfaceKind: DeliverySurfaceKind;
  readonly roadId: string | null;
  readonly distFromCenter: number;
  readonly halfWidth: number;
}

/**
 * Classifies whether `(x, z)` sits on a paved cobblestone road, tight village alley,
 * dirt shortcut, main Glade valley trail, cottage courtyard apron, or open off-road terrain.
 */
export function queryDeliveryRoadSurface(x: number, z: number): DeliveryRoadSurfaceSample {
  const hit = getDistanceToDeliveryRoad(x, z);
  // Crisp 0.22m shoulder tolerance matching visual road edge so stepping onto grass triggers Off-Road right away
  if (hit.roadType && hit.dist <= hit.halfWidth + 0.22) {
    return {
      onRoad: true,
      surfaceKind: hit.roadType,
      roadId: hit.roadId,
      distFromCenter: hit.dist,
      halfWidth: hit.halfWidth,
    };
  }

  // Check main Glade Spine & Branch Trails
  const gladeTrailDist = getGladeTrailDistance(x, z);
  if (gladeTrailDist <= GLADE_TRAIL_HALF_WIDTH + 0.25) {
    return {
      onRoad: true,
      surfaceKind: 'glade-trail',
      roadId: 'glade-main-trail',
      distFromCenter: gladeTrailDist,
      halfWidth: GLADE_TRAIL_HALF_WIDTH,
    };
  }

  // Cottage paved drop-off aprons count as smooth cobblestone courtyards (tight to visual pad)
  const { cottages } = getInfra();
  for (let i = 0; i < cottages.length; i += 1) {
    const dz = cottages[i].dropZone;
    const d = Math.hypot(x - dz.x, z - dz.z);
    if (d <= dz.radius + 0.35) {
      return {
        onRoad: true,
        surfaceKind: 'cobblestone',
        roadId: `apron_${cottages[i].id}`,
        distFromCenter: d,
        halfWidth: dz.radius + 0.35,
      };
    }
  }

  return {
    onRoad: false,
    surfaceKind: 'offroad',
    roadId: null,
    distFromCenter: Math.min(hit.dist, gladeTrailDist),
    halfWidth: 0,
  };
}

/**
 * Returns true if `(x, z)` falls inside any delivery cottage courtyard, drop-off pad,
 * cobblestone road, dirt shortcut, tight alley, utility pole pad, or streetlight pad.
 * Used by `gladeLevel.ts` to keep trees, boulders, and bushes from clipping into houses or roads.
 */
export function isPointInDeliveryClearZone(x: number, z: number, extraPad = 0): boolean {
  const { cottages, roads, powerlines, streetlights } = getInfra();

  for (let i = 0; i < cottages.length; i += 1) {
    const c = cottages[i];
    const rC = c.clearRadius + extraPad;
    const dx = x - c.x;
    const dz = z - c.z;
    if (dx * dx + dz * dz < rC * rC) return true;

    const rDrop = c.dropZone.radius + 1.5 + extraPad;
    const ddx = x - c.dropZone.x;
    const ddz = z - c.dropZone.z;
    if (ddx * ddx + ddz * ddz < rDrop * rDrop) return true;
  }

  for (let r = 0; r < roads.length; r += 1) {
    const road = roads[r];
    const clearHalf = road.width * 0.5 + road.clearPad + extraPad;
    const clearHalfSq = clearHalf * clearHalf;
    const pts = road.samples;
    for (let i = 0; i < pts.length - 1; i += 1) {
      if (pointToSegmentDistSq2D(x, z, pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z) < clearHalfSq) {
        return true;
      }
    }
  }

  const polePad = 2.6 + Math.max(0, extraPad * 0.5);
  const polePadSq = polePad * polePad;
  for (let r = 0; r < powerlines.length; r += 1) {
    const poles = powerlines[r].poles;
    for (let i = 0; i < poles.length; i += 1) {
      const dx = x - poles[i].x;
      const dz = z - poles[i].z;
      if (dx * dx + dz * dz < polePadSq) return true;
    }
  }

  const lampPad = 1.6 + Math.max(0, extraPad * 0.35);
  const lampPadSq = lampPad * lampPad;
  for (let i = 0; i < streetlights.length; i += 1) {
    const dx = x - streetlights[i].x;
    const dz = z - streetlights[i].z;
    if (dx * dx + dz * dz < lampPadSq) return true;
  }

  return false;
}

/**
 * Finds the nearest energized inductive charge node (`powerline`, `streetlight`,
 * or `sunlit-glass-roof`) in **Fuyukaze world coordinates** (`water = 0`) within
 * that node's capture radius (or `maxRangeOverride`).
 */
export function findNearestChargeNode(
  worldX: number,
  worldY: number,
  worldZ: number,
  maxRangeOverride?: number,
): { node: InductiveChargeNode; distance: number } | null {
  const { chargeNodes } = getInfra();
  let bestNode: InductiveChargeNode | null = null;
  let bestDistSq = Infinity;

  for (let i = 0; i < chargeNodes.length; i += 1) {
    const node = chargeNodes[i];
    const limit = maxRangeOverride ?? node.chargeRadius;
    const dx = worldX - node.x;
    const dy = worldY - node.worldY;
    const dz = worldZ - node.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq <= limit * limit && distSq < bestDistSq) {
      bestDistSq = distSq;
      bestNode = node;
    }
  }

  return bestNode ? { node: bestNode, distance: Math.sqrt(bestDistSq) } : null;
}

/**
 * Computes the shortest cottage-to-cottage path across the connected delivery graph
 * using Dijkstra's algorithm. Returns an ordered array of cottage IDs (or `null` if unreachable).
 */
export function findShortestCottagePath(
  fromId: string,
  toId: string,
): { path: string[]; totalDistance: number } | null {
  const graph = getInfra().routeGraph;
  if (!graph.has(fromId) || !graph.has(toId)) return null;
  if (fromId === toId) return { path: [fromId], totalDistance: 0 };

  const dist = new Map<string, number>();
  const prev = new Map<string, string>();
  const unvisited = new Set<string>(graph.keys());

  for (const id of unvisited) dist.set(id, Infinity);
  dist.set(fromId, 0);

  while (unvisited.size > 0) {
    let curr: string | null = null;
    let best = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id)!;
      if (d < best) {
        best = d;
        curr = id;
      }
    }
    if (curr === null || !Number.isFinite(best)) break;
    if (curr === toId) break;
    unvisited.delete(curr);

    const edges = graph.get(curr) ?? [];
    for (const edge of edges) {
      if (!unvisited.has(edge.toId)) continue;
      const alt = best + edge.distance;
      if (alt < (dist.get(edge.toId) ?? Infinity)) {
        dist.set(edge.toId, alt);
        prev.set(edge.toId, curr);
      }
    }
  }

  const finalDist = dist.get(toId) ?? Infinity;
  if (!Number.isFinite(finalDist)) return null;

  const path: string[] = [];
  let cursor: string | undefined = toId;
  while (cursor !== undefined) {
    path.unshift(cursor);
    cursor = prev.get(cursor);
  }
  return { path, totalDistance: finalDist };
}
