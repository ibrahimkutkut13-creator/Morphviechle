import {
  GOLDEN_CHAOS_EFFECTS,
  GoldenChaosEffectId,
  GoldenChaosEffectMeta,
  InkRaceOutcome,
  ROAD_HALF_WIDTH,
  RoadModifierType,
  RoadNode,
  WATER_LEVEL,
  rollGoldenChaosEffect,
} from './inkRoadMode';
import {
  computeBackflipSpinRate,
  expDamp,
  expDampAngle,
  stepSpring1D,
} from './hoverboardKinematics';

export type RoadInkType = 'speed' | 'aerial' | 'control';

export interface RoadInkTypeMeta {
  readonly id: RoadInkType;
  readonly label: string;
  readonly shortLabel: string;
  readonly keyHint: string;
  readonly colorHex: number;
  readonly emissiveHex: number;
  readonly cssHex: string;
  readonly rgb: readonly [number, number, number];
  readonly speedMult: number;
  readonly accelMult: number;
  readonly gripMult: number;
  readonly jumpMult: number;
  readonly perfectBoostMult: number;
  readonly description: string;
}

/**
 * Three distinct holographic ink road types for Drone + Hoverboard mode:
 * - Cyan ('speed'):   Blazing top speed & surge, slightly slippery carve
 * - Gold ('aerial'):  Higher launch pop & huge Perfect Landing speed bursts, slightly slippery
 * - Emerald ('control'): High lateral carving grip & effortless stability, steady pace
 */
export const ROAD_INK_TYPE_META: Readonly<Record<RoadInkType, RoadInkTypeMeta>> = {
  speed: {
    id: 'speed',
    label: 'Cyan Velocity',
    shortLabel: 'Speed',
    keyHint: '1',
    colorHex: 0x00e5ff,
    emissiveHex: 0x00b4d8,
    cssHex: '#00d8f5',
    rgb: [0.0, 0.9, 1.0],
    speedMult: 1.24,
    accelMult: 1.26,
    gripMult: 0.72,
    jumpMult: 1.0,
    perfectBoostMult: 1.09,
    description: 'Fastest hologram lane · slightly slippery carving',
  },
  aerial: {
    id: 'aerial',
    label: 'Gold Aero',
    shortLabel: 'Perfect+',
    keyHint: '2',
    colorHex: 0xffb824,
    emissiveHex: 0xf59e0b,
    cssHex: '#f59e0b',
    rgb: [1.0, 0.74, 0.14],
    speedMult: 1.06,
    accelMult: 1.06,
    gripMult: 0.76,
    jumpMult: 1.18,
    perfectBoostMult: 1.24,
    description: 'Higher jumps & massive Perfect Landing speed bursts · slippery',
  },
  control: {
    id: 'control',
    label: 'Emerald Grip',
    shortLabel: 'Control',
    keyHint: '3',
    colorHex: 0x22f09a,
    emissiveHex: 0x10b981,
    cssHex: '#10b981',
    rgb: [0.13, 0.94, 0.6],
    speedMult: 0.98,
    accelMult: 1.1,
    gripMult: 1.95,
    jumpMult: 1.02,
    perfectBoostMult: 1.1,
    description: 'Razor-sharp carving & easy control · steady speed',
  },
};

export const ROAD_INK_TYPE_ORDER: readonly RoadInkType[] = ['speed', 'aerial', 'control'];

export function cycleRoadInkType(current: RoadInkType, dir: 1 | -1 = 1): RoadInkType {
  const idx = ROAD_INK_TYPE_ORDER.indexOf(current);
  const next = (idx + dir + ROAD_INK_TYPE_ORDER.length) % ROAD_INK_TYPE_ORDER.length;
  return ROAD_INK_TYPE_ORDER[next];
}

export type LandingRating = 'crash' | 'rough' | 'ok' | 'perfect';

export interface HoverboardInput {
  steerX: number; // -1 (left) to +1 (right)
  jumpPressed: boolean; // tap to jump on road / coyote window
  flipHold: boolean; // hold in air to backflip (Space / A)
  dropHold: boolean; // S / Down / LT: crouch & drop faster in air (and smooth brake on road)
  airRoll: number; // -1 (tilt right) to +1 (tilt left)
  airPitch?: number; // -1 (nose down) to +1 (nose up / backflip) from joystick Y (NEVER R2!)
  airYaw?: number; // -1 (spin right) to +1 (spin left) in midair from joystick
  airStrafe?: number; // -1 (move left / L1) to +1 (move right / R1) in midair
  brakeHold?: boolean;
  boostHold?: boolean; // W / Up / R2: forward movement / throttle ONLY (never flips in air!)
  autoCruise?: boolean; // Mobile / touch mode: smooth automatic forward gliding unless braking
  /** World-space direct movement direction (Left Stick / WASD relative to camera) — moves the board & auto-rotates heading! */
  directMoveX?: number;
  directMoveZ?: number;
  /** Automatically aligns roll & pitch in midair and rotates board smoothly into movement direction (zero manual tilt buttons needed!) */
  autoAlign?: boolean;
}

export interface LandingPreview {
  visible: boolean;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  slopePitch: number;
  slopeRoll: number;
  rating: LandingRating;
  rollHint: -1 | 0 | 1; // +1 = tilt left (Q), -1 = tilt right (E)
  isVoid: boolean;
  colorHex: number;
  cssColor: string;
  hudText: string;
}

export interface HoverboardState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  speed: number;
  yaw: number; // 0 = -Z, + = left (matches FlightWorld & Kart convention)
  yawRate?: number; // smoothly damped angular turn velocity (rad/s) for silky carving
  pitch: number; // nose pitch (+ = nose up, backflip rotates +pitch)
  roll: number; // sideways board tilt (match ground bank!)
  lean: number; // visual carving lean
  carveVel?: number; // rate of change of lean for edge-transfer upper-body anticipation
  perfectPulse?: number; // 0..1 celebratory pulse after landing a Perfect trick
  smoothSteer: number; // exponentially damped carve input (-1..+1) for silky turn-in/out
  smoothDirectX?: number; // smoothly slew-damped direct movement X preventing 180-deg snap on stick reversal
  smoothDirectZ?: number; // smoothly slew-damped direct movement Z preventing 180-deg snap on stick reversal
  carveEnergy: number; // 0..1 flowing carve intensity (drives edge light trails)
  hoverFloat: number; // magnetic air-cushion spring vertical offset
  hoverFloatVel: number; // magnetic air-cushion spring velocity
  tuck: number; // 0..1 backflip tuck
  dropCrouch: number; // 0..1 fast-drop crouch
  throttleBoost: number; // 0..1 forward aero-tuck posture (W / Up / RT)
  squash: number; // spring-damper rider landing squash
  squashVel: number;
  onSurface: boolean;
  onRoad: boolean;
  isSubmerged: boolean;
  airTime: number;
  totalAirTime: number;
  flipRot: number;
  flipAngularVel?: number;
  rollFlipRot?: number;
  rollSpinRate?: number;
  recentClimbPitch?: number;
  crestPopCharge?: number;
  jumpQueue: number;
  currentRoadType: RoadInkType;
  progressDist: number;
  elapsedTime: number;
  score: number;
  combo: number;
  comboTimer: number;
  perfectStreak: number;
  flipsLanded: number;
  lastLandingRating: LandingRating | null;
  lastLandingText: string;
  lastLandingTimer: number;
  boostTimer: number;
  boostsHit: number;
  lastBoostNodeIdx: number;
  activeModifier: RoadModifierType | null;
  activeModifierTimer: number;
  activeChaosEffect: GoldenChaosEffectId | null;
  chronoPulseAccum: number;
  downhillOverdrive: number;
  downhillMomentumTimer: number;
  safeX: number;
  safeY: number;
  safeZ: number;
  safeYaw: number;
  safeDist: number;
  crashed: boolean;
  crashTimer: number;
  finished: boolean;
  raceOutcome: InkRaceOutcome;
}

