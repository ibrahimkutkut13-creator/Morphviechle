import React, { useEffect, useState } from 'react';
import {
  COURIER_VEHICLES,
  type CourierProfileState,
  type CourierVehicleId,
  getCourierVehicleSpec,
} from '../game/deliveryMode';
import {
  MAX_UPGRADE_LEVEL,
  UPGRADE_STAT_META,
  VEHICLE_NITRO_COLORS,
  VEHICLE_PAINTS,
  type UpgradeStatKey,
  type VehicleCustomization,
  type VisualKitId,
  computeVehicleDisplayStats,
  computeVehiclePhysicsModifiers,
  createDefaultVehicleUpgradeRecord,
  getGarageSectionLabelsForVehicle,
  getNextStatUpgradeCost,
  getVehiclePostersForVehicle,
  getVisualKitsForVehicle,
} from '../game/courierGarage';

interface CourierGarageModalProps {
  open: boolean;
  profile: CourierProfileState;
  onSelectVehicle: (vehicleId: CourierVehicleId) => void;
  onPurchaseUpgrade: (vehicleId: CourierVehicleId, stat: UpgradeStatKey) => void;
  onSelectVisualKit: (vehicleId: CourierVehicleId, kitId: VisualKitId) => void;
  onUpdateCustomization: (
    vehicleId: CourierVehicleId,
    patch: Partial<VehicleCustomization>,
  ) => void;
  onOpenClassicLoadout: () => void;
  onClose: () => void;
}

const STAT_KEYS: readonly UpgradeStatKey[] = ['speed', 'handling', 'suspension'];

type GarageTab = 'upgrades' | 'style';

