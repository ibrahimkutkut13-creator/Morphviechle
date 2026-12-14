import {
  DELIVERY_WORLD_Y_OFFSET,
  findNearestChargeNode,
  getDeliveryCottages,
  getDeliveryRoads,
  sampleGladeMeshSurfaceY,
  type InductiveChargeNodeKind,
} from '../world/deliveryInfrastructure';
import type { CourierVehicleId } from './deliveryMode';

// ---------------------------------------------------------------------------
// Skyline Courier — Task 5 Pure Aerial Physics
//  1. Plane & Spirit Bird: Low-Altitude Ground-Effect Speed Bonus (+28% low),
//     enforced AGL altitude ceiling (44m max, soft pushback from 39m), and
//     altitude-tiered obstacles (low sky-arches, mid lantern balloons, high storm buoys).
//  2. Drone: Active Battery Drain (limp-crawl 0.52x at 0%, never crashes/kills)
//     + Inductive Wireless Charging from overhead powerlines, village streetlights,
//     and sunlit glass cottage rooftops.
// ---------------------------------------------------------------------------

export const AERIAL_LOW_BAND_MAX_AGL = 14;
export const AERIAL_MID_BAND_MAX_AGL = 30;
export const AERIAL_SOFT_CEILING_AGL = 39;
export const AERIAL_HARD_CEILING_AGL = 44;

export const DRONE_BASE_DRAIN_PER_SEC = 6.2;
export const DRONE_BOOST_DRAIN_PER_SEC = 3.8;
export const DRONE_LIMP_SPEED_SCALE = 0.66;
export const DRONE_INDUCTION_SPEED_BONUS = 1.12;
export const DRONE_BASE_CHARGE_PER_SEC = 24;

export const PLANE_FUEL_BASE_DRAIN_PER_SEC = 5.4;
export const PLANE_FUEL_GROUND_EFFECT_DRAIN_PER_SEC = 2.4;
export const PLANE_FUEL_BOOST_DRAIN_PER_SEC = 4.0;
export const PLANE_RESERVE_GLIDE_SPEED_SCALE = 0.68;
export const PLANE_REFUEL_SURGE_SPEED_SCALE = 1.16;
export const SKY_FUEL_REFILL_AMOUNT = 48;

export const WATER_VEHICLE_AIR_SPEED_SCALE = 0.78;
export const WATER_VEHICLE_WATER_SPEED_SCALE = 1.18;

export type AltitudeBand = 'low' | 'mid' | 'high';
export type AerialObstacleKind = 'sky-arch' | 'lantern-balloon' | 'storm-buoy';

export interface AerialObstacleSpec {
  readonly id: string;
  readonly kind: AerialObstacleKind;
  readonly band: AltitudeBand;
  readonly x: number;
  /** Fuyukaze world Y (water = 0). */
  readonly y: number;
  readonly z: number;
  /** Effective collision radius around obstacle hazard core (meters). */
  readonly radius: number;
  /** Arch clearance height for sky-arches (fly smoothly underneath for 0 damage!). */
  readonly underpassClearanceY: number;
  readonly yaw: number;
  readonly phase: number;
  readonly label: string;
}

export interface PlaneAltitudeResult {
  readonly agl: number;
  readonly band: AltitudeBand;
  readonly bandLabel: string;
  /** 0..1 normalized ground-effect strength (1 at <= 4m AGL, 0 at >= 14m AGL). */
  readonly groundEffectFactor: number;
  /** Speed multiplier (1.00 .. 1.28 low, 1.00 mid, 0.94..1.00 high). */
  readonly speedMultiplier: number;
  /** Downward vertical velocity nudge when entering soft/hard ceiling (m/s). */
  readonly ceilingPushDown: number;
  /** Clamped world Y respecting hard ceiling above terrain/water. */
  readonly clampedWorldY: number;
  /** Whether the vehicle is actively pressing against the altitude ceiling. */
  readonly atCeiling: boolean;
}

