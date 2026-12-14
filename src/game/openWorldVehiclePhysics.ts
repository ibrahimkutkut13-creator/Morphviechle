import {
  HoverboardInput,
  HoverboardState,
  LandingPreview,
  LandingRating,
  RoadInkType,
} from './hoverboardPhysics';
import { KartInput, KartState } from './inkRoadMode';
import { WATER_LEVEL } from './worldLayout';
import {
  computeBackflipSpinRate,
  expDamp,
  expDampAngle,
  stepSpring1D,
} from './hoverboardKinematics';

export type OpenWorldTravelMode = 'fly' | 'ride';

export interface OpenWorldSurfaceSample {
  groundY: number;
  surfaceY: number;
  nx: number;
  ny: number;
  nz: number;
  isWater: boolean;
  waterDepth: number;
}

export interface OpenWorldHoverStepOptions {
  surfaceSampler?: (x: number, z: number, refY?: number) => OpenWorldSurfaceSample;
  gravityOverride?: number;
  disableAutoCrest?: boolean;
  speedScale?: number;
  accelScale?: number;
  landingToleranceScale?: number;
  cliffDropDetach?: boolean;
}

export interface OpenWorldHoverStepResult {
  next: HoverboardState;
  jumped: boolean;
  crestLaunched?: boolean;
  landedRating: LandingRating | null;
  downhillRushTriggered: boolean;
  waterSkimming: boolean;
}

export interface OpenWorldCarStepOptions {
  speedScale?: number;
  accelScale?: number;
  handlingScale?: number;
  surfaceDragScale?: number;
  isMotorcycle?: boolean;
  wheelieHold?: boolean;
}

export interface OpenWorldCarStepResult {
  next: KartState;
  boostTriggered: boolean;
  driftBoostTier: 0 | 1 | 2 | 3;
  gearShiftedUp: boolean;
  downhillRushTriggered: boolean;
  wheelieActive: boolean;
  wheeliePitch: number;
  wheelieBalance?: number;
  wheelieRisk?: number;
  wheelieWobble?: number;
  wheelieWipeout?: boolean;
  /** 0 when riding normally, 0..1 progress across the dramatic 1.55s loop-out fall & scramble-up recovery. */
  wheelieWipeoutProgress?: number;
  jumpedOffCrest?: boolean;
  landedFromJump?: boolean;
  landingImpactSpeed?: number;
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

function lerpAngle(current: number, target: number, t: number): number {
  return current + wrapAngle(target - current) * clamp(t, 0, 1);
}

/**
 * Samples open-world terrain height, smoothed surface normal, and water depth at (x, z).
 * For hoverboards (`skimWater = true`), water acts as a buoyant surfable fluid surface
 * unless the rider intentionally fast-drops below it.
 */
export function sampleOpenWorldSurface(
  x: number,
  z: number,
  groundHeightAt: (x: number, z: number) => number,
  skimWater = true,
): OpenWorldSurfaceSample {
  const eps = 1.15;
  const hC = groundHeightAt(x, z);
  const hL = groundHeightAt(x - eps, z);
  const hR = groundHeightAt(x + eps, z);
  const hD = groundHeightAt(x, z - eps);
  const hU = groundHeightAt(x, z + eps);

  const isWater = hC < WATER_LEVEL - 0.08;
  const waterDepth = Math.max(0, WATER_LEVEL - hC);

  let nx: number;
  let ny: number;
  let nz: number;
  let surfaceY: number;

  if (skimWater && isWater) {
    // Smooth buoyant water-skim plane right above lake surface
    surfaceY = WATER_LEVEL + 0.14;
    nx = 0;
    ny = 1;
    nz = 0;
  } else {
    surfaceY = hC;
    const dhdx = (hR - hL) / (2 * eps);
    const dhdz = (hU - hD) / (2 * eps);
    // Clamp extreme cliff spikes slightly so vehicles ride over hills smoothly without flipping upside down
    const cDx = clamp(dhdx, -1.05, 1.05);
    const cDz = clamp(dhdz, -1.05, 1.05);
    const len = Math.hypot(-cDx, 1, -cDz) || 1;
    nx = -cDx / len;
    ny = 1 / len;
    nz = -cDz / len;
  }

  return {
    groundY: hC,
    surfaceY,
    nx,
    ny,
    nz,
    isWater,
    waterDepth,
  };
}

function surfacePitchRollForYaw(
  nx: number,
  ny: number,
  nz: number,
  yaw: number,
): { pitch: number; roll: number } {
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);

  // Forward slope dot: positive when normal leans backward (uphill ahead -> nose pitches up)
  const fwdDot = -(fx * nx + fz * nz);
  // Lateral slope dot: Three.js YXZ Euler +Z roll tilts local +Y toward local -X (left),
  // so negate dot(right, normal) to align board surface flush with banked side-slopes!
  const rightDot = -(rx * nx + rz * nz);

  const pitch = clamp(Math.atan2(fwdDot, Math.max(0.25, ny)), -0.62, 0.62);
  const roll = clamp(Math.atan2(rightDot, Math.max(0.25, ny)), -0.58, 0.58);
  return { pitch, roll };
}

/**
 * Creates a calm, responsive open-world Hoverboard state seated on the terrain or lake surface.
 * Starts at rest (0 m/s) so the rider is never pushed forward unexpectedly.
 */
export function createInitialOpenWorldHoverboardState(
  x: number,
  z: number,
  yaw: number,
  groundHeightAt: (x: number, z: number) => number,
  roadType: RoadInkType = 'speed',
): HoverboardState {
  const surf = sampleOpenWorldSurface(x, z, groundHeightAt, true);
  const { pitch, roll } = surfacePitchRollForYaw(surf.nx, surf.ny, surf.nz, yaw);
  const startSpeed = 0;

  return {
    x,
    y: surf.surfaceY + 0.34,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    speed: startSpeed,
    yaw,
    pitch,
    roll,
    lean: 0,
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
    isSubmerged: false,
    airTime: 0,
    totalAirTime: 0,
    flipRot: 0,
    flipAngularVel: 0,
    recentClimbPitch: 0,
    crestPopCharge: 0,
    jumpQueue: 0,
    currentRoadType: roadType,
    progressDist: 0,
    elapsedTime: 0,
    score: 0,
    combo: 1,
    comboTimer: 0,
    perfectStreak: 0,
    flipsLanded: 0,
    lastLandingRating: null,
    lastLandingText: '',
    lastLandingTimer: 0,
    boostTimer: 0,
    boostsHit: 0,
    lastBoostNodeIdx: -1,
    activeModifier: null,
    activeModifierTimer: 0,
    activeChaosEffect: null,
    chronoPulseAccum: 0,
    downhillOverdrive: 0,
    downhillMomentumTimer: 0,
    safeX: x,
    safeY: surf.surfaceY + 0.34,
    safeZ: z,
    safeYaw: yaw,
    safeDist: 0,
    crashed: false,
    crashTimer: 0,
    finished: false,
    raceOutcome: 'racing',
  };
}

/**
 * Free-roaming Sword-of-the-Sea Hoverboard physics across the entire open world terrain & lakes.
 * - Zero forced forward auto-push and zero boundary steering hijacks.
 * - Launches strictly along the rider's exact forward heading when finishing genuine crests/cliffs.
 * - Sub-stepped non-penetration terrain collision including rising steep-hillside impacts.
 * - Full free non-magnetic all-axis air control (A/D steer & aim, Q/E roll, Space/W pitch, S drop).
 */
/**
 * Smooth progressive analog steering curve for all ground & surf vehicles:
 * tiny joystick nudges produce delicate precision adjustments; full stick delivers full turn authority.
 */
export function shapeAnalogSteer(raw: number, expo = 0.58): number {
  const v = clamp(raw, -1, 1);
  const e = clamp(expo, 0, 1);
  return (1 - e) * v + e * v * v * v;
}

/** Smooth rate-limited exponential damping preventing abrupt frame-1 angular snaps on stick reversal */
function stepRateLimitedDamp(
  current: number,
  target: number,
  lambda: number,
  maxRate: number,
  dt: number,
): number {
  const damped = expDamp(current, target, lambda, dt);
  const maxStep = maxRate * dt;
  const delta = damped - current;
  if (delta > maxStep) return current + maxStep;
  if (delta < -maxStep) return current - maxStep;
  return damped;
}