export interface HoverboardStepResult {
  next: HoverboardState;
  jumped: boolean;
  crestLaunched?: boolean;
  landedRating: LandingRating | null;
  flipsCount: number;
  perfectLanded: boolean;
  hitBoostPad: boolean;
  hitModifier: RoadModifierType | null;
  hitChaosEffect: GoldenChaosEffectMeta | null;
  downhillRushTriggered: boolean;
  crashedNow: boolean;
  finishedNow: boolean;
}

const TAU = Math.PI * 2;
const PI = Math.PI;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function normalizeAngle(a: number): number {
  return ((((a + PI) % TAU) + TAU) % TAU) - PI;
}

/**
 * Rates the landing alignment error (in radians) between board pitch/roll and surface slope.
 * Closely mirrors Sword of the Sea's rewarding risk/reward tiers.
 */
export function rateLandingError(errRad: number): LandingRating {
  if (errRad < 0.34) return 'perfect';
  if (errRad < 0.72) return 'ok';
  if (errRad < 1.28) return 'rough';
  return 'crash';
}

interface RoadSurfaceHit {
  onRoad: boolean;
  y: number;
  nx: number;
  ny: number;
  nz: number;
  dist: number;
  lateralOffset: number;
  roadType: RoadInkType;
  nodeIdx: number;
  tangentX: number;
  tangentY: number;
  tangentZ: number;
}

/**
 * Evaluates whether world position (x, y, z) lies over a continuous (non-gap) hologram road segment.
 */
export function queryHoverboardRoadSurface(
  nodes: readonly RoadNode[],
  x: number,
  y: number,
  z: number,
  hintDist?: number,
): RoadSurfaceHit {
  const count = nodes.length;
  if (count < 2) {
    return {
      onRoad: false,
      y: -999,
      nx: 0,
      ny: 1,
      nz: 0,
      dist: 0,
      lateralOffset: 999,
      roadType: 'speed',
      nodeIdx: 0,
      tangentX: 0,
      tangentY: 0,
      tangentZ: -1,
    };
  }

  let bestScore = Infinity;
  let bestHit: RoadSurfaceHit | null = null;
  // Exact physical road edge (no invisible magnetic skirt beyond the rendered hologram deck!)
  const maxLat = ROAD_HALF_WIDTH + 0.08;

  for (let i = 0; i < count - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    // Respect intentional Hold-to-Ink gaps: never bridge across a gapBreak!
    if (b.gapBreak) continue;

    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const abz = b.z - a.z;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 0.0001) continue;

    const t = clamp(((x - a.x) * abx + (z - a.z) * abz) / lenSq, 0, 1);
    const cx = a.x + abx * t;
    const cy = a.y + aby * t;
    const cz = a.z + abz * t;

    const len3 = Math.max(0.001, Math.hypot(abx, aby, abz));
    const tx = abx / len3;
    const ty = aby / len3;
    const tz = abz / len3;

    // Unrotated horizontal right & slope-up frame
    const hLen = Math.max(0.001, Math.hypot(abx, abz));
    const r0x = -abz / hLen;
    const r0z = abx / hLen;
    let u0x = -r0z * ty;
    let u0y = r0z * tx - r0x * tz;
    let u0z = r0x * ty;
    const u0Len = Math.max(0.001, Math.hypot(u0x, u0y, u0z));
    u0x /= u0Len;
    u0y /= u0Len;
    u0z /= u0Len;
    if (u0y < 0) {
      u0x = -u0x;
      u0y = -u0y;
      u0z = -u0z;
    }

    // Rotate (R0, U0) by interpolated road bank `roll` so banked/corkscrew roads match the flyer's exact 3D tilt!
    const aRoll = a.roll ?? 0;
    const bRoll = b.roll ?? 0;
    const segRoll = aRoll + normalizeAngle(bRoll - aRoll) * t;
    const cosR = Math.cos(segRoll);
    const sinR = Math.sin(segRoll);
    const rx = r0x * cosR + u0x * sinR;
    const ry = u0y * sinR;
    const rz = r0z * cosR + u0z * sinR;
    const nx = u0x * cosR - r0x * sinR;
    const ny = u0y * cosR;
    const nz = u0z * cosR - r0z * sinR;

    const dx = x - cx;
    const dyRaw = y - cy;
    const dz = z - cz;
    const latSigned = dx * rx + dyRaw * ry + dz * rz;
    const longExcess = dx * tx + dyRaw * ty + dz * tz;
    if (Math.abs(latSigned) > maxLat || Math.hypot(latSigned, longExcess) > maxLat) continue;

    // Deck surface height at this lateral position along the rotated cross-section
    const deckY = cy + ry * latSigned;
    const dy = y - deckY;
    const normalDist = dx * nx + dyRaw * ny + dz * nz;
    // Tight underside cutoff so riders who fall below the road never snap back up through the deck!
    if (dy < -0.75 && normalDist < -0.75) continue;

    const segDist = a.dist + (b.dist - a.dist) * t;
    const hintPenalty =
      hintDist !== undefined ? Math.min(80, Math.abs(segDist - hintDist)) * 0.08 : 0;
    const vertPenalty = Math.abs(Math.abs(segRoll) > 0.35 ? normalDist : dy) * 0.65;
    const score = latSigned * latSigned + vertPenalty * vertPenalty + hintPenalty * hintPenalty;

    if (score < bestScore) {
      bestScore = score;
      const roadType: RoadInkType = (t < 0.5 ? a.roadType : b.roadType) ?? a.roadType ?? 'speed';
      bestHit = {
        onRoad: true,
        y: deckY,
        nx,
        ny,
        nz,
        dist: segDist,
        lateralOffset: latSigned,
        roadType,
        nodeIdx: t < 0.5 ? i : i + 1,
        tangentX: tx,
        tangentY: ty,
        tangentZ: tz,
      };
    }
  }

  if (bestHit) return bestHit;

  // Fallback: compute closest progress distance even while airborne over a gap
  let closestDist = hintDist ?? 0;
  let minD2 = Infinity;
  let closestType: RoadInkType = 'speed';
  for (let i = 0; i < count; i++) {
    const n = nodes[i];
    const d2 = (x - n.x) ** 2 + (z - n.z) ** 2;
    if (d2 < minD2) {
      minD2 = d2;
      closestDist = n.dist;
      closestType = n.roadType ?? 'speed';
    }
  }

  return {
    onRoad: false,
    y: -999,
    nx: 0,
    ny: 1,
    nz: 0,
    dist: closestDist,
    lateralOffset: Math.sqrt(minD2),
    roadType: closestType,
    nodeIdx: 0,
    tangentX: 0,
    tangentY: 0,
    tangentZ: -1,
  };
}

/**
 * Computes slope pitch and sideways roll matching a surface normal for heading `yaw`
 * (where forward = (-sin(yaw), 0, -cos(yaw)), matching FlightWorld & Three.js YXZ Euler).
 */
