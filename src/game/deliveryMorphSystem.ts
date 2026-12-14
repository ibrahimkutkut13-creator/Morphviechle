import type { CourierVehicleId } from './deliveryMode';
import {
  getMorphTargetForTerrain,
  type CourierSettings,
  type MorphTerrain,
} from './deliverySettings';

// ---------------------------------------------------------------------------
// Skyline Courier — Core 4-Domain Origami Context Morph & Perfect Timing Engine
// Pure deterministic state machine (zero Three.js / DOM dependencies).
//
// Core Gameplay Loop:
// 1. Players pick 1 vehicle per Terrain Domain:
//      • Road:       Motorcycle | Car
//      • Off-Road:   Hoverboard | Rally Car
//      • Air:        Plane | Drone
//      • Underwater: Spirit Bird
// 2. Morphing is NOT unlimited: every Origami Context Morph costs MORPH_SKILL_COST
//    (30 Trick/Skill Points) earned by performing real stunts & skills:
//    Wheelies, Near Misses, Backflips, Perfect Landings, Drift Turbos,
//    Ramp Launches, Low-Altitude Skims, Drone Inductive Charges, and Deliveries!
// 3. Morphing is strictly MANUAL (no auto-morph): press [Tab] / [C] (or tap Morph)
//    whenever you have >= 30 SP and are in a terrain mapped to a different vehicle.
//    Timing [Tab] inside the First-Seconds Window (1.80s) awards massive Momentum, Flow,
//    and a partial SP efficiency rebate (still net positive SP cost so it's never infinite):
//      • PERFECT (0.00s – 0.60s): +48% Momentum (+4%/streak), +28% Flow, +10 SP rebate (net -20 SP)
//      • GREAT   (0.60s – 1.20s): +26% Momentum, +16% Flow, +5 SP rebate (net -25 SP)
//      • CLEAN   (1.20s – 1.80s or after window): +12% Momentum, +8% Flow, 0 rebate (net -30 SP)
// 4. Without enough Trick Points (< 30 SP), morphing is locked until you perform tricks!
// ---------------------------------------------------------------------------

export type MorphSurfaceContext = MorphTerrain;

export type MorphTimingRating = 'perfect' | 'great' | 'clean' | 'auto';

export type SkillPointSource =
  | 'high-speed'
  | 'wheelie'
  | 'wheelie-clear'
  | 'near-miss'
  | 'backflip'
  | 'perfect-landing'
  | 'drift-turbo'
  | 'ramp-launch'
  | 'low-skim'
  | 'drone-charge'
  | 'delivery-drop'
  | 'perfect-morph'
  | 'great-morph';

export const MORPH_SKILL_COST = 60;
export const MORPH_STARTING_SP = 0;
export const MORPH_MAX_SP = 240;
export const MORPH_WINDOW_DURATION_SEC = 1.15;
export const MORPH_PERFECT_CUTOFF_SEC = 0.24;
export const MORPH_GREAT_CUTOFF_SEC = 0.54;
export const MORPH_COOLDOWN_SEC = 0.65;

export const SKILL_POINT_REWARDS: Readonly<Record<SkillPointSource, number>> = {
  'high-speed': 5,
  wheelie: 6,
  'wheelie-clear': 12,
  'near-miss': 14,
  backflip: 14,
  'perfect-landing': 11,
  'drift-turbo': 10,
  'ramp-launch': 9,
  'low-skim': 7,
  'drone-charge': 7,
  'delivery-drop': 18,
  'perfect-morph': 0,
  'great-morph': 0,
};

export interface SkillPointDisplayMeta {
  title: string;
  subtitle: string;
  accentHex: string;
  accentNum: number;
}