export function stepOpenWorldHoverboard(
  prev: HoverboardState,
  input: HoverboardInput,
  groundHeightAt: (x: number, z: number) => number,
  softRadius: number,
  dt: number,
  options?: OpenWorldHoverStepOptions,
): OpenWorldHoverStepResult {
  const s: HoverboardState = { ...prev };
  const clampedDt = clamp(dt, 0.001, 0.05);
  const speedScale = options?.speedScale ?? 1.0;
  const accelScale = options?.accelScale ?? 1.0;
  const tolScale = options?.landingToleranceScale ?? 1.0;
  const sampleSurfaceAt = (qx: number, qz: number, refY: number = s.y): OpenWorldSurfaceSample =>
    options?.surfaceSampler
      ? options.surfaceSampler(qx, qz, refY)
      : sampleOpenWorldSurface(qx, qz, groundHeightAt, true);
  s.elapsedTime += clampedDt;
  const sqSpring = stepSpring1D(s.squash, s.squashVel ?? 0, 0, 145, 16, clampedDt, 0.48);
  s.squash = sqSpring.value;
  s.squashVel = sqSpring.velocity;
  const hfSpring = stepSpring1D(s.hoverFloat ?? 0, s.hoverFloatVel ?? 0, 0, 95, 13, clampedDt, 0.32);
  s.hoverFloat = hfSpring.value;
  s.hoverFloatVel = hfSpring.velocity;
  if (s.lastLandingTimer > 0) {
    s.lastLandingTimer = Math.max(0, s.lastLandingTimer - clampedDt);
  }
  if (s.boostTimer > 0) {
    s.boostTimer = Math.max(0, s.boostTimer - clampedDt);
  }
  if (s.comboTimer > 0) {
    s.comboTimer = Math.max(0, s.comboTimer - clampedDt);
    if (s.comboTimer <= 0 && s.onSurface) {
      s.combo = 1;
    }
  }
  // Responsive Jump Input Buffer (0.15s): pressing Jump slightly before touchdown fires immediately on landing!
  if (input.jumpPressed) {
    s.jumpQueue = 0.15;
  } else if (s.jumpQueue > 0) {
    s.jumpQueue = Math.max(0, s.jumpQueue - clampedDt);
  }

  let jumped = false;
  let crestLaunched = false;
  let landedRating: LandingRating | null = null;
  let downhillRushTriggered = false;

  const rawSteerX = clamp(input.steerX, -1, 1);
  s.smoothSteer = expDamp(
    s.smoothSteer ?? 0,
    rawSteerX,
    s.onSurface ? (Math.abs(rawSteerX) > 0.05 ? 14.5 : 11.5) : 10.5,
    clampedDt,
  );
  const steerX = s.smoothSteer;
  const airRoll = clamp(input.airRoll, -1, 1);

  // Brief wipeout recovery on terrain (comes cleanly to rest; never pushes rider)
  if (s.crashed) {
    s.crashTimer -= clampedDt;
    const surf = sampleSurfaceAt(s.x, s.z);
    s.y = surf.surfaceY + 0.34;
    s.speed = Math.max(0, s.speed * Math.exp(-4.5 * clampedDt));
    const fx = -Math.sin(s.yaw);
    const fz = -Math.cos(s.yaw);
    s.vx = fx * s.speed;
    s.vz = fz * s.speed;
    s.vy = 0;
    s.onSurface = true;
    s.tuck = Math.max(0, s.tuck - clampedDt * 5);
    s.dropCrouch = Math.max(0, s.dropCrouch - clampedDt * 5);
    if (s.crashTimer <= 0) {
      s.crashed = false;
      s.crashTimer = 0;
      s.speed = 0;
      s.vx = 0;
      s.vz = 0;
      s.flipRot = 0;
      s.rollFlipRot = 0;
      s.rollSpinRate = 0;
      s.yawRate = 0;
      const pr = surfacePitchRollForYaw(surf.nx, surf.ny, surf.nz, s.yaw);
      s.pitch = pr.pitch;
      s.roll = pr.roll;
    }
    return {
      next: s,
      jumped: false,
      crestLaunched: false,
      landedRating: null,
      downhillRushTriggered: false,
      waterSkimming: surf.isWater,
    };
  }

  const rawDirectX = input.directMoveX ?? 0;
  const rawDirectZ = input.directMoveZ ?? 0;
  const directX = rawDirectX;
  const directZ = rawDirectZ;
  const directMag = Math.hypot(directX, directZ);
  s.smoothDirectX = directX;
  s.smoothDirectZ = directZ;

  const hasDirectMove = directMag > 0.08;
  const directThrottle = hasDirectMove ? Math.min(1, directMag) : 0;
  const stickStrength = hasDirectMove ? clamp((directMag - 0.08) / 0.92, 0, 1) : 0;
  // Progressive stick authority: tiny deflections carve gently, full deflection turns crisply
  const turnAuthority = Math.pow(stickStrength, 1.55);

  const targetBoost = (input.boostHold || directThrottle > 0.65) && s.onSurface ? 1 : 0;
  s.throttleBoost = expDamp(s.throttleBoost, targetBoost, 8.0, clampedDt);

  // Nimble, lightweight hoverboard heading rotation (crisp & agile — no heavy plane-like inertia!)
  const highSpeedFactor = clamp((s.speed - 12) / 18, 0, 1);
  let effectiveCarve = 0;
  if (hasDirectMove && s.onSurface) {
    const targetYaw = Math.atan2(-directX, -directZ);
    const yawDelta = wrapAngle(targetYaw - s.yaw);
    // Keep small joystick nudges smooth and accurate while full stick turns crisply
    const lateralFactor = clamp(Math.abs(Math.sin(yawDelta)) * 1.15 + Math.abs(rawSteerX) * 0.45, 0, 1);
    const proportionalAuthority = clamp(turnAuthority * (0.28 + 0.72 * lateralFactor), 0, 1);
    const lowSpeedPivotBonus = (1 - clamp(s.speed / 8.5, 0, 1)) * 0.85;
    const maxTurnRate = (3.85 + lowSpeedPivotBonus - highSpeedFactor * 0.45) * (0.10 + 0.90 * proportionalAuthority);
    const desiredYawRate = Math.tanh(yawDelta * 1.75) * maxTurnRate;
    s.yawRate = expDamp(s.yawRate ?? 0, desiredYawRate, 16.0, clampedDt);
    // Prevent single-frame overshoot past targetYaw
    const turningTowardTarget = s.yawRate * yawDelta > 0;
    const maxNonOvershoot = yawDelta / Math.max(0.004, clampedDt);
    const appliedYawRate = turningTowardTarget
      ? yawDelta >= 0
        ? Math.min(s.yawRate, Math.max(0, maxNonOvershoot))
        : Math.max(s.yawRate, Math.min(0, maxNonOvershoot))
      : s.yawRate;
    s.yaw = wrapAngle(s.yaw + appliedYawRate * clampedDt);
    effectiveCarve = clamp(-appliedYawRate / 2.6, -1, 1);
    s.smoothSteer = expDamp(s.smoothSteer ?? 0, effectiveCarve, 11.5, clampedDt);
  } else {
    const shapedSteer = Math.sign(steerX) * Math.pow(Math.abs(steerX), 1.65);
    const steerTurnRate = s.onSurface ? 2.55 - highSpeedFactor * 0.30 : 1.75;
    const desiredYawRate = -shapedSteer * steerTurnRate;
    s.yawRate = expDamp(s.yawRate ?? 0, desiredYawRate, s.onSurface ? 16.0 : 12.0, clampedDt);
    s.yaw = wrapAngle(s.yaw + s.yawRate * clampedDt);
    effectiveCarve = shapedSteer;
  }

  const fx = -Math.sin(s.yaw);
  const fz = -Math.cos(s.yaw);
  const rx = Math.cos(s.yaw);
  const rz = -Math.sin(s.yaw);

  // Carve body lean, edge-transfer velocity & joyful carve-release micro-flow
  const prevLean = s.lean;
  const prevCarveEnergy = s.carveEnergy ?? 0;
  const speedCarveScale = clamp(s.speed / 9.5, 0, 1);
  const targetLean = -effectiveCarve * (s.onSurface ? 0.58 * speedCarveScale : 0.30);
  s.lean = expDamp(s.lean, targetLean, s.onSurface ? 9.5 : 6.5, clampedDt);
  const rawCarveVel = (s.lean - prevLean) / Math.max(0.004, clampedDt);
  s.carveVel = expDamp(s.carveVel ?? 0, clamp(rawCarveVel, -5, 5), 10.5, clampedDt);
  s.perfectPulse = Math.max(0, (s.perfectPulse ?? 0) - clampedDt * 1.15);
  const targetCarveEnergy = s.onSurface ? clamp(Math.abs(effectiveCarve) * 1.18 * speedCarveScale, 0, 1) : 0;
  s.carveEnergy = expDamp(
    prevCarveEnergy,
    targetCarveEnergy,
    targetCarveEnergy > prevCarveEnergy ? 7.2 : 3.2,
    clampedDt,
  );
  // Subtle flow burst when straightening out of a committed edge carve while moving!
  if (
    s.onSurface &&
    prevCarveEnergy > 0.58 &&
    Math.abs(effectiveCarve) < 0.14 &&
    s.speed > 10 &&
    !input.brakeHold &&
    !input.dropHold
  ) {
    s.speed = Math.min(31.5, s.speed + 1.15 * clampedDt * 8.0);
  }

  const currSurf = sampleSurfaceAt(s.x, s.z);
  const currSlope = surfacePitchRollForYaw(currSurf.nx, currSurf.ny, currSurf.nz, s.yaw);

  // Slope gravity: downhill builds natural momentum when moving or on steep slopes; no push on flat ground
  const slopeSin = -Math.sin(currSlope.pitch); // > 0 going downhill, < 0 climbing uphill
  const prevOverdrive = s.downhillOverdrive;

  if (s.onSurface) {
    const divingWater = currSurf.isWater && currSurf.waterDepth > 0.8 && input.dropHold;
    s.isSubmerged = divingWater;

    const waterFactor = divingWater ? 0.72 : currSurf.isWater ? 0.78 : 1.0;
    const boostMult = s.boostTimer > 0 ? 1.24 : 1.0;
    const maxThrottleSpeed = 24.5 * speedScale * waterFactor * boostMult;
    const mobileCruiseSpeed = 17.8 * speedScale * waterFactor * boostMult;
    const brakingNow = Boolean(input.brakeHold || (input.dropHold && !divingWater));

    // Direct joystick movement OR W/R2 accelerates smoothly; S/L2 brakes; release coasts cleanly to rest.
    if (brakingNow) {
      s.speed = Math.max(0, s.speed - 30.0 * clampedDt);
    } else if (input.boostHold) {
      const takeoffAccel = (s.speed < 14 * speedScale ? 44.0 : 24.0) * accelScale;
      s.speed = Math.min(maxThrottleSpeed, s.speed + takeoffAccel * clampedDt);
    } else if (hasDirectMove) {
      const directTarget = (21.5 * directThrottle) * speedScale * waterFactor * boostMult;
      if (s.speed < directTarget) {
        const stickAccel = (s.speed < 12 * speedScale ? 38.0 : 21.0) * accelScale * directThrottle;
        s.speed = Math.min(directTarget, s.speed + stickAccel * clampedDt);
      } else {
        s.speed = Math.max(directTarget, s.speed * Math.exp(-0.9 * clampedDt));
      }
    } else if (input.autoCruise) {
      if (s.speed < mobileCruiseSpeed) {
        const cruiseAccel = (s.speed < 10 * speedScale ? 22.0 : 14.5) * accelScale;
        s.speed = Math.min(mobileCruiseSpeed, s.speed + cruiseAccel * clampedDt);
      } else {
        s.speed = Math.max(mobileCruiseSpeed, s.speed * Math.exp(-0.55 * clampedDt));
      }
    } else if (s.boostTimer > 0 && s.speed > 0.5) {
      // Gentle boost glide without unexpectedly rocketing forward when the player lets go of throttle!
      const boostCoastDrag = 0.25;
      s.speed = Math.max(0, s.speed * Math.exp(-boostCoastDrag * clampedDt));
    } else {
      // Smooth, responsive natural coast friction down to 0 so you can stop easily on cliffs
      const coastDrag = s.speed > 1.0 ? (speedScale < 0.85 ? 1.05 : 0.55) : 2.8;
      s.speed = Math.max(0, s.speed * Math.exp(-coastDrag * clampedDt) - (s.speed < 0.12 ? s.speed : 0));
    }

    // Apply natural slope gravity: repulsor thrusters soften uphill drag when actively throttling so steep climbs feel effortless!
    if (!brakingNow && (s.speed > 0.35 || Math.abs(slopeSin) > 0.22)) {
      const slopeGravityGain =
        slopeSin < 0 && (input.boostHold || input.autoCruise || s.boostTimer > 0)
          ? 5.2 * speedScale
          : 14.5 * speedScale;
      s.speed = Math.max(0, s.speed + slopeSin * slopeGravityGain * clampedDt);
    }

    if (slopeSin > 0.14 && s.speed > 6.0 * speedScale) {
      s.downhillOverdrive = clamp(s.downhillOverdrive + clampedDt * 1.4, 0, 1);
      if (prevOverdrive < 0.35 && s.downhillOverdrive >= 0.35) {
        downhillRushTriggered = true;
      }
    } else {
      s.downhillOverdrive = Math.max(0, s.downhillOverdrive - clampedDt * 0.65);
    }

    const maxAllowedSpeed =
      ((input.boostHold || s.boostTimer > 0 ? 32.5 : 27.8) + s.downhillOverdrive * 4.5) *
      speedScale *
      waterFactor;
    s.speed = clamp(s.speed, 0, maxAllowedSpeed);

    // Crisp, locked-in hoverboard carving: velocity tracks board nose directly without heavy drift lag
    s.vx = fx * s.speed;
    s.vz = fz * s.speed;
    const stepDist = s.speed * clampedDt;
    const subSteps = stepDist > 0.75 ? Math.min(4, Math.ceil(stepDist / 0.75)) : 1;
    const subDt = clampedDt / subSteps;
    for (let i = 0; i < subSteps; i += 1) {
      s.x += s.vx * subDt;
      s.z += s.vz * subDt;
      const midSurf = sampleSurfaceAt(s.x, s.z);
      const midClearance = divingWater ? -Math.min(1.6, midSurf.waterDepth * 0.45) : 0.34;
      const midFloor = midSurf.surfaceY + midClearance;
      if (s.y < midFloor) {
        s.y = midFloor;
      }
    }
    s.progressDist += stepDist;

    const nextSurf = sampleSurfaceAt(s.x, s.z);
    const nextSlope = surfacePitchRollForYaw(nextSurf.nx, nextSurf.ny, nextSurf.nz, s.yaw);
    const aheadSurf1 = sampleSurfaceAt(s.x + fx * 1.8, s.z + fz * 1.8);
    const aheadSurf2 = sampleSurfaceAt(s.x + fx * 3.8, s.z + fz * 3.8);
    const aheadSlope1 = surfacePitchRollForYaw(aheadSurf1.nx, aheadSurf1.ny, aheadSurf1.nz, s.yaw);
    const hoverClearance = divingWater ? -Math.min(1.6, nextSurf.waterDepth * 0.45) : 0.34;
    const desiredY = nextSurf.surfaceY + hoverClearance;

    // True Rolling-Ball Ballistic Hill Physics for Hoverboard:
    // Track genuine upward hill velocity along the slope so the board ONLY flies when fast
    // and the hill actually finishes/drops away beneath its natural ballistic trajectory!
    const slopeVyNow = Math.tan(clamp(currSlope.pitch, -0.78, 0.78)) * s.speed;
    const smoothSlopeVy = expDamp(s.vy, slopeVyNow, 11.5, clampedDt);

    if (currSlope.pitch > 0.27 && s.speed > 11.5 && !divingWater) {
      s.recentClimbPitch = Math.max(
        currSlope.pitch,
        expDamp(s.recentClimbPitch ?? 0, currSlope.pitch, 5.2, clampedDt),
      );
    } else {
      s.recentClimbPitch = expDamp(s.recentClimbPitch ?? 0, 0, 7.5, clampedDt);
    }
    const effectiveClimb = Math.max(currSlope.pitch, s.recentClimbPitch ?? 0);

    // Pre-lip crouch buildup ONLY on real big-angle steep kicker lips (>= 17°) or true cliff edges
    const approachingCliffDrop =
      aheadSurf1.surfaceY < currSurf.surfaceY - 1.45 &&
      aheadSurf2.surfaceY < aheadSurf1.surfaceY - 0.75;
    const approachingCrest =
      effectiveClimb > 0.29 &&
      (aheadSlope1.pitch < effectiveClimb - 0.18 || aheadSurf2.surfaceY < aheadSurf1.surfaceY - 0.45);
    const approachingLip = !divingWater && s.speed > 14.0 && (approachingCrest || approachingCliffDrop);
    const targetPopCharge = approachingLip
      ? clamp((effectiveClimb - 0.22) * 3.8 + (approachingCliffDrop ? 0.55 : 0), 0.32, 1.0)
      : 0;
    s.crestPopCharge = expDamp(
      s.crestPopCharge ?? 0,
      targetPopCharge,
      targetPopCharge > (s.crestPopCharge ?? 0) ? 10.0 : 7.0,
      clampedDt,
    );

    // Pure Ballistic Big-Angle Hill & Cliff-Finish Launch:
    // Small/moderate slopes (< ~17°) stay 100% smoothly grounded; ONLY genuine big-angle steep hills/ramps or cliffs fly!
    const airGravityHere = options?.gravityOverride ?? 17.6;
    const ballisticY = s.y + smoothSlopeVy * clampedDt - 0.5 * airGravityHere * clampedDt * clampedDt;
    const dropGap = s.y - desiredY;
    const steepRampFinished =
      effectiveClimb > 0.30 &&
      s.speed > 14.5 &&
      nextSlope.pitch < effectiveClimb - 0.22 &&
      (nextSlope.pitch < 0.02 || aheadSurf1.surfaceY + hoverClearance < desiredY - 0.45);
    const cliffFinished =
      s.speed > 13.5 &&
      ((aheadSurf1.surfaceY < currSurf.surfaceY - 1.55 && aheadSurf2.surfaceY < aheadSurf1.surfaceY - 0.85) ||
        (dropGap > 0.85 && nextSlope.pitch < -0.52));
    const ballisticCrestDetach =
      !steepRampFinished &&
      !cliffFinished &&
      s.speed > 16.5 &&
      smoothSlopeVy > 4.6 &&
      currSlope.pitch > 0.29 &&
      nextSlope.pitch < currSlope.pitch - 0.22 &&
      ballisticY > desiredY + 0.24;
    const crestLaunch =
      !options?.disableAutoCrest &&
      !divingWater &&
      !brakingNow &&
      (steepRampFinished || cliffFinished);

    if ((input.jumpPressed || s.jumpQueue > 0) && !divingWater) {
      jumped = true;
      s.jumpQueue = 0;
      s.onSurface = false;
      s.airTime = 0.001;
      s.flipRot = 0;
      s.flipAngularVel = 0;
      s.rollFlipRot = 0;
      s.rollSpinRate = 0;
      s.crestPopCharge = 0;
      s.recentClimbPitch = 0;
      const slopeLaunchBoost = Math.max(0, effectiveClimb) * 6.4;
      s.vx = fx * s.speed;
      s.vz = fz * s.speed;
      s.vy = 11.8 + clamp(s.speed / 24, 0, 1) * 3.6 + slopeLaunchBoost;
      s.y = Math.max(s.y, desiredY) + 0.18;
      s.squashVel = -4.8;
      s.hoverFloatVel = 2.6;
    } else if (crestLaunch) {
      crestLaunched = true;
      s.onSurface = false;
      s.airTime = 0.001;
      s.flipRot = 0;
      s.flipAngularVel = 0;
      s.rollFlipRot = 0;
      s.rollSpinRate = 0;
      const climbAngle = Math.max(0.18, effectiveClimb);
      // Lock horizontal launch velocity strictly to rider's exact forward heading (fx, fz)
      s.vx = fx * s.speed;
      s.vz = fz * s.speed;
      // Physically grounded ramp launch: scales naturally with real ramp angle & speed (no random flat-ground pop!)
      const rawBallisticVy = Math.sin(climbAngle) * s.speed * 1.38 + clamp((s.speed - 12) * 0.24, 0, 3.2);
      s.vy = steepRampFinished
        ? clamp(rawBallisticVy, 10.2, 19.0)
        : clamp(Math.max(smoothSlopeVy, 2.2), 2.2, 12.0);
      s.y = Math.max(s.y, desiredY) + 0.14;
      s.pitch = Math.max(s.pitch, climbAngle * 0.78);
      s.squashVel = -4.6;
      s.hoverFloatVel = 2.2;
      s.crestPopCharge = 0;
      s.recentClimbPitch = 0;
    } else if (ballisticCrestDetach && !options?.disableAutoCrest && !divingWater && !brakingNow) {
      // Pure rolling-ball hill crest fly-off: preserves exact physical upward velocity with zero artificial boost!
      s.onSurface = false;
      s.airTime = 0.001;
      s.flipRot = 0;
      s.flipAngularVel = 0;
      s.rollFlipRot = 0;
      s.rollSpinRate = 0;
      s.vx = fx * s.speed;
      s.vz = fz * s.speed;
      s.vy = clamp(smoothSlopeVy, 2.4, 14.0);
      s.y = Math.max(s.y, ballisticY);
      s.crestPopCharge = 0;
      s.recentClimbPitch = 0;
    } else if (options?.cliffDropDetach && desiredY < s.y - 1.35) {
      // Cleanly detach into free airborne glide when rolling off ANY side/back edge of a floating cliff
      s.onSurface = false;
      s.airTime = 0.001;
      s.vy = clamp(s.vy, -1.5, 4.5);
      s.crestPopCharge = 0;
      s.recentClimbPitch = 0;
    } else {
      const prevY = s.y;
      const dampedY = expDamp(s.y, desiredY, 22.0, clampedDt);
      // Hard non-penetration floor on terrain so steep hill bases never swallow the hoverboard
      s.y = Math.max(dampedY, desiredY - 0.02);
      const instantVy = (s.y - prevY) / clampedDt;
      s.vy = expDamp(s.vy, instantVy, 12.0, clampedDt);
      s.pitch = expDampAngle(s.pitch, nextSlope.pitch, 12.0, clampedDt);
      s.roll = expDampAngle(s.roll, nextSlope.roll + s.lean * 0.36, 12.0, clampedDt);
      s.rollSpinRate = expDamp(s.rollSpinRate ?? 0, 0, 14.0, clampedDt);
      s.tuck = expDamp(s.tuck, 0, 8.5, clampedDt);
      s.dropCrouch = expDamp(s.dropCrouch, input.dropHold ? 0.5 : 0, 9.0, clampedDt);
      s.safeX = s.x;
      s.safeY = s.y;
      s.safeZ = s.z;
      s.safeYaw = s.yaw;
      s.safeDist = s.progressDist;
    }
  } else {
    // --- AIRBORNE: Free Non-Magnetic All-Axis Control, Coyote Jump, Left/Right Air-Aiming & Sub-Stepped Collision ---
    // Coyote Time (0.15s): pressing Jump right after rolling off a ledge still gives a crisp pop!
    if (input.jumpPressed && s.airTime <= 0.15 && s.vy <= 4.5) {
      jumped = true;
      s.jumpQueue = 0;
      s.vy = Math.max(s.vy + 11.4, 12.2 + clamp(s.speed / 24, 0, 1) * 3.2);
      s.squashVel = -4.6;
      s.hoverFloatVel = 2.4;
    }
    s.airTime += clampedDt;
    s.totalAirTime += clampedDt;
    s.crestPopCharge = expDamp(s.crestPopCharge ?? 0, 0, 12.0, clampedDt);
    s.recentClimbPitch = expDamp(s.recentClimbPitch ?? 0, 0, 8.0, clampedDt);
    const baseAirGravity = options?.gravityOverride ?? 17.6;
    const gravity = input.dropHold ? 42.0 : baseAirGravity;
    s.vy -= gravity * clampedDt;

    // Preserve launch momentum + direct joystick movement (or classic airStrafe / steerX)
    const airDrag = Math.exp(-0.08 * clampedDt);
    s.vx *= airDrag;
    s.vz *= airDrag;
    const airStrafe = clamp(input.airStrafe ?? 0, -1, 1);
    const airYawIn = clamp(input.airYaw ?? 0, -1, 1);
    if (hasDirectMove) {
      const ndx = directX / directMag;
      const ndz = directZ / directMag;
      const airMoveAccel = 14.8 * (0.22 + 0.78 * turnAuthority) * clampedDt;
      s.vx += ndx * airMoveAccel;
      s.vz += ndz * airMoveAccel;
      // Gently auto-rotate board yaw toward direction of travel so it feels effortless & smooth!
      if (input.autoAlign) {
        const desiredAirYaw =
          Math.hypot(s.vx, s.vz) > 2.2
            ? Math.atan2(-s.vx, -s.vz)
            : Math.atan2(-ndx, -ndz);
        s.yaw = expDampAngle(s.yaw, desiredAirYaw, 3.4, clampedDt);
      }
    } else {
      const lateralMove = clamp(airStrafe !== 0 ? airStrafe : steerX, -1, 1);
      if (Math.abs(steerX) > 0.02) {
        const dYaw = -steerX * 1.15 * clampedDt;
        const c = Math.cos(dYaw);
        const sn = Math.sin(dYaw);
        const nvx = s.vx * c + s.vz * sn;
        const nvz = -s.vx * sn + s.vz * c;
        s.vx = nvx;
        s.vz = nvz;
      }
      if (Math.abs(lateralMove) > 0.02) {
        s.vx += rx * lateralMove * 13.2 * clampedDt;
        s.vz += rz * lateralMove * 13.2 * clampedDt;
      }
      if (Math.abs(airYawIn) > 0.02) {
        s.yaw += airYawIn * 2.55 * clampedDt;
      } else if (input.autoAlign && Math.hypot(s.vx, s.vz) > 2.5) {
        s.yaw = expDampAngle(s.yaw, Math.atan2(-s.vx, -s.vz), 4.2, clampedDt);
      }
    }
    s.speed = Math.hypot(s.vx, s.vz);

    const airPitchIn = clamp(input.airPitch ?? 0, -1, 1);
    const flippingNow = (input.flipHold || airPitchIn > 0.25) && !input.dropHold;
    s.tuck += ((flippingNow ? 1 : 0) - s.tuck) * Math.min(1, clampedDt * 8.0);
    s.dropCrouch += ((input.dropHold ? 1 : 0) - s.dropCrouch) * Math.min(1, clampedDt * 8.0);

    // Sample upcoming terrain slope for effortless automatic roll/pitch alignment when `autoAlign: true`
    const autoSlope = input.autoAlign
      ? (() => {
          const predSurf = sampleSurfaceAt(s.x + s.vx * 0.16, s.z + s.vz * 0.16);
          return surfacePitchRollForYaw(predSurf.nx, predSurf.ny, predSurf.nz, s.yaw);
        })()
      : { pitch: 0, roll: 0 };

    // Pitch Control: Space/A backflips; when `autoAlign: true`, automatically levels smoothly on release!
    if (input.flipHold && !input.dropHold) {
      const targetFlipRate = computeBackflipSpinRate(s.flipRot, s.tuck);
      s.flipAngularVel = expDamp(
        s.flipAngularVel ?? targetFlipRate,
        targetFlipRate,
        14.0,
        clampedDt,
      );
      const prevFlips = Math.floor((s.flipRot + 0.45) / (Math.PI * 2));
      s.pitch += s.flipAngularVel * clampedDt;
      s.flipRot += s.flipAngularVel * clampedDt;
      const completed = Math.floor((s.flipRot + 0.45) / (Math.PI * 2));
      if (completed > prevFlips) {
        s.score += 350 * s.combo;
      }
    } else if (Math.abs(airPitchIn) > 0.08 && !input.dropHold) {
      const targetPitchRate =
        airPitchIn > 0
          ? computeBackflipSpinRate(s.flipRot, s.tuck) * airPitchIn
          : airPitchIn * 4.8;
      s.flipAngularVel = expDamp(s.flipAngularVel ?? 0, targetPitchRate, 13.5, clampedDt);
      const prevFlips = Math.floor((s.flipRot + 0.45) / (Math.PI * 2));
      s.pitch += s.flipAngularVel * clampedDt;
      if (s.flipAngularVel > 0) {
        s.flipRot += s.flipAngularVel * clampedDt;
      }
      const completed = Math.floor((s.flipRot + 0.45) / (Math.PI * 2));
      if (completed > prevFlips) {
        s.score += 350 * s.combo;
      }
    } else if (input.autoAlign) {
      s.flipAngularVel = expDamp(s.flipAngularVel ?? 0, 0, 12.0, clampedDt);
      s.pitch = expDampAngle(s.pitch, autoSlope.pitch, 7.8, clampedDt);
    } else {
      // Zero magnetic auto-leveling: damp angular spin smoothly to 0 and HOLD the rider's exact pitch!
      s.flipAngularVel = expDamp(s.flipAngularVel ?? 0, 0, input.dropHold ? 12.0 : 8.5, clampedDt);
      if (Math.abs(s.flipAngularVel) > 0.04) {
        s.pitch += s.flipAngularVel * clampedDt;
        if (s.flipAngularVel > 0) {
          s.flipRot += s.flipAngularVel * clampedDt;
        }
      }
    }

    // Air Roll: automatically aligns to upcoming slope when `autoAlign: true` (zero manual roll buttons needed!)
    const prevRollFlips = Math.floor(((s.rollFlipRot ?? 0) + 0.55) / (Math.PI * 2));
    if (input.autoAlign && Math.abs(airRoll) <= 0.03) {
      s.rollSpinRate = expDamp(s.rollSpinRate ?? 0, 0, 12.0, clampedDt);
      s.roll = expDampAngle(s.roll, autoSlope.roll, 8.8, clampedDt);
    } else if (Math.abs(airRoll) > 0.03) {
      s.rollSpinRate = expDamp(s.rollSpinRate ?? 0, airRoll * 4.95, 11.0, clampedDt);
      s.roll += s.rollSpinRate * clampedDt;
      s.rollFlipRot = (s.rollFlipRot ?? 0) + Math.abs(s.rollSpinRate * clampedDt);
    } else {
      s.rollSpinRate = expDamp(s.rollSpinRate ?? 0, 0, 9.0, clampedDt);
      s.roll += s.rollSpinRate * clampedDt;
      s.rollFlipRot = (s.rollFlipRot ?? 0) + Math.abs(s.rollSpinRate * clampedDt);
    }
    const completedRollFlips = Math.floor(((s.rollFlipRot ?? 0) + 0.55) / (Math.PI * 2));
    if (completedRollFlips > prevRollFlips) {
      s.score += 350 * s.combo;
    }

    // Sub-stepped airborne movement + non-penetration terrain collision (even when rising vy > 0 into a hillside!)
    const moveMag = Math.hypot(s.vx * clampedDt, s.vy * clampedDt, s.vz * clampedDt);
    const airSubSteps = moveMag > 0.6 ? Math.min(4, Math.ceil(moveMag / 0.6)) : 1;
    const subDt = clampedDt / airSubSteps;
    let touchedDown = false;
    let landSurf = currSurf;

    for (let i = 0; i < airSubSteps; i += 1) {
      s.x += s.vx * subDt;
      s.z += s.vz * subDt;
      s.y += s.vy * subDt;
      s.progressDist += Math.hypot(s.vx, s.vz) * subDt;

      landSurf = sampleSurfaceAt(s.x, s.z);
      const landY = landSurf.surfaceY + 0.34;
      const velDotNormal = s.vx * landSurf.nx + s.vy * landSurf.ny + s.vz * landSurf.nz;
      if (s.y <= landY) {
        if (s.vy <= 0 || velDotNormal < 0 || s.y < landY - 0.12) {
          s.y = landY;
          touchedDown = true;
          break;
        }
        // Skimming up a steep rising lip: push cleanly above terrain so board never clips underground
        s.y = landY;
      }
    }

    if (touchedDown) {
      s.onSurface = true;
      s.isSubmerged = false;
      const landSlope = surfacePitchRollForYaw(landSurf.nx, landSurf.ny, landSurf.nz, s.yaw);
      const pitchFlips = Math.floor((s.flipRot + 0.45) / (Math.PI * 2));
      const barrelFlips = Math.floor(((s.rollFlipRot ?? 0) + 0.55) / (Math.PI * 2));
      const flipsThisJump = pitchFlips + barrelFlips;

      const pitchErr = Math.abs(wrapAngle(s.pitch - landSlope.pitch));
      const rollErr = Math.abs(wrapAngle(s.roll - landSlope.roll));
      // Check yaw alignment against horizontal flight direction when moving swiftly
      let yawErr = 0;
      const horizSpd = Math.hypot(s.vx, s.vz);
      if (horizSpd > 3.5) {
        const velYaw = Math.atan2(-s.vx, -s.vz);
        yawErr = Math.abs(wrapAngle(s.yaw - velYaw));
      }
      const totalErr = Math.hypot(pitchErr, rollErr, yawErr * 0.50);

      if (s.airTime > 0.28) {
        if (totalErr < 0.56 * tolScale) {
          landedRating = 'perfect';
          s.perfectStreak += 1;
          s.perfectPulse = 1.0;
          s.combo = Math.min(12, s.combo + 1 + flipsThisJump);
          s.comboTimer = 5.4;
          s.flipsLanded += flipsThisJump;
          s.score += (400 + flipsThisJump * 450) * s.combo;
          s.boostTimer = Math.max(s.boostTimer, 1.6);
          s.boostsHit += 1;
          s.speed = Math.min(32.5 * speedScale, s.speed + 4.2 * speedScale);
          s.lastLandingText =
            flipsThisJump > 0
              ? barrelFlips > 0 && pitchFlips === 0
                ? `PERFECT BARREL ROLL ×${barrelFlips}!`
                : `PERFECT FLIP ×${flipsThisJump}!`
              : 'PERFECT LANDING!';
        } else if (totalErr < 1.04 * tolScale) {
          landedRating = 'ok';
          s.perfectStreak = 0;
          s.comboTimer = 4.2;
          s.flipsLanded += flipsThisJump;
          s.score += (180 + flipsThisJump * 200) * s.combo;
          s.lastLandingText = flipsThisJump > 0 ? `CLEAN FLIP ×${flipsThisJump}` : 'CLEAN LANDING';
        } else if (totalErr < 1.48 * tolScale) {
          landedRating = 'rough';
          s.perfectStreak = 0;
          s.combo = 1;
          s.speed = Math.max(0, s.speed * 0.80);
          s.lastLandingText = 'ROUGH LANDING';
        } else {
          landedRating = 'crash';
          s.perfectStreak = 0;
          s.combo = 1;
          s.crashed = true;
          s.crashTimer = 0.55;
          s.speed *= 0.28;
          s.lastLandingText = 'WIPEOUT!';
        }
        s.lastLandingRating = landedRating;
        s.lastLandingTimer = 1.65;
      }

      s.squashVel = landedRating === 'perfect' ? 4.4 : landedRating === 'ok' ? 5.5 : 7.2;
      s.hoverFloatVel = landedRating === 'perfect' ? -2.0 : -3.1;
      s.vy = 0;
      s.airTime = 0;
      s.flipRot = 0;
      s.flipAngularVel = 0;
      s.rollFlipRot = 0;
      s.rollSpinRate = 0;
      s.pitch = expDampAngle(s.pitch, landSlope.pitch, 13.5, 0.05);
      s.roll = expDampAngle(s.roll, landSlope.roll, 13.5, 0.05);
    }
  }

  // Hard edge-of-world containment only at extreme outer boundary (never turns steering early!)
  const finalDist = Math.hypot(s.x, s.z);
  const hardLimit = Math.max(140, softRadius * 1.02);
  if (finalDist > hardLimit) {
    const scale = hardLimit / finalDist;
    s.x *= scale;
    s.z *= scale;
    const radNx = s.x / hardLimit;
    const radNz = s.z / hardLimit;
    const outward = s.vx * radNx + s.vz * radNz;
    if (outward > 0) {
      s.vx -= radNx * outward;
      s.vz -= radNz * outward;
      s.speed = Math.hypot(s.vx, s.vz);
    }
  }

  const finalSurf = sampleSurfaceAt(s.x, s.z);
  return {
    next: s,
    jumped,
    crestLaunched,
    landedRating,
    downhillRushTriggered,
    waterSkimming: finalSurf.isWater && s.onSurface && !s.isSubmerged,
  };
}

