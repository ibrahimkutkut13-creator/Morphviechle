import React, { useEffect } from 'react';
import type { DeliveryHudSnapshot } from '../game/FlightWorld';
import { renderDeliveryMinimap } from '../game/deliveryMinimap';
import { getCourierVehicleSpec } from '../game/deliveryMode';
import { computeDynamicSpeedlineOpacity } from '../game/deliveryVfxState';
import {
  BatteryIcon,
  BoltIcon,
  FuelIcon,
  ParcelIcon,
  ShieldIcon,
  TerrainIcon,
  ThrowIcon,
  VehicleIcon,
} from './HudIcons';

interface DeliveryHudOverlayProps {
  delivery: DeliveryHudSnapshot;
  touchEnabled: boolean;
  minimapCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  onTriggerMorph?: () => void;
}

function formatCompactClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

const SPEEDLINE_RAYS: readonly {
  angleDeg: number;
  innerPct: number;
  outerPct: number;
  halfWidth: number;
  alpha: number;
  isInnerDart: boolean;
}[] = [
  ...Array.from({ length: 44 }, (_, idx) => {
    const angleDeg = idx * (360 / 44) + (idx % 2 === 0 ? 1.2 : -1.5);
    const innerPct = 44.5 + (idx % 4) * 2.5;
    const outerPct = 74;
    const halfWidth = idx % 3 === 0 ? 0.62 : 0.34;
    const alpha = idx % 2 === 0 ? 0.86 : 0.54;
    return { angleDeg, innerPct, outerPct, halfWidth, alpha, isInnerDart: false };
  }),
  ...Array.from({ length: 18 }, (_, idx) => {
    const angleDeg = idx * 20 + 6.5;
    const innerPct = 47.5 + (idx % 3) * 2.2;
    const outerPct = 71;
    const halfWidth = 0.22;
    const alpha = 0.92;
    return { angleDeg, innerPct, outerPct, halfWidth, alpha, isInnerDart: true };
  }),
];

