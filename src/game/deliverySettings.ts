import type { CourierVehicleId } from './deliveryMode';

// ---------------------------------------------------------------------------
// Skyline Courier — 4-Domain Morph Loadout & Delivery Drop-Off Settings
// Pure data & localStorage persistence (zero Three.js / React imports).
//
// Core 4-Domain Vehicle Loadout (choose 1 vehicle per terrain):
//   • Road:       Car (Hypercar) | Motorcycle (Alley Moto)
//   • Air:        Plane (Sky Jet) | Drone (Holo Drone)
//   • Off-Road:   Hoverboard (Aero Hoverboard) | Rally Car (Classic Rally Car)
//   • Underwater: Spirit Bird (swims smoothly beneath lakes & rivers)
// ---------------------------------------------------------------------------

export type DeliveryDropMode = 'throw' | 'park';

export type MorphTerrain = 'road' | 'air' | 'offroad' | 'water';

export type MorphLookStyle = 'kaze' | 'paper';

export interface CourierSettings {
  /** 'throw' allows throwing parcels on the fly with E (plus parking); 'park' uses classic park-to-deliver. */
  dropMode: DeliveryDropMode;
  /** Enables 4-Domain Context Morphing when transitioning between Road, Air, Off-Road, and Underwater. */
  morphEnabled: boolean;
  /** When true, crossing into a new terrain opens a Perfect Timing window and auto-morphs cleanly if not manually timed. */
  autoMorphOnTerrain: boolean;
  /** Target vehicle for Road terrain (Car or Motorcycle). */
  roadMorphVehicle: CourierVehicleId;
  /** Target vehicle for Air terrain (Plane or Drone). */
  airMorphVehicle: CourierVehicleId;
  /** Target vehicle for Off-Road terrain (Hoverboard or Classic Rally Car). */
  offroadMorphVehicle: CourierVehicleId;
  /** Target vehicle for Underwater terrain (Spirit Bird). */
  waterMorphVehicle: CourierVehicleId;
  /** Controls vehicle shader style & transformation VFX: 'kaze' (default smooth Wind & Sakura Slipstream, PBR vehicles) or 'paper' (Origami Washi shaders & folding cranes). */
  morphLook: MorphLookStyle;
  /** Derived convenience flag (true iff morphLook === 'paper') controlling the origami vehicle shader. */
  origamiVehicles: boolean;
}

export const COURIER_SETTINGS_STORAGE_KEY = 'fuyukaze_courier_settings_v3';

export const ROAD_MORPH_OPTIONS: readonly CourierVehicleId[] = ['motorcycle', 'car'];
export const AIR_MORPH_OPTIONS: readonly CourierVehicleId[] = ['classic-plane', 'plane', 'drone'];
export const OFFROAD_MORPH_OPTIONS: readonly CourierVehicleId[] = ['hoverboard', 'rally'];
export const WATER_MORPH_OPTIONS: readonly CourierVehicleId[] = ['watercraft', 'bird'];

export interface MorphDomainSpec {
  readonly terrain: MorphTerrain;
  readonly label: string;
  readonly shortLabel: string;
  readonly settingKey:
    | 'roadMorphVehicle'
    | 'airMorphVehicle'
    | 'offroadMorphVehicle'
    | 'waterMorphVehicle';
  readonly options: readonly CourierVehicleId[];
  readonly accentHex: string;
  readonly bgHex: string;
}

export const MORPH_DOMAINS: readonly MorphDomainSpec[] = [
  {
    terrain: 'road',
    label: 'Road',
    shortLabel: 'ROAD',
    settingKey: 'roadMorphVehicle',
    options: ROAD_MORPH_OPTIONS,
    accentHex: '#d97706',
    bgHex: 'rgba(255, 244, 219, 0.92)',
  },
  {
    terrain: 'offroad',
    label: 'Off-Road',
    shortLabel: 'OFF-RD',
    settingKey: 'offroadMorphVehicle',
    options: OFFROAD_MORPH_OPTIONS,
    accentHex: '#15803d',
    bgHex: 'rgba(229, 249, 236, 0.92)',
  },
  {
    terrain: 'air',
    label: 'Air',
    shortLabel: 'AIR',
    settingKey: 'airMorphVehicle',
    options: AIR_MORPH_OPTIONS,
    accentHex: '#0284c7',
    bgHex: 'rgba(229, 245, 255, 0.92)',
  },
  {
    terrain: 'water',
    label: 'Underwater',
    shortLabel: 'WATER',
    settingKey: 'waterMorphVehicle',
    options: WATER_MORPH_OPTIONS,
    accentHex: '#0f766e',
    bgHex: 'rgba(224, 250, 246, 0.92)',
  },
];

