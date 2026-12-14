// ---------------------------------------------------------------------------
// Skyline Courier — Pure Stylized VFX, Camera Juice & Kinetic Callout Engine
// Decoupled, deterministic state for camera trauma shake, FOV punch,
// peripheral screen-edge pulses, brief anime impact hit-flashes, dynamic
// speedline curves, kinetic arcade callouts, and drop-off celebration slow-mo
// so every mechanic delivers unmistakable tactile feel.
// ---------------------------------------------------------------------------

export type VfxEdgeTreatment =
  | 'none'
  | 'flow_tier'
  | 'shield_absorb'
  | 'apex'
  | 'low_g'
  | 'emp'
  | 'glitch'
  | 'ice'
  | 'hyper_torque'
  | 'impact'
  | 'celebration';

export interface KineticCallout {
  readonly id: number;
  readonly title: string;
  readonly subtitle: string;
  readonly accentHex: string;
  readonly category: 'skill' | 'flow' | 'pickup' | 'hazard' | 'delivery';
  timer: number;
  readonly maxTimer: number;
}

export interface DeliveryVfxState {
  /** Trauma intensity in [0, 1]; actual shake uses trauma^2 for punchy decay. */
  trauma: number;
  /** Signed micro-FOV punch in degrees (positive on boost/flow, negative on stall). */
  fovPunchDeg: number;
  /** Transient peripheral screen-edge glow/pulse color hex. */
  edgePulseColor: string;
  /** Transient peripheral pulse opacity in [0, 1]. */
  edgePulseAlpha: number;
  /** Semantic tag of current transient edge pulse. */
  edgePulseKind: VfxEdgeTreatment;
  /** Ultra-brief stylized anime hit-confirm rim flash opacity in [0, 1]. */
  impactFlashAlpha: number;
  /** Color of the brief hit-confirm rim flash. */
  impactFlashColor: string;
  /** Brief arrival celebration slow-motion countdown (seconds). */
  arrivalSlowMoTimer: number;
  /** Active floating arcade callouts (newest first, capped at 2 for zero clutter). */
  callouts: KineticCallout[];
  /** Monotonic ID counter for React keyed callouts. */
  nextCalloutId: number;
}

export interface StepDeliveryVfxResult {
  /** Final squared camera shake amplitude in [0, 1]. */
  readonly shakeAmount: number;
  /** Effective simulation time scale (1.0 normally, gently slowed on final arrival). */
  readonly timeScale: number;
  /** Current FOV punch offset in degrees. */
  readonly fovPunchDeg: number;
  /** Current brief impact hit-flash opacity in [0, 1]. */
  readonly impactFlashAlpha: number;
}

export function createInitialDeliveryVfxState(): DeliveryVfxState {
  return {
    trauma: 0,
    fovPunchDeg: 0,
    edgePulseColor: '#22d3ee',
    edgePulseAlpha: 0,
    edgePulseKind: 'none',
    impactFlashAlpha: 0,
    impactFlashColor: '#ffffff',
    arrivalSlowMoTimer: 0,
    callouts: [],
    nextCalloutId: 1,
  };
}

export function addCameraTrauma(state: DeliveryVfxState, amount: number): void {
  if (amount <= 0) return;
  state.trauma = Math.min(1, state.trauma + amount);
}

export function triggerFovPunch(state: DeliveryVfxState, deltaDeg: number): void {
  const next = state.fovPunchDeg + deltaDeg;
  state.fovPunchDeg = Math.max(-4.5, Math.min(9.5, next));
}

export function triggerEdgePulse(
  state: DeliveryVfxState,
  kind: VfxEdgeTreatment,
  colorHex: string,
  alpha = 0.78,
): void {
  state.edgePulseKind = kind;
  state.edgePulseColor = colorHex;
  state.edgePulseAlpha = Math.max(state.edgePulseAlpha * 0.5, Math.min(1, alpha));
}

/**
 * Fires a crisp ~0.22s anime hit-confirm rim flash for morphs, snipe catches,
 * near-misses, tier-ups, shield blocks, and pickup grabs.
 */
export function triggerImpactFlash(
  state: DeliveryVfxState,
  colorHex: string,
  alpha = 0.72,
): void {
  if (alpha <= 0) return;
  state.impactFlashColor = colorHex;
  state.impactFlashAlpha = Math.max(state.impactFlashAlpha * 0.4, Math.min(1, alpha));
}

/**
 * Pure deterministic curve driving stylized peripheral anime speed-lines from
 * real vehicle speed, Clean-Streak Flow intensity, Apex Overdrive, and active stunts.
 */
