import React, { useEffect } from 'react';
import {
  FLYER_OPTIONS,
  RIDER_OPTIONS,
  ROAD_OPTIONS,
  formatLoadoutSummary,
  type FlyerType,
  type RiderType,
  type RoadVisualType,
  type VehicleLoadout,
} from '../game/loadout';

interface LoadoutMenuProps {
  open: boolean;
  loadout: VehicleLoadout;
  onChangeLoadout: (next: VehicleLoadout) => void;
  onClose: () => void;
}

const PRESETS: ReadonlyArray<{ id: string; label: string; loadout: VehicleLoadout }> = [
  {
    id: 'hover',
    label: 'Drone + Hoverboard',
    loadout: { flyer: 'drone', rider: 'hoverboard', road: 'holo-3color' },
  },
  {
    id: 'scifi',
    label: 'Sci-Fi Jet + Hypercar',
    loadout: { flyer: 'jet', rider: 'scifi-car', road: 'holo-cyan' },
  },
  {
    id: 'classic',
    label: 'Sky Spirit + Kart',
    loadout: { flyer: 'spirit', rider: 'classic-kart', road: 'street-asphalt' },
  },
];

export const LoadoutMenu: React.FC<LoadoutMenuProps> = ({
  open,
  loadout,
  onChangeLoadout,
  onClose,
}) => {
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

  const setFlyer = (flyer: FlyerType) => onChangeLoadout({ ...loadout, flyer });
  const setRider = (rider: RiderType) => onChangeLoadout({ ...loadout, rider });
  const setRoad = (road: RoadVisualType) => onChangeLoadout({ ...loadout, road });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 pointer-events-auto"
      style={{ backgroundColor: 'rgba(17, 22, 30, 0.56)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="loadout-dialog-title"
      data-testid="loadout-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="kaze-paper kaze-scroll w-full max-w-[740px] max-h-[90dvh] overflow-y-auto rounded-2xl p-4 sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-3.5 border-b-[1.5px] border-[#dfd5c3]">
          <div>
            <h2
              id="loadout-dialog-title"
              className="font-display text-2xl sm:text-3xl font-extrabold text-[#171c24] leading-tight"
            >
              Vehicle &amp; Road Loadout
            </h2>
            <p className="mt-1 text-xs font-semibold text-[#556070]">
              Active: <span className="text-[#171c24]">{formatLoadoutSummary(loadout)}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            data-testid="loadout-close-btn"
            className="kaze-btn-paper shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
          >
            Done
          </button>
        </div>

        {/* Quick Presets */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold text-[#556070] mr-1">Presets:</span>
          {PRESETS.map((p) => {
            const active =
              loadout.flyer === p.loadout.flyer &&
              loadout.rider === p.loadout.rider &&
              loadout.road === p.loadout.road;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChangeLoadout(p.loadout)}
                data-testid={`loadout-preset-${p.id}`}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-[#171c24] text-[#fffdf8] border-2 border-[#171c24]'
                    : 'bg-[#ece5d6] text-[#3c4654] border-[1.5px] border-[#d5cbb8] hover:bg-[#fffdf8]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* 1. Flying Vehicle */}
        <section className="mt-4">
          <div className="flex items-baseline justify-between mb-2">
            <h3 className="font-display text-sm font-extrabold text-[#171c24]">
              1. Flying Vehicle
            </h3>
            <span className="text-[11px] font-medium text-[#606a78]">Sky &amp; Road Painting</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {FLYER_OPTIONS.map((opt) => {
              const selected = loadout.flyer === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFlyer(opt.id)}
                  aria-pressed={selected}
                  data-testid={`loadout-flyer-${opt.id}`}
                  className="text-left p-3 rounded-xl transition-all cursor-pointer"
                  style={
                    selected
                      ? {
                          backgroundColor: '#171c24',
                          color: '#fffdf8',
                          border: '2px solid #171c24',
                          boxShadow: '0 3px 0 rgba(23, 28, 36, 0.35)',
                        }
                      : {
                          backgroundColor: '#fffdf8',
                          color: '#171c24',
                          border: '1.5px solid #d5cbb8',
                        }
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-xs font-extrabold">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/20"
                        style={{ backgroundColor: opt.accentHex }}
                      />
                      {opt.label}
                    </span>
                    {selected && (
                      <span className="text-[10px] font-extrabold text-[#f4be37]">Active</span>
                    )}
                  </div>
                  <p
                    className={`mt-1.5 text-[11px] leading-snug ${
                      selected ? 'text-[#c2c9d4]' : 'text-[#556070]'
                    }`}
                  >
                    {opt.tagline}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Road Vehicle */}
        <section className="mt-4">
          <div className="flex items-baseline justify-between mb-2">
            <h3 className="font-display text-sm font-extrabold text-[#171c24]">
              2. Road Vehicle
            </h3>
            <span className="text-[11px] font-medium text-[#606a78]">Riding &amp; Racing</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {RIDER_OPTIONS.map((opt) => {
              const selected = loadout.rider === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRider(opt.id)}
                  aria-pressed={selected}
                  data-testid={`loadout-rider-${opt.id}`}
                  className="text-left p-3 rounded-xl transition-all cursor-pointer"
                  style={
                    selected
                      ? {
                          backgroundColor: '#171c24',
                          color: '#fffdf8',
                          border: '2px solid #171c24',
                          boxShadow: '0 3px 0 rgba(23, 28, 36, 0.35)',
                        }
                      : {
                          backgroundColor: '#fffdf8',
                          color: '#171c24',
                          border: '1.5px solid #d5cbb8',
                        }
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-xs font-extrabold">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/20"
                        style={{ backgroundColor: opt.accentHex }}
                      />
                      {opt.label}
                    </span>
                    {selected && (
                      <span className="text-[10px] font-extrabold text-[#f4be37]">Active</span>
                    )}
                  </div>
                  <p
                    className={`mt-1.5 text-[11px] leading-snug ${
                      selected ? 'text-[#c2c9d4]' : 'text-[#556070]'
                    }`}
                  >
                    {opt.tagline}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Road Type */}
        <section className="mt-4">
          <div className="flex items-baseline justify-between mb-2">
            <h3 className="font-display text-sm font-extrabold text-[#171c24]">
              3. Painted Road Surface
            </h3>
            <span className="text-[11px] font-medium text-[#606a78]">Space / F to toggle paint</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {ROAD_OPTIONS.map((opt) => {
              const selected = loadout.road === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRoad(opt.id)}
                  aria-pressed={selected}
                  data-testid={`loadout-road-${opt.id}`}
                  className="text-left p-3 rounded-xl transition-all cursor-pointer"
                  style={
                    selected
                      ? {
                          backgroundColor: '#171c24',
                          color: '#fffdf8',
                          border: '2px solid #171c24',
                          boxShadow: '0 3px 0 rgba(23, 28, 36, 0.35)',
                        }
                      : {
                          backgroundColor: '#fffdf8',
                          color: '#171c24',
                          border: '1.5px solid #d5cbb8',
                        }
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-xs font-extrabold">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/20"
                        style={{ backgroundColor: opt.accentHex }}
                      />
                      {opt.label}
                    </span>
                    {selected && (
                      <span className="text-[10px] font-extrabold text-[#f4be37]">Active</span>
                    )}
                  </div>
                  <p
                    className={`mt-1.5 text-[11px] leading-snug ${
                      selected ? 'text-[#c2c9d4]' : 'text-[#556070]'
                    }`}
                  >
                    {opt.tagline}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Footer */}
        <div className="mt-5 pt-3.5 border-t-[1.5px] border-[#dfd5c3] flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] font-medium text-[#606a78]">
            Changes apply immediately and save automatically.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="kaze-btn-primary px-5 py-2.5 rounded-xl font-display text-xs font-extrabold cursor-pointer"
          >
            Apply &amp; Return
          </button>
        </div>
      </div>
    </div>
  );
};
