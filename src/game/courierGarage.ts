import type { CourierVehicleId } from './deliveryMode';

// ---------------------------------------------------------------------------
// Skyline Courier — Garage Upgrade Economy, Physics Modifiers & Vehicle-Specific
// Visual Kits, Decals/Posters & Customization.
// Pure deterministic TypeScript module (zero Three.js / DOM dependencies).
// ---------------------------------------------------------------------------

export type UpgradeStatKey = 'speed' | 'handling' | 'suspension';

export const MAX_UPGRADE_LEVEL = 5;

export type VisualKitId =
  | 'glade-stock'
  | 'sakura-aero'
  | 'cobalt-pulse'
  | 'sunburst-sovereign';

export type VehiclePaintId =
  | 'factory'
  | 'crimson'
  | 'azure'
  | 'amber'
  | 'emerald'
  | 'sakura'
  | 'obsidian'
  | 'pearl';

export type PosterMotifStyle =
  | 'none'
  | 'banner'
  | 'number-plate'
  | 'gt-livery'
  | 'deck-art'
  | 'stencil'
  | 'roundel'
  | 'squadron'
  | 'nautical'
  | 'talisman';

export type VehiclePosterId =
  | 'none'
  // Legacy shared IDs preserved for backward compatibility with saved profiles
  | 'skyline-crest'
  | 'maple-express'
  | 'sakura-bolt'
  | 'thunder-stripe'
  | 'golden-wings'
  // Motorcycle Tank & Fairing Decals
  | 'moto-kaze-07'
  | 'moto-shogun-88'
  | 'moto-sakura-cafe'
  | 'moto-touge-21'
  | 'moto-gold-01'
  // Hypercar GT Liveries
  | 'car-apex-gt'
  | 'car-sakura-r'
  | 'car-lemans-24'
  | 'car-maple-turbo'
  | 'car-sovereign'
  // Rally Car Door Number Plates
  | 'rally-stage-04'
  | 'rally-dakar-77'
  | 'rally-mudhawk'
  | 'rally-alpine-12'
  | 'rally-wrc-pro'
  // Hoverboard Deck Graphics
  | 'board-koi-wave'
  | 'board-sakura-sun'
  | 'board-neon-volt'
  | 'board-summit'
  | 'board-dragon'
  // Drone Chassis Stencils
  | 'drone-uav-04'
  | 'drone-hazard'
  | 'drone-recon'
  | 'drone-sakura-ops'
  | 'drone-proto-x'
  // Classic Plane Aviation Roundels
  | 'biplane-roundel'
  | 'biplane-baron'
  | 'biplane-sakura'
  | 'biplane-starbar'
  | 'biplane-gold-ace'
  // Sci-Fi Jet Squadron Markings
  | 'jet-vanguard'
  | 'jet-nova-7'
  | 'jet-valkyrie'
  | 'jet-hyperion'
  | 'jet-solaris'
  // Watercraft Maritime Hull Decals
  | 'sub-nautilus'
  | 'sub-coral'
  | 'sub-abyss'
  | 'sub-sakura-tide'
  | 'sub-trident'
  // Spirit Bird Sacred Wing Talismans
  | 'bird-kaze'
  | 'bird-tsuru'
  | 'bird-sakura-seal'
  | 'bird-azure-crane'
  | 'bird-phoenix';

export type VehicleNitroId =
  | 'kit-default'
  | 'cyan-plasma'
  | 'solar-gold'
  | 'sakura-flame'
  | 'emerald-ion'
  | 'violet-nova';

export interface VehicleCustomization {
  paintId: VehiclePaintId;
  posterId: VehiclePosterId;
  nitroId: VehicleNitroId;
}

export interface VehiclePaintSpec {
  readonly id: VehiclePaintId;
  readonly name: string;
  readonly hex: string;
  readonly colorNum: number;
  readonly trimColorNum: number;
}

export interface VehiclePosterSpec {
  readonly id: VehiclePosterId;
  readonly name: string;
  readonly badgeText: string;
  readonly subtitle: string;
  readonly bgHex: string;
  readonly accentHex: string;
  readonly inkHex: string;
  readonly style: PosterMotifStyle;
  readonly vehicleId?: CourierVehicleId;
}

export interface VehicleNitroSpec {
  readonly id: VehicleNitroId;
  readonly name: string;
  readonly hex: string;
  readonly colorNum: number;
  readonly coreColorNum: number;
}

export interface GarageVehicleSectionLabels {
  readonly partsHint: string;
  readonly kitsTitle: string;
  readonly postersTitle: string;
  readonly nitroTitle: string;
}

export const VEHICLE_PAINTS: readonly VehiclePaintSpec[] = [
  { id: 'factory', name: 'Courier Ivory', hex: '#f4f8fc', colorNum: 0xf4f8fc, trimColorNum: 0x3b8cc4 },
  { id: 'crimson', name: 'Maple Crimson', hex: '#d9483b', colorNum: 0xd9483b, trimColorNum: 0xffd25a },
  { id: 'azure', name: 'Skyline Azure', hex: '#2878c8', colorNum: 0x2878c8, trimColorNum: 0x7ce6ff },
  { id: 'amber', name: 'Sunburst Amber', hex: '#e5921d', colorNum: 0xe5921d, trimColorNum: 0x21384d },
  { id: 'emerald', name: 'Glade Emerald', hex: '#1f9d74', colorNum: 0x1f9d74, trimColorNum: 0xf7e7a9 },
  { id: 'sakura', name: 'Sakura Rose', hex: '#e56f9e', colorNum: 0xe56f9e, trimColorNum: 0xfff0f6 },
  { id: 'obsidian', name: 'Midnight Slate', hex: '#243447', colorNum: 0x243447, trimColorNum: 0xffc63d },
  { id: 'pearl', name: 'Alpine Pearl', hex: '#e7f1f8', colorNum: 0xe7f1f8, trimColorNum: 0x1fd5f4 },
];

const CLEAN_POSTER_BASE: VehiclePosterSpec = {
  id: 'none',
  name: 'Clean Chassis',
  badgeText: '',
  subtitle: 'No decals or markings',
  bgHex: '#e2ecf5',
  accentHex: '#4f6a82',
  inkHex: '#21384d',
  style: 'none',
};

function makeCleanPoster(name: string, subtitle: string, vehicleId: CourierVehicleId): VehiclePosterSpec {
  return {
    ...CLEAN_POSTER_BASE,
    name,
    subtitle,
    vehicleId,
  };
}

