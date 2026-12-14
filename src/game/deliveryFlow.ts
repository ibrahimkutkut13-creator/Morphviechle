// ---------------------------------------------------------------------------
// Skyline Courier — Pure Clean-Streak Flow System (Task 7)
// Continuous clean driving/flying builds momentum through 4 Flow Tiers,
// increasing top speed, steering sharpness, dynamic camera FOV, and stylized
// radial speed-lines. Hard impacts cleanly reset Flow to base speed with
// zero permadeath.
// ---------------------------------------------------------------------------

import type { CourierVehicleId } from './deliveryMode';

export type FlowTier = 0 | 1 | 2 | 3 | 4;

export interface FlowTierSpec {
  readonly tier: FlowTier;
  readonly name: string;
  readonly shortLabel: string;
  readonly minMeter: number;
  readonly speedMultiplier: number;
  readonly handlingMultiplier: number;
  readonly fovBonusDeg: number;
  readonly speedlineIntensity: number;
  readonly colorHex: string;
  readonly colorNum: number;
}

export const FLOW_TIER_SPECS: readonly FlowTierSpec[] = [
  {
    tier: 0,
    name: 'Cruising',
    shortLabel: 'BASE',
    minMeter: 0,
    speedMultiplier: 1.0,
    handlingMultiplier: 1.0,
    fovBonusDeg: 0,
    speedlineIntensity: 0,
    colorHex: '#5b768f',
    colorNum: 0x5b768f,
  },
  {
    tier: 1,
    name: 'Rhythm',
    shortLabel: 'T1 · RHYTHM',
    minMeter: 25,
    speedMultiplier: 1.07,
    handlingMultiplier: 1.06,
    fovBonusDeg: 2.5,
    speedlineIntensity: 0.28,
    colorHex: '#0ea5c6',
    colorNum: 0x0ea5c6,
  },
  {
    tier: 2,
    name: 'Surge',
    shortLabel: 'T2 · SURGE',
    minMeter: 50,
    speedMultiplier: 1.14,
    handlingMultiplier: 1.12,
    fovBonusDeg: 5.0,
    speedlineIntensity: 0.56,
    colorHex: '#10a37f',
    colorNum: 0x10a37f,
  },
  {
    tier: 3,
    name: 'Momentum',
    shortLabel: 'T3 · MOMENTUM',
    minMeter: 75,
    speedMultiplier: 1.21,
    handlingMultiplier: 1.18,
    fovBonusDeg: 7.5,
    speedlineIntensity: 0.82,
    colorHex: '#d98a14',
    colorNum: 0xd98a14,
  },
  {
    tier: 4,
    name: 'Zen Overdrive',
    shortLabel: 'T4 · ZEN FLOW',
    minMeter: 95,
    speedMultiplier: 1.28,
    handlingMultiplier: 1.24,
    fovBonusDeg: 10.0,
    speedlineIntensity: 1.0,
    colorHex: '#e04f82',
    colorNum: 0xe04f82,
  },
] as const;

export interface DeliveryFlowState {
  /** Continuous momentum progress in [0, 100]. */
  meter: number;
  /** Active discrete Flow Tier in [0..4]. */
  tier: FlowTier;
  /** Seconds elapsed since the last hard impact or reset. */
  cleanStreakSec: number;
  /** Peak continuous clean streak achieved during this run. */
  longestCleanStreakSec: number;
  /** Highest Flow Tier reached during this run. */
  peakTier: FlowTier;
  /** Cumulative seconds spent at Flow Tier 2 or higher. */
  timeInHighFlowSec: number;
  /** Number of times Flow was reset by an impact. */
  flowBreaks: number;
  /** Countdown for brief celebratory flash after tiering up. */
  tierUpFlashTimer: number;
  /** Countdown for brief non-lethal Flow Reset notice. */
  resetNoticeTimer: number;
  /** Last skill burst label for subtle UI flavor. */
  lastBurstLabel: string;
  lastBurstTimer: number;
}

export interface FlowModifiers {
  readonly tier: FlowTier;
  readonly spec: FlowTierSpec;
  readonly speedMultiplier: number;
  readonly handlingMultiplier: number;
  readonly fovBonusDeg: number;
  readonly speedlineIntensity: number;
  readonly speedBonusPct: number;
}