export interface AerialCollisionResult {
  readonly hit: boolean;
  readonly obstacleId: string | null;
  readonly obstacleKind: AerialObstacleKind | null;
  readonly band: AltitudeBand | null;
  readonly pushX: number;
  readonly pushY: number;
  readonly pushZ: number;
  readonly damage: number;
  readonly label: string;
}

export interface DroneChargeAnchor {
  readonly id: string;
  readonly kind: InductiveChargeNodeKind;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly distance: number;
}

export interface DroneBatteryState {
  battery: number; // 0..100
  isLimpMode: boolean;
  isCharging: boolean;
  chargeSourceKind: InductiveChargeNodeKind | null;
  chargeSourceLabel: string;
  chargeAnchor: DroneChargeAnchor | null;
  chargeRatePerSec: number;
  speedMultiplier: number;
  /** Continuous timer tracking active arc lock for sound/VFX cadence. */
  arcTime: number;
}

export interface PlaneFuelState {
  fuel: number; // 0..100
  isReserveGlide: boolean;
  /** Speed multiplier from fuel state (0.64 reserve glide, 1.0 normal, 1.16 brief refuel surge). */
  fuelSpeedMultiplier: number;
  /** Short celebration surge timer after scooping a Sky Fuel canister on the map. */
  refuelSurgeTimer: number;
  fuelStatusLabel: string;
}

export function isPlaneOrBirdVehicle(vehicleId: CourierVehicleId): boolean {
  return (
    vehicleId === 'plane' ||
    vehicleId === 'classic-plane' ||
    vehicleId === 'watercraft' ||
    vehicleId === 'bird'
  );
}

export function isWaterSpecialistVehicle(vehicleId: CourierVehicleId): boolean {
  return vehicleId === 'watercraft' || vehicleId === 'bird';
}

export function createInitialPlaneFuelState(): PlaneFuelState {
  return {
    fuel: 100,
    isReserveGlide: false,
    fuelSpeedMultiplier: 1.0,
    refuelSurgeTimer: 0,
    fuelStatusLabel: 'Full Fuel',
  };
}

export function createInitialDroneBatteryState(): DroneBatteryState {
  return {
    battery: 100,
    isLimpMode: false,
    isCharging: false,
    chargeSourceKind: null,
    chargeSourceLabel: '',
    chargeAnchor: null,
    chargeRatePerSec: 0,
    speedMultiplier: 1.0,
    arcTime: 0,
  };
}

/**
 * Computes Ground-Effect speed bonus, altitude band, and altitude ceiling clamping
 * shared identically by both **Plane** and **Spirit Bird**.
 */