export function computeDynamicSpeedlineOpacity(opts: {
  speedKmh: number;
  flowSpeedlineIntensity: number;
  apexActive: boolean;
  wheelieOrDriftActive: boolean;
  lowSkimActive?: boolean;
}): number {
  const speedNorm = Math.max(0, Math.min(1, (opts.speedKmh - 56) / 78));
  const speedContribution = speedNorm * speedNorm * 0.56;
  const stuntBoost = opts.wheelieOrDriftActive && opts.speedKmh > 42 ? 0.16 : 0;
  const lowSkimBoost = opts.lowSkimActive && opts.speedKmh > 50 ? 0.2 : 0;
  const flowContribution = Math.max(0, opts.flowSpeedlineIntensity) * 0.84;
  const apexFloor = opts.apexActive ? 0.88 : 0;
  return Math.max(
    0,
    Math.min(
      0.94,
      Math.max(flowContribution + stuntBoost * 0.5, speedContribution + stuntBoost + lowSkimBoost, apexFloor),
    ),
  );
}

export function pushKineticCallout(
  state: DeliveryVfxState,
  title: string,
  subtitle: string,
  accentHex: string,
  category: KineticCallout['category'] = 'skill',
  durationSec = 1.75,
): KineticCallout {
  const clampedDur = Math.max(0.6, Math.min(4.0, durationSec));
  const item: KineticCallout = {
    id: state.nextCalloutId++,
    title,
    subtitle,
    accentHex,
    category,
    timer: clampedDur,
    maxTimer: clampedDur,
  };

  // Deduplicate identical consecutive titles so rapid hits refresh cleanly instead of stacking duplicates
  const filtered = state.callouts.filter((c) => c.title !== title);
  state.callouts = [item, ...filtered].slice(0, 2);
  return item;
}

export function triggerArrivalCelebration(state: DeliveryVfxState, isFinalStop: boolean): void {
  addCameraTrauma(state, isFinalStop ? 0.34 : 0.22);
  triggerFovPunch(state, isFinalStop ? 4.8 : 2.8);
  triggerEdgePulse(state, 'celebration', '#f59e0b', isFinalStop ? 0.88 : 0.62);
  triggerImpactFlash(state, '#fde047', isFinalStop ? 0.85 : 0.6);
  if (isFinalStop) {
    state.arrivalSlowMoTimer = 0.45;
  }
}

export function stepDeliveryVfx(state: DeliveryVfxState, dtRaw: number): StepDeliveryVfxResult {
  const dt = Math.max(0, Math.min(0.1, dtRaw));

  // Crisp linear trauma decay (quadratic output gives punchy hit + smooth settle)
  if (state.trauma > 0) {
    state.trauma = Math.max(0, state.trauma - 1.95 * dt);
  }

  // Smooth exponential settle for micro-FOV punch
  if (Math.abs(state.fovPunchDeg) > 0.02) {
    state.fovPunchDeg *= Math.exp(-5.4 * dt);
    if (Math.abs(state.fovPunchDeg) < 0.02) {
      state.fovPunchDeg = 0;
    }
  } else {
    state.fovPunchDeg = 0;
  }

  // Peripheral screen-edge glow decay
  if (state.edgePulseAlpha > 0) {
    state.edgePulseAlpha = Math.max(0, state.edgePulseAlpha - 1.55 * dt);
    if (state.edgePulseAlpha <= 0.005) {
      state.edgePulseAlpha = 0;
      state.edgePulseKind = 'none';
    }
  }

  // Snappy hit-confirm rim flash decay (~0.24s)
  if (state.impactFlashAlpha > 0) {
    state.impactFlashAlpha = Math.max(0, state.impactFlashAlpha - 3.6 * dt);
    if (state.impactFlashAlpha <= 0.005) {
      state.impactFlashAlpha = 0;
    }
  }

  // Brief arrival slow-mo settle
  let timeScale = 1.0;
  if (state.arrivalSlowMoTimer > 0) {
    state.arrivalSlowMoTimer = Math.max(0, state.arrivalSlowMoTimer - dt);
    const t = state.arrivalSlowMoTimer / 0.45;
    timeScale = 0.5 + (1 - t) * 0.5;
  }

  // Advance & prune floating kinetic callouts
  if (state.callouts.length > 0) {
    let anyExpired = false;
    for (let i = 0; i < state.callouts.length; i += 1) {
      state.callouts[i].timer -= dt;
      if (state.callouts[i].timer <= 0) {
        anyExpired = true;
      }
    }
    if (anyExpired) {
      state.callouts = state.callouts.filter((c) => c.timer > 0);
    }
  }

  return {
    shakeAmount: state.trauma * state.trauma,
    timeScale,
    fovPunchDeg: state.fovPunchDeg,
    impactFlashAlpha: state.impactFlashAlpha,
  };
}
