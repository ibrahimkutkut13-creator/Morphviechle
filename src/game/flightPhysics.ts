import {
  BreezeRingSpec,
  CloudSpec,
  LagoonDraftSpec,
  ThermalSpec,
  WATER_LEVEL,
  WORLD_SOFT_RADIUS,
  WindStreamSpec,
} from './worldLayout';

export interface FlightInput {
  /** -1 (turn left) to +1 (turn right) */
  steerX: number;
  /** -1 (dive down) to +1 (climb up) */
  steerY: number;
  /** Continuous breeze surge held */
  surge: boolean;
  /** Single-frame edge trigger for wing-beat / harmonic beat / hydro-vault */
  surgeJustPressed?: boolean;
  /** Streamline wings in a dive tuck to cut air drag and build speed */
  tuck?: boolean;
  /** Continuous manual roll/tilt: +1 (tilt left / Q) to -1 (tilt right / E) */
  rollInput?: number;
  /** Direct lateral strafe movement: -1 (move left / L1) to +1 (move right / R1) */
  strafeX?: number;
  /** Edge triggers for a silky 360-degree corkscrew spiral roll */
  spiralLeft?: boolean;
  spiralRight?: boolean;
  /** Standard arcade plane controls: steering left/right (Stick / A-D / L1-R1) automatically banks wings & turns with coordinated rotation */
  arcadeBankTurn?: boolean;
  /** Dedicated watercraft mode: high-speed hydrofoil skimming & full-speed agile underwater swimming */
  isWatercraft?: boolean;
  /** Active aerial vehicle class for realistic per-craft mass, rotational inertia & momentum carry */
  flyerType?: AerialFlyerProfileId;
}

export type AerialFlyerProfileId = 'jet' | 'classic-plane' | 'watercraft' | 'spirit' | 'drone';

export interface AerialMomentumProfile {
  readonly id: AerialFlyerProfileId;
  /** Hydraulic/aileron control-surface slew speed (units/s) preventing instant +1 -> -1 snaps */
  readonly controlSlewRate: number;
  /** Control-surface exponential smoothing rate (1/s) */
  readonly controlDamp: number;
  /** Angular spring stiffness pulling roll toward target bank */
  readonly rollStiffness: number;
  /** Roll angular velocity damping (lower = smoother, weightier bank transition) */
  readonly rollRateDamping: number;
  /** Max roll angular acceleration (rad/s^2) for smooth S-curve bank reversals */
  readonly maxRollAccel: number;
  /** Peak roll angular speed (rad/s) */
  readonly maxRollRate: number;
  /** Yaw angular velocity damping (lower = smoother left<->right turn transition) */
  readonly yawInertiaDamp: number;
  /** Max yaw angular acceleration (rad/s^2) preventing snappy nose whips */
  readonly maxYawAccel: number;
  /** Pitch angular velocity damping */
  readonly pitchInertiaDamp: number;
  /** Sustained turn-rate scale controlling realistic turn radius (lower = heavier wide arc, e.g. Sci-Fi Jet) */
  readonly turnRateScale: number;
  /** High-speed turn-radius widening factor (faster flight = wider realistic arc, v^2/R momentum) */
  readonly highSpeedTurnWiden: number;
  /** Fraction of yaw rate driven directly by rudder/stick vs wing bank angle */
  readonly directYawShare: number;
  /** Fraction of yaw rate coupled to actual wing bank sin(roll) */
  readonly bankYawShare: number;
  /** Aerodynamic weathervane alignment locking flight velocity cleanly along the forward nose vector */
  readonly lateralGrip: number;
  /** Scale for direct sideways lateral glide (0 on fixed-wing aircraft so they NEVER fly sideways!) */
  readonly lateralGlideScale: number;
  /** Multiplier on max bank angle */
  readonly maxBankScale: number;
  /** Progressive analog response curve exponent for fine joystick precision */
  readonly steerExpo: number;
}

const AERIAL_MOMENTUM_PROFILES: Readonly<Record<AerialFlyerProfileId, AerialMomentumProfile>> = {
  // Large, heavy forward-swept Sci-Fi Jet:
  // Velocity ALWAYS tracks the forward nose vector (zero sideways crabbing!),
  // while heavy mass & speed create a wide, majestic banked turn arc and silky right <-> left roll transitions.
  jet: {
    id: 'jet',
    controlSlewRate: 4.8,
    controlDamp: 7.0,
    rollStiffness: 6.0,
    rollRateDamping: 5.2,
    maxRollAccel: 8.8,
    maxRollRate: 2.75,
    yawInertiaDamp: 4.4,
    maxYawAccel: 5.4,
    pitchInertiaDamp: 6.0,
    turnRateScale: 0.66,
    highSpeedTurnWiden: 0.28,
    directYawShare: 0.12,
    bankYawShare: 1.50,
    lateralGrip: 18.0,
    lateralGlideScale: 0.0,
    maxBankScale: 1.10,
    steerExpo: 0.74,
  },
  // Heavy hydrofoil sub-craft: forward keel stays locked to velocity vector with sweeping curved arcs
  watercraft: {
    id: 'watercraft',
    controlSlewRate: 5.4,
    controlDamp: 7.8,
    rollStiffness: 6.4,
    rollRateDamping: 5.6,
    maxRollAccel: 9.8,
    maxRollRate: 2.95,
    yawInertiaDamp: 4.8,
    maxYawAccel: 6.2,
    pitchInertiaDamp: 6.2,
    turnRateScale: 0.78,
    highSpeedTurnWiden: 0.22,
    directYawShare: 0.14,
    bankYawShare: 1.48,
    lateralGrip: 18.0,
    lateralGlideScale: 0.0,
    maxBankScale: 0.96,
    steerExpo: 0.70,
  },
  // Classic prop monoplane: nimble coordinated banked flight strictly aligned with nose forward vector
  'classic-plane': {
    id: 'classic-plane',
    controlSlewRate: 6.2,
    controlDamp: 8.6,
    rollStiffness: 7.2,
    rollRateDamping: 6.2,
    maxRollAccel: 11.6,
    maxRollRate: 3.3,
    yawInertiaDamp: 5.6,
    maxYawAccel: 7.6,
    pitchInertiaDamp: 6.6,
    turnRateScale: 0.94,
    highSpeedTurnWiden: 0.18,
    directYawShare: 0.20,
    bankYawShare: 1.50,
    lateralGrip: 18.0,
    lateralGlideScale: 0.0,
    maxBankScale: 1.02,
    steerExpo: 0.70,
  },
  // Sky Spirit glider: graceful soaring bank arcs aligned tightly along the forward glide path
  spirit: {
    id: 'spirit',
    controlSlewRate: 6.6,
    controlDamp: 9.0,
    rollStiffness: 7.4,
    rollRateDamping: 6.4,
    maxRollAccel: 12.0,
    maxRollRate: 3.4,
    yawInertiaDamp: 5.8,
    maxYawAccel: 8.0,
    pitchInertiaDamp: 6.8,
    turnRateScale: 0.98,
    highSpeedTurnWiden: 0.14,
    directYawShare: 0.22,
    bankYawShare: 1.50,
    lateralGrip: 16.0,
    lateralGlideScale: 0.0,
    maxBankScale: 1.04,
    steerExpo: 0.72,
  },
  // Agile quad-rotor scout: multi-rotor hover craft capable of direct strafe & nimble heading control
  drone: {
    id: 'drone',
    controlSlewRate: 7.4,
    controlDamp: 11.8,
    rollStiffness: 8.4,
    rollRateDamping: 6.6,
    maxRollAccel: 13.0,
    maxRollRate: 3.6,
    yawInertiaDamp: 6.4,
    maxYawAccel: 8.2,
    pitchInertiaDamp: 7.2,
    turnRateScale: 1.0,
    highSpeedTurnWiden: 0.08,
    directYawShare: 0.94,
    bankYawShare: 0.35,
    lateralGrip: 4.5,
    lateralGlideScale: 1.12,
    maxBankScale: 0.92,
    steerExpo: 0.68,
  },
};

export function getAerialMomentumProfile(
  flyerType?: AerialFlyerProfileId,
  arcadeBankTurn?: boolean,
  isWatercraft?: boolean,
): AerialMomentumProfile {
  if (flyerType && AERIAL_MOMENTUM_PROFILES[flyerType]) {
    return AERIAL_MOMENTUM_PROFILES[flyerType];
  }
  if (isWatercraft) return AERIAL_MOMENTUM_PROFILES.watercraft;
  if (arcadeBankTurn) return AERIAL_MOMENTUM_PROFILES['classic-plane'];
  return AERIAL_MOMENTUM_PROFILES.drone;
}

export type FlightMoveTag =
  | 'none'
  | 'beat'
  | 'harmonic'
  | 'hydro-vault'
  | 'spiral'
  | 'ring'
  | 'swim-enter'
  | 'swim-dash'
  | 'breach'
  | 'ground-crash';