export const DeliveryHudOverlay: React.FC<DeliveryHudOverlayProps> = ({
  delivery,
  touchEnabled,
  minimapCanvasRef,
  onTriggerMorph,
}) => {
  const {
    contract,
    vehicleId,
    currentStopIndex,
    totalStops,
    elapsedTime,
    packageCondition,
    conditionGhost,
    expressGuarantee,
    expressStillValid,
    distanceRemaining,
    relativeBearingRad,
    playerX,
    playerZ,
    playerYaw,
    parkProgress,
    parkPrompt,
    wheelieActive,
    driftTier,
    aerialBand,
    bubbleWrapActive,
    smokeAlpha,
    glitchInverted,
    apexActive,
    lowGActive,
    lowGWarning,
    activePickups,
    speedKmh,
    flowMeter,
    flowTier,
    flowColorHex,
    flowSpeedlineIntensity,
    empActive,
    iceTiresActive,
    hyperTorqueActive,
    vfxEdgeKind,
    vfxEdgeColor,
    vfxEdgeAlpha,
    vfxImpactFlashAlpha,
    vfxImpactFlashColor,
    vfxCallouts,
    dropMode,
    throwInRange,
    throwLocked,
    throwInFlight,
    skillPoints,
    morphCost,
    morphCanAfford,
    morphEnabled,
    morphCurrentTerrain,
    morphRoadVehicle,
    morphOffroadVehicle,
    morphAirVehicle,
    morphWaterVehicle,
    morphWindowActive,
    morphWindowTerrain,
    morphTargetVehicleId,
    morphAvailableTargetId,
    morphAvailableTerrain,
    morphWindowRemainingSec,
    morphWindowDurationSec,
    morphPerfectCutoffSec,
    morphGreatCutoffSec,
    morphInProgressTargetId,
    vehicleResourceKind,
    vehicleResourceLevel,
    vehicleResourceLow,
    vehicleResourceDepleted,
    vehicleResourceRecovering,
    activeStopTerrain,
    requirementStatus,
    postMorphPenaltyActive,
  } = delivery;

  useEffect(() => {
    const canvas = minimapCanvasRef.current;
    if (!canvas) return;
    renderDeliveryMinimap(canvas, {
      contract,
      currentStopIndex,
      playerX,
      playerZ,
      playerYaw,
      elapsed: elapsedTime,
      highlightSkyFuel:
        vehicleId === 'plane' ||
        vehicleId === 'classic-plane' ||
        vehicleId === 'watercraft' ||
        vehicleId === 'bird',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minimapCanvasRef, contract.id]);

  const vehicle = getCourierVehicleSpec(vehicleId);
  const conditionPct = Math.max(0, Math.min(100, Math.round(packageCondition)));
  const ghostPct = Math.max(conditionPct, Math.min(100, Math.round(conditionGhost)));
  const conditionColor =
    conditionPct >= 75 ? '#35c989' : conditionPct >= 42 ? '#f4be37' : '#ef5b47';

  const bearingDeg = (-relativeBearingRad * 180) / Math.PI;
  const displayStopNum = Math.min(totalStops, currentStopIndex + 1);
  const parkPct = Math.max(0, Math.min(100, Math.round(parkProgress * 100)));
  const resourcePct = Math.max(0, Math.min(100, Math.round(vehicleResourceLevel)));
  const resourceColor = vehicleResourceDepleted
    ? '#ef5b47'
    : vehicleResourceRecovering
      ? '#4ac7de'
      : vehicleResourceLow
        ? '#f59e3d'
        : vehicleResourceKind === 'battery'
          ? '#35c989'
          : vehicleResourceKind === 'charge'
            ? '#4ac7de'
            : vehicleResourceKind === 'stamina'
              ? '#36c7b4'
              : '#f4be37';
  const resourceTitle =
    vehicleResourceKind === 'gas'
      ? 'Gas Tank'
      : vehicleResourceKind === 'charge'
        ? 'Mag-Cell Charge'
        : vehicleResourceKind === 'fuel'
          ? 'Aviation Fuel'
          : vehicleResourceKind === 'battery'
            ? 'Drone Battery'
            : 'Spirit Stamina';
  const flowPct = Math.max(0, Math.min(100, Math.round(flowMeter)));

  const lowSkimActiveNow =
    aerialBand === 'low' &&
    (vehicleId === 'plane' ||
      vehicleId === 'classic-plane' ||
      vehicleId === 'watercraft' ||
      vehicleId === 'bird');
  const effectiveSpeedlineOpacity = computeDynamicSpeedlineOpacity({
    speedKmh,
    flowSpeedlineIntensity,
    apexActive,
    wheelieOrDriftActive: wheelieActive || driftTier > 0,
    lowSkimActive: lowSkimActiveNow,
  });
  const speedlineTint = apexActive ? '#f4be37' : flowColorHex;

  const morphTargetSpec = morphTargetVehicleId ? getCourierVehicleSpec(morphTargetVehicleId) : null;
  const morphAvailableSpec = morphAvailableTargetId
    ? getCourierVehicleSpec(morphAvailableTargetId)
    : null;
  const morphElapsedSec = Math.max(0, morphWindowDurationSec - morphWindowRemainingSec);
  const morphRemainingPct =
    morphWindowDurationSec > 0
      ? Math.max(0, Math.min(100, (morphWindowRemainingSec / morphWindowDurationSec) * 100))
      : 0;
  const morphInPerfectZone = morphWindowActive && morphElapsedSec <= morphPerfectCutoffSec;
  const morphInGreatZone =
    morphWindowActive &&
    !morphInPerfectZone &&
    morphElapsedSec <= morphGreatCutoffSec;
  const morphPerfectZonePct =
    morphWindowDurationSec > 0
      ? Math.min(45, Math.round((morphPerfectCutoffSec / morphWindowDurationSec) * 100))
      : 33;
  const morphGreatZonePct =
    morphWindowDurationSec > 0
      ? Math.min(
          65,
          Math.round(((morphGreatCutoffSec - morphPerfectCutoffSec) / morphWindowDurationSec) * 100),
        )
      : 36;
  const morphTierBarColor = !morphCanAfford
    ? '#9ca6b5'
    : morphInPerfectZone
      ? '#f4be37'
      : morphInGreatZone
        ? '#4ac7de'
        : '#ef5b47';

  const morphDeckSlots = [
    { terrain: 'road' as const, vid: morphRoadVehicle, accent: '#f4be37' },
    { terrain: 'offroad' as const, vid: morphOffroadVehicle, accent: '#35c989' },
    { terrain: 'air' as const, vid: morphAirVehicle, accent: '#4ac7de' },
    { terrain: 'water' as const, vid: morphWaterVehicle, accent: '#36c7b4' },
  ];

  const stopTerrainColor =
    activeStopTerrain === 'air'
      ? '#4ac7de'
      : activeStopTerrain === 'water'
        ? '#36c7b4'
        : activeStopTerrain === 'offroad'
          ? '#35c989'
          : '#f4be37';

  const clampedSmoke = Math.max(0, Math.min(1, smokeAlpha));

  const steadyEdgeColor = apexActive
    ? '#f4be37'
    : glitchInverted
      ? '#c026d3'
      : empActive
        ? '#38bdf8'
        : iceTiresActive
          ? '#60a5fa'
          : hyperTorqueActive
            ? '#f97316'
            : lowGActive
              ? '#8b5cf6'
              : null;
  const activeEdgeColor = vfxEdgeAlpha > 0.04 ? vfxEdgeColor : steadyEdgeColor;
  const activeEdgeAlpha = Math.max(
    vfxEdgeAlpha * 0.55,
    steadyEdgeColor ? (apexActive ? 0.36 : 0.28) : 0,
  );
  const showCornerBrackets =
    glitchInverted || empActive || iceTiresActive || hyperTorqueActive || apexActive || lowGActive;
  const cornerAccent = steadyEdgeColor ?? vfxEdgeColor;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Peripheral Screen-Edge VFX Treatment */}
      {(activeEdgeAlpha > 0.02 || showCornerBrackets) && activeEdgeColor && (
        <div
          data-testid="hud-vfx-edge"
          data-edge-kind={vfxEdgeAlpha > 0.04 ? vfxEdgeKind : steadyEdgeColor ? 'steady' : 'none'}
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
        >
          <div
            className="absolute inset-0"
            style={{
              opacity: Math.min(0.85, activeEdgeAlpha),
              background: `radial-gradient(ellipse 76% 74% at 50% 50%, rgba(0, 0, 0, 0) 64%, ${activeEdgeColor}48 88%, ${activeEdgeColor}90 100%)`,
              transition: 'opacity 140ms ease-out',
            }}
          />
          {showCornerBrackets && (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full"
            >
              <path
                d="M 1.2 8.5 L 1.2 1.2 L 6.5 1.2 M 93.5 1.2 L 98.8 1.2 L 98.8 8.5 M 1.2 91.5 L 1.2 98.8 L 6.5 98.8 M 93.5 98.8 L 98.8 98.8 L 98.8 91.5"
                fill="none"
                stroke={cornerAccent}
                strokeWidth="0.65"
                strokeOpacity="0.82"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </div>
      )}

      {/* Brief Peripheral Impact Hit-Confirm Rim Flash */}
      {vfxImpactFlashAlpha > 0.02 && (
        <div
          data-testid="hud-vfx-impact-flash"
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            opacity: Math.min(0.88, vfxImpactFlashAlpha),
            background: `radial-gradient(ellipse 74% 72% at 50% 50%, rgba(255, 255, 255, 0) 68%, ${vfxImpactFlashColor}66 90%, #ffffffb8 100%)`,
          }}
        />
      )}

      {/* Peripheral Anime Speed-Lines */}
      {effectiveSpeedlineOpacity > 0.02 && (
        <div
          data-testid="hud-flow-speedlines"
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none overflow-hidden"
          style={{
            opacity: effectiveSpeedlineOpacity,
            transition: 'opacity 140ms ease-out',
          }}
        >
          {effectiveSpeedlineOpacity > 0.22 && (
            <div
              className="absolute inset-0"
              style={{
                opacity: Math.min(0.62, (effectiveSpeedlineOpacity - 0.22) * 0.85),
                background: `radial-gradient(ellipse 74% 72% at 50% 50%, rgba(255,255,255,0) 66%, ${speedlineTint}2e 88%, ${speedlineTint}66 100%)`,
              }}
            />
          )}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            {[0, 1].map((phase) => (
              <g
                key={phase}
                className={phase === 0 ? 'hud-speedlines-a' : 'hud-speedlines-b'}
              >
                {SPEEDLINE_RAYS.map((ray, i) => {
                  if (i % 2 !== phase) return null;
                  const rad = (ray.angleDeg * Math.PI) / 180;
                  const cos = Math.cos(rad);
                  const sin = Math.sin(rad);
                  const px = -sin;
                  const py = cos;
                  const tipX = 50 + cos * ray.innerPct;
                  const tipY = 50 + sin * ray.innerPct;
                  const baseX = 50 + cos * ray.outerPct;
                  const baseY = 50 + sin * ray.outerPct;
                  const b1x = baseX + px * ray.halfWidth;
                  const b1y = baseY + py * ray.halfWidth;
                  const b2x = baseX - px * ray.halfWidth;
                  const b2y = baseY - py * ray.halfWidth;
                  return (
                    <polygon
                      key={i}
                      points={`${tipX.toFixed(2)},${tipY.toFixed(2)} ${b1x.toFixed(2)},${b1y.toFixed(2)} ${b2x.toFixed(2)},${b2y.toFixed(2)}`}
                      fill={ray.isInnerDart || i % 3 === 0 ? '#ffffff' : speedlineTint}
                      fillOpacity={(
                        ray.alpha *
                        (ray.isInnerDart
                          ? 0.54 + effectiveSpeedlineOpacity * 0.44
                          : 0.46 + effectiveSpeedlineOpacity * 0.48)
                      ).toFixed(2)}
                    />
                  );
                })}
              </g>
            ))}
          </svg>
        </div>
      )}

      {/* Smoke Canister Center-Screen Vision Block */}
      {clampedSmoke > 0.01 && (
        <div
          data-testid="hud-smoke-overlay"
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            opacity: clampedSmoke,
            transition: 'opacity 140ms linear',
          }}
        >
          <div
            className="absolute inset-0"
            style={{
              background: [
                'radial-gradient(ellipse 31% 33% at 50% 50%, rgba(36, 30, 26, 0.96) 0%, rgba(48, 40, 34, 0.90) 42%, rgba(62, 52, 44, 0.56) 68%, rgba(62, 52, 44, 0) 100%)',
                'radial-gradient(circle at 41% 46%, rgba(32, 26, 22, 0.92) 0%, rgba(52, 44, 37, 0.62) 22%, rgba(52, 44, 37, 0) 38%)',
                'radial-gradient(circle at 59% 54%, rgba(54, 45, 36, 0.90) 0%, rgba(72, 60, 48, 0.55) 20%, rgba(72, 60, 48, 0) 35%)',
              ].join(', '),
            }}
          />
        </div>
      )}

      {/* TOP-LEFT: Unified Compact Sumi Lacquer Telemetry Plate + 4-Terrain Morph Dock */}
      <div className="absolute top-2.5 left-2.5 sm:top-4 sm:left-4 flex flex-col items-start gap-1.5">
        {/* Single Unified Cargo & Energy Plate (replaces stacked pill soup) */}
        <div
          className="kaze-hud rounded-xl px-2 py-1.5 sm:px-2.5 sm:py-2 flex flex-col gap-1 sm:gap-1.5 w-[112px] sm:w-[172px]"
          style={{
            borderColor: apexActive
              ? '#f4be37'
              : bubbleWrapActive
                ? '#35c989'
                : vehicleResourceDepleted
                  ? '#ef5b47'
                  : undefined,
          }}
        >
          {/* Row 1: Cargo Integrity */}
          <div
            data-testid="hud-cargo-card"
            className="flex items-center gap-1.5 sm:gap-2"
          >
            <span style={{ color: conditionColor }} className="shrink-0">
              <ParcelIcon size={12} />
            </span>
            <div className="relative flex-1 h-1.5 rounded-sm overflow-hidden bg-white/15">
              <div
                className="absolute inset-y-0 left-0 rounded-sm"
                style={{
                  width: `${ghostPct}%`,
                  backgroundColor: 'rgba(239, 91, 71, 0.55)',
                }}
              />
              <div
                className={`absolute inset-y-0 left-0 rounded-sm transition-[width] duration-100 ${bubbleWrapActive ? 'hud-bar-sheen' : ''}`}
                style={{
                  width: `${conditionPct}%`,
                  backgroundColor: conditionColor,
                }}
              />
            </div>
            <span
              data-testid="hud-cargo-condition"
              className="text-[10px] sm:text-[11px] font-extrabold tabular-nums leading-none w-7 sm:w-8 text-right shrink-0"
              style={{ color: conditionColor }}
            >
              {conditionPct}%
            </span>
            {bubbleWrapActive && (
              <span
                data-testid="hud-shield-badge"
                title="Bubble-Wrap Shield"
                className="text-[#35c989] shrink-0"
              >
                <ShieldIcon size={12} />
              </span>
            )}
            {expressGuarantee && expressStillValid && (
              <span
                title="2x Express Active"
                className="text-[10px] font-extrabold text-[#f4be37] tabular-nums leading-none shrink-0"
              >
                2×
              </span>
            )}
            <span data-testid="hud-active-vehicle" className="sr-only">
              {morphInProgressTargetId ?? vehicle.shortName}
            </span>
          </div>

          {/* Row 2: Vehicle Energy (Gas / Charge / Fuel / Battery / Stamina) */}
          <div
            data-testid="hud-vehicle-resource"
            data-resource-kind={vehicleResourceKind}
            title={`${resourceTitle} (${resourcePct}%)`}
            className="flex items-center gap-1.5 sm:gap-2"
          >
            <span className="shrink-0" style={{ color: resourceColor }}>
              {vehicleResourceKind === 'battery' ? (
                <BatteryIcon size={13} />
              ) : vehicleResourceKind === 'charge' ? (
                <BoltIcon size={13} />
              ) : vehicleResourceKind === 'stamina' ? (
                <TerrainIcon terrain="water" size={13} />
              ) : (
                <FuelIcon size={13} />
              )}
            </span>
            <div className="flex-1 h-1.5 rounded-sm overflow-hidden bg-white/15">
              <div
                className={`h-full rounded-sm transition-[width] duration-100 ${vehicleResourceRecovering ? 'hud-bar-sheen' : ''}`}
                style={{
                  width: `${resourcePct}%`,
                  backgroundColor: resourceColor,
                }}
              />
            </div>
            <span
              data-testid={
                vehicleId === 'drone'
                  ? 'hud-drone-battery'
                  : vehicleId === 'plane' || vehicleId === 'classic-plane'
                    ? 'hud-plane-fuel'
                    : 'hud-vehicle-resource-pct'
              }
              className="text-[10px] sm:text-[11px] font-extrabold tabular-nums leading-none w-7 sm:w-8 text-right shrink-0"
              style={{ color: vehicleResourceDepleted ? '#fca5a5' : '#ece7dc' }}
            >
              {resourcePct}%
            </span>
          </div>
        </div>

        {/* 4-Terrain Crisp Morph Dock */}
        {morphEnabled && (
          <div
            data-testid="hud-morph-deck"
            className="kaze-hud pointer-events-auto rounded-xl p-1 flex items-center gap-1"
          >
            {morphDeckSlots.map((slot) => {
              const isCurrentVehicle = slot.vid === vehicleId;
              const isWindowTarget =
                (morphWindowActive && morphWindowTerrain === slot.terrain) ||
                (!morphWindowActive && morphAvailableTerrain === slot.terrain);
              const isCurrentTerrain = morphCurrentTerrain === slot.terrain;
              const spec = getCourierVehicleSpec(slot.vid);
              return (
                <button
                  key={slot.terrain}
                  type="button"
                  tabIndex={-1}
                  data-testid={`hud-morph-slot-${slot.terrain}`}
                  data-active={isCurrentVehicle ? 'true' : 'false'}
                  title={`${spec.shortName} (${slot.terrain})`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (isWindowTarget) onTriggerMorph?.();
                  }}
                  className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all ${
                    isWindowTarget && morphCanAfford ? 'hud-callout-pop cursor-pointer' : 'cursor-default'
                  }`}
                  style={{
                    backgroundColor:
                      isWindowTarget && morphCanAfford
                        ? '#f4be37'
                        : isCurrentVehicle
                          ? slot.accent
                          : 'rgba(255, 255, 255, 0.06)',
                    color:
                      (isWindowTarget && morphCanAfford) || isCurrentVehicle
                        ? '#171c24'
                        : isCurrentTerrain
                          ? '#fffdf8'
                          : 'rgba(255, 253, 248, 0.45)',
                  }}
                >
                  <VehicleIcon vehicleId={slot.vid} size={13} />
                </button>
              );
            })}
            <span
              data-testid="hud-skill-points"
              data-morph-ready={morphCanAfford ? 'true' : 'false'}
              title={`Trick Points: ${Math.round(skillPoints)} / ${morphCost} SP to Morph`}
              className="pl-1 pr-1.5 flex items-center gap-0.5 text-[10.5px] font-extrabold tabular-nums leading-none"
              style={{ color: morphCanAfford ? '#f4be37' : '#b7c0ce' }}
            >
              <BoltIcon size={10} />
              {Math.round(skillPoints)}/{morphCost}
            </span>
          </div>
        )}
      </div>

      {/* TOP-CENTER: Crisp Route Compass Plate + Floating Callout */}
      <div className="fixed top-2.5 sm:top-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
        <div
          data-testid="hud-stop-compass"
          className="kaze-hud rounded-xl px-2 py-1.5 sm:px-3.5 sm:py-2 flex items-center gap-1.5 sm:gap-2.5 text-[#fffdf8]"
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            className="transition-transform duration-100 ease-out shrink-0"
            style={{ transform: `rotate(${bearingDeg.toFixed(1)}deg)` }}
            aria-hidden="true"
          >
            <path
              d="M12 3L19 19L12 15.2L5 19L12 3Z"
              fill="#f4be37"
              stroke="#171c24"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>

          <span
            data-testid="hud-stop-terrain-hint"
            title={activeStopTerrain}
            style={{ color: stopTerrainColor }}
            className="shrink-0"
          >
            <TerrainIcon terrain={activeStopTerrain} size={12} />
          </span>

          <span
            data-testid="hud-delivery-stop-counter"
            className="font-display text-[11px] sm:text-xs font-extrabold text-[#f4be37] tabular-nums leading-none"
          >
            {displayStopNum}/{totalStops}
          </span>

          <span className="w-px h-3 bg-white/15 shrink-0" aria-hidden="true" />

          <span
            data-testid="hud-delivery-distance"
            className="font-display text-[11px] sm:text-xs font-extrabold text-[#fffdf8] tabular-nums leading-none"
          >
            {Math.max(0, Math.round(distanceRemaining))}m
          </span>

          <span className="hidden sm:inline w-px h-3 bg-white/15 shrink-0" aria-hidden="true" />

          <span
            data-testid="hud-delivery-timer"
            className="hidden sm:inline text-xs font-bold text-[#c9c3b6] tabular-nums leading-none"
          >
            {formatCompactClock(elapsedTime)}
          </span>
        </div>

        {/* Live Contract Requirement Goal Strip */}
        <div
          data-testid="hud-contract-requirement"
          data-requirement-state={requirementStatus.status}
          title={contract.requirement.ruleSummary}
          className="kaze-hud rounded-lg px-2.5 py-1 flex items-center gap-1.5 text-[10.5px] font-bold leading-none tabular-nums"
          style={{
            borderColor:
              requirementStatus.status === 'missed'
                ? '#ef5b47'
                : requirementStatus.status === 'on-track'
                  ? '#35c989'
                  : requirementStatus.status === 'open'
                    ? 'rgba(255,255,255,0.18)'
                    : requirementStatus.accentHex,
          }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{
              backgroundColor:
                requirementStatus.status === 'missed'
                  ? '#ef5b47'
                  : requirementStatus.status === 'on-track'
                    ? '#35c989'
                    : requirementStatus.accentHex,
            }}
          />
          <span
            className="font-extrabold"
            style={{
              color:
                requirementStatus.status === 'missed'
                  ? '#fca5a5'
                  : requirementStatus.status === 'on-track'
                    ? '#6ee7b7'
                    : '#fffdf8',
            }}
          >
            {requirementStatus.label}
          </span>
        </div>

        {/* Active Timed Pickups */}
        {(activePickups.length > 0 || lowGWarning || glitchInverted) && (
          <div
            data-testid="hud-active-effects"
            className="flex items-center justify-center gap-1.5"
          >
            {activePickups.map((badge) => (
              <div
                key={badge.kind}
                data-testid={`hud-effect-${badge.kind}`}
                title={badge.label}
                className="kaze-hud px-2 py-0.5 rounded-lg text-[10.5px] font-extrabold tabular-nums flex items-center gap-1 text-[#fffdf8]"
                style={{ borderColor: badge.colorHex }}
              >
                <span
                  className="w-2 h-2 rounded-sm shrink-0"
                  style={{ backgroundColor: badge.colorHex }}
                />
                <span>{badge.remainingSec.toFixed(0)}s</span>
              </div>
            ))}
            {lowGActive && lowGWarning && (
              <span
                data-testid="hud-lowg-warning"
                className="kaze-hud px-2 py-0.5 rounded-lg text-[10px] font-extrabold text-[#f4be37]"
                style={{ borderColor: '#f4be37' }}
              >
                LOW-G
              </span>
            )}
            {glitchInverted && (
              <span
                data-testid="hud-glitch-warning"
                className="kaze-hud px-2 py-0.5 rounded-lg text-[10px] font-extrabold text-[#f0abfc]"
                style={{ borderColor: '#c026d3' }}
              >
                INV
              </span>
            )}
          </div>
        )}

        {/* Brief Unboxed Floating Callout */}
        {vfxCallouts.length > 0 && (
          <div
            data-testid="hud-vfx-callouts"
            className="flex flex-col items-center gap-0.5"
          >
            {vfxCallouts.slice(0, 1).map((c) => (
              <div
                key={c.id}
                data-testid="hud-vfx-callout-item"
                className="hud-callout-pop font-display text-sm font-extrabold uppercase tracking-wider leading-tight kaze-speed-shadow"
                style={{
                  opacity: Math.min(1, c.progress * 3.2),
                  color: c.accentHex,
                }}
              >
                {c.title}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* TOP-RIGHT: Framed Circular Radar (tucked cleanly below the 3 utility buttons) */}
      <div
        data-testid="delivery-minimap-wrapper"
        className="absolute top-[3.05rem] right-2.5 sm:top-[3.75rem] sm:right-4"
      >
        <div
          className="rounded-full overflow-hidden p-[2px]"
          style={{
            backgroundColor: '#171c24',
            border: '2px solid #0e1117',
            boxShadow: '0 3px 0 rgba(14, 17, 23, 0.72), 0 8px 18px rgba(14, 17, 23, 0.28)',
          }}
        >
          <canvas
            ref={minimapCanvasRef}
            width={136}
            height={136}
            data-testid="delivery-minimap-canvas"
            className="block rounded-full w-[70px] h-[70px] sm:w-[94px] sm:h-[94px]"
          />
        </div>
      </div>

      {/* BOTTOM-RIGHT: Crisp Unboxed Stylized Speedometer + 4 Flow Bars */}
      <div
        data-testid="hud-flow-cluster"
        className={
          touchEnabled
            ? vehicle.category !== 'ground'
              ? 'absolute bottom-[8.7rem] left-3 flex flex-col items-start'
              : 'absolute bottom-[6.2rem] left-3 flex flex-col items-start'
            : 'absolute bottom-5 right-6 flex flex-col items-end'
        }
      >
        <div className="flex items-baseline gap-1.5 tabular-nums kaze-speed-shadow">
          <span
            data-testid="hud-speed-kmh"
            className="font-display text-3xl sm:text-4xl font-extrabold leading-none tracking-tight"
            style={{
              color: apexActive
                ? '#f4be37'
                : speedKmh >= 95 && flowTier >= 2
                  ? flowColorHex
                  : '#fffdf8',
            }}
          >
            {speedKmh}
          </span>
          <span className="font-display text-[11px] font-extrabold uppercase tracking-wider text-[#ece6d8]">
            km/h
          </span>
        </div>
        {postMorphPenaltyActive && (
          <div
            data-testid="hud-morph-penalty-tag"
            className="mt-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#fca5a5] kaze-speed-shadow"
          >
            Sloppy Morph · Slow
          </div>
        )}

        {/* 4 Stylized Flow Segments */}
        <div
          data-testid="hud-flow-meter"
          data-flow-pct={flowPct}
          data-flow-tier={flowTier}
          className="mt-1.5 flex items-center gap-1"
        >
          {[0, 1, 2, 3].map((segIdx) => {
            const segMin = segIdx * 25;
            const segFill = Math.max(0, Math.min(100, ((flowPct - segMin) / 25) * 100));
            return (
              <div
                key={segIdx}
                className="w-6 h-[5px] rounded-sm overflow-hidden"
                style={{
                  backgroundColor: 'rgba(20, 25, 34, 0.72)',
                  border: '1px solid rgba(14, 17, 23, 0.9)',
                }}
              >
                <div
                  className="h-full transition-[width] duration-100"
                  style={{
                    width: `${segFill}%`,
                    backgroundColor: flowTier > 0 ? flowColorHex : '#fffdf8',
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* CONTEXTUAL MORPH WINDOW: Stylized Arcade Prompt + 3-Zone Timing Bar */}
      {morphWindowActive && morphTargetSpec && morphWindowTerrain && (
        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-morph-window"
          data-can-afford={morphCanAfford ? 'true' : 'false'}
          aria-label={`Morph to ${morphTargetSpec.name}`}
          onClick={(e) => {
            e.currentTarget.blur();
            onTriggerMorph?.();
          }}
          className={
            touchEnabled
              ? 'kaze-hud pointer-events-auto cursor-pointer absolute bottom-[15rem] left-1/2 -translate-x-1/2 w-[212px] rounded-xl px-3 py-2 flex items-center gap-2.5 transition-transform active:scale-95'
              : 'kaze-hud pointer-events-auto cursor-pointer absolute bottom-12 left-1/2 -translate-x-1/2 w-[232px] rounded-xl px-3.5 py-2 flex items-center gap-2.5 transition-transform hover:scale-[1.02] active:scale-95'
          }
          style={{ borderColor: morphTierBarColor }}
        >
          <span style={{ color: morphTierBarColor }} className="shrink-0">
            <VehicleIcon vehicleId={morphTargetSpec.id} size={18} />
          </span>

          <div className="relative flex-1 h-2 rounded-sm overflow-hidden bg-white/15">
            {morphCanAfford && (
              <>
                <div
                  className="absolute inset-y-0 right-0"
                  style={{
                    width: `${morphPerfectZonePct}%`,
                    backgroundColor: 'rgba(244, 190, 55, 0.45)',
                  }}
                />
                <div
                  className="absolute inset-y-0"
                  style={{
                    right: `${morphPerfectZonePct}%`,
                    width: `${morphGreatZonePct}%`,
                    backgroundColor: 'rgba(74, 199, 222, 0.30)',
                  }}
                />
              </>
            )}
            <div
              className={`relative h-full rounded-sm transition-[width] duration-75 ${morphCanAfford && morphInPerfectZone ? 'hud-bar-sheen' : ''}`}
              style={{
                width: `${morphRemainingPct}%`,
                backgroundColor: morphTierBarColor,
              }}
            />
          </div>

          <span
            className="px-2 py-1 rounded-md font-display text-[10.5px] font-extrabold leading-none shrink-0 flex items-center gap-0.5"
            style={{
              backgroundColor: morphCanAfford ? morphTierBarColor : 'rgba(156, 166, 181, 0.25)',
              color: morphCanAfford ? '#171c24' : '#d1d8e0',
            }}
          >
            {morphCanAfford ? (
              touchEnabled ? 'TAP' : 'TAB'
            ) : (
              <>
                <BoltIcon size={9} />
                {Math.round(skillPoints)}/{morphCost}
              </>
            )}
          </span>
        </button>
      )}

      {/* POST-WINDOW READY MORPH BUTTON (calm, optional — re-entering terrain refreshes the boost timer!) */}
      {!morphWindowActive && morphAvailableSpec && morphAvailableTerrain && (
        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-morph-ready"
          data-can-afford={morphCanAfford ? 'true' : 'false'}
          aria-label={`Morph to ${morphAvailableSpec.name}`}
          onClick={(e) => {
            e.currentTarget.blur();
            onTriggerMorph?.();
          }}
          className={
            touchEnabled
              ? 'kaze-hud pointer-events-auto cursor-pointer absolute bottom-[15rem] left-1/2 -translate-x-1/2 rounded-xl px-3.5 py-2 flex items-center gap-2 transition-transform active:scale-95'
              : 'kaze-hud pointer-events-auto cursor-pointer absolute bottom-12 left-1/2 -translate-x-1/2 rounded-xl px-3.5 py-2 flex items-center gap-2 transition-transform hover:scale-[1.03] active:scale-95'
          }
          style={{ borderColor: morphCanAfford ? '#cbd5e1' : '#6c7788' }}
        >
          <span style={{ color: morphCanAfford ? '#f4be37' : '#9ca6b5' }} className="shrink-0">
            <VehicleIcon vehicleId={morphAvailableSpec.id} size={17} />
          </span>
          <span className="text-xs font-bold text-[#fffdf8] whitespace-nowrap">
            {morphAvailableSpec.shortName}
          </span>
          <span
            className="px-2 py-0.5 rounded-md font-display text-[10.5px] font-extrabold leading-none shrink-0 flex items-center gap-0.5"
            style={{
              backgroundColor: morphCanAfford ? 'rgba(244, 190, 55, 0.22)' : 'rgba(156, 166, 181, 0.24)',
              color: morphCanAfford ? '#f8e2a0' : '#d1d8e0',
            }}
          >
            {morphCanAfford ? (
              touchEnabled ? 'MORPH · TAP' : 'MORPH · TAB'
            ) : (
              <>
                <BoltIcon size={9} />
                {Math.round(skillPoints)}/{morphCost}
              </>
            )}
          </span>
        </button>
      )}

      {/* CONTEXTUAL THROW PROMPT */}
      {!touchEnabled && dropMode === 'throw' && throwInRange && !throwInFlight && (
        <div
          data-testid="hud-throw-banner"
          className="kaze-hud absolute bottom-5 left-1/2 -translate-x-1/2 rounded-xl px-3.5 py-2 flex items-center gap-2"
          style={{ borderColor: throwLocked ? '#35c989' : '#f4be37' }}
        >
          <span style={{ color: throwLocked ? '#35c989' : '#f4be37' }}>
            <ThrowIcon size={16} />
          </span>
          <span className="text-xs font-bold text-[#fffdf8]">
            {throwLocked ? 'Throw Locked' : 'Throw Parcel'}
          </span>
          <span
            className="px-2 py-0.5 rounded-md font-display text-[11px] font-extrabold leading-none text-[#171c24]"
            style={{ backgroundColor: throwLocked ? '#35c989' : '#f4be37' }}
          >
            E
          </span>
        </div>
      )}

      {/* CONTEXTUAL PARK-TO-DELIVER PROMPT */}
      {parkPrompt !== 'none' && !(dropMode === 'throw' && throwInRange && !throwInFlight) && (
        <div
          data-testid="hud-park-banner"
          className={
            touchEnabled
              ? 'kaze-hud absolute bottom-[11.2rem] left-1/2 -translate-x-1/2 min-w-[200px] rounded-xl px-3.5 py-2 flex flex-col gap-1.5'
              : 'kaze-hud absolute bottom-5 left-1/2 -translate-x-1/2 min-w-[235px] rounded-xl px-3.5 py-2 flex flex-col gap-1.5'
          }
          style={{ borderColor: parkPrompt === 'parking' ? '#35c989' : '#f4be37' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#fffdf8] whitespace-nowrap">
              <span style={{ color: parkPrompt === 'parking' ? '#35c989' : '#f4be37' }}>
                <ParcelIcon size={14} />
              </span>
              {parkPrompt === 'parking'
                ? 'DELIVERING PARCEL'
                : 'DELIVERY BAY · SLOW TO PARK'}
            </span>
            <span
              className="px-1.5 py-0.5 rounded font-display text-[10.5px] font-extrabold leading-none tabular-nums"
              style={{
                backgroundColor: parkPrompt === 'parking' ? '#35c989' : '#f4be37',
                color: '#171c24',
              }}
            >
              {parkPrompt === 'parking' ? `${parkPct}%` : touchEnabled ? 'BRAKE' : 'S'}
            </span>
          </div>
          <div className="w-full h-2 rounded-sm overflow-hidden bg-white/15">
            <div
              className="h-full rounded-sm transition-[width] duration-75"
              style={{
                width: `${parkPrompt === 'parking' ? Math.max(12, parkPct) : 14}%`,
                backgroundColor: parkPrompt === 'parking' ? '#35c989' : '#f4be37',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
