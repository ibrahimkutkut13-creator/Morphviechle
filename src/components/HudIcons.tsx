import React from 'react';
import type { CourierVehicleId } from '../game/deliveryMode';
import type { MorphTerrain } from '../game/deliverySettings';
import type { GameMode } from '../game/FlightWorld';

interface IconProps {
  size?: number;
  className?: string;
}

/** Crisp geometric silhouette icons for each of the 7 morphable vehicles */
export const VehicleIcon: React.FC<IconProps & { vehicleId: CourierVehicleId }> = ({
  vehicleId,
  size = 16,
  className = '',
}) => {
  switch (vehicleId) {
    case 'motorcycle':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <circle cx="5.5" cy="16.5" r="3" />
          <circle cx="18.5" cy="16.5" r="3" />
          <path d="M5.5 16.5L10 10h4.5l4 6.5" />
          <path d="M13 6.5h3l1.5 3.5" />
          <path d="M8.5 13h5" />
        </svg>
      );
    case 'car':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M3 15l1.8-4.5C5.2 9.5 6.2 9 7.3 9h9.4c1.1 0 2.1.5 2.5 1.5L21 15v2.5h-2" />
          <path d="M3 15v2.5h2" />
          <circle cx="7.5" cy="17.5" r="2" />
          <circle cx="16.5" cy="17.5" r="2" />
          <path d="M9.5 17.5h5" />
        </svg>
      );
    case 'hoverboard':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M3.5 13.5c3-2.5 14-2.5 17 0-2 2-15 2-17 0z" />
          <path d="M7.5 18h3" />
          <path d="M13.5 18h3" />
          <path d="M10 8l2-3 2 3" />
        </svg>
      );
    case 'rally':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M3 14.5h18v-2.5l-3-4H8l-2.5 3.5L3 12v2.5z" />
          <path d="M18.5 8l2.5-2" />
          <circle cx="7" cy="17.5" r="2.3" />
          <circle cx="17" cy="17.5" r="2.3" />
        </svg>
      );
    case 'classic-plane':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M12 3v18" />
          <path d="M9.5 3.5h5" />
          <path d="M3 10.5h18" />
          <path d="M8.5 18.5h7" />
        </svg>
      );
    case 'plane':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M21 12l-7-2.5V4l-2.5 1v4.5L5 8l-2 1.5L7 12l-4 2.5L5 16l6.5-1.5V19l2.5 1v-5.5L21 12z" />
        </svg>
      );
    case 'drone':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <circle cx="6" cy="7" r="2.5" />
          <circle cx="18" cy="7" r="2.5" />
          <circle cx="6" cy="17" r="2.5" />
          <circle cx="18" cy="17" r="2.5" />
          <path d="M8 9l8 6M16 9l-8 6" />
          <rect x="9.5" y="9.5" width="5" height="5" rx="1" />
        </svg>
      );
    case 'watercraft':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M3 13c2.5-3.5 7.5-4.5 13-3.5 2.5.5 4.5 1.8 5 3.5-2 2-6 3-11 3-3.2 0-5.6-1-7-3z" />
          <path d="M11 9.5l2-3.5h2.5l-1 3.5" />
          <path d="M4 19c2-1.2 4-1.2 6 0s4 1.2 6 0 4-1.2 5 0" />
        </svg>
      );
    case 'bird':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M3 10.5c3.5-4 7-3.5 9 1.5 2-5 5.5-5.5 9-1.5-3 3-6 5.5-9 7.5-3-2-6-4.5-9-7.5z" />
        </svg>
      );
  }
};

/** Minimal geometric icon for each of the 4 morph terrains */
export const TerrainIcon: React.FC<IconProps & { terrain: MorphTerrain }> = ({
  terrain,
  size = 13,
  className = '',
}) => {
  switch (terrain) {
    case 'road':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M7 3L4 21M17 3l3 18" />
          <path d="M12 6v3M12 13v4" />
        </svg>
      );
    case 'offroad':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M3 19l6.5-11 4.5 7 3-4.5L21 19H3z" />
        </svg>
      );
    case 'air':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M4 10h11a3 3 0 1 0-3-3" />
          <path d="M3 15h14a3 3 0 1 1-3 3" />
        </svg>
      );
    case 'water':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M2 10c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
          <path d="M2 16c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
        </svg>
      );
  }
};

/** Game mode icons for the ultra-compact title mode strip */
export const ModeIcon: React.FC<IconProps & { mode: GameMode }> = ({
  mode,
  size = 15,
  className = '',
}) => {
  switch (mode) {
    case 'delivery':
      return <ParcelIcon size={size} className={className} />;
    case 'journey':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    case 'freedrift':
      return <TerrainIcon terrain="air" size={size} className={className} />;
    case 'inkroad':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M4 18c3-7 6-11 8-11s2 5 4 5 3-3 4-6" />
          <circle cx="4" cy="18" r="1.5" fill="currentColor" />
        </svg>
      );
    case 'skyclimb':
      return <TerrainIcon terrain="offroad" size={size} className={className} />;
  }
};

export const ParcelIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
    <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
  </svg>
);

export const ShieldIcon: React.FC<IconProps> = ({ size = 13, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" />
  </svg>
);

export const BatteryIcon: React.FC<IconProps> = ({ size = 14, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="2.5" y="7" width="16.5" height="10" rx="2" />
    <path d="M21.5 10.5v3" />
    <path d="M11 9.5l-2 2.5h3.5l-2 2.5" />
  </svg>
);

export const FuelIcon: React.FC<IconProps> = ({ size = 14, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 3c2.5 3.5 5.5 6.8 5.5 10.5a5.5 5.5 0 1 1-11 0C6.5 9.8 9.5 6.5 12 3z" />
  </svg>
);

export const BoltIcon: React.FC<IconProps> = ({ size = 13, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M13.5 2L5 13h6l-1.5 9L19 11h-6l.5-9z" />
  </svg>
);

export const ThrowIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M4 17c2.5-7 8-10 15-8" />
    <path d="M15 5l4 4-4.5 2.5" />
    <rect x="3" y="16" width="5" height="5" rx="1" />
  </svg>
);

export const RefreshIcon: React.FC<IconProps> = ({ size = 14, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M20 11a8 8 0 1 0 2 5.3" />
    <path d="M20 4v7h-7" />
  </svg>
);

export const GarageIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-5.6 5.6a1.5 1.5 0 0 0 2.1 2.1l5.6-5.6a4 4 0 0 0 5.4-5.4l-2.3 2.3-2.1-2.1 2.3-2.3z" />
  </svg>
);

export const SlidersIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="4" y1="12" x2="20" y2="12" />
    <line x1="4" y1="18" x2="20" y2="18" />
    <circle cx="9" cy="6" r="2" fill="currentColor" />
    <circle cx="15" cy="12" r="2" fill="currentColor" />
    <circle cx="11" cy="18" r="2" fill="currentColor" />
  </svg>
);

export const PlayIcon: React.FC<IconProps> = ({ size = 14, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M6.5 4.8L19.5 12L6.5 19.2V4.8Z" />
  </svg>
);
