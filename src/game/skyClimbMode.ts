/**
 * Pure Infinite Vertical Sky-Climb Mode Engine.
 *
 * Inspired by climbing an endless spiral of rotated floating sky cliffs into a luminous vortex:
 * - Deterministic infinite procedural cliff tiers starting right from the base sanctuary hills.
 * - Exact 3D YXZ oriented-plane deck collision & normal sampling (stacked cliffs never snap from underneath).
 * - Continuous "fall & climb back up" loop with zero forced reset button: fall onto lower cliffs
 *   or all the way back to the meadow hills, ride up any low starter cliff, and climb again.
 * - 5 Power-Ups & Curses:
 *     GOOD: Spirit Bird Form (`bird`), Sky-Root Path Builder (`path`), Solar Wind Surge (`speed`)
 *     BAD:  Lead Mist Slow Curse (`slow`), Frost-Glass Slippery Ground (`slippery`)
 *
 * Zero Three.js dependency — 100% deterministic and unit-tested with node:test.
 */

import {
  HoverboardInput,
  HoverboardState,
  LandingRating,
} from './hoverboardPhysics';
import {
  OpenWorldSurfaceSample,
  sampleOpenWorldSurface,
  stepOpenWorldHoverboard,
} from './openWorldVehiclePhysics';
import { expDamp, expDampAngle } from './hoverboardKinematics';

export type SkyClimbPowerUpType = 'bird' | 'path' | 'speed' | 'slow' | 'slippery';

export interface SkyClimbPowerUpMeta {
  id: SkyClimbPowerUpType;
  label: string;
  shortLabel: string;
  description: string;
  isBad: boolean;
  duration: number;
  colorHex: number;
  cssHex: string;
  accentCssHex: string;
}

export const SKY_CLIMB_POWERUP_META: Record<SkyClimbPowerUpType, SkyClimbPowerUpMeta> = {
  bird: {
    id: 'bird',
    label: 'Spirit Bird Form',
    shortLabel: 'BIRD FORM',
    description: 'Transform into a soaring spirit bird! Hold Space/W to flap & climb freely.',
    isBad: false,
    duration: 6.5,
    colorHex: 0xffd857,
    cssHex: '#ffd857',
    accentCssHex: '#fff5b8',
  },
  path: {
    id: 'path',
    label: 'Sky-Root Path',
    shortLabel: 'SKY PATH',
    description: 'Manifests a glowing rideable sky bridge ramping up toward the next cliff!',
    isBad: false,
    duration: 9.5,
    colorHex: 0x38f29c,
    cssHex: '#38f29c',
    accentCssHex: '#b8ffdf',
  },
  speed: {
    id: 'speed',
    label: 'Solar Wind Surge',
    shortLabel: 'WIND SURGE',
    description: 'High-speed golden tailwind & boosted upward cliff launches!',
    isBad: false,
    duration: 6.5,
    colorHex: 0xff9b38,
    cssHex: '#ff9b38',
    accentCssHex: '#ffe0a8',
  },
  slow: {
    id: 'slow',
    label: 'Lead Mist Curse',
    shortLabel: 'SLOW CURSE',
    description: 'Heavy violet mist drains your speed & dampens jumps!',
    isBad: true,
    duration: 5.5,
    colorHex: 0x9b5cff,
    cssHex: '#a86bff',
    accentCssHex: '#e2ccff',
  },
  slippery: {
    id: 'slippery',
    label: 'Frost-Glass Ground',
    shortLabel: 'SLIPPERY ICE',
    description: 'Cliffs turn icy & slick — watch your sideways slide on tilted ramps!',
    isBad: true,
    duration: 6.5,
    colorHex: 0x62d9ff,
    cssHex: '#62d9ff',
    accentCssHex: '#d4f6ff',
  },
};

export type SkyClimbCliffRole = 'starter' | 'primary' | 'side' | 'bridge';

export interface SkyClimbCliffBasis {
  ux: number;
  uy: number;
  uz: number;
  nx: number;
  ny: number;
  nz: number;
  wx: number;
  wy: number;
  wz: number;
}

export interface SkyClimbCliff {
  id: string;
  tier: number;
  role: SkyClimbCliffRole;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number; // > 0 means local -Z (forward) ramps UPWARD
  roll: number; // side bank tilt
  halfWidth: number;
  halfLength: number;
  rockDepth: number;
  foliageVariant: 'sakura' | 'meadow' | 'ruins';
  hasRoots: boolean;
  basis: SkyClimbCliffBasis;
}

export interface SkyClimbPowerUpOrb {
  id: string;
  tier: number;
  cliffId: string;
  type: SkyClimbPowerUpType;
  x: number;
  y: number;
  z: number;
  radius: number;
  respawnTimer: number; // 0 = active & collectible
}

export interface SkyClimbDraftRing {
  id: string;
  tier: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  radius: number;
  cooldown: number;
}

export interface SkyClimbBuiltBridge {
  id: string;
  cliff: SkyClimbCliff;
  remainingTime: number;
  maxTime: number;
}

export interface SkyClimbActiveEffect {
  type: SkyClimbPowerUpType;
  remaining: number;
  duration: number;
  isBad: boolean;
  label: string;
  shortLabel: string;
  cssHex: string;
}

export interface SkyClimbBirdState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  flapPhase: number;
  flapImpulseTimer: number;
}

export interface SkyClimbState {
  seed: number;
  baseY: number;
  highestGeneratedTier: number;
  cliffs: SkyClimbCliff[];
  powerUps: SkyClimbPowerUpOrb[];
  draftRings: SkyClimbDraftRing[];
  builtBridges: SkyClimbBuiltBridge[];
  currentAltitude: number;
  peakAltitude: number;
  bestEverAltitude: number;
  currentTier: number;
  currentCliffId: string | null;
  lastLandedCliffId: string | null;
  cliffsLanded: number;
  ringsPassed: number;
  fallsCount: number;
  fallDropPeakY: number;
  fallNoticeText: string;
  fallNoticeTimer: number;
  landingBannerText: string;
  landingBannerRating: LandingRating | 'launch' | 'ring' | null;
  landingBannerTimer: number;
  nextCliffBearingDeg: number;
  nextCliffDist: number;
  activeEffect: SkyClimbActiveEffect | null;
  bird: SkyClimbBirdState;
  lastPickupType: SkyClimbPowerUpType | null;
  lastPickupTimer: number;
  elapsed: number;
}

export interface SkyClimbSurfaceHit {
  surface: OpenWorldSurfaceSample;
  cliff: SkyClimbCliff | null;
  localX: number;
  localZ: number;
  nearLaunchLip: boolean;
}

export interface SkyClimbStepInput {
  hoverInput: HoverboardInput;
  birdAscend: boolean;
  birdDescend: boolean;
  birdFlapPressed: boolean;
  birdSteerX: number;
  birdPitchY: number;
}

export interface SkyClimbStepResult {
  hoverState: HoverboardState;
  skyState: SkyClimbState;
  jumped: boolean;
  crestLaunched: boolean;
  cliffLipLaunched: boolean;
  ringTriggered: boolean;
  landedRating: LandingRating | null;
  pickedUp: SkyClimbPowerUpType | null;
  birdTransformed: 'enter' | 'exit' | null;
  newTiersGenerated: SkyClimbCliff[];
  newPowerUpsGenerated: SkyClimbPowerUpOrb[];
  newRingsGenerated: SkyClimbDraftRing[];
  pathBuilt: SkyClimbBuiltBridge | null;
  fellBack: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function wrapAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

/** Deterministic fast PRNG (Mulberry32) so cliff layouts are 100% reproducible per seed & tier. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Exact Three.js YXZ Euler rotation matrix basis columns (U = local +X, N = local +Y, W = local +Z).
 * Matches `object.rotation.order = 'YXZ'; object.rotation.set(pitch, yaw, roll)` identically.
 */
export function computeCliffBasis(yaw: number, pitch: number, roll: number): SkyClimbCliffBasis {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);