export const VEHICLE_POSTERS_BY_VEHICLE: Record<CourierVehicleId, readonly VehiclePosterSpec[]> = {
  motorcycle: [
    makeCleanPoster('Clean Tank', 'Bare painted fairing', 'motorcycle'),
    {
      id: 'moto-kaze-07',
      name: 'Kaze #07',
      badgeText: '07',
      subtitle: 'GP wind-runner number plate',
      bgHex: '#f8fafc',
      accentHex: '#d9483b',
      inkHex: '#182636',
      style: 'number-plate',
      vehicleId: 'motorcycle',
    },
    {
      id: 'moto-shogun-88',
      name: 'Shogun #88',
      badgeText: '88',
      subtitle: 'Midnight carbon race shield',
      bgHex: '#1c2a3a',
      accentHex: '#ffc63d',
      inkHex: '#fff6d6',
      style: 'number-plate',
      vehicleId: 'motorcycle',
    },
    {
      id: 'moto-sakura-cafe',
      name: 'Sakura Café',
      badgeText: 'SAKURA',
      subtitle: 'Blossom café-racer tank crest',
      bgHex: '#c9497b',
      accentHex: '#fff0f6',
      inkHex: '#ffffff',
      style: 'number-plate',
      vehicleId: 'motorcycle',
    },
    {
      id: 'moto-touge-21',
      name: 'Touge #21',
      badgeText: '21',
      subtitle: 'Mountain pass racing decal',
      bgHex: '#0f4c64',
      accentHex: '#3bf0ff',
      inkHex: '#e6fcff',
      style: 'number-plate',
      vehicleId: 'motorcycle',
    },
    {
      id: 'moto-gold-01',
      name: 'Apex GP #01',
      badgeText: '01',
      subtitle: 'Gilded champion fairing plate',
      bgHex: '#243244',
      accentHex: '#f5b82e',
      inkHex: '#fff7d6',
      style: 'number-plate',
      vehicleId: 'motorcycle',
    },
  ],
  car: [
    makeCleanPoster('Clean Body', 'Pure factory bodywork', 'car'),
    {
      id: 'car-apex-gt',
      name: 'Apex GT-01',
      badgeText: 'APEX GT',
      subtitle: 'Twin hood & door race stripe',
      bgHex: '#18324a',
      accentHex: '#ffc63d',
      inkHex: '#ffffff',
      style: 'gt-livery',
      vehicleId: 'car',
    },
    {
      id: 'car-sakura-r',
      name: 'Sakura Spec-R',
      badgeText: 'SPEC-R',
      subtitle: 'Drift coupe blossom livery',
      bgHex: '#d44c82',
      accentHex: '#fff0f6',
      inkHex: '#ffffff',
      style: 'gt-livery',
      vehicleId: 'car',
    },
    {
      id: 'car-lemans-24',
      name: 'Cobalt 24H',
      badgeText: 'GT 24',
      subtitle: 'Endurance racing door stripes',
      bgHex: '#134e86',
      accentHex: '#3bf0ff',
      inkHex: '#f0faff',
      style: 'gt-livery',
      vehicleId: 'car',
    },
    {
      id: 'car-maple-turbo',
      name: 'Maple Turbo',
      badgeText: 'TURBO',
      subtitle: 'Crimson autumn motorsport stripe',
      bgHex: '#b83728',
      accentHex: '#ffd166',
      inkHex: '#fff9eb',
      style: 'gt-livery',
      vehicleId: 'car',
    },
    {
      id: 'car-sovereign',
      name: 'Sovereign GT',
      badgeText: 'S-CLASS',
      subtitle: 'Obsidian & gold champion trim',
      bgHex: '#1d2938',
      accentHex: '#ffca45',
      inkHex: '#fff4cc',
      style: 'gt-livery',
      vehicleId: 'car',
    },
  ],
  rally: [
    makeCleanPoster('Clean Steel', 'Unmarked rally bodywork', 'rally'),
    {
      id: 'rally-stage-04',
      name: 'Stage 04',
      badgeText: '04',
      subtitle: 'Official Glade rally door plate',
      bgHex: '#f8fafc',
      accentHex: '#e05a2b',
      inkHex: '#172837',
      style: 'number-plate',
      vehicleId: 'rally',
    },
    {
      id: 'rally-dakar-77',
      name: 'Dakar #77',
      badgeText: '77',
      subtitle: 'Desert raid rally plaque',
      bgHex: '#d97706',
      accentHex: '#fef3c7',
      inkHex: '#1f2937',
      style: 'number-plate',
      vehicleId: 'rally',
    },
    {
      id: 'rally-mudhawk',
      name: 'Mudhawk #19',
      badgeText: '19',
      subtitle: 'Gravel-stage forest emblem',
      bgHex: '#14532d',
      accentHex: '#fde047',
      inkHex: '#f0fdf4',
      style: 'number-plate',
      vehicleId: 'rally',
    },
    {
      id: 'rally-alpine-12',
      name: 'Alpine #12',
      badgeText: '12',
      subtitle: 'Ice-ridge touring door card',
      bgHex: '#1d4ed8',
      accentHex: '#93c5fd',
      inkHex: '#ffffff',
      style: 'number-plate',
      vehicleId: 'rally',
    },
    {
      id: 'rally-wrc-pro',
      name: 'WRC Apex #01',
      badgeText: 'WRC 1',
      subtitle: 'Championship gold door plate',
      bgHex: '#1e293b',
      accentHex: '#facc15',
      inkHex: '#fef9c3',
      style: 'number-plate',
      vehicleId: 'rally',
    },
  ],
  hoverboard: [
    makeCleanPoster('Clean Deck', 'Minimal grip-tape finish', 'hoverboard'),
    {
      id: 'board-koi-wave',
      name: 'Koi Wave Art',
      badgeText: 'KOI WAVE',
      subtitle: 'Indigo surf-crest deck graphic',
      bgHex: '#0c3b5e',
      accentHex: '#38bdf8',
      inkHex: '#f0f9ff',
      style: 'deck-art',
      vehicleId: 'hoverboard',
    },
    {
      id: 'board-sakura-sun',
      name: 'Sakura Rising',
      badgeText: 'SAKURA',
      subtitle: 'Blossom sunbeam snowboard art',
      bgHex: '#db4b82',
      accentHex: '#fde68a',
      inkHex: '#fff5f9',
      style: 'deck-art',
      vehicleId: 'hoverboard',
    },
    {
      id: 'board-neon-volt',
      name: 'Ion Voltage',
      badgeText: 'VOLT',
      subtitle: 'Electric arc top-deck graphic',
      bgHex: '#172554',
      accentHex: '#22d3ee',
      inkHex: '#ecfeff',
      style: 'deck-art',
      vehicleId: 'hoverboard',
    },
    {
      id: 'board-summit',
      name: 'Glade Summit',
      badgeText: 'SUMMIT',
      subtitle: 'Emerald peak carving deck art',
      bgHex: '#0f5132',
      accentHex: '#f59e0b',
      inkHex: '#ecfdf5',
      style: 'deck-art',
      vehicleId: 'hoverboard',
    },
    {
      id: 'board-dragon',
      name: 'Solar Dragon',
      badgeText: 'SOLAR',
      subtitle: 'Gilded crest pro-model deck',
      bgHex: '#1f2937',
      accentHex: '#fbbf24',
      inkHex: '#fef3c7',
      style: 'deck-art',
      vehicleId: 'hoverboard',
    },
  ],
  drone: [
    makeCleanPoster('Clean Shell', 'Stealth matte carbon lid', 'drone'),
    {
      id: 'drone-uav-04',
      name: 'UAV-04 Express',
      badgeText: 'UAV-04',
      subtitle: 'Courier air-freight stencil',
      bgHex: '#1e293b',
      accentHex: '#38bdf8',
      inkHex: '#f1f5f9',
      style: 'stencil',
      vehicleId: 'drone',
    },
    {
      id: 'drone-hazard',
      name: 'Cargo Hazard',
      badgeText: 'CAUT-7',
      subtitle: 'Industrial yellow-black chevron',
      bgHex: '#27272a',
      accentHex: '#facc15',
      inkHex: '#fef9c3',
      style: 'stencil',
      vehicleId: 'drone',
    },
    {
      id: 'drone-recon',
      name: 'Sky-Ops Recon',
      badgeText: 'OPS-9',
      subtitle: 'Tactical telemetry top marking',
      bgHex: '#0f3d3e',
      accentHex: '#2dd4bf',
      inkHex: '#f0fdfa',
      style: 'stencil',
      vehicleId: 'drone',
    },
    {
      id: 'drone-sakura-ops',
      name: 'Sakura Relay',
      badgeText: 'REL-3',
      subtitle: 'Blossom post-office serial',
      bgHex: '#831843',
      accentHex: '#f9a8d4',
      inkHex: '#fdf2f8',
      style: 'stencil',
      vehicleId: 'drone',
    },
    {
      id: 'drone-proto-x',
      name: 'Proto-X Gold',
      badgeText: 'X-01',
      subtitle: 'Master experimental airframe ID',
      bgHex: '#18181b',
      accentHex: '#f59e0b',
      inkHex: '#fef3c7',
      style: 'stencil',
      vehicleId: 'drone',
    },
  ],
  'classic-plane': [
    makeCleanPoster('Bare Aluminum', 'Clean vintage fabric wings', 'classic-plane'),
    {
      id: 'biplane-roundel',
      name: 'Skyline Roundel',
      badgeText: 'ACE 01',
      subtitle: 'Classic concentric wing roundels',
      bgHex: '#1e3a5f',
      accentHex: '#f59e0b',
      inkHex: '#f8fafc',
      style: 'roundel',
      vehicleId: 'classic-plane',
    },
    {
      id: 'biplane-baron',
      name: 'Crimson Baron',
      badgeText: 'RED-1',
      subtitle: 'Scarlet air-mail wing insignia',
      bgHex: '#991b1b',
      accentHex: '#fde047',
      inkHex: '#fffbeb',
      style: 'roundel',
      vehicleId: 'classic-plane',
    },
    {
      id: 'biplane-sakura',
      name: 'Sakura Flight',
      badgeText: 'BLOSSOM',
      subtitle: 'Rose-ring vintage aerobatic mark',
      bgHex: '#be185d',
      accentHex: '#fce7f3',
      inkHex: '#ffffff',
      style: 'roundel',
      vehicleId: 'classic-plane',
    },
    {
      id: 'biplane-starbar',
      name: 'Star & Bar',
      badgeText: 'AIR-7',
      subtitle: 'Heritage winged bar emblem',
      bgHex: '#1d4ed8',
      accentHex: '#ef4444',
      inkHex: '#ffffff',
      style: 'roundel',
      vehicleId: 'classic-plane',
    },
    {
      id: 'biplane-gold-ace',
      name: 'Golden Ace',
      badgeText: 'GOLD-1',
      subtitle: 'S-Rank championship wing crest',
      bgHex: '#1e293b',
      accentHex: '#fbbf24',
      inkHex: '#fef3c7',
      style: 'roundel',
      vehicleId: 'classic-plane',
    },
  ],
  plane: [
    makeCleanPoster('Stealth Hull', 'Clean low-vis composite wings', 'plane'),
    {
      id: 'jet-vanguard',
      name: 'Vanguard-01',
      badgeText: 'VGD-01',
      subtitle: 'Interceptor squadron chevrons',
      bgHex: '#0f2942',
      accentHex: '#38bdf8',
      inkHex: '#f0f9ff',
      style: 'squadron',
      vehicleId: 'plane',
    },
    {
      id: 'jet-nova-7',
      name: 'Nova-7',
      badgeText: 'NOVA 7',
      subtitle: 'Supersonic ion wing stripes',
      bgHex: '#1e1b4b',
      accentHex: '#a78bfa',
      inkHex: '#f5f3ff',
      style: 'squadron',
      vehicleId: 'plane',
    },
    {
      id: 'jet-valkyrie',
      name: 'Sakura Valkyrie',
      badgeText: 'VLK-9',
      subtitle: 'Crimson-rose delta wing flash',
      bgHex: '#881337',
      accentHex: '#fda4af',
      inkHex: '#fff1f2',
      style: 'squadron',
      vehicleId: 'plane',
    },
    {
      id: 'jet-hyperion',
      name: 'Hyperion Arc',
      badgeText: 'HYP-X',
      subtitle: 'Cyan-emerald vector markings',
      bgHex: '#064e3b',
      accentHex: '#34d399',
      inkHex: '#ecfdf5',
      style: 'squadron',
      vehicleId: 'plane',
    },
    {
      id: 'jet-solaris',
      name: 'Solaris Prime',
      badgeText: 'SOL-01',
      subtitle: 'Gilded squadron commander bars',
      bgHex: '#18181b',
      accentHex: '#facc15',
      inkHex: '#fef9c3',
      style: 'squadron',
      vehicleId: 'plane',
    },
  ],
  watercraft: [
    makeCleanPoster('Clean Hull', 'Smooth hydrodynamic finish', 'watercraft'),
    {
      id: 'sub-nautilus',
      name: 'Nautilus-01',
      badgeText: 'NTL-01',
      subtitle: 'Deep-current maritime hull crest',
      bgHex: '#0c4a6e',
      accentHex: '#38bdf8',
      inkHex: '#e0f2fe',
      style: 'nautical',
      vehicleId: 'watercraft',
    },
    {
      id: 'sub-coral',
      name: 'Coral Runner',
      badgeText: 'REEF-4',
      subtitle: 'Lagoon draft stripe & compass',
      bgHex: '#115e59',
      accentHex: '#fb923c',
      inkHex: '#f0fdfa',
      style: 'nautical',
      vehicleId: 'watercraft',
    },
    {
      id: 'sub-abyss',
      name: 'Abyssal-9',
      badgeText: 'DEEP 9',
      subtitle: 'Trench sonar pressure markings',
      bgHex: '#1e293b',
      accentHex: '#22d3ee',
      inkHex: '#cffafe',
      style: 'nautical',
      vehicleId: 'watercraft',
    },
    {
      id: 'sub-sakura-tide',
      name: 'Sakura Tide',
      badgeText: 'TIDE',
      subtitle: 'Blossom wave maritime pennant',
      bgHex: '#9d174d',
      accentHex: '#fbcfe8',
      inkHex: '#fdf2f8',
      style: 'nautical',
      vehicleId: 'watercraft',
    },
    {
      id: 'sub-trident',
      name: 'Golden Trident',
      badgeText: 'TRIDENT',
      subtitle: 'Admiral brass-gold hull insignia',
      bgHex: '#172554',
      accentHex: '#facc15',
      inkHex: '#fef9c3',
      style: 'nautical',
      vehicleId: 'watercraft',
    },
  ],
  bird: [
    makeCleanPoster('Natural Plumes', 'Pure unblemished spirit feathers', 'bird'),
    {
      id: 'bird-kaze',
      name: 'Kaze Wind Seal',
      badgeText: 'KAZE',
      subtitle: 'Sacred breeze crest on wings',
      bgHex: '#f8f5ec',
      accentHex: '#0ea5e9',
      inkHex: '#163047',
      style: 'talisman',
      vehicleId: 'bird',
    },
    {
      id: 'bird-tsuru',
      name: 'Tsuru Origami',
      badgeText: 'TSURU',
      subtitle: 'Folded crane vermilion stamp',
      bgHex: '#fdf6e9',
      accentHex: '#dc2626',
      inkHex: '#7f1d1d',
      style: 'talisman',
      vehicleId: 'bird',
    },
    {
      id: 'bird-sakura-seal',
      name: 'Sakura Ofuda',
      badgeText: 'SAKURA',
      subtitle: 'Blossom shrine silk talisman',
      bgHex: '#fff1f5',
      accentHex: '#db2777',
      inkHex: '#831843',
      style: 'talisman',
      vehicleId: 'bird',
    },
    {
      id: 'bird-azure-crane',
      name: 'Azure Crane',
      badgeText: 'SORA',
      subtitle: 'Indigo kimono feather crest',
      bgHex: '#1e3a5f',
      accentHex: '#7dd3fc',
      inkHex: '#f0f9ff',
      style: 'talisman',
      vehicleId: 'bird',
    },
    {
      id: 'bird-phoenix',
      name: 'Ho-Oh Phoenix',
      badgeText: 'HO-OH',
      subtitle: 'Gilded sun-crest sacred seal',
      bgHex: '#271e16',
      accentHex: '#f59e0b',
      inkHex: '#fef3c7',
      style: 'talisman',
      vehicleId: 'bird',
    },
  ],
};

