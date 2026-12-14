import React, { useLayoutEffect } from 'react';
import { GameMode, HudSnapshot, ShadingStyle } from '../game/FlightWorld';
import { FLYER_OPTIONS, RIDER_OPTIONS, VehicleLoadout } from '../game/loadout';
import { GarageIcon, ModeIcon, SlidersIcon, VehicleIcon } from './HudIcons';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  touchEnabled: boolean;
  invertPitch: boolean;
  loadout: VehicleLoadout;
  speedBarRef: React.RefObject<HTMLDivElement | null>;
  speedValueRef: React.RefObject<HTMLSpanElement | null>;
  timeValueRef: React.RefObject<HTMLSpanElement | null>;
  flowBadgeRef: React.RefObject<HTMLSpanElement | null>;
  onToggleMute: () => void;
  onToggleTouch: () => void;
  onToggleInvertPitch: () => void;
  onOpenLoadout: () => void;
  onToggleOpenWorldMode: () => void;
  onToggleMode: (nextMode: GameMode) => void;
  onToggleShadingStyle: (nextStyle: ShadingStyle) => void;
  onOpenSettings: () => void;
  onPause: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  touchEnabled: _touchEnabled,
  invertPitch: _invertPitch,
  loadout,
  speedBarRef,
  speedValueRef,
  timeValueRef,
  flowBadgeRef,
  onToggleMute,
  onToggleTouch: _onToggleTouch,
  onToggleInvertPitch: _onToggleInvertPitch,
  onOpenLoadout,
  onToggleOpenWorldMode,
  onToggleMode: _onToggleMode,
  onToggleShadingStyle: _onToggleShadingStyle,
  onOpenSettings,
  onPause,
}) => {
  const isHoverboard = loadout.rider === 'hoverboard';
  const isDelivery = hud.mode === 'delivery';
  const isSkyClimb = hud.mode === 'skyclimb';
  const isOpenWorldRide = hud.mode !== 'inkroad' && !isSkyClimb && hud.openWorldMode === 'ride';
  const flyerShort = FLYER_OPTIONS.find((o) => o.id === loadout.flyer)?.shortLabel ?? 'Drone';
  const riderShort = RIDER_OPTIONS.find((o) => o.id === loadout.rider)?.shortLabel ?? 'Board';

  useLayoutEffect(() => {
    if (timeValueRef.current && !timeValueRef.current.textContent) {
      timeValueRef.current.textContent = '00:00';
    }
    if (speedValueRef.current && !speedValueRef.current.textContent) {
      speedValueRef.current.textContent = '61';
    }
    if (flowBadgeRef.current && !flowBadgeRef.current.textContent) {
      flowBadgeRef.current.textContent = '';
    }
  }, [flowBadgeRef, hud.mode, speedValueRef, timeValueRef]);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4">
      <div className="flex items-start justify-between gap-2">
        {/* Top-left compact telemetry plate (DeliveryHudOverlay owns top-left in delivery mode) */}
        {isDelivery ? (
          <div className="w-1 h-1" aria-hidden="true" />
        ) : (
          <div className="kaze-hud pointer-events-auto rounded-xl px-2.5 sm:px-3 py-1.5 sm:py-2 flex items-center gap-2 sm:gap-3">
            <span className="text-[#f4be37] shrink-0">
              <ModeIcon mode={hud.mode} size={15} />
            </span>

            {hud.mode === 'journey' ? (
              <span
                data-testid="hud-level-badge"
                className="font-display text-xs font-extrabold tabular-nums whitespace-nowrap text-[#fffdf8]"
              >
                {hud.gatesPassed}
                <span className="text-[#9fa9b8]">/{hud.totalGates}</span>
              </span>
            ) : hud.mode === 'inkroad' ? (
              <span
                data-testid="hud-ink-level-badge"
                className="font-display text-xs font-extrabold tabular-nums whitespace-nowrap text-[#fffdf8]"
              >
                {hud.inkRoad?.stage === 'racing'
                  ? isHoverboard && hud.inkRoad.hoverboard
                    ? `${hud.inkRoad.hoverboard.score.toLocaleString()}`
                    : `${hud.inkRoad.boostsHit}`
                  : `${hud.inkRoad?.keystonesCollected ?? 0}/${hud.inkRoad?.totalKeystones ?? 2}`}
              </span>
            ) : isSkyClimb ? (
              <span
                data-testid="hud-skyclimb-badge"
                className="font-display text-xs font-extrabold tabular-nums whitespace-nowrap text-[#fffdf8]"
              >
                {Math.round(hud.skyClimb?.altitude ?? 0)}m
              </span>
            ) : (
              <span
                data-testid="hud-level-badge"
                className="font-display text-xs font-extrabold tabular-nums whitespace-nowrap text-[#fffdf8]"
              >
                {isOpenWorldRide && isHoverboard && hud.openWorldHoverboard
                  ? hud.openWorldHoverboard.score.toLocaleString()
                  : `L${hud.levelNumber}`}
              </span>
            )}

            <span className="w-px h-3.5 bg-white/15 shrink-0" aria-hidden="true" />

            <span
              ref={timeValueRef}
              translate="no"
              className="text-xs font-bold text-[#d8d3c8] tabular-nums"
            />

            <span
              ref={speedValueRef}
              translate="no"
              className="hidden sm:inline font-display text-xs font-extrabold text-[#5ad4e6] tabular-nums"
            />

            <div className="hidden sm:block h-1.5 w-12 rounded-sm overflow-hidden shrink-0 bg-white/15">
              <div
                ref={speedBarRef}
                className="h-full w-full origin-left rounded-sm"
                style={{
                  transform: 'scaleX(0.35)',
                  backgroundColor: '#36c2d6',
                }}
              />
            </div>

            <span ref={flowBadgeRef} translate="no" className="sr-only" />
          </div>
        )}

        {/* Top-right crisp square-rounded lacquer utility buttons */}
        <div className="pointer-events-auto flex items-center justify-end gap-1 sm:gap-1.5 shrink-0 ml-auto">
          {hud.gamepadConnected && (
            <div
              data-testid="hud-gamepad-badge"
              title={`Controller connected: ${hud.gamepadName}`}
              className="kaze-hud inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-[#3ad18c]"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#3ad18c]" />
            </div>
          )}

          {!isDelivery && hud.mode !== 'inkroad' && !isSkyClimb && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-openworld-vehicle-btn"
              aria-label={isOpenWorldRide ? `Switch to Fly ${flyerShort}` : `Switch to Ride ${riderShort}`}
              title={isOpenWorldRide ? `Fly ${flyerShort} [V]` : `Ride ${riderShort} [V]`}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleOpenWorldMode();
              }}
              className="kaze-hud-btn inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-[#5ad4e6] hover:text-white cursor-pointer shrink-0"
            >
              <VehicleIcon vehicleId={isOpenWorldRide ? 'plane' : 'hoverboard'} size={15} />
            </button>
          )}

          {!isDelivery && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-garage-btn"
              aria-label="Open Vehicle Garage"
              title="Garage"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenLoadout();
              }}
              className="kaze-hud-btn inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl cursor-pointer shrink-0"
            >
              <GarageIcon size={15} />
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-settings-btn"
            aria-label="Settings"
            title="Settings"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="kaze-hud-btn inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl cursor-pointer shrink-0"
          >
            <SlidersIcon size={15} />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute Sound [M]' : 'Mute Sound [M]'}
            title={muted ? 'Unmute [M]' : 'Mute [M]'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="kaze-hud-btn inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl cursor-pointer shrink-0"
          >
            {muted ? (
              <svg key="muted" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg key="unmuted" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause [P]"
            title="Pause [P]"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="kaze-hud-btn inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl cursor-pointer shrink-0"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};