  return {
    ux: cy * cr + sy * sr * sp,
    uy: sr * cp,
    uz: -sy * cr + cy * sr * sp,
    nx: -cy * sr + sy * cr * sp,
    ny: cr * cp,
    nz: sy * sr + cy * cr * sp,
    wx: sy * cp,
    wy: -sp,
    wz: cy * cp,
  };
}

export function createSkyClimbCliff(
  spec: Omit<SkyClimbCliff, 'basis'>,
): SkyClimbCliff {
  return {
    ...spec,
    basis: computeCliffBasis(spec.yaw, spec.pitch, spec.roll),
  };
}

/**
 * Evaluates a point `(x, z)` against a single rotated cliff deck.
 * Returns null if `(x, z)` falls outside the cliff's oriented deck footprint.
 */
export function projectOntoCliffDeck(
  cliff: SkyClimbCliff,
  x: number,
  z: number,
): { topY: number; localX: number; localZ: number; nearLaunchLip: boolean } | null {
  const b = cliff.basis;
  if (b.ny < 0.25) return null;
  const dx = x - cliff.x;
  const dz = z - cliff.z;
  // Quick horizontal bounding-sphere reject for fast queries across hundreds of tiers
  const maxR = Math.hypot(cliff.halfWidth, cliff.halfLength) + 2.5;
  if (dx * dx + dz * dz > maxR * maxR) return null;

  const topY = cliff.y - (dx * b.nx + dz * b.nz) / b.ny;
  const dy = topY - cliff.y;
  const localX = dx * b.ux + dy * b.uy + dz * b.uz;
  const localZ = dx * b.wx + dy * b.wy + dz * b.wz;

  // Gentle prow taper + generous +1.35m edge tolerance cushion so riding near the grass lip stays rock-solid
  const prowT = clamp(-localZ / Math.max(1, cliff.halfLength), 0, 1);
  const widthScale = cliff.role === 'bridge' ? 1.0 : 1.0 - prowT * 0.08;
  const edgeMargin = 1.35;
  if (Math.abs(localX) > cliff.halfWidth * widthScale + edgeMargin) return null;
  if (Math.abs(localZ) > cliff.halfLength + edgeMargin) return null;

  const nearLaunchLip = localZ <= -cliff.halfLength + 3.2 && cliff.pitch > 0.10;
  return { topY, localX, localZ, nearLaunchLip };
}

/**
 * Samples the highest valid solid surface below/near `(x, y, z)` across:
 * 1) Base open-world meadow/hills terrain (`baseGroundHeightAt`),
 * 2) All procedural floating tilted cliffs, and
 * 3) Any active Sky-Root built path bridges.
 *
 * One-way deck protection ensures riding *under* a high floating cliff never snaps the rider up through its underside,
 * while generous rim-mantle tolerance (`3.2m`) smoothly catches riders grazing the upper grass edge!
 */
export function sampleSkyClimbSurface(
  x: number,
  y: number,
  z: number,
  cliffs: readonly SkyClimbCliff[],
  builtBridges: readonly SkyClimbBuiltBridge[],
  baseGroundHeightAt: (x: number, z: number) => number,
): SkyClimbSurfaceHit {
  const baseSurf = sampleOpenWorldSurface(x, z, baseGroundHeightAt, true);
  let bestSurface: OpenWorldSurfaceSample = baseSurf;
  let bestCliff: SkyClimbCliff | null = null;
  let bestLocalX = 0;
  let bestLocalZ = 0;
  let bestNearLip = false;

  // Generous top-capture / rim-mantle tolerance catches cliff entries smoothly while blocking underside snaps
  const maxStepUp = 3.2;

  const considerCliff = (cliff: SkyClimbCliff) => {
    const hit = projectOntoCliffDeck(cliff, x, z);
    if (!hit) return;
    // Only support the rider if the rider is at/above this cliff deck (within forgiving rim-mantle tolerance)
    if (hit.topY > y + maxStepUp) return;
    if (hit.topY > bestSurface.surfaceY) {
      bestSurface = {
        groundY: hit.topY,
        surfaceY: hit.topY,
        nx: cliff.basis.nx,
        ny: cliff.basis.ny,
        nz: cliff.basis.nz,
        isWater: false,
        waterDepth: 0,
      };
      bestCliff = cliff;
      bestLocalX = hit.localX;
      bestLocalZ = hit.localZ;
      bestNearLip = hit.nearLaunchLip;
    }
  };

  for (let i = 0; i < cliffs.length; i += 1) {
    considerCliff(cliffs[i]);
  }
  for (let i = 0; i < builtBridges.length; i += 1) {
    considerCliff(builtBridges[i].cliff);
  }

  return {
    surface: bestSurface,
    cliff: bestCliff,
    localX: bestLocalX,
    localZ: bestLocalZ,
    nearLaunchLip: bestNearLip,
  };
}

/**
 * Prevents airborne riders from phasing like a ghost through the solid tapered rock spire below a cliff's top deck.
 * If the rider hits the upper rim (within 3.2m of top), `sampleSkyClimbSurface` mantles them onto the grass;
 * if they hit the deeper rock face below that, this gently pushes them outward along the rock wall normal!
 */
export function resolveCliffRockBodyCollision(
  hover: HoverboardState,
  cliffs: readonly SkyClimbCliff[],
): boolean {
  if (hover.onSurface) return false;
  let collided = false;
  const riderRadius = 0.95;

  for (let i = 0; i < cliffs.length; i += 1) {
    const cliff = cliffs[i];
    const dx = hover.x - cliff.x;
    const dz = hover.z - cliff.z;
    const maxR = Math.hypot(cliff.halfWidth, cliff.halfLength) + riderRadius;
    if (dx * dx + dz * dz > maxR * maxR) continue;

    const b = cliff.basis;
    if (b.ny < 0.25) continue;
    const topY = cliff.y - (dx * b.nx + dz * b.nz) / b.ny;
    const depthBelowTop = topY - hover.y;

    // Upper 3.2m belongs to forgiving deck capture; below rockDepth is empty sky under the spire tip
    if (depthBelowTop <= 3.2 || depthBelowTop >= cliff.rockDepth) continue;

    // Tapered rock spire cross-section shrinks smoothly toward the bottom spire tip
    const depthFrac = clamp(depthBelowTop / Math.max(1, cliff.rockDepth), 0, 1);
    const taper = Math.max(0.18, 1.0 - depthFrac * 0.82);

    const dy = hover.y - cliff.y;
    const localX = dx * b.ux + dy * b.uy + dz * b.uz;
    const localZ = dx * b.wx + dy * b.wy + dz * b.wz;
    const boundW = cliff.halfWidth * taper + riderRadius;
    const boundL = cliff.halfLength * taper + riderRadius;

    if (Math.abs(localX) < boundW && Math.abs(localZ) < boundL) {
      const penX = boundW - Math.abs(localX);
      const penZ = boundL - Math.abs(localZ);
      let pushX = 0;
      let pushZ = 0;
      if (penX < penZ) {
        const sgn = localX >= 0 ? 1 : -1;
        pushX = b.ux * sgn * (penX + 0.08);
        pushZ = b.uz * sgn * (penX + 0.08);
      } else {
        const sgn = localZ >= 0 ? 1 : -1;
        pushX = b.wx * sgn * (penZ + 0.08);
        pushZ = b.wz * sgn * (penZ + 0.08);
      }
      const plen = Math.hypot(pushX, pushZ);
      if (plen > 1e-4) {
        hover.x += pushX;
        hover.z += pushZ;
        const nx = pushX / plen;
        const nz = pushZ / plen;
        const inward = hover.vx * nx + hover.vz * nz;
        if (inward < 0) {
          hover.vx -= nx * inward * 1.15;
          hover.vz -= nz * inward * 1.15;
          hover.speed = Math.hypot(hover.vx, hover.vz);
        }
        collided = true;
      }
    }
  }
  return collided;
}

