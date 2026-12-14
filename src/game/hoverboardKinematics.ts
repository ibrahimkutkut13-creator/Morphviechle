/**
 * Pure Hoverboard Kinematics, Exponential Damping, 2-Bone Leg IK, and
 * Expressive Aero-Nomad Rider Procedural Animation Solver.
 *
 * Zero Three.js dependency — 100% deterministic and unit-tested with node:test.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface EulerXYZ {
  x: number;
  y: number;
  z: number;
}

export interface Spring1DResult {
  value: number;
  velocity: number;
}

export interface TwoBoneLegIKResult {
  hip: Vec3;
  knee: Vec3;
  foot: Vec3;
  thighMid: Vec3;
  shinMid: Vec3;
  thighDir: Vec3;
  shinDir: Vec3;
  bendRatio: number; // 0 = straight, 1 = deep bend
}

export interface HoverboardAnimationInput {
  speed: number;
  vy: number;
  grounded: boolean;
  carve: number; // smooth -1 (right) to +1 (left) visual carve lean
  steerInput?: number; // -1..+1
  pitch: number;
  roll: number;
  landingSquash: number; // -0.5..+0.5 spring value (+ = compression)
  tuck: number; // 0..1 backflip tuck
  dropCrouch: number; // 0..1 fast-drop crouch
  throttleBoost: number; // 0..1 forward aero-tuck
  boostTimer: number;
  carveEnergy?: number; // 0..1
  isCrashing: boolean;
  elapsed: number;
  /** Cumulative backflip rotation in radians (drives 4-phase launch/grab/kickout choreography) */
  flipRot?: number;
  /** Cumulative sideways barrel-roll rotation in radians */
  rollFlipRot?: number;
  /** Current sideways barrel-roll angular velocity in rad/s */
  rollSpinRate?: number;
  /** Edge-transfer carve velocity (drives shoulder-lead anticipation & unweight pop) */
  carveVel?: number;
  /** Seconds spent airborne in current jump */
  airTime?: number;
  /** 0..1 decay pulse after stomping a Perfect Landing */
  perfectPulse?: number;
  /** 0..1 pre-lip kicker / upward-slope compression anticipation before crest launch */
  crestPopCharge?: number;
}

export interface HoverboardRiderPose {
  boardHoverBob: number;
  boardCarveRoll: number;
  boardCarveYaw: number;
  boardPitchTrim: number;
  /** Stylish board tweak pitch during backflip apex tuck */
  boardGrabTweakPitch: number;
  /** Stylish board tweak yaw during backflip apex tuck */
  boardGrabTweakYaw: number;
  /** Stylish board tweak roll during backflip apex tuck */
  boardGrabTweakRoll: number;
  /** Subtle upward pull of board+rider during tight overhead tuck */
  boardTuckLift: number;
  /** Upper-body backflip lead/lag pitch applied on hipPivot so flip reads as dynamic full-body whip */
  riderFlipLeadPitch: number;
  /** 0..1 backflip takeoff pop & wide-arm layout arch intensity */
  flipLaunchPopFactor: number;
  /** 0..1 backflip apex deep overhead tuck intensity */
  flipGrabFactor: number;
  /** 0..1 backflip open-out & wide-arm landing-spot intensity */
  flipOpenOutFactor: number;
  pelvisPos: Vec3;
  pelvisRot: EulerXYZ;
  torsoRot: EulerXYZ;
  headRot: EulerXYZ;
  leftShoulderRot: EulerXYZ;
  leftElbowRot: EulerXYZ;
  rightShoulderRot: EulerXYZ;
  rightElbowRot: EulerXYZ;
  cloakPitch: number;
  cloakRoll: number;
  cloakFlare: number;
  sashPitch: number;
  sashRoll: number;
  /** Articulated left & right Nomad split hip-drape rotations */
  coatLeftRot: EulerXYZ;
  coatRightRot: EulerXYZ;
  /** Articulated flowing hood-tail / cowl tassel rotation */
  hairTailRot: EulerXYZ;
  frontFootPos: Vec3;
  backFootPos: Vec3;
  frontLegIK: TwoBoneLegIKResult;
  backLegIK: TwoBoneLegIKResult;
  crouchFactor: number;
}

const TAU = Math.PI * 2;
const PI = Math.PI;

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function wrapAngleRad(a: number): number {
  return ((((a + PI) % TAU) + TAU) % TAU) - PI;
}

