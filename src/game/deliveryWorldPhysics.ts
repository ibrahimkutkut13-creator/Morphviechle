import type { CourierVehicleId } from './deliveryMode';
import {
  type DeliveryRoadSpec,
  type DeliverySurfaceKind,
  getDeliveryBumps,
  getDeliveryCottages,
  getDeliveryRoads,
} from '../world/deliveryInfrastructure';
import { generateGladePlacements } from '../world/gladeLevel';

// ---------------------------------------------------------------------------
// Skyline Courier — Task 4 World Physics, Collisions, Surface Rules,
// Moving Traffic, Motorcycle Near-Misses & Park-to-Deliver State Machine.
// Pure deterministic TypeScript module (zero Three.js / DOM dependencies).
// ---------------------------------------------------------------------------

export interface SurfaceModifierResult {
  readonly onRoad: boolean;
  readonly surfaceKind: DeliverySurfaceKind;
  readonly speedScale: number;
  readonly accelScale: number;
  readonly dragScale: number;
  readonly damageMultiplier: number;
  readonly surfaceLabel: string;
}

/**
 * Computes road vs off-road speed, acceleration, drag, and cargo impact damage multipliers.
 * - Road vehicles (Car, Motorcycle): fast on paved roads (+20–24%) and noticeably slower off-road (0.72–0.74× speed) so off-roaders stay faster on rough land without feeling stuck.
 * - Off-Road vehicles (Rally Car, Hoverboard): smooth & steady on rough terrain (0.96–1.00×), while clearly slower than Road specialists on paved streets.
 * - Aerial & Water vehicles are handled by their dedicated airspace/hydrodynamics modifiers.
 */
export function computeSurfaceModifiers(
  vehicleId: CourierVehicleId,
  surfaceKind: DeliverySurfaceKind,
  isWheelie = false,
): SurfaceModifierResult {
  if (
    vehicleId === 'drone' ||
    vehicleId === 'plane' ||
    vehicleId === 'classic-plane' ||
    vehicleId === 'watercraft' ||
    vehicleId === 'bird'
  ) {
    return {
      onRoad: true,
      surfaceKind,
      speedScale: 1.0,
      accelScale: 1.0,
      dragScale: 1.0,
      damageMultiplier: 1.0,
      surfaceLabel: 'Airspace',
    };
  }

  if (vehicleId === 'car') {
    if (surfaceKind === 'cobblestone') {
      return {
        onRoad: true,
        surfaceKind,
        speedScale: 1.24,
        accelScale: 1.18,
        dragScale: 0.88,
        damageMultiplier: 1.0,
        surfaceLabel: 'Paved Road · +24%',
      };
    }
    if (surfaceKind === 'tight-alley') {
      return {
        onRoad: true,
        surfaceKind,
        speedScale: 1.08,
        accelScale: 1.04,
        dragScale: 0.98,
        damageMultiplier: 1.08,
        surfaceLabel: 'Tight Alley · +8%',
      };
    }
    if (surfaceKind === 'dirt-shortcut' || surfaceKind === 'glade-trail') {
      return {
        onRoad: true,
        surfaceKind,
        speedScale: 0.9,
        accelScale: 0.9,
        dragScale: 1.12,
        damageMultiplier: 1.2,
        surfaceLabel: 'Dirt Track · -10%',
      };
    }
    return {
      onRoad: false,
      surfaceKind: 'offroad',
      speedScale: 0.72,
      accelScale: 0.78,
      dragScale: 1.24,
      damageMultiplier: 1.55,
      surfaceLabel: 'Off-Road · Heavy (-28%)',
    };
  }

  if (vehicleId === 'motorcycle') {
    if (surfaceKind === 'tight-alley') {
      return {
        onRoad: true,
        surfaceKind,
        speedScale: 1.24,
        accelScale: 1.2,
        dragScale: 0.88,
        damageMultiplier: isWheelie ? 0.85 : 0.95,
        surfaceLabel: 'Alley Express · +24%',
      };
    }
    if (surfaceKind === 'cobblestone') {
      return {
        onRoad: true,
        surfaceKind,
        speedScale: 1.2,
        accelScale: 1.16,
        dragScale: 0.9,
        damageMultiplier: isWheelie ? 0.88 : 1.0,
        surfaceLabel: 'Paved Road · +20%',
      };
    }
    if (surfaceKind === 'dirt-shortcut' || surfaceKind === 'glade-trail') {
      return {
        onRoad: true,
        surfaceKind,
        speedScale: 0.92,
        accelScale: 0.92,
        dragScale: 1.1,
        damageMultiplier: isWheelie ? 0.95 : 1.12,
        surfaceLabel: 'Dirt Trail · -8%',
      };
    }
    return {
      onRoad: false,
      surfaceKind: 'offroad',
      speedScale: isWheelie ? 0.8 : 0.74,
      accelScale: isWheelie ? 0.84 : 0.78,
      dragScale: isWheelie ? 1.18 : 1.24,
      damageMultiplier: isWheelie ? 1.15 : 1.45,
      surfaceLabel: isWheelie ? 'Off-Road · Wheelie (-20%)' : 'Off-Road · Rough (-26%)',
    };
  }

  if (vehicleId === 'rally') {
    if (surfaceKind === 'offroad') {
      return {
        onRoad: false,
        surfaceKind: 'offroad',
        speedScale: 0.96,
        accelScale: 1.0,
        dragScale: 0.92,
        damageMultiplier: 0.82,
        surfaceLabel: 'Off-Road Rally · Steady',
      };
    }
    if (surfaceKind === 'dirt-shortcut' || surfaceKind === 'glade-trail') {
      return {
        onRoad: true,
        surfaceKind,
        speedScale: 0.95,
        accelScale: 0.98,
        dragScale: 0.94,
        damageMultiplier: 0.86,
        surfaceLabel: 'Rally Trail · Steady',
      };
    }
    return {
      onRoad: true,
      surfaceKind,
      speedScale: 0.88,
      accelScale: 0.92,
      dragScale: 1.0,
      damageMultiplier: 0.95,
      surfaceLabel: 'Road · Heavy Off-Roader',
    };
  }

  // Hoverboard (Off-Road specialist glider — steady across rough land, slower than Road craft on streets)
  if (surfaceKind === 'cobblestone' || surfaceKind === 'tight-alley') {
    return {
      onRoad: true,
      surfaceKind,
      speedScale: 0.92,
      accelScale: 0.95,
      dragScale: 0.98,
      damageMultiplier: 1.0,
      surfaceLabel: 'Road · Modest Hover',
    };
  }
  if (surfaceKind === 'dirt-shortcut' || surfaceKind === 'glade-trail') {
    return {
      onRoad: true,
      surfaceKind,
      speedScale: 0.98,
      accelScale: 1.0,
      dragScale: 0.94,
      damageMultiplier: 0.92,
      surfaceLabel: 'Trail Glide · Steady',
    };
  }
  return {
    onRoad: false,
    surfaceKind: 'offroad',
    speedScale: 1.0,
    accelScale: 1.02,
    dragScale: 0.92,
    damageMultiplier: 0.88,
    surfaceLabel: 'Off-Road Hover · Steady',
  };
}