/** Picks a balanced mix of good & bad power-ups as altitude rises. */
function pickPowerUpType(tier: number, slot: number, rand: () => number): SkyClimbPowerUpType {
  // First couple tiers showcase joyful signature good power-ups so players feel the loop right away
  if (tier === 0 && slot === 0) return 'speed';
  if (tier === 1 && slot === 0) return 'bird';
  if (tier === 2 && slot === 0) return 'path';
  if (tier === 3 && slot === 0) return 'slippery';
  if (tier === 4 && slot === 0) return 'slow';

  const r = rand();
  if (r < 0.24) return 'bird';
  if (r < 0.46) return 'path';
  if (r < 0.68) return 'speed';
  if (r < 0.84) return 'slippery';
  return 'slow';
}

const FOLIAGE_VARIANTS: ReadonlyArray<'sakura' | 'meadow' | 'ruins'> = [
  'sakura',
  'meadow',
  'ruins',
];

/**
 * Computes the spiral anchor for a given vertical tier `t >= 1`.
 * The spiral coils gently around `(0, y, -16)` so cliffs stack dramatically upward
 * toward the overhead sky vortex (matching the concept artwork) while staying reachable cliff-to-cliff.
 */
function primarySpiralAnchor(
  tier: number,
  baseY: number,
  seed: number,
): { x: number; y: number; z: number; yaw: number; spiralAngle: number } {
  const rand = seededRandom(seed + tier * 7919 + 131);
  // Wide grand sky colosseum (~46 deg per tier, radius ~60m => ~46m center-to-center = comfortable ~11m sky gap between huge islands!)
  const spiralAngle = -Math.PI * 0.5 + 0.24 + (tier - 1) * 0.78;
  const radius = 58 + Math.sin(tier * 0.44 + (seed % 17)) * 6.5 + (rand() - 0.5) * 3.0;
  const centerX = 0;
  const centerZ = 18;
  const x = centerX + Math.cos(spiralAngle) * radius;
  const z = centerZ + Math.sin(spiralAngle) * radius;
  // Gentle +6.5m vertical climb per tier — easily clearable at relaxed controllable speeds!
  const y = baseY + 8.8 + (tier - 1) * 6.5 + (rand() - 0.5) * 0.9;
  // Tangent heading along increasing spiralAngle (pointing forward toward next massive island!)
  const nextAngle = spiralAngle + 0.78;
  const nextRadius = 58 + Math.sin((tier + 1) * 0.44 + (seed % 17)) * 6.5;
  const nx = centerX + Math.cos(nextAngle) * nextRadius;
  const nz = centerZ + Math.sin(nextAngle) * nextRadius;
  // Hoverboard forward is (-sin(yaw), -cos(yaw)) => yaw = atan2(-dx, -dz)
  const yaw = Math.atan2(-(nx - x), -(nz - z));
  return { x, y, z, yaw, spiralAngle };
}

/**
 * Generates spacious, explorable floating tilted cliff islands, power-up orbs, and wide Sky Draft Updraft Rings for `tier >= 0`.
 * - Tier 0: 5 massive low-altitude starter islands rising smoothly from the base sanctuary meadow.
 * - Tiers 1..∞: 1 huge primary spiral island (~26m wide × 36m long!) + 1 wide Sky Draft Ring + 2-3 broad recovery islands.
 */