export const DEFAULT_COURIER_SETTINGS: Readonly<CourierSettings> = {
  dropMode: 'park',
  morphEnabled: true,
  autoMorphOnTerrain: false,
  roadMorphVehicle: 'motorcycle',
  airMorphVehicle: 'plane',
  offroadMorphVehicle: 'hoverboard',
  waterMorphVehicle: 'watercraft',
  morphLook: 'kaze',
  origamiVehicles: false,
};

export function normalizeCourierSettings(
  raw: Partial<CourierSettings> | null | undefined,
): CourierSettings {
  const dropMode: DeliveryDropMode =
    raw?.dropMode === 'park' || raw?.dropMode === 'throw'
      ? raw.dropMode
      : DEFAULT_COURIER_SETTINGS.dropMode;

  const morphEnabled =
    typeof raw?.morphEnabled === 'boolean'
      ? raw.morphEnabled
      : DEFAULT_COURIER_SETTINGS.morphEnabled;

  // Manual-only morphing: players earn Trick/Skill Points and press Tab / C to morph.
  const autoMorphOnTerrain = false;

  const roadMorphVehicle =
    raw?.roadMorphVehicle && ROAD_MORPH_OPTIONS.includes(raw.roadMorphVehicle)
      ? raw.roadMorphVehicle
      : DEFAULT_COURIER_SETTINGS.roadMorphVehicle;

  const airMorphVehicle =
    raw?.airMorphVehicle && AIR_MORPH_OPTIONS.includes(raw.airMorphVehicle)
      ? raw.airMorphVehicle
      : DEFAULT_COURIER_SETTINGS.airMorphVehicle;

  const offroadMorphVehicle =
    raw?.offroadMorphVehicle && OFFROAD_MORPH_OPTIONS.includes(raw.offroadMorphVehicle)
      ? raw.offroadMorphVehicle
      : DEFAULT_COURIER_SETTINGS.offroadMorphVehicle;

  const waterMorphVehicle =
    raw?.waterMorphVehicle && WATER_MORPH_OPTIONS.includes(raw.waterMorphVehicle)
      ? raw.waterMorphVehicle
      : DEFAULT_COURIER_SETTINGS.waterMorphVehicle;

  // Default to the new 'kaze' look (removes origami paper shaders & VFX unless user picks 'paper')
  const morphLook: MorphLookStyle =
    raw?.morphLook === 'paper' || raw?.morphLook === 'kaze'
      ? raw.morphLook
      : DEFAULT_COURIER_SETTINGS.morphLook;

  const origamiVehicles = morphLook === 'paper';

  return {
    dropMode,
    morphEnabled,
    autoMorphOnTerrain,
    roadMorphVehicle,
    airMorphVehicle,
    offroadMorphVehicle,
    waterMorphVehicle,
    morphLook,
    origamiVehicles,
  };
}

export function getMorphTargetForTerrain(
  settings: CourierSettings,
  terrain: MorphTerrain,
): CourierVehicleId {
  if (terrain === 'road') return settings.roadMorphVehicle;
  if (terrain === 'air') return settings.airMorphVehicle;
  if (terrain === 'water') return settings.waterMorphVehicle;
  return settings.offroadMorphVehicle;
}

export function loadCourierSettings(): CourierSettings {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_COURIER_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(COURIER_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_COURIER_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<CourierSettings>;
    return normalizeCourierSettings(parsed);
  } catch {
    return { ...DEFAULT_COURIER_SETTINGS };
  }
}

export function persistCourierSettings(settings: CourierSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      COURIER_SETTINGS_STORAGE_KEY,
      JSON.stringify(normalizeCourierSettings(settings)),
    );
  } catch {
    // Ignore restricted storage environments
  }
}