// Legacy posters preserved so older saves & tests resolve without breaking
const LEGACY_SHARED_POSTERS: readonly VehiclePosterSpec[] = [
  CLEAN_POSTER_BASE,
  {
    id: 'skyline-crest',
    name: 'Skyline Crest',
    badgeText: 'SKY 01',
    subtitle: 'Official courier wings',
    bgHex: '#18324a',
    accentHex: '#ffc63d',
    inkHex: '#ffffff',
    style: 'banner',
  },
  {
    id: 'maple-express',
    name: 'Maple Express',
    badgeText: 'MAPLE',
    subtitle: 'Autumn leaf racing stripe',
    bgHex: '#b83728',
    accentHex: '#ffcf66',
    inkHex: '#fff9eb',
    style: 'banner',
  },
  {
    id: 'sakura-bolt',
    name: 'Sakura Drift',
    badgeText: 'SAKURA',
    subtitle: 'Blossom courier poster',
    bgHex: '#d95488',
    accentHex: '#fff0f6',
    inkHex: '#ffffff',
    style: 'banner',
  },
  {
    id: 'thunder-stripe',
    name: 'Volt Courier',
    badgeText: 'VOLT⚡',
    subtitle: 'Twin electric chevron',
    bgHex: '#0d4c66',
    accentHex: '#3bf0ff',
    inkHex: '#e6fcff',
    style: 'banner',
  },
  {
    id: 'golden-wings',
    name: 'S-Rank Crest',
    badgeText: '★ S-PRO',
    subtitle: 'Gilded champion badge',
    bgHex: '#263547',
    accentHex: '#ffca45',
    inkHex: '#fff3c4',
    style: 'banner',
  },
];