export function evaluatePlaneAndBirdAltitude(
  worldY: number,
  surfaceWorldY: number,
  hasFuel = true,
): PlaneAltitudeResult {
  const safeFloor = Math.max(0, surfaceWorldY);
  const rawAgl = Math.max(0, worldY - safeFloor);
  const clampedAgl = Math.min(AERIAL_HARD_CEILING_AGL, rawAgl);
  const clampedWorldY = safeFloor + clampedAgl;
  const atCeiling = rawAgl >= AERIAL_SOFT_CEILING_AGL;

  let band: AltitudeBand;
  let bandLabel: string;
  let groundEffectFactor = 0;
  let speedMultiplier = 1.0;

  if (clampedAgl <= AERIAL_LOW_BAND_MAX_AGL) {
    band = 'low';
    // Max +28% speed bonus skimming at <= 4.5m AGL, smoothly tapering to +0% at 14m AGL
    groundEffectFactor = hasFuel
      ? Math.max(
          0,
          Math.min(1, (AERIAL_LOW_BAND_MAX_AGL - clampedAgl) / (AERIAL_LOW_BAND_MAX_AGL - 4.5)),
        )
      : 0;
    speedMultiplier = hasFuel ? 1.0 + groundEffectFactor * 0.28 : PLANE_RESERVE_GLIDE_SPEED_SCALE;
    const bonusPct = Math.round(groundEffectFactor * 28);
    bandLabel = !hasFuel
      ? '0% Fuel · Reserve Glide'
      : bonusPct >= 4
        ? `Low Skim · +${bonusPct}% Speed`
        : 'Low Band · Ground Effect';
  } else if (clampedAgl <= AERIAL_MID_BAND_MAX_AGL) {
    band = 'mid';
    const midFrac =
      (clampedAgl - AERIAL_LOW_BAND_MAX_AGL) /
      (AERIAL_MID_BAND_MAX_AGL - AERIAL_LOW_BAND_MAX_AGL);
    speedMultiplier = hasFuel ? 1.0 - midFrac * 0.03 : PLANE_RESERVE_GLIDE_SPEED_SCALE;
    bandLabel = hasFuel ? 'Mid Cruise · Wind & Balloons' : '0% Fuel · Reserve Glide';
  } else {
    band = 'high';
    const highFrac =
      (clampedAgl - AERIAL_MID_BAND_MAX_AGL) /
      (AERIAL_HARD_CEILING_AGL - AERIAL_MID_BAND_MAX_AGL);
    speedMultiplier = hasFuel ? 0.97 - highFrac * 0.06 : PLANE_RESERVE_GLIDE_SPEED_SCALE;
    bandLabel = !hasFuel
      ? '0% Fuel · Reserve Glide'
      : atCeiling
        ? 'Ceiling Limit · Storm Turbulence'
        : 'High Band · Storm Buoys';
  }

  let ceilingPushDown = 0;
  if (rawAgl > AERIAL_SOFT_CEILING_AGL) {
    const overFrac = Math.min(
      1,
      (rawAgl - AERIAL_SOFT_CEILING_AGL) /
        (AERIAL_HARD_CEILING_AGL - AERIAL_SOFT_CEILING_AGL),
    );
    ceilingPushDown = 6.5 + overFrac * 18.0;
  }

  return {
    agl: clampedAgl,
    band,
    bandLabel,
    groundEffectFactor,
    speedMultiplier,
    ceilingPushDown,
    clampedWorldY,
    atCeiling,
  };
}

/**
 * Steps Plane & Spirit Bird Aviation Fuel consumption.
 * Flying fast (Ground-Effect skim or boost) burns fuel quicker; reaching 0% never kills
 * or crashes—it drops smoothly into non-lethal Reserve Glide (0.64x) until you scoop
 * a Sky Fuel Canister or Nitro Cell across the map.
 */
export function stepPlaneFuel(
  state: PlaneFuelState,
  dt: number,
  groundEffectFactor: number,
  isBoosting: boolean,
  efficiencyScale = 1.0,
): PlaneFuelState {
  if (dt <= 0) return state;

  const effDiv = Math.max(0.85, efficiencyScale);
  const burnRate =
    (PLANE_FUEL_BASE_DRAIN_PER_SEC +
      Math.max(0, Math.min(1, groundEffectFactor)) * PLANE_FUEL_GROUND_EFFECT_DRAIN_PER_SEC +
      (isBoosting ? PLANE_FUEL_BOOST_DRAIN_PER_SEC : 0)) /
    effDiv;

  state.fuel = Math.max(0, state.fuel - burnRate * dt);
  state.refuelSurgeTimer = Math.max(0, state.refuelSurgeTimer - dt);
  state.isReserveGlide = state.fuel <= 0.5;

  if (state.isReserveGlide) {
    state.fuelSpeedMultiplier = PLANE_RESERVE_GLIDE_SPEED_SCALE;
    state.fuelStatusLabel = '0% Fuel · Find Sky Fuel';
  } else if (state.refuelSurgeTimer > 0) {
    state.fuelSpeedMultiplier = PLANE_REFUEL_SURGE_SPEED_SCALE;
    state.fuelStatusLabel = 'Fuel Surge · +16%';
  } else if (state.fuel < 22) {
    state.fuelSpeedMultiplier = 0.88 + (state.fuel / 22) * 0.12;
    state.fuelStatusLabel = 'Low Fuel · Grab Sky Canister';
  } else {
    state.fuelSpeedMultiplier = 1.0;
    state.fuelStatusLabel = 'Aviation Fuel';
  }

  return state;
}