// ---------------------------------------------------------------------------
// 1. Solid World Obstacles (Delivery Cottages OBB + Glade Trees + Boulders)
// ---------------------------------------------------------------------------

export type WorldObstacleKind = 'house' | 'tree' | 'rock' | 'traffic';

export interface VehicleCollisionProfile {
  readonly radius: number;
  readonly height: number;
  readonly restitutionScale: number;
}

const VEHICLE_COLLISION_PROFILES: Record<CourierVehicleId, VehicleCollisionProfile> = {
  motorcycle: { radius: 0.62, height: 1.55, restitutionScale: 0.85 },
  hoverboard: { radius: 0.58, height: 1.75, restitutionScale: 0.92 },
  car: { radius: 1.06, height: 1.4, restitutionScale: 0.9 },
  rally: { radius: 1.04, height: 1.5, restitutionScale: 0.92 },
  drone: { radius: 0.78, height: 0.75, restitutionScale: 1.05 },
  'classic-plane': { radius: 1.18, height: 1.15, restitutionScale: 1.0 },
  plane: { radius: 1.14, height: 1.05, restitutionScale: 1.0 },
  watercraft: { radius: 0.95, height: 1.1, restitutionScale: 0.95 },
  bird: { radius: 0.84, height: 0.9, restitutionScale: 1.05 },
};

export function getVehicleCollisionProfile(vehicleId: CourierVehicleId): VehicleCollisionProfile {
  return VEHICLE_COLLISION_PROFILES[vehicleId] ?? VEHICLE_COLLISION_PROFILES.car;
}

export interface HouseObbCollider {
  readonly kind: 'house';
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly z: number;
  readonly cosYaw: number;
  readonly sinYaw: number;
  readonly halfW: number;
  readonly halfD: number;
  readonly minHeightY?: number;
  readonly maxHeightY: number;
}

export interface CircleObstacleCollider {
  readonly kind: 'tree' | 'rock';
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly minHeightY?: number;
  readonly maxHeightY: number;
}

export interface WorldObstacleIndex {
  readonly houses: readonly HouseObbCollider[];
  readonly circles: readonly CircleObstacleCollider[];
  readonly cellSize: number;
  readonly circleGrid: ReadonlyMap<string, CircleObstacleCollider[]>;
}

let cachedObstacleIndex: WorldObstacleIndex | null = null;

function gridKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export function getWorldObstacleIndex(): WorldObstacleIndex {
  if (cachedObstacleIndex) return cachedObstacleIndex;

  const cottages = getDeliveryCottages();
  const houses: HouseObbCollider[] = cottages.map((c) => ({
    kind: 'house',
    id: c.id,
    label: c.name,
    x: c.x,
    z: c.z,
    cosYaw: Math.cos(c.yaw),
    sinYaw: Math.sin(c.yaw),
    // Tight wall-hugging half-extents matching the rendered cottage stonework
    halfW: c.width * 0.5 + 0.08,
    halfD: c.depth * 0.5 + 0.08,
    minHeightY: c.worldY - 1.5,
    maxHeightY: c.worldY + (c.stories === 2 ? 9.2 : 6.6),
  }));

  const plan = generateGladePlacements();
  const circles: CircleObstacleCollider[] = [];
  const cellSize = 24;
  const circleGrid = new Map<string, CircleObstacleCollider[]>();

  const pushCircle = (c: CircleObstacleCollider) => {
    circles.push(c);
    const cx = Math.floor(c.x / cellSize);
    const cz = Math.floor(c.z / cellSize);
    const key = gridKey(cx, cz);
    const bucket = circleGrid.get(key);
    if (bucket) {
      bucket.push(c);
    } else {
      circleGrid.set(key, [c]);
    }
  };

  for (let i = 0; i < plan.liveTreePlacements.length; i += 1) {
    const t = plan.liveTreePlacements[i];
    // Accurate solid trunk radius matching GLB trunk base (leaves/canopy overhead do not block ground tires)
    const trunkR = Math.max(0.38, Math.min(1.12, 0.42 * t.scale));
    pushCircle({
      kind: 'tree',
      id: `live_tree_${i}`,
      label: 'Tree Trunk',
      x: t.x,
      z: t.z,
      radius: trunkR,
      minHeightY: t.y - 0.6,
      maxHeightY: t.y + 1.5 + 9.2 * t.scale,
    });
  }

  for (let i = 0; i < plan.deadTreePlacements.length; i += 1) {
    const t = plan.deadTreePlacements[i];
    const trunkR = Math.max(0.35, Math.min(0.98, 0.38 * t.scale));
    pushCircle({
      kind: 'tree',
      id: `dead_tree_${i}`,
      label: 'Timber Trunk',
      x: t.x,
      z: t.z,
      radius: trunkR,
      minHeightY: t.y - 0.6,
      maxHeightY: t.y + 1.4 + 7.2 * t.scale,
    });
  }

  for (let i = 0; i < plan.rockPlacements.length; i += 1) {
    const r = plan.rockPlacements[i];
    // Tight boulder radius matching Rock_Medium GLB visual bounds (no invisible air cushion)
    const rockR = Math.max(0.62, Math.min(2.35, 0.96 * r.scale));
    pushCircle({
      kind: 'rock',
      id: `rock_${i}`,
      label: 'Boulder',
      x: r.x,
      z: r.z,
      radius: rockR,
      minHeightY: r.y - 0.6,
      maxHeightY: r.y + 0.9 + 1.85 * r.scale,
    });
  }

  cachedObstacleIndex = { houses, circles, cellSize, circleGrid };
  return cachedObstacleIndex;
}

export interface ObstacleCollisionResult {
  readonly hit: boolean;
  readonly x: number;
  readonly z: number;
  readonly vx: number;
  readonly vz: number;
  readonly newSpeed: number;
  readonly impactSpeed: number;
  readonly normalX: number;
  readonly normalZ: number;
  readonly isGlancing: boolean;
  readonly obstacleKind: WorldObstacleKind | null;
  readonly obstacleLabel: string;
}

interface CollisionResponseState {
  px: number;
  pz: number;
  nvx: number;
  nvz: number;
  hit: boolean;
  maxImpact: number;
  bestNx: number;
  bestNz: number;
  bestGlancing: boolean;
  hitKind: WorldObstacleKind | null;
  hitLabel: string;
}

/**
 * Physically grounded angle-dependent rigid-body contact impulse:
 * - Glancing scrapes (< 25 deg incidence): smooth Coulomb wall-slide with minimal bounce (e ~ 0.06)
 *   and high tangential momentum retention so vehicles glide realistically off walls/boulders.
 * - Oblique hits (25..55 deg): progressive energy absorption + crisp outward deflection.
 * - Head-on impacts (> 55 deg): realistic momentum arrest + controlled low-restitution rebound (e ~ 0.22)
 *   without rubber-ball ping-ponging or wall clipping.
 */
function applyRigidContactImpulse(
  st: CollisionResponseState,
  nx: number,
  nz: number,
  penetration: number,
  kind: WorldObstacleKind,
  label: string,
  refVx = 0,
  refVz = 0,
): void {
  // Exact depenetration + tiny skin epsilon to avoid repeat contact oscillation
  const sep = penetration + 0.015;
  st.px += nx * sep;
  st.pz += nz * sep;

  const relVx = st.nvx - refVx;
  const relVz = st.nvz - refVz;
  const vInto = -(relVx * nx + relVz * nz);

  if (vInto > 0) {
    const relSpeed = Math.hypot(relVx, relVz);
    const sinIncidence = relSpeed > 0.2 ? Math.min(1, vInto / relSpeed) : 1;
    const isGlancing = sinIncidence < 0.44;

    // Tangential velocity component parallel to the obstacle surface
    const vtx = relVx + nx * vInto;
    const vtz = relVz + nz * vInto;

    // Realistic restitution: tiny on grazing scrapes, moderate on solid square hits
    const restitution = isGlancing
      ? 0.05 + sinIncidence * 0.08
      : Math.min(0.28, 0.14 + (sinIncidence - 0.44) * 0.24);

    // Realistic Coulomb tangential friction proportional to normal force (sinIncidence)
    const tangentRetention = isGlancing
      ? Math.max(0.82, 0.96 - sinIncidence * 0.24)
      : Math.max(0.45, 0.84 - sinIncidence * 0.36);

    const outRelVx = vtx * tangentRetention + nx * (vInto * restitution);
    const outRelVz = vtz * tangentRetention + nz * (vInto * restitution);
    st.nvx = refVx + outRelVx;
    st.nvz = refVz + outRelVz;

    if (vInto > st.maxImpact) {
      st.maxImpact = vInto;
      st.bestNx = nx;
      st.bestNz = nz;
      st.bestGlancing = isGlancing;
      st.hitKind = kind;
      st.hitLabel = label;
    }
  } else if (!st.hitKind) {
    st.bestNx = nx;
    st.bestNz = nz;
    st.bestGlancing = true;
    st.hitKind = kind;
    st.hitLabel = label;
  }
  st.hit = true;
}