export const SKILL_POINT_DISPLAY_META: Readonly<Record<SkillPointSource, SkillPointDisplayMeta>> = {
  'high-speed': {
    title: 'HIGH SPEED',
    subtitle: 'Velocity Surge',
    accentHex: '#38bdf8',
    accentNum: 0x38bdf8,
  },
  wheelie: {
    title: 'WHEELIE',
    subtitle: 'Balance Stunt',
    accentHex: '#f59e0b',
    accentNum: 0xf59e0b,
  },
  'wheelie-clear': {
    title: 'WHEELIE CLEAR',
    subtitle: 'Hazard Vaulted',
    accentHex: '#10b981',
    accentNum: 0x10b981,
  },
  'near-miss': {
    title: 'NEAR MISS',
    subtitle: 'Close Pass',
    accentHex: '#f43f5e',
    accentNum: 0xf43f5e,
  },
  backflip: {
    title: 'BOARD FLIP',
    subtitle: 'Aerial Trick',
    accentHex: '#a855f7',
    accentNum: 0xa855f7,
  },
  'perfect-landing': {
    title: 'PERFECT LANDING',
    subtitle: 'Clean Touchdown',
    accentHex: '#34d399',
    accentNum: 0x34d399,
  },
  'drift-turbo': {
    title: 'DRIFT TURBO',
    subtitle: 'Power Slide',
    accentHex: '#fb923c',
    accentNum: 0xfb923c,
  },
  'ramp-launch': {
    title: 'BIG AIR',
    subtitle: 'Hill Launch',
    accentHex: '#facc15',
    accentNum: 0xfacc15,
  },
  'low-skim': {
    title: 'LOW FLIGHT',
    subtitle: 'Terrain Skim',
    accentHex: '#22d3ee',
    accentNum: 0x22d3ee,
  },
  'drone-charge': {
    title: 'INDUCTIVE CHARGE',
    subtitle: 'Power Link',
    accentHex: '#34d399',
    accentNum: 0x34d399,
  },
  'delivery-drop': {
    title: 'DROP COMPLETE',
    subtitle: 'Courier Bonus',
    accentHex: '#fbbf24',
    accentNum: 0xfbbf24,
  },
  'perfect-morph': {
    title: 'PERFECT MORPH',
    subtitle: 'Timing Bonus',
    accentHex: '#f59e0b',
    accentNum: 0xf59e0b,
  },
  'great-morph': {
    title: 'GREAT MORPH',
    subtitle: 'Timing Bonus',
    accentHex: '#38bdf8',
    accentNum: 0x38bdf8,
  },
};

export interface SkillPointEvent {
  id: number;
  source: SkillPointSource;
  amount: number;
  title: string;
  subtitle: string;
  accentHex: string;
  totalSp: number;
  timer: number;
  maxTimer: number;
}

export const MORPH_RATING_SPECS: Readonly<
  Record<
    MorphTimingRating,
    {
      label: string;
      momentumMult: number;
      minLaunchSpeed: number;
      flowGain: number;
      /** Morphing strictly spends MORPH_SKILL_COST (never self-refunding / unlimited). */
      spReward: number;
      /** Duration (seconds) of sluggish speed drag after a mistimed / sloppy morph. */
      postMorphPenaltySec: number;
      /** Speed multiplier floor during the sloppy post-morph drag penalty. */
      postMorphSpeedScale: number;
      accentHex: string;
    }
  >
> = {
  perfect: {
    label: 'PERFECT TIMING',
    momentumMult: 1.56,
    minLaunchSpeed: 36,
    flowGain: 32,
    spReward: 0,
    postMorphPenaltySec: 0,
    postMorphSpeedScale: 1.0,
    accentHex: '#f59e0b',
  },
  great: {
    label: 'GREAT TIMING',
    momentumMult: 1.24,
    minLaunchSpeed: 26,
    flowGain: 14,
    spReward: 0,
    postMorphPenaltySec: 0,
    postMorphSpeedScale: 1.0,
    accentHex: '#0ea5e9',
  },
  clean: {
    label: 'SLOPPY MORPH',
    momentumMult: 0.8,
    minLaunchSpeed: 15,
    flowGain: 0,
    spReward: 0,
    postMorphPenaltySec: 1.6,
    postMorphSpeedScale: 0.82,
    accentHex: '#ef5b47',
  },
  auto: {
    label: 'LATE MORPH',
    momentumMult: 0.82,
    minLaunchSpeed: 16,
    flowGain: 0,
    spReward: 0,
    postMorphPenaltySec: 1.4,
    postMorphSpeedScale: 0.85,
    accentHex: '#ef5b47',
  },
};

