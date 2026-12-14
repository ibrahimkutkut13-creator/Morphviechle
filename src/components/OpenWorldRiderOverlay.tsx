import React from 'react';
import { HoverboardHudSnapshot } from '../game/FlightWorld';
import { RIDER_OPTIONS, VehicleLoadout } from '../game/loadout';

interface OpenWorldRiderOverlayProps {
  loadout: VehicleLoadout;
  gamepadConnected: boolean;
  hoverboard?: HoverboardHudSnapshot;
  kartRpmArcRef: React.RefObject<SVGPathElement | null>;
  kartRpmTextRef: React.RefObject<HTMLSpanElement | null>;
  kartKmhRef: React.RefObject<HTMLSpanElement | null>;
  kartGearRef: React.RefObject<HTMLSpanElement | null>;
  kartDriftBarRef: React.RefObject<HTMLDivElement | null>;
  kartDriftLabelRef: React.RefObject<HTMLSpanElement | null>;
}

const RPM_ARC_LEN = 251;

export const OpenWorldRiderOverlay: React.FC<OpenWorldRiderOverlayProps> = ({
  loadout,
  gamepadConnected,
  hoverboard,
  kartRpmArcRef,
  kartRpmTextRef,
  kartKmhRef,
  kartGearRef,
  kartDriftBarRef,
  kartDriftLabelRef,
}) => {
  const isHoverboard = loadout.rider === 'hoverboard';
  const riderMeta = RIDER_OPTIONS.find((o) => o.id === loadout.rider) ?? RIDER_OPTIONS[0];

  return (
    <div
      data-testid="openworld-rider-overlay"
      className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-end p-3 sm:p-5"
    >
      {/* Airborne Landing Preview / Rating (Hoverboard) */}
      {isHoverboard && hoverboard && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none">
          {!hoverboard.grounded && hoverboard.landingPreviewText && (
            <div
              data-testid="openworld-hover-preview"
              className="kaze-hud px-3.5 py-1 rounded-xl font-display text-xs font-extrabold uppercase tracking-wider"
              style={{
                borderColor: hoverboard.landingPreviewColor,
                color: hoverboard.landingPreviewColor,
              }}
            >
              {hoverboard.isFlipping ? 'BACKFLIP · ' : ''}
              {hoverboard.landingPreviewText}
            </div>
          )}
          {hoverboard.lastLandingTimer > 0 && hoverboard.lastLandingText && (
            <div
              data-testid="openworld-hover-rating"
              className="kaze-hud px-4 py-1.5 rounded-xl font-display text-sm font-extrabold tracking-wide"
              style={{
                borderColor:
                  hoverboard.lastLandingRating === 'perfect'
                    ? '#35c989'
                    : hoverboard.lastLandingRating === 'crash'
                      ? '#ef5b47'
                      : '#4ac7de',
                color:
                  hoverboard.lastLandingRating === 'perfect'
                    ? '#35c989'
                    : hoverboard.lastLandingRating === 'crash'
                      ? '#ef5b47'
                      : '#5ad4e6',
              }}
            >
              {hoverboard.lastLandingText}
            </div>
          )}
        </div>
      )}

      {/* Bottom Telemetry & Controls Row */}
      <div className="flex items-end justify-between gap-3">
        {isHoverboard && hoverboard ? (
          <div
            data-testid="openworld-hover-score-card"
            className="kaze-hud hidden sm:flex items-center gap-4 rounded-2xl px-4 py-2.5"
          >
            <div>
              <div className="text-[10px] font-bold text-[#5ad4e6]">Hoverboard</div>
              <div className="font-display text-xl font-extrabold text-[#fffdf8] tabular-nums leading-tight">
                {hoverboard.score.toLocaleString()}
                <span className="ml-1 text-[11px] font-bold text-[#9ba4b4]">pts</span>
              </div>
            </div>
            <div className="h-7 w-px bg-white/15" />
            <div className="flex items-center gap-3 text-xs font-extrabold tabular-nums">
              <div>
                <div className="text-[9.5px] font-bold text-[#9ba4b4]">Combo</div>
                <div className="text-[#f4be37]">×{Math.max(1, hoverboard.combo)}</div>
              </div>
              <div>
                <div className="text-[9.5px] font-bold text-[#9ba4b4]">Flips</div>
                <div className="text-[#35c989]">{hoverboard.flipsLanded}</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="hidden sm:block" />
        )}

        <div className="kaze-hud hidden md:flex items-center gap-2 mx-auto px-3.5 py-1.5 rounded-xl text-[11px] font-semibold text-[#ece7dc]">
          <span className="text-[#5ad4e6] font-extrabold">{riderMeta.shortLabel}</span>
          <span className="text-white/30">·</span>
          {isHoverboard ? (
            <span>
              {gamepadConnected
                ? 'R2 Move · L1/R1 Turn · Sticks Rotate · A Jump/Flip · L2 Brake · Y Fly'
                : 'W Move · A/D Turn · Space Jump & Flip · Q/E Roll · S Brake · V Fly'}
            </span>
          ) : (
            <span>
              {gamepadConnected
                ? 'RT Gas · LT Brake · LS Steer · A Drift · Y Fly'
                : 'W/S Gas & Brake · A/D Steer · Space Drift · V Fly'}
            </span>
          )}
        </div>

        {!isHoverboard ? (
          <div
            data-testid="openworld-car-tachometer"
            className="kaze-hud hidden sm:flex items-center gap-3 rounded-2xl px-3.5 py-2.5"
          >
            <div className="relative w-20 h-14 flex items-center justify-center">
              <svg viewBox="0 0 120 76" className="w-full h-full overflow-visible" aria-hidden="true">
                <path
                  d="M 16 66 A 46 46 0 1 1 104 66"
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                <path
                  ref={kartRpmArcRef}
                  d="M 16 66 A 46 46 0 1 1 104 66"
                  fill="none"
                  stroke="#4ac7de"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={RPM_ARC_LEN}
                  strokeDashoffset={RPM_ARC_LEN}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-end pb-0.5">
                <span
                  ref={kartKmhRef}
                  translate="no"
                  className="font-display text-lg font-extrabold text-[#fffdf8] tabular-nums leading-none"
                >
                  0
                </span>
                <span className="text-[8.5px] font-bold uppercase tracking-wider text-[#9ba4b4]">
                  km/h
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1 min-w-[78px]">
              <div className="flex items-center justify-between gap-2">
                <span
                  ref={kartGearRef}
                  translate="no"
                  className="px-2 py-0.5 rounded bg-[#f4be37] text-[#171c24] font-display text-xs font-extrabold tabular-nums"
                >
                  N
                </span>
                <span
                  ref={kartRpmTextRef}
                  translate="no"
                  className="text-[10px] font-semibold text-[#c9c3b6] tabular-nums"
                >
                  1.4k RPM
                </span>
              </div>
              <div className="h-1.5 w-full rounded-sm overflow-hidden bg-white/15">
                <div
                  ref={kartDriftBarRef}
                  className="h-full w-full origin-left rounded-sm"
                  style={{
                    transform: 'scaleX(0)',
                    backgroundColor: '#4ac7de',
                  }}
                />
              </div>
              <span
                ref={kartDriftLabelRef}
                translate="no"
                className="text-[9.5px] font-bold text-[#c9c3b6] truncate"
              >
                Grip Ready
              </span>
            </div>
          </div>
        ) : (
          <div className="hidden sm:block" />
        )}
      </div>
    </div>
  );
};