function isVerticallyOverlapping(
  worldY: number,
  vehicleHeight: number,
  minHeightY: number | undefined,
  maxHeightY: number,
  isAerial: boolean,
): boolean {
  const topClearance = isAerial ? 0.15 : 0.25;
  if (worldY > maxHeightY + topClearance) return false;
  if (minHeightY !== undefined && worldY + vehicleHeight < minHeightY) return false;
  return true;
}

/**
 * Resolves solid, realistic, multi-pass collisions against Delivery Cottages (OBB),
 * Glade Trees, and Glade Boulders. Uses 2 solver iterations so corner wedges and
 * adjacent props separate cleanly with angle-dependent wall-sliding and zero clipping.
 */
export function resolveWorldObstacleCollisions(
  x: number,
  z: number,
  vx: number,
  vz: number,
  vehicleRadius: number,
  worldY: number,
  isAerial = false,
  vehicleHeight = 1.5,
): ObstacleCollisionResult {
  const index = getWorldObstacleIndex();
  const st: CollisionResponseState = {
    px: x,
    pz: z,
    nvx: vx,
    nvz: vz,
    hit: false,
    maxImpact: 0,
    bestNx: 0,
    bestNz: 0,
    bestGlancing: true,
    hitKind: null,
    hitLabel: '',
  };

  for (let pass = 0; pass < 2; pass += 1) {
    let passHit = false;

    // 1. Oriented Bounding Box collision against all 10 Delivery Cottages
    for (let i = 0; i < index.houses.length; i += 1) {
      const h = index.houses[i];
      if (!isVerticallyOverlapping(worldY, vehicleHeight, h.minHeightY, h.maxHeightY, isAerial)) {
        continue;
      }

      const dx = st.px - h.x;
      const dz = st.pz - h.z;
      const maxReach = Math.hypot(h.halfW, h.halfD) + vehicleRadius + 0.5;
      if (dx * dx + dz * dz > maxReach * maxReach) continue;

      // Transform vehicle center into cottage local frame (inverse of yaw rotation)
      const lx = dx * h.cosYaw - dz * h.sinYaw;
      const lz = dx * h.sinYaw + dz * h.cosYaw;

      const clampedX = Math.max(-h.halfW, Math.min(h.halfW, lx));
      const clampedZ = Math.max(-h.halfD, Math.min(h.halfD, lz));
      const diffX = lx - clampedX;
      const diffZ = lz - clampedZ;
      const distSq = diffX * diffX + diffZ * diffZ;

      if (distSq < vehicleRadius * vehicleRadius) {
        let localNx = 0;
        let localNz = 0;
        let pen = 0;

        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          localNx = diffX / dist;
          localNz = diffZ / dist;
          pen = vehicleRadius - dist;
        } else {
          // Center is inside the box: push out along nearest face
          const penX = h.halfW - Math.abs(lx) + vehicleRadius;
          const penZ = h.halfD - Math.abs(lz) + vehicleRadius;
          if (penX < penZ) {
            localNx = lx >= 0 ? 1 : -1;
            pen = penX;
          } else {
            localNz = lz >= 0 ? 1 : -1;
            pen = penZ;
          }
        }

        // Rotate local normal back to world XZ
        const wnx = localNx * h.cosYaw + localNz * h.sinYaw;
        const wnz = -localNx * h.sinYaw + localNz * h.cosYaw;
        applyRigidContactImpulse(st, wnx, wnz, pen, 'house', `${h.label} Wall`);
        passHit = true;
      }
    }

    // 2. Spatial-grid lookup for nearby Glade Trees & Boulders (3x3 neighborhood)
    const cx = Math.floor(st.px / index.cellSize);
    const cz = Math.floor(st.pz / index.cellSize);
    for (let gx = cx - 1; gx <= cx + 1; gx += 1) {
      for (let gz = cz - 1; gz <= cz + 1; gz += 1) {
        const bucket = index.circleGrid.get(gridKey(gx, gz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i += 1) {
          const obs = bucket[i];
          if (!isVerticallyOverlapping(worldY, vehicleHeight, obs.minHeightY, obs.maxHeightY, isAerial)) {
            continue;
          }
          const dx = st.px - obs.x;
          const dz = st.pz - obs.z;
          const minDist = obs.radius + vehicleRadius;
          const distSq = dx * dx + dz * dz;
          if (distSq < minDist * minDist) {
            const dist = Math.sqrt(distSq);
            const nx = dist > 1e-5 ? dx / dist : 1;
            const nz = dist > 1e-5 ? dz / dist : 0;
            applyRigidContactImpulse(st, nx, nz, minDist - dist, obs.kind, obs.label);
            passHit = true;
          }
        }
      }
    }

    if (!passHit) break;
  }

  return {
    hit: st.hit,
    x: st.px,
    z: st.pz,
    vx: st.nvx,
    vz: st.nvz,
    newSpeed: Math.hypot(st.nvx, st.nvz),
    impactSpeed: st.maxImpact,
    normalX: st.bestNx,
    normalZ: st.bestNz,
    isGlancing: st.bestGlancing,
    obstacleKind: st.hitKind,
    obstacleLabel: st.hitLabel,
  };
}