export interface DeliveryMorphState {
  skillPoints: number;
  currentContext: MorphSurfaceContext;
  /** How long the player has remained in the current context. */
  contextTimeSec: number;
  /** Prevents re-opening the first-seconds timing bonus window in the exact same terrain visit. */
  consumedCurrentContext: boolean;
  windowActive: boolean;
  windowTerrain: MorphTerrain | null;
  windowTargetVehicle: CourierVehicleId | null;
  windowElapsedSec: number;
  windowDurationSec: number;
  morphCooldownSec: number;
  /** Brief debounce so flickering road/offroad curb edges feel rock-solid. */
  pendingContext: MorphSurfaceContext;
  pendingContextTimer: number;
  lastRating: MorphTimingRating | null;
  lastRatingTimer: number;
  /** Consecutive PERFECT timing morphs chained across terrain transitions! */
  perfectStreak: number;
  lastSkillLabel: string;
  lastSkillTimer: number;
  feedbackHint: string;
  feedbackHintTimer: number;
  totalMorphCount: number;
  /** Count of accurate (PERFECT or GREAT) morphs executed during this run. */
  timedMorphCount: number;
  /** Remaining seconds of sluggish post-morph drag from a sloppy/missed timing morph. */
  postMorphPenaltyTimer: number;
  /** Initial duration of active sloppy post-morph drag (for smooth recovery ramp). */
  postMorphPenaltyDuration: number;
  /** Speed multiplier floor during sloppy post-morph drag (0.64..1.0). */
  postMorphPenaltyScale: number;
  /** Short-lived feed of recent Skill Point awards for crisp HUD popups across all modes. */
  recentSkillEvents: SkillPointEvent[];
  nextSkillEventId: number;
  /** 0..1 flash pulse on the SP gauge whenever SP is earned (decays over ~0.55s). */
  spGainPulse: number;
  /** Latest SP delta (+amount on earn, -60 on morph spend). */
  lastSpDelta: number;
}

export function createInitialDeliveryMorphState(
  startingSp = MORPH_STARTING_SP,
): DeliveryMorphState {
  return {
    skillPoints: Math.max(0, Math.min(MORPH_MAX_SP, startingSp)),
    currentContext: 'road',
    contextTimeSec: 0,
    consumedCurrentContext: false,
    windowActive: false,
    windowTerrain: null,
    windowTargetVehicle: null,
    windowElapsedSec: 0,
    windowDurationSec: MORPH_WINDOW_DURATION_SEC,
    morphCooldownSec: 0,
    pendingContext: 'road',
    pendingContextTimer: 0,
    lastRating: null,
    lastRatingTimer: 0,
    perfectStreak: 0,
    lastSkillLabel: '',
    lastSkillTimer: 0,
    feedbackHint: '',
    feedbackHintTimer: 0,
    totalMorphCount: 0,
    timedMorphCount: 0,
    postMorphPenaltyTimer: 0,
    postMorphPenaltyDuration: 0,
    postMorphPenaltyScale: 1.0,
    recentSkillEvents: [],
    nextSkillEventId: 1,
    spGainPulse: 0,
    lastSpDelta: 0,
  };
}

/**
 * Returns the live speed multiplier from a sloppy/missed morph timing penalty.
 * Smoothly ramps back from `postMorphPenaltyScale` (~0.64x) to 1.0x as the recovery timer expires.
 */
