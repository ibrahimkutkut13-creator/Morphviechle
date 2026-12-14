import React from 'react';
import {
  type CourierProfileState,
  type CourierVehicleId,
  type DeliveryContract,
  estimateContractPayoutPreview,
  getCourierVehicleSpec,
} from '../game/deliveryMode';
import {
  MORPH_DOMAINS,
  type CourierSettings,
} from '../game/deliverySettings';
import {
  GarageIcon,
  ParcelIcon,
  PlayIcon,
  RefreshIcon,
  TerrainIcon,
  VehicleIcon,
} from './HudIcons';

interface DispatchBoardPanelProps {
  profile: CourierProfileState;
  courierSettings: CourierSettings;
  contracts: readonly DeliveryContract[];
  selectedContractId: string;
  previewVehicleId: CourierVehicleId;
  expressGuarantee: boolean;
  onSelectContract: (contract: DeliveryContract) => void;
  onRefreshBoard: () => void;
  onToggleExpress: () => void;
  onSelectVehicle: (vehicleId: CourierVehicleId) => void;
  onPreviewVehicle: (vehicleId: CourierVehicleId) => void;
  onChangeCourierSettings: (next: CourierSettings) => void;
  onLaunchDelivery: () => void;
  onOpenGarage: () => void;
}

const TERRAIN_ACCENT: Record<string, string> = {
  road: '#c97a06',
  offroad: '#1a8b5b',
  air: '#127d91',
  water: '#137785',
};

const TERRAIN_LABEL: Record<string, string> = {
  road: 'Road',
  offroad: 'Off-Road',
  air: 'Air',
  water: 'Water',
};

const VEHICLE_BUTTON_LABEL: Record<CourierVehicleId, string> = {
  car: 'Hypercar',
  motorcycle: 'Moto',
  rally: 'Rally Car',
  hoverboard: 'Hoverboard',
  plane: 'Sky Jet',
  'classic-plane': 'Prop Plane',
  drone: 'Drone',
  watercraft: 'Hydro-Sub',
  bird: 'Spirit Bird',
};