const ALL_VEHICLE_POSTERS_FLAT: readonly VehiclePosterSpec[] = [
  ...LEGACY_SHARED_POSTERS,
  ...Object.values(VEHICLE_POSTERS_BY_VEHICLE).flatMap((list) =>
    list.filter((p) => p.id !== 'none'),
  ),
];

export const VEHICLE_POSTERS: readonly VehiclePosterSpec[] = ALL_VEHICLE_POSTERS_FLAT;

export const VEHICLE_NITRO_COLORS: readonly VehicleNitroSpec[] = [
  { id: 'kit-default', name: 'Kit Default', hex: '#7ce6ff', colorNum: 0x7ce6ff, coreColorNum: 0xffffff },
  { id: 'cyan-plasma', name: 'Cyan Ion', hex: '#26e8ff', colorNum: 0x26e8ff, coreColorNum: 0xe0fbff },
  { id: 'solar-gold', name: 'Solar Gold', hex: '#ffbe30', colorNum: 0xffbe30, coreColorNum: 0xfff7cc },
  { id: 'sakura-flame', name: 'Sakura Flame', hex: '#ff6ba8', colorNum: 0xff6ba8, coreColorNum: 0xffe6f1 },
  { id: 'emerald-ion', name: 'Emerald Surge', hex: '#2ef2a4', colorNum: 0x2ef2a4, coreColorNum: 0xe2fff2 },
  { id: 'violet-nova', name: 'Violet Nova', hex: '#a46bff', colorNum: 0xa46bff, coreColorNum: 0xf2e6ff },
];

export const DEFAULT_VEHICLE_CUSTOMIZATION: VehicleCustomization = {
  paintId: 'factory',
  posterId: 'skyline-crest',
  nitroId: 'kit-default',
};

export interface VehicleUpgradeRecord {
  speed: number;
  handling: number;
  suspension: number;
  unlockedKits: VisualKitId[];
  equippedKit: VisualKitId;
  customization: VehicleCustomization;
}

export type VehicleUpgradeMap = Record<CourierVehicleId, VehicleUpgradeRecord>;

export interface VisualKitSpec {
  readonly id: VisualKitId;
  readonly name: string;
  readonly sealCost: number;
  readonly accentHex: string;
  readonly accentColorNum: number;
  readonly trailColorNum: number;
  readonly trimColorNum: number;
  readonly summary: string;
}

export const VISUAL_KITS: readonly VisualKitSpec[] = [
  {
    id: 'glade-stock',
    name: 'Glade Standard',
    sealCost: 0,
    accentHex: '#2f6f9e',
    accentColorNum: 0x3b8cc4,
    trailColorNum: 0x7ce6ff,
    trimColorNum: 0xf4f8fc,
    summary: 'Clean courier livery with standard slipstream wake',
  },
  {
    id: 'sakura-aero',
    name: 'Sakura Aero Kit',
    sealCost: 1,
    accentHex: '#d95b8b',
    accentColorNum: 0xf06d9f,
    trailColorNum: 0xffa6c9,
    trimColorNum: 0xfff0f6,
    summary: 'Blossom-fin aero trim with rose-petal light wake',
  },
  {
    id: 'cobalt-pulse',
    name: 'Cobalt Pulse Kit',
    sealCost: 2,
    accentHex: '#0ea5c6',
    accentColorNum: 0x1fd5f4,
    trailColorNum: 0x3bf0ff,
    trimColorNum: 0x132c44,
    summary: 'Twin turbo blades with ionized cyan slipstream',
  },
  {
    id: 'sunburst-sovereign',
    name: 'Sunburst Sovereign',
    sealCost: 4,
    accentHex: '#d4821a',
    accentColorNum: 0xffc63d,
    trailColorNum: 0xffe074,
    trimColorNum: 0x263547,
    summary: 'Master S-Rank dorsal halo crest & gilded exhaust',
  },
];