/**
 * Resolves solid, realistic 2-pass sliding collisions against any list of procedural world
 * 3D cylindrical obstacles (trees, boulders, landmark pillars, floating island hulls, arch columns).
 * Respects both `minHeightY` and `maxHeightY` so vehicles pass cleanly beneath elevated arches/islands!
 */
export function resolveCircleObstaclesCollision(
  x: number,
  z: number,
  vx: number,
  vz: number,
  vehicleRadius: number,
  worldY: number,
  colliders: readonly CircleObstacleCollider[],
  isAerial = false,
  vehicleHeight = 1.5,
): ObstacleCollisionResult {
  const st: CollisionResponseState = {
    px: x,
    pz: z,
    nvx: vx,
    nvz: vz,
    hit: false,
    maxImpact: 0,
    bestNx: 0,
    bestNz: 0,
    bestGlancing: true,
    hitKind: null,
    hitLabel: '',
  };

  for (let pass = 0; pass < 2; pass += 1) {
    let passHit = false;
    for (let i = 0; i < colliders.length; i += 1) {
      const obs = colliders[i];
      if (!isVerticallyOverlapping(worldY, vehicleHeight, obs.minHeightY, obs.maxHeightY, isAerial)) {
        continue;
      }
      const dx = st.px - obs.x;
      const dz = st.pz - obs.z;
      const minDist = obs.radius + vehicleRadius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        const nx = dist > 1e-5 ? dx / dist : 1;
        const nz = dist > 1e-5 ? dz / dist : 0;
        applyRigidContactImpulse(st, nx, nz, minDist - dist, obs.kind, obs.label);
        passHit = true;
      }
    }
    if (!passHit) break;
  }

  return {
    hit: st.hit,
    x: st.px,
    z: st.pz,
    vx: st.nvx,
    vz: st.nvz,
    newSpeed: Math.hypot(st.nvx, st.nvz),
    impactSpeed: st.maxImpact,
    normalX: st.bestNx,
    normalZ: st.bestNz,
    isGlancing: st.bestGlancing,
    obstacleKind: st.hitKind,
    obstacleLabel: st.hitLabel,
  };
}

export interface ObstacleNearMissResult {
  triggered: boolean;
  obstacleId: string;
  label: string;
}

/**
 * Fast spatial near-miss detector for zipping closely past trees, rocks, pillars, or arches
 * at high speed without colliding. Works in both Delivery and Free Roam / Journey modes.
 */
export function detectObstacleNearMiss(
  x: number,
  z: number,
  worldY: number,
  speed: number,
  vehicleRadius: number,
  vehicleHeight: number,
  isAerial: boolean,
  customColliders?: readonly CircleObstacleCollider[],
): ObstacleNearMissResult {
  if (speed < (isAerial ? 18.5 : 15.5)) {
    return { triggered: false, obstacleId: '', label: '' };
  }
  const margin = isAerial ? 2.6 : 2.1;

  if (customColliders) {
    for (let i = 0; i < customColliders.length; i += 1) {
      const obs = customColliders[i];
      if (!isVerticallyOverlapping(worldY, vehicleHeight, obs.minHeightY, obs.maxHeightY, isAerial)) {
        continue;
      }
      const dx = x - obs.x;
      const dz = z - obs.z;
      const minDist = obs.radius + vehicleRadius;
      const maxDist = minDist + margin;
      const distSq = dx * dx + dz * dz;
      if (distSq > minDist * minDist * 1.04 && distSq <= maxDist * maxDist) {
        return { triggered: true, obstacleId: obs.id, label: obs.label };
      }
    }
    return { triggered: false, obstacleId: '', label: '' };
  }

  const index = getWorldObstacleIndex();
  const cx = Math.floor(x / index.cellSize);
  const cz = Math.floor(z / index.cellSize);
  for (let gx = cx - 1; gx <= cx + 1; gx += 1) {
    for (let gz = cz - 1; gz <= cz + 1; gz += 1) {
      const bucket = index.circleGrid.get(gridKey(gx, gz));
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i += 1) {
        const obs = bucket[i];
        if (!isVerticallyOverlapping(worldY, vehicleHeight, obs.minHeightY, obs.maxHeightY, isAerial)) {
          continue;
        }
        const dx = x - obs.x;
        const dz = z - obs.z;
        const minDist = obs.radius + vehicleRadius;
        const maxDist = minDist + margin;
        const distSq = dx * dx + dz * dz;
        if (distSq > minDist * minDist * 1.04 && distSq <= maxDist * maxDist) {
          return { triggered: true, obstacleId: obs.id, label: obs.label };
        }
      }
    }
  }
  return { triggered: false, obstacleId: '', label: '' };
}