export function getPostMorphSpeedMultiplier(
  state: Pick<
    DeliveryMorphState,
    'postMorphPenaltyTimer' | 'postMorphPenaltyDuration' | 'postMorphPenaltyScale'
  >,
): number {
  if (state.postMorphPenaltyTimer <= 0 || state.postMorphPenaltyDuration <= 0) {
    return 1.0;
  }
  const fracRemaining = Math.max(
    0,
    Math.min(1, state.postMorphPenaltyTimer / state.postMorphPenaltyDuration),
  );
  return 1.0 - (1.0 - state.postMorphPenaltyScale) * fracRemaining;
}

export function awardSkillPoints(
  state: DeliveryMorphState,
  source: SkillPointSource,
  customLabel?: string,
  customSubtitle?: string,
): number {
  const amount = SKILL_POINT_REWARDS[source] ?? 10;
  const before = state.skillPoints;
  state.skillPoints = Math.min(MORPH_MAX_SP, state.skillPoints + amount);
  const gained = state.skillPoints - before;
  const meta = SKILL_POINT_DISPLAY_META[source];
  state.lastSkillLabel = customLabel ?? `+${amount} SP ${meta.title}`;
  state.lastSkillTimer = 1.95;

  if (amount > 0) {
    state.spGainPulse = 1.0;
    state.lastSpDelta = amount;
    const eventDuration = 2.15;
    const cleanTitle = customLabel
      ? customLabel.replace(/^\+\d+\s*SP\s*/i, '').trim().toUpperCase() || meta.title
      : meta.title;
    state.recentSkillEvents.unshift({
      id: state.nextSkillEventId++,
      source,
      amount,
      title: cleanTitle,
      subtitle: customSubtitle ?? (gained < amount ? 'SP MAXED' : meta.subtitle),
      accentHex: meta.accentHex,
      totalSp: Math.round(state.skillPoints),
      timer: eventDuration,
      maxTimer: eventDuration,
    });
    if (state.recentSkillEvents.length > 4) {
      state.recentSkillEvents.length = 4;
    }
  }
  return gained;
}

/**
 * Ticks Skill Point HUD popup timers & gauge surge pulse.
 * Call in ALL playable modes (Free Roam, Journey, and Delivery) so SP visual feedback always animates cleanly.
 * Returns true if any active popup/pulse changed state.
 */
export function tickSkillPointFeedback(state: DeliveryMorphState, dt: number): boolean {
  let changed = false;
  if (state.spGainPulse > 0) {
    state.spGainPulse = Math.max(0, state.spGainPulse - dt * 2.1);
    changed = true;
  }
  if (state.lastSkillTimer > 0) {
    state.lastSkillTimer = Math.max(0, state.lastSkillTimer - dt);
    if (state.lastSkillTimer === 0) state.lastSkillLabel = '';
    changed = true;
  }
  if (state.recentSkillEvents.length > 0) {
    for (let i = state.recentSkillEvents.length - 1; i >= 0; i -= 1) {
      state.recentSkillEvents[i].timer -= dt;
      if (state.recentSkillEvents[i].timer <= 0) {
        state.recentSkillEvents.splice(i, 1);
      }
    }
    changed = true;
  }
  return changed;
}

export function setMorphFeedbackHint(
  state: DeliveryMorphState,
  message: string,
  durationSec = 1.9,
): void {
  state.feedbackHint = message;
  state.feedbackHintTimer = durationSec;
}

export function canAffordMorph(state: Pick<DeliveryMorphState, 'skillPoints'>): boolean {
  return state.skillPoints >= MORPH_SKILL_COST;
}

export function evaluateMorphTimingRating(windowElapsedSec: number): MorphTimingRating {
  if (windowElapsedSec <= MORPH_PERFECT_CUTOFF_SEC) return 'perfect';
  if (windowElapsedSec <= MORPH_GREAT_CUTOFF_SEC) return 'great';
  return 'clean';
}

