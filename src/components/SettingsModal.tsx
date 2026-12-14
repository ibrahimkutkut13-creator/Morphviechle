import React, { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_FLIGHT_CONFIG,
  FLIGHT_PRESETS,
  FlightConfig,
  TelemetryPoint,
  shapeControlInput,
  simulateFlightTelemetryCurve,
} from '../game/flightPhysics';
import { ShadingStyle } from '../game/FlightWorld';
import { WORLD_THEMES, WorldMapId } from '../game/worldLayout';
import {
  GRAPHICS_QUALITY_ORDER,
  GRAPHICS_QUALITY_PRESETS,
  GraphicsQualityId,
} from '../game/graphicsQuality';
import {
  AIR_MORPH_OPTIONS,
  OFFROAD_MORPH_OPTIONS,
  ROAD_MORPH_OPTIONS,
  WATER_MORPH_OPTIONS,
  type CourierSettings,
} from '../game/deliverySettings';
import { getCourierVehicleSpec } from '../game/deliveryMode';

interface SettingsModalProps {
  open: boolean;
  config: FlightConfig;
  mapId: WorldMapId;
  shadingStyle: ShadingStyle;
  graphicsQuality: GraphicsQualityId;
  courierSettings: CourierSettings;
  invertPitch: boolean;
  gyroEnabled: boolean;
  gyroStatus: string | null;
  guardrailsEnabled: boolean;
  aiRacersEnabled: boolean;
  graffitiSprayMode: boolean;
  liveTelemetry: TelemetryPoint[];
  onChangeConfig: (next: FlightConfig) => void;
  onSelectMap: (mapId: WorldMapId) => void;
  onSelectShadingStyle: (style: ShadingStyle) => void;
  onSelectGraphicsQuality: (quality: GraphicsQualityId) => void;
  onChangeCourierSettings: (next: CourierSettings) => void;
  onToggleInvertPitch: () => void;
  onToggleGyro: () => void;
  onRecenterGyro: () => void;
  onToggleGuardrails: () => void;
  onToggleAiRacers: () => void;
  onToggleGraffitiSpray: () => void;
  onClose: () => void;
}

type SettingsTab = 'speed' | 'steering' | 'drift';
type GraphMode = 'simulated' | 'live';

interface SliderMeta {
  key: keyof FlightConfig;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
}