export function generateSkyClimbTier(
  tier: number,
  baseY: number,
  seed: number,
  baseGroundHeightAt: (x: number, z: number) => number,
): { cliffs: SkyClimbCliff[]; powerUps: SkyClimbPowerUpOrb[]; draftRings: SkyClimbDraftRing[] } {
  const rand = seededRandom(seed + tier * 104729 + 42);
  const cliffs: SkyClimbCliff[] = [];
  const powerUps: SkyClimbPowerUpOrb[] = [];
  const draftRings: SkyClimbDraftRing[] = [];

  if (tier === 0) {
    // 1. Massive Hero Starter Cliff right ahead of spawn (0, y, 28) — 27m wide × 44m long scenic runway aiming into Tier 1!
    const t1 = primarySpiralAnchor(1, baseY, seed);
    const heroX = 0;
    const heroZ = 2;
    const heroGroundY = baseGroundHeightAt(heroX, heroZ + 18);
    const heroYaw = Math.atan2(-(t1.x - heroX), -(t1.z - heroZ)) * 0.62;
    const heroPitch = 0.21;
    const heroHalfLen = 22.0;
    // Seat the back edge (+heroHalfLen) seamlessly on the base meadow terrain so you roll straight onto it!
    const heroCenterY = heroGroundY + Math.sin(heroPitch) * heroHalfLen - 0.65;
    const heroCliff = createSkyClimbCliff({
      id: 'cliff-t0-hero',
      tier: 0,
      role: 'starter',
      x: heroX,
      y: heroCenterY,
      z: heroZ,
      yaw: heroYaw,
      pitch: heroPitch,
      roll: 0.0,
      halfWidth: 13.5,
      halfLength: heroHalfLen,
      rockDepth: 13.5,
      foliageVariant: 'sakura',
      hasRoots: true,
    });
    cliffs.push(heroCliff);

    // Put a welcoming Speed Surge orb right along the hero starter cliff crest!
    const b0 = heroCliff.basis;
    const orbZ0 = -6.0;
    powerUps.push({
      id: 'orb-t0-0',
      tier: 0,
      cliffId: heroCliff.id,
      type: pickPowerUpType(0, 0, rand),
      x: heroCliff.x + orbZ0 * b0.wx + 1.55 * b0.nx,
      y: heroCliff.y + orbZ0 * b0.wy + 1.55 * b0.ny,
      z: heroCliff.z + orbZ0 * b0.wz + 1.55 * b0.nz,
      radius: 2.8,
      respawnTimer: 0,
    });

    // Place a wide, welcoming Sky Draft Updraft Ring along the soaring launch arc from Hero Cliff prow to Tier 1!
    const prowX = heroCliff.x - heroCliff.halfLength * b0.wx;
    const prowY = heroCliff.y - heroCliff.halfLength * b0.wy;
    const prowZ = heroCliff.z - heroCliff.halfLength * b0.wz;
    const ringX = prowX + (t1.x - prowX) * 0.42;
    const ringZ = prowZ + (t1.z - prowZ) * 0.42;
    const ringY = Math.max(prowY + 2.6, (prowY + t1.y) * 0.5 + 2.0);
    draftRings.push({
      id: 'ring-t0-to-1',
      tier: 0,
      x: ringX,
      y: ringY,
      z: ringZ,
      yaw: Math.atan2(-(t1.x - prowX), -(t1.z - prowZ)),
      radius: 5.4,
      cooldown: 0,
    });

    // 2. Four broad ground-level starter cliff ramps encircling the base valley
    //    so wherever you fall back to the meadow, a huge climb ramp is right nearby!
    const ringSpecs = [
      { angle: 0.92, dist: 68, yawBias: 0.25, pitch: 0.22, roll: -0.05, foliage: 'meadow' as const },
      { angle: 2.15, dist: 72, yawBias: -0.22, pitch: 0.21, roll: 0.06, foliage: 'ruins' as const },
      { angle: -1.15, dist: 68, yawBias: -0.25, pitch: 0.23, roll: 0.05, foliage: 'sakura' as const },
      { angle: -2.35, dist: 74, yawBias: 0.20, pitch: 0.21, roll: -0.06, foliage: 'meadow' as const },
    ];
    ringSpecs.forEach((sp, idx) => {
      const cx = Math.cos(sp.angle) * sp.dist;
      const cz = 10 + Math.sin(sp.angle) * sp.dist;
      const gY = baseGroundHeightAt(cx, cz);
      const halfLen = 20.5;
      // Point roughly inward/spiral-upward toward the floating cliff tower
      const toCenterYaw = Math.atan2(-(-cx), -(10 - cz)) + sp.yawBias;
      const centerY = gY + Math.sin(sp.pitch) * halfLen - 0.55;
      const c = createSkyClimbCliff({
        id: `cliff-t0-ring-${idx}`,
        tier: 0,
        role: 'starter',
        x: cx,
        y: centerY,
        z: cz,
        yaw: toCenterYaw,
        pitch: sp.pitch,
        roll: sp.roll,
        halfWidth: 11.5,
        halfLength: halfLen,
        rockDepth: 14.0,
        foliageVariant: sp.foliage,
        hasRoots: true,
      });
      cliffs.push(c);

      if (idx === 0 || idx === 2) {
        const cb = c.basis;
        const oz = -4.0;
        powerUps.push({
          id: `orb-t0-ring-${idx}`,
          tier: 0,
          cliffId: c.id,
          type: idx === 0 ? 'bird' : 'path',
          x: c.x + oz * cb.wx + 1.55 * cb.nx,
          y: c.y + oz * cb.wy + 1.55 * cb.ny,
          z: c.z + oz * cb.wz + 1.55 * cb.nz,
          radius: 2.8,
          respawnTimer: 0,
        });
      }
    });

    return { cliffs, powerUps, draftRings };
  }

  // --- Tiers 1..∞: Infinite Spacious Floating Cliff Islands ---
  const anchor = primarySpiralAnchor(tier, baseY, seed);
  // Very gentle difficulty scaling — cliffs stay HUGE and roomy even at Tier 30+!
  const altScale = clamp(tier / 35, 0, 1);
  const primaryPitch = clamp(0.17 + rand() * 0.08 + altScale * 0.03, 0.15, 0.27);
  // Subtle, scenic island banking without knocking the player sideways off the deck
  const rollSign = tier % 2 === 0 ? 1 : -1;
  const primaryRoll = clamp(rollSign * (0.04 + rand() * 0.06 + altScale * 0.03), -0.12, 0.12);
  const primaryHalfW = clamp(14.0 - altScale * 2.0 + (rand() - 0.5) * 1.6, 11.5, 15.2);
  const primaryHalfL = clamp(18.5 - altScale * 1.5 + (rand() - 0.5) * 1.8, 16.2, 20.0);

  const primaryCliff = createSkyClimbCliff({
    id: `cliff-t${tier}-main`,
    tier,
    role: 'primary',
    x: anchor.x,
    y: anchor.y,
    z: anchor.z,
    yaw: anchor.yaw + (rand() - 0.5) * 0.12,
    pitch: primaryPitch,
    roll: primaryRoll,
    halfWidth: primaryHalfW,
    halfLength: primaryHalfL,
    rockDepth: 15 + rand() * 10,
    foliageVariant: FOLIAGE_VARIANTS[(tier + Math.floor(rand() * 2)) % 3],
    hasRoots: tier <= 6 || rand() > 0.35,
  });
  cliffs.push(primaryCliff);

  // Spawn a wide Sky Draft Updraft Ring along the soaring arc from this primary cliff prow to Tier + 1!
  const nextAnchor = primarySpiralAnchor(tier + 1, baseY, seed);
  const pbMain = primaryCliff.basis;
  const mainProwX = primaryCliff.x - primaryCliff.halfLength * pbMain.wx;
  const mainProwY = primaryCliff.y - primaryCliff.halfLength * pbMain.wy;
  const mainProwZ = primaryCliff.z - primaryCliff.halfLength * pbMain.wz;
  draftRings.push({
    id: `ring-t${tier}-to-${tier + 1}`,
    tier,
    x: mainProwX + (nextAnchor.x - mainProwX) * 0.42,
    y: Math.max(mainProwY + 2.4, (mainProwY + nextAnchor.y) * 0.5 + 1.8),
    z: mainProwZ + (nextAnchor.z - mainProwZ) * 0.42,
    yaw: Math.atan2(-(nextAnchor.x - mainProwX), -(nextAnchor.z - mainProwZ)),
    radius: 5.2,
    cooldown: 0,
  });

  // Spawn a Power-Up or Curse Orb on most primary cliffs
  if (tier <= 5 || rand() < 0.72) {
    const type = pickPowerUpType(tier, 0, rand);
    const pb = primaryCliff.basis;
    const ox = (rand() - 0.5) * primaryCliff.halfWidth * 0.55;
    const oz = -2.0 - rand() * (primaryCliff.halfLength * 0.35);
    powerUps.push({
      id: `orb-t${tier}-main`,
      tier,
      cliffId: primaryCliff.id,
      type,
      x: primaryCliff.x + ox * pb.ux + oz * pb.wx + 1.6 * pb.nx,
      y: primaryCliff.y + ox * pb.uy + oz * pb.wy + 1.6 * pb.ny,
      z: primaryCliff.z + ox * pb.uz + oz * pb.wz + 1.6 * pb.nz,
      radius: 2.8,
      respawnTimer: 0,
    });
  }

  // Generate 2–3 Broad Side / Safety Recovery Islands encircling this height tier
  const sideCount = tier % 2 === 0 ? 3 : 2;
  for (let sIdx = 0; sIdx < sideCount; sIdx += 1) {
    const angleOffset = ((sIdx + 1) / (sideCount + 1)) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const sAngle = anchor.spiralAngle + angleOffset;
    const sRadius = 90 + rand() * 30;
    const sx = Math.cos(sAngle) * sRadius;
    const sz = 18 + Math.sin(sAngle) * sRadius;
    const sy = anchor.y + (rand() - 0.5) * 5.2;
    const sYaw = Math.atan2(-(anchor.x - sx), -(anchor.z - sz)) + (rand() - 0.5) * 0.65;
    const sPitch = 0.14 + rand() * 0.14;
    const sRoll = (rand() - 0.5) * 0.22;
    const sHalfW = 9.8 + rand() * 3.6;
    const sHalfL = 14.5 + rand() * 5.2;

    const sideCliff = createSkyClimbCliff({
      id: `cliff-t${tier}-side-${sIdx}`,
      tier,
      role: 'side',
      x: sx,
      y: sy,
      z: sz,
      yaw: sYaw,
      pitch: sPitch,
      roll: sRoll,
      halfWidth: sHalfW,
      halfLength: sHalfL,
      rockDepth: 13 + rand() * 12,
      foliageVariant: FOLIAGE_VARIANTS[(tier + sIdx + 1) % 3],
      hasRoots: rand() > 0.45,
    });
    cliffs.push(sideCliff);

    // Occasional bonus/risk power-up orb on side cliffs!
    if (sIdx === 0 && rand() < 0.52) {
      const type = pickPowerUpType(tier, 1, rand);
      const sb = sideCliff.basis;
      const oz = -1.2;
      powerUps.push({
        id: `orb-t${tier}-side-${sIdx}`,
        tier,
        cliffId: sideCliff.id,
        type,
        x: sideCliff.x + oz * sb.wx + 1.55 * sb.nx,
        y: sideCliff.y + oz * sb.wy + 1.55 * sb.ny,
        z: sideCliff.z + oz * sb.wz + 1.55 * sb.nz,
        radius: 2.35,
        respawnTimer: 0,
      });
    }
  }

  return { cliffs, powerUps, draftRings };
}

/**
 * Ensures infinite upward generation ahead of the rider's current altitude.
 * Keeps ALL lower tiers (0..highestGeneratedTier) intact so falling from any altitude
 * always lands on real cliffs or base hills.
 */