export const VEHICLE_VISUAL_KITS_BY_VEHICLE: Record<CourierVehicleId, readonly VisualKitSpec[]> = {
  motorcycle: [
    {
      id: 'glade-stock',
      name: 'Street Courier',
      sealCost: 0,
      accentHex: '#2f6f9e',
      accentColorNum: 0x3b8cc4,
      trailColorNum: 0x7ce6ff,
      trimColorNum: 0xf4f8fc,
      summary: 'Naked street frame with nimble urban ergonomics',
    },
    {
      id: 'sakura-aero',
      name: 'Café Racer Cowl',
      sealCost: 1,
      accentHex: '#d95b8b',
      accentColorNum: 0xf06d9f,
      trailColorNum: 0xffa6c9,
      trimColorNum: 0xfff0f6,
      summary: 'Sculpted front fairing cowl & twin shorty pipes',
    },
    {
      id: 'cobalt-pulse',
      name: 'Track Superbike',
      sealCost: 2,
      accentHex: '#0ea5c6',
      accentColorNum: 0x1fd5f4,
      trailColorNum: 0x3bf0ff,
      trimColorNum: 0x132c44,
      summary: 'Carbon fork winglets, chin aero & dual titanium pipes',
    },
    {
      id: 'sunburst-sovereign',
      name: 'Shogun GP Aero',
      sealCost: 4,
      accentHex: '#d4821a',
      accentColorNum: 0xffc63d,
      trailColorNum: 0xffe074,
      trimColorNum: 0x263547,
      summary: 'MotoGP aero fairing blades & gilded dual exhausts',
    },
  ],
  car: [
    {
      id: 'glade-stock',
      name: 'Courier GT Stock',
      sealCost: 0,
      accentHex: '#2f6f9e',
      accentColorNum: 0x3b8cc4,
      trailColorNum: 0x7ce6ff,
      trimColorNum: 0xf4f8fc,
      summary: 'Clean fastback silhouette with balanced street aero',
    },
    {
      id: 'sakura-aero',
      name: 'Sakura Widebody',
      sealCost: 1,
      accentHex: '#d95b8b',
      accentColorNum: 0xf06d9f,
      trailColorNum: 0xffa6c9,
      trimColorNum: 0xfff0f6,
      summary: 'Front carbon splitter, flared side skirts & ducktail',
    },
    {
      id: 'cobalt-pulse',
      name: 'Cobalt GT Wing',
      sealCost: 2,
      accentHex: '#0ea5c6',
      accentColorNum: 0x1fd5f4,
      trailColorNum: 0x3bf0ff,
      trimColorNum: 0x132c44,
      summary: 'Swan-neck carbon rear wing, side canards & diffuser',
    },
    {
      id: 'sunburst-sovereign',
      name: 'Sovereign Hyper',
      sealCost: 4,
      accentHex: '#d4821a',
      accentColorNum: 0xffc63d,
      trailColorNum: 0xffe074,
      trimColorNum: 0x263547,
      summary: 'Active track GT wing, twin gold diffusers & splitter',
    },
  ],
  rally: [
    {
      id: 'glade-stock',
      name: 'Trail Stock',
      sealCost: 0,
      accentHex: '#2f6f9e',
      accentColorNum: 0x3b8cc4,
      trailColorNum: 0x7ce6ff,
      trimColorNum: 0xf4f8fc,
      summary: 'Gravel-tuned coupe ready for backroads & trails',
    },
    {
      id: 'sakura-aero',
      name: 'Safari Lightbar',
      sealCost: 1,
      accentHex: '#d95b8b',
      accentColorNum: 0xf06d9f,
      trailColorNum: 0xffa6c9,
      trimColorNum: 0xfff0f6,
      summary: '4-pod roof rally lights, steel bullbar & red mudflaps',
    },
    {
      id: 'cobalt-pulse',
      name: 'Dakar Roof Rack',
      sealCost: 2,
      accentHex: '#0ea5c6',
      accentColorNum: 0x1fd5f4,
      trailColorNum: 0x3bf0ff,
      trimColorNum: 0x132c44,
      summary: 'Expedition roof rack, spare wheel carrier & mudflaps',
    },
    {
      id: 'sunburst-sovereign',
      name: 'Apex WRC Spec',
      sealCost: 4,
      accentHex: '#d4821a',
      accentColorNum: 0xffc63d,
      trailColorNum: 0xffe074,
      trimColorNum: 0x263547,
      summary: 'Full WRC bi-plane wing, quad rally lamps & gold rack',
    },
  ],
  hoverboard: [
    {
      id: 'glade-stock',
      name: 'Glade Carver',
      sealCost: 0,
      accentHex: '#2f6f9e',
      accentColorNum: 0x3b8cc4,
      trailColorNum: 0x7ce6ff,
      trimColorNum: 0xf4f8fc,
      summary: 'Lightweight twin-tip grav-surf board deck',
    },
    {
      id: 'sakura-aero',
      name: 'Sakura Grav-Fins',
      sealCost: 1,
      accentHex: '#d95b8b',
      accentColorNum: 0xf06d9f,
      trailColorNum: 0xffa6c9,
      trimColorNum: 0xfff0f6,
      summary: 'Under-deck carving fins & rose-glow rail strips',
    },
    {
      id: 'cobalt-pulse',
      name: 'Ion Turbo Surf',
      sealCost: 2,
      accentHex: '#0ea5c6',
      accentColorNum: 0x1fd5f4,
      trailColorNum: 0x3bf0ff,
      trimColorNum: 0x132c44,
      summary: 'Under-deck mag-rails, tail plasma blade & side fins',
    },
    {
      id: 'sunburst-sovereign',
      name: 'Sovereign Wave',
      sealCost: 4,
      accentHex: '#d4821a',
      accentColorNum: 0xffc63d,
      trailColorNum: 0xffe074,
      trimColorNum: 0x263547,
      summary: 'Gilded twin hover-thrusters & glowing surf halo rail',
    },
  ],
  drone: [
    {
      id: 'glade-stock',
      name: 'Quad Courier',
      sealCost: 0,
      accentHex: '#2f6f9e',
      accentColorNum: 0x3b8cc4,
      trailColorNum: 0x7ce6ff,
      trimColorNum: 0xf4f8fc,
      summary: 'Open carbon quad-rotor frame for nimble parcel drops',
    },
    {
      id: 'sakura-aero',
      name: 'Sakura Shrouds',
      sealCost: 1,
      accentHex: '#d95b8b',
      accentColorNum: 0xf06d9f,
      trailColorNum: 0xffa6c9,
      trimColorNum: 0xfff0f6,
      summary: 'Ducted blossom rotor guard rings & micro tail vane',
    },
    {
      id: 'cobalt-pulse',
      name: 'Recon Gimbal Pro',
      sealCost: 2,
      accentHex: '#0ea5c6',
      accentColorNum: 0x1fd5f4,
      trailColorNum: 0x3bf0ff,
      trimColorNum: 0x132c44,
      summary: 'Carbon prop shrouds, nose camera gimbal & twin aerials',
    },
    {
      id: 'sunburst-sovereign',
      name: 'Sovereign Halo',
      sealCost: 4,
      accentHex: '#d4821a',
      accentColorNum: 0xffc63d,
      trailColorNum: 0xffe074,
      trimColorNum: 0x263547,
      summary: 'Gilded ducted quad rings, optics pod & sensor mast',
    },
  ],
  'classic-plane': [
    {
      id: 'glade-stock',
      name: 'Barnstormer',
      sealCost: 0,
      accentHex: '#2f6f9e',
      accentColorNum: 0x3b8cc4,
      trailColorNum: 0x7ce6ff,
      trimColorNum: 0xf4f8fc,
      summary: 'Classic air-mail prop plane with open cowl',
    },
    {
      id: 'sakura-aero',
      name: 'Aerobatic Smoke',
      sealCost: 1,
      accentHex: '#d95b8b',
      accentColorNum: 0xf06d9f,
      trailColorNum: 0xffa6c9,
      trimColorNum: 0xfff0f6,
      summary: 'Wingtip blossom smoke pods & polished spinner ring',
    },
    {
      id: 'cobalt-pulse',
      name: 'Radial Cowling',
      sealCost: 2,
      accentHex: '#0ea5c6',
      accentColorNum: 0x1fd5f4,
      trailColorNum: 0x3bf0ff,
      trimColorNum: 0x132c44,
      summary: 'Chrome radial engine cowling, smoke pods & tail fins',
    },
    {
      id: 'sunburst-sovereign',
      name: 'Golden Ace',
      sealCost: 4,
      accentHex: '#d4821a',
      accentColorNum: 0xffc63d,
      trailColorNum: 0xffe074,
      trimColorNum: 0x263547,
      summary: 'Gilded nose cowl, twin wingtip smoke & ace tail trim',
    },
  ],
  plane: [
    {
      id: 'glade-stock',
      name: 'Interceptor Stock',
      sealCost: 0,
      accentHex: '#2f6f9e',
      accentColorNum: 0x3b8cc4,
      trailColorNum: 0x7ce6ff,
      trimColorNum: 0xf4f8fc,
      summary: 'Clean delta airframe tuned for rapid aerial transit',
    },
    {
      id: 'sakura-aero',
      name: 'Sakura Canards',
      sealCost: 1,
      accentHex: '#d95b8b',
      accentColorNum: 0xf06d9f,
      trailColorNum: 0xffa6c9,
      trimColorNum: 0xfff0f6,
      summary: 'Swept nose canard blades & twin angled tail fins',
    },
    {
      id: 'cobalt-pulse',
      name: 'Vector Thrusters',
      sealCost: 2,
      accentHex: '#0ea5c6',
      accentColorNum: 0x1fd5f4,
      trailColorNum: 0x3bf0ff,
      trimColorNum: 0x132c44,
      summary: 'Articulated twin plasma nozzles & wingtip lance rails',
    },
    {
      id: 'sunburst-sovereign',
      name: 'Sovereign Nova',
      sealCost: 4,
      accentHex: '#d4821a',
      accentColorNum: 0xffc63d,
      trailColorNum: 0xffe074,
      trimColorNum: 0x263547,
      summary: 'Forward canards, gold vector nozzles & dorsal crest',
    },
  ],
  watercraft: [
    {
      id: 'glade-stock',
      name: 'Reef Cruiser',
      sealCost: 0,
      accentHex: '#2f6f9e',
      accentColorNum: 0x3b8cc4,
      trailColorNum: 0x7ce6ff,
      trimColorNum: 0xf4f8fc,
      summary: 'Streamlined amphibious hydro-sub courier hull',
    },
    {
      id: 'sakura-aero',
      name: 'Hydrofoil Blades',
      sealCost: 1,
      accentHex: '#d95b8b',
      accentColorNum: 0xf06d9f,
      trailColorNum: 0xffa6c9,
      trimColorNum: 0xfff0f6,
      summary: 'Swept side hydrofoil wings & sleek dorsal dive fin',
    },
    {
      id: 'cobalt-pulse',
      name: 'Deep-Sea Sonar',
      sealCost: 2,
      accentHex: '#0ea5c6',
      accentColorNum: 0x1fd5f4,
      trailColorNum: 0x3bf0ff,
      trimColorNum: 0x132c44,
      summary: 'Dorsal conning tower periscope, hydrofoils & prop ducts',
    },
    {
      id: 'sunburst-sovereign',
      name: 'Sovereign Nautilus',
      sealCost: 4,
      accentHex: '#d4821a',
      accentColorNum: 0xffc63d,
      trailColorNum: 0xffe074,
      trimColorNum: 0x263547,
      summary: 'Brass-gilded hydrofoil wings, conning fin & twin turbines',
    },
  ],
  bird: [
    {
      id: 'glade-stock',
      name: 'Washi Plume',
      sealCost: 0,
      accentHex: '#2f6f9e',
      accentColorNum: 0x3b8cc4,
      trailColorNum: 0x7ce6ff,
      trimColorNum: 0xf4f8fc,
      summary: 'Pure hand-folded spirit plumage with serene wind wake',
    },
    {
      id: 'sakura-aero',
      name: 'Sakura Ribbons',
      sealCost: 1,
      accentHex: '#d95b8b',
      accentColorNum: 0xf06d9f,
      trailColorNum: 0xffa6c9,
      trimColorNum: 0xfff0f6,
      summary: 'Flowing blossom silk wing streamers & feather crown',
    },
    {
      id: 'cobalt-pulse',
      name: 'Azure Wind Crest',
      sealCost: 2,
      accentHex: '#0ea5c6',
      accentColorNum: 0x1fd5f4,
      trailColorNum: 0x3bf0ff,
      trimColorNum: 0x132c44,
      summary: 'Layered origami tail fans, spirit brow crest & wind halo',
    },
    {
      id: 'sunburst-sovereign',
      name: 'Golden Phoenix',
      sealCost: 4,
      accentHex: '#d4821a',
      accentColorNum: 0xffc63d,
      trailColorNum: 0xffe074,
      trimColorNum: 0x263547,
      summary: 'Radiant gilded feather crown, silk streamers & sun plumes',
    },
  ],
};