export interface StepDeliveryFlowInput {
  readonly dt: number;
  readonly speedMps: number;
  readonly vehicleId: CourierVehicleId;
  readonly onRoad: boolean;
  readonly inDropZone: boolean;
  readonly lowAltitudeSkim: boolean;
  readonly droneCharging: boolean;
  readonly wheelieOrDriftActive: boolean;
  readonly apexOverdriveActive: boolean;
}

export interface StepDeliveryFlowResult {
  readonly tieredUp: boolean;
  readonly newTier: FlowTier;
  readonly modifiers: FlowModifiers;
}

export function getFlowTierForMeter(meter: number): FlowTier {
  const m = Math.max(0, Math.min(100, meter));
  if (m >= 95) return 4;
  if (m >= 75) return 3;
  if (m >= 50) return 2;
  if (m >= 25) return 1;
  return 0;
}

export function getFlowTierSpec(tier: FlowTier): FlowTierSpec {
  return FLOW_TIER_SPECS[tier] ?? FLOW_TIER_SPECS[0];
}

export function createInitialDeliveryFlowState(): DeliveryFlowState {
  return {
    meter: 0,
    tier: 0,
    cleanStreakSec: 0,
    longestCleanStreakSec: 0,
    peakTier: 0,
    timeInHighFlowSec: 0,
    flowBreaks: 0,
    tierUpFlashTimer: 0,
    resetNoticeTimer: 0,
    lastBurstLabel: '',
    lastBurstTimer: 0,
  };
}

/**
 * Computes smooth interpolated physics & visual modifiers from current Flow state.
 * Smooth interpolation avoids sudden jerky speed jumps while preserving crisp tier feel.
 */
export function computeFlowModifiers(state: DeliveryFlowState): FlowModifiers {
  const m = Math.max(0, Math.min(100, state.meter));
  const tier = getFlowTierForMeter(m);
  const spec = getFlowTierSpec(tier);

  // Smooth curve that hits exact tier targets at tier thresholds
  const t = m / 100;
  const speedMultiplier = 1 + t * 0.28;
  const handlingMultiplier = 1 + t * 0.24;
  const fovBonusDeg = t * 10.0;
  const speedlineIntensity =
    m < 20 ? 0 : Math.min(1, ((m - 20) / 76) ** 1.12);

  return {
    tier,
    spec,
    speedMultiplier,
    handlingMultiplier,
    fovBonusDeg,
    speedlineIntensity,
    speedBonusPct: Math.round((speedMultiplier - 1) * 100),
  };
}

/**
 * Advances Clean-Streak Flow each frame based on clean movement and vehicle synergy.
 */