export function detectMorphSurfaceContext(params: {
  inWater: boolean;
  isAirborne: boolean;
  aglMeters: number;
  /** Real terrain road flag under (x, z) — MUST come from raw road sample, NOT hardcoded true for aerial craft! */
  onRoad: boolean;
  isAerialVehicle: boolean;
  isSwimming?: boolean;
}): MorphSurfaceContext {
  if (params.inWater || params.isSwimming) return 'water';
  // Ground vehicles launching off hills/ramps/jumps (> 0.72m AGL or explicit jump) enter 'air' context.
  if (!params.isAerialVehicle && (params.isAirborne || params.aglMeters >= 0.72)) {
    return 'air';
  }
  // Aerial vehicles swooping low (<= 12m AGL) detect road vs offroad below so they can morph cleanly to ground!
  if (params.isAerialVehicle) {
    if (params.aglMeters <= 12.0) {
      return params.onRoad ? 'road' : 'offroad';
    }
    return 'air';
  }
  return params.onRoad ? 'road' : 'offroad';
}

/**
 * Returns the morph target vehicle & terrain available right now for manual Tab morphing:
 *  - Inside the first-seconds timing window: uses `windowTerrain` & `windowTargetVehicle`
 *  - After the timing window closes: STILL returns the current terrain's assigned vehicle
 *    as long as it differs from `currentVehicleId` and cooldown is clear!
 */
export function getAvailableMorphTarget(
  state: DeliveryMorphState,
  currentVehicleId: CourierVehicleId,
  settings: CourierSettings,
): {
  terrain: MorphTerrain;
  targetVehicle: CourierVehicleId;
  inTimingWindow: boolean;
} | null {
  if (!settings.morphEnabled) return null;
  if (
    state.windowActive &&
    state.windowTerrain &&
    state.windowTargetVehicle &&
    state.windowTargetVehicle !== currentVehicleId
  ) {
    return {
      terrain: state.windowTerrain,
      targetVehicle: state.windowTargetVehicle,
      inTimingWindow: true,
    };
  }
  if (state.morphCooldownSec > 0) return null;
  const ctxTarget = getMorphTargetForTerrain(settings, state.currentContext);
  if (ctxTarget !== currentVehicleId) {
    return {
      terrain: state.currentContext,
      targetVehicle: ctxTarget,
      inTimingWindow: false,
    };
  }
  return null;
}

export interface StepMorphContextInput {
  dt: number;
  surfaceContext: MorphSurfaceContext;
  currentVehicleId: CourierVehicleId;
  settings: CourierSettings;
  currentSpeedMps?: number;
  allowAutoMorph?: boolean;
}

export function syncMorphStateWithSettings(
  state: DeliveryMorphState,
  currentVehicleId: CourierVehicleId,
  settings: CourierSettings,
): void {
  if (!settings.morphEnabled) {
    state.windowActive = false;
    state.windowTerrain = null;
    state.windowTargetVehicle = null;
    state.windowElapsedSec = 0;
    return;
  }
  if (state.windowActive && state.windowTerrain) {
    const nextTarget = getMorphTargetForTerrain(settings, state.windowTerrain);
    if (nextTarget === currentVehicleId) {
      state.windowActive = false;
      state.windowTerrain = null;
      state.windowTargetVehicle = null;
      state.windowElapsedSec = 0;
    } else {
      state.windowTargetVehicle = nextTarget;
    }
  } else {
    state.consumedCurrentContext = false;
    state.contextTimeSec = 0;
  }
}

export interface TriggerMorphResult {
  triggered: boolean;
  autoTriggered: boolean;
  failReason?: 'no_sp' | 'no_window';
  targetVehicle: CourierVehicleId | null;
  terrain: MorphTerrain | null;
  rating: MorphTimingRating | null;
  label: string;
  momentumSpeed: number;
  flowGain: number;
  spReward: number;
  perfectStreak: number;
  accentHex: string;
  spRemaining: number;
}

