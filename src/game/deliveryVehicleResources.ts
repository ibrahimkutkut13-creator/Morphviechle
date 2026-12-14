import type { CourierVehicleId } from './deliveryMode';
import {
  refillPlaneFuel,
  type DroneBatteryState,
  type PlaneFuelState,
} from './deliveryAerialPhysics';

// ---------------------------------------------------------------------------
// Skyline Courier — Per-Vehicle Resource Mechanics (Pure Deterministic Logic)
// Prevents camping a single vehicle forever in Delivery Mode by giving EVERY
// vehicle its own authentic non-lethal energy/fuel system:
//   • Motorcycle / Car / Rally Car: Gas Tank (burns on throttle & boost;
//     0% = Coast Limp 0.46x speed & boost disabled until Fuel/Nitro or Pit Stop)
//   • Hoverboard: Mag-Cell Charge (burns while riding/boosting; recharges +18%
//     on Backflips/Perfect Landings + Nitro/Fuel; 0% = Low-Lev Glide 0.54x)
//   • Plane: Aviation Fuel (handled by PlaneFuelState; 0% = Reserve Glide 0.64x)
//   • Drone: Battery (handled by DroneBatteryState; 0% = Limp 0.52x, inductive charge)
//   • Spirit Bird: Spirit Stamina (independent from Plane fuel! Burns in air,
//     recovers +14%/s while swimming underwater; 0% = Fatigued Glide 0.60x)
//
// Morph Synergy:
//   Inactive vehicles parked in your Origami deck gently recover (+3.2%/s),
//   and completing any Delivery Stop refills +38% active / +22% reserve!
// ---------------------------------------------------------------------------

export type VehicleResourceKind = 'gas' | 'charge' | 'fuel' | 'battery' | 'stamina';

export interface VehicleResourceConfig {
  readonly kind: VehicleResourceKind;
  readonly baseDrainPerSec: number;
  readonly throttleDrainPerSec: number;
  readonly boostDrainPerSec: number;
  readonly depletedSpeedScale: number;
  readonly lowThreshold: number;
}

export const VEHICLE_RESOURCE_CONFIGS: Readonly<
  Record<CourierVehicleId, VehicleResourceConfig>
> = {
  motorcycle: {
    kind: 'gas',
    baseDrainPerSec: 0.45,
    throttleDrainPerSec: 2.35,
    boostDrainPerSec: 2.2,
    depletedSpeedScale: 0.68,
    lowThreshold: 22,
  },
  car: {
    kind: 'gas',
    baseDrainPerSec: 0.55,
    throttleDrainPerSec: 2.85,
    boostDrainPerSec: 2.6,
    depletedSpeedScale: 0.68,
    lowThreshold: 22,
  },
  rally: {
    kind: 'gas',
    baseDrainPerSec: 0.5,
    throttleDrainPerSec: 2.65,
    boostDrainPerSec: 2.4,
    depletedSpeedScale: 0.7,
    lowThreshold: 22,
  },
  hoverboard: {
    kind: 'charge',
    baseDrainPerSec: 0.6,
    throttleDrainPerSec: 2.4,
    boostDrainPerSec: 2.2,
    depletedSpeedScale: 0.72,
    lowThreshold: 22,
  },
  'classic-plane': {
    kind: 'fuel',
    baseDrainPerSec: 5.2,
    throttleDrainPerSec: 0,
    boostDrainPerSec: 3.8,
    depletedSpeedScale: 0.68,
    lowThreshold: 25,
  },
  plane: {
    kind: 'fuel',
    baseDrainPerSec: 5.4,
    throttleDrainPerSec: 0,
    boostDrainPerSec: 4.0,
    depletedSpeedScale: 0.68,
    lowThreshold: 25,
  },
  drone: {
    kind: 'battery',
    baseDrainPerSec: 6.2,
    throttleDrainPerSec: 0,
    boostDrainPerSec: 3.8,
    depletedSpeedScale: 0.66,
    lowThreshold: 25,
  },
  watercraft: {
    kind: 'charge',
    baseDrainPerSec: 1.5,
    throttleDrainPerSec: 1.4,
    boostDrainPerSec: 2.0,
    depletedSpeedScale: 0.74,
    lowThreshold: 22,
  },
  bird: {
    kind: 'stamina',
    baseDrainPerSec: 1.6,
    throttleDrainPerSec: 1.45,
    boostDrainPerSec: 2.1,
    depletedSpeedScale: 0.72,
    lowThreshold: 22,
  },
};