export function stepDeliveryFlow(
  state: DeliveryFlowState,
  input: StepDeliveryFlowInput,
): StepDeliveryFlowResult {
  const dt = Math.max(0, Math.min(0.1, input.dt));
  const prevTier = state.tier;

  if (state.tierUpFlashTimer > 0) {
    state.tierUpFlashTimer = Math.max(0, state.tierUpFlashTimer - dt);
  }
  if (state.resetNoticeTimer > 0) {
    state.resetNoticeTimer = Math.max(0, state.resetNoticeTimer - dt);
  }
  if (state.lastBurstTimer > 0) {
    state.lastBurstTimer = Math.max(0, state.lastBurstTimer - dt);
  }

  const minCruiseSpeed = input.vehicleId === 'drone' ? 4.5 : 6.0;
  const isMovingCleanly = input.speedMps >= minCruiseSpeed;

  if (isMovingCleanly) {
    state.cleanStreakSec += dt;
    if (state.cleanStreakSec > state.longestCleanStreakSec) {
      state.longestCleanStreakSec = state.cleanStreakSec;
    }

    // Base fill rate (~4.4%/sec -> Tier 1 in ~5.6s, Tier 4 in ~21s of pure clean driving)
    let fillRate = 4.4;

    // Speed bonus rewards carrying real momentum
    const speedFactor = Math.min(1.45, Math.max(0.7, input.speedMps / 22));
    fillRate *= speedFactor;

    // Vehicle-specific synergy bonuses
    if (input.onRoad && (input.vehicleId === 'car' || input.vehicleId === 'motorcycle')) {
      fillRate *= 1.18;
    }
    if (
      input.lowAltitudeSkim &&
      (input.vehicleId === 'plane' ||
        input.vehicleId === 'classic-plane' ||
        input.vehicleId === 'watercraft' ||
        input.vehicleId === 'bird')
    ) {
      fillRate *= 1.32;
    }
    if (input.droneCharging && input.vehicleId === 'drone') {
      fillRate *= 1.25;
    }
    if (input.wheelieOrDriftActive) {
      fillRate *= 1.2;
    }
    if (input.apexOverdriveActive) {
      fillRate *= 1.5;
    }

    state.meter = Math.min(100, state.meter + fillRate * dt);
  } else if (!input.inDropZone) {
    // Gentle bleed only when idling/stalled outside a cottage drop bay
    state.meter = Math.max(0, state.meter - 4.5 * dt);
  }

  const nextTier = getFlowTierForMeter(state.meter);
  const tieredUp = nextTier > prevTier;
  state.tier = nextTier;

  if (nextTier > state.peakTier) {
    state.peakTier = nextTier;
  }
  if (nextTier >= 2) {
    state.timeInHighFlowSec += dt;
  }
  if (tieredUp) {
    state.tierUpFlashTimer = 1.65;
  }

  return {
    tieredUp,
    newTier: nextTier,
    modifiers: computeFlowModifiers(state),
  };
}

/**
 * Grants an instant Flow burst for skillful moves (Perfect Landing, Drift Boost,
 * Motorcycle Near-Miss, Sky Fuel scoop, or Stop hand-off).
 */
export function addFlowBurst(
  state: DeliveryFlowState,
  amount: number,
  label?: string,
): { readonly tieredUp: boolean; readonly newTier: FlowTier } {
  if (amount <= 0) {
    return { tieredUp: false, newTier: state.tier };
  }
  const prevTier = state.tier;
  state.meter = Math.min(100, state.meter + amount);
  const nextTier = getFlowTierForMeter(state.meter);
  const tieredUp = nextTier > prevTier;
  state.tier = nextTier;
  if (nextTier > state.peakTier) {
    state.peakTier = nextTier;
  }
  if (tieredUp) {
    state.tierUpFlashTimer = 1.65;
  }
  if (label) {
    state.lastBurstLabel = label;
    state.lastBurstTimer = 1.4;
  }
  return { tieredUp, newTier: nextTier };
}

/**
 * Gently trims Flow when hitting a Bad Pickup hazard (EMP, Glitch, Ice, Smoke)
 * without unfairly zeroing a long streak unless you actually crash.
 */
export function trimFlowOnHazard(state: DeliveryFlowState, penalty = 18): void {
  state.meter = Math.max(0, state.meter - Math.max(0, penalty));
  state.tier = getFlowTierForMeter(state.meter);
}

/**
 * Non-lethal Flow Reset on hard impacts: resets momentum back to base speed
 * (meter = 0, tier = 0) without killing or failing the delivery run.
 */
export function resetFlowOnImpact(state: DeliveryFlowState): boolean {
  const hadFlow = state.meter >= 8 || state.tier > 0;
  state.meter = 0;
  state.tier = 0;
  state.cleanStreakSec = 0;
  state.tierUpFlashTimer = 0;
  if (hadFlow) {
    state.flowBreaks += 1;
    state.resetNoticeTimer = 1.8;
  }
  return hadFlow;
}

/**
 * Computes Cash Flow Bonus awarded on the Delivery Receipt for maintaining
 * high-tier Clean-Streak Flow during the run (rounded cleanly to $5 increments).
 */
export function computeFlowReceiptBonus(state: DeliveryFlowState): number {
  const tierComponent = state.peakTier * 20;
  const streakComponent = Math.min(90, state.longestCleanStreakSec * 2.2);
  const highFlowComponent = Math.min(80, state.timeInHighFlowSec * 2.6);
  const raw = tierComponent + streakComponent + highFlowComponent;
  if (raw < 10) return 0;
  return Math.min(200, Math.round(raw / 5) * 5);
}