function buildMorphCommitResult(
  state: DeliveryMorphState,
  targetVehicle: CourierVehicleId,
  terrain: MorphTerrain,
  rating: MorphTimingRating,
  currentSpeedMps: number,
): TriggerMorphResult {
  const spec = MORPH_RATING_SPECS[rating];

  if (rating === 'perfect') {
    state.perfectStreak += 1;
    state.timedMorphCount += 1;
  } else if (rating === 'great') {
    state.perfectStreak = 0;
    state.timedMorphCount += 1;
  } else {
    state.perfectStreak = 0;
  }

  // Apply sluggish recovery penalty on sloppy/missed timing; clear it immediately on crisp timing!
  state.postMorphPenaltyTimer = spec.postMorphPenaltySec;
  state.postMorphPenaltyDuration = spec.postMorphPenaltySec;
  state.postMorphPenaltyScale = spec.postMorphSpeedScale;

  // Chaining consecutive PERFECT morphs rewards escalating Momentum & Flow!
  const streakBonusMult =
    rating === 'perfect' ? Math.min(0.16, Math.max(0, state.perfectStreak - 1) * 0.04) : 0;
  const streakFlowBonus =
    rating === 'perfect' ? Math.min(15, Math.max(0, state.perfectStreak - 1) * 5) : 0;

  // Spend Trick/Skill Points to perform the Morph!
  state.skillPoints = Math.max(0, state.skillPoints - MORPH_SKILL_COST);
  state.lastSpDelta = -MORPH_SKILL_COST;
  if (spec.spReward > 0) {
    state.skillPoints = Math.min(MORPH_MAX_SP, state.skillPoints + spec.spReward);
    state.lastSkillLabel =
      rating === 'perfect' && state.perfectStreak >= 2
        ? `-${MORPH_SKILL_COST - spec.spReward} SP · ×${state.perfectStreak} PERFECT`
        : `-${MORPH_SKILL_COST - spec.spReward} SP ${rating === 'perfect' ? 'Perfect Rebate' : 'Great Rebate'}`;
    state.lastSkillTimer = 2.0;
  } else {
    state.lastSkillLabel = `-${MORPH_SKILL_COST} SP Morph`;
    state.lastSkillTimer = 1.6;
  }

  state.windowActive = false;
  state.windowTerrain = null;
  state.windowTargetVehicle = null;
  state.windowElapsedSec = 0;
  state.consumedCurrentContext = true;
  state.morphCooldownSec = MORPH_COOLDOWN_SEC;
  state.lastRating = rating;
  state.lastRatingTimer = 2.8;
  state.feedbackHint = '';
  state.feedbackHintTimer = 0;
  state.totalMorphCount += 1;

  const isSloppy = rating === 'clean' || rating === 'auto';
  const baseSpeed = isSloppy ? Math.max(15, currentSpeedMps) : Math.max(18, currentSpeedMps);
  const momentumSpeed = isSloppy
    ? Math.min(20.0, Math.max(spec.minLaunchSpeed, baseSpeed * spec.momentumMult))
    : Math.max(spec.minLaunchSpeed, baseSpeed * (spec.momentumMult + streakBonusMult));
  const flowGain = spec.flowGain + streakFlowBonus;
  const label =
    rating === 'perfect' && state.perfectStreak >= 2
      ? `PERFECT TIMING ×${state.perfectStreak}`
      : spec.label;

  return {
    triggered: true,
    autoTriggered: false,
    targetVehicle,
    terrain,
    rating,
    label,
    momentumSpeed,
    flowGain,
    spReward: spec.spReward,
    perfectStreak: state.perfectStreak,
    accentHex: spec.accentHex,
    spRemaining: state.skillPoints,
  };
}