export const INACTIVE_VEHICLE_RECOVERY_PER_SEC = 3.2;
export const BIRD_UNDERWATER_RECOVERY_PER_SEC = 14.0;
export const WATERCRAFT_HYDRO_RECOVERY_PER_SEC = 16.0;
export const HOVERBOARD_TRICK_CHARGE_REWARD = 18.0;
export const STOP_ACTIVE_REFILL_AMOUNT = 38.0;
export const STOP_RESERVE_REFILL_AMOUNT = 22.0;

export interface DeliveryVehicleResourceBank {
  /** Independent 0..100 levels for ground craft + water vehicles. */
  levels: Record<'motorcycle' | 'car' | 'rally' | 'hoverboard' | 'watercraft' | 'bird', number>;
  /** Brief speed surge timer after scooping a Fuel/Gas canister on ground or water craft. */
  refuelSurgeTimer: number;
}

export interface ActiveVehicleResourceSnapshot {
  readonly kind: VehicleResourceKind;
  readonly level: number;
  readonly isLow: boolean;
  readonly isDepleted: boolean;
  readonly isRecovering: boolean;
  readonly speedMultiplier: number;
  readonly boostDisabled: boolean;
}

export function createInitialVehicleResourceBank(): DeliveryVehicleResourceBank {
  return {
    levels: {
      motorcycle: 100,
      car: 100,
      rally: 100,
      hoverboard: 100,
      watercraft: 100,
      bird: 100,
    },
    refuelSurgeTimer: 0,
  };
}

function clamp100(v: number): number {
  return Math.max(0, Math.min(100, v));
}

/**
 * Steps active vehicle Gas / Charge / Stamina drain AND gently recovers inactive
 * vehicles parked in the Origami deck so rotating crafts is always rewarded.
 * (Plane fuel and Drone battery continue to step via their dedicated aerial helpers,
 * while also receiving gentle passive recovery whenever they are NOT active!)
 */