export const DispatchBoardPanel: React.FC<DispatchBoardPanelProps> = ({
  profile,
  courierSettings,
  contracts,
  selectedContractId,
  previewVehicleId,
  expressGuarantee,
  onSelectContract,
  onRefreshBoard,
  onToggleExpress,
  onSelectVehicle,
  onPreviewVehicle,
  onChangeCourierSettings,
  onLaunchDelivery,
  onOpenGarage,
}) => {
  const activeContract =
    contracts.find((c) => c.id === selectedContractId) ?? contracts[0];
  const startVehicleSpec = getCourierVehicleSpec(courierSettings.roadMorphVehicle);

  const handlePickDomainVehicle = (
    settingKey: (typeof MORPH_DOMAINS)[number]['settingKey'],
    vehicleId: CourierVehicleId,
  ) => {
    onChangeCourierSettings({
      ...courierSettings,
      [settingKey]: vehicleId,
    });
    onPreviewVehicle(vehicleId);
    if (settingKey === 'roadMorphVehicle') {
      onSelectVehicle(vehicleId);
    }
  };

  return (
    <div className="mt-2.5 space-y-3">
      {/* SECTION 1: PICK MAP & DELIVERY ROUTE */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#171c24]">
              1 · Map &amp; Route
            </span>
            <span className="text-[#c5b9a3]">·</span>
            <span data-testid="wallet-cash" className="text-xs font-extrabold tabular-nums text-[#171c24]">
              ${profile.cash.toLocaleString()}
            </span>
            <span data-testid="wallet-seals" className="text-xs font-extrabold tabular-nums text-[#b56d07]">
              ★ {profile.sunburstSeals}
            </span>
          </div>
          <button
            type="button"
            data-testid="refresh-board-btn"
            aria-label="Generate new procedural worlds"
            title="New Maps"
            onClick={onRefreshBoard}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-[#4a5464] hover:text-[#171c24] hover:bg-[#ece5d6] transition-colors cursor-pointer"
          >
            <RefreshIcon size={12} />
            <span>New Maps</span>
          </button>
        </div>

        {/* 3 Map & Delivery Route Cards */}
        <div className="space-y-1.5" role="radiogroup" aria-label="Pick Delivery Map">
          {contracts.map((contract) => {
            const isSelected = contract.id === activeContract?.id;
            const preview = estimateContractPayoutPreview(contract, expressGuarantee);
            const bestGrade = profile.bestGradeByCottage[contract.destinationId];

            return (
              <button
                key={contract.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-testid={`contract-card-${contract.tier}`}
                title={`${contract.realmName} · ${contract.anomalyLabel}`}
                onClick={() => onSelectContract(contract)}
                className="w-full text-left rounded-xl px-3 py-2 flex items-center justify-between gap-2.5 transition-all cursor-pointer"
                style={
                  isSelected
                    ? {
                        backgroundColor: '#fffdf8',
                        border: '2px solid #171c24',
                        boxShadow: '0 3px 0 #171c24',
                      }
                    : {
                        backgroundColor: '#f1eadc',
                        border: '1.5px solid #d9cfb9',
                      }
                }
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#171c24]/40"
                      style={{ backgroundColor: contract.requirement.accentHex }}
                    />
                    <span
                      data-testid={`contract-realm-${contract.tier}`}
                      className={`text-[13px] font-extrabold truncate ${
                        isSelected ? 'text-[#171c24]' : 'text-[#394352]'
                      }`}
                    >
                      {contract.realmName}
                    </span>
                    {bestGrade && (
                      <span
                        className="px-1 py-0.5 rounded text-[10px] font-extrabold leading-none shrink-0"
                        style={{
                          backgroundColor: '#f4be37',
                          color: '#171c24',
                          border: '1px solid #171c24',
                        }}
                      >
                        {bestGrade}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                    <div className="flex items-center gap-1">
                      {contract.morphSequence.map((t, idx) => (
                        <span
                          key={`${t}-${idx}`}
                          title={TERRAIN_LABEL[t] ?? t}
                          style={{ color: TERRAIN_ACCENT[t] ?? '#171c24' }}
                        >
                          <TerrainIcon terrain={t} size={11} />
                        </span>
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-[#5a6372] tabular-nums">
                      <ParcelIcon size={10} />
                      {contract.stops.length} bays
                    </span>
                    <span
                      data-testid={`contract-requirement-${contract.tier}`}
                      title={contract.requirement.ruleSummary}
                      className="px-1.5 py-[2px] rounded text-[9.5px] font-extrabold leading-none tracking-tight whitespace-nowrap"
                      style={{
                        backgroundColor: `${contract.requirement.accentHex}1c`,
                        color: contract.requirement.accentHex,
                        border: `1px solid ${contract.requirement.accentHex}55`,
                      }}
                    >
                      {contract.requirement.shortBadge}
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`font-display text-sm font-extrabold tabular-nums ${
                      expressGuarantee ? 'text-[#b56d07]' : 'text-[#171c24]'
                    }`}
                  >
                    ${preview.displayedPayout.toLocaleString()}
                  </div>
                  <div className="text-[10px] font-bold text-[#6a7280]">
                    {isSelected ? 'Selected' : 'Preview'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: PICK YOUR VEHICLES (ALL 4 TERRAIN DOMAINS SHOWN CLEARLY) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#171c24]">
            2 · Pick Your Vehicles
          </span>
          <span className="text-[10.5px] font-semibold text-[#5a6372]">
            Click to equip &amp; preview 3D
          </span>
        </div>

        <div
          data-testid="morph-domain-picker"
          className="rounded-xl p-2 kaze-paper-tray space-y-1.5"
        >
          {MORPH_DOMAINS.map((dom) => {
            const equippedId = courierSettings[dom.settingKey];
            const accent = TERRAIN_ACCENT[dom.terrain] ?? '#c97a06';
            const colsClass = dom.options.length === 3 ? 'grid-cols-3' : 'grid-cols-2';

            return (
              <div
                key={dom.terrain}
                data-testid={`domain-slot-${dom.terrain}`}
                className="grid grid-cols-[78px_1fr] items-center gap-1.5"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span style={{ color: accent }} className="shrink-0">
                    <TerrainIcon terrain={dom.terrain} size={13} />
                  </span>
                  <span
                    className="text-[10.5px] font-extrabold uppercase tracking-tight leading-tight truncate"
                    style={{ color: accent }}
                  >
                    {TERRAIN_LABEL[dom.terrain] ?? dom.shortLabel}
                  </span>
                </div>

                <div className={`grid ${colsClass} gap-1.5`}>
                  {dom.options.map((vid) => {
                    const spec = getCourierVehicleSpec(vid);
                    const selected = equippedId === vid;
                    const isPreviewed = previewVehicleId === vid;
                    return (
                      <button
                        key={vid}
                        type="button"
                        data-testid={`vehicle-btn-${vid}`}
                        aria-pressed={selected}
                        aria-label={`${dom.label}: ${spec.shortName}`}
                        title={`${dom.label} · ${spec.name}`}
                        onClick={() => handlePickDomainVehicle(dom.settingKey, vid)}
                        className="h-9 px-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer min-w-0"
                        style={
                          selected
                            ? {
                                backgroundColor: '#171c24',
                                color: '#fffdf8',
                                border: isPreviewed
                                  ? `2px solid ${accent}`
                                  : '1.5px solid #171c24',
                                boxShadow: '0 2px 0 rgba(23, 28, 36, 0.35)',
                              }
                            : {
                                backgroundColor: '#fffdf8',
                                color: '#394352',
                                border: '1.5px solid #d5cbb8',
                              }
                        }
                      >
                        <span
                          className="shrink-0"
                          style={{ color: selected ? '#f4be37' : accent }}
                        >
                          <VehicleIcon vehicleId={vid} size={14} />
                        </span>
                        <span className="text-[11px] font-extrabold whitespace-nowrap leading-none">
                          {VEHICLE_BUTTON_LABEL[vid] ?? spec.shortName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: PRIMARY ACTION ROW (2x Express + Garage + Start Ride) */}
      <div className="flex items-center gap-2 pt-0.5">
        {activeContract && (
          <button
            type="button"
            data-testid="express-guarantee-toggle"
            aria-pressed={expressGuarantee}
            aria-label="Toggle 2x Express Guarantee"
            title="2× Express Bonus"
            onClick={onToggleExpress}
            className={`w-11 h-11 rounded-xl flex items-center justify-center font-display text-xs font-extrabold tabular-nums cursor-pointer shrink-0 ${
              expressGuarantee ? 'kaze-btn-gold' : 'kaze-btn-paper'
            }`}
          >
            2×
          </button>
        )}

        <button
          type="button"
          data-testid="dispatch-garage-btn"
          aria-label="Open Garage"
          title="Garage & Upgrades"
          onClick={onOpenGarage}
          className="kaze-btn-paper w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
        >
          <GarageIcon size={17} />
        </button>

        <button
          type="button"
          data-start="true"
          data-testid="launch-delivery-btn"
          onClick={onLaunchDelivery}
          className="kaze-btn-primary flex-1 h-11 px-3 rounded-xl flex items-center justify-center gap-2 font-display text-sm font-extrabold tracking-wide cursor-pointer"
        >
          <PlayIcon size={14} />
          <VehicleIcon vehicleId={courierSettings.roadMorphVehicle} size={16} />
          <span className="truncate">Start Ride · {startVehicleSpec.shortName}</span>
        </button>
      </div>
    </div>
  );
};