export function stepDeliveryMorphState(
  state: DeliveryMorphState,
  input: StepMorphContextInput,
): {
  windowJustOpened: boolean;
  windowChanged: boolean;
  autoMorphResult: TriggerMorphResult | null;
} {
  const { dt, surfaceContext, currentVehicleId, settings } = input;
  let windowJustOpened = false;
  let windowChanged = false;

  if (state.morphCooldownSec > 0) {
    state.morphCooldownSec = Math.max(0, state.morphCooldownSec - dt);
  }
  if (state.postMorphPenaltyTimer > 0) {
    state.postMorphPenaltyTimer = Math.max(0, state.postMorphPenaltyTimer - dt);
    if (state.postMorphPenaltyTimer === 0) {
      state.postMorphPenaltyDuration = 0;
      state.postMorphPenaltyScale = 1.0;
    }
  }
  if (state.lastRatingTimer > 0) {
    state.lastRatingTimer = Math.max(0, state.lastRatingTimer - dt);
    if (state.lastRatingTimer === 0) state.lastRating = null;
  }
  tickSkillPointFeedback(state, dt);
  if (state.feedbackHintTimer > 0) {
    state.feedbackHintTimer = Math.max(0, state.feedbackHintTimer - dt);
    if (state.feedbackHintTimer === 0) state.feedbackHint = '';
  }

  if (!settings.morphEnabled) {
    if (state.windowActive) windowChanged = true;
    state.windowActive = false;
    state.windowTerrain = null;
    state.windowTargetVehicle = null;
    state.windowElapsedSec = 0;
    state.currentContext = surfaceContext;
    return { windowJustOpened: false, windowChanged, autoMorphResult: null };
  }

  // Instant entry for air/water; snappy 0.04s debounce for road/off-road curb flicker
  const requiredDebounce =
    surfaceContext === 'air' || surfaceContext === 'water' ? 0.0 : 0.04;

  const canAfford = canAffordMorph(state);
  const openFreshWindow = (terrain: MorphTerrain, target: CourierVehicleId) => {
    state.windowActive = true;
    state.windowTerrain = terrain;
    state.windowTargetVehicle = target;
    state.windowElapsedSec = 0;
    state.windowDurationSec = MORPH_WINDOW_DURATION_SEC;
    windowJustOpened = true;
    windowChanged = true;
  };

  if (surfaceContext !== state.currentContext) {
    if (state.pendingContext !== surfaceContext) {
      state.pendingContext = surfaceContext;
      state.pendingContextTimer = 0;
    }
    state.pendingContextTimer += dt;
    if (state.pendingContextTimer >= requiredDebounce) {
      state.currentContext = surfaceContext;
      state.contextTimeSec = 0;
      state.consumedCurrentContext = false;
      state.pendingContextTimer = 0;
      windowChanged = true;

      // Always clear any stale window from the previous terrain so it never bleeds over
      if (state.windowActive && state.windowTerrain !== surfaceContext) {
        state.windowActive = false;
        state.windowTerrain = null;
        state.windowTargetVehicle = null;
        state.windowElapsedSec = 0;
      }

      // Only open & start counting down the timing window once the player actually has enough SP!
      if (canAfford && state.morphCooldownSec <= 0) {
        const target = getMorphTargetForTerrain(settings, surfaceContext);
        if (target !== currentVehicleId) {
          openFreshWindow(surfaceContext, target);
        }
      }
    }
  } else {
    state.contextTimeSec += dt;
    state.pendingContext = surfaceContext;
    state.pendingContextTimer = 0;

    // Open a fresh timing window the moment cooldown finishes OR the player earns enough SP
    // while in a mismatched terrain (never permanently locked to late before they could even morph!).
    if (
      canAfford &&
      !state.windowActive &&
      !state.consumedCurrentContext &&
      state.morphCooldownSec <= 0
    ) {
      const target = getMorphTargetForTerrain(settings, surfaceContext);
      if (target !== currentVehicleId) {
        openFreshWindow(surfaceContext, target);
      }
    }
  }

  // Tick active first-seconds timing window (NO auto-morph when timer expires — manual Tab only!)
  if (state.windowActive) {
    const expectedTarget = getMorphTargetForTerrain(settings, state.currentContext);
    const targetStillValid =
      canAfford &&
      state.windowTargetVehicle !== null &&
      state.windowTerrain === state.currentContext &&
      state.windowTargetVehicle === expectedTarget &&
      state.windowTargetVehicle !== currentVehicleId;

    if (!targetStillValid) {
      state.windowActive = false;
      state.windowTerrain = null;
      state.windowTargetVehicle = null;
      state.windowElapsedSec = 0;
      windowChanged = true;
    } else {
      state.windowElapsedSec += dt;
      if (state.windowElapsedSec >= state.windowDurationSec) {
        state.windowActive = false;
        state.windowTerrain = null;
        state.windowTargetVehicle = null;
        state.windowElapsedSec = 0;
        state.consumedCurrentContext = true;
        windowChanged = true;
      }
    }
  }

  return { windowJustOpened, windowChanged, autoMorphResult: null };
}