export interface FlightConfig {
  cruiseSpeed: number;
  minSpeed: number;
  surgeSpeed: number;
  maxSpeed: number;
  diveAccel: number;
  climbDrain: number;
  surgeAccel: number;
  airDrag: number;
  flapImpulse: number;
  maxYawRate: number;
  maxPitchRate: number;
  maxPitchAngle: number;
  minPitchAngle: number;
  maxBankAngle: number;
  bankTurnCoupling: number;
  yawDamping: number;
  pitchDamping: number;
  rollDamping: number;
  expoCurve: number;
  kbRampX: number;
  kbRampY: number;
  lateralGrip: number;
  verticalGrip: number;
  pitchHoldStrength: number;
  ceilingHeight: number;
  cushionHeight: number;
  hydroBoost: number;
  thermalLift: number;
  tuckDragScale: number;
  harmonicBoost: number;
  spiralSpeedKick: number;
  ridgeLiftScale: number;
}

export const DEFAULT_FLIGHT_CONFIG: FlightConfig = {
  cruiseSpeed: 19.5,
  minSpeed: 12.5,
  surgeSpeed: 29.0,
  maxSpeed: 39.0,
  diveAccel: 17.5,
  climbDrain: 10.2,
  surgeAccel: 2.5,
  airDrag: 0.48,
  flapImpulse: 14.0,
  maxYawRate: 1.66,
  maxPitchRate: 1.24,
  maxPitchAngle: 0.74,
  minPitchAngle: -0.70,
  maxBankAngle: 0.74,
  bankTurnCoupling: 0.72,
  yawDamping: 8.4,
  pitchDamping: 7.4,
  rollDamping: 7.4,
  expoCurve: 0.72,
  kbRampX: 4.6,
  kbRampY: 3.9,
  lateralGrip: 4.2,
  verticalGrip: 6.8,
  pitchHoldStrength: 0.42,
  ceilingHeight: 84.0,
  cushionHeight: 4.2,
  hydroBoost: 3.4,
  thermalLift: 1.0,
  tuckDragScale: 0.52,
  harmonicBoost: 1.48,
  spiralSpeedKick: 4.8,
  ridgeLiftScale: 1.0,
};

export interface FlightPreset {
  id: string;
  label: string;
  description: string;
  config: FlightConfig;
}

export const FLIGHT_PRESETS: FlightPreset[] = [
  {
    id: 'balanced-silk',
    label: 'Balanced Silk',
    description: 'Smooth micro-precision with satisfying dive momentum',
    config: { ...DEFAULT_FLIGHT_CONFIG },
  },
  {
    id: 'feather-drift',
    label: 'Feather Drift',
    description: 'Ultra-gentle, floaty pace with lingering glides',
    config: {
      ...DEFAULT_FLIGHT_CONFIG,
      cruiseSpeed: 16.5,
      minSpeed: 10.5,
      surgeSpeed: 25.0,
      maxSpeed: 33.0,
      diveAccel: 13.5,
      climbDrain: 7.2,
      airDrag: 0.34,
      maxYawRate: 1.32,
      maxPitchRate: 0.96,
      maxBankAngle: 0.62,
      expoCurve: 0.8,
      kbRampX: 3.6,
      kbRampY: 3.1,
      lateralGrip: 3.4,
      pitchHoldStrength: 0.25,
      spiralSpeedKick: 3.8,
    },
  },
  {
    id: 'wind-dancer',
    label: 'Wind Dancer',
    description: 'Swifter carving arcs and soaring energy exchange',
    config: {
      ...DEFAULT_FLIGHT_CONFIG,
      cruiseSpeed: 22.0,
      surgeSpeed: 33.5,
      maxSpeed: 44.0,
      diveAccel: 22.0,
      climbDrain: 11.5,
      surgeAccel: 3.2,
      flapImpulse: 18.0,
      maxYawRate: 1.95,
      maxPitchRate: 1.45,
      maxBankAngle: 0.88,
      yawDamping: 9.6,
      pitchDamping: 8.6,
      rollDamping: 8.8,
      lateralGrip: 5.2,
      verticalGrip: 7.8,
      harmonicBoost: 1.65,
      spiralSpeedKick: 5.8,
    },
  },
];

export interface FlightState {
  x: number;
  y: number;
  z: number;
  /** True 3D world-space velocity vector (m/s) */
  vx: number;
  vy: number;
  vz: number;
  /** Spirit orientation angles (radians) */
  yaw: number;
  pitch: number;
  roll: number;
  /** Critically-damped angular velocities */
  yawRate: number;
  pitchRate: number;
  rollRate: number;
  /** Scalar airspeed |(vx, vy, vz)| */
  speed: number;
  /** Instantaneous scalar speed acceleration (m/s^2) */
  accel: number;
  elapsed: number;
  /** Signed horizontal drift angle (rad) between nose yaw and velocity vector */
  slipAngle: number;
  /** Signed vertical angle of attack (rad) between nose pitch and flight-path pitch */
  angleOfAttack: number;
  /** Normalized upward G-load from pull-outs and banking (0..2) */
  gLoad: number;
  /** 0..1 intensity of riding a wind stream */
  windStreamFactor: number;
  /** 0..1 intensity of skimming close to water/snow */
  skimIntensity: number;
  /** 0..1 intensity of active wind surge */
  surgeFactor: number;
  /** 0..1 immersion inside a volumetric cloud cluster */
  cloudFactor: number;
  /** 0..1 warm thermal updraft strength */
  thermalFactor: number;
  /** 0..1 open-water lagoon mist draft strength */
  lagoonDraftFactor: number;
  /** 0..1 hillside/cliff slope ridge-lift intensity */
  ridgeLiftFactor: number;
  /** Anticipatory head look angles (rad) leading into turns & climbs */
  headLookYaw: number;
  headLookPitch: number;
  /** Wing-beat impulse timer & cooldown (seconds) */
  flapTimer: number;
  flapCooldown: number;
  /** 0..1 current wing downstroke intensity for visual animation */
  flapIntensity: number;
  /** Countdown (seconds) tracking post-flap harmonic timing window (sweet spot when in (0, 0.65]) */
  harmonicCueTimer: number;
  /** 0..1 smooth golden pulse when the Harmonic Wing-Beat window is open */
  harmonicReady: number;
  /** 0..1 aerodynamic streamline dive tuck blend */
  tuckFactor: number;
  /** 0..1 swoop pull-out lift flare intensity */
  swoopFlare: number;
  /** Silk Spiral Roll timer, cooldown, direction (+1 CCW / -1 CW), and eased 0..2PI visual angle */
  spiralTimer: number;
  spiralCooldown: number;
  spiralDir: number;
  spiralAngle: number;
  /** Carried flow momentum bonus (0..6.5 m/s) earned from chained moves & rings */
  flowMomentum: number;
  /** Current active serene Flow Chain count & remaining chain timer (seconds) */
  flowChain: number;
  flowTimer: number;
  /** Latest move event tag & monotonic sequence counter for audio/VFX triggers */
  lastMoveTag: FlightMoveTag;
  lastMoveSeq: number;
  /** Articulated wing spread (0 = tucked dive, 1 = full graceful glide) */
  wingSpread: number;
  /** Tail wave phase accumulator (distance-coupled for zero-skate fluid motion) */
  tailPhase: number;
  /** Smoothed trailing yaw/pitch deltas for articulated tail segments */
  tailYawLag: number;
  tailPitchLag: number;
  /** True when the spirit is swimming at or beneath the water surface */
  isSwimming: boolean;
  /** 0..1 smooth damped swim blend for wing-fin stroke, fog & audio */
  swimFactor: number;
  /** Submersion depth below WATER_LEVEL in meters (0 when airborne) */
  submersionDepth: number;
  /** Smoothed aerodynamic control-surface deflection (-1..+1) preventing abrupt stick reversal snaps */
  controlX?: number;
  /** Smoothed pitch elevator deflection (-1..+1) */
  controlY?: number;
  /** Monotonic sequence counter incremented whenever a fixed-wing plane crashes into earth or dives hard into water */
  groundCrashSeq?: number;
  /** Severity (0.45..1.0) of the latest plane terrain crash */
  groundCrashIntensity?: number;
  /** Recovery grace timer (seconds) after a terrain impact bounce */
  crashRecoveryTimer?: number;
  /** 0..1 proximity warning intensity when a fixed-wing plane flies dangerously close to earth (< 5.8m AGL) */
  terrainDanger?: number;
}

const HARMONIC_WINDOW_TOTAL = 1.08;
const HARMONIC_WINDOW_OPEN = 0.65;
const SPIRAL_DURATION = 0.58;
const SPIRAL_COOLDOWN = 0.72;
const FLOW_CHAIN_GRACE = 5.0;
const MAX_FLOW_MOMENTUM = 6.5;