export const GARAGE_SECTION_LABELS_BY_VEHICLE: Record<CourierVehicleId, GarageVehicleSectionLabels> = {
  motorcycle: {
    partsHint: 'Unlocks fork aero, exhausts & shock stabilizers',
    kitsTitle: 'Fairing & Exhaust Kits',
    postersTitle: 'Tank & Fairing Number Plates',
    nitroTitle: 'Exhaust Flame Color',
  },
  car: {
    partsHint: 'Unlocks splitters, GT wings & twin exhausts',
    kitsTitle: 'Widebody & Aero Kits',
    postersTitle: 'GT Livery & Door Stripes',
    nitroTitle: 'Nitro Exhaust Flame',
  },
  rally: {
    partsHint: 'Unlocks bullbars, roof lamps & gravel suspension',
    kitsTitle: 'Rally Raid & Roof Kits',
    postersTitle: 'Rally Door Number Plates',
    nitroTitle: 'Backfire Flame Color',
  },
  hoverboard: {
    partsHint: 'Unlocks under-deck grav-fins & plasma rails',
    kitsTitle: 'Deck & Grav-Fin Kits',
    postersTitle: 'Top-Deck Graphic Art',
    nitroTitle: 'Grav-Thruster Glow',
  },
  drone: {
    partsHint: 'Unlocks rotor shrouds, optics & battery boost',
    kitsTitle: 'Shroud & Gimbal Kits',
    postersTitle: 'Chassis Identification Stencils',
    nitroTitle: 'Rotor LED Accent',
  },
  'classic-plane': {
    partsHint: 'Unlocks cowlings, smoke pods & wing tuning',
    kitsTitle: 'Cowling & Aerobatic Kits',
    postersTitle: 'Wing & Fuselage Roundels',
    nitroTitle: 'Aerobatic Smoke Tint',
  },
  plane: {
    partsHint: 'Unlocks canards, vector nozzles & afterburners',
    kitsTitle: 'Canard & Thruster Kits',
    postersTitle: 'Squadron Wing Markings',
    nitroTitle: 'Afterburner Plasma Color',
  },
  watercraft: {
    partsHint: 'Unlocks hydrofoils, dive planes & prop turbines',
    kitsTitle: 'Hull & Hydrofoil Kits',
    postersTitle: 'Maritime Hull Pennants',
    nitroTitle: 'Turbine Wake Glow',
  },
  bird: {
    partsHint: 'Unlocks spirit crests, silk ribbons & tailwinds',
    kitsTitle: 'Plume & Ribbon Regalia',
    postersTitle: 'Sacred Wing Talismans',
    nitroTitle: 'Spirit Slipstream Aura',
  },
};

export const UPGRADE_STAT_META: Record<
  UpgradeStatKey,
  {
    readonly label: string;
    readonly effectHint: string;
    readonly baseCosts: readonly [number, number, number, number, number];
  }
> = {
  speed: {
    label: 'Speed & Thrust',
    effectHint: 'Higher top speed & boost surge',
    baseCosts: [120, 240, 420, 680, 1050],
  },
  handling: {
    label: 'Handling & Grip',
    effectHint: 'Sharper cornering, air agility & landing window',
    baseCosts: [110, 220, 390, 640, 980],
  },
  suspension: {
    label: 'Cargo Suspension',
    effectHint: 'Absorbs bumps & reduces parcel damage',
    baseCosts: [100, 200, 360, 600, 920],
  },
};

export interface VehiclePhysicsModifiers {
  readonly speedScale: number;
  readonly accelScale: number;
  readonly handlingScale: number;
  readonly landingToleranceScale: number;
  /** Multiplier applied to raw cargo impact damage (1.0 stock -> 0.45 at Lv 5). */
  readonly cargoDamageScale: number;
  /** 0 = Stock, 1 = Sport Aero (total Lv >= 3), 2 = Apex Tuned (total Lv >= 8), 3 = Master (total Lv >= 13). */
  readonly aeroTier: 0 | 1 | 2 | 3;
  readonly suspensionTier: number;
  readonly speedTier: number;
  readonly kit: VisualKitSpec;
  readonly customization: VehicleCustomization;
  readonly paint: VehiclePaintSpec;
  readonly poster: VehiclePosterSpec;
  readonly nitro: VehicleNitroSpec;
  /** Final resolved flame/boost hex number (custom nitro overrides kit default). */
  readonly resolvedNitroColorNum: number;
}

