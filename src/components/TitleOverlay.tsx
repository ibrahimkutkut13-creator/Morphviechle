import React from 'react';
import { GameMode, OpenWorldTravelMode, ShadingStyle } from '../game/FlightWorld';
import { VehicleLoadout } from '../game/loadout';
import { INK_LEVELS } from '../game/inkRoadMode';
import {
  LEVELS,
  WORLD_THEMES,
  WorldMapId,
  getWorldTheme,
} from '../game/worldLayout';
import {
  GRAPHICS_QUALITY_ORDER,
  GRAPHICS_QUALITY_PRESETS,
  GraphicsQualityId,
} from '../game/graphicsQuality';
import {
  getCourierVehicleSpec,
  type CourierProfileState,
  type CourierVehicleId,
  type DeliveryContract,
} from '../game/deliveryMode';
import type { CourierSettings } from '../game/deliverySettings';
import { DispatchBoardPanel } from './DispatchBoardPanel';
import {
  GarageIcon,
  ModeIcon,
  ParcelIcon,
  PlayIcon,
  SlidersIcon,
  VehicleIcon,
} from './HudIcons';

interface TitleOverlayProps {
  mode: GameMode;
  openWorldMode: OpenWorldTravelMode;
  loadout: VehicleLoadout;
  shadingStyle: ShadingStyle;
  graphicsQuality: GraphicsQualityId;
  mapId: WorldMapId;
  levelNumber: number;
  inkLevelNumber: number;
  completedLevels: number[];
  bestTimes: Record<number, number>;
  inkCompletedLevels: number[];
  inkBestTimes: Record<number, number>;
  courierProfile: CourierProfileState;
  courierSettings: CourierSettings;
  dispatchContracts: readonly DeliveryContract[];
  selectedContractId: string;
  previewVehicleId: CourierVehicleId;
  expressGuarantee: boolean;
  onSelectContract: (contract: DeliveryContract) => void;
  onRefreshBoard: () => void;
  onToggleExpress: () => void;
  onSelectCourierVehicle: (vehicleId: CourierVehicleId) => void;
  onPreviewCourierVehicle: (vehicleId: CourierVehicleId) => void;
  onChangeCourierSettings: (next: CourierSettings) => void;
  onLaunchDelivery: () => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectOpenWorldMode: (travelMode: OpenWorldTravelMode) => void;
  onOpenLoadout: () => void;
  onSelectShadingStyle: (style: ShadingStyle) => void;
  onSelectGraphicsQuality: (quality: GraphicsQualityId) => void;
  onSelectMap: (mapId: WorldMapId) => void;
  onSelectLevel: (levelNumber: number) => void;
  onSelectInkLevel: (levelNumber: number) => void;
  onOpenSettings: () => void;
  onStart: () => void;
}