// ---------------------------------------------------------------------------
// 2. Speed Bump Detection & Motorcycle Wheelie Bounce Protection
// ---------------------------------------------------------------------------

export interface BumpCrossResult {
  readonly hit: boolean;
  readonly bumpId: string | null;
  readonly dodgedByWheelie: boolean;
  readonly rawCargoDamage: number;
  readonly bounceBoost: number;
  readonly message: string;
}

export function checkDeliverySpeedBump(
  x: number,
  z: number,
  speed: number,
  vehicleId: CourierVehicleId,
  isWheelie: boolean,
  lastBumpId: string | null,
): BumpCrossResult {
  const bumps = getDeliveryBumps();
  for (let i = 0; i < bumps.length; i += 1) {
    const b = bumps[i];
    const dx = x - b.x;
    const dz = z - b.z;
    const maxR = b.width * 0.55 + 1.2;
    if (dx * dx + dz * dz > maxR * maxR) continue;

    // Project into bump frame
    const sinY = Math.sin(b.yaw);
    const cosY = Math.cos(b.yaw);
    const along = dx * sinY + dz * cosY;
    const across = dx * cosY - dz * sinY;
    if (Math.abs(along) <= b.length * 0.72 && Math.abs(across) <= b.width * 0.52) {
      if (b.id === lastBumpId) {
        return {
          hit: false,
          bumpId: b.id,
          dodgedByWheelie: false,
          rawCargoDamage: 0,
          bounceBoost: 0,
          message: '',
        };
      }

      if (vehicleId === 'motorcycle' && isWheelie && speed >= 5) {
        return {
          hit: true,
          bumpId: b.id,
          dodgedByWheelie: true,
          rawCargoDamage: 0,
          bounceBoost: 2.4,
          message: 'Wheelie Curb Bounce · 0% Damage!',
        };
      }

      if (vehicleId === 'hoverboard') {
        return {
          hit: false,
          bumpId: b.id,
          dodgedByWheelie: false,
          rawCargoDamage: 0,
          bounceBoost: 0,
          message: '',
        };
      }

      if (speed >= 15.5) {
        const dmg = Math.min(7, Math.round((speed - 13) * 0.42));
        return {
          hit: true,
          bumpId: b.id,
          dodgedByWheelie: false,
          rawCargoDamage: dmg,
          bounceBoost: 0,
          message: 'Speed Bump Jolt',
        };
      }

      return {
        hit: false,
        bumpId: b.id,
        dodgedByWheelie: false,
        rawCargoDamage: 0,
        bounceBoost: 0,
        message: '',
      };
    }
  }

  return {
    hit: false,
    bumpId: null,
    dodgedByWheelie: false,
    rawCargoDamage: 0,
    bounceBoost: 0,
    message: '',
  };
}

// ---------------------------------------------------------------------------
// 3. Moving Village Traffic & Motorcycle Near-Miss Bursts
// ---------------------------------------------------------------------------

export interface DeliveryTrafficCar {
  readonly id: string;
  readonly roadId: string;
  readonly colorHex: number;
  readonly style: 'sedan' | 'van';
  /** Bounding half-width along car local X (meters), matching 3D sedan/van mesh. */
  readonly halfW: number;
  /** Bounding half-length along car local Z (meters), matching 3D sedan/van mesh. */
  readonly halfD: number;
  /** Equivalent bounding radius retained for coarse broadphase & test compatibility. */
  readonly radius: number;
  readonly speed: number;
  readonly laneOffset: number;
  distanceAlong: number;
  direction: 1 | -1;
  x: number;
  z: number;
  yaw: number;
  wheelAngle: number;
  lastNearMissAt: number;
  lastHitAt: number;
}

const TRAFFIC_PALETTE = [
  0xd96b52, // warm terracotta sedan
  0x4b89b8, // sky slate coupe
  0xe3a845, // honey bakery van
  0x3f9c7e, // tea-house mint van
  0xc95a7e, // sakura postal coupe
  0x6a7f96, // alpine commuter sedan
] as const;

function sampleRoadAtDist(
  road: DeliveryRoadSpec,
  dist: number,
  direction: 1 | -1,
  laneOffset: number,
): { x: number; z: number; yaw: number } {
  const pts = road.samples;
  const clampedDist = Math.max(0, Math.min(road.length, dist));
  let accum = 0;

  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    if (accum + segLen >= clampedDist || i === pts.length - 1) {
      const t = segLen > 1e-4 ? (clampedDist - accum) / segLen : 0;
      const cx = a.x + (b.x - a.x) * t;
      const cz = a.z + (b.z - a.z) * t;
      const dx = ((b.x - a.x) / (segLen || 1)) * direction;
      const dz = ((b.z - a.z) / (segLen || 1)) * direction;
      // Right-hand side lane offset relative to travel direction
      const rx = -dz;
      const rz = dx;
      return {
        x: cx + rx * laneOffset,
        z: cz + rz * laneOffset,
        yaw: Math.atan2(-dx, -dz),
      };
    }
    accum += segLen;
  }

  const first = pts[0];
  return { x: first.x, z: first.z, yaw: 0 };
}

