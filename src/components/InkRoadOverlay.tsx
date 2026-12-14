import React, { useLayoutEffect } from 'react';
import { InkRoadHudSnapshot } from '../game/FlightWorld';
import { ROAD_OPTIONS, VehicleLoadout } from '../game/loadout';
import {
  ROAD_INK_TYPE_META,
  ROAD_INK_TYPE_ORDER,
  RoadInkType,
} from '../game/hoverboardPhysics';
import {
  GOLDEN_CHAOS_EFFECTS,
  ROAD_MODIFIER_META,
  ROAD_MODIFIER_ORDER,
  WATER_LEVEL,
} from '../game/inkRoadMode';

interface InkRoadOverlayProps {
  inkRoad: InkRoadHudSnapshot;
  loadout: VehicleLoadout;
  gamepadConnected: boolean;
  minimapCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  inkBarRef: React.RefObject<HTMLDivElement | null>;
  inkTextRef: React.RefObject<HTMLSpanElement | null>;
  kartProgressBarRef: React.RefObject<HTMLDivElement | null>;
  kartProgressTextRef: React.RefObject<HTMLSpanElement | null>;
  inkStatusRef: React.RefObject<HTMLDivElement | null>;
  kartRpmArcRef: React.RefObject<SVGPathElement | null>;
  kartRpmTextRef: React.RefObject<HTMLSpanElement | null>;
  kartKmhRef: React.RefObject<HTMLSpanElement | null>;
  kartGearRef: React.RefObject<HTMLSpanElement | null>;
  kartDriftBarRef: React.RefObject<HTMLDivElement | null>;
  kartDriftLabelRef: React.RefObject<HTMLSpanElement | null>;
  onRewind: () => void;
  onRaceAgain: () => void;
  onRedrawSame: () => void;
  onNewPuzzle: () => void;
  onToggleGuardrails: () => void;
  onToggleAiRacers: () => void;
  onToggleGraffitiSpray: () => void;
  onSelectRoadInkType: (roadType: RoadInkType) => void;
  onCycleRoadInkType: () => void;
  onToggleInkPaint: () => void;
  onToggleCamera: () => void;
}