export function stepVehicleResourceBank(
  bank: DeliveryVehicleResourceBank,
  params: {
    dt: number;
    activeVehicleId: CourierVehicleId;
    speedMps: number;
    throttleActive: boolean;
    isBoosting: boolean;
    isSwimming: boolean;
    efficiencyScale?: number;
    planeFuel?: PlaneFuelState;
    droneBattery?: DroneBatteryState;
  },
): ActiveVehicleResourceSnapshot {
  const {
    dt,
    activeVehicleId,
    speedMps,
    throttleActive,
    isBoosting,
    isSwimming,
    efficiencyScale = 1.0,
    planeFuel,
    droneBattery,
  } = params;

  const effDiv = Math.max(0.85, efficiencyScale);
  if (dt > 0) {
    bank.refuelSurgeTimer = Math.max(0, bank.refuelSurgeTimer - dt);

    // 1. Gently recover inactive vehicles parked in the morph deck
    const bankKeys: Array<keyof DeliveryVehicleResourceBank['levels']> = [
      'motorcycle',
      'car',
      'rally',
      'hoverboard',
      'watercraft',
      'bird',
    ];
    for (let i = 0; i < bankKeys.length; i += 1) {
      const k = bankKeys[i];
      if (k !== activeVehicleId && bank.levels[k] < 100) {
        bank.levels[k] = clamp100(bank.levels[k] + INACTIVE_VEHICLE_RECOVERY_PER_SEC * dt);
      }
    }
    const isFuelPlane = activeVehicleId === 'plane' || activeVehicleId === 'classic-plane';
    if (planeFuel && !isFuelPlane && planeFuel.fuel < 100) {
      planeFuel.fuel = clamp100(planeFuel.fuel + INACTIVE_VEHICLE_RECOVERY_PER_SEC * dt);
      planeFuel.isReserveGlide = planeFuel.fuel <= 0.5;
    }
    if (droneBattery && activeVehicleId !== 'drone' && droneBattery.battery < 100) {
      droneBattery.battery = clamp100(
        droneBattery.battery + INACTIVE_VEHICLE_RECOVERY_PER_SEC * dt,
      );
      droneBattery.isLimpMode = droneBattery.battery <= 0.5 && !droneBattery.isCharging;
    }

    // 2. Step active vehicle resource drain (for motorcycle, car, rally, hoverboard, watercraft, bird)
    if (!isFuelPlane && activeVehicleId !== 'drone') {
      const cfg = VEHICLE_RESOURCE_CONFIGS[activeVehicleId];
      if (activeVehicleId === 'bird' && isSwimming) {
        // Spirit Bird thrives underwater: swimming recovers Spirit Stamina swiftly!
        bank.levels.bird = clamp100(
          bank.levels.bird + BIRD_UNDERWATER_RECOVERY_PER_SEC * dt,
        );
      } else if (activeVehicleId === 'watercraft' && isSwimming) {
        // Aqua Hydro-Sub recharges its hydro-turbine cells swiftly in water!
        bank.levels.watercraft = clamp100(
          bank.levels.watercraft + WATERCRAFT_HYDRO_RECOVERY_PER_SEC * dt,
        );
      } else {
        const speedNorm = Math.min(1, Math.abs(speedMps) / 24);
        const movingFactor = throttleActive ? Math.max(0.55, speedNorm) : speedNorm * 0.45;
        const drain =
          (cfg.baseDrainPerSec +
            movingFactor * cfg.throttleDrainPerSec +
            (isBoosting ? cfg.boostDrainPerSec : 0)) /
          effDiv;
        // Only drain significantly when moving or flying (don't drain gas while parked idle at 0 km/h!)
        const activeDrain =
          activeVehicleId === 'bird' ||
          activeVehicleId === 'watercraft' ||
          throttleActive ||
          Math.abs(speedMps) > 1.2
            ? drain
            : cfg.baseDrainPerSec * 0.15;
        bank.levels[activeVehicleId] = clamp100(
          bank.levels[activeVehicleId] - activeDrain * dt,
        );
      }
    }
  }

  return getActiveVehicleResourceSnapshot(
    bank,
    activeVehicleId,
    isSwimming,
    planeFuel,
    droneBattery,
  );
}

/**
 * Computes the unified resource snapshot (kind, %, depleted/low status, speed multiplier)
 * for whichever vehicle is currently active.
 */
export function getActiveVehicleResourceSnapshot(
  bank: DeliveryVehicleResourceBank,
  activeVehicleId: CourierVehicleId,
  isSwimming = false,
  planeFuel?: PlaneFuelState,
  droneBattery?: DroneBatteryState,
): ActiveVehicleResourceSnapshot {
  const cfg = VEHICLE_RESOURCE_CONFIGS[activeVehicleId];

  const isFuelPlane = activeVehicleId === 'plane' || activeVehicleId === 'classic-plane';
  if (isFuelPlane && planeFuel) {
    const level = clamp100(planeFuel.fuel);
    const isDepleted = planeFuel.isReserveGlide || level <= 0.5;
    return {
      kind: 'fuel',
      level,
      isLow: !isDepleted && level < cfg.lowThreshold,
      isDepleted,
      isRecovering: planeFuel.refuelSurgeTimer > 0,
      speedMultiplier: planeFuel.fuelSpeedMultiplier,
      boostDisabled: isDepleted,
    };
  }

  if (activeVehicleId === 'drone' && droneBattery) {
    const level = clamp100(droneBattery.battery);
    const isDepleted = droneBattery.isLimpMode || (level <= 0.5 && !droneBattery.isCharging);
    return {
      kind: 'battery',
      level,
      isLow: !isDepleted && !droneBattery.isCharging && level < cfg.lowThreshold,
      isDepleted,
      isRecovering: droneBattery.isCharging,
      speedMultiplier: droneBattery.speedMultiplier,
      boostDisabled: isDepleted,
    };
  }

  const level =
    isFuelPlane
      ? 100
      : activeVehicleId === 'drone'
        ? 100
        : clamp100(bank.levels[activeVehicleId]);
  const isDepleted = level <= 0.5;
  const isRecovering =
    bank.refuelSurgeTimer > 0 ||
    ((activeVehicleId === 'bird' || activeVehicleId === 'watercraft') && isSwimming);
  const isLow = !isDepleted && !isRecovering && level < cfg.lowThreshold;

  let speedMultiplier = 1.0;
  if (isDepleted) {
    speedMultiplier = cfg.depletedSpeedScale;
  } else if (bank.refuelSurgeTimer > 0) {
    speedMultiplier = 1.12;
  } else if (isLow) {
    const frac = level / cfg.lowThreshold;
    speedMultiplier = 0.88 + frac * 0.12;
  }

  return {
    kind: cfg.kind,
    level,
    isLow,
    isDepleted,
    isRecovering,
    speedMultiplier,
    boostDisabled: isDepleted,
  };
}