export function refillPlaneFuel(
  state: PlaneFuelState,
  amount = SKY_FUEL_REFILL_AMOUNT,
  surgeDurationSec = 2.4,
): PlaneFuelState {
  state.fuel = Math.min(100, state.fuel + Math.max(0, amount));
  state.isReserveGlide = state.fuel <= 0.5;
  state.refuelSurgeTimer = Math.max(state.refuelSurgeTimer, surgeDurationSec);
  state.fuelSpeedMultiplier = PLANE_REFUEL_SURGE_SPEED_SCALE;
  state.fuelStatusLabel = 'Fuel Surge · +16%';
  return state;
}

/**
 * Steps the Drone's active battery drain and inductive wireless charging from nearby
 * overhead powerlines, village streetlights, and sunlit glass cottage rooftops.
 * Reaching 0% NEVER kills or crashes the Drone—it smoothly enters Limp-Crawl (0.52× speed).
 */
export function stepDroneBatteryAndInduction(
  state: DroneBatteryState,
  worldX: number,
  worldY: number,
  worldZ: number,
  dt: number,
  isBoosting: boolean,
  efficiencyScale = 1.0,
): DroneBatteryState {
  if (dt <= 0) return state;

  const nearest = findNearestChargeNode(worldX, worldY, worldZ);
  let nextBattery = state.battery;
  let isCharging = false;
  let chargeSourceKind: InductiveChargeNodeKind | null = null;
  let chargeSourceLabel = '';
  let chargeAnchor: DroneChargeAnchor | null = null;
  let chargeRatePerSec = 0;

  if (nearest) {
    isCharging = true;
    chargeSourceKind = nearest.node.kind;
    chargeSourceLabel =
      nearest.node.kind === 'sunlit-glass-roof'
        ? 'Sunlit Glass Roof'
        : nearest.node.kind === 'powerline'
          ? 'Powerline Span'
          : 'Village Streetlight';
    chargeAnchor = {
      id: nearest.node.id,
      kind: nearest.node.kind,
      label: nearest.node.label,
      x: nearest.node.x,
      y: nearest.node.worldY,
      z: nearest.node.z,
      distance: nearest.distance,
    };
    // Closer proximity delivers slightly stronger inductive transfer
    const proximityBoost = 0.85 + 0.35 * (1 - Math.min(1, nearest.distance / nearest.node.chargeRadius));
    chargeRatePerSec = DRONE_BASE_CHARGE_PER_SEC * nearest.node.chargeRate * proximityBoost;
    nextBattery = Math.min(100, nextBattery + chargeRatePerSec * dt);
  } else {
    const effDiv = Math.max(0.85, efficiencyScale);
    const drain =
      (DRONE_BASE_DRAIN_PER_SEC + (isBoosting ? DRONE_BOOST_DRAIN_PER_SEC : 0)) / effDiv;
    nextBattery = Math.max(0, nextBattery - drain * dt);
  }

  const isLimpMode = nextBattery <= 0.5 && !isCharging;
  const lowWarningSlow =
    !isLimpMode && !isCharging && nextBattery < 14
      ? 0.84 + (nextBattery / 14) * 0.16
      : 1.0;

  const speedMultiplier = isCharging
    ? DRONE_INDUCTION_SPEED_BONUS
    : isLimpMode
      ? DRONE_LIMP_SPEED_SCALE
      : lowWarningSlow;

  state.battery = nextBattery;
  state.isLimpMode = isLimpMode;
  state.isCharging = isCharging;
  state.chargeSourceKind = chargeSourceKind;
  state.chargeSourceLabel = chargeSourceLabel;
  state.chargeAnchor = chargeAnchor;
  state.chargeRatePerSec = chargeRatePerSec;
  state.speedMultiplier = speedMultiplier;
  state.arcTime = isCharging ? state.arcTime + dt : 0;

  return state;
}