export function ensureSkyClimbTiers(
  state: SkyClimbState,
  targetTopTier: number,
  baseGroundHeightAt: (x: number, z: number) => number,
): { newCliffs: SkyClimbCliff[]; newPowerUps: SkyClimbPowerUpOrb[]; newRings: SkyClimbDraftRing[] } {
  const newCliffs: SkyClimbCliff[] = [];
  const newPowerUps: SkyClimbPowerUpOrb[] = [];
  const newRings: SkyClimbDraftRing[] = [];
  const clampedTarget = Math.max(state.highestGeneratedTier, Math.floor(targetTopTier));

  for (let t = state.highestGeneratedTier + 1; t <= clampedTarget; t += 1) {
    const gen = generateSkyClimbTier(t, state.baseY, state.seed, baseGroundHeightAt);
    for (const c of gen.cliffs) {
      state.cliffs.push(c);
      newCliffs.push(c);
    }
    for (const p of gen.powerUps) {
      state.powerUps.push(p);
      newPowerUps.push(p);
    }
    for (const r of gen.draftRings) {
      state.draftRings.push(r);
      newRings.push(r);
    }
    state.highestGeneratedTier = t;
  }

  return { newCliffs, newPowerUps, newRings };
}

/**
 * Creates the initial Sky Climb state with starter hills + 24 vertical tiers of floating cliffs pre-generated.
 */
export function createInitialSkyClimbState(
  baseGroundHeightAt: (x: number, z: number) => number,
  seed = 7731,
  bestEverAltitude = 0,
): { skyState: SkyClimbState; spawnX: number; spawnY: number; spawnZ: number; spawnYaw: number } {
  const spawnX = 0;
  const spawnZ = 28;
  const baseY = baseGroundHeightAt(spawnX, spawnZ);

  const skyState: SkyClimbState = {
    seed,
    baseY,
    highestGeneratedTier: -1,
    cliffs: [],
    powerUps: [],
    draftRings: [],
    builtBridges: [],
    currentAltitude: 0,
    peakAltitude: 0,
    bestEverAltitude: Math.max(0, bestEverAltitude),
    currentTier: 0,
    currentCliffId: null,
    lastLandedCliffId: null,
    cliffsLanded: 0,
    ringsPassed: 0,
    fallsCount: 0,
    fallDropPeakY: baseY,
    fallNoticeText: '',
    fallNoticeTimer: 0,
    landingBannerText: '',
    landingBannerRating: null,
    landingBannerTimer: 0,
    nextCliffBearingDeg: 0,
    nextCliffDist: 20,
    activeEffect: null,
    bird: {
      active: false,
      x: spawnX,
      y: baseY + 1.2,
      z: spawnZ,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: 0.12,
      roll: 0,
      speed: 22,
      flapPhase: 0,
      flapImpulseTimer: 0,
    },
    lastPickupType: null,
    lastPickupTimer: 0,
    elapsed: 0,
  };

  // Pre-build Tier 0 (base meadow starter cliffs) through Tier 22 (~240m vertical tower visible right at spawn!)
  ensureSkyClimbTiers(skyState, 22, baseGroundHeightAt);

  return {
    skyState,
    spawnX,
    spawnY: baseY + 0.34,
    spawnZ,
    spawnYaw: 0, // Faces straight (-Z) up the Hero Starter Cliff toward the spiraling cliffs & sky vortex!
  };
}

/**
 * Spawns a glowing rideable Sky-Root bridge ramping forward & upward from the player's current position
 * toward the nearest higher cliff!
 */
export function spawnSkyClimbPathBridge(
  skyState: SkyClimbState,
  x: number,
  y: number,
  z: number,
  yaw: number,
): SkyClimbBuiltBridge {
  // Aim toward the closest cliff that is higher than the rider (3m..26m above) if one exists within 65m
  let targetYaw = yaw;
  let targetPitch = 0.31;
  let bestDist = Infinity;

  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);

  for (let i = 0; i < skyState.cliffs.length; i += 1) {
    const c = skyState.cliffs[i];
    const dy = c.y - y;
    if (dy < 3.0 || dy > 24.0) continue;
    const dx = c.x - x;
    const dz = c.z - z;
    const horiz = Math.hypot(dx, dz);
    if (horiz < 8 || horiz > 62) continue;
    const align = (dx * fx + dz * fz) / horiz;
    const score = horiz - align * 14;
    if (score < bestDist) {
      bestDist = score;
      targetYaw = Math.atan2(-dx, -dz);
      targetPitch = clamp(Math.atan2(dy + 1.2, horiz), 0.20, 0.42);
    }
  }

  const halfLength = 19.0;
  const bfx = -Math.sin(targetYaw);
  const bfz = -Math.cos(targetYaw);
  // Start bridge right under/slightly behind the rider so they ride straight onto it seamlessly
  const centerDist = halfLength - 3.5;
  const cx = x + bfx * centerDist;
  const cz = z + bfz * centerDist;
  const cy = y - 0.38 + Math.sin(targetPitch) * centerDist;

  const meta = SKY_CLIMB_POWERUP_META.path;
  const id = `bridge-${Math.round(skyState.elapsed * 1000)}-${skyState.builtBridges.length}`;
  const bridge: SkyClimbBuiltBridge = {
    id,
    remainingTime: meta.duration,
    maxTime: meta.duration,
    cliff: createSkyClimbCliff({
      id,
      tier: skyState.currentTier,
      role: 'bridge',
      x: cx,
      y: cy,
      z: cz,
      yaw: targetYaw,
      pitch: targetPitch,
      roll: 0,
      halfWidth: 4.2,
      halfLength,
      rockDepth: 1.6,
      foliageVariant: 'meadow',
      hasRoots: false,
    }),
  };
  skyState.builtBridges.push(bridge);
  // Keep at most 3 simultaneous player-built sky paths
  if (skyState.builtBridges.length > 3) {
    skyState.builtBridges.shift();
  }
  return bridge;
}

/**
 * Applies a collected power-up or curse directly onto the Sky Climb state (also callable by tests/inspector).
 */
export function activateSkyClimbPowerUp(
  skyState: SkyClimbState,
  hoverState: HoverboardState,
  type: SkyClimbPowerUpType,
): { pathBuilt: SkyClimbBuiltBridge | null; birdEntered: boolean } {
  const meta = SKY_CLIMB_POWERUP_META[type];
  skyState.activeEffect = {
    type,
    remaining: meta.duration,
    duration: meta.duration,
    isBad: meta.isBad,
    label: meta.label,
    shortLabel: meta.shortLabel,
    cssHex: meta.cssHex,
  };
  skyState.lastPickupType = type;
  skyState.lastPickupTimer = 2.0;

  let pathBuilt: SkyClimbBuiltBridge | null = null;
  let birdEntered = false;

  if (type === 'bird') {
    const fx = -Math.sin(hoverState.yaw);
    const fz = -Math.cos(hoverState.yaw);
    const launchSpeed = Math.max(21, hoverState.speed + 6);
    skyState.bird = {
      active: true,
      x: hoverState.x,
      y: hoverState.y + 1.0,
      z: hoverState.z,
      vx: fx * launchSpeed,
      vy: Math.max(8.5, hoverState.vy + 7.5),
      vz: fz * launchSpeed,
      yaw: hoverState.yaw,
      pitch: 0.28,
      roll: 0,
      speed: launchSpeed,
      flapPhase: 0,
      flapImpulseTimer: 0.45,
    };
    birdEntered = true;
  } else {
    // Switching to another effect cleanly exits bird form if currently transformed
    if (skyState.bird.active) {
      skyState.bird.active = false;
    }
    if (type === 'path') {
      pathBuilt = spawnSkyClimbPathBridge(
        skyState,
        hoverState.x,
        hoverState.y,
        hoverState.z,
        hoverState.yaw,
      );
      hoverState.boostTimer = Math.max(hoverState.boostTimer, 1.8);
    } else if (type === 'speed') {
      hoverState.boostTimer = Math.max(hoverState.boostTimer, meta.duration);
      hoverState.speed = Math.min(35, Math.max(hoverState.speed + 8, 24));
    } else if (type === 'slow') {
      hoverState.boostTimer = 0;
      hoverState.speed = Math.min(hoverState.speed, 10.5);
    }
  }

  return { pathBuilt, birdEntered };
}

