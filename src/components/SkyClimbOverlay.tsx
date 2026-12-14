import React from 'react';
import { SkyClimbActiveEffect, SkyClimbPowerUpType } from '../game/skyClimbMode';
import type { LandingRating } from '../game/hoverboardPhysics';

export interface SkyClimbHudSnapshot {
  altitude: number;
  peakAltitude: number;
  bestEverAltitude: number;
  currentTier: number;
  cliffsLanded: number;
  ringsPassed: number;
  combo: number;
  fallsCount: number;
  isBirdForm: boolean;
  activeEffect: SkyClimbActiveEffect | null;
  fallNoticeText: string;
  fallNoticeTimer: number;
  landingBannerText: string;
  landingBannerRating: LandingRating | 'launch' | 'ring' | null;
  landingBannerTimer: number;
  nextCliffBearingDeg: number;
  score: number;
}

interface SkyClimbOverlayProps {
  skyClimb: SkyClimbHudSnapshot;
  gamepadConnected: boolean;
}

const PowerUpIcon: React.FC<{ type: SkyClimbPowerUpType }> = ({ type }) => {
  switch (type) {
    case 'bird':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 14c4-5 7-5 10-1 3-4 6-4 10 1" />
          <path d="M5 17c3-2.5 5-2 7 0 2-2 4-2.5 7 0" />
          <circle cx="12" cy="8" r="2" fill="currentColor" />
        </svg>
      );
    case 'path':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 18c3-7 15-7 18 0" />
          <path d="M5 12h14" />
          <path d="M8 12v6M16 12v6" />
        </svg>
      );
    case 'speed':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill="currentColor" fillOpacity="0.25" />
        </svg>
      );
    case 'slow':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
          <path d="M4 20L20 4" />
        </svg>
      );
    case 'slippery':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="12" y1="2" x2="12" y2="22" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <line x1="5" y1="5" x2="19" y2="19" />
          <line x1="19" y1="5" x2="5" y2="19" />
        </svg>
      );
  }
};