/**
 * Projects the live 3D Landing Alignment Ring onto the open-world terrain/water surface
 * while the hoverboard is airborne, checking all 3 alignment axes (pitch, roll, yaw).
 */
export function predictOpenWorldHoverboardLanding(
  state: HoverboardState,
  dropHold: boolean,
  groundHeightAt: (x: number, z: number) => number,
  options?: {
    surfaceSampler?: (x: number, z: number, refY?: number) => OpenWorldSurfaceSample;
    gravityOverride?: number;
    landingToleranceScale?: number;
  },
): LandingPreview {
  if (state.onSurface || state.crashed) {
    return {
      visible: false,
      x: state.x,
      y: state.y,
      z: state.z,
      nx: 0,
      ny: 1,
      nz: 0,
      slopePitch: state.pitch,
      slopeRoll: state.roll,
      rating: 'ok',
      rollHint: 0,
      isVoid: false,
      colorHex: 0x4dff88,
      cssColor: '#4dff88',
      hudText: '',
    };
  }

  const tolScale = options?.landingToleranceScale ?? 1.0;
  const sampleAt = (qx: number, qz: number, qy: number) =>
    options?.surfaceSampler ? options.surfaceSampler(qx, qz, qy) : sampleOpenWorldSurface(qx, qz, groundHeightAt, true);
  const gravity = dropHold ? 42.0 : (options?.gravityOverride ?? 17.6);
  let simX = state.x;
  let simY = state.y;
  let simZ = state.z;
  let simVy = state.vy;
  const stepDt = 0.04;

  let hitSurf = sampleAt(simX, simZ, simY);
  for (let i = 0; i < 65; i++) {
    simVy -= gravity * stepDt;
    simX += state.vx * stepDt;
    simZ += state.vz * stepDt;
    simY += simVy * stepDt;
    hitSurf = sampleAt(simX, simZ, simY);
    if (simY <= hitSurf.surfaceY + 0.34 && (simVy <= 0 || simY < hitSurf.surfaceY + 0.15)) {
      break;
    }
  }

  const slope = surfacePitchRollForYaw(hitSurf.nx, hitSurf.ny, hitSurf.nz, state.yaw);
  const pitchErr = Math.abs(wrapAngle(state.pitch - slope.pitch));
  const rollErr = Math.abs(wrapAngle(state.roll - slope.roll));
  let yawErr = 0;
  const horizSpd = Math.hypot(state.vx, state.vz);
  if (horizSpd > 3.5) {
    const velYaw = Math.atan2(-state.vx, -state.vz);
    yawErr = Math.abs(wrapAngle(state.yaw - velYaw));
  }
  const totalErr = Math.hypot(pitchErr, rollErr, yawErr * 0.55);

  let rating: LandingRating;
  let colorHex: number;
  let cssColor: string;
  let hudText: string;

  if (totalErr < 0.56 * tolScale) {
    rating = 'perfect';
    colorHex = 0x4dff88;
    cssColor = '#4dff88';
    hudText = 'PERFECT ALIGNMENT';
  } else if (totalErr < 1.04 * tolScale) {
    rating = 'ok';
    colorHex = 0xffe14d;
    cssColor = '#ffe14d';
    hudText = 'CLEAN ALIGNMENT';
  } else if (totalErr < 1.48 * tolScale) {
    rating = 'rough';
    colorHex = 0xff9d3b;
    cssColor = '#ff9d3b';
    hudText = 'ROUGH ANGLE · ALIGN ALL AXES';
  } else {
    rating = 'crash';
    colorHex = 0xff3b3b;
    cssColor = '#ff3b3b';
    hudText = 'DANGER · MATCH SLOPE';
  }

  const signedRollDelta = wrapAngle(slope.roll - state.roll);
  const rollHint: -1 | 0 | 1 =
    Math.abs(signedRollDelta) > 0.22 ? (signedRollDelta > 0 ? 1 : -1) : 0;

  return {
    visible: true,
    x: simX,
    y: hitSurf.surfaceY + 0.16,
    z: simZ,
    nx: hitSurf.nx,
    ny: hitSurf.ny,
    nz: hitSurf.nz,
    slopePitch: slope.pitch,
    slopeRoll: slope.roll,
    rating,
    rollHint,
    isVoid: false,
    colorHex,
    cssColor,
    hudText,
  };
}