export function createInitialFlightState(
  pose: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
  },
  config: FlightConfig = DEFAULT_FLIGHT_CONFIG,
): FlightState {
  const speed = config.cruiseSpeed;
  const cosP = Math.cos(pose.pitch);
  const vx = -Math.sin(pose.yaw) * cosP * speed;
  const vy = Math.sin(pose.pitch) * speed;
  const vz = -Math.cos(pose.yaw) * cosP * speed;

  return {
    x: pose.x,
    y: pose.y,
    z: pose.z,
    vx,
    vy,
    vz,
    yaw: pose.yaw,
    pitch: pose.pitch,
    roll: 0,
    yawRate: 0,
    pitchRate: 0,
    rollRate: 0,
    speed,
    accel: 0,
    elapsed: 0,
    slipAngle: 0,
    angleOfAttack: 0,
    gLoad: 0,
    windStreamFactor: 0,
    skimIntensity: 0,
    surgeFactor: 0,
    cloudFactor: 0,
    thermalFactor: 0,
    lagoonDraftFactor: 0,
    ridgeLiftFactor: 0,
    headLookYaw: 0,
    headLookPitch: 0,
    flapTimer: 0,
    flapCooldown: 0,
    flapIntensity: 0,
    harmonicCueTimer: 0,
    harmonicReady: 0,
    tuckFactor: 0,
    swoopFlare: 0,
    spiralTimer: 0,
    spiralCooldown: 0,
    spiralDir: 0,
    spiralAngle: 0,
    flowMomentum: 0,
    flowChain: 0,
    flowTimer: 0,
    lastMoveTag: 'none',
    lastMoveSeq: 0,
    wingSpread: 0.9,
    tailPhase: 0,
    tailYawLag: 0,
    tailPitchLag: 0,
    isSwimming: false,
    swimFactor: 0,
    submersionDepth: 0,
    controlX: 0,
    controlY: 0,
    groundCrashSeq: 0,
    groundCrashIntensity: 0,
    crashRecoveryTimer: 0,
    terrainDanger: 0,
  };
}

/** Frame-rate independent exponential damping helper */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/** Smooth rate-limited exponential actuator: silky S-curve transitions without frame-1 reversal snaps */
function dampRateLimited(
  current: number,
  target: number,
  lambda: number,
  maxRate: number,
  dt: number,
): number {
  const damped = damp(current, target, lambda, dt);
  const maxStep = maxRate * dt;
  const delta = damped - current;
  if (delta > maxStep) return current + maxStep;
  if (delta < -maxStep) return current - maxStep;
  return damped;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Smooth non-linear response curve: fine precision near center,
 * sweeping authoritative turns at full deflection.
 */
export function shapeControlInput(raw: number, expo = 0.72): number {
  const v = clamp(raw, -1, 1);
  const e = clamp(expo, 0, 1);
  return (1 - e) * v + e * v * v * v;
}

/** Normalize angle to [-PI, PI] */
export function normalizeAngle(a: number): number {
  let res = a;
  while (res > Math.PI) res -= Math.PI * 2;
  while (res < -Math.PI) res += Math.PI * 2;
  return res;
}

/**
 * Compute shortest distance from point (x,y,z) to any WindStream segment,
 * returning tailwind strength [0..1], tangent direction, and stream target boost speed.
 */
export function sampleWindStreams(
  x: number,
  y: number,
  z: number,
  streams: WindStreamSpec[],
): { strength: number; tx: number; ty: number; tz: number; boostSpeed: number } {
  let bestStrength = 0;
  let bestTx = 0;
  let bestTy = 0;
  let bestTz = 0;
  let bestBoost = 0;

  for (let s = 0; s < streams.length; s++) {
    const stream = streams[s];
    const pts = stream.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const abz = b.z - a.z;
      const lenSq = abx * abx + aby * aby + abz * abz;
      if (lenSq < 0.0001) continue;

      const apx = x - a.x;
      const apy = y - a.y;
      const apz = z - a.z;
      const t = clamp((apx * abx + apy * aby + apz * abz) / lenSq, 0, 1);

      const cx = a.x + abx * t;
      const cy = a.y + aby * t;
      const cz = a.z + abz * t;
      const dx = x - cx;
      const dy = y - cy;
      const dz = z - cz;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

      if (dist < stream.radius) {
        const u = 1 - dist / stream.radius;
        const smooth = u * u * (3 - 2 * u);
        if (smooth > bestStrength) {
          const len = Math.sqrt(lenSq);
          bestStrength = smooth;
          bestTx = abx / len;
          bestTy = aby / len;
          bestTz = abz / len;
          bestBoost = stream.boostSpeed;
        }
      }
    }
  }

  return {
    strength: bestStrength,
    tx: bestTx,
    ty: bestTy,
    tz: bestTz,
    boostSpeed: bestBoost,
  };
}

export function sampleClouds(x: number, y: number, z: number, clouds: CloudSpec[]): number {
  let best = 0;
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    const dx = x - c.x;
    const dy = (y - c.y) * 1.45;
    const dz = z - c.z;
    const dSq = dx * dx + dy * dy + dz * dz;
    const r = c.radius;
    if (dSq < r * r) {
      const u = 1 - Math.sqrt(dSq) / r;
      const smooth = u * u * (3 - 2 * u);
      if (smooth > best) best = smooth;
    }
  }
  return best;
}

export function sampleThermals(
  x: number,
  y: number,
  z: number,
  thermals: ThermalSpec[],
): { strength: number; lift: number; swirlX: number; swirlZ: number } {
  let bestStrength = 0;
  let bestLift = 0;
  let swirlX = 0;
  let swirlZ = 0;

  for (let i = 0; i < thermals.length; i++) {
    const th = thermals[i];
    if (y < th.baseY - 2 || y > th.topY) continue;
    const dx = x - th.x;
    const dz = z - th.z;
    const distSq = dx * dx + dz * dz;
    if (distSq < th.radius * th.radius) {
      const dist = Math.sqrt(distSq);
      const radial = 1 - dist / th.radius;
      const altFade = y > th.topY - 10 ? clamp((th.topY - y) / 10, 0, 1) : 1;
      const strength = radial * radial * (3 - 2 * radial) * altFade;
      if (strength > bestStrength) {
        bestStrength = strength;
        bestLift = th.liftStrength;
        if (dist > 0.5) {
          swirlX = (-dz / dist) * 2.2 * strength;
          swirlZ = (dx / dist) * 2.2 * strength;
        }
      }
    }
  }

  return { strength: bestStrength, lift: bestLift, swirlX, swirlZ };
}

export function sampleLagoonDrafts(
  x: number,
  y: number,
  z: number,
  drafts: LagoonDraftSpec[],
): { strength: number; lift: number; forwardPush: number } {
  let bestStrength = 0;
  let bestLift = 0;
  let bestPush = 0;

  for (let i = 0; i < drafts.length; i++) {
    const d = drafts[i];
    if (y < WATER_LEVEL || y > d.topY) continue;
    const dx = x - d.x;
    const dz = z - d.z;
    const distSq = dx * dx + dz * dz;
    if (distSq < d.radius * d.radius) {
      const dist = Math.sqrt(distSq);
      const radial = 1 - dist / d.radius;
      const altFade = y > d.topY - 6 ? clamp((d.topY - y) / 6, 0, 1) : 1;
      const strength = radial * radial * (3 - 2 * radial) * altFade;
      if (strength > bestStrength) {
        bestStrength = strength;
        bestLift = d.liftStrength;
        bestPush = d.forwardPush;
      }
    }
  }

  return { strength: bestStrength, lift: bestLift, forwardPush: bestPush };
}

/**
 * Samples local hillside upslope ahead of the spirit so gliding low toward island ridges
 * generates authentic ridge-lift updrafts without sudden spikes.
 */
export function sampleRidgeLift(
  x: number,
  y: number,
  z: number,
  vx: number,
  vz: number,
  groundHeightFn: (x: number, z: number) => number,
): number {
  const horizSpeed = Math.hypot(vx, vz);
  if (horizSpeed < 2.0) return 0;

  const dirX = vx / horizSpeed;
  const dirZ = vz / horizSpeed;
  const hHere = groundHeightFn(x, z);
  const clearance = y - Math.max(WATER_LEVEL, hHere);
  if (clearance < 0 || clearance > 16) return 0;

  const hAhead = groundHeightFn(x + dirX * 4.0, z + dirZ * 4.0);
  const slope = (hAhead - hHere) / 4.0;
  if (slope <= 0.04) return 0;

  const altBand = clamp(1 - clearance / 16, 0, 1);
  return clamp(slope * 1.45, 0, 1) * altBand;
}

/**
 * Checks whether the spirit passed cleanly through any ready Breeze Ring and returns the
 * newly triggered ring (if any), updating ringCooldowns in place for zero-GC runtime.
 */
export function evaluateBreezeRingPassage(
  x: number,
  y: number,
  z: number,
  rings: BreezeRingSpec[],
  ringCooldowns: Float32Array | number[],
): BreezeRingSpec | null {
  for (let i = 0; i < rings.length; i++) {
    if (ringCooldowns[i] > 0) continue;
    const r = rings[i];
    const dx = x - r.x;
    const dy = y - r.y;
    const dz = z - r.z;
    const hitRadius = r.radius + 1.35;
    if (dx * dx + dy * dy + dz * dz <= hitRadius * hitRadius) {
      ringCooldowns[i] = 6.0;
      return r;
    }
  }
  return null;
}

/**
 * Applies a serene momentum + lift burst when flying through a Breeze Ring.
 */