export function computeSlopePitchAndRoll(
  nx: number,
  ny: number,
  nz: number,
  yaw: number,
): { slopePitch: number; slopeRoll: number } {
  let fx = -Math.sin(yaw);
  let fy = 0;
  let fz = -Math.cos(yaw);
  const fn = fx * nx + fz * nz;
  fx -= nx * fn;
  fy -= ny * fn;
  fz -= nz * fn;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl;
  fy /= fl;
  fz /= fl;

  // Right vector = cross(forward, normal)
  const rx = fy * nz - fz * ny;
  const ry = fz * nx - fx * nz;
  const rz = fx * ny - fy * nx;
  const rl = Math.hypot(rx, ry, rz) || 1;

  const slopePitch = Math.asin(clamp(fy, -1, 1));
  // Full-circle atan2 roll (never clamps at ±90°!) so riders match steep banks, vertical walls & corkscrews!
  const slopeRoll = Math.atan2(ry / rl, ny);
  return { slopePitch, slopeRoll };
}

export function createInitialHoverboardState(nodes: readonly RoadNode[]): HoverboardState {
  const n0 = nodes[0] ?? { x: 0, y: 12, z: 0, dist: 0, isBoost: false };
  const n1 = nodes[1] ?? { x: n0.x, y: n0.y, z: n0.z - 10, dist: 10, isBoost: false };
  const yaw = Math.atan2(-(n1.x - n0.x), -(n1.z - n0.z));
  const launchSpd = 12.5;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const startType: RoadInkType = n0.roadType ?? 'speed';

  return {
    x: n0.x,
    y: n0.y + 0.35,
    z: n0.z,
    vx: fx * launchSpd,
    vy: 0,
    vz: fz * launchSpd,
    speed: launchSpd,
    yaw,
    pitch: 0,
    roll: 0,
    lean: 0,
    carveVel: 0,
    perfectPulse: 0,
    smoothSteer: 0,
    carveEnergy: 0,
    hoverFloat: 0,
    hoverFloatVel: 0,
    tuck: 0,
    dropCrouch: 0,
    throttleBoost: 0,
    squash: 0,
    squashVel: 0,
    onSurface: true,
    onRoad: true,
    isSubmerged: n0.y < WATER_LEVEL - 0.15,
    airTime: 0,
    totalAirTime: 0,
    flipRot: 0,
    flipAngularVel: 0,
    rollFlipRot: 0,
    rollSpinRate: 0,
    recentClimbPitch: 0,
    crestPopCharge: 0,
    jumpQueue: 0,
    currentRoadType: startType,
    progressDist: 0,
    elapsedTime: 0,
    score: 0,
    combo: 0,
    comboTimer: 0,
    perfectStreak: 0,
    flipsLanded: 0,
    lastLandingRating: null,
    lastLandingText: '',
    lastLandingTimer: 0,
    boostTimer: 0,
    boostsHit: 0,
    lastBoostNodeIdx: -10,
    activeModifier: null,
    activeModifierTimer: 0,
    activeChaosEffect: null,
    chronoPulseAccum: 0,
    downhillOverdrive: 0,
    downhillMomentumTimer: 0,
    safeX: n0.x,
    safeY: n0.y + 0.4,
    safeZ: n0.z,
    safeYaw: yaw,
    safeDist: 0,
    crashed: false,
    crashTimer: 0,
    finished: false,
    raceOutcome: 'racing',
  };
}

/**
 * Predicts the airborne hoverboard's landing ring position, normal, rating, and tilt hint.
 */
export function predictHoverboardLanding(
  state: HoverboardState,
  nodes: readonly RoadNode[],
  dropHold: boolean,
  groundHeightFn?: (x: number, z: number) => number,
): LandingPreview {
  if (state.onSurface || state.crashed || state.finished || state.airTime < 0.1) {
    return {
      visible: false,
      x: state.x,
      y: state.y,
      z: state.z,
      nx: 0,
      ny: 1,
      nz: 0,
      slopePitch: 0,
      slopeRoll: 0,
      rating: 'perfect',
      rollHint: 0,
      isVoid: false,
      colorHex: 0x4dff88,
      cssColor: '#4dff88',
      hudText: '',
    };
  }

  let px = state.x;
  let py = state.y;
  let pz = state.z;
  let vy = state.vy;
  const grav = 16.5 + (dropHold ? 42.0 : 0);
  const stepDt = 0.05;

  for (let t = 0; t < 4.5; t += stepDt) {
    px += state.vx * stepDt;
    pz += state.vz * stepDt;
    py += vy * stepDt;
    vy -= grav * stepDt;

    const roadHit = queryHoverboardRoadSurface(nodes, px, py, pz, state.progressDist);
    if (roadHit.onRoad && py <= roadHit.y + 0.35) {
      const { slopePitch, slopeRoll } = computeSlopePitchAndRoll(
        roadHit.nx,
        roadHit.ny,
        roadHit.nz,
        state.yaw,
      );
      const roadYaw = Math.atan2(-roadHit.tangentX, -roadHit.tangentZ);
      const dd = normalizeAngle(state.pitch - slopePitch);
      const dr = normalizeAngle(state.roll - slopeRoll);
      const dyaw = normalizeAngle(state.yaw - roadYaw);
      const rating = rateLandingError(Math.hypot(dd, dr, dyaw * 0.55));
      const rollHint: -1 | 0 | 1 =
        rating !== 'perfect' && Math.abs(dr) > 0.16 ? (dr > 0 ? -1 : 1) : 0;
      const colorHex =
        rating === 'perfect'
          ? 0x4dff88
          : rating === 'ok'
            ? 0xffe14d
            : rating === 'rough'
              ? 0xff9d3b
              : 0xff4545;
      const cssColor =
        rating === 'perfect'
          ? '#4dff88'
          : rating === 'ok'
            ? '#ffe14d'
            : rating === 'rough'
              ? '#ff9d3b'
              : '#ff5252';
      const baseLabel =
        rating === 'perfect'
          ? 'PERFECT'
          : rating === 'ok'
            ? 'OK'
            : rating === 'rough'
              ? 'ROUGH'
              : 'CRASH';
      const hintStr = rollHint === 1 ? ' · ◀ TILT Q' : rollHint === -1 ? ' · TILT E ▶' : '';
      return {
        visible: true,
        x: px,
        y: roadHit.y + 0.25,
        z: pz,
        nx: roadHit.nx,
        ny: roadHit.ny,
        nz: roadHit.nz,
        slopePitch,
        slopeRoll,
        rating,
        rollHint,
        isVoid: false,
        colorHex,
        cssColor,
        hudText: `${baseLabel}${hintStr}`,
      };
    }

    if (groundHeightFn) {
      const g = Math.max(groundHeightFn(px, pz), WATER_LEVEL);
      if (py <= g + 0.2) {
        return {
          visible: false,
          x: px,
          y: g,
          z: pz,
          nx: 0,
          ny: 1,
          nz: 0,
          slopePitch: 0,
          slopeRoll: 0,
          rating: 'crash',
          rollHint: 0,
          isVoid: true,
          colorHex: 0xff6b6b,
          cssColor: '#ff7b7b',
          hudText: 'OFF DECK · HOLD DROP (S)',
        };
      }
    }
  }

  return {
    visible: false,
    x: px,
    y: py,
    z: pz,
    nx: 0,
    ny: 1,
    nz: 0,
    slopePitch: 0,
    slopeRoll: 0,
    rating: 'crash',
    rollHint: 0,
    isVoid: true,
    colorHex: 0xff6b6b,
    cssColor: '#ff7b7b',
    hudText: 'VOID · HOLD DROP (S)',
  };
}

/**
 * Pure simulation step for the Hoverboard surfing along 3-color hologram roads (with jump gaps!).
 * Preserves Sword of the Sea's signature jump, midair backflip, crouch-drop, air-tilt,
 * Perfect/OK/Rough/Crash landing ratings, plus 3-color road physics & Golden Wildcards.
 */