export const InkRoadOverlay: React.FC<InkRoadOverlayProps> = ({
  inkRoad,
  loadout,
  gamepadConnected,
  minimapCanvasRef,
  inkBarRef,
  inkTextRef,
  kartProgressBarRef,
  kartProgressTextRef,
  inkStatusRef,
  kartRpmArcRef,
  kartRpmTextRef,
  kartKmhRef,
  kartGearRef,
  kartDriftBarRef,
  kartDriftLabelRef,
  onRewind,
  onRaceAgain,
  onRedrawSame,
  onNewPuzzle,
  onToggleGuardrails,
  onToggleAiRacers,
  onToggleGraffitiSpray,
  onSelectRoadInkType,
  onCycleRoadInkType: _onCycleRoadInkType,
  onToggleInkPaint,
  onToggleCamera,
}) => {
  const isDrawing = inkRoad.stage === 'drawing';
  const isHoverboard = loadout.rider === 'hoverboard';
  const is3ColorHolo = inkRoad.roadVisualType === 'holo-3color';
  const hb = inkRoad.hoverboard;
  const activeInkMeta = ROAD_INK_TYPE_META[inkRoad.activeRoadInkType];
  const roadMeta = ROAD_OPTIONS.find((o) => o.id === inkRoad.roadVisualType) ?? ROAD_OPTIONS[0];
  const paintAccentHex = is3ColorHolo ? activeInkMeta.cssHex : roadMeta.accentHex;
  const allKeystonesDone =
    inkRoad.totalKeystones > 0 && inkRoad.keystonesCollected >= inkRoad.totalKeystones;
  const posOrdinal =
    inkRoad.racePosition === 1
      ? '1st'
      : inkRoad.racePosition === 2
        ? '2nd'
        : inkRoad.racePosition === 3
          ? '3rd'
          : `${inkRoad.racePosition}th`;

  const activeModMeta = inkRoad.activeModifier ? ROAD_MODIFIER_META[inkRoad.activeModifier] : null;
  const activeChaosMeta = inkRoad.activeChaosEffect
    ? GOLDEN_CHAOS_EFFECTS[inkRoad.activeChaosEffect]
    : null;
  const hasWaterImmunity =
    inkRoad.activeModifier === 'hydro-jet' || inkRoad.activeChaosEffect === 'aqua-phase';
  const showUnderwaterSlowdown = !isDrawing && inkRoad.isKartSubmerged && !hasWaterImmunity;
  const showHydroJetUnderwater = !isDrawing && inkRoad.isKartSubmerged && hasWaterImmunity;
  const showDownhillOverdrive = !isDrawing && inkRoad.downhillOverdrive > 0.35;

  useLayoutEffect(() => {
    if (isDrawing) {
      if (inkTextRef.current && !inkTextRef.current.textContent) {
        inkTextRef.current.textContent = inkRoad.limitedInk
          ? `${Math.round(inkRoad.inkRemaining)}/${Math.round(inkRoad.inkMax)}m`
          : `∞ · ${Math.round(inkRoad.totalLength)}m`;
      }
    } else {
      if (kartProgressTextRef.current && !kartProgressTextRef.current.textContent) {
        kartProgressTextRef.current.textContent = `${Math.round(inkRoad.kartProgress * 100)}%`;
      }
      if (kartKmhRef.current && !kartKmhRef.current.textContent) {
        kartKmhRef.current.textContent = '0';
      }
      if (kartGearRef.current && !kartGearRef.current.textContent) {
        kartGearRef.current.textContent = '1';
      }
      if (kartRpmTextRef.current && !kartRpmTextRef.current.textContent) {
        kartRpmTextRef.current.textContent = '1.8k';
      }
      if (kartDriftLabelRef.current && !kartDriftLabelRef.current.textContent) {
        kartDriftLabelRef.current.textContent = 'DRIFT / NITRO';
      }
    }
  }, [
    inkRoad.kartProgress,
    inkRoad.totalLength,
    inkRoad.inkMax,
    inkRoad.inkRemaining,
    inkRoad.limitedInk,
    inkTextRef,
    isDrawing,
    kartDriftLabelRef,
    kartGearRef,
    kartKmhRef,
    kartProgressTextRef,
    kartRpmTextRef,
  ]);

  const rule = inkRoad.roadRule;
  const ruleBg = rule.violated
    ? '#fde8e4'
    : rule.satisfied
      ? '#e2f5ec'
      : '#f8f4eb';
  const ruleAccent = rule.violated ? '#b83222' : rule.satisfied ? '#15704a' : '#9c6607';

  return (
    <>
      {/* Top-left Level Rule & Legend (Drawing) OR Active Modifier (Racing) */}
      <div className="fixed top-[60px] left-3 sm:top-[68px] sm:left-4 z-10 pointer-events-none flex flex-col items-start gap-1.5 max-w-[218px] sm:max-w-[264px]">
        {isDrawing ? (
          <>
            <div
              data-testid="ink-road-rule-card"
              className="rounded-xl px-3 py-2 flex flex-col gap-0.5 w-full"
              style={{
                backgroundColor: ruleBg,
                border: '1.5px solid #171c24',
                boxShadow: '0 3px 0 rgba(23, 28, 36, 0.85)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-[10px] font-extrabold tracking-tight truncate"
                  style={{ color: ruleAccent }}
                >
                  Lv.{inkRoad.levelNumber} · {rule.title}
                </span>
                <span
                  data-testid="ink-road-rule-status"
                  className="text-[9.5px] font-extrabold px-1.5 py-0.5 rounded tabular-nums shrink-0"
                  style={{
                    backgroundColor: rule.violated
                      ? '#e14932'
                      : rule.satisfied
                        ? '#1f9d68'
                        : '#f4be37',
                    color: rule.violated || rule.satisfied ? '#fffdf8' : '#171c24',
                  }}
                >
                  {rule.violated ? 'Violated' : rule.satisfied ? 'Complete' : 'Active'}
                </span>
              </div>
              <p className="text-[11px] font-semibold leading-snug text-[#171c24]">
                {rule.description}
              </p>
              <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] font-bold">
                <span style={{ color: inkRoad.finishUnlocked ? '#15704a' : '#556070' }}>
                  {inkRoad.finishUnlocked
                    ? 'Finish Arch Open'
                    : allKeystonesDone
                      ? 'Meet Rule for Finish'
                      : 'Pass Gold Rings'}
                </span>
                <span className="text-[#556070] tabular-nums">{rule.progressText}</span>
              </div>
            </div>

            {/* Ring Modifier Legend */}
            <div
              data-testid="ink-modifier-legend"
              className="hidden sm:flex rounded-xl px-2 py-1.5 flex-wrap gap-1 w-full bg-[#f8f4eb] border-[1.5px] border-[#171c24]"
              style={{ boxShadow: '0 2.5px 0 rgba(23, 28, 36, 0.8)' }}
            >
              {ROAD_MODIFIER_ORDER.map((modId) => {
                const meta = ROAD_MODIFIER_META[modId];
                const painted = inkRoad.collectedModifiers.includes(modId);
                return (
                  <span
                    key={modId}
                    title={meta.description}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold"
                    style={{
                      backgroundColor: painted ? meta.cssHex : '#ece5d6',
                      color: painted ? '#fffdf8' : '#171c24',
                    }}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: painted ? '#fffdf8' : meta.cssHex }}
                    />
                    {meta.shortLabel}
                  </span>
                );
              })}
            </div>

            <div
              data-testid="ink-drawing-camera-hint"
              className="kaze-hud px-2.5 py-1.5 rounded-xl text-[10px] font-bold text-[#ece7dc] flex items-center gap-1.5"
            >
              {inkRoad.topDownCamera ? (
                <>
                  <span
                    className="px-1.5 py-0.5 rounded font-extrabold tabular-nums shrink-0"
                    style={{
                      backgroundColor:
                        inkRoad.brushAltitude < WATER_LEVEL ? '#4ac7de' : '#35c989',
                      color: '#171c24',
                    }}
                  >
                    {inkRoad.brushAltitude < WATER_LEVEL
                      ? 'Underwater'
                      : `${inkRoad.brushAltitude}m`}
                  </span>
                  <span className="truncate">Top-Down · [V] 3D</span>
                </>
              ) : (
                <span>Drag or Shift to peek · [V] Top-Down</span>
              )}
            </div>
          </>
        ) : (
          <>
            {activeChaosMeta ? (
              <div
                data-testid="kart-golden-chaos-badge"
                className="rounded-xl px-3 py-2 flex flex-col gap-0.5 text-[#171c24] w-full"
                style={{
                  backgroundColor: activeChaosMeta.isPositive ? '#fef0b8' : '#fde2c4',
                  border: '2px solid #171c24',
                  boxShadow: '0 3px 0 #171c24',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-extrabold">
                    ★ {activeChaosMeta.label}
                  </span>
                  <span
                    className="text-[10px] font-extrabold px-1.5 py-0.5 rounded tabular-nums text-[#fffdf8]"
                    style={{
                      backgroundColor: activeChaosMeta.isPositive ? '#1f9d68' : '#e14932',
                    }}
                  >
                    {inkRoad.activeModifierTimer.toFixed(1)}s
                  </span>
                </div>
                <span className="text-[10.5px] font-semibold text-[#3d3428] leading-snug">
                  {activeChaosMeta.description}
                </span>
              </div>
            ) : activeModMeta ? (
              <div
                data-testid="kart-active-modifier-badge"
                className="kaze-hud rounded-xl px-3 py-1.5 flex items-center gap-2 text-[#fffdf8]"
                style={{ borderColor: activeModMeta.cssHex }}
              >
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: activeModMeta.cssHex }}
                />
                <span className="font-display text-xs font-extrabold">{activeModMeta.label}</span>
                <span className="text-[11px] font-extrabold px-1.5 py-0.5 rounded bg-white/15 tabular-nums">
                  {inkRoad.activeModifierTimer.toFixed(1)}s
                </span>
              </div>
            ) : null}

            {showDownhillOverdrive && (
              <div
                data-testid="kart-downhill-overdrive-badge"
                className="kaze-hud rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 text-[#5ad4e6]"
                style={{ borderColor: '#4ac7de' }}
              >
                <span className="w-2 h-2 rounded-full bg-[#4ac7de]" />
                <span className="text-[11px] font-extrabold">
                  Downhill +{Math.round(inkRoad.downhillOverdrive * 100)}%
                </span>
              </div>
            )}

            {showUnderwaterSlowdown && (
              <div
                data-testid="kart-underwater-drag-badge"
                className="kaze-hud rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 text-[#c7e6f8]"
                style={{ borderColor: '#4ac7de' }}
              >
                <span className="w-2 h-2 rounded-full bg-[#4ac7de]" />
                <span className="text-[10.5px] font-bold">Underwater Drag</span>
              </div>
            )}

            {showHydroJetUnderwater && (
              <div
                data-testid="kart-hydrojet-active-badge"
                className="kaze-hud rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 text-[#5ad4e6]"
                style={{ borderColor: '#4ac7de' }}
              >
                <span className="w-2 h-2 rounded-full bg-[#5ad4e6]" />
                <span className="text-[10.5px] font-bold">Hydro Surge</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Top-right Minimap, Stage Progress & Quick Controls */}
      <div className="fixed top-[60px] right-3 sm:top-[68px] sm:right-4 z-10 pointer-events-none flex flex-col items-end gap-1.5">
        <div
          className="kaze-paper pointer-events-auto rounded-2xl p-2 sm:p-2.5 flex flex-col gap-1.5"
        >
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="text-[10.5px] font-extrabold text-[#171c24]">
              {isDrawing
                ? inkRoad.limitedInk
                  ? 'Holo-Ink'
                  : 'Sky Road'
                : isHoverboard
                  ? 'Hoverboard'
                  : 'Kart Race'}
            </span>
            {!isDrawing && inkRoad.aiRacersEnabled ? (
              <span
                data-testid="ink-race-rank-badge"
                className="text-[10px] font-extrabold px-1.5 py-0.5 rounded tabular-nums"
                style={{
                  backgroundColor: inkRoad.racePosition === 1 ? '#1f9d68' : '#f4be37',
                  color: inkRoad.racePosition === 1 ? '#fffdf8' : '#171c24',
                }}
              >
                {posOrdinal} / {inkRoad.totalRacers}
              </span>
            ) : (
              <span
                className="text-[10px] font-extrabold px-1.5 py-0.5 rounded tabular-nums"
                style={{
                  backgroundColor: allKeystonesDone ? '#1f9d68' : '#f4be37',
                  color: allKeystonesDone ? '#fffdf8' : '#171c24',
                }}
              >
                {inkRoad.keystonesCollected}/{inkRoad.totalKeystones}{' '}
                {inkRoad.totalKeystones === 1 ? 'Ring' : 'Rings'}
              </span>
            )}
          </div>

          <canvas
            ref={minimapCanvasRef}
            width={160}
            height={160}
            data-testid="ink-minimap-canvas"
            aria-label="Ink Road Minimap"
            className="w-[108px] h-[108px] sm:w-[144px] sm:h-[144px] rounded-xl border-[1.5px] border-[#171c24] block"
          />

          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              tabIndex={-1}
              data-testid="ink-camera-toggle-btn"
              title="Switch camera [V]"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleCamera();
              }}
              className={`px-1.5 py-1 rounded-lg text-[10px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                inkRoad.topDownCamera
                  ? 'bg-[#171c24] text-[#fffdf8]'
                  : 'bg-[#ece5d6] text-[#171c24] hover:bg-[#e1d7c4]'
              }`}
            >
              {inkRoad.topDownCamera ? 'Cam: Top' : 'Cam: 3D'}
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="ink-spray-toggle-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleGraffitiSpray();
              }}
              className={`px-1.5 py-1 rounded-lg text-[10px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                inkRoad.graffitiSprayMode
                  ? 'bg-[#1f9d68] text-[#fffdf8]'
                  : 'bg-[#ece5d6] text-[#171c24] hover:bg-[#e1d7c4]'
              }`}
            >
              {inkRoad.graffitiSprayMode ? 'Spray: On' : 'Spray'}
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="ink-guardrails-toggle-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleGuardrails();
              }}
              className={`px-1.5 py-1 rounded-lg text-[10px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                inkRoad.guardrailsEnabled
                  ? 'bg-[#1fa3b8] text-[#fffdf8]'
                  : 'bg-[#ece5d6] text-[#171c24] hover:bg-[#e1d7c4]'
              }`}
            >
              {inkRoad.guardrailsEnabled ? 'Walls: On' : 'Walls'}
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="ink-ai-toggle-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleAiRacers();
              }}
              className={`px-1.5 py-1 rounded-lg text-[10px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                inkRoad.aiRacersEnabled
                  ? 'bg-[#e14932] text-[#fffdf8]'
                  : 'bg-[#ece5d6] text-[#171c24] hover:bg-[#e1d7c4]'
              }`}
            >
              {inkRoad.aiRacersEnabled ? 'AI: On' : '+ AI'}
            </button>
          </div>

          {isDrawing ? (
            <div key="drawing-panel" className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[10px] font-bold text-[#4c5666] px-0.5">
                <span>
                  {inkRoad.limitedInk
                    ? 'Holo Ink'
                    : inkRoad.graffitiSprayMode
                      ? 'Spray'
                      : 'Length'}
                </span>
                <span ref={inkTextRef} translate="no" className="tabular-nums text-[#171c24]" />
              </div>
              <div className="h-1.5 w-full rounded-sm overflow-hidden bg-[#dfd5c3]">
                <div
                  ref={inkBarRef}
                  className="h-full w-full origin-left rounded-sm"
                  style={{
                    transform: 'scaleX(1)',
                    backgroundColor: '#1f9d68',
                  }}
                />
              </div>

              <div className="mt-1 grid grid-cols-2 gap-1">
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="ink-rewind-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRewind();
                  }}
                  className="px-2 py-1 rounded-lg text-[10px] font-extrabold text-[#171c24] bg-[#ece5d6] hover:bg-[#e1d7c4] cursor-pointer whitespace-nowrap"
                >
                  Undo [Z]
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="ink-new-puzzle-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onNewPuzzle();
                  }}
                  className="px-2 py-1 rounded-lg text-[10px] font-extrabold text-[#fffdf8] bg-[#171c24] hover:bg-[#2a3342] cursor-pointer whitespace-nowrap"
                >
                  New
                </button>
              </div>
            </div>
          ) : (
            <div key="racing-panel" className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[10px] font-bold text-[#4c5666] px-0.5">
                <span>Course</span>
                <span ref={kartProgressTextRef} translate="no" className="tabular-nums text-[#171c24]" />
              </div>
              <div className="h-1.5 w-full rounded-sm overflow-hidden bg-[#dfd5c3]">
                <div
                  ref={kartProgressBarRef}
                  className="h-full w-full origin-left rounded-sm"
                  style={{
                    transform: `scaleX(${inkRoad.kartProgress.toFixed(3)})`,
                    backgroundColor: '#1f9d68',
                  }}
                />
              </div>

              <div className="mt-1 grid grid-cols-3 gap-1">
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="ink-retry-race-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRaceAgain();
                  }}
                  className="px-1.5 py-1 rounded-lg text-[10px] font-extrabold text-[#171c24] bg-[#ece5d6] hover:bg-[#e1d7c4] cursor-pointer whitespace-nowrap"
                >
                  Retry
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="ink-redraw-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRedrawSame();
                  }}
                  className="px-1.5 py-1 rounded-lg text-[10px] font-extrabold text-[#171c24] bg-[#ece5d6] hover:bg-[#e1d7c4] cursor-pointer whitespace-nowrap"
                >
                  Redraw
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="ink-new-puzzle-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onNewPuzzle();
                  }}
                  className="px-1.5 py-1 rounded-lg text-[10px] font-extrabold text-[#fffdf8] bg-[#171c24] hover:bg-[#2a3342] cursor-pointer whitespace-nowrap"
                >
                  New
                </button>
              </div>
            </div>
          )}
        </div>

        <div
          ref={inkStatusRef}
          translate="no"
          className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#fffdf8] bg-[#e14932] border-[1.5px] border-[#171c24] transition-opacity"
          style={{ opacity: 0 }}
        />
      </div>

      {/* Bottom-Center Paint Dock */}
      {isDrawing && (
        <div
          data-testid="drone-ink-dock"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-10 pointer-events-none hidden md:flex flex-col items-center gap-1.5 select-none"
        >
          <div
            className="kaze-hud pointer-events-auto rounded-2xl px-3.5 py-2.5 flex items-center gap-3"
            style={{ borderColor: paintAccentHex }}
          >
            <button
              type="button"
              tabIndex={-1}
              data-testid="toggle-ink-paint-btn"
              aria-pressed={inkRoad.isPaintingInk}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleInkPaint();
              }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl min-w-[158px] text-left transition-all cursor-pointer"
              style={{
                backgroundColor: inkRoad.isPaintingInk
                  ? `${paintAccentHex}28`
                  : 'rgba(255, 255, 255, 0.08)',
                border: `1.5px solid ${
                  inkRoad.isPaintingInk ? paintAccentHex : 'rgba(255, 255, 255, 0.18)'
                }`,
              }}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor: inkRoad.isPaintingInk ? paintAccentHex : '#8590a0',
                }}
              />
              <div className="flex flex-col leading-tight" data-testid="drone-paint-status">
                <span
                  className="font-display text-xs font-extrabold"
                  style={{ color: inkRoad.isPaintingInk ? paintAccentHex : '#e2dcd0' }}
                >
                  {inkRoad.outOfInk
                    ? 'Ink Empty'
                    : inkRoad.isPaintingInk
                      ? 'Painting ON'
                      : 'Ink Paused'}
                </span>
                <span className="text-[10px] font-medium text-[#b7c0ce]">
                  {gamepadConnected ? 'A / RT Toggle' : 'Space / F Toggle'}
                </span>
              </div>
            </button>

            {is3ColorHolo ? (
              <div className="flex items-center gap-1.5" role="group" aria-label="Holo ink road type">
                {ROAD_INK_TYPE_ORDER.map((typeId, idx) => {
                  const meta = ROAD_INK_TYPE_META[typeId];
                  const active = inkRoad.activeRoadInkType === typeId;
                  return (
                    <button
                      key={typeId}
                      type="button"
                      tabIndex={-1}
                      data-testid={`drone-ink-${typeId}`}
                      aria-pressed={active}
                      title={meta.description}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectRoadInkType(typeId);
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-left transition-all cursor-pointer"
                      style={
                        active
                          ? {
                              backgroundColor: `${meta.cssHex}28`,
                              border: `1.5px solid ${meta.cssHex}`,
                              color: '#fffdf8',
                            }
                          : {
                              backgroundColor: 'rgba(255, 255, 255, 0.06)',
                              border: '1px solid rgba(255, 255, 255, 0.14)',
                              color: '#b7c0ce',
                            }
                      }
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: meta.cssHex }}
                      />
                      <div className="flex flex-col leading-tight">
                        <span className="text-[11px] font-bold whitespace-nowrap">
                          [{idx + 1}] {meta.shortLabel}
                        </span>
                        <span className="text-[9.5px] opacity-80 whitespace-nowrap">
                          {typeId === 'speed'
                            ? 'Fast · Drift'
                            : typeId === 'aerial'
                              ? 'Land++'
                              : 'Sharp Grip'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="px-2.5 py-1 rounded-xl bg-white/8 border border-white/12 flex flex-col leading-tight">
                <span className="text-[11px] font-bold text-[#fffdf8] whitespace-nowrap">
                  {roadMeta.label}
                </span>
                <span className="text-[9.5px] text-[#b7c0ce] whitespace-nowrap">
                  Unlimited Ink
                </span>
              </div>
            )}
          </div>

          <div className="kaze-hud px-3 py-1 rounded-lg text-[10px] font-semibold text-[#e2dcd0]">
            {inkRoad.topDownCamera
              ? gamepadConnected
                ? `LS Move · LB/RB Dive/Rise · A/RT Ink · ${is3ColorHolo ? 'X Color · ' : ''}Y Undo · V Cam`
                : `WASD Move · Q/E Dive/Rise · Space/F Ink · ${is3ColorHolo ? '1/2/3 Color · ' : ''}Z Undo · V Cam`
              : gamepadConnected
                ? `LS Move · LB/RB Tilt · A/RT Ink · ${is3ColorHolo ? 'X Color · ' : ''}Y Undo · V Cam`
                : `WASD Move · Q/E Tilt · Space/F Ink · ${is3ColorHolo ? '1/2/3 Color · ' : ''}Z Undo · V Cam`}
          </div>
        </div>
      )}

      {/* Center-Bottom Hoverboard Landing Preview */}
      {!isDrawing && isHoverboard && hb && (
        <div
          data-testid="hoverboard-landing-hud"
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-10 pointer-events-none flex flex-col items-center gap-1.5 select-none"
        >
          {hb.lastLandingTimer > 0 && hb.lastLandingText && (
            <div
              data-testid="hoverboard-trick-flash"
              className="kaze-hud px-4 py-1.5 rounded-xl font-display text-sm sm:text-base font-extrabold uppercase tracking-wider whitespace-nowrap"
              style={{
                color:
                  hb.lastLandingRating === 'perfect'
                    ? '#35c989'
                    : hb.lastLandingRating === 'ok'
                      ? '#f4be37'
                      : hb.lastLandingRating === 'rough'
                        ? '#f59e3d'
                        : '#ef5b47',
                borderColor:
                  hb.lastLandingRating === 'perfect'
                    ? '#35c989'
                    : hb.lastLandingRating === 'ok'
                      ? '#f4be37'
                      : hb.lastLandingRating === 'rough'
                        ? '#f59e3d'
                        : '#ef5b47',
              }}
            >
              {hb.lastLandingText}
            </div>
          )}

          {!hb.grounded && hb.landingPreviewText && (
            <div
              data-testid="hoverboard-landing-preview"
              className="kaze-hud px-3.5 py-1 rounded-xl font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider flex items-center gap-2 whitespace-nowrap"
              style={{
                color: hb.landingPreviewColor,
                borderColor: hb.landingPreviewColor,
              }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: hb.landingPreviewColor }}
              />
              <span>
                {hb.isFlipping ? 'BACKFLIP · ' : ''}
                {hb.landingPreviewText}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Bottom-right PC Racing Telemetry */}
      {!isDrawing && isHoverboard && hb ? (
        <div
          data-testid="hoverboard-telemetry-cluster"
          className="fixed bottom-4 right-5 z-10 pointer-events-none hidden md:flex flex-col items-end gap-1.5 select-none"
        >
          <div
            className="kaze-hud rounded-2xl px-4 py-3 flex items-center gap-4"
            style={{ borderColor: ROAD_INK_TYPE_META[hb.currentRoadType].cssHex }}
          >
            <div className="flex flex-col gap-1 min-w-[134px]">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: ROAD_INK_TYPE_META[hb.currentRoadType].cssHex }}
                />
                <span
                  data-testid="hoverboard-surface-label"
                  className="text-[11px] font-extrabold"
                  style={{ color: ROAD_INK_TYPE_META[hb.currentRoadType].cssHex }}
                >
                  {ROAD_INK_TYPE_META[hb.currentRoadType].label}
                </span>
              </div>

              <div className="flex items-baseline gap-2">
                <span
                  data-testid="hoverboard-score-value"
                  className="font-display text-2xl font-extrabold text-[#fffdf8] tabular-nums leading-none"
                >
                  {hb.score.toLocaleString()}
                </span>
                <span className="text-[10px] font-bold text-[#9ba4b4]">PTS</span>
                {hb.combo > 1 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#f4be37] text-[#171c24] text-[10px] font-extrabold tabular-nums">
                    ×{hb.combo}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-[10px] font-semibold text-[#b7c0ce] tabular-nums">
                <span>Perfects: {hb.perfectStreak}</span>
                <span>·</span>
                <span>Flips: {hb.flipsLanded}</span>
              </div>
            </div>

            <div className="flex flex-col items-end justify-center pl-3 border-l border-white/15">
              <div className="flex items-baseline gap-1">
                <span
                  ref={kartKmhRef}
                  translate="no"
                  data-testid="kart-kmh-value"
                  className="font-display text-4xl font-extrabold tracking-tight leading-none text-[#fffdf8] tabular-nums"
                />
                <span className="text-[11px] font-bold text-[#9ba4b4]">km/h</span>
              </div>
              <span className="mt-1 text-[10px] font-extrabold text-[#5ad4e6]">
                {hb.isCrashing ? 'Recovering' : hb.grounded ? 'Carving' : 'Airborne'}
              </span>
            </div>
          </div>

          <div className="kaze-hud px-2.5 py-1 rounded-lg text-[10px] font-semibold text-[#e2dcd0]">
            {gamepadConnected
              ? 'R2 Move · L1/R1 Turn · Sticks Rotate · A Jump · L2 Brake · V Cam'
              : 'W Move · A/D Turn · Space Jump/Flip · Q/E Roll · S Brake · V Cam'}
          </div>
        </div>
      ) : !isDrawing ? (
        <div
          data-testid="kart-telemetry-cluster"
          className="fixed bottom-4 right-5 z-10 pointer-events-none hidden md:flex flex-col items-end gap-1.5 select-none"
        >
          <div className="kaze-hud rounded-2xl px-3.5 py-2.5 flex items-center gap-3.5">
            <div className="relative w-[96px] h-[86px] flex items-center justify-center shrink-0">
              <svg width="96" height="86" viewBox="0 0 110 98" aria-hidden="true">
                <path
                  d="M 18.6 74 A 42 42 0 1 1 91.4 74"
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.16)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  pathLength={220}
                />
                <path
                  d="M 86.2 24.4 A 42 42 0 0 1 91.4 74"
                  fill="none"
                  stroke="rgba(225, 73, 50, 0.42)"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                <path
                  ref={kartRpmArcRef}
                  d="M 18.6 74 A 42 42 0 1 1 91.4 74"
                  fill="none"
                  stroke="#4ac7de"
                  strokeWidth="8"
                  strokeLinecap="round"
                  pathLength={220}
                  strokeDasharray="220"
                  strokeDashoffset="184"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pt-2">
                <span className="text-[9px] font-bold uppercase tracking-wider text-[#9ba4b4]">
                  Gear
                </span>
                <span
                  ref={kartGearRef}
                  translate="no"
                  data-testid="kart-gear-value"
                  className="font-display text-3xl font-extrabold leading-none text-[#fffdf8] tabular-nums"
                />
                <span
                  ref={kartRpmTextRef}
                  translate="no"
                  className="mt-1 text-[10px] font-semibold text-[#b7c0ce] tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-col justify-between min-w-[118px] gap-2">
              <div className="flex items-baseline justify-end gap-1.5">
                <span
                  ref={kartKmhRef}
                  translate="no"
                  data-testid="kart-kmh-value"
                  className="font-display text-4xl font-extrabold tracking-tight leading-none text-[#fffdf8] tabular-nums"
                />
                <span className="text-[11px] font-bold text-[#9ba4b4]">km/h</span>
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span
                    ref={kartDriftLabelRef}
                    translate="no"
                    className="text-[9.5px] font-bold uppercase tracking-wider text-[#c9c3b6]"
                  />
                </div>
                <div className="h-2 w-full rounded-sm overflow-hidden bg-white/15">
                  <div
                    ref={kartDriftBarRef}
                    className="h-full w-full origin-left rounded-sm"
                    style={{
                      transform: 'scaleX(0)',
                      backgroundColor: '#4ac7de',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="kaze-hud px-2.5 py-1 rounded-lg text-[10px] font-semibold text-[#e2dcd0]">
            {inkRoad.topDownCamera
              ? gamepadConnected
                ? 'RT/LT Gas·Brake · LS Steer · A/X Drift · V Cam'
                : 'W/S Gas·Brake · A/D Steer · Space Drift · V Cam'
              : gamepadConnected
                ? 'RT/LT Gas·Brake · LS Steer · A/X Drift · RS Look · V Cam'
                : 'W/S Gas·Brake · A/D Steer · Space Drift · Drag Look · V Cam'}
          </div>
        </div>
      ) : null}
    </>
  );
};