export interface VehicleDisplayStats {
  readonly speedScore: number;
  readonly handlingScore: number;
  readonly protectionScore: number;
  readonly totalLevels: number;
  readonly maxTotalLevels: number;
  readonly evoLabel: string;
}

const ALL_VEHICLE_IDS: readonly CourierVehicleId[] = [
  'hoverboard',
  'car',
  'motorcycle',
  'rally',
  'drone',
  'classic-plane',
  'plane',
  'watercraft',
  'bird',
];

const VEHICLE_BASE_STAT_PROFILE: Record<
  CourierVehicleId,
  { speed: number; handling: number; protection: number }
> = {
  hoverboard: { speed: 58, handling: 66, protection: 56 },
  car: { speed: 62, handling: 58, protection: 68 },
  motorcycle: { speed: 65, handling: 70, protection: 48 },
  rally: { speed: 61, handling: 66, protection: 72 },
  drone: { speed: 54, handling: 72, protection: 56 },
  'classic-plane': { speed: 66, handling: 66, protection: 58 },
  plane: { speed: 70, handling: 56, protection: 54 },
  watercraft: { speed: 68, handling: 68, protection: 64 },
  bird: { speed: 68, handling: 64, protection: 60 },
};

export function isVisualKitId(val: unknown): val is VisualKitId {
  return (
    val === 'glade-stock' ||
    val === 'sakura-aero' ||
    val === 'cobalt-pulse' ||
    val === 'sunburst-sovereign'
  );
}

export function isVehiclePaintId(val: unknown): val is VehiclePaintId {
  return VEHICLE_PAINTS.some((p) => p.id === val);
}

export function isVehiclePosterId(val: unknown): val is VehiclePosterId {
  return VEHICLE_POSTERS.some((p) => p.id === val);
}

export function isVehicleNitroId(val: unknown): val is VehicleNitroId {
  return VEHICLE_NITRO_COLORS.some((n) => n.id === val);
}

export function getVisualKitsForVehicle(vehicleId: CourierVehicleId): readonly VisualKitSpec[] {
  return VEHICLE_VISUAL_KITS_BY_VEHICLE[vehicleId] ?? VISUAL_KITS;
}

export function getVehiclePostersForVehicle(
  vehicleId: CourierVehicleId,
): readonly VehiclePosterSpec[] {
  return VEHICLE_POSTERS_BY_VEHICLE[vehicleId] ?? LEGACY_SHARED_POSTERS;
}

export function getGarageSectionLabelsForVehicle(
  vehicleId: CourierVehicleId,
): GarageVehicleSectionLabels {
  return GARAGE_SECTION_LABELS_BY_VEHICLE[vehicleId] ?? GARAGE_SECTION_LABELS_BY_VEHICLE.car;
}

export function getDefaultPosterIdForVehicle(vehicleId: CourierVehicleId): VehiclePosterId {
  const list = getVehiclePostersForVehicle(vehicleId);
  return list[1]?.id ?? 'none';
}

export function getVehiclePaintSpec(id: VehiclePaintId): VehiclePaintSpec {
  return VEHICLE_PAINTS.find((p) => p.id === id) ?? VEHICLE_PAINTS[0];
}

export function getVehiclePosterSpec(
  id: VehiclePosterId,
  vehicleId?: CourierVehicleId,
): VehiclePosterSpec {
  if (vehicleId) {
    const vehiclePosters = getVehiclePostersForVehicle(vehicleId);
    const direct = vehiclePosters.find((p) => p.id === id);
    if (direct) return direct;
    if (id === 'none') return vehiclePosters[0];
    // Map legacy shared default poster IDs cleanly onto the vehicle's own thematic slot
    const legacyIndex = LEGACY_SHARED_POSTERS.findIndex((p) => p.id === id);
    if (legacyIndex > 0 && vehiclePosters[legacyIndex]) {
      return vehiclePosters[legacyIndex];
    }
    return vehiclePosters[1] ?? vehiclePosters[0];
  }
  return VEHICLE_POSTERS.find((p) => p.id === id) ?? VEHICLE_POSTERS[0];
}

export function getVehicleNitroSpec(id: VehicleNitroId): VehicleNitroSpec {
  return VEHICLE_NITRO_COLORS.find((n) => n.id === id) ?? VEHICLE_NITRO_COLORS[0];
}

export function getVisualKitSpec(
  id: VisualKitId,
  vehicleId?: CourierVehicleId,
): VisualKitSpec {
  const list = vehicleId ? getVisualKitsForVehicle(vehicleId) : VISUAL_KITS;
  return list.find((k) => k.id === id) ?? list[0];
}

export function createDefaultVehicleUpgradeRecord(
  vehicleId?: CourierVehicleId,
): VehicleUpgradeRecord {
  return {
    speed: 0,
    handling: 0,
    suspension: 0,
    unlockedKits: ['glade-stock'],
    equippedKit: 'glade-stock',
    customization: {
      ...DEFAULT_VEHICLE_CUSTOMIZATION,
      posterId: vehicleId ? getDefaultPosterIdForVehicle(vehicleId) : DEFAULT_VEHICLE_CUSTOMIZATION.posterId,
    },
  };
}

export function createDefaultVehicleUpgradeMap(): VehicleUpgradeMap {
  return {
    hoverboard: createDefaultVehicleUpgradeRecord('hoverboard'),
    car: createDefaultVehicleUpgradeRecord('car'),
    motorcycle: createDefaultVehicleUpgradeRecord('motorcycle'),
    rally: createDefaultVehicleUpgradeRecord('rally'),
    drone: createDefaultVehicleUpgradeRecord('drone'),
    'classic-plane': createDefaultVehicleUpgradeRecord('classic-plane'),
    plane: createDefaultVehicleUpgradeRecord('plane'),
    watercraft: createDefaultVehicleUpgradeRecord('watercraft'),
    bird: createDefaultVehicleUpgradeRecord('bird'),
  };
}

function clampLevel(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(MAX_UPGRADE_LEVEL, Math.floor(raw)));
}

function normalizeCustomization(
  raw: unknown,
  vehicleId?: CourierVehicleId,
): VehicleCustomization {
  const defaultPoster = vehicleId
    ? getDefaultPosterIdForVehicle(vehicleId)
    : DEFAULT_VEHICLE_CUSTOMIZATION.posterId;
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_VEHICLE_CUSTOMIZATION, posterId: defaultPoster };
  }
  const c = raw as Record<string, unknown>;
  const rawPoster = isVehiclePosterId(c.posterId) ? c.posterId : defaultPoster;
  const resolvedPosterId = vehicleId ? getVehiclePosterSpec(rawPoster, vehicleId).id : rawPoster;
  return {
    paintId: isVehiclePaintId(c.paintId) ? c.paintId : DEFAULT_VEHICLE_CUSTOMIZATION.paintId,
    posterId: resolvedPosterId,
    nitroId: isVehicleNitroId(c.nitroId) ? c.nitroId : DEFAULT_VEHICLE_CUSTOMIZATION.nitroId,
  };
}

export function normalizeVehicleUpgradeMap(raw: unknown): VehicleUpgradeMap {
  const base = createDefaultVehicleUpgradeMap();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  for (const id of ALL_VEHICLE_IDS) {
    const entry = obj[id];
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const kits = new Set<VisualKitId>(['glade-stock']);
    if (Array.isArray(rec.unlockedKits)) {
      for (const k of rec.unlockedKits) {
        if (isVisualKitId(k)) kits.add(k);
      }
    }
    const equipped =
      isVisualKitId(rec.equippedKit) && kits.has(rec.equippedKit)
        ? rec.equippedKit
        : 'glade-stock';

    base[id] = {
      speed: clampLevel(rec.speed),
      handling: clampLevel(rec.handling),
      suspension: clampLevel(rec.suspension),
      unlockedKits: Array.from(kits),
      equippedKit: equipped,
      customization: normalizeCustomization(rec.customization, id),
    };
  }

  return base;
}