/**
 * Spawns deterministic ambient courier traffic along all widened cobblestone roads
 * (two-way right-hand lanes with generous passing clearance).
 */
export function createDeliveryTrafficRoster(): DeliveryTrafficCar[] {
  const roads = getDeliveryRoads().filter((r) => r.type === 'cobblestone');
  const cars: DeliveryTrafficCar[] = [];
  let idx = 0;

  for (let r = 0; r < roads.length; r += 1) {
    const road = roads[r];
    const carsOnRoad = road.length > 110 ? 2 : 1;
    for (let c = 0; c < carsOnRoad; c += 1) {
      const direction: 1 | -1 = c % 2 === 0 ? 1 : -1;
      const laneOffset = Math.min(2.05, road.width * 0.24);
      const frac = carsOnRoad === 1 ? 0.45 : c === 0 ? 0.28 : 0.72;
      const dist = road.length * frac;
      const pose = sampleRoadAtDist(road, dist, direction, laneOffset);
      const style: 'sedan' | 'van' = idx % 2 === 0 ? 'sedan' : 'van';
      const halfW = style === 'van' ? 0.94 : 0.88;
      const halfD = style === 'van' ? 1.94 : 1.64;
      cars.push({
        id: `traffic_${road.id}_${c}`,
        roadId: road.id,
        colorHex: TRAFFIC_PALETTE[idx % TRAFFIC_PALETTE.length],
        style,
        halfW,
        halfD,
        radius: style === 'van' ? 1.55 : 1.38,
        speed: 7.4 + (idx % 3) * 1.15,
        laneOffset,
        distanceAlong: dist,
        direction,
        x: pose.x,
        z: pose.z,
        yaw: pose.yaw,
        wheelAngle: 0,
        lastNearMissAt: -10,
        lastHitAt: -10,
      });
      idx += 1;
    }
  }

  return cars;
}

export function stepDeliveryTraffic(cars: DeliveryTrafficCar[], dt: number): void {
  const clampedDt = Math.max(0.001, Math.min(0.05, dt));
  const roadMap = new Map(getDeliveryRoads().map((r) => [r.id, r]));

  for (let i = 0; i < cars.length; i += 1) {
    const car = cars[i];
    const road = roadMap.get(car.roadId);
    if (!road) continue;

    car.distanceAlong += car.speed * car.direction * clampedDt;
    const edgeMargin = 4.5;
    if (car.distanceAlong >= road.length - edgeMargin) {
      car.distanceAlong = road.length - edgeMargin;
      car.direction = -1;
    } else if (car.distanceAlong <= edgeMargin) {
      car.distanceAlong = edgeMargin;
      car.direction = 1;
    }

    const pose = sampleRoadAtDist(road, car.distanceAlong, car.direction, car.laneOffset);
    car.x = pose.x;
    car.z = pose.z;
    car.yaw = pose.yaw;
    car.wheelAngle += (car.speed / 0.36) * clampedDt;
  }
}

export interface TrafficInteractionResult {
  readonly hit: boolean;
  readonly x: number;
  readonly z: number;
  readonly vx: number;
  readonly vz: number;
  readonly impactSpeed: number;
  readonly normalX: number;
  readonly normalZ: number;
  readonly isGlancing: boolean;
  readonly nearMissTriggered: boolean;
  readonly nearMissBoostAdd: number;
}