// ---------------------------------------------------------------------------
// Deterministic Altitude-Tiered Obstacle Course (Low / Mid / High)
// ---------------------------------------------------------------------------

let cachedAerialObstacles: readonly AerialObstacleSpec[] | null = null;

function isNearAnyCottagePad(x: number, z: number, minPadDist: number): boolean {
  const cottages = getDeliveryCottages();
  const minSq = minPadDist * minPadDist;
  for (let i = 0; i < cottages.length; i += 1) {
    const c = cottages[i];
    const d1 = (x - c.x) * (x - c.x) + (z - c.z) * (z - c.z);
    const d2 =
      (x - c.dropZone.x) * (x - c.dropZone.x) + (z - c.dropZone.z) * (z - c.dropZone.z);
    if (d1 < minSq || d2 < minSq) return true;
  }
  return false;
}

/**
 * Generates and caches 32 altitude-tiered aerial obstacles distributed along the
 * Autumn Glade delivery corridors:
 * - Low Band (AGL 8–12m): 12 Timber Sky-Arches (beam hazard at top; open underpass!)
 * - Mid Band (AGL 18–26m): 10 Floating Lantern Hot-Air Balloons
 * - High Band (AGL 33–41m): 10 Storm Buoys guarding the upper altitude ceiling
 */
