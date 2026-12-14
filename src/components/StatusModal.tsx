import React from 'react';
import { GamePhase, HudSnapshot, ShadingStyle } from '../game/FlightWorld';
import { formatClearDuration } from '../game/levelProgress';
import { WORLD_THEMES, WorldMapId } from '../game/worldLayout';

interface StatusModalProps {
  phase: GamePhase;
  hud: HudSnapshot;
  shadingStyle: ShadingStyle;
  mapId: WorldMapId;
  levelNumber: number;
  inkLevelNumber: number;
  bestTime?: number;
  inkBestTime?: number;
  onSelectMap: (mapId: WorldMapId) => void;
  onSelectShadingStyle: (style: ShadingStyle) => void;
  onOpenSettings: () => void;
  onResume: () => void;
  onContinueFreeDrift: () => void;
  onNextLevel: () => void;
  onNextInkLevel: () => void;
  onRestart: () => void;
  onNewInkPuzzle: () => void;
  onRedrawSameInk: () => void;
  onRaceAgainInk: () => void;
  onReturnTitle: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  phase,
  hud,
  shadingStyle: _shadingStyle,
  mapId,
  levelNumber,
  inkLevelNumber,
  bestTime,
  inkBestTime,
  onSelectMap,
  onSelectShadingStyle: _onSelectShadingStyle,
  onOpenSettings,
  onResume,
  onContinueFreeDrift,
  onNextLevel,
  onNextInkLevel,
  onRestart,
  onNewInkPuzzle,
  onRedrawSameInk,
  onRaceAgainInk,
  onReturnTitle,
}) => {
  if (phase !== 'paused' && phase !== 'gameover') return null;
  if (phase === 'gameover' && hud.mode === 'delivery') return null;

  const isComplete = phase === 'gameover';
  const isDelivery = hud.mode === 'delivery';
  const isInkRoad = hud.mode === 'inkroad';
  const isSkyClimb = hud.mode === 'skyclimb';
  const delivery = hud.delivery;
  const skyClimb = hud.skyClimb;
  const ink = hud.inkRoad;
  const fellOff = isInkRoad && isComplete && ink?.raceOutcome === 'fell';
  const hasNextLevel = isComplete && !isInkRoad && !isSkyClimb && !isDelivery && levelNumber < 10;
  const hasNextInkLevel =
    isComplete && isInkRoad && !fellOff && !ink?.isCustomRandom && inkLevelNumber < 10;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(17, 22, 30, 0.54)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-heading"
    >
      <div className="kaze-paper kaze-scroll w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl p-5 sm:p-6">
        <div
          className={`flex items-center justify-between gap-2 text-xs font-bold ${
            fellOff ? 'text-[#c73b26]' : 'text-[#5b6574]'
          }`}
        >
          <span>
            {isDelivery
              ? 'Courier Paused'
              : isSkyClimb
                ? 'Sky Climb Paused'
                : isInkRoad
                  ? fellOff
                    ? 'Off the Road'
                    : isComplete
                      ? ink?.isCustomRandom
                        ? 'Random Puzzle Cleared'
                        : inkLevelNumber === 10
                          ? 'Ink Finale Cleared'
                          : `Ink Level ${inkLevelNumber} Cleared`
                      : ink?.isCustomRandom
                        ? 'Random Sketch Paused'
                        : `Ink Level ${inkLevelNumber} Paused`
                  : isComplete
                    ? levelNumber === 10
                      ? 'Grand Finale Cleared'
                      : `Level ${levelNumber} Cleared`
                    : `Level ${levelNumber} Paused`}
          </span>
          <span className="text-[11px] font-semibold text-[#5b6574]">
            {isDelivery && delivery
              ? `${delivery.contract.cargoLabel} · ${delivery.contract.weatherLabel}`
              : isSkyClimb
                ? 'Vertical Cliffs'
                : isInkRoad && ink
                  ? `${ink.difficulty} · ${ink.lengthLabel}`
                  : `${hud.difficulty} · ${hud.scaleLabel}`}
          </span>
        </div>

        <h2
          id="modal-heading"
          className="font-display mt-1 text-2xl sm:text-3xl font-extrabold text-[#171c24] leading-tight"
        >
          {isDelivery && delivery
            ? delivery.contract.destinationName
            : isSkyClimb
              ? 'Catch Your Breath'
              : isInkRoad
                ? fellOff
                  ? 'Fell Off the Sky Road!'
                  : isComplete
                    ? ink?.levelTitle ?? 'Course Cleared!'
                    : ink?.stage === 'racing'
                      ? hud.loadout.rider === 'hoverboard'
                        ? 'Hoverboard Paused'
                        : 'Kart Resting'
                      : ink?.levelTitle ?? 'Sketch Paused'
                : isComplete
                  ? hud.levelTitle
                  : 'Rest in the Breeze'}
        </h2>

        <p className="mt-1.5 text-xs sm:text-sm text-[#556070] leading-relaxed">
          {isDelivery
            ? 'Take a breather along the route, restart this contract, or return to the Dispatch Board.'
            : isSkyClimb
              ? 'Resume your ascent anytime, switch sanctuary themes, or restart at the base hills.'
              : isInkRoad
                ? fellOff
                  ? hud.loadout.rider === 'hoverboard'
                    ? 'You drifted off the road line. Retry the run or redraw your track.'
                    : 'You drove off the edge of your sky road. Retry with sharper drifting or redraw wider turns.'
                  : isComplete
                    ? hasNextInkLevel
                      ? `Track cleared! Advance to Ink Level ${inkLevelNumber + 1} or run this line again.`
                      : 'You conquered your painted road! Try a random puzzle, ride again, or redraw.'
                    : 'Review your route, try a random puzzle, or jump right back in.'
                : isComplete
                  ? levelNumber === 10
                    ? 'You mastered all 10 wind expeditions across the Azure Horizon.'
                    : `All ${hud.totalGates} sanctuaries shimmer below. Advance to Level ${levelNumber + 1} or keep drifting.`
                  : 'Tune your flight feel, switch worlds, or resume gliding.'}
        </p>

        {/* Tabular stats */}
        {isDelivery && delivery ? (
          <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl p-3.5 kaze-paper-tray tabular-nums">
            <div>
              <div className="text-[11px] font-bold text-[#606a78]">Time</div>
              <div className="font-display mt-0.5 text-xl font-extrabold text-[#171c24]">
                {formatClearDuration(delivery.elapsedTime)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#606a78]">Condition</div>
              <div className="font-display mt-0.5 text-xl font-extrabold text-[#171c24]">
                {Math.round(delivery.packageCondition)}%
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#606a78]">Distance</div>
              <div className="font-display mt-0.5 text-xl font-extrabold text-[#171c24]">
                {Math.round(delivery.distanceRemaining)} m
              </div>
            </div>
          </div>
        ) : isSkyClimb && skyClimb ? (
          <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl p-3.5 kaze-paper-tray tabular-nums">
            <div>
              <div className="text-[11px] font-bold text-[#606a78]">Altitude</div>
              <div className="font-display mt-0.5 text-xl font-extrabold text-[#171c24]">
                {Math.round(skyClimb.altitude)} m
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#606a78]">Best Height</div>
              <div className="font-display mt-0.5 text-xl font-extrabold text-[#171c24]">
                {Math.round(skyClimb.bestEverAltitude)} m
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#606a78]">Cliffs</div>
              <div className="font-display mt-0.5 text-xl font-extrabold text-[#171c24]">
                {skyClimb.cliffsLanded}
              </div>
            </div>
          </div>
        ) : isInkRoad && ink ? (
          <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl p-3.5 kaze-paper-tray tabular-nums">
            <div>
              <div className="text-[11px] font-bold text-[#606a78]">
                {fellOff ? 'Course' : isComplete || ink.stage === 'racing' ? 'Run Time' : 'Time'}
              </div>
              <div className="font-display mt-0.5 text-xl font-extrabold text-[#171c24]">
                {fellOff
                  ? `${Math.round(ink.kartProgress * 100)}%`
                  : formatClearDuration(isComplete || ink.stage === 'racing' ? ink.raceTime : hud.elapsedTime)}
              </div>
              {inkBestTime !== undefined && !ink.isCustomRandom && (
                <div className="text-[10.5px] font-bold text-[#177c8d]">
                  Best {formatClearDuration(inkBestTime)}
                </div>
              )}
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#606a78]">
                {fellOff ? 'Run Time' : 'Road Drawn'}
              </div>
              <div className="font-display mt-0.5 text-xl font-extrabold text-[#171c24]">
                {fellOff ? formatClearDuration(ink.raceTime) : `${Math.round(ink.totalLength)} m`}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#606a78]">
                {isComplete || ink.stage === 'racing'
                  ? hud.loadout.rider === 'hoverboard' && ink.hoverboard
                    ? 'Score'
                    : 'Boosts'
                  : 'Rings'}
              </div>
              <div className="font-display mt-0.5 text-xl font-extrabold text-[#171c24]">
                {isComplete || ink.stage === 'racing'
                  ? hud.loadout.rider === 'hoverboard' && ink.hoverboard
                    ? ink.hoverboard.score.toLocaleString()
                    : ink.boostsHit
                  : `${ink.keystonesCollected}/${ink.totalKeystones}`}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl p-3.5 kaze-paper-tray tabular-nums">
            <div>
              <div className="text-[11px] font-bold text-[#606a78]">Time</div>
              <div className="font-display mt-0.5 text-xl font-extrabold text-[#171c24]">
                {formatClearDuration(hud.elapsedTime)}
              </div>
              {bestTime !== undefined && (
                <div className="text-[10.5px] font-bold text-[#177c8d]">
                  Best {formatClearDuration(bestTime)}
                </div>
              )}
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#606a78]">Gates</div>
              <div className="font-display mt-0.5 text-xl font-extrabold text-[#171c24]">
                {hud.gatesPassed}/{hud.totalGates}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#606a78]">Streams</div>
              <div className="font-display mt-0.5 text-xl font-extrabold text-[#171c24]">
                {hud.windStreamsCaught}
              </div>
            </div>
          </div>
        )}

        {/* Quick Map Switcher + Settings */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {WORLD_THEMES.map((theme) => (
              <button
                key={theme.id}
                type="button"
                onClick={() => onSelectMap(theme.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  mapId === theme.id
                    ? 'bg-[#171c24] text-[#fffdf8]'
                    : 'bg-[#ece5d6] text-[#3c4654] hover:bg-[#e1d7c4]'
                }`}
              >
                {theme.name.split(' ')[0]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="kaze-btn-paper px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer"
          >
            Settings
          </button>
        </div>

        {/* Actions */}
        {isInkRoad ? (
          <div className="mt-5 flex flex-wrap gap-2">
            {!isComplete ? (
              <button
                type="button"
                onClick={onResume}
                className="kaze-btn-primary flex-1 px-4 py-2.5 rounded-xl font-display text-sm font-extrabold cursor-pointer whitespace-nowrap"
              >
                Resume
              </button>
            ) : fellOff ? (
              <button
                type="button"
                data-start="true"
                onClick={onRaceAgainInk}
                className="kaze-btn-primary flex-1 px-4 py-2.5 rounded-xl font-display text-sm font-extrabold cursor-pointer whitespace-nowrap"
              >
                Try Race Again
              </button>
            ) : hasNextInkLevel ? (
              <button
                type="button"
                data-start="true"
                data-testid="next-ink-level-btn"
                onClick={onNextInkLevel}
                className="kaze-btn-primary flex-1 px-4 py-2.5 rounded-xl font-display text-sm font-extrabold cursor-pointer whitespace-nowrap"
              >
                Next Ink Level (Lv {inkLevelNumber + 1}) →
              </button>
            ) : (
              <button
                type="button"
                data-start="true"
                onClick={onNewInkPuzzle}
                className="kaze-btn-primary flex-1 px-4 py-2.5 rounded-xl font-display text-sm font-extrabold cursor-pointer whitespace-nowrap"
              >
                New Random Puzzle
              </button>
            )}

            {isComplete && !fellOff ? (
              <>
                <button
                  type="button"
                  onClick={onRaceAgainInk}
                  className="kaze-btn-paper px-3.5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  Race Again
                </button>
                {hasNextInkLevel && (
                  <button
                    type="button"
                    onClick={onNewInkPuzzle}
                    className="kaze-btn-paper px-3.5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    Random
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={onNewInkPuzzle}
                className="kaze-btn-paper px-3.5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap"
              >
                Random
              </button>
            )}

            <button
              type="button"
              onClick={onRedrawSameInk}
              className="kaze-btn-paper px-3.5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              Redraw
            </button>

            <button
              type="button"
              onClick={onReturnTitle}
              className="px-3 py-2.5 rounded-xl text-xs font-bold text-[#556070] hover:text-[#171c24] transition-colors cursor-pointer"
            >
              Title
            </button>
          </div>
        ) : (
          <div className="mt-5 flex flex-wrap gap-2">
            {!isComplete ? (
              <button
                type="button"
                onClick={onResume}
                className="kaze-btn-primary flex-1 px-5 py-2.5 rounded-xl font-display text-sm font-extrabold cursor-pointer whitespace-nowrap"
              >
                {isDelivery ? 'Resume Delivery' : isSkyClimb ? 'Resume Climb' : 'Resume Flight'}
              </button>
            ) : hasNextLevel ? (
              <button
                type="button"
                data-start="true"
                data-testid="next-level-btn"
                onClick={onNextLevel}
                className="kaze-btn-primary flex-1 px-5 py-2.5 rounded-xl font-display text-sm font-extrabold cursor-pointer whitespace-nowrap"
              >
                Next Level (Lv {levelNumber + 1}) →
              </button>
            ) : (
              <button
                type="button"
                onClick={onContinueFreeDrift}
                className="kaze-btn-primary flex-1 px-5 py-2.5 rounded-xl font-display text-sm font-extrabold cursor-pointer whitespace-nowrap"
              >
                Keep Drifting
              </button>
            )}

            {hasNextLevel && (
              <button
                type="button"
                onClick={onContinueFreeDrift}
                className="kaze-btn-paper px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap"
              >
                Free Drift
              </button>
            )}

            <button
              type="button"
              data-start={isComplete && !hasNextLevel ? 'true' : undefined}
              onClick={onRestart}
              className="kaze-btn-paper px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              {isComplete ? 'Fly Again' : 'Restart'}
            </button>

            <button
              type="button"
              onClick={onReturnTitle}
              className="px-3 py-2.5 rounded-xl text-xs font-bold text-[#556070] hover:text-[#171c24] transition-colors cursor-pointer"
            >
              {isDelivery ? 'Dispatch' : 'Title'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
