// ---------------------------------------------------------------------------
// Skyline Courier — Parabolic Parcel Throw Physics & Aim Lock System
// Pure TypeScript math with zero Three.js / DOM dependencies.
// ---------------------------------------------------------------------------

export const THROW_GRAVITY = 22.0; // m/s^2 snappy arcade arc
export const THROW_MAX_RANGE_GROUND = 48.0; // meters
export const THROW_MAX_RANGE_AIR = 62.0; // meters (aerial drops have wider reach)
export const THROW_MIN_FLIGHT_SEC = 0.42;
export const THROW_MAX_FLIGHT_SEC = 1.28;
export const THROW_LANDING_RADIUS_BONUS = 3.8; // generous catch radius around porch bay

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface ThrowAimEvaluation {
  inRange: boolean;
  locked: boolean;
  horizDist: number;
  flightTimeSec: number;
  launchX: number;
  launchY: number;
  launchZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface ActiveParcelThrowState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  bayRadius: number;
  elapsedSec: number;
  expectedFlightSec: number;
  spinAngle: number;
  /** Set briefly after a miss so the player sees a playful bounce before retrying. */
  missBounceTimer: number;
  lastOutcome: 'none' | 'hit' | 'miss';
}

export function createInitialParcelThrowState(): ActiveParcelThrowState {
  return {
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    bayRadius: 6,
    elapsedSec: 0,
    expectedFlightSec: 0.7,
    spinAngle: 0,
    missBounceTimer: 0,
    lastOutcome: 'none',
  };
}

/**
 * Evaluates whether the courier is within throw range of the active drop-off bay
 * and computes an exact parabolic launch velocity vector from the vehicle's
 * current pose directly onto the porch landing zone.
 */
export function evaluateParcelThrowAim(params: {
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  isAerial: boolean;
  destX: number;
  destY: number;
  destZ: number;
}): ThrowAimEvaluation {
  const { playerX, playerY, playerZ, playerYaw, isAerial, destX, destY, destZ } = params;
  const maxRange = isAerial ? THROW_MAX_RANGE_AIR : THROW_MAX_RANGE_GROUND;

  // Launch from right above the courier pod/shoulder
  const launchX = playerX;
  const launchY = playerY + (isAerial ? 0.35 : 1.35);
  const launchZ = playerZ;

  const dx = destX - launchX;
  const dz = destZ - launchZ;
  const horizDist = Math.hypot(dx, dz);
  const vertDist = Math.abs(playerY - destY);

  const inRange = horizDist <= maxRange && (isAerial ? vertDist <= 46 : vertDist <= 14);

  // Check facing lock (if close <= 16m, allow 360-degree quick toss; otherwise generous ~120deg forward cone)
  const fx = -Math.sin(playerYaw);
  const fz = -Math.cos(playerYaw);
  const dirDot = horizDist > 0.01 ? (dx * fx + dz * fz) / horizDist : 1;
  const locked = inRange && (horizDist <= 16 || dirDot >= -0.35);

  const targetX = destX;
  const targetY = destY + 0.35;
  const targetZ = destZ;

  // Flight duration scales smoothly with horizontal distance for a crisp, readable arc
  const distNorm = Math.min(1, horizDist / maxRange);
  const flightTimeSec =
    THROW_MIN_FLIGHT_SEC + distNorm * (THROW_MAX_FLIGHT_SEC - THROW_MIN_FLIGHT_SEC);

  const vx = dx / flightTimeSec;
  const vz = dz / flightTimeSec;
  const dy = targetY - launchY;
  const vy = (dy + 0.5 * THROW_GRAVITY * flightTimeSec * flightTimeSec) / flightTimeSec;

  return {
    inRange,
    locked,
    horizDist,
    flightTimeSec,
    launchX,
    launchY,
    launchZ,
    targetX,
    targetY,
    targetZ,
    vx,
    vy,
    vz,
  };
}

/**
 * Samples N+1 points along the parabolic aim trajectory for rendering the 3D throw guide arc.
 */