export function applyBreezeRingBoost(
  state: FlightState,
  ring: BreezeRingSpec,
  config: FlightConfig = DEFAULT_FLIGHT_CONFIG,
): FlightState {
  const spd = Math.max(0.001, state.speed);
  const dirX = state.vx / spd;
  const dirY = state.vy / spd;
  const dirZ = state.vz / spd;

  const nextFlowMomentum = clamp(state.flowMomentum + 1.65, 0, MAX_FLOW_MOMENTUM);
  const effectiveMax = state.isSwimming
    ? Math.max(25, config.maxSpeed * 0.72) + nextFlowMomentum * 0.42
    : config.maxSpeed + nextFlowMomentum * 0.65;
  const nextSpeed = clamp(spd + ring.boost, config.minSpeed, effectiveMax);

  const liftAdd = state.isSwimming ? Math.min(0.5, ring.lift * 0.22) : ring.lift;
  const nextVx = dirX * nextSpeed;
  const nextVy = clamp(dirY * nextSpeed + liftAdd, -config.maxSpeed * 0.7, config.maxSpeed * 0.75);
  const nextVz = dirZ * nextSpeed;

  return {
    ...state,
    vx: nextVx,
    vy: nextVy,
    vz: nextVz,
    speed: clamp(Math.hypot(nextVx, nextVy, nextVz), config.minSpeed, effectiveMax),
    flowMomentum: nextFlowMomentum,
    flowChain: Math.min(99, state.flowChain + 1),
    flowTimer: FLOW_CHAIN_GRACE,
    lastMoveTag: 'ring',
    lastMoveSeq: state.lastMoveSeq + 1,
  };
}

/**
 * Weightless 3D Vector Flight Simulation:
 * - True 3D velocity vector (vx, vy, vz) decoupled from nose orientation (yaw, pitch, roll).
 * - Non-linear control shaping & bank-coupled yaw authority for silky, organic carving.
 * - Combinable moves: Harmonic Wing-Beat timing window, Hydro-Vault water skip,
 *   Silk Spiral Roll (360 corkscrew), and Dive Tuck -> Swoop Pull-Out Flare.
 * - Dynamic environment effects: Wind Streams, Volumetric Clouds, Sakura/Meadow Thermals,
 *   Lagoon Mist Drafts, and Hillside Slope Ridge-Lift.
 */