const SLIDER_GROUPS: Record<SettingsTab, SliderMeta[]> = {
  speed: [
    { key: 'cruiseSpeed', label: 'Base Cruise Speed', hint: 'Resting hands-off gliding pace', min: 10, max: 34, step: 0.5, unit: 'm/s' },
    { key: 'minSpeed', label: 'Min Float Speed', hint: 'Slowest gentle stall-free float', min: 6, max: 20, step: 0.5, unit: 'm/s' },
    { key: 'surgeSpeed', label: 'Breeze Surge Target', hint: 'Target speed while holding Space', min: 16, max: 45, step: 0.5, unit: 'm/s' },
    { key: 'maxSpeed', label: 'Top Airspeed Cap', hint: 'Max combined dive + stream speed', min: 22, max: 60, step: 0.5, unit: 'm/s' },
    { key: 'diveAccel', label: 'Dive Momentum Gain', hint: 'How fast downward pitch accelerates', min: 4, max: 35, step: 0.5, unit: 'm/s²' },
    { key: 'climbDrain', label: 'Climb Energy Cost', hint: 'Speed traded when pitching upward', min: 2, max: 22, step: 0.5, unit: 'm/s²' },
    { key: 'surgeAccel', label: 'Surge Acceleration', hint: 'Responsiveness of holding Surge', min: 0.5, max: 8, step: 0.1 },
    { key: 'airDrag', label: 'Air Drag Trim', hint: 'How smoothly excess speed settles', min: 0.1, max: 1.5, step: 0.02 },
    { key: 'flapImpulse', label: 'Wing-Beat Burst', hint: 'Initial surge kick on Space press', min: 4, max: 30, step: 0.5 },
    { key: 'harmonicBoost', label: 'Harmonic Timing Reward', hint: 'Multiplier on timed 2nd wing-beat', min: 1.0, max: 2.2, step: 0.05, unit: '×' },
    { key: 'spiralSpeedKick', label: 'Silk Spiral Impulse', hint: 'Forward speed burst from Q/E roll', min: 0, max: 10, step: 0.2, unit: 'm/s' },
    { key: 'tuckDragScale', label: 'Dive Tuck Streamline', hint: 'Air drag multiplier while holding Shift', min: 0.25, max: 1.0, step: 0.02, unit: '×' },
  ],
  steering: [
    { key: 'maxYawRate', label: 'Turn Authority', hint: 'Full-deflection horizontal turn rate', min: 0.6, max: 3.2, step: 0.02, unit: 'rad/s' },
    { key: 'maxPitchRate', label: 'Pitch Speed', hint: 'How quickly nose aims up or down', min: 0.5, max: 2.6, step: 0.02, unit: 'rad/s' },
    { key: 'maxPitchAngle', label: 'Max Climb Angle', hint: 'Steepest upward nose angle', min: 0.3, max: 1.15, step: 0.02, unit: 'rad' },
    { key: 'minPitchAngle', label: 'Max Dive Angle', hint: 'Steepest downward dive angle', min: -1.15, max: -0.3, step: 0.02, unit: 'rad' },
    { key: 'maxBankAngle', label: 'Wing Bank Angle', hint: 'Maximum sideways roll during turns', min: 0.25, max: 1.25, step: 0.02, unit: 'rad' },
    { key: 'bankTurnCoupling', label: 'Bank-to-Turn Link', hint: 'How strongly wing lean drives carve', min: 0, max: 1.2, step: 0.02 },
    { key: 'expoCurve', label: 'Center Precision Expo', hint: 'Higher = gentler micro-adjustments', min: 0, max: 1, step: 0.02 },
    { key: 'kbRampX', label: 'Key Turn Smoothness', hint: 'How fast A/D ramps to full turn', min: 1.5, max: 10, step: 0.1 },
    { key: 'kbRampY', label: 'Key Pitch Smoothness', hint: 'How fast W/S ramps pitch input', min: 1.5, max: 10, step: 0.1 },
    { key: 'yawDamping', label: 'Turn Damping', hint: 'Settling smoothness on turn stop', min: 2, max: 16, step: 0.2 },
    { key: 'pitchDamping', label: 'Pitch Damping', hint: 'Settling smoothness on pitch stop', min: 2, max: 16, step: 0.2 },
    { key: 'rollDamping', label: 'Roll Damping', hint: 'Wing level recovery speed', min: 2, max: 16, step: 0.2 },
  ],
  drift: [
    { key: 'lateralGrip', label: 'Horizontal Drift Grip', hint: 'Lower = wider silky sideways drift', min: 1, max: 10, step: 0.1 },
    { key: 'verticalGrip', label: 'Vertical Lift Grip', hint: 'How tightly altitude tracks nose', min: 2, max: 14, step: 0.1 },
    { key: 'pitchHoldStrength', label: 'Glide Auto-Level', hint: '0 = pure hold, higher = auto-flat', min: 0, max: 2.5, step: 0.02 },
    { key: 'ceilingHeight', label: 'Sky Ceiling Height', hint: 'Altitude where sky gently levels nose', min: 45, max: 140, step: 1, unit: 'm' },
    { key: 'cushionHeight', label: 'Skim Cushion Height', hint: 'Low-altitude buoyant hover band', min: 1.5, max: 9, step: 0.1, unit: 'm' },
    { key: 'hydroBoost', label: 'Water Skim Boost', hint: 'Extra speed gliding near water', min: 0, max: 10, step: 0.2 },
    { key: 'thermalLift', label: 'Thermal Lift Scale', hint: 'Strength of warm updraft columns', min: 0, max: 2.5, step: 0.05, unit: '×' },
    { key: 'ridgeLiftScale', label: 'Cliff Ridge-Lift', hint: 'Updraft deflection over island slopes', min: 0, max: 2.5, step: 0.05, unit: '×' },
  ],
};

