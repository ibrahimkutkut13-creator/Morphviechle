// ---------------------------------------------------------------------------
// Skyline Courier — Pure Secondary-Motion Vehicle & Camera Animation Solver
// Computes spring-damped suspension travel, acceleration squat / brake dive,
// high-speed rider aero-tuck, and comfortable dynamic chase-camera bank roll.
// Pure math only (zero Three.js / DOM dependencies) for deterministic unit tests.
// ---------------------------------------------------------------------------

export interface VehicleAnimationState {
  /** Vertical spring suspension offset in meters (negative = compressed). */
  suspOffset: number;
  /** Vertical spring velocity in m/s. */
  suspVel: number;
  /** Longitudinal squat/dive pitch offset in radians (+ = nose up accel, - = brake dive). */
  squatPitch: number;
  /** Rider aerodynamic forward tuck blend [0..1] (0 = upright cruise, 1 = full high-speed tuck). */
  tuckFactor: number;
  /** Dynamic chase-camera corner banking roll in radians (safely clamped within ±0.068 rad). */
  cameraBankRoll: number;
  /** Previous speed sample for longitudinal acceleration derivation. */
  prevSpeed: number;
  /** Previous grounded flag for landing compression impulse detection. */
  wasGrounded: boolean;
}

export interface VehicleAnimationInput {
  dt: number;
  elapsed: number;
  speed: number;
  steerAngle: number;
  brakeIntensity: number;
  boostActive: boolean;
  wheelieActive: boolean;
  drifting: boolean;
  grounded: boolean;
  onRoad: boolean;
  /** Optional downward impact velocity (positive m/s) when touching down from airtime. */
  landingSpeed?: number;
}

export interface VehicleAnimationOutput {
  suspOffset: number;
  squatPitch: number;
  tuckFactor: number;
  cameraBankRoll: number;
  /** Normalized glowing rim / exhaust intensity [0..1]. */
  energyPulse: number;
  /** True when a touchdown compression impulse fired on this tick. */
  landedImpulse: boolean;
}

export const MAX_CAMERA_BANK_ROLL_RAD = 0.068;
export const MAX_SUSP_TRAVEL_M = 0.16;

export function createInitialVehicleAnimationState(): VehicleAnimationState {
  return {
    suspOffset: 0,
    suspVel: 0,
    squatPitch: 0,
    tuckFactor: 0,
    cameraBankRoll: 0,
    prevSpeed: 0,
    wasGrounded: true,
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function expBlend(current: number, target: number, rate: number, dt: number): number {
  const alpha = 1 - Math.exp(-Math.max(0, rate) * Math.max(0, dt));
  return current + (target - current) * alpha;
}

/**
 * Triggers a clean downward suspension compression impulse (e.g., jump landing,
 * speed-bump clear, or hard impact).
 */
export function triggerSuspensionImpulse(
  state: VehicleAnimationState,
  intensity = 1.0,
): void {
  const impulse = clamp(intensity, 0.15, 2.2);
  state.suspVel = clamp(state.suspVel - impulse * 1.65, -3.4, 3.4);
}

/**
 * Steps secondary vehicle & camera animation physics cleanly for one frame.
 */
export function stepVehicleAnimation(
  state: VehicleAnimationState,
  input: VehicleAnimationInput,
): VehicleAnimationOutput {
  const dt = clamp(input.dt, 0.0001, 0.06);
  const absSpeed = Math.abs(input.speed);
  const speedNorm = clamp(absSpeed / 30, 0, 1);

  // 1. Detect touchdown landing compression impulse
  let landedImpulse = false;
  if (input.grounded && !state.wasGrounded) {
    const dropFactor = clamp((input.landingSpeed ?? 4.5) / 5.5, 0.35, 1.8);
    triggerSuspensionImpulse(state, dropFactor);
    landedImpulse = true;
  }
  state.wasGrounded = input.grounded;

  // 2. Subtle off-road terrain micro-chatter when rolling off paved roads
  if (input.grounded && !input.onRoad && absSpeed > 4) {
    const chatter =
      Math.sin(input.elapsed * 29.0) * 0.55 + Math.cos(input.elapsed * 43.0) * 0.45;
    state.suspVel += chatter * speedNorm * 0.85 * dt;
  }

  // 3. Semi-implicit 2nd-order spring-damper for crisp suspension compression & rebound
  const stiffness = 135;
  const damping = 16.5;
  const accel = -stiffness * state.suspOffset - damping * state.suspVel;
  state.suspVel += accel * dt;
  state.suspOffset = clamp(
    state.suspOffset + state.suspVel * dt,
    -MAX_SUSP_TRAVEL_M,
    MAX_SUSP_TRAVEL_M * 0.72,
  );
  if (Math.abs(state.suspOffset) < 0.0004 && Math.abs(state.suspVel) < 0.002) {
    state.suspOffset = 0;
    state.suspVel = 0;
  }

  // 4. Longitudinal acceleration squat (nose lifts) vs braking nose-dive (forks compress)
  const rawAccel = (input.speed - state.prevSpeed) / dt;
  state.prevSpeed = input.speed;
  const clampedAccel = clamp(rawAccel, -28, 28);
  let targetSquat = 0;
  if (input.brakeIntensity > 0.1) {
    // Nose dives smoothly into the front forks under braking
    targetSquat = -clamp(input.brakeIntensity, 0, 1) * (0.055 + speedNorm * 0.055);
  } else {
    // Rear squats & nose lifts slightly under hard throttle or nitro boost
    const boostKick = input.boostActive ? 0.048 : 0;
    targetSquat = clamp(clampedAccel * 0.0032 + boostKick, -0.05, 0.088);
  }
  if (!input.grounded) {
    targetSquat *= 0.25;
  }
  state.squatPitch = expBlend(state.squatPitch, targetSquat, 11.5, dt);

  // 5. Dynamic Rider Aero-Tuck (crouches low over tank above 14 m/s, sits up on brake/wheelie)
  const rawTuck =
    input.wheelieActive || input.brakeIntensity > 0.25
      ? 0
      : clamp((absSpeed - 12) / 16, 0, 1) * (input.boostActive ? 1.0 : 0.88);
  state.tuckFactor = expBlend(state.tuckFactor, clamp(rawTuck, 0, 1), 6.8, dt);

  // 6. Comfortable Cinematic Chase-Camera Corner Banking Roll
  const steerNorm = clamp(input.steerAngle, -1.2, 1.2);
  const driftMult = input.drifting ? 1.32 : 1.0;
  const targetBankRoll = clamp(
    steerNorm * 0.046 * speedNorm * driftMult,
    -MAX_CAMERA_BANK_ROLL_RAD,
    MAX_CAMERA_BANK_ROLL_RAD,
  );
  state.cameraBankRoll = expBlend(state.cameraBankRoll, targetBankRoll, 7.2, dt);

  const energyPulse = clamp(
    speedNorm * 0.55 +
      (input.boostActive ? 0.45 : 0) +
      (input.wheelieActive || input.drifting ? 0.22 : 0),
    0,
    1,
  );

  return {
    suspOffset: state.suspOffset,
    squatPitch: state.squatPitch,
    tuckFactor: state.tuckFactor,
    cameraBankRoll: state.cameraBankRoll,
    energyPulse,
    landedImpulse,
  };
}