export function stepFlightPhysics(
  state: FlightState,
  input: FlightInput,
  groundHeightFn: (x: number, z: number) => number,
  streams: WindStreamSpec[],
  rawDt: number,
  config: FlightConfig = DEFAULT_FLIGHT_CONFIG,
  clouds: CloudSpec[] = [],
  thermals: ThermalSpec[] = [],
  lagoonDrafts: LagoonDraftSpec[] = [],
  softRadius: number = WORLD_SOFT_RADIUS,
): FlightState {
  const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);
  const nextElapsed = state.elapsed + dt;
  const prevSpeed = state.speed;

  const profile = getAerialMomentumProfile(
    input.flyerType,
    input.arcadeBankTurn,
    input.isWatercraft,
  );
  const effectiveExpo = Math.max(config.expoCurve, profile.steerExpo);
  const rawSteerX = shapeControlInput(input.steerX, effectiveExpo);
  const rawSteerY = shapeControlInput(input.steerY, effectiveExpo);
  // Hydraulic control-surface smoothing: flicking joystick right -> left sweeps smoothly through neutral
  // instead of teleporting aileron/rudder command in a single frame, while keeping exact proportional accuracy!
  const prevControlX = state.controlX ?? 0;
  const reversingX = rawSteerX * prevControlX < -0.005;
  // Asymmetric reversal smoothing: crisp turn-in from neutral, extra-smooth sweeping transition when flicking right <-> left!
  const controlX = dampRateLimited(
    prevControlX,
    rawSteerX,
    reversingX ? profile.controlDamp * 0.62 : profile.controlDamp * 1.2,
    reversingX ? profile.controlSlewRate * 0.72 : profile.controlSlewRate * 1.35,
    dt,
  );
  const controlY = rawSteerY;
  const steerX = controlX;
  const steerY = controlY;
  const strafeX = clamp(input.strafeX ?? 0, -1, 1);

  // 1. Wing Roll / Bank Control with Smooth S-Curve 2nd-Order Rotational Inertia
  //    - Reversing direction (hard right -> hard left) smoothly decelerates rollRate with bounded
  //      angular acceleration, glides wings through level, and eases into opposite bank!
  const rollIn = clamp(input.rollInput ?? 0, -1, 1);
  let roll: number;
  let rollRate: number;
  if (input.arcadeBankTurn) {
    const maxSmoothBank = config.maxBankAngle * 0.9 * profile.maxBankScale;
    const bankTarget = clamp(
      -steerX * maxSmoothBank + rollIn * (maxSmoothBank * 0.52),
      -config.maxBankAngle * 1.12 * profile.maxBankScale,
      config.maxBankAngle * 1.12 * profile.maxBankScale,
    );
    const rollErr = normalizeAngle(bankTarget - state.roll);
    const activeStiffness =
      Math.abs(steerX) > 0.02 || Math.abs(rollIn) > 0.02
        ? profile.rollStiffness
        : profile.rollStiffness * 0.86;
    const desiredRollRate = clamp(
      rollErr * activeStiffness,
      -profile.maxRollRate,
      profile.maxRollRate,
    );
    rollRate = dampRateLimited(
      state.rollRate,
      desiredRollRate,
      profile.rollRateDamping,
      profile.maxRollAccel,
      dt,
    );
    roll = normalizeAngle(state.roll + rollRate * dt);
  } else if (Math.abs(rollIn) > 0.02) {
    const desiredRollRate = rollIn * 2.75;
    rollRate = dampRateLimited(
      state.rollRate,
      desiredRollRate,
      Math.max(5.5, profile.rollRateDamping),
      profile.maxRollAccel * 1.15,
      dt,
    );
    roll = normalizeAngle(state.roll + rollRate * dt);
  } else {
    // Gently stabilize wings back toward level when tilt is released
    const rollErr = normalizeAngle(-state.roll);
    const desiredRollRate = clamp(rollErr * 2.6, -profile.maxRollRate, profile.maxRollRate);
    rollRate = dampRateLimited(
      state.rollRate,
      desiredRollRate,
      Math.max(4.5, profile.rollRateDamping),
      profile.maxRollAccel,
      dt,
    );
    roll = normalizeAngle(state.roll + rollRate * dt);
  }

  // 2. Bank-Synchronized Coordinated Yaw Rotation (Realistic Turn-Radius Momentum!)
  //    - Fixed-wing aircraft turn cleanly through actual wing bank sin(roll), with a wider,
  //      weightier turn radius on heavier craft (Sci-Fi Jet) and at higher airspeeds (v^2/R momentum) —
  //      while keeping the nose & flight velocity locked together along the forward vector!
  const turnSpeedNorm = clamp(
    (state.speed - config.minSpeed) / Math.max(1, config.maxSpeed - config.minSpeed),
    0,
    1,
  );
  const speedTurnScale = profile.turnRateScale * (1 - turnSpeedNorm * profile.highSpeedTurnWiden);
  const rawTargetYawRate = input.arcadeBankTurn
    ? (-steerX * config.maxYawRate * profile.directYawShare +
        Math.sin(roll) * (config.maxYawRate * profile.bankYawShare + config.bankTurnCoupling * 0.35)) *
      speedTurnScale
    : -steerX * config.maxYawRate * 0.96 * speedTurnScale;
  const maxAllowedYawRate = config.maxYawRate * Math.max(0.65, speedTurnScale * 1.15);
  const targetYawRate = clamp(rawTargetYawRate, -maxAllowedYawRate, maxAllowedYawRate);
  const reversingYaw = targetYawRate * state.yawRate < -0.01;
  const yawDampRate = Math.min(
    config.yawDamping,
    reversingYaw ? profile.yawInertiaDamp * 0.88 : profile.yawInertiaDamp,
  );
  const yawRate = dampRateLimited(state.yawRate, targetYawRate, yawDampRate, profile.maxYawAccel, dt);
  const yaw = state.yaw + yawRate * dt;

  // 3. Precision Pitch Control + Attitude-Hold Glide Trim (with vehicle pitch inertia)
  const curHorizSpeed = Math.max(0.001, Math.hypot(state.vx, state.vz));
  const flightPathPitch = Math.atan2(state.vy, curHorizSpeed);

  let pitch = state.pitch;
  let pitchRate = state.pitchRate;
  const pitchDampRate = Math.min(config.pitchDamping, profile.pitchInertiaDamp);
  if (Math.abs(steerY) > 0.015) {
    const opposingPitch = steerY * pitch < 0 ? 1.48 : 1.0;
    const targetPitchRate = steerY * config.maxPitchRate * opposingPitch;
    pitchRate = damp(pitchRate, targetPitchRate, pitchDampRate, dt);
    pitch = clamp(pitch + pitchRate * dt, config.minPitchAngle, config.maxPitchAngle);
  } else {
    pitchRate = damp(pitchRate, 0, Math.max(5.5, pitchDampRate * 1.45), dt);
    const swimBuoyancyPitch =
      state.isSwimming && state.y < WATER_LEVEL - 0.8
        ? clamp((WATER_LEVEL - 0.25 - state.y) * 0.045, 0.04, 0.36)
        : 0.04;
    const heldAngle = state.isSwimming ? swimBuoyancyPitch : clamp(pitch, -0.34, 0.34);
    const gentleTrim = state.isSwimming
      ? swimBuoyancyPitch
      : clamp(
          heldAngle * 0.85 + flightPathPitch * 0.15 + state.thermalFactor * 0.24,
          -0.38,
          0.44,
        );
    pitch = damp(
      pitch + pitchRate * dt,
      gentleTrim,
      (state.isSwimming ? 2.8 : config.pitchHoldStrength) + state.thermalFactor * 2.6,
      dt,
    );
  }

  // Soft ceiling glide-leveling
  if (state.y > config.ceilingHeight) {
    const overAlt = clamp((state.y - config.ceilingHeight) / 14, 0, 1);
    pitch = damp(pitch, -0.2, 2.8 * overAlt, dt);
  }

  // 4. Combinable Moves: Harmonic Wing-Beat, Hydro-Vault, Silk Spiral Roll & Dive Tuck
  const tuckTarget = input.tuck ? 1 : 0;
  const tuckFactor = damp(state.tuckFactor, tuckTarget, 8.0, dt);

  let flapTimer = Math.max(0, state.flapTimer - dt);
  let flapCooldown = Math.max(0, state.flapCooldown - dt);
  let harmonicCueTimer = Math.max(0, state.harmonicCueTimer - dt);
  let spiralTimer = Math.max(0, state.spiralTimer - dt);
  let spiralCooldown = Math.max(0, state.spiralCooldown - dt);
  let spiralDir = state.spiralDir;

  let flowTimer = Math.max(0, state.flowTimer - dt);
  let flowChain = flowTimer > 0 ? state.flowChain : 0;
  let flowMomentum =
    flowTimer > 0
      ? state.flowMomentum
      : Math.max(0, state.flowMomentum - 0.85 * dt);

  let lastMoveTag: FlightMoveTag = state.lastMoveTag;
  let lastMoveSeq = state.lastMoveSeq;
  let moveSpeedKick = 0;
  let moveLiftKick = 0;
  let harmonicMultiplier = 1.0;

  let isSwimming = state.isSwimming;
  const groundAtCur = groundHeightFn(state.x, state.z);
  const overWaterNow = WATER_LEVEL >= groundAtCur;
  const canHydroVault = !isSwimming && overWaterNow && state.skimIntensity > 0.22;
  let triggerSwimBreach = false;

  if (input.surgeJustPressed && flapCooldown <= 0) {
    const inHarmonicWindow =
      harmonicCueTimer > 0 && harmonicCueTimer <= HARMONIC_WINDOW_OPEN;

    flapTimer = 0.56;
    flapCooldown = 0.34;
    harmonicCueTimer = HARMONIC_WINDOW_TOTAL;

    if (isSwimming && state.y >= WATER_LEVEL - 1.55 && (pitch > 0.04 || steerY > 0.14)) {
      // Dolphin Breach: explosive upward leap from water back into sky flight!
      triggerSwimBreach = true;
      isSwimming = false;
      moveLiftKick += 8.6;
      moveSpeedKick += 4.6;
      harmonicMultiplier = inHarmonicWindow ? config.harmonicBoost : 1.18;
      flowChain = Math.min(99, flowChain + 1);
      flowTimer = FLOW_CHAIN_GRACE;
      flowMomentum = clamp(flowMomentum + 1.5, 0, MAX_FLOW_MOMENTUM);
      lastMoveTag = 'breach';
      lastMoveSeq += 1;
    } else if (isSwimming) {
      // Underwater Hydro-Dash stroke
      moveSpeedKick += 5.4;
      if (inHarmonicWindow) {
        harmonicMultiplier = config.harmonicBoost;
        flowChain = Math.min(99, flowChain + 1);
        flowTimer = FLOW_CHAIN_GRACE;
        flowMomentum = clamp(flowMomentum + 1.35, 0, MAX_FLOW_MOMENTUM);
      } else if (flowTimer > 0) {
        flowTimer = Math.max(flowTimer, 2.8);
      }
      lastMoveTag = 'swim-dash';
      lastMoveSeq += 1;
    } else if (canHydroVault) {
      // Hydro-Vault: effortless upward & forward water-skip leap
      moveLiftKick += 6.6;
      moveSpeedKick += 3.4;
      harmonicMultiplier = inHarmonicWindow ? config.harmonicBoost : 1.15;
      flowChain = Math.min(99, flowChain + 1);
      flowTimer = FLOW_CHAIN_GRACE;
      flowMomentum = clamp(flowMomentum + 1.55, 0, MAX_FLOW_MOMENTUM);
      lastMoveTag = 'hydro-vault';
      lastMoveSeq += 1;
    } else if (inHarmonicWindow) {
      // Harmonic Wing-Beat: timed right as the wings open back up!
      harmonicMultiplier = config.harmonicBoost;
      moveLiftKick += 2.2;
      moveSpeedKick += 2.4;
      flowChain = Math.min(99, flowChain + 1);
      flowTimer = FLOW_CHAIN_GRACE;
      flowMomentum = clamp(flowMomentum + 1.65, 0, MAX_FLOW_MOMENTUM);
      lastMoveTag = 'harmonic';
      lastMoveSeq += 1;
    } else {
      // Standard serene wing-beat (zero penalty if outside timing window)
      if (flowTimer > 0) {
        flowTimer = Math.max(flowTimer, 2.8);
      }
      lastMoveTag = 'beat';
      lastMoveSeq += 1;
    }
  }

  // Silk Spiral Roll (Q / E or double-tap A / D or Mobile Spiral button)
  if ((input.spiralLeft || input.spiralRight) && spiralCooldown <= 0) {
    spiralDir = input.spiralLeft ? 1 : -1;
    spiralTimer = SPIRAL_DURATION;
    spiralCooldown = SPIRAL_COOLDOWN;
    moveSpeedKick += isSwimming ? config.spiralSpeedKick * 0.72 : config.spiralSpeedKick;
    flowChain = Math.min(99, flowChain + 1);
    flowTimer = FLOW_CHAIN_GRACE;
    flowMomentum = clamp(flowMomentum + 1.35, 0, MAX_FLOW_MOMENTUM);
    lastMoveTag = 'spiral';
    lastMoveSeq += 1;
  }

  const flapIntensity = flapTimer > 0 ? Math.sin((flapTimer / 0.56) * Math.PI) : 0;
  const harmonicReady =
    harmonicCueTimer > 0 && harmonicCueTimer <= HARMONIC_WINDOW_OPEN
      ? Math.sin(((HARMONIC_WINDOW_OPEN - harmonicCueTimer) / HARMONIC_WINDOW_OPEN) * Math.PI)
      : 0;

  let spiralAngle = 0;
  if (spiralTimer > 0) {
    const p = 1 - spiralTimer / SPIRAL_DURATION;
    // Smooth cubic ease-in-out full 360-degree corkscrew roll
    const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    spiralAngle = eased * Math.PI * 2 * spiralDir;
  } else {
    spiralDir = 0;
  }

  const surgeFactor = damp(state.surgeFactor, input.surge ? 1 : 0, 5.0, dt);

  // 5. Environment Sampling: Wind Streams, Clouds, Thermals, Lagoon Drafts & Ridge-Lift
  const wind = sampleWindStreams(state.x, state.y, state.z, streams);
  const windStreamFactor = damp(state.windStreamFactor, isSwimming ? 0 : wind.strength, 4.6, dt);
  const rawCloud =
    !isSwimming && clouds.length > 0 ? sampleClouds(state.x, state.y, state.z, clouds) : 0;
  const cloudFactor = damp(state.cloudFactor, rawCloud, 3.2, dt);
  const thermal =
    !isSwimming && thermals.length > 0
      ? sampleThermals(state.x, state.y, state.z, thermals)
      : { strength: 0, lift: 0, swirlX: 0, swirlZ: 0 };
  const thermalFactor = damp(state.thermalFactor, thermal.strength, 4.0, dt);

  const lagoonDraft =
    !isSwimming && lagoonDrafts.length > 0
      ? sampleLagoonDrafts(state.x, state.y, state.z, lagoonDrafts)
      : { strength: 0, lift: 0, forwardPush: 0 };
  const lagoonDraftFactor = damp(state.lagoonDraftFactor, lagoonDraft.strength, 4.5, dt);

  const rawRidge =
    !isSwimming && config.ridgeLiftScale > 0
      ? sampleRidgeLift(state.x, state.y, state.z, state.vx, state.vz, groundHeightFn) *
        config.ridgeLiftScale
      : 0;
  const ridgeLiftFactor = damp(state.ridgeLiftFactor, clamp(rawRidge, 0, 1), 4.5, dt);

  // Nose unit forward vector F
  const cosPitch = Math.cos(pitch);
  const fx = -Math.sin(yaw) * cosPitch;
  const fy = Math.sin(pitch);
  const fz = -Math.cos(yaw) * cosPitch;

  // 6. True 3D Aerodynamic / Hydrodynamic Lift, Dive Tuck & Swoop Pull-Out Flare
  let vx = state.vx;
  let vy = state.vy;
  let vz = state.vz;
  let speed = Math.hypot(vx, vy, vz);
  if (speed < 0.001) {
    vx = fx * config.cruiseSpeed;
    vy = fy * config.cruiseSpeed;
    vz = fz * config.cruiseSpeed;
    speed = config.cruiseSpeed;
  }

  const isWatercraft = Boolean(input.isWatercraft) || input.flyerType === 'watercraft';
  const isNonWaterAirCraft =
    input.flyerType === 'jet' ||
    input.flyerType === 'classic-plane' ||
    input.flyerType === 'drone';
  const activeMinSpeed = isSwimming
    ? isNonWaterAirCraft
      ? Math.max(8.5, config.minSpeed * 0.68)
      : config.minSpeed
    : config.minSpeed;
  const activeCruiseSpeed = isSwimming
    ? config.cruiseSpeed * (isWatercraft ? 1.24 : isNonWaterAirCraft ? 0.68 : 0.94)
    : config.cruiseSpeed;
  const activeSurgeSpeed = isSwimming
    ? config.surgeSpeed * (isWatercraft ? 1.32 : isNonWaterAirCraft ? 0.72 : 1.02)
    : config.surgeSpeed;
  const activeMaxSpeed = isSwimming
    ? isWatercraft
      ? Math.max(38.0, config.maxSpeed * 1.18)
      : isNonWaterAirCraft
        ? Math.max(22.5, config.maxSpeed * 0.74)
        : Math.max(28.0, config.maxSpeed * 0.96)
    : config.maxSpeed;

  // Conserved energy exchange enhanced by Dive Tuck
  const sinFlightPath = clamp(vy / speed, -1, 1);
  const diveTuckMult = 1 + tuckFactor * 0.28;
  const energyAccel = isSwimming
    ? (sinFlightPath < 0 ? -sinFlightPath * 4.5 : -sinFlightPath * 3.8)
    : sinFlightPath < 0
      ? -sinFlightPath * config.diveAccel * diveTuckMult
      : -sinFlightPath * config.climbDrain;

  // Swoop pull-out flare: pulling up while carrying dive/flow speed trades speed smoothly into lift
  const excessSpeedNorm = clamp((speed - activeCruiseSpeed) / 14.0, 0, 1);
  const rawSwoopFlare =
    !isSwimming && steerY > 0.2 && excessSpeedNorm > 0.1
      ? clamp(steerY, 0, 1) * excessSpeedNorm * (0.65 + tuckFactor * 0.45)
      : 0;
  const swoopFlare = damp(state.swoopFlare, rawSwoopFlare, 8.5, dt);

  // Equilibrium speed combines cruise, breeze surge, wind stream, and carried Flow Momentum
  const targetEquilibrium =
    activeCruiseSpeed +
    flowMomentum * (isSwimming ? 0.55 : 0.85) +
    surgeFactor * (activeSurgeSpeed - activeCruiseSpeed) +
    (isSwimming ? 0 : windStreamFactor * Math.max(0, wind.boostSpeed - config.cruiseSpeed)) +
    lagoonDraftFactor * lagoonDraft.forwardPush -
    cloudFactor * 1.8;

  const dragScale = 1 - tuckFactor * (1 - config.tuckDragScale);
  let thrustAndDrag = 0;
  if (speed > targetEquilibrium) {
    const mediumDrag = isSwimming ? config.airDrag * 2.1 + 0.032 * speed : config.airDrag * dragScale + 0.014 * speed + cloudFactor * 0.35;
    thrustAndDrag = -(speed - targetEquilibrium) * mediumDrag;
  } else {
    thrustAndDrag = (targetEquilibrium - speed) * (1.35 + surgeFactor * (config.surgeAccel * 0.46));
  }

  const flapThrust = flapIntensity * config.flapImpulse * (isSwimming ? 0.85 : 1.0) * harmonicMultiplier;
  const flapLift = isSwimming ? flapIntensity * 1.1 : flapIntensity * (4.2 + (harmonicMultiplier - 1) * 3.8);
  const effectiveMaxSpeed = activeMaxSpeed + flowMomentum * 0.65;

  speed = clamp(
    speed + (energyAccel + thrustAndDrag + flapThrust) * dt + moveSpeedKick,
    activeMinSpeed,
    effectiveMaxSpeed,
  );

  // During a Silk Spiral Roll or Swimming, tighten lateral grip for snappy carving
  const spiralGripBoost = spiralTimer > 0 ? 4.2 : 0;
  const speedNorm = clamp(
    (speed - activeMinSpeed) / Math.max(1, activeMaxSpeed - activeMinSpeed),
    0,
    1,
  );
  // Aerodynamic Weathervane Alignment:
  // Fixed-wing aircraft ALWAYS fly cleanly along their forward nose vector (zero sideways crabbing!).
  // Heavy forward momentum manifests realistically through wider banked turn radius & smooth roll inertia,
  // NOT by sliding sideways off the aircraft's nose! (Only multi-rotor Drone keeps direct lateral strafe.)
  const lateralGrip = input.arcadeBankTurn
    ? Math.max(16.0, profile.lateralGrip) + spiralGripBoost + (isSwimming ? 2.5 : 0)
    : Math.min(config.lateralGrip, profile.lateralGrip) + spiralGripBoost + (isSwimming ? 1.5 : 0);
  const verticalLiftGrip =
    config.verticalGrip + speedNorm * 1.8 + swoopFlare * 2.2 + (isSwimming ? 1.8 : 0);

  // Gentle natural surface buoyancy across all depths when swimming without strong vertical steer
  const neutralBuoyancyY =
    isSwimming && Math.abs(steerY) <= 0.16
      ? clamp((WATER_LEVEL - 0.22 - state.y) * 1.45, -0.9, 5.8)
      : 0;

  // Horizontal right vector for Drone direct lateral strafe ONLY (planes fly strictly along nose forward F!)
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  const lateralGlide = input.arcadeBankTurn
    ? 0
    : strafeX * (isSwimming ? 10.5 : 14.2) +
      steerX * (isSwimming ? 5.2 : 7.8) * profile.lateralGlideScale;

  const targetVx = fx * speed + rightX * lateralGlide;
  const targetVy =
    fy * speed +
    neutralBuoyancyY +
    thermalFactor * 3.2 * config.thermalLift +
    lagoonDraftFactor * 2.4 +
    ridgeLiftFactor * 3.4;
  const targetVz = fz * speed + rightZ * lateralGlide;

  if (input.arcadeBankTurn && Math.abs(lateralGlide) < 0.001) {
    // Lock horizontal flight direction cleanly to the aircraft's nose forward vector (realistic zero-crab flight!)
    vx = damp(vx, targetVx, 28.0, dt);
    vz = damp(vz, targetVz, 28.0, dt);
  } else {
    vx = damp(vx, targetVx, lateralGrip, dt);
    vz = damp(vz, targetVz, lateralGrip, dt);
  }
  vy = damp(vy, targetVy, verticalLiftGrip, dt);

  // Re-normalize velocity magnitude to conserved airspeed/swim-speed + upward lifts
  const alignedLen = Math.max(0.001, Math.hypot(vx, vy, vz));
  vx = (vx / alignedLen) * speed;
  vy =
    (vy / alignedLen) * speed +
    (flapLift +
      neutralBuoyancyY * 0.65 +
      swoopFlare * 8.5 +
      cloudFactor * 2.2 +
      thermal.strength * thermal.lift * config.thermalLift +
      lagoonDraft.strength * lagoonDraft.lift +
      ridgeLiftFactor * 6.4) *
      dt +
    moveLiftKick;
  vz = (vz / alignedLen) * speed;

  // Gentle vertical air breathing only — ZERO involuntary horizontal yaw/direction yanking in thermals or wind zones!
  const airWaveY =
    Math.sin(state.x * 0.025 + nextElapsed * 0.55) *
    Math.cos(state.z * 0.025 - nextElapsed * 0.4) *
    (isSwimming ? 0.2 : 0.42);
  vy += airWaveY * dt;

  // Wind stream tailwind boosts speed along the player's own forward direction (never forces sideways rotation!)
  if (!isSwimming && wind.strength > 0.01) {
    const streamBoost = wind.strength * 5.2 * dt;
    vx += fx * streamBoost;
    vy += wind.ty * streamBoost * 0.65;
    vz += fz * streamBoost;
  }

  // Integrate position with soft far-horizon mountain perimeter clamp (never rotates player heading!)
  let nextX = state.x + vx * dt;
  let nextY = state.y + vy * dt;
  let nextZ = state.z + vz * dt;
  const maxRoam = Math.max(softRadius + 180, 910);
  const nextDist = Math.hypot(nextX, nextZ);
  if (nextDist > maxRoam) {
    const inv = maxRoam / nextDist;
    nextX *= inv;
    nextZ *= inv;
  }

  // 7. Swimming Depth Floor, Dolphin Breach & Airborne Hydro-Skim Cushion
  const groundH = groundHeightFn(nextX, nextZ);
  const surfaceY = Math.max(WATER_LEVEL, groundH);
  const isOverWater = WATER_LEVEL >= groundH;
  const deepWater = WATER_LEVEL - groundH > 1.65;
  let skimIntensity = 0;

  if (triggerSwimBreach) {
    nextY = Math.max(nextY, WATER_LEVEL + 0.92);
    vy = Math.max(vy, 9.2);
    pitch = Math.max(pitch, 0.26);
    skimIntensity = 0.65;
  } else if (isSwimming) {
    const minSwimY = groundH + 1.05;
    if (nextY < minSwimY) {
      nextY = minSwimY;
      if (vy < 0.25) vy = damp(vy, 0.35, 12.0, dt);
      if (pitch < 0.06) pitch = damp(pitch, 0.06, 8.5, dt);
    }

    const activeClimbIntent = steerY > 0.18 || pitch > 0.14;
    const wantsBreach = nextY >= WATER_LEVEL + 0.25 && activeClimbIntent && vy > 1.6;
    const shallowEmergence = !deepWater && nextY >= WATER_LEVEL - 0.12;

    if (wantsBreach) {
      // Seamless climb/breach out of water back into sky flight
      isSwimming = false;
      nextY = Math.max(nextY, WATER_LEVEL + 0.9);
      vy = Math.max(vy, 8.6);
      const hLen = Math.max(0.001, Math.hypot(vx, vz));
      const breachBoost = 3.8;
      vx += (vx / hLen) * breachBoost;
      vz += (vz / hLen) * breachBoost;
      pitch = Math.max(pitch, 0.24);
      flowChain = Math.min(99, flowChain + 1);
      flowTimer = FLOW_CHAIN_GRACE;
      flowMomentum = clamp(flowMomentum + 1.35, 0, MAX_FLOW_MOMENTUM);
      lastMoveTag = 'breach';
      lastMoveSeq += 1;
      skimIntensity = 0.6;
    } else if (shallowEmergence) {
      // Smoothly step out over a rising sandy island beach
      isSwimming = false;
      nextY = Math.max(nextY, surfaceY + 1.05);
      vy = Math.max(vy, 2.2);
      skimIntensity = 0.55;
    } else if (!activeClimbIntent && nextY > WATER_LEVEL - 0.14) {
      // Calm surface-swim cresting without accidental pop-outs
      nextY = Math.min(WATER_LEVEL - 0.06, damp(nextY, WATER_LEVEL - 0.2, 10.0, dt));
      if (vy > 0) vy = damp(vy, 0, 10.0, dt);
    }

    if (isSwimming) {
      skimIntensity = Math.abs(nextY - WATER_LEVEL) < 1.2 ? 0.55 : 0.12;
    }
  }

  const isFixedWingPlane =
    input.flyerType === 'jet' || input.flyerType === 'classic-plane';
  let groundCrashSeq = state.groundCrashSeq ?? 0;
  let groundCrashIntensity = state.groundCrashIntensity ?? 0;
  let crashRecoveryTimer = Math.max(0, (state.crashRecoveryTimer ?? 0) - dt);
  let terrainDanger = 0;

  if (isFixedWingPlane && !isSwimming) {
    // Fixed-wing aircraft carry real low-altitude risk: flying too low into solid earth
    // (or diving steeply into water) triggers an authentic crash impact instead of an invincible cushion!
    if (!isOverWater) {
      const groundClearance = nextY - groundH;
      if (crashRecoveryTimer <= 0) {
        terrainDanger = clamp((5.8 - groundClearance) / 4.4, 0, 1);
        if (groundClearance <= 4.2) {
          skimIntensity = clamp((4.2 - groundClearance) / 4.2, 0, 1) * 0.65;
        }
        if (groundClearance <= 1.2) {
          groundCrashSeq += 1;
          lastMoveTag = 'ground-crash';
          lastMoveSeq += 1;
          const impactSpeed = Math.hypot(vx, vy, vz);
          groundCrashIntensity = clamp(impactSpeed / 30 + Math.max(0, -vy) / 14, 0.45, 1.0);
          crashRecoveryTimer = 1.45;
          terrainDanger = 1.0;

          // Heavy speed scrub + emergency skid-bounce recovery so the plane rebounds cleanly above earth
          const scrub = 0.46;
          vx *= scrub;
          vz *= scrub;
          nextY = groundH + 3.4;
          vy = Math.max(7.2, Math.hypot(vx, vz) * 0.34);
          pitch = Math.max(pitch, 0.28);
          pitchRate = 0.48;
          rollRate = clamp(rollRate + (roll >= 0 ? 1 : -1) * 3.8, -5.0, 5.0);
          flowMomentum = 0;
          flowChain = 0;
          flowTimer = 0;
        }
      } else if (groundClearance < 1.85) {
        nextY = groundH + 1.85;
        if (vy < 3.2) vy = 3.2;
      }
    } else {
      // Over water: shallow skims remain thrilling, while steep dives plunge in and splash-crash!
      const waterClearance = nextY - WATER_LEVEL;
      const steepWaterDive =
        pitch < -0.26 || vy < -6.5 || (steerY < -0.45 && waterClearance < 3.6);
      if (crashRecoveryTimer <= 0 && waterClearance <= 1.0 && steepWaterDive) {
        groundCrashSeq += 1;
        lastMoveTag = 'ground-crash';
        lastMoveSeq += 1;
        const impactSpeed = Math.hypot(vx, vy, vz);
        groundCrashIntensity = clamp(impactSpeed / 30 + Math.max(0, -vy) / 14, 0.45, 1.0);
        crashRecoveryTimer = 1.45;
        terrainDanger = 1.0;
        vx *= 0.48;
        vz *= 0.48;
        nextY = WATER_LEVEL + 3.2;
        vy = Math.max(6.8, Math.hypot(vx, vz) * 0.32);
        pitch = Math.max(pitch, 0.25);
        pitchRate = 0.45;
        rollRate = clamp(rollRate + (roll >= 0 ? 1 : -1) * 3.2, -5.0, 5.0);
        flowMomentum = 0;
        flowChain = 0;
        flowTimer = 0;
      } else if (!steepWaterDive && waterClearance < config.cushionHeight) {
        const prox = clamp((config.cushionHeight - waterClearance) / config.cushionHeight, 0, 1);
        skimIntensity = prox;
        if (waterClearance <= 3.0 && crashRecoveryTimer <= 0) {
          terrainDanger = clamp((3.0 - waterClearance) / 2.2, 0, 0.75);
        }
        if (vy < -2.6) {
          vy = damp(vy, Math.min(3.2, -vy * 0.35), 9.0 + prox * 10.0, dt);
        } else if (vy < 0.55) {
          vy = damp(vy, 0.65, 6.2 + prox * 12.0, dt);
        }
        nextY += prox * prox * 6.4 * dt;
        if (prox > 0.2) {
          const hydroBoost = prox * (config.hydroBoost + tuckFactor * 1.2) * dt;
          const horizLen = Math.max(0.001, Math.hypot(vx, vz));
          vx += (vx / horizLen) * hydroBoost;
          vz += (vz / horizLen) * hydroBoost;
        }
        if (pitch < 0.04) {
          pitch = damp(pitch, 0.04, 4.2 + prox * 6.5, dt);
        }
        if (nextY < WATER_LEVEL + 1.0) {
          nextY = WATER_LEVEL + 1.0;
        }
      } else if (steepWaterDive && waterClearance < 5.5 && crashRecoveryTimer <= 0) {
        terrainDanger = clamp((5.5 - waterClearance) / 4.2, 0, 1);
      }
    }
  } else if (!isSwimming) {
    // Airborne (Spirit Bird, Watercraft, Drone): dive cleanly into deep water or hydro-skim!
    const wantsWaterDive = isWatercraft
      ? input.tuck || steerY < -0.14 || pitch < -0.12
      : input.tuck || steerY < -0.32 || pitch < -0.26;
    if (isOverWater && deepWater && wantsWaterDive) {
      if (nextY <= WATER_LEVEL + 0.55) {
        isSwimming = true;
        nextY = Math.min(nextY, WATER_LEVEL - 0.34);
        vy = clamp(vy * 0.55, -8.5, -1.2);
        lastMoveTag = 'swim-enter';
        lastMoveSeq += 1;
        skimIntensity = 0.65;
      } else if (nextY - surfaceY < config.cushionHeight) {
        skimIntensity = clamp((config.cushionHeight - (nextY - surfaceY)) / config.cushionHeight, 0, 1) * 0.45;
      }
    } else {
      const clearance = nextY - surfaceY;
      if (clearance < config.cushionHeight) {
        const prox = clamp((config.cushionHeight - clearance) / config.cushionHeight, 0, 1);
        skimIntensity = isOverWater ? prox : prox * 0.45;

        // Skimming smoothly wave-planes upward rather than flat-stalling
        if (vy < -3.0 && isOverWater) {
          vy = damp(vy, Math.min(3.5, -vy * 0.38), 10.0 + prox * 12.0, dt);
        } else if (vy < 0.65) {
          vy = damp(vy, 0.72, 6.8 + prox * 15.0, dt);
        }
        nextY += prox * prox * 8.8 * dt;

        if (isOverWater && prox > 0.2) {
          const hydroBoost = prox * (config.hydroBoost + tuckFactor * 1.4) * dt;
          const horizLen = Math.max(0.001, Math.hypot(vx, vz));
          vx += (vx / horizLen) * hydroBoost;
          vz += (vz / horizLen) * hydroBoost;
        }

        if (pitch < 0.05) {
          pitch = damp(pitch, 0.05, 4.5 + prox * 7.5, dt);
        }
        if (nextY < surfaceY + 1.05) {
          nextY = surfaceY + 1.05;
        }
      }
    }
  }

  const swimFactor = damp(state.swimFactor, isSwimming ? 1 : 0, 7.5, dt);
  const submersionDepth = isSwimming ? Math.max(0, WATER_LEVEL - nextY) : 0;

  // Final scalar airspeed, acceleration & aerodynamic telemetry
  const finalSpeed = clamp(Math.hypot(vx, vy, vz), activeMinSpeed, effectiveMaxSpeed);
  const instantAccel = (finalSpeed - prevSpeed) / dt;
  const accel = damp(state.accel, instantAccel, 10.0, dt);

  const velYaw = Math.atan2(-vx, -vz);
  const slipAngle = normalizeAngle(yaw - velYaw);
  const finalFlightPitch = Math.atan2(vy, Math.max(0.001, Math.hypot(vx, vz)));
  const angleOfAttack = clamp(pitch - finalFlightPitch, -0.7, 0.7);
  const gLoad = clamp(
    Math.abs(angleOfAttack) * 2.1 + Math.abs(roll) * 0.8 + flapIntensity * 0.5 + swoopFlare * 0.45,
    0,
    2.2,
  );

  // Anticipatory head-look lead into turns and climbs
  const headLookYaw = damp(
    state.headLookYaw,
    clamp(-steerX * 0.26 + yawRate * 0.09, -0.34, 0.34),
    8.5,
    dt,
  );
  const headLookPitch = damp(
    state.headLookPitch,
    clamp(steerY * 0.2 + thermalFactor * 0.08 + swoopFlare * 0.1, -0.26, 0.26),
    8.5,
    dt,
  );

  // Articulated spirit wing spread (tucks sleekly during dive tuck, widens gracefully on swoop flare & swim stroke)
  const targetWingSpread = clamp(
    0.94 -
      Math.max(0, -pitch) * 0.36 -
      tuckFactor * (isSwimming ? 0.18 : 0.48) +
      surgeFactor * 0.1 +
      flapIntensity * 0.2 +
      swoopFlare * 0.16 +
      thermalFactor * 0.08 +
      swimFactor * 0.08,
    0.34,
    1.18,
  );
  const wingSpread = damp(state.wingSpread, targetWingSpread, 7.2, dt);
  const tailPhase =
    state.tailPhase +
    (finalSpeed * (0.28 + swimFactor * 0.16) +
      flapIntensity * 3.8 +
      (spiralTimer > 0 ? 7.5 : 0)) *
      dt;
  const tailYawLag = damp(
    state.tailYawLag,
    clamp(-yawRate * 0.32 + slipAngle * 0.5, -0.55, 0.55),
    6.0,
    dt,
  );
  const tailPitchLag = damp(
    state.tailPitchLag,
    clamp(-pitchRate * 0.26 - angleOfAttack * 0.35, -0.4, 0.4),
    6.0,
    dt,
  );

  return {
    x: nextX,
    y: nextY,
    z: nextZ,
    vx,
    vy,
    vz,
    yaw,
    pitch,
    roll,
    yawRate,
    pitchRate,
    rollRate,
    speed: finalSpeed,
    accel,
    elapsed: nextElapsed,
    slipAngle,
    angleOfAttack,
    gLoad,
    windStreamFactor,
    skimIntensity: damp(state.skimIntensity, skimIntensity, 8.0, dt),
    surgeFactor,
    cloudFactor,
    thermalFactor,
    lagoonDraftFactor,
    ridgeLiftFactor,
    headLookYaw,
    headLookPitch,
    flapTimer,
    flapCooldown,
    flapIntensity,
    harmonicCueTimer,
    harmonicReady,
    tuckFactor,
    swoopFlare,
    spiralTimer,
    spiralCooldown,
    spiralDir,
    spiralAngle,
    flowMomentum,
    flowChain,
    flowTimer,
    lastMoveTag,
    lastMoveSeq,
    wingSpread,
    tailPhase,
    tailYawLag,
    tailPitchLag,
    isSwimming,
    swimFactor,
    submersionDepth,
    controlX,
    controlY,
    groundCrashSeq,
    groundCrashIntensity,
    crashRecoveryTimer,
    terrainDanger,
  };
}