export function getAerialObstacles(): readonly AerialObstacleSpec[] {
  if (cachedAerialObstacles) return cachedAerialObstacles;

  const obstacles: AerialObstacleSpec[] = [];
  const roads = getDeliveryRoads();

  // 1. Low-Band Timber Sky-Arches spanning main cobblestone/dirt road segments
  let archCount = 0;
  for (let r = 0; r < roads.length && archCount < 12; r += 1) {
    const road = roads[r];
    if (road.type === 'tight-alley' || road.samples.length < 6) continue;
    const step = Math.max(4, Math.floor(road.samples.length / 4));
    for (let i = 2; i < road.samples.length - 2 && archCount < 12; i += step) {
      const pt = road.samples[i];
      const next = road.samples[i + 1];
      if (isNearAnyCottagePad(pt.x, pt.z, 24)) continue;
      // Avoid clustering arches too close together
      let tooClose = false;
      for (let k = 0; k < obstacles.length; k += 1) {
        const o = obstacles[k];
        if (Math.hypot(o.x - pt.x, o.z - pt.z) < 48) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const groundY = Math.max(0, sampleGladeMeshSurfaceY(pt.x, pt.z) + DELIVERY_WORLD_Y_OFFSET);
      const beamAgl = 9.5 + (archCount % 3) * 1.4;
      const yaw = Math.atan2(next.x - pt.x, next.z - pt.z);
      obstacles.push({
        id: `sky-arch-${archCount}`,
        kind: 'sky-arch',
        band: 'low',
        x: pt.x,
        y: groundY + beamAgl,
        z: pt.z,
        radius: 3.1,
        underpassClearanceY: groundY + beamAgl - 3.0,
        yaw,
        phase: archCount * 0.7,
        label: 'Timber Sky-Arch',
      });
      archCount += 1;
    }
  }

  // 2. Mid-Band Floating Lantern Hot-Air Balloons (AGL 18..26m)
  const midCoords: ReadonlyArray<readonly [number, number, number]> = [
    [-125, 115, 20],
    [-65, 55, 23],
    [18, 95, 19],
    [95, 112, 22],
    [168, 45, 25],
    [135, -62, 21],
    [42, -98, 24],
    [-58, -118, 20],
    [-162, -55, 23],
    [-142, 35, 26],
  ];
  for (let i = 0; i < midCoords.length; i += 1) {
    const [bx, bz, agl] = midCoords[i];
    const groundY = Math.max(0, sampleGladeMeshSurfaceY(bx, bz) + DELIVERY_WORLD_Y_OFFSET);
    obstacles.push({
      id: `lantern-balloon-${i}`,
      kind: 'lantern-balloon',
      band: 'mid',
      x: bx,
      y: groundY + agl,
      z: bz,
      radius: 4.8,
      underpassClearanceY: -999,
      yaw: (i * 0.9) % (Math.PI * 2),
      phase: i * 1.15,
      label: 'Lantern Balloon',
    });
  }

  // 3. High-Band Storm Buoys near the 33..41m AGL ceiling
  const highCoords: ReadonlyArray<readonly [number, number, number]> = [
    [-150, 90, 35],
    [-35, 130, 38],
    [68, 128, 36],
    [175, 10, 39],
    [118, -112, 35],
    [12, -135, 37],
    [-98, -95, 40],
    [-178, -8, 36],
    [8, 12, 38],
    [76, -24, 35],
  ];
  for (let i = 0; i < highCoords.length; i += 1) {
    const [sx, sz, agl] = highCoords[i];
    const groundY = Math.max(0, sampleGladeMeshSurfaceY(sx, sz) + DELIVERY_WORLD_Y_OFFSET);
    obstacles.push({
      id: `storm-buoy-${i}`,
      kind: 'storm-buoy',
      band: 'high',
      x: sx,
      y: groundY + agl,
      z: sz,
      radius: 5.4,
      underpassClearanceY: -999,
      yaw: (i * 1.3) % (Math.PI * 2),
      phase: i * 0.85,
      label: 'Storm Buoy',
    });
  }

  cachedAerialObstacles = obstacles;
  return obstacles;
}

/**
 * Checks non-lethal 3D collisions against altitude-tiered aerial obstacles.
 * Respects bobbing motion and sky-arch underpass clearance so skillful low flyers
 * can zip safely right underneath arches!
 */
export function resolveAerialObstacleCollisions(
  worldX: number,
  worldY: number,
  worldZ: number,
  vehicleRadius: number,
  elapsed: number,
): AerialCollisionResult {
  const obstacles = getAerialObstacles();

  for (let i = 0; i < obstacles.length; i += 1) {
    const o = obstacles[i];
    const bobY =
      o.kind === 'lantern-balloon'
        ? Math.sin(elapsed * 0.95 + o.phase) * 1.35
        : o.kind === 'storm-buoy'
          ? Math.cos(elapsed * 1.45 + o.phase) * 0.85
          : 0;
    const cy = o.y + bobY;

    // Sky-arches have a clear underpass below their timber crossbeam!
    if (o.kind === 'sky-arch' && worldY < o.underpassClearanceY) {
      continue;
    }

    const dx = worldX - o.x;
    const dy = worldY - cy;
    const dz = worldZ - o.z;
    const hitDist = o.radius + vehicleRadius;
    const distSq = dx * dx + dy * dy + dz * dz;

    if (distSq < hitDist * hitDist) {
      const dist = Math.sqrt(distSq);
      const nx = dist > 0.001 ? dx / dist : 1;
      const ny = dist > 0.001 ? dy / dist : 0.4;
      const nz = dist > 0.001 ? dz / dist : 0;
      const overlap = hitDist - dist + 0.6;
      const damage = o.band === 'high' ? 13 : o.band === 'mid' ? 11 : 10;

      return {
        hit: true,
        obstacleId: o.id,
        obstacleKind: o.kind,
        band: o.band,
        pushX: nx * overlap,
        pushY: ny * overlap * 0.7,
        pushZ: nz * overlap,
        damage,
        label: o.label,
      };
    }
  }

  return {
    hit: false,
    obstacleId: null,
    obstacleKind: null,
    band: null,
    pushX: 0,
    pushY: 0,
    pushZ: 0,
    damage: 0,
    label: '',
  };
}