function configsNearlyEqual(a: FlightConfig, b: FlightConfig): boolean {
  const keys = Object.keys(DEFAULT_FLIGHT_CONFIG) as Array<keyof FlightConfig>;
  return keys.every((k) => Math.abs(a[k] - b[k]) < 0.005);
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  config,
  mapId,
  shadingStyle: _shadingStyle,
  graphicsQuality,
  courierSettings,
  invertPitch,
  gyroEnabled,
  gyroStatus,
  guardrailsEnabled,
  aiRacersEnabled,
  graffitiSprayMode,
  liveTelemetry,
  onChangeConfig,
  onSelectMap,
  onSelectShadingStyle: _onSelectShadingStyle,
  onSelectGraphicsQuality,
  onChangeCourierSettings,
  onToggleInvertPitch,
  onToggleGyro,
  onRecenterGyro,
  onToggleGuardrails,
  onToggleAiRacers,
  onToggleGraffitiSpray,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('speed');
  const [graphMode, setGraphMode] = useState<GraphMode>('simulated');
  const [copied, setCopied] = useState(false);

  const simulatedCurve = useMemo(() => simulateFlightTelemetryCurve(config), [config]);
  const activeSeries = graphMode === 'simulated' ? simulatedCurve : liveTelemetry;

  const chartStats = useMemo(() => {
    if (activeSeries.length < 2) {
      return {
        speedPath: '',
        speedAreaPath: '',
        accelPath: '',
        zeroAccelY: 96,
        minSpd: 0,
        maxSpd: 45,
        minAcc: -12,
        maxAcc: 12,
        peakSpd: 0,
        lowSpd: 0,
        peakAcc: 0,
        minObsAcc: 0,
      };
    }

    const W = 560;
    const H = 148;
    const padL = 36;
    const padR = 36;
    const padT = 14;
    const padB = 20;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const speeds = activeSeries.map((p) => p.speed);
    const accels = activeSeries.map((p) => p.accel);

    const peakSpd = Math.max(...speeds);
    const lowSpd = Math.min(...speeds);
    const peakAcc = Math.max(...accels);
    const minObsAcc = Math.min(...accels);

    const minSpd = Math.max(0, Math.floor(Math.min(config.minSpeed - 2, lowSpd - 2)));
    const maxSpd = Math.ceil(Math.max(config.maxSpeed + 2, peakSpd + 2));
    const absMaxAcc = Math.max(8, Math.ceil(Math.max(Math.abs(peakAcc), Math.abs(minObsAcc)) + 1));
    const minAcc = -absMaxAcc;
    const maxAcc = absMaxAcc;

    const t0 = activeSeries[0].t;
    const tSpan = Math.max(0.5, activeSeries[activeSeries.length - 1].t - t0);

    const spdPts: string[] = [];
    const accPts: string[] = [];

    for (let i = 0; i < activeSeries.length; i++) {
      const p = activeSeries[i];
      const x = padL + ((p.t - t0) / tSpan) * plotW;
      const ySpd = padT + (1 - (p.speed - minSpd) / Math.max(1, maxSpd - minSpd)) * plotH;
      const yAcc = padT + (1 - (p.accel - minAcc) / Math.max(1, maxAcc - minAcc)) * plotH;
      spdPts.push(`${x.toFixed(1)},${ySpd.toFixed(1)}`);
      accPts.push(`${x.toFixed(1)},${yAcc.toFixed(1)}`);
    }

    const baseBottomY = padT + plotH;
    const firstX = padL.toFixed(1);
    const lastX = (padL + plotW).toFixed(1);
    const speedAreaPath = `M${firstX},${baseBottomY} L${spdPts.join(' L')} L${lastX},${baseBottomY} Z`;

    return {
      speedPath: spdPts.join(' '),
      speedAreaPath,
      accelPath: accPts.join(' '),
      zeroAccelY: padT + plotH * 0.5,
      minSpd,
      maxSpd,
      minAcc,
      maxAcc,
      peakSpd,
      lowSpd,
      peakAcc,
      minObsAcc,
    };
  }, [activeSeries, config.maxSpeed, config.minSpeed]);

  const expoPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 20; i++) {
      const xNorm = i / 20;
      const yNorm = shapeControlInput(xNorm, config.expoCurve);
      const sx = 12 + xNorm * 76;
      const sy = 88 - yNorm * 76;
      pts.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [config.expoCurve]);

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

  const handleSliderChange = (key: keyof FlightConfig, value: number) => {
    const next = { ...config, [key]: value };
    if (key === 'minSpeed' && next.cruiseSpeed < value) next.cruiseSpeed = value;
    if (key === 'cruiseSpeed' && next.minSpeed > value) next.minSpeed = value;
    if (key === 'surgeSpeed' && next.maxSpeed < value) next.maxSpeed = value;
    if (key === 'maxSpeed' && next.surgeSpeed > value) next.surgeSpeed = value;
    onChangeConfig(next);
  };

  const handleCopyProfile = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(config, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const sliders = SLIDER_GROUPS[activeTab];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-5"
      style={{ backgroundColor: 'rgba(17, 22, 30, 0.54)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="kaze-paper kaze-scroll w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-2xl p-4 sm:p-6"
        style={{ touchAction: 'pan-y' }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b-[1.5px] border-[#dfd5c3]">
          <div>
            <h2
              id="settings-heading"
              className="font-display text-2xl sm:text-3xl font-extrabold text-[#171c24] leading-tight"
            >
              Settings &amp; Tuning
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyProfile}
              className="kaze-btn-paper px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
            <button
              type="button"
              onClick={() => onChangeConfig({ ...DEFAULT_FLIGHT_CONFIG })}
              className="kaze-btn-paper px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Reset
            </button>
            <button
              type="button"
              data-testid="close-settings-btn"
              onClick={onClose}
              className="kaze-btn-primary px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              Done
            </button>
          </div>
        </div>

        {/* Courier Morphing Looks, Drop Style & 4-Terrain Context Morph */}
        <div
          data-testid="settings-courier-section"
          className="mt-4 rounded-xl p-3.5 sm:p-4 kaze-paper-tray"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3.5">
              {/* Morphing Looks */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-extrabold text-[#171c24]">
                    Morphing Looks
                  </span>
                  <span className="text-[11px] font-bold text-[#1a8fa3]">
                    {courierSettings.morphLook === 'paper'
                      ? 'Origami Paper & Cranes'
                      : 'Wind & Sakura Slipstream'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="settings-morph-look-kaze"
                    onClick={() =>
                      onChangeCourierSettings({
                        ...courierSettings,
                        morphLook: 'kaze',
                        origamiVehicles: false,
                      })
                    }
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer text-center ${
                      courierSettings.morphLook === 'kaze'
                        ? 'bg-[#171c24] text-[#fffdf8] border-2 border-[#171c24]'
                        : 'bg-[#fffdf8] text-[#3c4654] border-[1.5px] border-[#d5cbb8] hover:border-[#171c24]'
                    }`}
                  >
                    Kaze Slipstream (Default)
                  </button>
                  <button
                    type="button"
                    data-testid="settings-morph-look-paper"
                    onClick={() =>
                      onChangeCourierSettings({
                        ...courierSettings,
                        morphLook: 'paper',
                        origamiVehicles: true,
                      })
                    }
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer text-center ${
                      courierSettings.morphLook === 'paper'
                        ? 'bg-[#e8a317] text-[#171c24] border-2 border-[#171c24]'
                        : 'bg-[#fffdf8] text-[#3c4654] border-[1.5px] border-[#d5cbb8] hover:border-[#171c24]'
                    }`}
                  >
                    Origami Paper
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-[#556070] leading-snug">
                  {courierSettings.morphLook === 'paper'
                    ? 'Handmade Washi paper vehicle shaders with folding origami lotus and crane transitions.'
                    : 'Natural vehicles with a smooth swirling wind-current and sakura petal slipstream morph.'}
                </p>
              </div>

              {/* Delivery Drop-Off Style */}
              <div>
                <div className="text-xs font-extrabold text-[#171c24] mb-1.5">
                  Delivery Drop-Off Style
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="settings-drop-park"
                    onClick={() =>
                      onChangeCourierSettings({ ...courierSettings, dropMode: 'park' })
                    }
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer text-center ${
                      courierSettings.dropMode === 'park'
                        ? 'bg-[#1f9d68] text-[#fffdf8] border-2 border-[#171c24]'
                        : 'bg-[#fffdf8] text-[#3c4654] border-[1.5px] border-[#d5cbb8] hover:border-[#171c24]'
                    }`}
                  >
                    Park in Bay (Default)
                  </button>
                  <button
                    type="button"
                    data-testid="settings-drop-throw"
                    onClick={() =>
                      onChangeCourierSettings({ ...courierSettings, dropMode: 'throw' })
                    }
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer text-center ${
                      courierSettings.dropMode === 'throw'
                        ? 'bg-[#171c24] text-[#fffdf8] border-2 border-[#171c24]'
                        : 'bg-[#fffdf8] text-[#3c4654] border-[1.5px] border-[#d5cbb8] hover:border-[#171c24]'
                    }`}
                  >
                    Throw Parcel (E)
                  </button>
                </div>
              </div>
            </div>

            {/* 4-Terrain Context Morph */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                <span className="text-xs font-extrabold text-[#171c24]">
                  4-Terrain Context Morph
                </span>
                <button
                  type="button"
                  data-testid="settings-morph-toggle"
                  onClick={() =>
                    onChangeCourierSettings({
                      ...courierSettings,
                      morphEnabled: !courierSettings.morphEnabled,
                    })
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                    courierSettings.morphEnabled
                      ? 'bg-[#f4be37] text-[#171c24] border-[1.5px] border-[#171c24]'
                      : 'bg-[#fffdf8] text-[#556070] border-[1.5px] border-[#d5cbb8]'
                  }`}
                >
                  {courierSettings.morphEnabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold text-[#a36606]">Road</span>
                  <select
                    aria-label="Road Morph Vehicle"
                    data-testid="settings-morph-road"
                    disabled={!courierSettings.morphEnabled}
                    value={courierSettings.roadMorphVehicle}
                    onChange={(e) =>
                      onChangeCourierSettings({
                        ...courierSettings,
                        roadMorphVehicle: e.target.value as CourierSettings['roadMorphVehicle'],
                      })
                    }
                    className="rounded-lg px-2 py-1.5 text-xs font-bold text-[#171c24] bg-[#fffdf8] border-[1.5px] border-[#c8bea9] disabled:opacity-50"
                  >
                    {ROAD_MORPH_OPTIONS.map((vid) => (
                      <option key={vid} value={vid}>
                        {getCourierVehicleSpec(vid).shortName}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold text-[#167a4f]">Off-Road</span>
                  <select
                    aria-label="Off-Road Morph Vehicle"
                    data-testid="settings-morph-offroad"
                    disabled={!courierSettings.morphEnabled}
                    value={courierSettings.offroadMorphVehicle}
                    onChange={(e) =>
                      onChangeCourierSettings({
                        ...courierSettings,
                        offroadMorphVehicle: e.target.value as CourierSettings['offroadMorphVehicle'],
                      })
                    }
                    className="rounded-lg px-2 py-1.5 text-xs font-bold text-[#171c24] bg-[#fffdf8] border-[1.5px] border-[#c8bea9] disabled:opacity-50"
                  >
                    {OFFROAD_MORPH_OPTIONS.map((vid) => (
                      <option key={vid} value={vid}>
                        {getCourierVehicleSpec(vid).shortName}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold text-[#137c8f]">Air</span>
                  <select
                    aria-label="Air Morph Vehicle"
                    data-testid="settings-morph-air"
                    disabled={!courierSettings.morphEnabled}
                    value={courierSettings.airMorphVehicle}
                    onChange={(e) =>
                      onChangeCourierSettings({
                        ...courierSettings,
                        airMorphVehicle: e.target.value as CourierSettings['airMorphVehicle'],
                      })
                    }
                    className="rounded-lg px-2 py-1.5 text-xs font-bold text-[#171c24] bg-[#fffdf8] border-[1.5px] border-[#c8bea9] disabled:opacity-50"
                  >
                    {AIR_MORPH_OPTIONS.map((vid) => (
                      <option key={vid} value={vid}>
                        {getCourierVehicleSpec(vid).shortName}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold text-[#15757a]">Water</span>
                  <select
                    aria-label="Water Morph Vehicle"
                    data-testid="settings-morph-water"
                    disabled={!courierSettings.morphEnabled}
                    value={courierSettings.waterMorphVehicle}
                    onChange={(e) =>
                      onChangeCourierSettings({
                        ...courierSettings,
                        waterMorphVehicle: e.target.value as CourierSettings['waterMorphVehicle'],
                      })
                    }
                    className="rounded-lg px-2 py-1.5 text-xs font-bold text-[#171c24] bg-[#fffdf8] border-[1.5px] border-[#c8bea9] disabled:opacity-50"
                  >
                    {WATER_MORPH_OPTIONS.map((vid) => (
                      <option key={vid} value={vid}>
                        {getCourierVehicleSpec(vid).shortName}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="mt-2 text-[11px] text-[#556070] leading-snug">
                Earn 60 Trick SP (Wheelie, Near Miss, Flip, Ramp) then time Tab / C accurately in a new terrain for a high-speed launch.
              </p>
            </div>
          </div>
        </div>

        {/* World Map + Graphics + Controls Row */}
        <div className="mt-3.5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* World & Graphics */}
          <div className="rounded-xl p-3.5 kaze-paper-tray space-y-3">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                <span className="text-xs font-extrabold text-[#171c24]">World Map</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="settings-gyro-toggle"
                    onClick={onToggleGyro}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
                      gyroEnabled
                        ? 'bg-[#171c24] text-[#fffdf8]'
                        : 'bg-[#fffdf8] text-[#3c4654] border border-[#d5cbb8]'
                    }`}
                  >
                    Gyro: {gyroEnabled ? 'On' : 'Off'}
                  </button>
                  {gyroEnabled && (
                    <button
                      type="button"
                      onClick={onRecenterGyro}
                      className="text-[11px] font-bold px-2 py-1 rounded-lg cursor-pointer bg-[#fffdf8] text-[#171c24] border border-[#171c24]"
                    >
                      Recenter
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onToggleInvertPitch}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
                      invertPitch
                        ? 'bg-[#e14932] text-[#fffdf8]'
                        : 'bg-[#fffdf8] text-[#3c4654] border border-[#d5cbb8]'
                    }`}
                  >
                    Pitch: {invertPitch ? 'Inverted' : 'Natural'}
                  </button>
                </div>
              </div>
              {gyroStatus && (
                <div className="mb-2 text-[11px] font-medium text-[#556070]">{gyroStatus}</div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                {WORLD_THEMES.map((theme) => {
                  const selected = mapId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      data-testid={`settings-map-${theme.id}`}
                      onClick={() => onSelectMap(theme.id)}
                      className={`flex items-center gap-1.5 px-2 py-2 rounded-xl text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#fffdf8] border-2 border-[#171c24] text-[#171c24]'
                          : 'bg-[#f8f4eb] border-[1.5px] border-[#d5cbb8] text-[#454f5e] hover:bg-[#fffdf8]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#171c24]/40"
                        style={{ backgroundColor: theme.swatchColors[2] }}
                      />
                      <span className="text-[11px] font-bold leading-tight whitespace-nowrap">{theme.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2.5 border-t border-[#d8ceba]">
              <div className="mb-1.5">
                <div className="text-xs font-extrabold text-[#171c24]">Graphics Quality</div>
                <div className="text-[11px] font-medium text-[#556070] leading-snug mt-0.5">
                  {GRAPHICS_QUALITY_PRESETS[graphicsQuality].description}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {GRAPHICS_QUALITY_ORDER.map((qId) => {
                  const preset = GRAPHICS_QUALITY_PRESETS[qId];
                  const active = graphicsQuality === qId;
                  return (
                    <button
                      key={qId}
                      type="button"
                      data-testid={`settings-graphics-${qId}`}
                      onClick={() => onSelectGraphicsQuality(qId)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer text-center ${
                        active
                          ? qId === 'ultra'
                            ? 'bg-[#f4be37] text-[#171c24] border-2 border-[#171c24]'
                            : 'bg-[#171c24] text-[#fffdf8] border-2 border-[#171c24]'
                          : 'bg-[#fffdf8] text-[#3c4654] border-[1.5px] border-[#d5cbb8] hover:border-[#171c24]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Flight Presets & Ink Road Options */}
          <div className="rounded-xl p-3.5 kaze-paper-tray flex flex-col justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold text-[#171c24] mb-1.5">
                Flight Feel Presets
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {FLIGHT_PRESETS.map((preset) => {
                  const active = configsNearlyEqual(config, preset.config);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onChangeConfig({ ...preset.config })}
                      title={preset.description}
                      className={`px-2.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer text-center ${
                        active
                          ? 'bg-[#171c24] text-[#fffdf8] border-2 border-[#171c24]'
                          : 'bg-[#fffdf8] text-[#3c4654] border-[1.5px] border-[#d5cbb8] hover:border-[#171c24]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2.5 border-t border-[#d8ceba]">
              <div className="text-xs font-extrabold text-[#171c24] mb-1.5">
                Ink Road Options
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  data-testid="settings-guardrails-toggle"
                  onClick={onToggleGuardrails}
                  className={`px-2 py-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer text-center ${
                    guardrailsEnabled
                      ? 'bg-[#171c24] text-[#fffdf8] border-2 border-[#171c24]'
                      : 'bg-[#fffdf8] text-[#3c4654] border-[1.5px] border-[#d5cbb8]'
                  }`}
                >
                  Barriers: {guardrailsEnabled ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  data-testid="settings-ai-toggle"
                  onClick={onToggleAiRacers}
                  className={`px-2 py-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer text-center ${
                    aiRacersEnabled
                      ? 'bg-[#e14932] text-[#fffdf8] border-2 border-[#171c24]'
                      : 'bg-[#fffdf8] text-[#3c4654] border-[1.5px] border-[#d5cbb8]'
                  }`}
                >
                  AI Racers: {aiRacersEnabled ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  data-testid="settings-spray-toggle"
                  onClick={onToggleGraffitiSpray}
                  className={`px-2 py-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer text-center ${
                    graffitiSprayMode
                      ? 'bg-[#1f9d68] text-[#fffdf8] border-2 border-[#171c24]'
                      : 'bg-[#fffdf8] text-[#3c4654] border-[1.5px] border-[#d5cbb8]'
                  }`}
                >
                  Spray: {graffitiSprayMode ? 'On' : 'Off'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Speed & Acceleration Interactive Graph + Expo Curve */}
        <div className="mt-3.5 rounded-xl p-3.5 sm:p-4 bg-[#fffdf8] border-[1.5px] border-[#d5cbb8]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-extrabold text-[#171c24]">
                Flight Speed &amp; Acceleration
              </span>
              <div className="flex items-center gap-3 text-[11px] font-semibold text-[#556070]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 rounded bg-[#1fa3b8] inline-block" />
                  Speed (m/s)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 rounded bg-[#e14932] inline-block" />
                  Accel (m/s²)
                </span>
              </div>
            </div>

            <div className="inline-flex p-0.5 rounded-lg kaze-paper-tray text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setGraphMode('simulated')}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  graphMode === 'simulated'
                    ? 'bg-[#171c24] text-[#fffdf8]'
                    : 'text-[#4c5666] hover:text-[#171c24]'
                }`}
              >
                Simulated
              </button>
              <button
                type="button"
                onClick={() => setGraphMode('live')}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  graphMode === 'live'
                    ? 'bg-[#171c24] text-[#fffdf8]'
                    : 'text-[#4c5666] hover:text-[#171c24]'
                }`}
              >
                Live ({liveTelemetry.length})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_140px] gap-3 items-center">
            <div className="w-full">
              {activeSeries.length < 2 ? (
                <div className="h-[148px] rounded-xl bg-[#f5efe2] flex items-center justify-center text-xs font-medium text-[#556070] px-4 text-center">
                  Fly in the sky for a couple of seconds to record your live flight trace.
                </div>
              ) : (
                <svg
                  viewBox="0 0 560 148"
                  className="w-full h-auto block rounded-xl bg-[#f8f4eb] border border-[#e2d8c5]"
                  aria-label="Speed and Acceleration Chart"
                >
                  {graphMode === 'simulated' && (
                    <g opacity="0.55">
                      <rect x="36" y="14" width="97.6" height="114" fill="#efe8da" />
                      <rect x="133.6" y="14" width="122" height="114" fill="#f9eae6" />
                      <rect x="255.6" y="14" width="122" height="114" fill="#e6f3f5" />
                      <rect x="377.6" y="14" width="73.2" height="114" fill="#f4eedc" />
                      <text x="84" y="25" textAnchor="middle" fontSize="9" fill="#5e6775">Glide</text>
                      <text x="194" y="25" textAnchor="middle" fontSize="9" fill="#b83a27">Surge</text>
                      <text x="316" y="25" textAnchor="middle" fontSize="9" fill="#177c8d">Dive</text>
                      <text x="414" y="25" textAnchor="middle" fontSize="9" fill="#9c6a0d">Climb</text>
                      <text x="488" y="25" textAnchor="middle" fontSize="9" fill="#5e6775">Coast</text>
                    </g>
                  )}

                  <line x1="36" y1="14" x2="524" y2="14" stroke="#dfd5c3" strokeWidth="1" />
                  <line
                    x1="36"
                    y1={chartStats.zeroAccelY}
                    x2="524"
                    y2={chartStats.zeroAccelY}
                    stroke="#cbbda5"
                    strokeDasharray="4 3"
                    strokeWidth="1"
                  />
                  <line x1="36" y1="128" x2="524" y2="128" stroke="#dfd5c3" strokeWidth="1" />

                  <path d={chartStats.speedAreaPath} fill="#1fa3b8" fillOpacity="0.14" />
                  <polyline
                    fill="none"
                    stroke="#1fa3b8"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={chartStats.speedPath}
                  />
                  <polyline
                    fill="none"
                    stroke="#e14932"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={chartStats.accelPath}
                  />

                  <text x="31" y="19" textAnchor="end" fontSize="9.5" fill="#177c8d" fontWeight="700">
                    {chartStats.maxSpd}
                  </text>
                  <text x="31" y="130" textAnchor="end" fontSize="9.5" fill="#177c8d" fontWeight="700">
                    {chartStats.minSpd}
                  </text>
                  <text x="529" y="19" textAnchor="start" fontSize="9.5" fill="#c73b26" fontWeight="700">
                    +{chartStats.maxAcc}
                  </text>
                  <text x="529" y={chartStats.zeroAccelY + 3} textAnchor="start" fontSize="9" fill="#6b7482">
                    0
                  </text>
                  <text x="529" y="130" textAnchor="start" fontSize="9.5" fill="#c73b26" fontWeight="700">
                    {chartStats.minAcc}
                  </text>
                </svg>
              )}
              {activeSeries.length >= 2 && (
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-[#556070] tabular-nums px-0.5">
                  <span>Peak: <strong className="text-[#171c24]">{chartStats.peakSpd.toFixed(1)} m/s</strong></span>
                  <span>Min: <strong className="text-[#171c24]">{chartStats.lowSpd.toFixed(1)} m/s</strong></span>
                  <span>Accel: <strong className="text-[#c73b26]">+{chartStats.peakAcc.toFixed(1)}</strong> / <strong className="text-[#c73b26]">{chartStats.minObsAcc.toFixed(1)} m/s²</strong></span>
                </div>
              )}
            </div>

            <div className="flex lg:flex-col items-center justify-between gap-2 rounded-xl bg-[#f8f4eb] border border-[#e2d8c5] p-2.5">
              <div className="text-[10.5px] font-bold text-[#171c24] text-center">
                Expo ({config.expoCurve.toFixed(2)})
              </div>
              <svg viewBox="0 0 100 100" className="w-20 h-20 lg:w-24 lg:h-24 shrink-0">
                <line x1="12" y1="88" x2="88" y2="88" stroke="#cbbda5" strokeWidth="1" />
                <line x1="12" y1="12" x2="12" y2="88" stroke="#cbbda5" strokeWidth="1" />
                <line x1="12" y1="88" x2="88" y2="12" stroke="#dfd5c3" strokeDasharray="3 3" strokeWidth="1" />
                <polyline
                  fill="none"
                  stroke="#171c24"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={expoPath}
                />
              </svg>
              <div className="text-[10px] font-medium text-[#5e6775] text-center leading-tight">
                Center vs edge curve
              </div>
            </div>
          </div>
        </div>

        {/* Tuning Sliders Tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            { id: 'speed' as SettingsTab, label: 'Speed & Momentum (12)' },
            { id: 'steering' as SettingsTab, label: 'Steering & Pitch (12)' },
            { id: 'drift' as SettingsTab, label: 'Drift & Nature (8)' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#171c24] text-[#fffdf8]'
                  : 'bg-[#ece5d6] text-[#3c4654] hover:bg-[#e2d9c7]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Sliders Grid */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {sliders.map((item) => {
            const val = config[item.key];
            const decimals = item.step < 0.1 ? 2 : item.step < 1 ? 1 : 0;
            return (
              <label
                key={item.key}
                className="block rounded-xl p-3 bg-[#fffdf8] border-[1.5px] border-[#dfd5c3] hover:border-[#171c24] transition-colors"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-[#171c24]">{item.label}</span>
                  <span className="font-display text-xs font-extrabold tabular-nums text-[#c73b26]">
                    {val.toFixed(decimals)}
                    {item.unit ? ` ${item.unit}` : ''}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-[#5e6775] leading-snug">{item.hint}</div>
                <input
                  type="range"
                  min={item.min}
                  max={item.max}
                  step={item.step}
                  value={val}
                  onChange={(e) => handleSliderChange(item.key, parseFloat(e.target.value))}
                  className="kaze-slider mt-2.5 w-full cursor-pointer"
                />
                <div className="mt-1 flex justify-between text-[10px] font-semibold text-[#7b8391] tabular-nums">
                  <span>{item.min}</span>
                  <span>{item.max}</span>
                </div>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
};