/**
 * Refills the currently active vehicle's Gas / Charge / Fuel / Battery / Stamina
 * (called when scooping Fuel Canisters, Nitro Cells, or Hoverboard trick landings).
 */
export function refillVehicleResource(
  bank: DeliveryVehicleResourceBank,
  vehicleId: CourierVehicleId,
  amount: number,
  options?: {
    triggerSurge?: boolean;
    planeFuel?: PlaneFuelState;
    droneBattery?: DroneBatteryState;
  },
): void {
  const safeAmt = Math.max(0, amount);
  if (vehicleId === 'plane' || vehicleId === 'classic-plane') {
    if (options?.planeFuel) {
      refillPlaneFuel(options.planeFuel, safeAmt, options.triggerSurge ? 2.4 : 0);
    }
    return;
  }
  if (vehicleId === 'drone') {
    if (options?.droneBattery) {
      options.droneBattery.battery = clamp100(options.droneBattery.battery + safeAmt);
      options.droneBattery.isLimpMode = options.droneBattery.battery <= 0.5;
    }
    return;
  }
  bank.levels[vehicleId] = clamp100(bank.levels[vehicleId] + safeAmt);
  if (options?.triggerSurge) {
    bank.refuelSurgeTimer = Math.max(bank.refuelSurgeTimer, 1.8);
  }
}

/**
 * Pit-stop refill awarded when completing a Delivery Stop (keeps multi-stop runs flowing!).
 */
export function refillAllVehiclesOnDeliveryStop(
  bank: DeliveryVehicleResourceBank,
  activeVehicleId: CourierVehicleId,
  planeFuel?: PlaneFuelState,
  droneBattery?: DroneBatteryState,
): void {
  const bankKeys: Array<keyof DeliveryVehicleResourceBank['levels']> = [
    'motorcycle',
    'car',
    'rally',
    'hoverboard',
    'watercraft',
    'bird',
  ];
  for (let i = 0; i < bankKeys.length; i += 1) {
    const k = bankKeys[i];
    const amt = k === activeVehicleId ? STOP_ACTIVE_REFILL_AMOUNT : STOP_RESERVE_REFILL_AMOUNT;
    bank.levels[k] = clamp100(bank.levels[k] + amt);
  }
  if (planeFuel) {
    const amt =
      activeVehicleId === 'plane' || activeVehicleId === 'classic-plane'
        ? STOP_ACTIVE_REFILL_AMOUNT
        : STOP_RESERVE_REFILL_AMOUNT;
    planeFuel.fuel = clamp100(planeFuel.fuel + amt);
    planeFuel.isReserveGlide = planeFuel.fuel <= 0.5;
  }
  if (droneBattery) {
    const amt =
      activeVehicleId === 'drone' ? STOP_ACTIVE_REFILL_AMOUNT : STOP_RESERVE_REFILL_AMOUNT;
    droneBattery.battery = clamp100(droneBattery.battery + amt);
    droneBattery.isLimpMode = droneBattery.battery <= 0.5;
  }
}