export const CourierGarageModal: React.FC<CourierGarageModalProps> = ({
  open,
  profile,
  onSelectVehicle,
  onPurchaseUpgrade,
  onSelectVisualKit,
  onUpdateCustomization,
  onOpenClassicLoadout,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<GarageTab>('upgrades');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const vehicleId = profile.selectedVehicleId;
  const vehicle = getCourierVehicleSpec(vehicleId);
  const record =
    profile.vehicleUpgrades[vehicleId] ?? createDefaultVehicleUpgradeRecord(vehicleId);
  const displayStats = computeVehicleDisplayStats(vehicleId, record);
  const mods = computeVehiclePhysicsModifiers(record, vehicleId);
  const custom = mods.customization;
  const vehicleKits = getVisualKitsForVehicle(vehicleId);
  const vehiclePosters = getVehiclePostersForVehicle(vehicleId);
  const sectionLabels = getGarageSectionLabelsForVehicle(vehicleId);

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center sm:justify-start p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="courier-garage-heading"
      data-testid="courier-garage-modal"
    >
      {/* Left-docked sunlit washi workshop keeping right half open for 3D vehicle turntable */}
      <div className="kaze-paper kaze-scroll pointer-events-auto w-full max-w-[464px] max-h-[calc(100dvh-1.25rem)] sm:max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl p-3.5 sm:p-4">
        {/* Header & Wallet */}
        <div className="flex items-center justify-between gap-3 pb-2.5 border-b-[1.5px] border-[#dfd5c3]">
          <div>
            <h2
              id="courier-garage-heading"
              className="font-display text-xl sm:text-2xl font-extrabold text-[#171c24] leading-tight"
            >
              Courier Garage
            </h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right tabular-nums">
              <div
                data-testid="garage-wallet-cash"
                className="font-display text-sm font-extrabold text-[#171c24] leading-tight"
              >
                ${profile.cash.toLocaleString()}
              </div>
              <div
                data-testid="garage-wallet-seals"
                className="text-[11px] font-bold text-[#b56d07] leading-tight"
              >
                ★ {profile.sunburstSeals} Seals
              </div>
            </div>
            <button
              type="button"
              data-testid="garage-close-btn"
              onClick={onClose}
              className="kaze-btn-paper px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Done
            </button>
          </div>
        </div>

        {/* 6-Vehicle Selector Grid */}
        <div className="mt-2.5">
          <div className="flex items-center justify-between text-[11px] text-[#556070] mb-1.5">
            <span className="font-bold text-[#171c24]">Vehicles</span>
            <span className="font-semibold tabular-nums">
              {displayStats.evoLabel} · Lv {displayStats.totalLevels}/{displayStats.maxTotalLevels}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {COURIER_VEHICLES.map((v) => {
              const selected = v.id === vehicleId;
              const vRec =
                profile.vehicleUpgrades[v.id] ?? createDefaultVehicleUpgradeRecord();
              const vTotal = vRec.speed + vRec.handling + vRec.suspension;
              return (
                <button
                  key={v.id}
                  type="button"
                  data-testid={`garage-vehicle-${v.id}`}
                  aria-pressed={selected}
                  onClick={() => onSelectVehicle(v.id)}
                  className="px-2.5 py-2 rounded-xl text-left transition-all cursor-pointer overflow-hidden"
                  style={
                    selected
                      ? {
                          backgroundColor: '#171c24',
                          color: '#fffdf8',
                          border: '2px solid #171c24',
                        }
                      : {
                          backgroundColor: '#ece5d6',
                          color: '#171c24',
                          border: '1.5px solid #d5cbb8',
                        }
                  }
                >
                  <div className="text-xs font-extrabold truncate">{v.shortName}</div>
                  <div
                    className={`text-[10px] font-semibold tabular-nums ${
                      selected ? 'text-[#f4be37]' : 'text-[#5b6473]'
                    }`}
                  >
                    {v.category === 'air' ? 'Aerial' : 'Ground'}
                    {vTotal > 0 ? ` · +${vTotal}` : ' · Stock'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Vehicle Stats */}
        <div className="mt-3 pt-2.5 border-t border-[#dfd5c3]">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-sm font-extrabold text-[#171c24]">{vehicle.name}</h3>
            <span className="text-[11px] font-bold text-[#177c8d] tabular-nums">
              {Math.round(mods.speedScale * 100)}% Speed ·{' '}
              {Math.round((1 - mods.cargoDamageScale) * 100)}% Guard
            </span>
          </div>
          <p className="text-[11px] text-[#556070]">{vehicle.specialty}</p>

          <div className="mt-2 grid grid-cols-3 gap-2.5 tabular-nums">
            {[
              { label: 'Speed', value: displayStats.speedScore, color: '#1fa3b8' },
              { label: 'Handling', value: displayStats.handlingScore, color: '#1f9d68' },
              { label: 'Cargo Care', value: displayStats.protectionScore, color: '#e8a317' },
            ].map((bar) => (
              <div key={bar.label}>
                <div className="flex items-baseline justify-between text-[10.5px] font-bold text-[#556070]">
                  <span>{bar.label}</span>
                  <span className="text-[#171c24]">{bar.value}</span>
                </div>
                <div className="mt-1 h-1.5 rounded-sm overflow-hidden bg-[#dfd5c3]">
                  <div
                    className="h-full rounded-sm transition-[width] duration-200"
                    style={{ width: `${bar.value}%`, backgroundColor: bar.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Workshop Tabs */}
        <div className="mt-3 grid grid-cols-2 gap-1.5 p-1 rounded-xl kaze-paper-tray">
          <button
            type="button"
            data-testid="garage-tab-upgrades"
            aria-pressed={activeTab === 'upgrades'}
            onClick={() => setActiveTab('upgrades')}
            className={`py-1.5 px-2.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'upgrades'
                ? 'bg-[#171c24] text-[#fffdf8]'
                : 'text-[#4c5666] hover:text-[#171c24]'
            }`}
          >
            Parts &amp; Kits
          </button>
          <button
            type="button"
            data-testid="garage-tab-style"
            aria-pressed={activeTab === 'style'}
            onClick={() => setActiveTab('style')}
            className={`py-1.5 px-2.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'style'
                ? 'bg-[#171c24] text-[#fffdf8]'
                : 'text-[#4c5666] hover:text-[#171c24]'
            }`}
          >
            Paint &amp; Nitro
          </button>
        </div>

        {activeTab === 'upgrades' ? (
          <>
            {/* Performance Parts */}
            <div className="mt-2.5 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-extrabold text-[#171c24]">Performance Parts</span>
                <span className="text-[10.5px] text-[#5e6775]">{sectionLabels.partsHint}</span>
              </div>

              {STAT_KEYS.map((statKey) => {
                const meta = UPGRADE_STAT_META[statKey];
                const level = record[statKey];
                const cost = getNextStatUpgradeCost(statKey, level);
                const isMax = cost === null;
                const canAfford = cost !== null && profile.cash >= cost;

                return (
                  <div
                    key={statKey}
                    className="flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 bg-[#fffdf8] border border-[#dfd5c3]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-xs font-extrabold text-[#171c24]">
                          {meta.label}
                        </span>
                        <span
                          data-testid={`garage-level-${statKey}`}
                          className="text-[11px] font-bold text-[#556070] tabular-nums"
                        >
                          Lv {level}/{MAX_UPGRADE_LEVEL}
                        </span>
                      </div>
                      <div className="text-[10px] text-[#646e7d] truncate">{meta.effectHint}</div>
                      <div className="mt-1.5 flex items-center gap-1">
                        {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, idx) => (
                          <span
                            key={idx}
                            className="h-1.5 flex-1 rounded-sm"
                            style={{
                              backgroundColor: idx < level ? '#171c24' : '#e0d6c4',
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid={`garage-buy-${statKey}`}
                      disabled={isMax || !canAfford}
                      onClick={() => onPurchaseUpgrade(vehicleId, statKey)}
                      className={`shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-extrabold tabular-nums transition-colors whitespace-nowrap ${
                        isMax
                          ? 'bg-[#ece5d6] text-[#5e6775] cursor-default'
                          : canAfford
                            ? 'kaze-btn-ink cursor-pointer'
                            : 'bg-[#ece5d6] text-[#8d95a3] cursor-not-allowed'
                      }`}
                    >
                      {isMax ? 'Maxed' : `$${cost}`}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Prestige Visual Kits */}
            <div className="mt-3 pt-2.5 border-t border-[#dfd5c3]">
              <div className="flex items-baseline justify-between mb-1.5">
                <span className="text-xs font-extrabold text-[#171c24]">
                  {sectionLabels.kitsTitle}
                </span>
                <span className="text-[10.5px] font-bold text-[#a36606]">
                  ★ S-Rank Seals
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {vehicleKits.map((kit) => {
                  const unlocked = record.unlockedKits.includes(kit.id);
                  const equipped = record.equippedKit === kit.id;
                  const canUnlock = !unlocked && profile.sunburstSeals >= kit.sealCost;

                  return (
                    <button
                      key={kit.id}
                      type="button"
                      data-testid={`garage-kit-${kit.id}`}
                      disabled={!unlocked && !canUnlock}
                      onClick={() => onSelectVisualKit(vehicleId, kit.id)}
                      className={`text-left rounded-xl p-2 transition-colors ${
                        equipped
                          ? 'bg-[#171c24] text-[#fffdf8] cursor-default'
                          : unlocked || canUnlock
                            ? 'bg-[#fffdf8] hover:bg-[#f2ece0] text-[#171c24] cursor-pointer'
                            : 'bg-[#efe8da] text-[#858e9c] cursor-not-allowed'
                      }`}
                      style={{
                        border: equipped
                          ? '2px solid #171c24'
                          : '1.5px solid #d5cbb8',
                      }}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="flex items-center gap-1.5 text-[11px] font-extrabold truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/25"
                            style={{ backgroundColor: kit.accentHex }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{kit.name}</span>
                        </span>
                        <span
                          className={`text-[10px] font-extrabold tabular-nums shrink-0 ${
                            equipped
                              ? 'text-[#f4be37]'
                              : unlocked
                                ? 'text-[#177c8d]'
                                : canUnlock
                                  ? 'text-[#b56d07]'
                                  : 'text-[#9098a6]'
                          }`}
                        >
                          {equipped ? 'On' : unlocked ? 'Equip' : `★ ${kit.sealCost}`}
                        </span>
                      </div>
                      <div
                        className={`mt-0.5 text-[10px] leading-snug truncate ${
                          equipped ? 'text-[#c2c9d4]' : 'text-[#5e6775]'
                        }`}
                      >
                        {kit.summary}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <div className="mt-2.5 space-y-2.5">
            {/* Body Paint */}
            <div>
              <div className="flex items-baseline justify-between mb-1.5">
                <span className="text-xs font-extrabold text-[#171c24]">Body Paint</span>
                <span className="text-[11px] font-bold text-[#556070]">{mods.paint.name}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {VEHICLE_PAINTS.map((paint) => {
                  const selected = custom.paintId === paint.id;
                  return (
                    <button
                      key={paint.id}
                      type="button"
                      data-testid={`garage-paint-${paint.id}`}
                      aria-pressed={selected}
                      onClick={() => onUpdateCustomization(vehicleId, { paintId: paint.id })}
                      className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-left transition-colors cursor-pointer overflow-hidden ${
                        selected
                          ? 'bg-[#171c24] text-[#fffdf8] border-[1.5px] border-[#171c24]'
                          : 'bg-[#fffdf8] hover:bg-[#f2ece0] text-[#171c24] border border-[#d5cbb8]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-black/25"
                        style={{ backgroundColor: paint.hex }}
                        aria-hidden="true"
                      />
                      <span className="text-[10.5px] font-bold truncate">
                        {paint.name.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Posters / Decals */}
            <div className="pt-2 border-t border-[#dfd5c3]">
              <div className="flex items-baseline justify-between mb-1.5">
                <span className="text-xs font-extrabold text-[#171c24]">
                  {sectionLabels.postersTitle}
                </span>
                <span className="text-[11px] font-bold text-[#556070]">{mods.poster.name}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {vehiclePosters.map((poster) => {
                  const selected = mods.poster.id === poster.id;
                  return (
                    <button
                      key={poster.id}
                      type="button"
                      data-testid={`garage-poster-${poster.id}`}
                      aria-pressed={selected}
                      onClick={() => onUpdateCustomization(vehicleId, { posterId: poster.id })}
                      className={`rounded-lg px-2 py-1.5 text-left transition-colors cursor-pointer overflow-hidden ${
                        selected
                          ? 'bg-[#171c24] text-[#fffdf8] border-[1.5px] border-[#171c24]'
                          : 'bg-[#fffdf8] hover:bg-[#f2ece0] text-[#171c24] border border-[#d5cbb8]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{
                            backgroundColor: poster.bgHex,
                            border: `1.5px solid ${poster.accentHex}`,
                          }}
                          aria-hidden="true"
                        />
                        <span className="text-[10.5px] font-bold truncate">{poster.name}</span>
                      </div>
                      <div
                        className={`text-[9.5px] truncate ${
                          selected ? 'text-[#bfc7d4]' : 'text-[#646e7d]'
                        }`}
                      >
                        {poster.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Nitro Color */}
            <div className="pt-2 border-t border-[#dfd5c3]">
              <div className="flex items-baseline justify-between mb-1.5">
                <span className="text-xs font-extrabold text-[#171c24]">
                  {sectionLabels.nitroTitle}
                </span>
                <span className="text-[11px] font-bold text-[#556070]">{mods.nitro.name}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {VEHICLE_NITRO_COLORS.map((nitro) => {
                  const selected = custom.nitroId === nitro.id;
                  return (
                    <button
                      key={nitro.id}
                      type="button"
                      data-testid={`garage-nitro-${nitro.id}`}
                      aria-pressed={selected}
                      onClick={() => onUpdateCustomization(vehicleId, { nitroId: nitro.id })}
                      className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-left transition-colors cursor-pointer overflow-hidden ${
                        selected
                          ? 'bg-[#171c24] text-[#fffdf8] border-[1.5px] border-[#171c24]'
                          : 'bg-[#fffdf8] hover:bg-[#f2ece0] text-[#171c24] border border-[#d5cbb8]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-black/25"
                        style={{ backgroundColor: nitro.hex }}
                        aria-hidden="true"
                      />
                      <span className="text-[10.5px] font-bold truncate">{nitro.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-3.5 pt-3 border-t-[1.5px] border-[#dfd5c3] flex items-center justify-between gap-3">
          <button
            type="button"
            data-testid="garage-classic-loadout-btn"
            onClick={onOpenClassicLoadout}
            className="text-xs font-bold text-[#4d5766] hover:text-[#171c24] underline underline-offset-4 cursor-pointer whitespace-nowrap"
          >
            Classic Rig &amp; Road
          </button>

          <button
            type="button"
            data-testid="garage-drive-btn"
            onClick={onClose}
            className="kaze-btn-primary px-4 py-2 rounded-xl font-display text-xs font-extrabold cursor-pointer whitespace-nowrap"
          >
            Drive {vehicle.shortName} →
          </button>
        </div>
      </div>

      {/* Live 3D Showcase Caption at bottom-right */}
      <div className="hidden lg:block fixed bottom-5 right-6 pointer-events-none">
        <div className="kaze-hud px-3.5 py-2 rounded-xl text-xs font-bold text-[#fffdf8] tabular-nums">
          {vehicle.name} · {mods.paint.name} · {mods.poster.name} · {mods.nitro.name}
        </div>
      </div>
    </div>
  );
};