/**
 * Re-arms the timing window when arriving at a new route leg / completing a stop,
 * so the player is never stuck in a stale post-window state across deliveries.
 */
export function rearmMorphWindowForNewStop(state: DeliveryMorphState): void {
  state.consumedCurrentContext = false;
}

/**
 * Manually triggers the Origami Context Morph (Tab / C / Click).
 * Works BOTH inside the first-seconds timing window (for PERFECT / GREAT / CLEAN bonus)
 * AND anytime afterward while in a terrain mapped to a different vehicle!
 * Strictly requires >= MORPH_SKILL_COST (30 SP) earned from tricks/skills.
 */
export function triggerContextMorph(
  state: DeliveryMorphState,
  currentSpeedMps: number,
  currentVehicleId?: CourierVehicleId,
  settings?: CourierSettings,
): TriggerMorphResult {
  let targetVehicle: CourierVehicleId | null = null;
  let terrain: MorphTerrain | null = null;
  let inTimingWindow = false;

  if (state.windowActive && state.windowTargetVehicle && state.windowTerrain) {
    targetVehicle = state.windowTargetVehicle;
    terrain = state.windowTerrain;
    inTimingWindow = true;
  } else if (currentVehicleId && settings) {
    const avail = getAvailableMorphTarget(state, currentVehicleId, settings);
    if (avail) {
      targetVehicle = avail.targetVehicle;
      terrain = avail.terrain;
      inTimingWindow = avail.inTimingWindow;
    }
  }

  if (!targetVehicle || !terrain) {
    return {
      triggered: false,
      autoTriggered: false,
      failReason: 'no_window',
      targetVehicle: null,
      terrain: null,
      rating: null,
      label: '',
      momentumSpeed: currentSpeedMps,
      flowGain: 0,
      spReward: 0,
      perfectStreak: state.perfectStreak,
      accentHex: '#0ea5e9',
      spRemaining: state.skillPoints,
    };
  }

  if (!canAffordMorph(state)) {
    const missing = Math.ceil(MORPH_SKILL_COST - state.skillPoints);
    setMorphFeedbackHint(state, `Need ${missing} more SP (High Speed · Wheelie · Drift · Flip)`, 1.9);
    return {
      triggered: false,
      autoTriggered: false,
      failReason: 'no_sp',
      targetVehicle,
      terrain,
      rating: null,
      label: '',
      momentumSpeed: currentSpeedMps,
      flowGain: 0,
      spReward: 0,
      perfectStreak: state.perfectStreak,
      accentHex: '#94a3b8',
      spRemaining: state.skillPoints,
    };
  }

  const rating: MorphTimingRating = inTimingWindow
    ? evaluateMorphTimingRating(state.windowElapsedSec)
    : 'clean';
  return buildMorphCommitResult(
    state,
    targetVehicle,
    terrain,
    rating,
    currentSpeedMps,
  );
}