/**
 * Creates a clean open-world Sci-Fi Hypercar / Classic Street Kart state seated on terrain.
 */
export function createInitialOpenWorldCarState(
  x: number,
  z: number,
  yaw: number,
  groundHeightAt: (x: number, z: number) => number,
): KartState {
  const surf = sampleOpenWorldSurface(x, z, groundHeightAt, false);
  const slope = surfacePitchRollForYaw(surf.nx, surf.ny, surf.nz, yaw);
  return {
    x,
    y: surf.groundY + 0.04,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw,
    pitch: slope.pitch,
    roll: slope.roll,
    speed: 0,
    steerAngle: 0,
    wheelAngle: 0,
    slipAngle: 0,
    lateralG: 0,
    longitudinalG: 0,
    gear: 1,
    rpm: 0.18,
    shiftTimer: 0,
    suspensionY: 0,
    suspensionVel: 0,
    suspensionPitch: 0,
    suspensionRoll: 0,
    tireSlipIntensity: 0,
    brakeIntensity: 0,
    curbRumble: 0,
    isDrifting: false,
    driftDir: 0,
    driftCharge: 0,
    driftTier: 0,
    boostTimer: 0,
    boostPadCooldown: 0,
    activeModifier: null,
    activeModifierTimer: 0,
    activeChaosEffect: null,
    chronoPulseAccum: 0,
    downhillOverdrive: 0,
    downhillMomentumTimer: 0,
    isSubmerged: surf.groundY < WATER_LEVEL - 0.35,
    onRoad: true,
    onCurb: false,
    grounded: true,
    progressDist: 0,
    elapsedTime: 0,
    finished: false,
    fellOut: false,
    boostsHit: 0,
    raceOutcome: 'racing',
    yawRate: 0,
  };
}