/**
 * Exact frame-rate-independent exponential damping.
 */
export function expDamp(current: number, target: number, lambda: number, dt: number): number {
  if (dt <= 0 || lambda <= 0) return current;
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * Shortest-arc frame-rate-independent angular exponential damping.
 */
export function expDampAngle(current: number, target: number, lambda: number, dt: number): number {
  if (dt <= 0 || lambda <= 0) return current;
  const delta = wrapAngleRad(target - current);
  return current + delta * (1 - Math.exp(-lambda * dt));
}

/**
 * Second-order spring-damper integrator for magnetic hover suspension & impact squash.
 */
export function stepSpring1D(
  value: number,
  velocity: number,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
  maxAbsValue = 1.0,
): Spring1DResult {
  const safeDt = clamp(dt, 0.0005, 0.045);
  // Semi-implicit Euler sub-stepped twice for unconditional stability even at 30fps
  const subDt = safeDt * 0.5;
  let v = value;
  let vel = velocity;
  for (let i = 0; i < 2; i++) {
    const accel = (target - v) * stiffness - vel * damping;
    vel += accel * subDt;
    v += vel * subDt;
  }
  if (v > maxAbsValue) {
    v = maxAbsValue;
    if (vel > 0) vel *= 0.2;
  } else if (v < -maxAbsValue) {
    v = -maxAbsValue;
    if (vel < 0) vel *= 0.2;
  }
  return { value: v, velocity: vel };
}

/**
 * Analytical 2-Bone Leg Inverse Kinematics solver (Law of Cosines).
 * Keeps the rider's hover-boot magnetically anchored to the board footpad while
 * naturally flexing the knee outward & forward along `poleHint` as the hip drops or shifts!
 */
export function solveTwoBoneLegIK(
  hip: Vec3,
  foot: Vec3,
  thighLen: number,
  shinLen: number,
  poleHint: Vec3,
): TwoBoneLegIKResult {
  const dx = foot.x - hip.x;
  const dy = foot.y - hip.y;
  const dz = foot.z - hip.z;
  const rawDist = Math.hypot(dx, dy, dz);
  const maxReach = (thighLen + shinLen) * 0.992;
  const minReach = Math.max(0.14, Math.abs(thighLen - shinLen) + 0.06);
  const dist = clamp(rawDist, minReach, maxReach);

  // Unit direction from hip to foot
  const invRaw = rawDist > 1e-5 ? 1 / rawDist : 1;
  const dirX = rawDist > 1e-5 ? dx * invRaw : 0;
  const dirY = rawDist > 1e-5 ? dy * invRaw : -1;
  const dirZ = rawDist > 1e-5 ? dz * invRaw : 0;

  // Law of cosines: distance along hip->foot axis to knee projection, and perpendicular height
  const cosAlpha = clamp(
    (thighLen * thighLen + dist * dist - shinLen * shinLen) / (2 * thighLen * dist),
    -1,
    1,
  );
  const along = thighLen * cosAlpha;
  const perp = Math.sqrt(Math.max(0, thighLen * thighLen - along * along));

  // Orthonormalize poleHint perpendicular to hip->foot direction
  const dotPole = poleHint.x * dirX + poleHint.y * dirY + poleHint.z * dirZ;
  let bx = poleHint.x - dirX * dotPole;
  let by = poleHint.y - dirY * dotPole;
  let bz = poleHint.z - dirZ * dotPole;
  let bLen = Math.hypot(bx, by, bz);
  if (bLen < 1e-4) {
    // Fallback bend axis perpendicular to dir
    bx = 0;
    by = 0;
    bz = -1;
    const fbDot = bx * dirX + by * dirY + bz * dirZ;
    bx -= dirX * fbDot;
    by -= dirY * fbDot;
    bz -= dirZ * fbDot;
    bLen = Math.hypot(bx, by, bz) || 1;
  }
  bx /= bLen;
  by /= bLen;
  bz /= bLen;

  const knee: Vec3 = {
    x: hip.x + dirX * along + bx * perp,
    y: hip.y + dirY * along + by * perp,
    z: hip.z + dirZ * along + bz * perp,
  };

  // Effective anchored foot (if hip was slightly farther than maxReach, snap cleanly)
  const effFoot: Vec3 =
    rawDist > maxReach
      ? {
          x: hip.x + dirX * maxReach,
          y: hip.y + dirY * maxReach,
          z: hip.z + dirZ * maxReach,
        }
      : { x: foot.x, y: foot.y, z: foot.z };

  const tdx = knee.x - hip.x;
  const tdy = knee.y - hip.y;
  const tdz = knee.z - hip.z;
  const tLen = Math.hypot(tdx, tdy, tdz) || 1;

  const sdx = effFoot.x - knee.x;
  const sdy = effFoot.y - knee.y;
  const sdz = effFoot.z - knee.z;
  const sLen = Math.hypot(sdx, sdy, sdz) || 1;

  const bendRatio = clamp(1 - (dist - minReach) / Math.max(0.01, maxReach - minReach), 0, 1);

  return {
    hip: { ...hip },
    knee,
    foot: effFoot,
    thighMid: {
      x: (hip.x + knee.x) * 0.5,
      y: (hip.y + knee.y) * 0.5,
      z: (hip.z + knee.z) * 0.5,
    },
    shinMid: {
      x: (knee.x + effFoot.x) * 0.5,
      y: (knee.y + effFoot.y) * 0.5,
      z: (knee.z + effFoot.z) * 0.5,
    },
    thighDir: { x: tdx / tLen, y: tdy / tLen, z: tdz / tLen },
    shinDir: { x: sdx / sLen, y: sdy / sLen, z: sdz / sLen },
    bendRatio,
  };
}

// Anatomical leg proportions for the Faceless Cloaked Nomad rider (in meters, local to riderGroup origin on deck)
export const RIDER_THIGH_LEN = 0.45;
export const RIDER_SHIN_LEN = 0.43;

/**
 * Conservation-of-angular-momentum backflip spin rate (rad/s).
 * - Phase 0.00..0.18 (Takeoff Pop & Open Arch Layout): graceful ~4.35 rad/s so the viewer reads the explosive launch & wide arm spread
 * - Phase 0.18..0.68 (Deep Overhead Tuck): accelerates smoothly up to ~6.75 rad/s as knees pull tightly to chest
 * - Phase 0.68..1.00 (Wide Open-Out Landing Spot): smoothly decelerates back to ~4.30 rad/s as legs kick out & arms flare wide
 */
export function computeBackflipSpinRate(flipRot: number, tuck: number): number {
  const safeTuck = clamp(tuck, 0, 1);
  const phase = (((Math.max(0, flipRot) % TAU) + TAU) % TAU) / TAU;
  const tuckBell =
    smoothstep(0.12, 0.30, phase) * (1 - smoothstep(0.62, 0.84, phase));
  const openLaunchEase = 1 - smoothstep(0.0, 0.14, phase) * 0.12;
  const baseRate = 4.35 + tuckBell * 2.40;
  return baseRate * (0.86 + 0.14 * safeTuck) * (0.94 + 0.06 * openLaunchEase);
}

/**
 * Computes the complete, expressive choreography for the Faceless Cloaked Nomad
 * and Valkyrie Hoverboard across:
 * - Pre-lip upward-slope / kicker compression crouch (`crestPopCharge`)
 * - Video-matched 4-phase freestyle backflip choreography:
 *   1. Launch Pop & Open Backward Layout Arch (legs extend, chest arches, BOTH arms spread wide!)
 *   2. Deep Overhead Inverted Tuck (knees snap tightly up to chest, board sweeps cleanly overhead!)
 *   3. Wide Open-Out & Landing Spot (legs kick out to terrain, head spots landing, BOTH arms flare wide!)
 *   4. Juicy spring-damped landing compression + celebratory upright settle
 * - Asymmetric heelside vs toeside deep carving with edge-transfer anticipation & unweight pop
 * - Unrestricted 360° sideways barrel-roll aerialist corkscrew tuck
 * - Flowing Journey-style Nomad cloak, split hip drapes, waist tabard & hood-tail dynamics
 */
export function computeHoverboardRiderPose(input: HoverboardAnimationInput): HoverboardRiderPose {
  const speedNorm = clamp(input.speed / 28, 0, 1.35);
  const carve = clamp(input.carve, -1, 1);
  const carveAbs = Math.abs(carve);
  const carveVelNorm = clamp((input.carveVel ?? 0) / 3.8, -1, 1);
  const tuck = clamp(input.tuck, 0, 1);
  const drop = clamp(input.dropCrouch, 0, 1);
  const aero = clamp(input.throttleBoost, 0, 1);
  const boostGlow = input.boostTimer > 0 ? clamp(input.boostTimer, 0, 1) : 0;
  const perfectPulse = clamp(input.perfectPulse ?? 0, 0, 1);
  const crestPop = input.grounded ? clamp(input.crestPopCharge ?? 0, 0, 1) : 0;
  const squashPos = clamp(input.landingSquash, -0.38, 0.52);
  const impactComp = Math.max(0, squashPos);
  const takeoffStretch = Math.max(0, -squashPos);
  const airUp = !input.grounded ? clamp(input.vy / 12, 0, 1) : 0;
  const airDown = !input.grounded ? clamp(-input.vy / 16, 0, 1) : 0;

  // --- Video-Matched 4-Phase Backflip Choreography (driven by actual flipRot cycle 0..2π!) ---
  const flipRot = Math.max(0, input.flipRot ?? 0);
  const hasFlipPhase = !input.grounded && tuck > 0.05 && flipRot > 0.03;
  const flipPhase = hasFlipPhase ? (((flipRot % TAU) + TAU) % TAU) / TAU : 0.42;

  // Phase 1 (0.00..0.21): Explosive Launch Pop, Backward Arch & Wide Eagle Arm Spread (Video 00:01)
  const flipLaunchPop = !input.grounded
    ? hasFlipPhase
      ? Math.sin(clamp(flipPhase / 0.21, 0, 1) * PI) * tuck
      : takeoffStretch * 0.85
    : 0;
  // Phase 2 (0.16..0.72): Deep Inverted Overhead Tuck (knees pulled tightly to chest, board overhead! Video 00:02)
  const flipGrabFactor = !input.grounded
    ? hasFlipPhase
      ? smoothstep(0.14, 0.29, flipPhase) * (1 - smoothstep(0.62, 0.78, flipPhase)) * tuck
      : tuck
    : 0;
  // Phase 3 (0.66..1.00): Wide Open-Out Kick & Landing Spot (legs extend, BOTH arms spread wide! Video 00:03)
  const flipKickOut = !input.grounded
    ? hasFlipPhase
      ? smoothstep(0.62, 0.84, flipPhase) * tuck
      : airDown * (1 - drop) * 0.48
    : 0;

  // --- Sideways Barrel-Roll / Corkscrew Spin Choreography ---
  const rollSpinRate = input.rollSpinRate ?? 0;
  const rollSpinNorm = !input.grounded ? clamp(Math.abs(rollSpinRate) / 4.4, 0, 1) : 0;
  const rollSpinSign = Math.sign(rollSpinRate);

  const airOpen = input.grounded
    ? 0
    : clamp(
        (1 - flipGrabFactor * 0.94) * (1 - drop * 0.72) * (1 - rollSpinNorm * 0.65) +
          flipKickOut * 0.72 +
          flipLaunchPop * 0.55,
        0,
        1,
      );

  // Subtle living surf micro-cadence (breathing & harmonic knee pump with terrain/speed)
  const breathe = Math.sin(input.elapsed * 3.2) * 0.013;
  const pumpWave = input.grounded
    ? Math.sin(input.elapsed * (4.6 + speedNorm * 2.2)) * (0.013 + speedNorm * 0.011)
    : 0;

  // Asymmetric Heelside (left carve > 0) vs Toeside (right carve < 0)
  const deepLeftCarve = clamp(carve, 0, 1); // Heelside in regular stance
  const deepRightCarve = clamp(-carve, 0, 1); // Toeside in regular stance
  // Edge-transition unweight pop when snapping swiftly across center!
  const edgeUnweight = input.grounded ? Math.abs(carveVelNorm) * (1 - carveAbs * 0.65) : 0;

  // 1. Board dynamic surf tilt, smooth levitation bob & stylish inverted apex tweak
  const boardHoverBob = input.grounded
    ? Math.sin(input.elapsed * 4.8) * 0.020 + Math.sin(input.elapsed * 9.6) * 0.005
    : Math.sin(input.elapsed * 3.8) * 0.010;
  const boardCarveRoll = input.grounded
    ? carve * (0.48 + speedNorm * 0.10) + carveVelNorm * 0.04
    : carve * 0.12;
  const boardCarveYaw = input.grounded
    ? carve * 0.11 + carveVelNorm * 0.03
    : carve * 0.04;
  const boardPitchTrim = input.grounded
    ? -aero * 0.045 - crestPop * 0.035 + boostGlow * 0.035 - impactComp * 0.04 + edgeUnweight * 0.025
    : airUp * 0.10 - drop * 0.12 + flipLaunchPop * 0.14 - flipKickOut * 0.07;
  // Clean hoverboard tweak & upper-body whip dynamics during 4-phase backflip
  const boardGrabTweakPitch = flipGrabFactor * 0.18 - flipLaunchPop * 0.10;
  const boardGrabTweakYaw = flipGrabFactor * 0.18;
  const boardGrabTweakRoll = -flipGrabFactor * 0.14;
  const boardTuckLift = flipGrabFactor * 0.18;
  const riderFlipLeadPitch =
    -flipLaunchPop * 0.24 + flipGrabFactor * 0.30 - flipKickOut * 0.12;

  // 2. Athletic crouch factor (drives smooth, natural knee flexion via 2-bone IK!)
  const crouchFactor = clamp(
    0.06 + // relaxed, tall, effortless hoverboard knee softness at idle/cruise
      crestPop * 0.50 + // coiled pre-lip launch crouch
      deepLeftCarve * 0.24 + // heelside sit-back
      deepRightCarve * 0.22 + // toeside driven crouch
      aero * 0.28 +
      drop * 0.44 +
      flipGrabFactor * 0.80 + // tight overhead backflip knee tuck
      rollSpinNorm * 0.42 + // compact barrel-roll corkscrew tuck
      impactComp * 0.62 -
      takeoffStretch * 0.26 -
      flipLaunchPop * 0.28 - // leg stretch on launch pop
      flipKickOut * 0.22 - // clean leg extension to spot landing
      edgeUnweight * 0.10 -
      airUp * 0.10,
    0.03,
    0.96,
  );

  // 3. Pelvis placement (tall, natural balanced center of gravity over shoulder-width deck stance)
  const baseHipY = 0.945;
  const hipY = clamp(
    baseHipY - crouchFactor * 0.295 + edgeUnweight * 0.028 + pumpWave * 0.75 + breathe * 0.45,
    0.58,
    0.96,
  );
  const hipX =
    -carve * (input.grounded ? 0.125 : 0.045) -
    flipGrabFactor * 0.03;
  const hipZ =
    0.01 -
    aero * 0.065 -
    crestPop * 0.075 -
    drop * 0.04 -
    deepRightCarve * 0.035 +
    deepLeftCarve * 0.025 +
    boostGlow * 0.045 +
    airUp * 0.035 +
    flipLaunchPop * 0.045 -
    flipGrabFactor * 0.055;

  // Natural regular-foot hoverboard stance:
  // Left foot forward (-Z), right foot back (+Z), toes angled forward-right (+X, -Z).
  // Negative Y rotation (-0.34 rad ≈ -19.5°) opens pelvis smoothly toward forward-right so
  // left hip sits cleanly over front foot and right hip sits cleanly over back foot (zero crossing!).
  const stanceYaw =
    -0.34 +
    deepLeftCarve * 0.10 -
    deepRightCarve * 0.08 +
    aero * 0.10 +
    crestPop * 0.10 +
    rollSpinSign * rollSpinNorm * 0.16 -
    flipGrabFactor * 0.08 +
    flipLaunchPop * 0.10 +
    flipKickOut * 0.10;
  const pelvisPos: Vec3 = { x: hipX, y: hipY, z: hipZ };
  // Convention: +pelvisRot.x / +torsoRot.x / +headRot.x = pitch FORWARD (-Z);
  // Three.js sceneModels.ts negates X on hipPivot/torsoGroup/headGroup to match -Z forward!
  const pelvisRot: EulerXYZ = {
    x:
      0.02 +
      crouchFactor * 0.12 +
      crestPop * 0.14 +
      flipGrabFactor * 0.24 -
      flipLaunchPop * 0.18 -
      flipKickOut * 0.05 +
      rollSpinNorm * 0.12,
    y: stanceYaw,
    z: -carve * 0.16 - carveVelNorm * 0.04 + flipGrabFactor * 0.06,
  };

  // 4. Upper Torso & Spine Twist (calm, poised upright athletic lean — no exaggerated sharp twists!)
  const torsoRot: EulerXYZ = {
    x:
      0.06 +
      speedNorm * 0.07 +
      aero * 0.24 +
      crestPop * 0.34 +
      drop * 0.22 +
      deepRightCarve * 0.12 +
      flipGrabFactor * 0.64 -
      flipLaunchPop * 0.30 -
      flipKickOut * 0.08 +
      rollSpinNorm * 0.22 +
      impactComp * 0.18 -
      perfectPulse * 0.08 -
      airUp * 0.06 +
      breathe * 0.9,
    y:
      0.16 +
      carve * 0.16 +
      carveVelNorm * 0.20 +
      aero * 0.08 +
      rollSpinSign * rollSpinNorm * 0.28 -
      flipGrabFactor * 0.14,
    z:
      -carve * 0.18 -
      carveVelNorm * 0.06 -
      clamp(input.roll, -0.75, 0.75) * 0.06 -
      flipGrabFactor * 0.08,
  };

  // 5. Head Gaze Stabilization (cancels subtle spine lean & stanceYaw so eyes look straight down the slope!)
  const headRot: EulerXYZ = {
    x:
      -(0.08 + speedNorm * 0.06 + aero * 0.22 + crestPop * 0.26 + flipGrabFactor * 0.26 + drop * 0.14) -
      airDown * 0.12 +
      flipKickOut * 0.34 - // pitches head down/forward to spot landing zone
      flipLaunchPop * 0.32 + // arches head gently upward on backflip launch
      airUp * 0.05,
    y:
      0.18 +
      carve * 0.22 +
      carveVelNorm * 0.20 +
      (input.steerInput ?? 0) * 0.10 -
      rollSpinSign * rollSpinNorm * 0.12,
    z: carve * 0.10 - flipGrabFactor * 0.06,
  };

  // 6. Expressive Nomad Arms:
  // Calmly relaxed hanging down at the Nomad's sides when idle or cruising (zero unnatural backward kink),
  // smoothly flaring for athletic counterbalance during deep carves and 4-phase backflip choreography.
  const sway = Math.sin(input.elapsed * 2.8) * (0.012 + speedNorm * 0.010);
  const dynamicCarveLift = clamp(speedNorm * 0.55 + carveAbs * 0.75, 0, 1);

  const leftShoulderRot: EulerXYZ = {
    x:
      0.05 +
      speedNorm * 0.04 +
      crestPop * 0.24 +
      deepLeftCarve * 0.18 +
      deepRightCarve * 0.10 +
      flipGrabFactor * 0.96 - // reaches smoothly toward hoverboard rail during tuck
      flipLaunchPop * 0.42 + // opens back cleanly on takeoff arch
      flipKickOut * 0.06 +
      rollSpinNorm * 0.42 +
      aero * 0.14 +
      drop * 0.20 -
      airUp * 0.10,
    y:
      -0.04 +
      carve * 0.12 +
      carveVelNorm * 0.10 -
      flipGrabFactor * 0.28 -
      rollSpinNorm * 0.20,
    z: clamp(
      -0.06 -
        dynamicCarveLift * 0.06 -
        crestPop * 0.14 +
        deepLeftCarve * 0.26 -
        deepRightCarve * 0.20 +
        aero * 0.10 +
        flipGrabFactor * 0.36 +
        rollSpinNorm * 0.32 -
        flipLaunchPop * 0.88 - // wide symmetric arm spread on takeoff
        flipKickOut * 0.82 - // wide symmetric balance spread on open-out
        airOpen * 0.18 -
        airUp * 0.08 +
        sway,
      -1.18,
      0.38,
    ),
  };
  const leftElbowRot: EulerXYZ = {
    x: clamp(
      0.16 +
        speedNorm * 0.06 +
        crestPop * 0.28 +
        flipGrabFactor * 0.88 +
        rollSpinNorm * 0.58 +
        aero * 0.34 +
        drop * 0.24 -
        flipLaunchPop * 0.10 -
        flipKickOut * 0.10 -
        airOpen * 0.06,
      0.06,
      1.48,
    ),
    y: 0.03,
    z: 0.03 - flipGrabFactor * 0.18 - rollSpinNorm * 0.12,
  };

  const rightShoulderRot: EulerXYZ = {
    x:
      0.02 +
      speedNorm * 0.02 -
      aero * 0.14 +
      crestPop * 0.22 +
      deepRightCarve * 0.18 -
      deepLeftCarve * 0.08 -
      flipGrabFactor * 0.24 -
      flipLaunchPop * 0.40 +
      rollSpinNorm * 0.36 +
      drop * 0.16 -
      perfectPulse * 0.18 -
      airUp * 0.08,
    y:
      0.04 +
      carve * 0.12 +
      carveVelNorm * 0.10 +
      flipGrabFactor * 0.24 +
      rollSpinNorm * 0.18,
    z: clamp(
      0.06 +
        dynamicCarveLift * 0.06 +
        crestPop * 0.14 -
        deepRightCarve * 0.22 +
        deepLeftCarve * 0.24 -
        aero * 0.10 +
        flipGrabFactor * 0.38 -
        rollSpinNorm * 0.34 +
        flipLaunchPop * 0.90 + // wide symmetric arm spread on takeoff
        flipKickOut * 0.84 + // wide symmetric balance spread on open-out
        perfectPulse * 0.20 +
        airOpen * 0.18 +
        airUp * 0.08 -
        sway,
      -0.38,
      1.18,
    ),
  };
  const rightElbowRot: EulerXYZ = {
    x: clamp(
      0.16 +
        speedNorm * 0.05 +
        crestPop * 0.26 +
        rollSpinNorm * 0.60 +
        aero * 0.28 +
        drop * 0.20 +
        flipGrabFactor * 0.22 -
        flipLaunchPop * 0.08 -
        flipKickOut * 0.08 -
        airOpen * 0.06,
      0.06,
      1.48,
    ),
    y: -0.03,
    z: -0.03 + rollSpinNorm * 0.16,
  };

  // 7. Flowing Faceless Nomad Cape, Split Hip Drapes, Waist Tabard & Hood-Tail Physics
  // At rest (speed = 0), cloth drapes calmly downward with gravity instead of jutting stiffly aft!
  const windFreq = 5.4 + speedNorm * 5.2;
  const flutterA = Math.sin(input.elapsed * windFreq) * (0.014 + speedNorm * 0.038);
  const flutterB = Math.sin(input.elapsed * (windFreq * 1.16) - 1.05) * (0.016 + speedNorm * 0.042);

  const cloakPitch =
    0.03 +
    speedNorm * 0.38 +
    boostGlow * 0.22 +
    crestPop * 0.14 +
    flipLaunchPop * 0.26 +
    flipGrabFactor * 0.46 +
    flipKickOut * 0.24 +
    (input.grounded ? 0 : 0.16 - airDown * 0.20) +
    flutterA;
  const cloakRoll =
    carve * (0.28 + speedNorm * 0.14) +
    carveVelNorm * 0.12 +
    rollSpinSign * rollSpinNorm * 0.36 +
    Math.cos(input.elapsed * (4.6 + speedNorm * 3.8)) * (0.015 + speedNorm * 0.03);
  const cloakFlare =
    1.0 +
    speedNorm * 0.12 +
    boostGlow * 0.10 +
    flipGrabFactor * 0.15 +
    flipLaunchPop * 0.10 +
    (input.grounded ? 0 : 0.10);

  const sashPitch =
    0.04 +
    speedNorm * 0.42 +
    boostGlow * 0.20 +
    flipGrabFactor * 0.36 +
    flipKickOut * 0.18 +
    Math.sin(input.elapsed * (8.4 + speedNorm * 6.5) - 0.8) * (0.018 + speedNorm * 0.044);
  const sashRoll =
    carve * 0.32 +
    carveVelNorm * 0.12 +
    Math.sin(input.elapsed * 5.8) * (0.015 + speedNorm * 0.035);

  const baseCoatLift =
    0.04 +
    speedNorm * 0.34 +
    boostGlow * 0.20 +
    flipGrabFactor * 0.38 +
    flipLaunchPop * 0.20 +
    flipKickOut * 0.18 +
    rollSpinNorm * 0.28 +
    (input.grounded ? 0 : 0.14 - airDown * 0.16);
  const coatLeftRot: EulerXYZ = {
    x: baseCoatLift + flutterA * 1.2,
    y: -0.08 + carve * 0.16 + carveVelNorm * 0.10,
    z:
      -0.08 -
      speedNorm * 0.09 +
      carve * 0.24 +
      rollSpinSign * rollSpinNorm * 0.30 -
      flipGrabFactor * 0.20 -
      flipKickOut * 0.12,
  };
  const coatRightRot: EulerXYZ = {
    x: baseCoatLift * 1.04 + flutterB * 1.2,
    y: 0.08 + carve * 0.16 + carveVelNorm * 0.10,
    z:
      0.08 +
      speedNorm * 0.09 +
      carve * 0.24 +
      rollSpinSign * rollSpinNorm * 0.30 +
      flipGrabFactor * 0.20 +
      flipKickOut * 0.12,
  };

  const hairTailRot: EulerXYZ = {
    x:
      0.04 +
      speedNorm * 0.38 +
      boostGlow * 0.18 +
      flipGrabFactor * 0.38 +
      flipLaunchPop * 0.20 -
      airDown * 0.18 +
      Math.sin(input.elapsed * (6.8 + speedNorm * 5.0)) * (0.016 + speedNorm * 0.034),
    y:
      carve * 0.24 +
      carveVelNorm * 0.14 +
      rollSpinSign * rollSpinNorm * 0.34 +
      Math.cos(input.elapsed * (5.2 + speedNorm * 3.6)) * (0.018 + speedNorm * 0.035),
    z: carve * 0.20 + carveVelNorm * 0.12 + rollSpinSign * rollSpinNorm * 0.30,
  };

  // 8. True 2-Bone Leg IK (natural shoulder-width surf stance; boots locked flush to footpad rings!)
  const frontFootPos: Vec3 = {
    x: -0.05 - carve * 0.015,
    y: 0.135,
    z: -0.24,
  };
  const backFootPos: Vec3 = {
    x: 0.05 - carve * 0.015,
    y: 0.135,
    z: 0.25,
  };

  // Exact Three.js Y-rotation of left (-hipHalfW) & right (+hipHalfW) hip sockets:
  // Because stanceYaw is negative (~-0.34 rad), sinY < 0 -> frontHip.z < pelvisPos.z (front!)
  // and backHip.z > pelvisPos.z (back!), eliminating hip crossing completely.
  const cosY = Math.cos(stanceYaw);
  const sinY = Math.sin(stanceYaw);
  const hipHalfW = 0.112;
  const frontHip: Vec3 = {
    x: pelvisPos.x - hipHalfW * cosY,
    y: pelvisPos.y - 0.025,
    z: pelvisPos.z + hipHalfW * sinY,
  };
  const backHip: Vec3 = {
    x: pelvisPos.x + hipHalfW * cosY,
    y: pelvisPos.y - 0.025,
    z: pelvisPos.z - hipHalfW * sinY,
  };

  // Anatomical knee pole hints aligned with forward-right toes (+X, -Z) so knees bend naturally over boots!
  const frontLegIK = solveTwoBoneLegIK(
    frontHip,
    frontFootPos,
    RIDER_THIGH_LEN,
    RIDER_SHIN_LEN,
    { x: 0.42 - carve * 0.20, y: 0.08 + flipGrabFactor * 0.22 + crestPop * 0.08, z: -0.90 },
  );
  const backLegIK = solveTwoBoneLegIK(
    backHip,
    backFootPos,
    RIDER_THIGH_LEN,
    RIDER_SHIN_LEN,
    { x: 0.62 - carve * 0.20, y: 0.06 + flipGrabFactor * 0.22 + crestPop * 0.08, z: -0.78 },
  );

  return {
    boardHoverBob,
    boardCarveRoll,
    boardCarveYaw,
    boardPitchTrim,
    boardGrabTweakPitch,
    boardGrabTweakYaw,
    boardGrabTweakRoll,
    boardTuckLift,
    riderFlipLeadPitch,
    flipLaunchPopFactor: flipLaunchPop,
    flipGrabFactor,
    flipOpenOutFactor: flipKickOut,
    pelvisPos,
    pelvisRot,
    torsoRot,
    headRot,
    leftShoulderRot,
    leftElbowRot,
    rightShoulderRot,
    rightElbowRot,
    cloakPitch,
    cloakRoll,
    cloakFlare,
    sashPitch,
    sashRoll,
    coatLeftRot,
    coatRightRot,
    hairTailRot,
    frontFootPos,
    backFootPos,
    frontLegIK,
    backLegIK,
    crouchFactor,
  };
}
