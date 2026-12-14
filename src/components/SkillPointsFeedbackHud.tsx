import React from 'react';
import type { GameMode, SkillPointsHudSnapshot } from '../game/FlightWorld';
import { BoltIcon } from './HudIcons';

interface SkillPointsFeedbackHudProps {
  mode: GameMode;
  data: SkillPointsHudSnapshot;
  touchEnabled: boolean;
}

/**
 * Clean, stylized Skill Points Charge Gauge, Kinetic Stunt Feed & Wheelie Balance HUD.
 * - Zero redundant bulky SP card in delivery mode (integrates cleanly below the morph dock)
 * - Zero thick left-border stripes or neon glow halos
 * - Zero CSS backdrop-filter over WebGL for consistent 60fps pacing
 */
export const SkillPointsFeedbackHud: React.FC<SkillPointsFeedbackHudProps> = ({
  mode,
  data,
  touchEnabled,
}) => {
  const {
    skillPoints,
    maxSp,
    morphCost,
    canMorph,
    spGainPulse,
    lastSpDelta,
    recentEvents,
    wheelieBalance,
    wheelieRisk,
    wheelieWipeoutActive,
    isMotorcycle,
  } = data;

  const roundedSp = Math.round(skillPoints);
  const morphsBanked = Math.floor(roundedSp / morphCost);
  const currentChargeSp = canMorph ? morphCost : roundedSp % morphCost;
  const chargePct = Math.max(0, Math.min(100, (currentChargeSp / morphCost) * 100));
  const totalPct = Math.max(0, Math.min(100, (roundedSp / maxSp) * 100));
  const pulseActive = spGainPulse > 0.04;
  const latestAccent = recentEvents[0]?.accentHex ?? (canMorph ? '#f4be37' : '#4ac7de');

  const isDelivery = mode === 'delivery';
  const anchorTopClass = isDelivery
    ? 'top-[6.1rem] sm:top-[7.2rem]'
    : 'top-[3.4rem] sm:top-[4.1rem]';

  // Wheelie balance meter zones: 0..0.40 Build | 0.40..0.76 Sweet Spot (+SP) | 0.76..1.00 Danger Loop-Out
  const showWheelieMeter = isMotorcycle && (wheelieBalance > 0.06 || wheelieWipeoutActive);
  const clampedBal = Math.max(0, Math.min(1, wheelieBalance));
  const balPct = Math.round(clampedBal * 100);
  const inDanger = wheelieWipeoutActive || clampedBal >= 0.76 || wheelieRisk >= 0.35;
  const inSweetSpot = !inDanger && clampedBal >= 0.4;
  const wheelieAccent = inDanger ? '#ef5b47' : inSweetSpot ? '#f4be37' : '#4ac7de';
  const wheelieStatusLabel = wheelieWipeoutActive
    ? 'Loop-Out!'
    : inDanger
      ? 'Danger · Feather Brake'
      : inSweetSpot
        ? 'Sweet Spot · +SP'
        : 'Wheelie Balance';

  return (
    <div
      data-testid="hud-skill-points-feedback"
      className="fixed inset-0 z-10 pointer-events-none"
    >
      {/* UPPER-LEFT: Slim SP Charge Strip + Clean Stylized Stunt Feed */}
      <div
        className={`absolute left-2.5 sm:left-4 ${anchorTopClass} flex flex-col items-start gap-1.5 ${
          isDelivery ? 'w-[168px] sm:w-[186px]' : 'w-[176px] sm:w-[216px]'
        }`}
      >
        {/* Sleek SP Charge Gauge: ultra-slim 1-row bar in Delivery since Morph Dock shows X/30 */}
        <div
          data-testid="hud-sp-gauge"
          data-sp-value={roundedSp}
          data-sp-ready={canMorph ? 'true' : 'false'}
          className={`kaze-hud w-full rounded-xl transition-transform duration-150 ease-out ${
            isDelivery ? 'px-2.5 py-1.5' : 'px-2.5 py-1.5'
          }`}
          style={{
            borderColor: pulseActive
              ? latestAccent
              : canMorph
                ? '#f4be37'
                : undefined,
            transform: pulseActive
              ? `scale(${(1 + spGainPulse * 0.012).toFixed(3)})`
              : 'scale(1)',
          }}
        >
          {isDelivery ? (
            <div className="flex items-center gap-2">
              <span
                className="shrink-0"
                style={{
                  color: pulseActive ? latestAccent : canMorph ? '#f4be37' : '#4ac7de',
                }}
              >
                <BoltIcon size={11} />
              </span>

              <div className="relative flex-1 h-1.5 rounded-sm overflow-hidden bg-white/15">
                <div
                  className="relative h-full rounded-sm transition-[width] duration-150 ease-out"
                  style={{
                    width: `${canMorph ? totalPct : chargePct}%`,
                    backgroundColor: pulseActive
                      ? latestAccent
                      : canMorph
                        ? '#f4be37'
                        : '#4ac7de',
                  }}
                />
                {canMorph && (
                  <>
                    <div className="absolute inset-y-0 left-[20%] w-px bg-[#141922]/75" />
                    <div className="absolute inset-y-0 left-[40%] w-px bg-[#141922]/75" />
                    <div className="absolute inset-y-0 left-[60%] w-px bg-[#141922]/75" />
                    <div className="absolute inset-y-0 left-[80%] w-px bg-[#141922]/75" />
                  </>
                )}
              </div>

              {pulseActive && lastSpDelta > 0 ? (
                <span
                  data-testid="hud-sp-delta-flash"
                  className="font-display text-[10.5px] font-extrabold leading-none tabular-nums shrink-0"
                  style={{
                    color: latestAccent,
                    opacity: Math.min(1, spGainPulse * 1.4),
                  }}
                >
                  +{lastSpDelta}
                </span>
              ) : canMorph ? (
                <span className="font-display text-[10px] font-extrabold text-[#f4be37] leading-none shrink-0">
                  {morphsBanked > 1 ? `×${morphsBanked}` : 'READY'}
                </span>
              ) : null}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="shrink-0"
                    style={{
                      color: pulseActive ? latestAccent : canMorph ? '#f4be37' : '#4ac7de',
                    }}
                  >
                    <BoltIcon size={12} />
                  </span>
                  <span className="text-[10.5px] font-bold text-[#e2dcd0] truncate">
                    {canMorph
                      ? `Morph Ready${morphsBanked > 1 ? ` ×${morphsBanked}` : ''}`
                      : 'Skill Points'}
                  </span>
                </div>

                <div className="flex items-baseline gap-1 tabular-nums shrink-0">
                  {pulseActive && lastSpDelta > 0 && (
                    <span
                      data-testid="hud-sp-delta-flash"
                      className="font-display text-[11px] font-extrabold leading-none"
                      style={{
                        color: latestAccent,
                        opacity: Math.min(1, spGainPulse * 1.4),
                      }}
                    >
                      +{lastSpDelta}
                    </span>
                  )}
                  <span
                    className="font-display text-xs font-extrabold leading-none"
                    style={{ color: canMorph ? '#f4be37' : '#fffdf8' }}
                  >
                    {roundedSp}
                  </span>
                  <span className="text-[10px] font-bold text-[#9ba4b4] leading-none">
                    /{morphCost}
                  </span>
                </div>
              </div>

              <div className="relative mt-1.5 h-1.5 w-full rounded-sm overflow-hidden bg-white/15">
                <div
                  className="relative h-full rounded-sm transition-[width] duration-150 ease-out"
                  style={{
                    width: `${canMorph ? totalPct : chargePct}%`,
                    backgroundColor: pulseActive
                      ? latestAccent
                      : canMorph
                        ? '#f4be37'
                        : '#4ac7de',
                  }}
                />
                {canMorph && (
                  <>
                    <div className="absolute inset-y-0 left-[20%] w-px bg-[#141922]/75" />
                    <div className="absolute inset-y-0 left-[40%] w-px bg-[#141922]/75" />
                    <div className="absolute inset-y-0 left-[60%] w-px bg-[#141922]/75" />
                    <div className="absolute inset-y-0 left-[80%] w-px bg-[#141922]/75" />
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* Clean Stylized Stunt Event Feed (Zero Left Accent Stripe Cliché) */}
        {recentEvents.length > 0 && (
          <div
            data-testid="hud-sp-feed"
            className="w-full flex flex-col gap-1.5"
          >
            {recentEvents.map((ev) => {
              const fadeOpacity =
                ev.progress < 0.22 ? Math.max(0, ev.progress / 0.22) : 1;
              return (
                <div
                  key={ev.id}
                  data-testid="hud-sp-event-item"
                  data-sp-source={ev.source}
                  className="hud-sp-pop kaze-hud relative w-full rounded-xl overflow-hidden"
                  style={{
                    opacity: fadeOpacity,
                    borderColor: `${ev.accentHex}88`,
                  }}
                >
                  <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-xs rotate-45 shrink-0"
                        style={{ backgroundColor: ev.accentHex }}
                      />
                      <div className="min-w-0">
                        <div className="font-display text-[11.5px] font-extrabold tracking-tight leading-tight text-[#fffdf8] truncate">
                          {ev.title}
                        </div>
                        <div className="text-[10px] font-medium text-[#b9c1cf] leading-tight truncate">
                          {ev.subtitle}
                        </div>
                      </div>
                    </div>
                    <div
                      className="shrink-0 font-display text-[11px] font-extrabold tabular-nums px-1.5 py-0.5 rounded-md text-[#171c24]"
                      style={{ backgroundColor: ev.accentHex }}
                    >
                      +{ev.amount}
                    </div>
                  </div>
                  {/* Slim bottom decay timer */}
                  <div
                    className="h-[2px] w-full origin-left"
                    style={{
                      backgroundColor: ev.accentHex,
                      transform: `scaleX(${Math.max(0, Math.min(1, ev.progress)).toFixed(3)})`,
                    }}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* LOWER-CENTER: Live Motorcycle Wheelie Stunt Balance Gauge */}
      {showWheelieMeter && (
        <div
          data-testid="hud-wheelie-balance-meter"
          data-wheelie-zone={inDanger ? 'danger' : inSweetSpot ? 'sweet-spot' : 'build'}
          className={
            touchEnabled
              ? 'kaze-hud absolute bottom-[11.5rem] left-1/2 -translate-x-1/2 w-[220px] rounded-xl px-3 py-2'
              : 'kaze-hud absolute bottom-[4.75rem] left-1/2 -translate-x-1/2 w-[244px] rounded-xl px-3.5 py-2'
          }
          style={{ borderColor: wheelieAccent }}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
            <span style={{ color: wheelieAccent }}>{wheelieStatusLabel}</span>
            <span className="font-display text-[#fffdf8] tabular-nums">{balPct}%</span>
          </div>

          <div className="relative mt-1.5 h-2.5 w-full rounded-sm overflow-hidden bg-white/15">
            {/* Sweet Spot Zone (40% - 76%) */}
            <div
              className="absolute inset-y-0"
              style={{
                left: '40%',
                width: '36%',
                backgroundColor: 'rgba(244, 190, 55, 0.34)',
                borderLeft: '1px solid rgba(244, 190, 55, 0.72)',
                borderRight: '1px solid rgba(244, 190, 55, 0.72)',
              }}
            />
            {/* Danger Loop-Out Zone (76% - 100%) */}
            <div
              className="absolute inset-y-0 right-0"
              style={{
                width: '24%',
                backgroundColor: 'rgba(239, 91, 71, 0.42)',
              }}
            />
            {/* Active Balance Fill */}
            <div
              className="absolute inset-y-0 left-0 rounded-sm"
              style={{
                width: `${balPct}%`,
                backgroundColor: wheelieAccent,
                opacity: 0.78,
              }}
            />
            {/* Crisp Needle Marker */}
            <div
              className="absolute top-0 bottom-0 w-1 bg-[#fffdf8]"
              style={{ left: `calc(${balPct}% - 2px)` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