/**
 * Free-roaming Sci-Fi Hypercar & Classic Street Kart driving physics across open-world hills & lakes.
 */
export function stepOpenWorldCar(
  prev: KartState,
  input: KartInput,
  groundHeightAt: (x: number, z: number) => number,
  softRadius: number,
  isSciFi: boolean,
  dt: number,
  options?: OpenWorldCarStepOptions,
): OpenWorldCarStepResult {
  const s: KartState = { ...prev };
  const clampedDt = clamp(dt, 0.001, 0.05);
  const speedScale = clamp(options?.speedScale ?? 1.0, 0.32, 1.65);
  const accelScale = clamp(options?.accelScale ?? 1.0, 0.35, 1.75);
  const handlingScale = clamp(options?.handlingScale ?? 1.0, 0.7, 1.6);
  const surfaceDragScale = clamp(options?.surfaceDragScale ?? 1.0, 0.7, 2.25);
  const isMotorcycle = Boolean(options?.isMotorcycle);
  s.elapsedTime += clampedDt;
  if (s.shiftTimer > 0) s.shiftTimer = Math.max(0, s.shiftTimer - clampedDt);
  if (s.boostTimer > 0) s.boostTimer = Math.max(0, s.boostTimer - clampedDt);

  let boostTriggered = false;
  let driftBoostTier: 0 | 1 | 2 | 3 = 0;
  let gearShiftedUp = false;
  let downhillRushTriggered = false;
  let wheelieWipeout = false;
  let jumpedOffCrest = false;
  let landedFromJump = false;
  let landingImpactSpeed = 0;

  const prevSpeed = s.speed;
  const prevGear = s.gear;
  if ((s.wheelieWipeoutTimer ?? 0) > 0) {
    s.wheelieWipeoutTimer = Math.max(0, (s.wheelieWipeoutTimer ?? 0) - clampedDt);
  }

  const surf = sampleOpenWorldSurface(s.x, s.z, groundHeightAt, false);
  const submerged = s.y < WATER_LEVEL - 0.25;
  s.isSubmerged = submerged;

  const slope = surfacePitchRollForYaw(surf.nx, surf.ny, surf.nz, s.yaw);
  const slopeSin = -Math.sin(slope.pitch); // > 0 downhill, < 0 uphill

  // Smooth slew-limited proportional steering rack: tiny stick = delicate lane accuracy,
  // and flicking right -> left smoothly unwinds the front wheels through center (zero instant snap!)
  const targetSteer = shapeAnalogSteer(input.steerX, isMotorcycle ? 0.52 : 0.60);
  const isReversingSteer = targetSteer * s.steerAngle < -0.005;
  const steerResp = isMotorcycle
    ? isReversingSteer
      ? 5.6
      : 6.8
    : s.isDrifting
      ? 5.2
      : isReversingSteer
        ? 5.0
        : 6.2;
  const maxSteerRate = isMotorcycle ? 4.4 : 3.8;
  s.steerAngle = stepRateLimitedDamp(s.steerAngle, targetSteer, steerResp, maxSteerRate, clampedDt);

  // Hard-to-Balance Inverted-Pendulum Motorcycle Wheelie:
  // Holding wheelie applies rear-tip angular torque; above the balance point (0.50), inverted-pendulum
  // torque accelerates backward tip-over while live imbalance wobble makes the bike fight left/right!
  // You MUST feather/tap the wheelie button to hold the Sweet Spot (0.42..0.78) — holding too long
  // tips past 1.00 into a full 1.55s Loop-Out Fall & Recovery animation!
  const WIPEOUT_DURATION = 1.55;
  const recoveringFromWipeout = (s.wheelieWipeoutTimer ?? 0) > 0;
  const canWheelie =
    isMotorcycle &&
    s.grounded &&
    !recoveringFromWipeout &&
    Boolean(options?.wheelieHold) &&
    s.speed >= 4.0 &&
    !input.brake;
  let wheelieBalance = s.wheelieBalance ?? 0;
  let wheelieVel = s.wheelieVel ?? 0;
  if (isMotorcycle) {
    if (canWheelie) {
      // Inverted-pendulum lift: brisk nose pop, then destabilizing backward lean torque above 0.50!
      const pendulumInstability =
        wheelieBalance > 0.50 ? (wheelieBalance - 0.50) * 1.95 : 0;
      const throttleKick = input.throttle ? 0.35 : 0;
      const targetClimbVel =
        wheelieBalance < 0.44
          ? 1.48 + throttleKick * 0.4
          : 0.62 + throttleKick * 0.5 + pendulumInstability;
      wheelieVel = expDamp(wheelieVel, targetClimbVel, 6.2, clampedDt);
      // Small organic pitch micro-surges make balancing feel genuinely alive & tricky!
      const balanceSurge =
        wheelieBalance > 0.42
          ? Math.sin(s.elapsedTime * 11.5) * 0.16 * clamp((wheelieBalance - 0.35) / 0.65, 0, 1)
          : 0;
      wheelieBalance += (wheelieVel + balanceSurge) * clampedDt;
      if (wheelieBalance >= 1.0) {
        // FULL LOOP-OUT FALL! Over-rotated backward -> dramatic fall animation, speed drop & recovery!
        wheelieWipeout = true;
        wheelieBalance = 0;
        wheelieVel = 0;
        s.wheelieAmount = 0;
        s.wheelieRisk = 0;
        s.wheelieWobble = 0;
        s.wheelieWipeoutTimer = WIPEOUT_DURATION;
        s.speed *= 0.22;
        s.boostTimer = 0;
        s.suspensionY = -0.14;
      }
    } else {
      // Releasing wheelie lets front-wheel gravity pull nose back down smoothly so feathering saves you!
      const targetDropVel = input.brake ? -2.25 : s.grounded ? -1.18 : -0.78;
      wheelieVel = expDamp(wheelieVel, targetDropVel, 8.8, clampedDt);
      wheelieBalance = Math.max(0, wheelieBalance + wheelieVel * clampedDt);
      if (wheelieBalance <= 0.001) {
        wheelieBalance = 0;
        wheelieVel = 0;
      }
    }
  } else {
    wheelieBalance = 0;
    wheelieVel = 0;
  }
  s.wheelieBalance = wheelieBalance;
  s.wheelieVel = wheelieVel;
  const wheelieRisk = clamp((wheelieBalance - 0.68) / 0.32, 0, 1);
  s.wheelieRisk = wheelieRisk;
  // Live multi-harmonic imbalance sway (starts gently in sweet spot, fights hard in danger zone + steering!)
  const imbalanceAmp =
    isMotorcycle && !recoveringFromWipeout && wheelieBalance > 0.28
      ? clamp((wheelieBalance - 0.28) / 0.72, 0, 1)
      : 0;
  const rawWobble =
    imbalanceAmp > 0
      ? (Math.sin(s.elapsedTime * 9.2) * 0.58 +
          Math.sin(s.elapsedTime * 16.4 + 1.3) * 0.42 +
          s.steerAngle * 0.45) *
        (0.28 + wheelieRisk * 0.72) *
        imbalanceAmp
      : 0;
  const wheelieWobble = expDamp(s.wheelieWobble ?? 0, clamp(rawWobble, -1, 1), 12.0, clampedDt);
  s.wheelieWobble = wheelieWobble;
  const targetWheelieVisual = clamp(wheelieBalance / 0.68, 0, 1.38);
  s.wheelieAmount = expDamp(s.wheelieAmount ?? 0, targetWheelieVisual, 11.5, clampedDt);
  const wheelieActive = isMotorcycle && !recoveringFromWipeout && wheelieBalance >= 0.34;
  // Expressive balance pitch oscillation + high nose lift so danger near loop-out is unmistakable!
  const pitchTeeter =
    imbalanceAmp > 0
      ? (Math.sin(s.elapsedTime * 13.5) * 0.032 + Math.cos(s.elapsedTime * 21.0) * 0.028) *
        (0.2 + wheelieRisk * 0.95)
      : 0;
  const wheeliePitch =
    isMotorcycle && !recoveringFromWipeout
      ? clamp(wheelieBalance * 0.84, 0, 0.88) + pitchTeeter
      : 0;
  const wheelieWipeoutProgress =
    isMotorcycle && (s.wheelieWipeoutTimer ?? 0) > 0
      ? clamp(1 - (s.wheelieWipeoutTimer ?? 0) / WIPEOUT_DURATION, 0, 1)
      : 0;

  // Silky-Smooth Progressive Car & Rally Drifting:
  // Enters smoothly with `driftBlend`, stays engaged while Drift is held (even while counter-steering
  // to widen the corner arc!), charges 3-tier Mini-Turbo, and unwinds cleanly without snapping!
  const wantsEnterDrift =
    !isMotorcycle &&
    s.grounded &&
    s.speed > 9.0 &&
    input.drift &&
    !input.brake &&
    Math.abs(s.steerAngle) > 0.12;
  const canSustainDrift =
    !isMotorcycle && s.grounded && s.speed > 7.2 && input.drift && !input.brake && s.isDrifting;

  if (canSustainDrift || wantsEnterDrift) {
    if (!s.isDrifting) {
      s.isDrifting = true;
      s.driftDir = s.steerAngle >= 0 ? 1 : -1;
    }
    const steerIntoDrift = s.steerAngle * s.driftDir; // +1 tightening into apex, -1 counter-steering wide
    const chargeRate = 0.88 + Math.max(0, steerIntoDrift) * 0.55;
    s.driftCharge = Math.min(2.2, s.driftCharge + clampedDt * chargeRate);
    s.driftTier = s.driftCharge >= 1.7 ? 3 : s.driftCharge >= 1.0 ? 2 : s.driftCharge >= 0.42 ? 1 : 0;
  } else {
    if (s.isDrifting && s.driftTier >= 1) {
      driftBoostTier = s.driftTier as 1 | 2 | 3;
      s.boostTimer = Math.max(s.boostTimer, 0.95 + s.driftTier * 0.5);
      s.boostsHit += 1;
      boostTriggered = true;
    }
    s.isDrifting = false;
    s.driftDir = 0;
    s.driftCharge = Math.max(0, s.driftCharge - clampedDt * 2.8);
    s.driftTier = 0;
  }
  const driftBlend = expDamp(s.driftBlend ?? 0, s.isDrifting ? 1 : 0, s.isDrifting ? 6.8 : 5.6, clampedDt);
  s.driftBlend = driftBlend;

  // Speed & progressive controllable engine thrust (never lunges uncontrollably from 0 or creeps hands-free!)
  // Non-water vehicles slow noticeably in water so Water craft own aquatic routes,
  // while flooring combined off-road + water slowdown so cars never stall to a crawl.
  const inWater = submerged || surf.isWater;
  const waterMult = inWater ? 0.74 : 1.0;
  const effectiveSpeedScale = inWater ? Math.max(0.62, speedScale * waterMult) : speedScale;
  const baseTop = isMotorcycle ? 29.0 : isSciFi ? 29.5 : 26.5;
  const topSpeed =
    baseTop * effectiveSpeedScale * (recoveringFromWipeout ? 0.55 : 1.0) +
    (s.boostTimer > 0 && input.throttle ? (isMotorcycle ? 7.2 : 7.5) * effectiveSpeedScale : 0) +
    s.downhillOverdrive * 4.0 * waterMult;
  // Smooth low-speed launch ramp so tapping throttle eases out smoothly instead of rocketing off the line
  const launchTorqueRamp = 0.50 + 0.50 * clamp(Math.abs(s.speed) / 11.0, 0, 1);
  const accelBase =
    (isMotorcycle ? 19.8 : isSciFi ? 16.8 : 16.0) *
    accelScale *
    launchTorqueRamp *
    (recoveringFromWipeout ? 0.42 : 1.0);

  if (s.grounded) {
    s.airTime = 0;
    const idleParked = !input.throttle && !input.brake && Math.abs(s.speed) < 0.85;
    if (input.throttle) {
      // Smooth drift cornering keeps momentum flowing instead of bogging down
      const driftAccelRetention = 1 - driftBlend * 0.08;
      s.speed += accelBase * waterMult * driftAccelRetention * clampedDt;
      s.brakeIntensity = Math.max(0, s.brakeIntensity - clampedDt * 6);
    } else if (input.brake) {
      if (s.speed > 1.2) {
        s.speed = Math.max(0, s.speed - 30.0 * clampedDt);
        s.brakeIntensity = Math.min(1, s.brakeIntensity + clampedDt * 6);
      } else {
        s.speed = Math.max(-10.0, s.speed - 14.0 * clampedDt);
        s.brakeIntensity = 0.5;
      }
    } else {
      // Natural rolling resistance scaled by road vs off-road & water surface drag
      const coastRate = inWater ? 1.45 : 0.92 * surfaceDragScale;
      s.speed *= Math.exp(-coastRate * clampedDt);
      if (Math.abs(s.speed) < 0.14) s.speed = 0;
      s.brakeIntensity = Math.max(0, s.brakeIntensity - clampedDt * 5);
    }

    // Boost amplifies active throttle (never rockets the car forward when player isn't accelerating!)
    if (s.boostTimer > 0 && input.throttle) {
      s.speed += 13.5 * clampedDt;
    }

    // Slope gravity: idle parking hold prevents creeping downhill at spawn without accelerating!
    if (!idleParked) {
      const coastSlopeMult = input.throttle ? 1.0 : 0.35;
      s.speed += slopeSin * 13.0 * coastSlopeMult * clampedDt;
    } else {
      s.speed = 0;
    }
    const prevOd = s.downhillOverdrive;
    if (input.throttle && slopeSin > 0.14 && s.speed > 12) {
      s.downhillOverdrive = clamp(s.downhillOverdrive + clampedDt * 1.2, 0, 1);
      if (prevOd < 0.35 && s.downhillOverdrive >= 0.35) {
        downhillRushTriggered = true;
      }
    } else {
      s.downhillOverdrive = Math.max(0, s.downhillOverdrive - clampedDt * 0.85);
    }

    s.speed = clamp(s.speed, -10.5, topSpeed);

    // Progressive steering yaw rate: silky counter-steer modulation while drifting!
    const speedFactor = clamp(Math.abs(s.speed) / 7.5, 0, 1);
    const reverseSign = s.speed < -0.2 ? -1 : 1;
    const highSpeedDamp = 1 - clamp((Math.abs(s.speed) - 18) / 38, 0, 0.3);

    let targetYawRate: number;
    if (driftBlend > 0.02 && s.driftDir !== 0) {
      // Smoothly modulate corner tightness: counter-steer widens arc (0.42x), steering in tightens apex (1.36x)
      const steerInto = s.steerAngle * s.driftDir; // -1..+1
      const driftArcFactor = clamp(0.86 + steerInto * 0.52, 0.32, 1.42);
      const driftYaw = -s.driftDir * 1.85 * driftArcFactor * handlingScale * speedFactor * highSpeedDamp;
      const normalYaw = -s.steerAngle * 2.1 * handlingScale * speedFactor * highSpeedDamp * reverseSign;
      targetYawRate = normalYaw * (1 - driftBlend) + driftYaw * driftBlend;
    } else {
      targetYawRate =
        -s.steerAngle * 2.12 * handlingScale * speedFactor * highSpeedDamp * reverseSign;
    }
    // Smooth chassis rotational inertia: finite angular acceleration prevents snapping right -> left
    // while keeping full steady-state cornering authority and strong forward linear momentum!
    const isReversingYaw = targetYawRate * s.yawRate < -0.01;
    const yawResp = isMotorcycle
      ? isReversingYaw
        ? 4.6
        : 5.8
      : isReversingYaw
        ? 4.2
        : 5.4;
    const maxYawAccel = isMotorcycle ? 6.6 : 5.4;
    s.yawRate = stepRateLimitedDamp(s.yawRate, targetYawRate, yawResp, maxYawAccel, clampedDt);
    s.yaw = wrapAngle(s.yaw + s.yawRate * clampedDt);

    // Soft world boundary turnback
    const radialDist = Math.hypot(s.x, s.z);
    const maxRoamRadius = Math.max(120, softRadius * 0.94);
    if (radialDist > maxRoamRadius && s.speed > 0.5) {
      const toCenterYaw = Math.atan2(s.x, s.z);
      s.yaw = lerpAngle(s.yaw, toCenterYaw, clampedDt * 2.6);
    }

    // Silky progressive slip angle & travel-heading blend (zero jerky snapping!)
    const steerIntoDrift = s.driftDir !== 0 ? s.steerAngle * s.driftDir : 0;
    const targetSlip =
      s.driftDir !== 0
        ? s.driftDir * clamp(0.22 + steerIntoDrift * 0.13, 0.11, 0.35) * driftBlend
        : 0;
    s.slipAngle = expDamp(s.slipAngle, targetSlip, 6.6, clampedDt);
    const moveYaw = s.yaw - s.slipAngle * 0.52;
    const mvx = -Math.sin(moveYaw) * s.speed;
    const mvz = -Math.cos(moveYaw) * s.speed;

    // Track real ground vertical velocity along the current uphill/downhill slope BEFORE stepping XZ
    const prevY = s.y;
    const slopeVyNow = Math.tan(clamp(slope.pitch, -0.78, 0.78)) * Math.max(0, s.speed);
    const smoothSlopeVy = expDamp(s.vy, slopeVyNow, 12.5, clampedDt);

    // Realistic road tire grip: normal driving tracks the nose heading cleanly (no sideways ice-skating!),
    // while active Drifting loosens rear grip for silky controllable tail-out cornering!
    const prevHoriz = Math.hypot(s.vx, s.vz);
    if (Math.abs(s.speed) > 1.2 && prevHoriz > 1.0 && s.speed * (s.vx * (-Math.sin(s.yaw)) + s.vz * (-Math.cos(s.yaw))) >= -2.0) {
      const gripBase = isMotorcycle ? 13.5 : s.isDrifting ? 3.2 : 10.5;
      const speedGripDrop = s.isDrifting ? 1 - clamp((Math.abs(s.speed) - 10) / 30, 0, 0.32) : 1.0;
      const tireGrip = gripBase * speedGripDrop;
      s.vx = expDamp(s.vx, mvx, tireGrip, clampedDt);
      s.vz = expDamp(s.vz, mvz, tireGrip, clampedDt);
      const blendedLen = Math.hypot(s.vx, s.vz);
      if (blendedLen > 0.05) {
        const speedNormScale = Math.abs(s.speed) / blendedLen;
        s.vx *= speedNormScale;
        s.vz *= speedNormScale;
      }
    } else {
      s.vx = mvx;
      s.vz = mvz;
    }
    s.x += s.vx * clampedDt;
    s.z += s.vz * clampedDt;
    s.progressDist += Math.abs(s.speed) * clampedDt;

    const nextSurf = sampleOpenWorldSurface(s.x, s.z, groundHeightAt, false);
    const nextSlope = surfacePitchRollForYaw(nextSurf.nx, nextSurf.ny, nextSurf.nz, s.yaw);
    const targetY = nextSurf.groundY + 0.04;

    // Realistic Ballistic Hill-Crest Jumping for ALL Ground Vehicles (Car, Rally Car, Motorcycle):
    // Predict natural gravity arc from current slope velocity; when the hill drops away beneath
    // the parabolic arc (or at a sharp ledge), detach cleanly into real airtime instead of snapping down!
    const carGravity = 21.5;
    const ballisticY = prevY + smoothSlopeVy * clampedDt - 0.5 * carGravity * clampedDt * clampedDt;
    const crestDetached =
      !submerged &&
      s.speed > 9.5 &&
      smoothSlopeVy > 1.35 &&
      nextSlope.pitch < slope.pitch - 0.032 &&
      ballisticY > targetY + 0.075;
    const ledgeDropDetached =
      !submerged && Math.abs(s.speed) > 7.5 && targetY < prevY - 0.52;

    if (crestDetached || ledgeDropDetached) {
      s.grounded = false;
      s.airTime = clampedDt;
      jumpedOffCrest = true;
      s.vy = crestDetached
        ? clamp(smoothSlopeVy * 1.04, 1.5, 16.5)
        : clamp(smoothSlopeVy, -1.5, 12.0);
      s.y = Math.max(targetY + 0.06, ballisticY);
    } else {
      const dampedY = expDamp(s.y, targetY, 22.0, clampedDt);
      s.y = Math.max(dampedY, targetY - 0.01);
      const instantVy = (s.y - prevY) / clampedDt;
      s.vy = expDamp(s.vy, instantVy, 13.0, clampedDt);
      s.pitch = expDampAngle(s.pitch, nextSlope.pitch, 10.5, clampedDt);
      s.roll = expDampAngle(s.roll, nextSlope.roll, 10.5, clampedDt);
    }

    // Suspension & tire slip telemetry
    s.lateralG = clamp(s.yawRate * s.speed * 0.075, -2.2, 2.2);
    s.longitudinalG = clamp((s.speed - prevSpeed) / (clampedDt * 10.0), -2.0, 2.0);
    s.tireSlipIntensity =
      driftBlend > 0.04
        ? clamp(0.28 + driftBlend * 0.62, 0, 1)
        : Math.min(1, Math.abs(s.lateralG) * 0.35 + s.brakeIntensity * 0.45);
    s.suspensionPitch = clamp(-s.longitudinalG * 0.045, -0.09, 0.09);
    s.suspensionRoll = clamp(-s.lateralG * 0.065, -0.13, 0.13);
    s.suspensionY = clamp(-Math.abs(yDeltaSafe(s.vy)) * 0.008, -0.08, 0.08);
    s.curbRumble = Math.abs(slopeSin) > 0.28 && Math.abs(s.speed) > 10 ? 0.35 : 0;
  } else {
    // True Ballistic Airborne Arc for Cars, Rally Cars & Motorcycles!
    s.airTime = (s.airTime ?? 0) + clampedDt;
    const carGravity = 21.5;
    s.vy -= carGravity * clampedDt;
    // Slight realistic air drag + gentle midair nose-trim steering
    const airDrag = Math.exp(-0.06 * clampedDt);
    s.vx *= airDrag;
    s.vz *= airDrag;
    if (Math.abs(s.steerAngle) > 0.05) {
      s.yaw = wrapAngle(s.yaw - s.steerAngle * 0.48 * clampedDt);
    }
    s.x += s.vx * clampedDt;
    s.z += s.vz * clampedDt;
    s.y += s.vy * clampedDt;
    s.speed = Math.hypot(s.vx, s.vz);
    s.progressDist += Math.abs(s.speed) * clampedDt;
    // Pitch follows natural parabolic flight velocity vector
    const arcPitch = clamp(Math.atan2(s.vy, Math.max(8, s.speed)) * 0.72, -0.44, 0.48);
    s.pitch = expDampAngle(s.pitch, arcPitch, 4.2, clampedDt);
    s.roll = expDampAngle(s.roll, -s.steerAngle * 0.16, 4.5, clampedDt);
    s.tireSlipIntensity = 0;

    const landSurf = sampleOpenWorldSurface(s.x, s.z, groundHeightAt, false);
    const landY = landSurf.groundY + 0.04;
    if (s.y <= landY && s.vy <= 0) {
      const impactVy = Math.abs(s.vy);
      if ((s.airTime ?? 0) >= 0.18 && impactVy >= 2.2) {
        landedFromJump = true;
        landingImpactSpeed = impactVy;
      }
      s.y = landY;
      s.vy = 0;
      s.grounded = true;
      s.airTime = 0;
      s.suspensionY = -clamp(impactVy * 0.012, 0.04, 0.11);
      const landSlope = surfacePitchRollForYaw(landSurf.nx, landSurf.ny, landSurf.nz, s.yaw);
      s.pitch = expDampAngle(s.pitch, landSlope.pitch, 16.0, clampedDt);
      s.roll = expDampAngle(s.roll, landSlope.roll, 16.0, clampedDt);
    }
  }

  // Soft radial clamp
  const finalDist = Math.hypot(s.x, s.z);
  const hardLimit = Math.max(140, softRadius * 1.02);
  if (finalDist > hardLimit) {
    const scale = hardLimit / finalDist;
    s.x *= scale;
    s.z *= scale;
  }

  // Wheel rotation & 6-speed sequential gearbox telemetry
  s.wheelAngle += (s.speed / 0.38) * clampedDt;
  if (s.speed < -0.25) {
    s.gear = -1;
    s.rpm = clamp(0.22 + (Math.abs(s.speed) / 10.5) * 0.65, 0.18, 0.92);
  } else {
    const gearBounds = [0, 6.5, 12.0, 17.5, 23.0, 29.0, 42.0];
    let g = 1;
    for (let i = 1; i <= 6; i++) {
      if (s.speed >= gearBounds[i - 1]) g = i;
    }
    s.gear = g;
    if (g > prevGear && prevGear > 0 && input.throttle) {
      gearShiftedUp = true;
      s.shiftTimer = 0.16;
    }
    const low = gearBounds[g - 1];
    const high = gearBounds[g];
    const frac = clamp((s.speed - low) / Math.max(1, high - low), 0, 1);
    s.rpm = clamp(0.22 + frac * 0.74 + (s.boostTimer > 0 ? 0.08 : 0), 0.16, 1.0);
  }

  return {
    next: s,
    boostTriggered,
    driftBoostTier,
    gearShiftedUp,
    downhillRushTriggered,
    wheelieActive,
    wheeliePitch,
    wheelieBalance,
    wheelieRisk,
    wheelieWobble,
    wheelieWipeout,
    wheelieWipeoutProgress,
    jumpedOffCrest,
    landedFromJump,
    landingImpactSpeed,
  };
}

function yDeltaSafe(vy: number): number {
  return Number.isFinite(vy) ? vy : 0;
}