const MODE_OPTIONS: readonly {
  id: GameMode;
  label: string;
  shortLabel: string;
  accentHex: string;
}[] = [
  { id: 'delivery', label: 'Courier', shortLabel: 'Courier', accentHex: '#e14932' },
  { id: 'journey', label: 'Journey', shortLabel: 'Journey', accentHex: '#1fa3b8' },
  { id: 'freedrift', label: 'Free Drift', shortLabel: 'Drift', accentHex: '#2c7eb8' },
  { id: 'inkroad', label: 'Ink Road', shortLabel: 'Ink', accentHex: '#7c4dff' },
  { id: 'skyclimb', label: 'Sky Climb', shortLabel: 'Climb', accentHex: '#1f9d68' },
];

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  mode,
  openWorldMode,
  loadout: _loadout,
  shadingStyle: _shadingStyle,
  graphicsQuality,
  mapId,
  levelNumber,
  inkLevelNumber,
  completedLevels,
  bestTimes: _bestTimes,
  inkCompletedLevels,
  inkBestTimes: _inkBestTimes,
  courierProfile,
  courierSettings,
  dispatchContracts,
  selectedContractId,
  previewVehicleId,
  expressGuarantee,
  onSelectContract,
  onRefreshBoard,
  onToggleExpress,
  onSelectCourierVehicle,
  onPreviewCourierVehicle,
  onChangeCourierSettings,
  onLaunchDelivery,
  onSelectMode,
  onSelectOpenWorldMode,
  onOpenLoadout,
  onSelectShadingStyle: _onSelectShadingStyle,
  onSelectGraphicsQuality,
  onSelectMap,
  onSelectLevel,
  onSelectInkLevel,
  onOpenSettings,
  onStart,
}) => {
  const activeTheme = getWorldTheme(mapId);
  const activeContract =
    dispatchContracts.find((c) => c.id === selectedContractId) ?? dispatchContracts[0];
  const previewVehicleSpec = getCourierVehicleSpec(previewVehicleId);
  const previewRoleLabel =
    previewVehicleId === courierSettings.roadMorphVehicle
      ? 'ROAD · STARTING VEHICLE'
      : previewVehicleId === courierSettings.offroadMorphVehicle
        ? 'OFF-ROAD MORPH'
        : previewVehicleId === courierSettings.airMorphVehicle
          ? 'AIR MORPH'
          : previewVehicleId === courierSettings.waterMorphVehicle
            ? 'WATER MORPH'
            : `${previewVehicleSpec.domain.toUpperCase()} VEHICLE`;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex items-start justify-center sm:justify-start p-3 sm:p-5">
      <div
        className={
          mode === 'delivery'
            ? 'w-full max-w-[464px] sm:w-[446px] pointer-events-auto'
            : 'w-full max-w-[364px] sm:w-[348px] pointer-events-auto'
        }
      >
        <div className="kaze-paper kaze-scroll w-full rounded-2xl p-3.5 sm:p-4 max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2.5rem)] overflow-y-auto">
          {/* Masthead: Hanko Seal + Fuyukaze Wordmark + Settings */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b-[1.5px] border-[#dfd5c3]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                aria-hidden="true"
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-display text-sm font-extrabold text-[#fffdf8]"
                style={{
                  backgroundColor: mode === 'delivery' ? '#e14932' : activeTheme.swatchColors[2],
                  border: '1.5px solid #171c24',
                  boxShadow: '0 2px 0 #171c24',
                }}
              >
                風
              </div>
              <div className="min-w-0">
                <h1 className="font-wordmark text-[26px] font-bold tracking-tight text-[#171c24] leading-none truncate">
                  Fuyukaze
                </h1>
              </div>
            </div>

            <button
              type="button"
              data-testid="title-settings-btn"
              aria-label="Settings"
              title="Settings"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="kaze-btn-paper w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
            >
              <SlidersIcon size={16} />
            </button>
          </div>

          {/* 5-Mode Clear Segmented Strip (Icon + Short Label) */}
          <div
            className="mt-3 grid grid-cols-5 gap-1 p-1 rounded-xl kaze-paper-tray"
            role="group"
            aria-label="Game mode"
          >
            {MODE_OPTIONS.map((opt) => {
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`title-mode-${opt.id}`}
                  aria-label={opt.label}
                  aria-pressed={active}
                  title={opt.label}
                  onClick={() => onSelectMode(opt.id)}
                  className="py-1.5 px-1 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer"
                  style={
                    active
                      ? {
                          backgroundColor: '#171c24',
                          color: '#fffdf8',
                          boxShadow: '0 2px 0 rgba(23, 28, 36, 0.25)',
                        }
                      : {
                          backgroundColor: 'transparent',
                          color: '#4c5563',
                        }
                  }
                >
                  <span style={{ color: active ? opt.accentHex : 'currentColor' }}>
                    <ModeIcon mode={opt.id} size={14} />
                  </span>
                  <span className="text-[10px] font-bold leading-none tracking-tight">
                    {opt.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {mode === 'delivery' ? (
            <DispatchBoardPanel
              profile={courierProfile}
              courierSettings={courierSettings}
              contracts={dispatchContracts}
              selectedContractId={selectedContractId}
              previewVehicleId={previewVehicleId}
              expressGuarantee={expressGuarantee}
              onSelectContract={onSelectContract}
              onRefreshBoard={onRefreshBoard}
              onToggleExpress={onToggleExpress}
              onSelectVehicle={onSelectCourierVehicle}
              onPreviewVehicle={onPreviewCourierVehicle}
              onChangeCourierSettings={onChangeCourierSettings}
              onLaunchDelivery={onLaunchDelivery}
              onOpenGarage={onOpenLoadout}
            />
          ) : (
            <div className="mt-3 space-y-2.5">
              {/* Open-World Fly / Ride Toggle */}
              {mode !== 'inkroad' && mode !== 'skyclimb' && (
                <div
                  className="grid grid-cols-2 gap-1.5 p-1 rounded-xl kaze-paper-tray"
                  role="group"
                  aria-label="Travel mode"
                >
                  <button
                    type="button"
                    data-testid="title-openworld-fly"
                    title="Fly"
                    aria-pressed={openWorldMode === 'fly'}
                    onClick={() => onSelectOpenWorldMode('fly')}
                    className={`h-9 rounded-lg flex items-center justify-center gap-1.5 text-xs font-bold transition-all cursor-pointer ${
                      openWorldMode === 'fly'
                        ? 'bg-[#171c24] text-[#fffdf8] shadow-sm'
                        : 'text-[#4c5563] hover:text-[#171c24] hover:bg-[#fffdf8]/60'
                    }`}
                  >
                    <VehicleIcon vehicleId="plane" size={14} />
                    <span>Fly</span>
                  </button>
                  <button
                    type="button"
                    data-testid="title-openworld-ride"
                    title="Ride"
                    aria-pressed={openWorldMode === 'ride'}
                    onClick={() => onSelectOpenWorldMode('ride')}
                    className={`h-9 rounded-lg flex items-center justify-center gap-1.5 text-xs font-bold transition-all cursor-pointer ${
                      openWorldMode === 'ride'
                        ? 'bg-[#171c24] text-[#fffdf8] shadow-sm'
                        : 'text-[#4c5563] hover:text-[#171c24] hover:bg-[#fffdf8]/60'
                    }`}
                  >
                    <VehicleIcon vehicleId="hoverboard" size={14} />
                    <span>Ride</span>
                  </button>
                </div>
              )}

              {/* 3 World Swatches */}
              <div>
                <div className="text-[11px] font-bold text-[#5a6372] mb-1.5 px-0.5">
                  World
                </div>
                <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="World map">
                  {WORLD_THEMES.map((theme) => {
                    const selected = mapId === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        data-testid={`title-map-${theme.id}`}
                        title={theme.name}
                        aria-pressed={selected}
                        onClick={() => onSelectMap(theme.id)}
                        className="px-2 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                        style={
                          selected
                            ? {
                                backgroundColor: '#fffdf8',
                                border: '2px solid #171c24',
                                boxShadow: '0 2px 0 #171c24',
                                color: '#171c24',
                              }
                            : {
                                backgroundColor: '#ece5d6',
                                border: '1.5px solid #d5cbb8',
                                color: '#475161',
                              }
                        }
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#171c24]/40"
                          style={{ backgroundColor: theme.swatchColors[2] }}
                        />
                        <span className="text-xs font-bold truncate">
                          {theme.name.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Level Grid */}
              {mode === 'inkroad' ? (
                <div>
                  <div className="text-[11px] font-bold text-[#5a6372] mb-1.5 px-0.5">
                    Ink Course
                  </div>
                  <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Ink Road levels">
                    {INK_LEVELS.map((lvl) => {
                      const isActive = lvl.levelNumber === inkLevelNumber;
                      const isDone = inkCompletedLevels.includes(lvl.levelNumber);
                      return (
                        <button
                          key={lvl.levelNumber}
                          type="button"
                          data-testid={`title-ink-level-${lvl.levelNumber}`}
                          title={lvl.title}
                          onClick={() => onSelectInkLevel(lvl.levelNumber)}
                          className="h-9 rounded-lg text-xs font-extrabold tabular-nums transition-all cursor-pointer"
                          style={
                            isActive
                              ? {
                                  backgroundColor: '#171c24',
                                  color: '#fffdf8',
                                  border: '2px solid #171c24',
                                }
                              : isDone
                                ? {
                                    backgroundColor: '#dcf3e6',
                                    color: '#166b47',
                                    border: '1.5px solid #8bd0ad',
                                  }
                                : {
                                    backgroundColor: '#ece5d6',
                                    color: '#394352',
                                    border: '1.5px solid #d5cbb8',
                                  }
                          }
                        >
                          {lvl.levelNumber}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : mode !== 'skyclimb' ? (
                <div>
                  <div className="text-[11px] font-bold text-[#5a6372] mb-1.5 px-0.5">
                    Stage
                  </div>
                  <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Levels">
                    {LEVELS.map((lvl) => {
                      const isActive = lvl.levelNumber === levelNumber;
                      const isDone = completedLevels.includes(lvl.levelNumber);
                      return (
                        <button
                          key={lvl.levelNumber}
                          type="button"
                          data-testid={`title-level-${lvl.levelNumber}`}
                          title={lvl.title}
                          onClick={() => onSelectLevel(lvl.levelNumber)}
                          className="h-9 rounded-lg text-xs font-extrabold tabular-nums transition-all cursor-pointer"
                          style={
                            isActive
                              ? {
                                  backgroundColor: '#171c24',
                                  color: '#fffdf8',
                                  border: '2px solid #171c24',
                                }
                              : isDone
                                ? {
                                    backgroundColor: '#dcf3e6',
                                    color: '#166b47',
                                    border: '1.5px solid #8bd0ad',
                                  }
                                : {
                                    backgroundColor: '#ece5d6',
                                    color: '#394352',
                                    border: '1.5px solid #d5cbb8',
                                  }
                          }
                        >
                          {lvl.levelNumber}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Graphics Quality Row */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl kaze-paper-tray">
                {GRAPHICS_QUALITY_ORDER.map((qId) => {
                  const preset = GRAPHICS_QUALITY_PRESETS[qId];
                  const active = graphicsQuality === qId;
                  return (
                    <button
                      key={qId}
                      type="button"
                      data-testid={`title-graphics-${qId}`}
                      title={preset.description}
                      onClick={() => onSelectGraphicsQuality(qId)}
                      className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#fffdf8] text-[#171c24] shadow-sm border border-[#171c24]/25'
                          : 'text-[#556070] hover:text-[#171c24]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Action Row: Garage + Play CTA */}
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  data-testid="title-garage-btn"
                  aria-label="Open Garage"
                  title="Garage"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenLoadout();
                  }}
                  className="kaze-btn-paper w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
                >
                  <GarageIcon size={17} />
                </button>
                <button
                  type="button"
                  data-start="true"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onStart();
                  }}
                  className="kaze-btn-primary flex-1 h-11 rounded-xl flex items-center justify-center gap-2 font-display text-sm font-extrabold tracking-wide cursor-pointer"
                >
                  <PlayIcon size={14} />
                  <span>Play</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live 3D Vehicle & Map Preview Caption anchored in the open bottom-right viewport */}
      {mode === 'delivery' && activeContract && (
        <div
          data-testid="picker-live-preview-card"
          className="hidden md:flex fixed right-5 bottom-5 pointer-events-none flex-col gap-1.5 rounded-2xl px-4 py-3 kaze-hud max-w-[320px]"
          style={{ borderColor: '#f4be37' }}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#f4be37]">
              {previewRoleLabel}
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#38e8b0]">
              <ParcelIcon size={11} />
              {courierSettings.dropMode === 'park' ? 'PARK IN BAY' : 'THROW PARCEL'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#f4be37] shrink-0">
              <VehicleIcon vehicleId={previewVehicleId} size={20} />
            </span>
            <span className="font-display text-lg font-extrabold text-[#fffdf8] leading-tight truncate">
              {previewVehicleSpec.name}
            </span>
          </div>
          <div className="text-[11px] font-medium text-[#d5dce6] leading-snug">
            {previewVehicleSpec.specialty}
          </div>
          <div className="pt-1.5 mt-0.5 border-t border-white/15 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-[#fffdf8] truncate">
              Map · {activeContract.realmName}
            </span>
            <span className="font-extrabold text-[#f4be37] shrink-0">
              {activeContract.stops.length} Delivery Bays
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
