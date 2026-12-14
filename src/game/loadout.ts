export type FlyerType = 'classic-plane' | 'jet' | 'drone' | 'watercraft' | 'spirit';
export type RiderType = 'hoverboard' | 'scifi-car' | 'classic-kart';
export type RoadVisualType = 'holo-3color' | 'holo-cyan' | 'street-asphalt';

export type LegacyVehicleStyle = 'hover' | 'scifi' | 'classic';

export interface VehicleLoadout {
  flyer: FlyerType;
  rider: RiderType;
  road: RoadVisualType;
}

export const DEFAULT_LOADOUT: VehicleLoadout = {
  flyer: 'drone',
  rider: 'hoverboard',
  road: 'holo-3color',
};

export interface LoadoutOptionMeta<T extends string> {
  id: T;
  label: string;
  shortLabel: string;
  tagline: string;
  accentHex: string;
}

export const FLYER_OPTIONS: readonly LoadoutOptionMeta<FlyerType>[] = [
  {
    id: 'classic-plane',
    label: 'Classic Plane',
    shortLabel: 'Classic Plane',
    tagline: 'Original sky-courier prop monoplane · crisp banking turns',
    accentHex: '#f97316',
  },
  {
    id: 'jet',
    label: 'Sci-Fi Jet',
    shortLabel: 'Sci-Fi Jet',
    tagline: 'Forward-swept delta interceptor · hydro-transform',
    accentHex: '#38bdf8',
  },
  {
    id: 'drone',
    label: 'Holo Drone',
    shortLabel: 'Drone',
    tagline: 'Quad-duct agile scout · crisp holo wake',
    accentHex: '#22d3ee',
  },
  {
    id: 'watercraft',
    label: 'Aqua Hydro-Sub',
    shortLabel: 'Hydro-Sub',
    tagline: 'Hydrofoil sub-craft · skims waves & dives effortlessly',
    accentHex: '#14b8a6',
  },
  {
    id: 'spirit',
    label: 'Sky Spirit',
    shortLabel: 'Sky Spirit',
    tagline: 'Winged glide creature · wind ribbons',
    accentHex: '#f59e0b',
  },
];

export const RIDER_OPTIONS: readonly LoadoutOptionMeta<RiderType>[] = [
  {
    id: 'hoverboard',
    label: 'Aero Hoverboard',
    shortLabel: 'Hoverboard',
    tagline: 'Fluid surf carving · backflips & perfect landings',
    accentHex: '#22d3ee',
  },
  {
    id: 'scifi-car',
    label: 'Sci-Fi Hypercar',
    shortLabel: 'Hypercar',
    tagline: 'Magnetic drift turbine · aquatic sub-mode',
    accentHex: '#60a5fa',
  },
  {
    id: 'classic-kart',
    label: 'Classic Street Kart',
    shortLabel: 'Street Kart',
    tagline: 'Tight mechanical grip · drift boost',
    accentHex: '#fbbf24',
  },
];

export const ROAD_OPTIONS: readonly LoadoutOptionMeta<RoadVisualType>[] = [
  {
    id: 'holo-3color',
    label: '3-Color Holo Ink',
    shortLabel: '3-Color Holo',
    tagline: 'Cyan Speed · Gold Perfect+ · Emerald Grip (Ink Meter)',
    accentHex: '#34d399',
  },
  {
    id: 'holo-cyan',
    label: 'Cyan Holo Ribbon',
    shortLabel: 'Cyan Holo',
    tagline: 'Pure cyan holographic track · unlimited ink',
    accentHex: '#22d3ee',
  },
  {
    id: 'street-asphalt',
    label: 'Street Asphalt',
    shortLabel: 'Street Road',
    tagline: 'Painted urban road · graffiti aerosol spray',
    accentHex: '#facc15',
  },
];

export function isFlyerType(value: unknown): value is FlyerType {
  return (
    value === 'classic-plane' ||
    value === 'jet' ||
    value === 'drone' ||
    value === 'watercraft' ||
    value === 'spirit'
  );
}

export function isRiderType(value: unknown): value is RiderType {
  return value === 'hoverboard' || value === 'scifi-car' || value === 'classic-kart';
}

export function isRoadVisualType(value: unknown): value is RoadVisualType {
  return value === 'holo-3color' || value === 'holo-cyan' || value === 'street-asphalt';
}

export function loadoutFromLegacyStyle(style: LegacyVehicleStyle): VehicleLoadout {
  if (style === 'scifi') {
    return { flyer: 'jet', rider: 'scifi-car', road: 'holo-cyan' };
  }
  if (style === 'classic') {
    return { flyer: 'spirit', rider: 'classic-kart', road: 'street-asphalt' };
  }
  return { flyer: 'drone', rider: 'hoverboard', road: 'holo-3color' };
}

export function legacyStyleFromLoadout(loadout: VehicleLoadout): LegacyVehicleStyle {
  if (loadout.rider === 'hoverboard' || loadout.road === 'holo-3color') {
    return 'hover';
  }
  if (loadout.flyer === 'jet' || loadout.rider === 'scifi-car' || loadout.road === 'holo-cyan') {
    return 'scifi';
  }
  return 'classic';
}

export function normalizeLoadout(partial?: Partial<VehicleLoadout> | null): VehicleLoadout {
  return {
    flyer: isFlyerType(partial?.flyer) ? partial.flyer : DEFAULT_LOADOUT.flyer,
    rider: isRiderType(partial?.rider) ? partial.rider : DEFAULT_LOADOUT.rider,
    road: isRoadVisualType(partial?.road) ? partial.road : DEFAULT_LOADOUT.road,
  };
}

export function formatLoadoutSummary(loadout: VehicleLoadout): string {
  const f = FLYER_OPTIONS.find((o) => o.id === loadout.flyer)?.shortLabel ?? loadout.flyer;
  const r = RIDER_OPTIONS.find((o) => o.id === loadout.rider)?.shortLabel ?? loadout.rider;
  const rd = ROAD_OPTIONS.find((o) => o.id === loadout.road)?.shortLabel ?? loadout.road;
  return `${f} · ${r} · ${rd}`;
}