export const SkyClimbOverlay: React.FC<SkyClimbOverlayProps> = ({
  skyClimb,
  gamepadConnected,
}) => {
  const eff = skyClimb.activeEffect;
  const effRatio = eff ? Math.max(0, Math.min(1, eff.remaining / Math.max(0.1, eff.duration))) : 0;

  return (
    <div
      data-testid="skyclimb-overlay"
      className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-end p-3 sm:p-5"
    >
      {/* Top-center Active Effect & Landing Banners */}
      <div className="fixed top-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none max-w-[92vw]">
        {eff && (
          <div
            data-testid="skyclimb-effect-banner"
            className="kaze-hud flex items-center gap-2.5 px-3.5 py-2 rounded-xl min-w-[220px]"
            style={{
              borderColor: eff.cssHex,
              color: eff.cssHex,
            }}
          >
            <div className="shrink-0">
              <PowerUpIcon type={eff.type} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-extrabold truncate">
                  {eff.label}
                </span>
                <span className="font-display text-xs font-extrabold tabular-nums text-[#fffdf8] shrink-0">
                  {eff.remaining.toFixed(1)}s
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-sm overflow-hidden bg-white/15">
                <div
                  className="h-full rounded-sm"
                  style={{
                    width: `${(effRatio * 100).toFixed(0)}%`,
                    backgroundColor: eff.cssHex,
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {skyClimb.landingBannerTimer > 0 && skyClimb.landingBannerText && (
          <div
            data-testid="skyclimb-trick-banner"
            className="kaze-hud flex items-center gap-2 px-4 py-1.5 rounded-xl font-display text-xs font-extrabold uppercase tracking-wider"
            style={{
              borderColor:
                skyClimb.landingBannerRating === 'perfect'
                  ? '#35c989'
                  : skyClimb.landingBannerRating === 'ring'
                    ? '#4ac7de'
                    : skyClimb.landingBannerRating === 'launch'
                      ? '#f4be37'
                      : skyClimb.landingBannerRating === 'crash'
                        ? '#ef5b47'
                        : '#f4be37',
              color:
                skyClimb.landingBannerRating === 'perfect'
                  ? '#35c989'
                  : skyClimb.landingBannerRating === 'ring'
                    ? '#5ad4e6'
                    : skyClimb.landingBannerRating === 'launch'
                      ? '#f4be37'
                      : skyClimb.landingBannerRating === 'crash'
                        ? '#ef5b47'
                        : '#f4be37',
            }}
          >
            <span>{skyClimb.landingBannerText}</span>
            {skyClimb.combo > 1 && skyClimb.landingBannerRating !== 'crash' && (
              <span className="px-1.5 py-0.5 rounded bg-[#f4be37] text-[#171c24] text-[10px] font-extrabold tabular-nums">
                ×{skyClimb.combo}
              </span>
            )}
          </div>
        )}

        {skyClimb.fallNoticeTimer > 0 && skyClimb.fallNoticeText && (
          <div
            data-testid="skyclimb-fall-notice"
            className="kaze-hud px-3.5 py-1.5 rounded-xl text-xs font-bold text-[#f4be37] text-center"
            style={{ borderColor: '#f4be37' }}
          >
            {skyClimb.fallNoticeText}
          </div>
        )}
      </div>

      {/* Bottom Telemetry & Controls Row */}
      <div className="flex items-end justify-between gap-3">
        <div
          data-testid="skyclimb-altitude-card"
          className="kaze-hud hidden sm:flex items-center gap-3.5 rounded-2xl px-4 py-2.5"
        >
          <div>
            <div className="text-[10px] font-bold text-[#5ad4e6]">Tier</div>
            <div className="font-display text-2xl font-extrabold text-[#fffdf8] tabular-nums leading-tight">
              T{skyClimb.currentTier}
            </div>
          </div>
          <div className="h-8 w-px bg-white/15" />
          <div className="flex items-center gap-3 text-xs font-extrabold tabular-nums">
            <div>
              <div className="text-[9.5px] font-bold text-[#9ba4b4]">Cliffs</div>
              <div className="text-[#35c989]">{skyClimb.cliffsLanded}</div>
            </div>
            <div>
              <div className="text-[9.5px] font-bold text-[#9ba4b4]">Drafts</div>
              <div className="text-[#5ad4e6]">{skyClimb.ringsPassed}</div>
            </div>
            <div>
              <div className="text-[9.5px] font-bold text-[#9ba4b4]">Peak</div>
              <div className="text-[#f4be37]">{Math.round(skyClimb.peakAltitude)}m</div>
            </div>
          </div>
          <div className="h-8 w-px bg-white/15" />
          <div
            className="flex flex-col items-center justify-center"
            title="Direction to next higher cliff"
          >
            <div className="text-[9.5px] font-bold text-[#f4be37]">Next</div>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#f4be37"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              style={{
                transform: `rotate(${Math.round(skyClimb.nextCliffBearingDeg)}deg)`,
              }}
            >
              <path d="M12 4l6 14-6-3.5L6 18l6-14z" fill="#f4be37" fillOpacity="0.28" />
            </svg>
          </div>
        </div>

        <div className="kaze-hud hidden md:flex items-center gap-2 mx-auto px-3.5 py-1.5 rounded-xl text-[11px] font-semibold text-[#ece7dc]">
          {skyClimb.isBirdForm ? (
            <>
              <span className="text-[#f4be37] font-extrabold">Spirit Bird</span>
              <span className="text-white/30">·</span>
              <span>
                {gamepadConnected
                  ? 'A / RT Flap Up · LS Steer & Climb · LT Dive'
                  : 'Space / W Flap & Climb · A/D Steer · S Dive'}
              </span>
            </>
          ) : (
            <>
              <span className="text-[#5ad4e6] font-extrabold">Sky Climb</span>
              <span className="text-white/30">·</span>
              <span>
                {gamepadConnected
                  ? 'R2 Move · L1/R1 Air · Sticks Rotate · A Jump/Flip'
                  : 'W Move · A/D Steer · Space Jump/Flip · Q/E Roll'}
              </span>
            </>
          )}
        </div>

        <div className="hidden sm:block" />
      </div>
    </div>
  );
};