export function resolveTrafficInteractions(
  x: number,
  z: number,
  vx: number,
  vz: number,
  speed: number,
  vehicleId: CourierVehicleId,
  vehicleRadius: number,
  cars: DeliveryTrafficCar[],
  elapsed: number,
): TrafficInteractionResult {
  const st: CollisionResponseState = {
    px: x,
    pz: z,
    nvx: vx,
    nvz: vz,
    hit: false,
    maxImpact: 0,
    bestNx: 0,
    bestNz: 0,
    bestGlancing: true,
    hitKind: null,
    hitLabel: '',
  };
  let reportedHit = false;
  let nearMissTriggered = false;
  let nearMissBoostAdd = 0;

  for (let i = 0; i < cars.length; i += 1) {
    const car = cars[i];
    const halfW = car.halfW ?? 0.9;
    const halfD = car.halfD ?? 1.72;
    const dx = st.px - car.x;
    const dz = st.pz - car.z;
    const broadMax = Math.hypot(halfW, halfD) + vehicleRadius + 2.7;
    if (dx * dx + dz * dz > broadMax * broadMax) continue;

    // Transform vehicle center into the traffic car's exact rotated OBB local frame
    const cosY = Math.cos(car.yaw);
    const sinY = Math.sin(car.yaw);
    const lx = dx * cosY - dz * sinY;
    const lz = dx * sinY + dz * cosY;

    const clampedX = Math.max(-halfW, Math.min(halfW, lx));
    const clampedZ = Math.max(-halfD, Math.min(halfD, lz));
    const diffX = lx - clampedX;
    const diffZ = lz - clampedZ;
    const distSq = diffX * diffX + diffZ * diffZ;

    if (distSq < vehicleRadius * vehicleRadius) {
      let localNx = 0;
      let localNz = 0;
      let pen = 0;
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        localNx = diffX / dist;
        localNz = diffZ / dist;
        pen = vehicleRadius - dist;
      } else {
        const penX = halfW - Math.abs(lx) + vehicleRadius;
        const penZ = halfD - Math.abs(lz) + vehicleRadius;
        if (penX < penZ) {
          localNx = lx >= 0 ? 1 : -1;
          pen = penX;
        } else {
          localNz = lz >= 0 ? 1 : -1;
          pen = penZ;
        }
      }

      const wnx = localNx * cosY + localNz * sinY;
      const wnz = -localNx * sinY + localNz * cosY;
      // Traffic car world velocity along its travel heading (-sin(yaw), -cos(yaw))
      const carVx = -sinY * car.speed;
      const carVz = -cosY * car.speed;

      const prevImpact = st.maxImpact;
      applyRigidContactImpulse(st, wnx, wnz, pen, 'traffic', 'Traffic Vehicle', carVx, carVz);
      const hitImpact = Math.max(3.6, st.maxImpact > prevImpact ? st.maxImpact : 3.6);

      if (elapsed - car.lastHitAt >= 0.75) {
        car.lastHitAt = elapsed;
        st.maxImpact = Math.max(st.maxImpact, hitImpact);
        reportedHit = true;
      }
    } else {
      const surfaceClearance = Math.sqrt(distSq) - vehicleRadius;
      if (
        vehicleId === 'motorcycle' &&
        speed >= 10.5 &&
        surfaceClearance <= 2.35 &&
        elapsed - car.lastNearMissAt >= 3.2 &&
        elapsed - car.lastHitAt >= 1.2
      ) {
        car.lastNearMissAt = elapsed;
        nearMissTriggered = true;
        nearMissBoostAdd = 6.5;
      }
    }
  }

  return {
    hit: reportedHit,
    x: st.px,
    z: st.pz,
    vx: st.nvx,
    vz: st.nvz,
    impactSpeed: st.maxImpact,
    normalX: st.bestNx,
    normalZ: st.bestNz,
    isGlancing: st.bestGlancing,
    nearMissTriggered,
    nearMissBoostAdd,
  };
}

// ---------------------------------------------------------------------------
// 4. Park-to-Deliver State Machine (Ground Vehicles Slow & Park at Drop Bay)
// ---------------------------------------------------------------------------

export const GROUND_PARK_MAX_SPEED = 11.0; // m/s (~40 km/h)
export const GROUND_PARK_HOLD_SEC = 0.62;
export const AERIAL_DROP_HOLD_SEC = 0.18;

export type ParkPromptState = 'none' | 'slow-down' | 'parking' | 'delivered';

export interface ParkToDeliverResult {
  readonly progress: number;
  readonly prompt: ParkPromptState;
  readonly delivered: boolean;
}

/**
 * Steps the Park-to-Deliver bay mechanic at a cottage stop:
 * - Ground vehicles (Car, Motorcycle, Hoverboard) must slow down inside the drop bay
 *   (`<= 9.8 m/s`) for `0.75s` to safely hand off the parcel box.
 * - Passing through above `9.8 m/s` displays a crisp `'slow-down'` prompt instead of instant delivery.
 * - Aerial vehicles (`drone`, `plane`, `bird`) drop parcels smoothly on a quick swoop/hover (`0.22s`).
 */
export function stepParkToDeliver(params: {
  inZone: boolean;
  speed: number;
  isAerial: boolean;
  currentProgress: number;
  dt: number;
}): ParkToDeliverResult {
  const { inZone, speed, isAerial, dt } = params;
  const clampedDt = Math.max(0.001, Math.min(0.05, dt));
  let progress = Math.max(0, Math.min(1, params.currentProgress));

  if (!inZone) {
    progress = Math.max(0, progress - clampedDt * 1.8);
    return { progress, prompt: 'none', delivered: false };
  }

  if (isAerial) {
    progress = Math.min(1, progress + clampedDt / AERIAL_DROP_HOLD_SEC);
    return {
      progress,
      prompt: progress >= 1 ? 'delivered' : 'parking',
      delivered: progress >= 1,
    };
  }

  if (speed > GROUND_PARK_MAX_SPEED) {
    progress = Math.max(0, progress - clampedDt * 0.9);
    return { progress, prompt: 'slow-down', delivered: false };
  }

  // Slower / full stop fills slightly faster so parking feels crisp and rewarding
  const stopBonus = speed < 2.2 ? 1.25 : 1.0;
  progress = Math.min(1, progress + (clampedDt / GROUND_PARK_HOLD_SEC) * stopBonus);
  return {
    progress,
    prompt: progress >= 1 ? 'delivered' : 'parking',
    delivered: progress >= 1,
  };
}