export function stepHoverboardOnRoad(
  prev: HoverboardState,
  nodes: readonly RoadNode[],
  input: HoverboardInput,
  rawDt: number,
  groundHeightFn?: (x: number, z: number) => number,
  guardrailsEnabled = false,
  chaosRollOverride?: number,
): HoverboardStepResult {
  const dt = clamp(rawDt, 0.001, 0.045);

  if (prev.finished || nodes.length < 2) {
    return {
      next: prev,
      jumped: false,
      landedRating: null,
      flipsCount: 0,
      perfectLanded: false,
      hitBoostPad: false,
      hitModifier: null,
      hitChaosEffect: null,
      downhillRushTriggered: false,
      crashedNow: false,
      finishedNow: false,
    };
  }

  // Handle brief wipeout crash recovery (respawn cleanly at last safe hologram road spot!)
  if (prev.crashed) {
    const nextCrashTimer = prev.crashTimer - dt;
    if (nextCrashTimer <= 0) {
      const rSpd = 13.5;
      const fx = -Math.sin(prev.safeYaw);
      const fz = -Math.cos(prev.safeYaw);
      return {
        next: {
          ...prev,
          x: prev.safeX,
          y: prev.safeY + 0.9,
          z: prev.safeZ,
          vx: fx * rSpd,
          vy: 0,
          vz: fz * rSpd,
          speed: rSpd,
          yaw: prev.safeYaw,
          pitch: 0,
          roll: 0,
          smoothSteer: 0,
          carveEnergy: 0,
          hoverFloat: 0,
          hoverFloatVel: 0,
          onSurface: false,
          airTime: 0,
          totalAirTime: 0,
          flipRot: 0,
          crashed: false,
          crashTimer: 0,
          combo: 0,
          perfectStreak: 0,
          lastLandingText: 'Back on Board!',
          lastLandingTimer: 1.2,
          elapsedTime: prev.elapsedTime + dt,
        },
        jumped: false,
        landedRating: null,
        flipsCount: 0,
        perfectLanded: false,
        hitBoostPad: false,
        hitModifier: null,
        hitChaosEffect: null,
        downhillRushTriggered: false,
        crashedNow: false,
        finishedNow: false,
      };
    }
    return {
      next: {
        ...prev,
        crashTimer: nextCrashTimer,
        elapsedTime: prev.elapsedTime + dt,
        lastLandingTimer: Math.max(0, prev.lastLandingTimer - dt),
      },
      jumped: false,
      landedRating: null,
      flipsCount: 0,
      perfectLanded: false,
      hitBoostPad: false,
      hitModifier: null,
      hitChaosEffect: null,
      downhillRushTriggered: false,
      crashedNow: false,
      finishedNow: false,
    };
  }

  let x = prev.x;
  let y = prev.y;
  let z = prev.z;
  let vx = prev.vx;
  let vy = prev.vy;
  let vz = prev.vz;
  let yaw = prev.yaw;
  let pitch = prev.pitch;
  let roll = prev.roll;
  let onSurface = prev.onSurface;
  let onRoad = prev.onRoad;
  let airTime = prev.airTime;
  let totalAirTime = prev.totalAirTime;
  let flipRot = prev.flipRot;
  let flipAngularVel = prev.flipAngularVel ?? 0;
  let rollFlipRot = prev.rollFlipRot ?? 0;
  let rollSpinRate = prev.rollSpinRate ?? 0;
  let recentClimbPitch = prev.recentClimbPitch ?? 0;
  let crestPopCharge = prev.crestPopCharge ?? 0;
  let jumpQueue = Math.max(0, prev.jumpQueue - dt);
  if (input.jumpPressed) jumpQueue = 0.16;

  let currentRoadType = prev.currentRoadType;
  let progressDist = prev.progressDist;
  let score = prev.score;
  let combo = prev.combo;
  let comboTimer = Math.max(0, prev.comboTimer - dt);
  if (comboTimer <= 0) combo = 0;
  let perfectStreak = prev.perfectStreak;
  let flipsLanded = prev.flipsLanded;
  let lastLandingRating = prev.lastLandingRating;
  let lastLandingText = prev.lastLandingText;
  let lastLandingTimer = Math.max(0, prev.lastLandingTimer - dt);
  let boostTimer = Math.max(0, prev.boostTimer - dt);
  let boostsHit = prev.boostsHit;
  let lastBoostNodeIdx = prev.lastBoostNodeIdx;
  let activeModifier = prev.activeModifier;
  let activeModifierTimer = Math.max(0, prev.activeModifierTimer - dt);
  let activeChaosEffect = prev.activeChaosEffect;
  let chronoPulseAccum = prev.chronoPulseAccum + dt;
  if (activeModifierTimer <= 0) {
    activeModifier = null;
    activeChaosEffect = null;
    chronoPulseAccum = 0;
  }
  let downhillOverdrive = prev.downhillOverdrive;
  let downhillMomentumTimer = Math.max(0, prev.downhillMomentumTimer - dt);

  let safeX = prev.safeX;
  let safeY = prev.safeY;
  let safeZ = prev.safeZ;
  let safeYaw = prev.safeYaw;
  let safeDist = prev.safeDist;

  let squash = prev.squash;
  let squashVel = prev.squashVel;
  let hoverFloat = prev.hoverFloat ?? 0;
  let hoverFloatVel = prev.hoverFloatVel ?? 0;
  let smoothSteer = prev.smoothSteer ?? 0;
  let carveEnergy = prev.carveEnergy ?? 0;
  let perfectPulse = Math.max(0, (prev.perfectPulse ?? 0) - dt * 1.15);

  let jumped = false;
  let crestLaunched = false;
  let landedRating: LandingRating | null = null;
  let flipsCount = 0;
  let perfectLanded = false;
  let hitBoostPad = false;
  let hitModifier: RoadModifierType | null = null;
  let hitChaosEffect: GoldenChaosEffectMeta | null = null;
  let downhillRushTriggered = false;
  let crashedNow = false;
  let finishedNow = false;

  const mirrorFlip = activeChaosEffect === 'mirror-steer' ? -1 : 1;
  const rawSteerX = clamp(input.steerX * mirrorFlip, -1, 1);
  // Silky progressive carve input smoothing (fast responsive turn-in, fluid weighted release)
  smoothSteer = expDamp(
    smoothSteer,
    rawSteerX,
    onSurface ? (Math.abs(rawSteerX) > 0.05 ? 14.5 : 11.5) : 9.0,
    dt,
  );
  const steerX = smoothSteer;
  const roadMeta = ROAD_INK_TYPE_META[currentRoadType];

  // 1. Jump check (on surface or within 0.12s coyote grace window!)
  if (jumpQueue > 0 && (onSurface || airTime < 0.12)) {
    const roadUnder = queryHoverboardRoadSurface(nodes, x, y, z, progressDist);
    const nx = roadUnder.onRoad ? roadUnder.nx : 0;
    const ny = roadUnder.onRoad ? roadUnder.ny : 1;
    const nz = roadUnder.onRoad ? roadUnder.nz : 0;
    const jumpPower =
      14.2 *
      roadMeta.jumpMult *
      (activeModifier === 'moon-bounce' || activeChaosEffect === 'zero-g-glide' ? 1.24 : 1.0);
    vx += nx * jumpPower;
    vy = Math.max(vy, 0) + ny * jumpPower;
    vz += nz * jumpPower;
    jumpQueue = 0;
    onSurface = false;
    airTime = 0.14;
    totalAirTime = 0;
    flipRot = 0;
    flipAngularVel = 0;
    rollFlipRot = 0;
    rollSpinRate = 0;
    recentClimbPitch = 0;
    crestPopCharge = 0;
    squashVel = -5.2; // explosive upward takeoff extension before settling
    hoverFloatVel = 2.8;
    jumped = true;
  }

  const wasOnSurface = onSurface;
  airTime = onSurface ? 0 : airTime + dt;

  // 2. Gravity (free non-magnetic physics — no artificial downSlopeStick gluing board to crests!)
  const lowGrav = activeModifier === 'moon-bounce' || activeChaosEffect === 'zero-g-glide';
  const baseGrav = lowGrav ? 10.2 : 16.2;
  const dropExtra = !onSurface && input.dropHold ? 38.0 : 0;
  vy -= (baseGrav + dropExtra) * dt;

  // 3. Responsive Surfing Carve Steering + Free Left/Right Air-Aiming & Yaw Control
  const gripFactor =
    roadMeta.gripMult *
    (activeModifier === 'magnet-grip' || activeChaosEffect === 'aqua-phase'
      ? 1.5
      : activeChaosEffect === 'ice-skater'
        ? 0.56
        : 1.0);
  if (onSurface) {
    const carveRate = 1.9 + clamp(gripFactor, 0.55, 2.0) * 0.54;
    yaw -= steerX * carveRate * dt;
  } else {
    // Full free air movement (direct stick move / L1-R1 airStrafe / A-D steerX)
    const airStrafe = clamp(input.airStrafe ?? 0, -1, 1);
    const airYawIn = clamp(input.airYaw ?? 0, -1, 1);
    const dmx = input.directMoveX ?? 0;
    const dmz = input.directMoveZ ?? 0;
    const dmMag = Math.hypot(dmx, dmz);
    if (dmMag > 0.06) {
      const clampedMag = Math.min(1, dmMag);
      const ndx = dmx / dmMag;
      const ndz = dmz / dmMag;
      vx += ndx * clampedMag * 15.5 * dt;
      vz += ndz * clampedMag * 15.5 * dt;
      // Smoothly auto-rotate heading toward velocity/movement direction when autoAlign is active
      if (input.autoAlign) {
        const targetAirYaw = Math.atan2(-vx, -vz);
        yaw = expDampAngle(yaw, targetAirYaw, 5.2, dt);
      }
    } else {
      const lateralMove = clamp(airStrafe !== 0 ? airStrafe : steerX, -1, 1);
      const dYaw = (-steerX * 1.35 + airYawIn * 2.55) * dt;
      if (Math.abs(steerX) > 0.02) {
        const vRot = -steerX * 1.15 * dt;
        const c = Math.cos(vRot);
        const s = Math.sin(vRot);
        const nvx = vx * c + vz * s;
        const nvz = -vx * s + vz * c;
        vx = nvx;
        vz = nvz;
      }
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      vx += rx * lateralMove * 14.8 * dt;
      vz += rz * lateralMove * 14.8 * dt;
      yaw += dYaw;
      if (input.autoAlign) {
        const horizSpd = Math.hypot(vx, vz);
        if (horizSpd > 2.5) {
          yaw = expDampAngle(yaw, Math.atan2(-vx, -vz), 4.2, dt);
        }
      }
    }
  }

  // 4. Integrate position
  x += vx * dt;
  y += vy * dt;
  z += vz * dt;

  // 5. Query hologram road surface below / around rider
  const hit = queryHoverboardRoadSurface(nodes, x, y, z, progressDist);
  const isSubmergedNow = y < WATER_LEVEL - 0.15;

  // Guardrail soft bounce when enabled
  if (guardrailsEnabled && hit.onRoad && Math.abs(hit.lateralOffset) > ROAD_HALF_WIDTH - 0.65) {
    const sign = Math.sign(hit.lateralOffset) || 1;
    const excess = Math.abs(hit.lateralOffset) - (ROAD_HALF_WIDTH - 0.65);
    const hLen = Math.max(0.001, Math.hypot(hit.tangentX, hit.tangentZ));
    const rx = -hit.tangentZ / hLen;
    const rz = hit.tangentX / hLen;
    x -= rx * sign * excess;
    z -= rz * sign * excess;
    const vLat = vx * rx + vz * rz;
    if (vLat * sign > 0) {
      vx -= rx * vLat * 1.15;
      vz -= rz * vLat * 1.15;
    }
  }

  const touchingRoad =
    hit.onRoad && y <= hit.y + 0.45 && y >= hit.y - 0.65 && (wasOnSurface || vy <= 2.2);

  if (touchingRoad) {
    onRoad = true;
    currentRoadType = hit.roadType;
    const curMeta = ROAD_INK_TYPE_META[currentRoadType];
    const { slopePitch, slopeRoll } = computeSlopePitchAndRoll(hit.nx, hit.ny, hit.nz, yaw);
    const targetDeckY = hit.y + 0.18;
    // Smooth height tracking while riding (absorbs slope kinks cleanly)
    if (wasOnSurface) {
      y = expDamp(y, targetDeckY, 24.0, dt);
    } else {
      y = targetDeckY;
    }

    // 3-Axis Landing Evaluation (pitch, roll & yaw vs road surface!)
    if (!wasOnSurface && totalAirTime > 0.18) {
      const roadYaw = Math.atan2(-hit.tangentX, -hit.tangentZ);
      const dd = normalizeAngle(pitch - slopePitch);
      const dr = normalizeAngle(roll - slopeRoll);
      const dyaw = normalizeAngle(yaw - roadYaw);
      const rating = rateLandingError(Math.hypot(dd, dr, dyaw * 0.55));
      const pitchFlips = Math.max(0, Math.floor((flipRot + 1.55) / TAU));
      const barrelFlips = Math.max(0, Math.floor((rollFlipRot + 1.55) / TAU));
      flipsCount = pitchFlips + barrelFlips;
      landedRating = rating;
      pitch = slopePitch + dd * 0.35;
      roll = slopeRoll + dr * 0.35;
      flipRot = 0;
      rollFlipRot = 0;
      rollSpinRate = 0;
      totalAirTime = 0;
      if (rating === 'perfect') perfectPulse = 1.0;

      if (rating === 'crash') {
        crashedNow = true;
        combo = 0;
        perfectStreak = 0;
        vx *= 0.25;
        vy = 0;
        vz *= 0.25;
        lastLandingRating = 'crash';
        lastLandingText = 'CRASH! Align board with slope';
        lastLandingTimer = 1.6;
        return {
          next: {
            ...prev,
            x,
            y,
            z,
            vx,
            vy,
            vz,
            speed: Math.hypot(vx, vz),
            yaw,
            pitch,
            roll,
            onSurface: true,
            onRoad: true,
            isSubmerged: isSubmergedNow,
            airTime: 0,
            totalAirTime: 0,
            flipRot: 0,
            currentRoadType,
            progressDist: Math.max(progressDist, hit.dist),
            elapsedTime: prev.elapsedTime + dt,
            score,
            combo: 0,
            comboTimer: 0,
            perfectStreak: 0,
            lastLandingRating: 'crash',
            lastLandingText,
            lastLandingTimer,
            crashed: true,
            crashTimer: 1.15,
          },
          jumped,
          landedRating: 'crash',
          flipsCount: 0,
          perfectLanded: false,
          hitBoostPad: false,
          hitModifier: null,
          hitChaosEffect: null,
          downhillRushTriggered: false,
          crashedNow: true,
          finishedNow: false,
        };
      }

      squashVel = rating === 'perfect' ? 4.4 : rating === 'ok' ? 6.0 : 8.2;
      hoverFloatVel = rating === 'perfect' ? -2.2 : rating === 'ok' ? -3.1 : -4.2;
      if (rating === 'rough') {
        combo = 0;
        perfectStreak = 0;
        vx *= 0.72;
        vy *= 0.72;
        vz *= 0.72;
        lastLandingRating = 'rough';
        lastLandingText = 'ROUGH · Speed Lost';
        lastLandingTimer = 1.5;
      } else {
        let pts = 0;
        let label = '';
        if (flipsCount > 0) {
          pts += flipsCount * 350;
          flipsLanded += flipsCount;
          label = flipsCount > 1 ? `${flipsCount}× Backflip` : 'Backflip';
          combo += flipsCount;
          comboTimer = 4.5;
        } else if (prev.totalAirTime > 0.9) {
          pts += 100;
          label = 'Big Air';
        }

        if (rating === 'perfect') {
          perfectLanded = true;
          perfectStreak += 1;
          // Gold Aerial road gives a MASSIVE Perfect Landing speed burst!
          const perfMult =
            curMeta.perfectBoostMult +
            Math.min(0.14, (perfectStreak - 1) * (currentRoadType === 'aerial' ? 0.035 : 0.02));
          vx *= perfMult;
          vy *= perfMult;
          vz *= perfMult;
          boostTimer = Math.max(boostTimer, currentRoadType === 'aerial' ? 2.1 : 1.25);
          pts += 180 * perfectStreak;
          label = `${label ? `${label} · ` : ''}PERFECT ×${perfectStreak}${
            currentRoadType === 'aerial' ? ' (GOLD BOOST!)' : ''
          }`;
          combo = Math.max(1, combo);
          comboTimer = 4.5;
        } else {
          perfectStreak = 0;
          label = label || 'Clean Landing';
        }

        if (pts > 0) {
          const gained = Math.round(pts * (1 + combo * 0.25));
          score += gained;
          lastLandingText = `${label} +${gained}`;
        } else {
          lastLandingText = label;
        }
        lastLandingRating = rating;
        lastLandingTimer = 1.75;
      }
    }

    // Project velocity onto road plane & carve toward heading (road grip determines slip!)
    const vn = vx * hit.nx + vy * hit.ny + vz * hit.nz;
    if (vn < 0) {
      vx -= hit.nx * vn;
      vy -= hit.ny * vn;
      vz -= hit.nz * vn;
    }

    // Non-magnetic road riding: zero automatic yaw magnet pulling rider back to road centerline!
    let fx = -Math.sin(yaw);
    let fy = 0;
    let fz = -Math.cos(yaw);
    const fn = fx * hit.nx + fz * hit.nz;
    fx -= hit.nx * fn;
    fy -= hit.ny * fn;
    fz -= hit.nz * fn;
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl;
    fy /= fl;
    fz /= fl;

    const vf = Math.max(6.5, vx * fx + vy * fy + vz * fz);
    // Lateral carving grip: Emerald Control road snaps tightly; Cyan & Gold carve with surf flow!
    const latGripK = clamp((3.8 + gripFactor * 3.6) * dt, 0, 1);
    vx -= (vx - fx * vf) * latGripK;
    vy -= (vy - fy * vf) * latGripK;
    vz -= (vz - fz * vf) * latGripK;

    // Asymmetric uphill / downhill gravity momentum (rewarding without runaway speed)
    const signedSlope = clamp(fy, -0.55, 0.55);
    const prevOverdrive = downhillOverdrive;
    if (signedSlope < -0.025) {
      const diveGrav =
        (activeChaosEffect === 'heavy-anvil' ? 36.0 : 24.0) * (-signedSlope);
      vx += fx * diveGrav * dt;
      vy += fy * diveGrav * dt;
      vz += fz * diveGrav * dt;
      downhillOverdrive = clamp(downhillOverdrive + (-signedSlope) * 2.2 * dt, 0, 1);
      downhillMomentumTimer = 2.4;
      if (prevOverdrive < 0.35 && downhillOverdrive >= 0.35) {
        downhillRushTriggered = true;
      }
    } else if (signedSlope > 0.025) {
      const climbDrag =
        (activeChaosEffect === 'heavy-anvil' ? 22.0 : 14.5) * signedSlope;
      vx -= fx * climbDrag * dt;
      vy -= fy * climbDrag * dt;
      vz -= fz * climbDrag * dt;
      downhillOverdrive = Math.max(0, downhillOverdrive - dt * 1.4);
    } else {
      const decay = downhillMomentumTimer > 0 ? 0.22 : 0.72;
      downhillOverdrive = Math.max(0, downhillOverdrive - dt * decay);
    }

    // Check Modifier / Boost / Golden Chaos nodes along road
    const node = nodes[hit.nodeIdx];
    if (node && (node.isBoost || node.modifier) && Math.abs(hit.nodeIdx - lastBoostNodeIdx) >= 3) {
      lastBoostNodeIdx = hit.nodeIdx;
      boostsHit += 1;
      hitBoostPad = true;
      const modType: RoadModifierType = node.modifier ?? 'boost';
      hitModifier = modType;
      activeModifier = modType;

      if (modType === 'golden-chaos') {
        const seed =
          chaosRollOverride !== undefined
            ? chaosRollOverride
            : Math.abs(Math.round(x * 19 + z * 29 + prev.elapsedTime * 1000 + boostsHit * 97));
        const rolled = rollGoldenChaosEffect(seed);
        hitChaosEffect = rolled;
        activeChaosEffect = rolled.id;
        activeModifierTimer = rolled.duration;
        if (rolled.id === 'solar-overdrive') {
          boostTimer = Math.max(boostTimer, 3.0);
          vx += fx * 11.0;
          vz += fz * 11.0;
        } else if (rolled.id === 'zero-g-glide') {
          boostTimer = Math.max(boostTimer, 1.8);
          vy = 11.5;
          onSurface = false;
        } else if (rolled.id === 'aqua-phase') {
          boostTimer = Math.max(boostTimer, 1.6);
          vx += fx * 6.5;
          vz += fz * 6.5;
        } else if (rolled.id === 'mirror-steer') {
          boostTimer = Math.max(boostTimer, 1.4);
          vx += fx * 5.0;
          vz += fz * 5.0;
        }
      } else if (modType === 'boost') {
        activeModifierTimer = 2.4;
        boostTimer = Math.max(boostTimer, 2.2);
        vx += fx * 9.5;
        vz += fz * 9.5;
      } else if (modType === 'moon-bounce') {
        activeModifierTimer = 3.8;
        vy = 14.5;
        onSurface = false;
      } else if (modType === 'magnet-grip') {
        activeModifierTimer = 4.0;
        boostTimer = Math.max(boostTimer, 0.9);
      } else if (modType === 'hydro-jet') {
        activeModifierTimer = 4.6;
        boostTimer = Math.max(boostTimer, isSubmergedNow ? 2.2 : 0.9);
        vx += fx * (isSubmergedNow ? 8.5 : 3.5);
        vz += fz * (isSubmergedNow ? 8.5 : 3.5);
      } else if (modType === 'drift-blaze') {
        activeModifierTimer = 4.4;
        boostTimer = Math.max(boostTimer, 1.4);
        vx += fx * 6.0;
        vz += fz * 6.0;
      } else if (modType === 'chrono-pulse') {
        activeModifierTimer = 3.6;
        chronoPulseAccum = 0;
        boostTimer = Math.max(boostTimer, 1.2);
        vx += fx * 6.5;
        vz += fz * 6.5;
      }
    }

    if (activeModifier === 'chrono-pulse' && chronoPulseAccum >= 0.9) {
      chronoPulseAccum -= 0.9;
      boostTimer = Math.max(boostTimer, 0.75);
      vx += fx * 5.5;
      vz += fz * 5.5;
    }

    // Auto-carving forward thrust & speed ceiling (affected by road color, water, boost, downhill!)
    const hydroImmune = activeModifier === 'hydro-jet' || activeChaosEffect === 'aqua-phase';
    const waterMult = isSubmergedNow && !hydroImmune ? 0.56 : 1.0;
    const chaosSpeedMult =
      activeChaosEffect === 'solar-overdrive'
        ? 1.32
        : activeChaosEffect === 'zero-g-glide'
          ? 1.18
          : activeChaosEffect === 'mirror-steer'
            ? 1.16
            : activeChaosEffect === 'heavy-anvil'
              ? signedSlope < -0.03
                ? 1.16
                : 0.78
              : 1.0;

    const aeroTuckMult = input.boostHold ? 1.14 : 1.0;
    const targetCruise =
      (20.5 * curMeta.speedMult * chaosSpeedMult * aeroTuckMult +
        (boostTimer > 0 ? 7.0 : 0) +
        downhillOverdrive * 9.5) *
      waterMult;
    const maxCap = Math.max(targetCruise + 11.0, 42.0 * waterMult);

    let sp = Math.hypot(vx, vy, vz);
    const brakingNow = Boolean(input.brakeHold || input.dropHold);
    if (brakingNow && sp > 7.5) {
      const brk = Math.max(0, 1 - 2.35 * dt);
      vx *= brk;
      vy *= brk;
      vz *= brk;
    } else if (sp < targetCruise) {
      const accel = (isSubmergedNow && !hydroImmune ? 10.5 : 15.5 * curMeta.accelMult) * dt;
      vx += fx * accel;
      vy += fy * accel;
      vz += fz * accel;
    }

    const drag = 1 - (isSubmergedNow && !hydroImmune ? 0.36 : 0.11) * dt;
    vx *= drag;
    vy *= drag;
    vz *= drag;

    sp = Math.hypot(vx, vy, vz);
    if (sp > maxCap) {
      const q = maxCap / sp;
      vx *= q;
      vy *= q;
      vz *= q;
    }

    // Track upward ramp climbing & trigger natural kicker crest launch when an upward hologram slope finishes!
    const roadSpeedHoriz = Math.hypot(vx, vz);
    const prevClimb = recentClimbPitch;
    if (slopePitch > 0.085) {
      recentClimbPitch = Math.max(slopePitch, expDamp(recentClimbPitch, slopePitch, 6.0, dt));
    } else {
      recentClimbPitch = expDamp(recentClimbPitch, 0, 3.4, dt);
    }

    const lookFx = -Math.sin(yaw);
    const lookFz = -Math.cos(yaw);
    const aheadHit = queryHoverboardRoadSurface(
      nodes,
      x + lookFx * 3.0,
      y + Math.sin(Math.max(0, slopePitch)) * 2.2,
      z + lookFz * 3.0,
      progressDist,
    );
    const aheadSlopePitch = aheadHit.onRoad
      ? computeSlopePitchAndRoll(aheadHit.nx, aheadHit.ny, aheadHit.nz, yaw).slopePitch
      : -0.35;
    const lipApproaching =
      recentClimbPitch > 0.095 &&
      (!aheadHit.onRoad || aheadSlopePitch < recentClimbPitch - 0.08);
    const targetCrestCharge =
      slopePitch > 0.09 && roadSpeedHoriz > 9.5
        ? clamp(0.45 + (slopePitch - 0.09) * 2.4 + (lipApproaching ? 0.42 : 0), 0, 1)
        : 0;
    crestPopCharge = expDamp(crestPopCharge, targetCrestCharge, 10.0, dt);

    // Crest launch when riding over the top lip of an upward ramp (continuous crest or cliff/gap drop-off)
    const crestFinishedOnRoad =
      wasOnSurface &&
      !jumped &&
      !input.dropHold &&
      prevClimb > 0.135 &&
      roadSpeedHoriz > 12.0 &&
      (slopePitch < prevClimb - 0.12 || (!aheadHit.onRoad && slopePitch < 0.06));

    if (crestFinishedOnRoad) {
      onSurface = false;
      onRoad = false;
      airTime = 0.001;
      totalAirTime = 0;
      flipRot = 0;
      flipAngularVel = 0;
      rollFlipRot = 0;
      rollSpinRate = 0;
      const launchBoostVy = clamp(
        Math.sin(prevClimb) * roadSpeedHoriz * 1.18 + 6.4 * curMeta.jumpMult,
        10.2,
        22.5,
      );
      vy = Math.max(vy, launchBoostVy);
      y += 0.22;
      pitch = Math.max(pitch, prevClimb * 0.85);
      squashVel = -5.4;
      hoverFloatVel = 2.9;
      recentClimbPitch = 0;
      crestPopCharge = 0;
      crestLaunched = true;
    } else {
      onSurface = !jumped && activeModifier !== 'moon-bounce' ? true : onSurface;
      if (onSurface) {
        pitch = expDampAngle(pitch, slopePitch, 11.5, dt);
        roll = expDampAngle(roll, slopeRoll, 11.5, dt);
        rollSpinRate = expDamp(rollSpinRate, 0, 14.0, dt);
        flipAngularVel = 0;
      }
    }

    progressDist = Math.max(progressDist, hit.dist);
    if (Math.abs(hit.lateralOffset) < ROAD_HALF_WIDTH - 1.4) {
      safeX = x;
      safeY = y;
      safeZ = z;
      safeYaw = yaw;
      safeDist = hit.dist;
    }
  } else {
    // Airborne! Crest launch boost when leaving a ramp lip or cliff edge with upward velocity / climb momentum!
    if (wasOnSurface && !jumped) {
      totalAirTime = 0;
      flipRot = 0;
      flipAngularVel = 0;
      rollFlipRot = 0;
      rollSpinRate = 0;
      crestPopCharge = 0;
      const horizSpd = Math.hypot(vx, vz);
      if (vy > 1.6 || recentClimbPitch > 0.095) {
        const climbEff = Math.max(0.14, recentClimbPitch);
        const lipVy = Math.max(
          vy * 1.38 + 3.6 * roadMeta.jumpMult,
          Math.sin(climbEff) * horizSpd * 1.15 + 6.2 * roadMeta.jumpMult,
        );
        vy = clamp(lipVy, 9.8, 27.0);
        squashVel = -5.4;
        hoverFloatVel = 2.8;
        crestLaunched = true;
      }
      recentClimbPitch = 0;
    }
    onSurface = false;
    onRoad = false;
    crestPopCharge = expDamp(crestPopCharge, 0, 12.0, dt);
    totalAirTime += dt;

    // Auto-align upcoming road slope when `autoAlign: true` (zero manual roll buttons needed!)
    const autoRoadHit = input.autoAlign
      ? queryHoverboardRoadSurface(nodes, x + vx * 0.2, y - 4, z + vz * 0.2, progressDist)
      : null;
    const autoSlope = autoRoadHit?.onRoad
      ? computeSlopePitchAndRoll(autoRoadHit.nx, autoRoadHit.ny, autoRoadHit.nz, yaw)
      : { slopePitch: 0, slopeRoll: 0 };

    // Sideways Air Roll: auto-levels smoothly when `autoAlign: true`, otherwise free 360° Q/E control
    if (input.autoAlign && Math.abs(input.airRoll) <= 0.02) {
      rollSpinRate = expDamp(rollSpinRate, 0, 12.0, dt);
      roll = expDampAngle(roll, autoSlope.slopeRoll, 8.5, dt);
    } else if (Math.abs(input.airRoll) > 0.02) {
      const targetRollRate = input.airRoll * 4.95;
      rollSpinRate = expDamp(rollSpinRate, targetRollRate, 11.0, dt);
      roll += rollSpinRate * dt;
      rollFlipRot += Math.abs(rollSpinRate * dt);
    } else {
      rollSpinRate = expDamp(rollSpinRate, 0, 9.5, dt);
      roll += rollSpinRate * dt;
      rollFlipRot += Math.abs(rollSpinRate * dt);
    }

    // Air Pitch Control:
    // - Hold Space / A: variable angular-momentum Backflip (+pitch)
    // - Release with `autoAlign: true`: smoothly auto-levels pitch to upcoming slope for effortless clean landings!
    const airPitchIn = clamp(input.airPitch ?? 0, -1, 1);
    if (input.flipHold && !input.dropHold) {
      const targetSpin = computeBackflipSpinRate(flipRot, prev.tuck);
      flipAngularVel = expDamp(flipAngularVel, targetSpin, 15.0, dt);
      pitch += flipAngularVel * dt;
      flipRot += flipAngularVel * dt;
    } else if (Math.abs(airPitchIn) > 0.08 && !input.dropHold) {
      const targetPitchRate =
        airPitchIn > 0
          ? computeBackflipSpinRate(flipRot, prev.tuck) * airPitchIn
          : airPitchIn * 4.8;
      flipAngularVel = expDamp(flipAngularVel, targetPitchRate, 13.5, dt);
      pitch += flipAngularVel * dt;
      if (flipAngularVel > 0) {
        flipRot += flipAngularVel * dt;
      }
    } else if (input.autoAlign) {
      flipAngularVel = expDamp(flipAngularVel, 0, 12.0, dt);
      pitch = expDampAngle(pitch, autoSlope.slopePitch, 7.8, dt);
    } else {
      flipAngularVel = expDamp(flipAngularVel, 0, input.dropHold ? 12.0 : 9.0, dt);
      if (Math.abs(flipAngularVel) > 0.04) {
        pitch += flipAngularVel * dt;
        if (flipAngularVel > 0) {
          flipRot += flipAngularVel * dt;
        }
      }
    }

    // If fallen way below road / into ground below, recover smoothly to last safe hologram road node
    const floorRef = groundHeightFn ? Math.max(groundHeightFn(x, z), WATER_LEVEL - 14) : -24;
    if (y < Math.min(safeY - 34, floorRef - 1.5)) {
      crashedNow = true;
      lastLandingRating = 'crash';
      lastLandingText = 'Off Hologram Track! Respawning...';
      lastLandingTimer = 1.5;
      return {
        next: {
          ...prev,
          x,
          y,
          z,
          vx: 0,
          vy: 0,
          vz: 0,
          speed: 0,
          crashed: true,
          crashTimer: 0.95,
          combo: 0,
          perfectStreak: 0,
          lastLandingRating: 'crash',
          lastLandingText,
          lastLandingTimer,
          elapsedTime: prev.elapsedTime + dt,
        },
        jumped,
        landedRating: 'crash',
        flipsCount: 0,
        perfectLanded: false,
        hitBoostPad: false,
        hitModifier: null,
        hitChaosEffect: null,
        downhillRushTriggered: false,
        crashedNow: true,
        finishedNow: false,
      };
    }
  }

  // Visual spring-damper & posture kinematics (frame-rate independent exponential damping!)
  const squashSpring = stepSpring1D(squash, squashVel, 0, 145, 16, dt, 0.48);
  squash = squashSpring.value;
  squashVel = squashSpring.velocity;

  const hoverSpring = stepSpring1D(hoverFloat, hoverFloatVel, 0, 95, 13, dt, 0.32);
  hoverFloat = hoverSpring.value;
  hoverFloatVel = hoverSpring.velocity;

  const targetLean = -steerX * (onSurface ? 0.68 : 0.28);
  const lean = expDamp(prev.lean, targetLean, onSurface ? 9.5 : 6.0, dt);
  const rawCarveVel = (lean - prev.lean) / Math.max(0.004, dt);
  const carveVel = expDamp(prev.carveVel ?? 0, clamp(rawCarveVel, -6, 6), 10.0, dt);
  const targetCarveEnergy = onSurface ? clamp(Math.abs(steerX) * 1.15, 0, 1) : 0;
  carveEnergy = expDamp(carveEnergy, targetCarveEnergy, targetCarveEnergy > carveEnergy ? 7.5 : 3.2, dt);
  const tuck = expDamp(
    prev.tuck,
    (input.flipHold || (input.airPitch ?? 0) > 0.25) && !onSurface ? 1 : 0,
    12.0,
    dt,
  );
  const dropCrouch = expDamp(prev.dropCrouch, input.dropHold && !onSurface ? 1 : 0, 10.5, dt);
  const throttleBoost = expDamp(prev.throttleBoost, input.boostHold && onSurface ? 1 : 0, 8.5, dt);

  // Check Finish Arch victory!
  const endNode = nodes[nodes.length - 1];
  const distToEnd = Math.hypot(x - endNode.x, z - endNode.z);
  const totalRoadDist = Math.max(1, endNode.dist);
  let finished = false;
  let raceOutcome: InkRaceOutcome = 'racing';
  if (
    (progressDist >= totalRoadDist - 8.5 || (distToEnd < 12.0 && progressDist >= totalRoadDist * 0.65)) &&
    Math.abs(y - endNode.y) < 16
  ) {
    finished = true;
    finishedNow = true;
    raceOutcome = 'won';
    score += 500;
  }

  return {
    next: {
      x,
      y,
      z,
      vx,
      vy,
      vz,
      speed: Math.hypot(vx, vz),
      yaw,
      pitch,
      roll,
      lean,
      carveVel,
      perfectPulse,
      smoothSteer,
      carveEnergy,
      hoverFloat,
      hoverFloatVel,
      tuck,
      dropCrouch,
      throttleBoost,
      squash,
      squashVel,
      onSurface,
      onRoad,
      isSubmerged: isSubmergedNow,
      airTime,
      totalAirTime,
      flipRot,
      flipAngularVel,
      rollFlipRot,
      rollSpinRate,
      recentClimbPitch,
      crestPopCharge,
      jumpQueue,
      currentRoadType,
      progressDist,
      elapsedTime: prev.elapsedTime + dt,
      score,
      combo,
      comboTimer,
      perfectStreak,
      flipsLanded,
      lastLandingRating,
      lastLandingText,
      lastLandingTimer,
      boostTimer,
      boostsHit,
      lastBoostNodeIdx,
      activeModifier,
      activeModifierTimer,
      activeChaosEffect,
      chronoPulseAccum,
      downhillOverdrive,
      downhillMomentumTimer,
      safeX,
      safeY,
      safeZ,
      safeYaw,
      safeDist,
      crashed: false,
      crashTimer: 0,
      finished,
      raceOutcome,
    },
    jumped,
    crestLaunched,
    landedRating,
    flipsCount,
    perfectLanded,
    hitBoostPad,
    hitModifier,
    hitChaosEffect,
    downhillRushTriggered,
    crashedNow,
    finishedNow,
  };
}