/**
 * Advances one simulation step of Infinite Sky Climb mode:
 * - Handles either Spirit Bird Form free flight OR Hoverboard 3D tilted-cliff climbing physics.
 * - Applies active power-ups & bad curses (`speed`, `slow`, `slippery`, `path`, `bird`).
 * - Streams new procedural cliff tiers infinitely upward as the rider climbs.
 * - Detects continuous falls back to lower cliffs or base hills (zero reset popup/button).
 */
export function stepSkyClimb(
  prevHover: HoverboardState,
  prevSky: SkyClimbState,
  stepInput: SkyClimbStepInput,
  baseGroundHeightAt: (x: number, z: number) => number,
  softRadius: number,
  dt: number,
): SkyClimbStepResult {
  const clampedDt = clamp(dt, 0.001, 0.05);
  const sky: SkyClimbState = {
    ...prevSky,
    bird: { ...prevSky.bird },
    activeEffect: prevSky.activeEffect ? { ...prevSky.activeEffect } : null,
  };
  sky.elapsed += clampedDt;

  if (sky.fallNoticeTimer > 0) {
    sky.fallNoticeTimer = Math.max(0, sky.fallNoticeTimer - clampedDt);
  }
  if (sky.landingBannerTimer > 0) {
    sky.landingBannerTimer = Math.max(0, sky.landingBannerTimer - clampedDt);
  }
  if (sky.lastPickupTimer > 0) {
    sky.lastPickupTimer = Math.max(0, sky.lastPickupTimer - clampedDt);
  }

  // Tick power-up orb respawn timers & Sky Draft Ring cooldowns
  for (let i = 0; i < sky.powerUps.length; i += 1) {
    if (sky.powerUps[i].respawnTimer > 0) {
      sky.powerUps[i].respawnTimer = Math.max(0, sky.powerUps[i].respawnTimer - clampedDt);
    }
  }
  for (let i = 0; i < sky.draftRings.length; i += 1) {
    if (sky.draftRings[i].cooldown > 0) {
      sky.draftRings[i].cooldown = Math.max(0, sky.draftRings[i].cooldown - clampedDt);
    }
  }

  // Tick temporary Sky-Root built bridges
  for (let i = sky.builtBridges.length - 1; i >= 0; i -= 1) {
    sky.builtBridges[i].remainingTime -= clampedDt;
    if (sky.builtBridges[i].remainingTime <= 0) {
      sky.builtBridges.splice(i, 1);
    }
  }

  let birdTransformed: 'enter' | 'exit' | null = null;
  let pickedUp: SkyClimbPowerUpType | null = null;
  let pathBuilt: SkyClimbBuiltBridge | null = null;
  let jumped = false;
  let crestLaunched = false;
  let cliffLipLaunched = false;
  let ringTriggered = false;
  let landedRating: LandingRating | null = null;
  let fellBack = false;

  // Tick active power-up / curse countdown
  if (sky.activeEffect) {
    sky.activeEffect.remaining -= clampedDt;
    if (sky.activeEffect.remaining <= 0) {
      const expiredType = sky.activeEffect.type;
      sky.activeEffect = null;
      if (expiredType === 'bird' && sky.bird.active) {
        sky.bird.active = false;
        birdTransformed = 'exit';
      }
    }
  }

  let nextHover: HoverboardState = { ...prevHover };

  // --- BRANCH A: SPIRIT BIRD FORM (temporary soaring flight power-up!) ---
  if (sky.bird.active) {
    const b = sky.bird;
    const steer = clamp(stepInput.birdSteerX, -1, 1);
    const pitchIn = clamp(stepInput.birdPitchY, -1, 1);

    b.yaw = wrapAngle(b.yaw - steer * 2.15 * clampedDt);
    const targetRoll = clamp(-steer * 0.62, -0.72, 0.72);
    b.roll = expDampAngle(b.roll, targetRoll, 7.5, clampedDt);

    // Intuitive upward bird climb: naturally buoys upward, flaps higher on Space/W/JUMP, dives on S/Brake
    let targetPitch = 0.24 + pitchIn * 0.42;
    if (stepInput.birdAscend) targetPitch += 0.26;
    if (stepInput.birdDescend) targetPitch -= 0.56;
    targetPitch = clamp(targetPitch, -0.58, 0.66);
    b.pitch = expDampAngle(b.pitch, targetPitch, 6.2, clampedDt);

    if (stepInput.birdFlapPressed) {
      b.flapImpulseTimer = 0.38;
      b.vy = Math.min(20.5, b.vy + 7.2);
    }
    if (b.flapImpulseTimer > 0) {
      b.flapImpulseTimer = Math.max(0, b.flapImpulseTimer - clampedDt);
    }

    const targetSpeed = stepInput.birdAscend ? 21.0 : stepInput.birdDescend ? 15.5 : 18.0;
    b.speed = expDamp(b.speed, targetSpeed, 4.5, clampedDt);

    const fx = -Math.sin(b.yaw);
    const fz = -Math.cos(b.yaw);
    const cosP = Math.cos(b.pitch);
    const targetVx = fx * b.speed * cosP;
    const targetVz = fz * b.speed * cosP;
    const flapLift = stepInput.birdAscend ? 5.6 : b.flapImpulseTimer > 0 ? 4.2 : 1.4;
    const targetVy = Math.sin(b.pitch) * b.speed + flapLift;

    b.vx = expDamp(b.vx, targetVx, 5.5, clampedDt);
    b.vz = expDamp(b.vz, targetVz, 5.5, clampedDt);
    b.vy = expDamp(b.vy, targetVy, 5.2, clampedDt);

    b.x += b.vx * clampedDt;
    b.y += b.vy * clampedDt;
    b.z += b.vz * clampedDt;
    b.flapPhase += clampedDt * (stepInput.birdAscend || b.flapImpulseTimer > 0 ? 11.5 : 6.8);

    // Never clip below the base terrain while flying as a bird
    const minFloor = baseGroundHeightAt(b.x, b.z) + 1.4;
    if (b.y < minFloor) {
      b.y = minFloor;
      b.vy = Math.max(b.vy, 3.0);
    }

    // Sync hoverState smoothly so exiting Bird Form transitions seamlessly back onto the hoverboard!
    nextHover.x = b.x;
    nextHover.y = b.y;
    nextHover.z = b.z;
    nextHover.vx = b.vx;
    nextHover.vy = b.vy;
    nextHover.vz = b.vz;
    nextHover.yaw = b.yaw;
    nextHover.pitch = clamp(b.pitch * 0.35, -0.25, 0.25);
    nextHover.roll = clamp(b.roll * 0.35, -0.25, 0.25);
    nextHover.speed = Math.hypot(b.vx, b.vz);
    nextHover.onSurface = false;
    nextHover.airTime = 0.05;
    nextHover.flipRot = 0;
    nextHover.rollFlipRot = 0;
    nextHover.tuck = 0;
    nextHover.crashed = false;
  } else {
    // --- BRANCH B: HOVERBOARD 3D TILTED-CLIFF CLIMBING ---
    // If we JUST exited bird form this frame, give a crisp gentle glide handoff onto the board
    if (birdTransformed === 'exit') {
      nextHover.x = sky.bird.x;
      nextHover.y = sky.bird.y;
      nextHover.z = sky.bird.z;
      nextHover.vx = sky.bird.vx * 0.72;
      nextHover.vy = Math.max(-2.0, sky.bird.vy * 0.45);
      nextHover.vz = sky.bird.vz * 0.72;
      nextHover.yaw = sky.bird.yaw;
      nextHover.pitch = 0.06;
      nextHover.roll = 0;
      nextHover.speed = Math.hypot(nextHover.vx, nextHover.vz);
      nextHover.onSurface = false;
      nextHover.airTime = 0.12;
      nextHover.flipRot = 0;
      nextHover.rollFlipRot = 0;
      nextHover.tuck = 0;
    }

    const effType = sky.activeEffect?.type ?? null;
    const isSpeedSurge = effType === 'speed';
    const isSlowCurse = effType === 'slow';
    const isSlippery = effType === 'slippery';

    // Capture the rider's current 3D surface hit BEFORE stepping so we know which cliff they're riding on
    const preHit = sampleSkyClimbSurface(
      nextHover.x,
      nextHover.y,
      nextHover.z,
      sky.cliffs,
      sky.builtBridges,
      baseGroundHeightAt,
    );

    // Live refY exact analytic 3D surface sampler: sub-stepped movement & landings always query the rider's exact live height!
    const cliffSurfaceSampler = (qx: number, qz: number, refY: number = nextHover.y): OpenWorldSurfaceSample =>
      sampleSkyClimbSurface(
        qx,
        refY,
        qz,
        sky.cliffs,
        sky.builtBridges,
        baseGroundHeightAt,
      ).surface;
    const cliffAwareGroundAt = (qx: number, qz: number): number =>
      cliffSurfaceSampler(qx, qz, nextHover.y).surfaceY;

    // Modulate input for active power-ups / curses
    const moddedInput: HoverboardInput = {
      ...stepInput.hoverInput,
      // Slippery ice makes steering looser; Slow curse dampens boost
      steerX: isSlippery ? clamp(stepInput.hoverInput.steerX * 1.22, -1, 1) : stepInput.hoverInput.steerX,
      boostHold: isSlowCurse ? false : stepInput.hoverInput.boostHold || isSpeedSurge,
    };

    if (isSpeedSurge) {
      nextHover.boostTimer = Math.max(nextHover.boostTimer, 0.5);
    }

    const prevOnSurface = nextHover.onSurface;
    const stepRes = stepOpenWorldHoverboard(
      nextHover,
      moddedInput,
      cliffAwareGroundAt,
      softRadius,
      clampedDt,
      {
        surfaceSampler: cliffSurfaceSampler,
        gravityOverride: 13.2,
        disableAutoCrest: true,
        speedScale: 0.64,
        accelScale: 0.52,
        landingToleranceScale: 1.60,
        cliffDropDetach: true,
      },
    );
    nextHover = stepRes.next;
    jumped = stepRes.jumped;
    crestLaunched = Boolean(stepRes.crestLaunched);
    landedRating = stepRes.landedRating;
    if (landedRating && nextHover.lastLandingText) {
      sky.landingBannerText = nextHover.lastLandingText;
      sky.landingBannerRating = landedRating;
      sky.landingBannerTimer = 1.65;
    }

    // Solid rock-body collision: prevents airborne riders from phasing through tapered cliff undersides!
    resolveCliffRockBodyCollision(nextHover, sky.cliffs);

    // Apply exact 3D tilted cliff normal & power-up modifiers cleanly after the base step
    const postHit = sampleSkyClimbSurface(
      nextHover.x,
      nextHover.y,
      nextHover.z,
      sky.cliffs,
      sky.builtBridges,
      baseGroundHeightAt,
    );

    // 1. Speed Surge boost (fast & exhilarating, yet controllable!)
    if (isSpeedSurge) {
      if (nextHover.onSurface) {
        nextHover.speed = clamp(nextHover.speed + 8.5 * clampedDt, 0, 23.0);
        const fx = -Math.sin(nextHover.yaw);
        const fz = -Math.cos(nextHover.yaw);
        nextHover.vx = fx * nextHover.speed;
        nextHover.vz = fz * nextHover.speed;
      }
      if (jumped || crestLaunched) {
        nextHover.vy *= 1.15;
      }
    }

    // 2. Slow Curse drag (bad power-up!)
    if (isSlowCurse) {
      if (nextHover.onSurface) {
        nextHover.speed = Math.min(nextHover.speed * Math.exp(-2.4 * clampedDt), 8.2);
        const fx = -Math.sin(nextHover.yaw);
        const fz = -Math.cos(nextHover.yaw);
        nextHover.vx = fx * nextHover.speed;
        nextHover.vz = fz * nextHover.speed;
      }
      if (jumped || crestLaunched) {
        nextHover.vy *= 0.80;
      }
    }

    // 3. Slippery Ice Ground (bad power-up!):
    //    Low lateral friction + gravity pulls the board gently sideways down banked tilted cliffs!
    if (isSlippery && nextHover.onSurface) {
      const slideAccel = 7.8;
      const slideX = postHit.surface.nx * slideAccel * clampedDt;
      const slideZ = postHit.surface.nz * slideAccel * clampedDt;
      nextHover.x += slideX * clampedDt * 8.0 + (nextHover.smoothSteer ?? 0) * Math.cos(nextHover.yaw) * 3.0 * clampedDt;
      nextHover.z += slideZ * clampedDt * 8.0 - (nextHover.smoothSteer ?? 0) * Math.sin(nextHover.yaw) * 3.0 * clampedDt;
      nextHover.lean = clamp(nextHover.lean * 1.12, -0.72, 0.72);
      if (stepInput.hoverInput.brakeHold) {
        nextHover.speed = Math.min(15.5, nextHover.speed + 9.0 * clampedDt);
      }
    }

    // 4. Controlled, Buoyant Rotated-Cliff Lip Auto-Launch:
    //    Riding up a pitched floating cliff and leaving its front launch prow launches you gracefully toward the next island!
    const leftCliffLip =
      prevOnSurface &&
      preHit.cliff !== null &&
      preHit.cliff.pitch > 0.12 &&
      (postHit.cliff === null || postHit.cliff.id !== preHit.cliff.id) &&
      preHit.localZ < -preHit.cliff.halfLength * 0.45 &&
      nextHover.speed > 6.5 &&
      !stepInput.hoverInput.brakeHold;

    if (leftCliffLip && !jumped && preHit.cliff !== null) {
      cliffLipLaunched = true;
      nextHover.onSurface = false;
      nextHover.airTime = 0.001;
      const launchMult = isSpeedSurge ? 1.15 : isSlowCurse ? 0.80 : 1.0;
      const fx = -Math.sin(nextHover.yaw);
      const fz = -Math.cos(nextHover.yaw);
      const forwardSpd = clamp(
        Math.max(nextHover.speed, 13.0) * (isSlowCurse ? 0.78 : 1.04),
        10.0,
        isSpeedSurge ? 21.0 : 17.5,
      );
      nextHover.vx = fx * forwardSpd;
      nextHover.vz = fz * forwardSpd;
      nextHover.speed = forwardSpd;
      nextHover.vy = clamp(
        (Math.sin(preHit.cliff.pitch) * forwardSpd * 1.05 + 10.6) * launchMult,
        11.2,
        16.8,
      );
      nextHover.y = Math.max(nextHover.y, preHit.surface.surfaceY + 0.55);
      nextHover.boostTimer = Math.max(nextHover.boostTimer, 0.45);
      nextHover.squashVel = -5.2;
      nextHover.hoverFloatVel = 2.6;
      sky.landingBannerText = 'CLIFF LAUNCH!';
      sky.landingBannerRating = 'launch';
      sky.landingBannerTimer = 1.25;
    }

    // Boost standard manual jump gently on tilted cliffs so hopping cliff-to-cliff feels relaxed & generous
    if (jumped && preHit.cliff !== null) {
      const launchMult = isSpeedSurge ? 1.14 : isSlowCurse ? 0.82 : 1.0;
      nextHover.vy = clamp((nextHover.vy + 1.8) * launchMult, 10.8, 17.5);
    }

    // Track current cliff & unique cliffs landed
    if (nextHover.onSurface && postHit.cliff) {
      sky.currentCliffId = postHit.cliff.id;
      sky.currentTier = Math.max(0, postHit.cliff.tier);
      if (sky.lastLandedCliffId !== postHit.cliff.id) {
        sky.lastLandedCliffId = postHit.cliff.id;
        sky.cliffsLanded += 1;
        nextHover.score += 150 + postHit.cliff.tier * 35;
      }
    } else if (nextHover.onSurface) {
      sky.currentCliffId = null;
      sky.currentTier = 0;
    }
  }

  // --- Power-Up / Curse Orb Collection ---
  const px = nextHover.x;
  const py = nextHover.y + 0.6;
  const pz = nextHover.z;
  for (let i = 0; i < sky.powerUps.length; i += 1) {
    const orb = sky.powerUps[i];
    if (orb.respawnTimer > 0) continue;
    const dx = px - orb.x;
    const dy = py - orb.y;
    const dz = pz - orb.z;
    const hitR = orb.radius + (sky.bird.active ? 1.35 : 0.95);
    if (dx * dx + dy * dy + dz * dz <= hitR * hitR) {
      orb.respawnTimer = 14.0;
      pickedUp = orb.type;
      const act = activateSkyClimbPowerUp(sky, nextHover, orb.type);
      if (act.pathBuilt) pathBuilt = act.pathBuilt;
      if (act.birdEntered) birdTransformed = 'enter';
      break;
    }
  }

  // --- Sky Draft Updraft Ring Soaring Boost (buoyant & controllable!) ---
  for (let i = 0; i < sky.draftRings.length; i += 1) {
    const ring = sky.draftRings[i];
    if (ring.cooldown > 0) continue;
    const dx = px - ring.x;
    const dy = py - ring.y;
    const dz = pz - ring.z;
    const hitR = ring.radius + 1.45;
    if (dx * dx + dy * dy + dz * dz <= hitR * hitR) {
      ring.cooldown = 4.5;
      sky.ringsPassed += 1;
      ringTriggered = true;
      if (sky.bird.active) {
        sky.bird.vy = Math.max(sky.bird.vy + 4.2, 12.2);
        sky.bird.speed = Math.min(23, sky.bird.speed + 2.8);
        nextHover.score += 200;
      } else {
        const curSpd = Math.hypot(nextHover.vx, nextHover.vz);
        const boostSpd = clamp(Math.max(curSpd + 2.4, 14.2), 12.5, 20.5);
        const dirX = curSpd > 1.5 ? nextHover.vx / curSpd : -Math.sin(ring.yaw);
        const dirZ = curSpd > 1.5 ? nextHover.vz / curSpd : -Math.cos(ring.yaw);
        nextHover.vx = dirX * boostSpd;
        nextHover.vz = dirZ * boostSpd;
        nextHover.speed = boostSpd;
        nextHover.vy = Math.max(nextHover.vy + 4.0, 12.2);
        nextHover.boostTimer = Math.max(nextHover.boostTimer, 1.15);
        nextHover.combo = Math.min(8, nextHover.combo + 1);
        nextHover.score += 200 * nextHover.combo;
        nextHover.perfectPulse = 1.0;
      }
      sky.landingBannerText = 'SKY DRAFT +UP!';
      sky.landingBannerRating = 'ring';
      sky.landingBannerTimer = 1.45;
      break;
    }
  }

  // --- Next Higher Cliff Compass Bearing (guides rider effortlessly along the ascending spiral!) ---
  {
    const curYaw = sky.bird.active ? sky.bird.yaw : nextHover.yaw;
    let targetCliff: SkyClimbCliff | null = null;

    // 1. If starting on the base hills below Tier 1, point straight up the Hero Starter Cliff!
    if (sky.currentAltitude < 5.0 && sky.currentCliffId !== 'cliff-t0-hero') {
      targetCliff = sky.cliffs.find((c) => c.id === 'cliff-t0-hero') ?? null;
    }
    // 2. Otherwise aim cleanly at the next primary spiral cliff above our current altitude!
    if (!targetCliff) {
      const nextTier = Math.max(1, sky.currentTier + 1);
      const exactNext = sky.cliffs.find(
        (c) => c.role === 'primary' && c.tier === nextTier && c.id !== sky.currentCliffId,
      );
      if (exactNext && exactNext.y > nextHover.y - 2.0) {
        targetCliff = exactNext;
      }
    }
    // 3. Fallback: nearest higher cliff within 1.8m..18m above the rider
    if (!targetCliff) {
      let bestScore = Infinity;
      for (let i = 0; i < sky.cliffs.length; i += 1) {
        const c = sky.cliffs[i];
        if (c.id === sky.currentCliffId) continue;
        const dy = c.y - nextHover.y;
        if (dy < 1.8 || dy > 18.0) continue;
        const dist = Math.hypot(c.x - nextHover.x, c.z - nextHover.z);
        if (dist < 4 || dist > 110) continue;
        const roleBonus = c.role === 'primary' || c.role === 'starter' ? -22 : 0;
        const score = dist + Math.abs(dy - 6.5) * 1.4 + roleBonus;
        if (score < bestScore) {
          bestScore = score;
          targetCliff = c;
        }
      }
    }

    if (targetCliff) {
      const dx = targetCliff.x - nextHover.x;
      const dz = targetCliff.z - nextHover.z;
      const targetYaw = Math.atan2(-dx, -dz);
      // Signed degrees: negative = turn left, positive = turn right (matches CSS rotate clockwise!)
      sky.nextCliffBearingDeg = -wrapAngle(targetYaw - curYaw) * (180 / Math.PI);
      sky.nextCliffDist = Math.hypot(dx, dz);
    }
  }

  // --- Altitude Tracking, Infinite Tier Streaming & Continuous Fall Detection ---
  sky.currentAltitude = Math.max(0, nextHover.y - sky.baseY);
  if (sky.currentAltitude > sky.peakAltitude) {
    sky.peakAltitude = sky.currentAltitude;
  }
  if (sky.currentAltitude > sky.bestEverAltitude) {
    sky.bestEverAltitude = sky.currentAltitude;
  }
  if (nextHover.y > sky.fallDropPeakY) {
    sky.fallDropPeakY = nextHover.y;
  }

  // Detect meaningful fall (> 18m drop when touching down again) — NO forced reset, just an encouraging cue!
  if (nextHover.onSurface && sky.fallDropPeakY - nextHover.y >= 18.0) {
    const droppedMeters = Math.round(sky.fallDropPeakY - nextHover.y);
    sky.fallsCount += 1;
    sky.fallDropPeakY = nextHover.y;
    sky.fallNoticeText =
      sky.currentAltitude < 6
        ? `Fell ${droppedMeters}m to the hills — ride any low cliff to climb again!`
        : `Dropped ${droppedMeters}m — caught a lower cliff! Keep climbing!`;
    sky.fallNoticeTimer = 3.2;
    fellBack = true;
  } else if (nextHover.onSurface) {
    sky.fallDropPeakY = Math.max(nextHover.y, sky.fallDropPeakY - 4 * clampedDt);
  }

  // Stream infinite new cliff tiers well above the player's current height!
  const estimatedTier = Math.max(0, Math.floor(sky.currentAltitude / 6.5));
  const desiredTopTier = Math.max(24, estimatedTier + 14);
  const streamed = ensureSkyClimbTiers(sky, desiredTopTier, baseGroundHeightAt);

  return {
    hoverState: nextHover,
    skyState: sky,
    jumped,
    crestLaunched,
    cliffLipLaunched,
    ringTriggered,
    landedRating,
    pickedUp,
    birdTransformed,
    newTiersGenerated: streamed.newCliffs,
    newPowerUpsGenerated: streamed.newPowerUps,
    newRingsGenerated: streamed.newRings,
    pathBuilt,
    fellBack,
  };
}