export interface WingKinematics {
  nextPhase: number;
  shoulderFlap: number;
  shoulderSweepY: number;
  featherFan: number;
  bodyBobY: number;
  bodyPitchFlex: number;
  elbowWaveOffset: number;
}

/**
 * Pure continuous wingbeat & aquatic fin-sweep kinematics:
 * Drives silky asymmetric wingbeats in flight (power downstroke + graceful buoyant recovery),
 * relaxes smoothly during high-speed gliding, and transitions seamlessly into sweeping
 * manta-fin breaststrokes when swimming underwater or at the surface.
 */
export function computeContinuousWingKinematics(
  prevPhase: number,
  params: {
    pitch: number;
    tuckFactor: number;
    surgeFactor: number;
    flapIntensity: number;
    gLoad: number;
    thermalFactor: number;
    lagoonDraftFactor: number;
    ridgeLiftFactor: number;
    skimIntensity: number;
    isInkDrawing: boolean;
    speed?: number;
    swimFactor?: number;
  },
  dt: number,
): WingKinematics {
  const safeDt = Math.min(Math.max(dt, 0.0001), 0.05);
  const climbFactor = clamp(params.pitch, 0, 0.8);
  const swim = clamp(params.swimFactor ?? 0, 0, 1);
  const airSpeed = params.speed ?? 19.5;
  const highSpeedSoar = clamp((airSpeed - 22.5) / 14.0, 0, 1) * (1 - climbFactor * 1.1) * (1 - swim);

  const beatRate = clamp(
    5.6 +
      climbFactor * 2.6 +
      params.surgeFactor * 1.7 +
      params.flapIntensity * 2.0 +
      (params.isInkDrawing ? 0.65 : 0) -
      params.tuckFactor * 1.8 -
      highSpeedSoar * 1.3 -
      swim * 1.35,
    3.4,
    10.4,
  );
  const nextPhase = (prevPhase + beatRate * safeDt) % (Math.PI * 2);

  // Smooth asymmetric wingstroke: sweeping downstroke with gentle feathered recovery
  const rawWave = (Math.sin(nextPhase) + 0.16 * Math.sin(nextPhase * 2 - 0.35)) / 1.1;
  const tuckScale = 1 - params.tuckFactor * (0.72 - swim * 0.45);
  const soarScale = 1 - highSpeedSoar * 0.32;
  const continuousAmp = clamp(
    (0.36 + climbFactor * 0.12 + params.surgeFactor * 0.07 + (params.isInkDrawing ? 0.05 : 0)) *
      tuckScale *
      soarScale *
      (1 - swim * 0.34),
    0.09,
    0.5,
  );

  const continuousStroke = rawWave * continuousAmp;
  // Positive dihedral curve during swoop/glide lifts the wings slightly upward (-shoulderFlap)
  const liftDihedral =
    -(
      params.gLoad * 0.065 +
      params.thermalFactor * 0.065 +
      params.lagoonDraftFactor * 0.065 +
      params.ridgeLiftFactor * 0.07 +
      params.skimIntensity * 0.075
    ) *
    (1 - swim * 0.7);

  // Additive boost stroke when active flapIntensity pulses on Space/beat
  const shoulderFlap = continuousStroke + params.flapIntensity * 0.28 + liftDihedral;
  const shoulderSweepY =
    Math.cos(nextPhase) *
    (0.11 + swim * 0.21 + params.surgeFactor * 0.03) *
    (1 - params.tuckFactor * 0.6);
  const elbowWaveOffset =
    Math.sin(nextPhase - 1.05) *
    (0.15 + swim * 0.14) *
    (1 - params.tuckFactor * 0.6);

  const featherFan = clamp(
    rawWave * (0.14 + swim * 0.1) * (1 - params.tuckFactor * 0.5) +
      (params.isInkDrawing ? 0.08 : 0) +
      params.flapIntensity * 0.18 +
      params.gLoad * 0.08 +
      params.skimIntensity * 0.1,
    -0.24,
    0.42,
  );

  const bodyBobY =
    -rawWave * (0.055 + swim * 0.03) * (1 - params.tuckFactor * 0.55) +
    Math.sin(nextPhase * 0.5) * 0.012;
  const bodyPitchFlex = -rawWave * (0.026 + swim * 0.025) * (1 - params.tuckFactor * 0.5);

  return {
    nextPhase,
    shoulderFlap,
    shoulderSweepY,
    featherFan,
    bodyBobY,
    bodyPitchFlex,
    elbowWaveOffset,
  };
}