export function getNextStatUpgradeCost(stat: UpgradeStatKey, currentLevel: number): number | null {
  const lv = clampLevel(currentLevel);
  if (lv >= MAX_UPGRADE_LEVEL) return null;
  return UPGRADE_STAT_META[stat].baseCosts[lv];
}

export function computeVehiclePhysicsModifiers(
  record: VehicleUpgradeRecord,
  vehicleId?: CourierVehicleId,
): VehiclePhysicsModifiers {
  const speedLv = clampLevel(record.speed);
  const handlingLv = clampLevel(record.handling);
  const suspensionLv = clampLevel(record.suspension);
  const total = speedLv + handlingLv + suspensionLv;

  const aeroTier: 0 | 1 | 2 | 3 =
    total >= 13 ? 3 : total >= 8 ? 2 : total >= 3 ? 1 : 0;

  const kit = getVisualKitSpec(record.equippedKit, vehicleId);
  const customization = normalizeCustomization(record.customization, vehicleId);
  const paint = getVehiclePaintSpec(customization.paintId);
  const poster = getVehiclePosterSpec(customization.posterId, vehicleId);
  const nitro = getVehicleNitroSpec(customization.nitroId);
  const resolvedNitroColorNum =
    customization.nitroId === 'kit-default' ? kit.trailColorNum : nitro.colorNum;

  return {
    speedScale: 1 + speedLv * 0.048,
    accelScale: 1 + speedLv * 0.065,
    handlingScale: 1 + handlingLv * 0.055,
    landingToleranceScale: 1 + handlingLv * 0.06 + suspensionLv * 0.04,
    cargoDamageScale: Math.max(0.42, Number((1 - suspensionLv * 0.11).toFixed(2))),
    aeroTier,
    suspensionTier: suspensionLv,
    speedTier: speedLv,
    kit,
    customization,
    paint,
    poster,
    nitro,
    resolvedNitroColorNum,
  };
}

export function computeVehicleDisplayStats(
  vehicleId: CourierVehicleId,
  record: VehicleUpgradeRecord,
): VehicleDisplayStats {
  const base = VEHICLE_BASE_STAT_PROFILE[vehicleId];
  const speedLv = clampLevel(record.speed);
  const handlingLv = clampLevel(record.handling);
  const suspensionLv = clampLevel(record.suspension);
  const totalLevels = speedLv + handlingLv + suspensionLv;

  const evoLabel =
    totalLevels >= 13
      ? 'Stage III · Master'
      : totalLevels >= 8
        ? 'Stage II · Apex Aero'
        : totalLevels >= 3
          ? 'Stage I · Sport Tuned'
          : 'Stock Chassis';

  return {
    speedScore: Math.min(100, base.speed + speedLv * 6),
    handlingScore: Math.min(100, base.handling + handlingLv * 6),
    protectionScore: Math.min(100, base.protection + suspensionLv * 7),
    totalLevels,
    maxTotalLevels: MAX_UPGRADE_LEVEL * 3,
    evoLabel,
  };
}

export interface UpgradePurchaseOutcome<TProfile> {
  readonly ok: boolean;
  readonly reason?: string;
  readonly profile: TProfile;
}

export interface UpgradeableProfileLike {
  cash: number;
  sunburstSeals: number;
  vehicleUpgrades: VehicleUpgradeMap;
}

/**
 * Purchases one Cash-funded stat upgrade level (`speed`, `handling`, or `suspension`).
 * Pure & immutable — returns original profile unchanged if unaffordable or maxed.
 */
export function purchaseVehicleStatUpgrade<T extends UpgradeableProfileLike>(
  profile: T,
  vehicleId: CourierVehicleId,
  stat: UpgradeStatKey,
): UpgradePurchaseOutcome<T> {
  const current = profile.vehicleUpgrades[vehicleId] ?? createDefaultVehicleUpgradeRecord(vehicleId);
  const cost = getNextStatUpgradeCost(stat, current[stat]);
  if (cost === null) {
    return { ok: false, reason: 'Already at max level', profile };
  }
  if (profile.cash < cost) {
    return { ok: false, reason: 'Not enough Courier Cash', profile };
  }

  const nextRecord: VehicleUpgradeRecord = {
    ...current,
    [stat]: current[stat] + 1,
  };
  return {
    ok: true,
    profile: {
      ...profile,
      cash: profile.cash - cost,
      vehicleUpgrades: {
        ...profile.vehicleUpgrades,
        [vehicleId]: nextRecord,
      },
    },
  };
}

/**
 * Unlocks (via Sunburst Seals) and/or equips a Prestige Visual Kit on a vehicle.
 * Pure & immutable — returns original profile unchanged if Seals are insufficient.
 */
export function purchaseOrEquipVisualKit<T extends UpgradeableProfileLike>(
  profile: T,
  vehicleId: CourierVehicleId,
  kitId: VisualKitId,
): UpgradePurchaseOutcome<T> {
  const kit = getVisualKitSpec(kitId, vehicleId);
  const current = profile.vehicleUpgrades[vehicleId] ?? createDefaultVehicleUpgradeRecord(vehicleId);
  const alreadyUnlocked = current.unlockedKits.includes(kit.id);

  if (alreadyUnlocked) {
    if (current.equippedKit === kit.id) {
      return { ok: true, profile };
    }
    return {
      ok: true,
      profile: {
        ...profile,
        vehicleUpgrades: {
          ...profile.vehicleUpgrades,
          [vehicleId]: {
            ...current,
            equippedKit: kit.id,
          },
        },
      },
    };
  }

  if (profile.sunburstSeals < kit.sealCost) {
    return {
      ok: false,
      reason: `Requires ${kit.sealCost} Sunburst ${kit.sealCost === 1 ? 'Seal' : 'Seals'}`,
      profile,
    };
  }

  return {
    ok: true,
    profile: {
      ...profile,
      sunburstSeals: profile.sunburstSeals - kit.sealCost,
      vehicleUpgrades: {
        ...profile.vehicleUpgrades,
        [vehicleId]: {
          ...current,
          unlockedKits: [...current.unlockedKits, kit.id],
          equippedKit: kit.id,
        },
      },
    },
  };
}

/**
 * Updates cosmetic paint color, poster/decal livery, or nitro flame color for a vehicle.
 * Pure & immutable — free to restyle anytime in the Courier Garage.
 */
export function updateVehicleCustomization<T extends UpgradeableProfileLike>(
  profile: T,
  vehicleId: CourierVehicleId,
  patch: Partial<VehicleCustomization>,
): T {
  const current = profile.vehicleUpgrades[vehicleId] ?? createDefaultVehicleUpgradeRecord(vehicleId);
  const prevCust = normalizeCustomization(current.customization);
  const nextCust: VehicleCustomization = {
    paintId:
      patch.paintId !== undefined && isVehiclePaintId(patch.paintId)
        ? patch.paintId
        : prevCust.paintId,
    posterId:
      patch.posterId !== undefined && isVehiclePosterId(patch.posterId)
        ? patch.posterId
        : prevCust.posterId,
    nitroId:
      patch.nitroId !== undefined && isVehicleNitroId(patch.nitroId)
        ? patch.nitroId
        : prevCust.nitroId,
  };

  return {
    ...profile,
    vehicleUpgrades: {
      ...profile.vehicleUpgrades,
      [vehicleId]: {
        ...current,
        customization: nextCust,
      },
    },
  };
}