export function sampleThrowTrajectoryPoints(
  aim: ThrowAimEvaluation,
  segments = 18,
): Vec3Like[] {
  const count = Math.max(4, segments);
  const pts: Vec3Like[] = [];
  for (let i = 0; i <= count; i += 1) {
    const t = (i / count) * aim.flightTimeSec;
    pts.push({
      x: aim.launchX + aim.vx * t,
      y: aim.launchY + aim.vy * t - 0.5 * THROW_GRAVITY * t * t,
      z: aim.launchZ + aim.vz * t,
    });
  }
  return pts;
}

/**
 * Launches a physical parcel projectile toward the aimed drop-off bay.
 */
export function launchParcelThrow(
  state: ActiveParcelThrowState,
  aim: ThrowAimEvaluation,
  bayRadius: number,
): boolean {
  if (!aim.inRange || state.active) return false;
  state.active = true;
  state.x = aim.launchX;
  state.y = aim.launchY;
  state.z = aim.launchZ;
  state.vx = aim.vx;
  state.vy = aim.vy;
  state.vz = aim.vz;
  state.targetX = aim.targetX;
  state.targetY = aim.targetY;
  state.targetZ = aim.targetZ;
  state.bayRadius = Math.max(3.5, bayRadius);
  state.elapsedSec = 0;
  state.expectedFlightSec = aim.flightTimeSec;
  state.spinAngle = 0;
  state.missBounceTimer = 0;
  state.lastOutcome = 'none';
  return true;
}

export interface ParcelThrowStepResult {
  event: 'none' | 'landed-hit' | 'landed-miss';
  landingX: number;
  landingY: number;
  landingZ: number;
  throwBonusMeters: number;
}

/**
 * Advances an in-flight thrown parcel by `dt` seconds and resolves landing hits cleanly.
 */
export function stepParcelThrow(
  state: ActiveParcelThrowState,
  dt: number,
  groundHeightAt: (x: number, z: number) => number,
): ParcelThrowStepResult {
  if (state.missBounceTimer > 0) {
    state.missBounceTimer = Math.max(0, state.missBounceTimer - dt);
  }
  if (!state.active || dt <= 0) {
    return {
      event: 'none',
      landingX: state.x,
      landingY: state.y,
      landingZ: state.z,
      throwBonusMeters: 0,
    };
  }

  state.elapsedSec += dt;
  state.x += state.vx * dt;
  state.y += state.vy * dt - 0.5 * THROW_GRAVITY * dt * dt;
  state.vy -= THROW_GRAVITY * dt;
  state.z += state.vz * dt;
  state.spinAngle += dt * 9.5;

  const groundY = Math.max(state.targetY - 0.35, groundHeightAt(state.x, state.z));
  const hitGround = state.y <= groundY + 0.32 || state.elapsedSec >= state.expectedFlightSec * 1.06;

  if (!hitGround) {
    return {
      event: 'none',
      landingX: state.x,
      landingY: state.y,
      landingZ: state.z,
      throwBonusMeters: 0,
    };
  }

  // Resolve landing accuracy against the porch bay
  const distToBay = Math.hypot(state.x - state.targetX, state.z - state.targetZ);
  const catchRadius = state.bayRadius + THROW_LANDING_RADIUS_BONUS;
  state.active = false;
  state.y = Math.max(groundY + 0.25, state.targetY);

  if (distToBay <= catchRadius) {
    state.lastOutcome = 'hit';
    return {
      event: 'landed-hit',
      landingX: state.targetX,
      landingY: state.targetY,
      landingZ: state.targetZ,
      throwBonusMeters: Math.round(Math.hypot(state.vx, state.vz) * state.expectedFlightSec),
    };
  }

  state.lastOutcome = 'miss';
  state.missBounceTimer = 0.65;
  return {
    event: 'landed-miss',
    landingX: state.x,
    landingY: state.y,
    landingZ: state.z,
    throwBonusMeters: 0,
  };
}