export interface TelemetryPoint {
  t: number;
  speed: number;
  accel: number;
  altitude: number;
}

/**
 * Simulates a deterministic 10-second reference flight profile (Glide -> Wingbeat & Harmonic Beat -> Dive Tuck -> Swoop Climb & Coast)
 * for any FlightConfig so the user can immediately inspect how slider changes affect Speed & Acceleration curves.
 */
export function simulateFlightTelemetryCurve(config: FlightConfig): TelemetryPoint[] {
  const flatGround = () => -4;
  let state = createInitialFlightState({ x: 0, y: 45, z: 0, yaw: 0, pitch: 0 }, config);
  const points: TelemetryPoint[] = [];
  const dt = 1 / 30;
  const totalSteps = 300; // 10 seconds

  for (let i = 0; i <= totalSteps; i++) {
    const t = i * dt;
    if (i % 3 === 0) {
      points.push({
        t,
        speed: state.speed,
        accel: state.accel,
        altitude: state.y,
      });
    }

    let input: FlightInput = { steerX: 0, steerY: 0, surge: false };
    if (t >= 2.0 && t < 4.5) {
      input = {
        steerX: 0,
        steerY: 0,
        surge: true,
        surgeJustPressed: i === 60 || i === 82, // wing-beat + harmonic beat at 0.73s
      };
    } else if (t >= 4.5 && t < 7.0) {
      input = { steerX: 0, steerY: -1, surge: false, tuck: true };
    } else if (t >= 7.0 && t < 8.5) {
      input = { steerX: 0, steerY: 1, surge: false };
    }

    state = stepFlightPhysics(state, input, flatGround, [], dt, config);
  }

  return points;
}

