import React, { useRef, useState } from 'react';
import { GameMode, OpenWorldTravelMode } from '../game/FlightWorld';
import { DEFAULT_LOADOUT, ROAD_OPTIONS, VehicleLoadout } from '../game/loadout';
import { ROAD_INK_TYPE_META, RoadInkType } from '../game/hoverboardPhysics';
import { InkRoadStage } from '../game/inkRoadMode';
import type { CourierVehicleId } from '../game/deliveryMode';

interface MobileControlsProps {
  visible: boolean;
  mode: GameMode;
  openWorldMode?: OpenWorldTravelMode;
  deliveryVehicleId?: CourierVehicleId;
  isSkyClimbBird?: boolean;
  inkStage?: InkRoadStage;
  loadout?: VehicleLoadout;
  limitedInk?: boolean;
  isPaintingInk?: boolean;
  activeRoadInkType?: RoadInkType;
  gyroEnabled: boolean;
  gyroTilt?: { x: number; y: number };
  surgeButtonRef?: React.RefObject<HTMLButtonElement | null>;
  onStickChange: (steerX: number, steerY: number) => void;
  onSurgeChange: (active: boolean) => void;
  onTuckChange: (active: boolean) => void;
  onFlyRollChange?: (dir: -1 | 0 | 1) => void;
  onRecenterGyro?: () => void;
  onRewindInk?: () => void;
  onToggleInkPaint?: () => void;
  onCycleRoadInkType?: () => void;
  onInkVerticalChange?: (dir: -1 | 0 | 1) => void;
  onHoverJumpChange?: (active: boolean) => void;
  onHoverDropChange?: (active: boolean) => void;
  onHoverRollChange?: (dir: -1 | 0 | 1) => void;
  onKartThrottleChange?: (active: boolean) => void;
  onKartBrakeChange?: (active: boolean) => void;
  onKartDriftChange?: (active: boolean) => void;
  canThrowParcel?: boolean;
  canMorph?: boolean;
  morphTargetLabel?: string;
  onTriggerThrow?: () => void;
  onTriggerMorph?: () => void;
}

const PAD_BASE_STYLE: React.CSSProperties = {
  backgroundColor: 'rgba(248, 244, 235, 0.84)',
  border: '2px solid #171c24',
  boxShadow: '0 3px 0 rgba(23, 28, 36, 0.82)',
  color: '#171c24',
};

export const MobileControls: React.FC<MobileControlsProps> = ({
  visible,
  mode,
  openWorldMode = 'fly',
  deliveryVehicleId,
  isSkyClimbBird = false,
  inkStage,
  loadout = DEFAULT_LOADOUT,
  limitedInk: _limitedInk = false,
  isPaintingInk = false,
  activeRoadInkType = 'speed',
  gyroEnabled,
  gyroTilt = { x: 0, y: 0 },
  surgeButtonRef,
  onStickChange,
  onSurgeChange,
  onTuckChange,
  onFlyRollChange,
  onRecenterGyro,
  onRewindInk,
  onToggleInkPaint,
  onCycleRoadInkType,
  onInkVerticalChange,
  onHoverJumpChange,
  onHoverDropChange,
  onHoverRollChange,
  onKartThrottleChange,
  onKartBrakeChange,
  onKartDriftChange,
  canThrowParcel = false,
  canMorph = false,
  morphTargetLabel,
  onTriggerThrow,
  onTriggerMorph,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [surgeActive, setSurgeActive] = useState(false);
  const [tuckActive, setTuckActive] = useState(false);
  const [flyTiltDir, setFlyTiltDir] = useState<-1 | 0 | 1>(0);
  const [inkVertDir, setInkVertDir] = useState<-1 | 0 | 1>(0);
  const [gasActive, setGasActive] = useState(false);
  const [brakeActive, setBrakeActive] = useState(false);
  const [driftActive, setDriftActive] = useState(false);
  const [hoverJumpActive, setHoverJumpActive] = useState(false);
  const [hoverDropActive, setHoverDropActive] = useState(false);
  const [hoverRollDir, setHoverRollDir] = useState<-1 | 0 | 1>(0);

  if (!visible) return null;

  const maxRadius = 38;
  const maxKartSlide = 54;
  const isSkyClimbBoard = mode === 'skyclimb' && !isSkyClimbBird;
  const isKartRacing =
    (mode === 'inkroad' && inkStage === 'racing') ||
    (mode !== 'inkroad' && mode !== 'skyclimb' && openWorldMode === 'ride') ||
    isSkyClimbBoard;
  const isHoverRiding = (isKartRacing && loadout.rider === 'hoverboard') || isSkyClimbBoard;
  const isDelivery = mode === 'delivery';
  const isDeliveryMotorcycle = isDelivery && deliveryVehicleId === 'motorcycle';
  const isDeliveryDrone = isDelivery && deliveryVehicleId === 'drone';
  const isDeliveryPlane =
    isDelivery &&
    (deliveryVehicleId === 'plane' ||
      deliveryVehicleId === 'classic-plane' ||
      deliveryVehicleId === 'watercraft');
  const isDeliveryBird = isDelivery && deliveryVehicleId === 'bird';
  const isInkDrawing = mode === 'inkroad' && inkStage === 'drawing';
  const is3ColorHolo = loadout.road === 'holo-3color';
  const activeInkMeta = ROAD_INK_TYPE_META[activeRoadInkType];
  const roadAccentHex = is3ColorHolo
    ? activeInkMeta.cssHex
    : (ROAD_OPTIONS.find((o) => o.id === loadout.road)?.accentHex ?? '#1fa3b8');

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    if (isKartRacing) {
      const rawDx = clientX - cx;
      const clampedDx = Math.max(-maxKartSlide, Math.min(maxKartSlide, rawDx));
      setKnobOffset({ x: clampedDx, y: 0 });
      onStickChange(clampedDx / maxKartSlide, 0);
      return;
    }
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    onStickChange(dx / maxRadius, -dy / maxRadius);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onStickChange(0, 0);
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-10 pointer-events-none flex items-end justify-between px-3.5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6"
    >
      {/* Left: Steering Bar / Flight Thumbstick / Gyro Pad */}
      {gyroEnabled ? (
        <button
          key="gyro-pad"
          type="button"
          tabIndex={-1}
          aria-label="Recenter Gyroscope Tilt"
          onPointerDown={(e) => {
            e.stopPropagation();
            onRecenterGyro?.();
          }}
          className="pointer-events-auto relative w-24 h-24 rounded-full flex flex-col items-center justify-center touch-none select-none active:scale-95 transition-transform cursor-pointer"
          style={PAD_BASE_STYLE}
        >
          <div className="w-7 h-7 rounded-full border-2 border-[#171c24]/40 bg-[#fffdf8] flex items-center justify-center mb-1">
            <div
              className="w-3 h-3 rounded-full bg-[#e14932]"
              style={{
                transform: `translate(${(gyroTilt.x * 7).toFixed(1)}px, ${(-gyroTilt.y * 7).toFixed(1)}px)`,
              }}
            />
          </div>
          <span className="text-[10.5px] font-extrabold leading-tight">Recenter</span>
          <span className="text-[9px] font-semibold text-[#556070] leading-tight">Gyro</span>
        </button>
      ) : isKartRacing ? (
        <div
          key="kart-pad"
          ref={padRef}
          role="slider"
          aria-label="Kart Steering Pad"
          aria-valuetext="Steer car left or right"
          tabIndex={-1}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            pointerIdRef.current = e.pointerId;
            updateStickFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (pointerIdRef.current !== e.pointerId) return;
            updateStickFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (pointerIdRef.current === e.pointerId) resetStick();
          }}
          onPointerCancel={(e) => {
            if (pointerIdRef.current === e.pointerId) resetStick();
          }}
          className="pointer-events-auto relative w-40 h-16 rounded-2xl flex items-center justify-between px-4 touch-none select-none cursor-grab active:cursor-grabbing"
          style={PAD_BASE_STYLE}
        >
          <span className="text-sm font-extrabold opacity-55 pointer-events-none">◀</span>
          <span className="w-0.5 h-5 rounded-full bg-[#171c24]/25 pointer-events-none" />
          <span className="text-sm font-extrabold opacity-55 pointer-events-none">▶</span>
          <div
            className="absolute left-1/2 top-1/2 -ml-5 -mt-5 w-10 h-10 rounded-xl shadow-md transition-transform duration-75 pointer-events-none"
            style={{
              transform: `translateX(${knobOffset.x}px)`,
              backgroundColor: '#171c24',
              border: '2px solid #fffdf8',
            }}
          />
        </div>
      ) : (
        <div
          key="flight-pad"
          ref={padRef}
          role="slider"
          aria-label="Flight Steering Thumbstick"
          aria-valuetext="Steer flight"
          tabIndex={-1}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            pointerIdRef.current = e.pointerId;
            updateStickFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (pointerIdRef.current !== e.pointerId) return;
            updateStickFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (pointerIdRef.current === e.pointerId) resetStick();
          }}
          onPointerCancel={(e) => {
            if (pointerIdRef.current === e.pointerId) resetStick();
          }}
          className="pointer-events-auto relative w-28 h-28 rounded-full flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing"
          style={{
            backgroundColor: 'rgba(248, 244, 235, 0.68)',
            border: '2px solid #171c24',
            boxShadow: '0 3px 0 rgba(23, 28, 36, 0.72)',
          }}
        >
          <div
            className="w-12 h-12 rounded-full shadow-md transition-transform duration-75"
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              backgroundColor: '#171c24',
              border: '2px solid #fffdf8',
            }}
          />
        </div>
      )}

      {/* Right: Action Controls */}
      {isHoverRiding ? (
        <div key="hoverboard-actions" className="pointer-events-none flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Tilt Hoverboard Left"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setHoverRollDir(-1);
                onHoverRollChange?.(-1);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setHoverRollDir(0);
                onHoverRollChange?.(0);
              }}
              onPointerCancel={() => {
                setHoverRollDir(0);
                onHoverRollChange?.(0);
              }}
              className="pointer-events-auto h-11 px-3.5 rounded-xl flex items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer text-[11px] font-extrabold"
              style={{
                ...PAD_BASE_STYLE,
                backgroundColor: hoverRollDir === -1 ? '#4ac7de' : PAD_BASE_STYLE.backgroundColor,
              }}
            >
              ◀ Tilt
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Tilt Hoverboard Right"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setHoverRollDir(1);
                onHoverRollChange?.(1);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setHoverRollDir(0);
                onHoverRollChange?.(0);
              }}
              onPointerCancel={() => {
                setHoverRollDir(0);
                onHoverRollChange?.(0);
              }}
              className="pointer-events-auto h-11 px-3.5 rounded-xl flex items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer text-[11px] font-extrabold"
              style={{
                ...PAD_BASE_STYLE,
                backgroundColor: hoverRollDir === 1 ? '#4ac7de' : PAD_BASE_STYLE.backgroundColor,
              }}
            >
              Tilt ▶
            </button>
          </div>

          <div className="flex items-end gap-2.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Hoverboard Brake and Fast Drop"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setHoverDropActive(true);
                onHoverDropChange?.(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setHoverDropActive(false);
                onHoverDropChange?.(false);
              }}
              onPointerCancel={() => {
                setHoverDropActive(false);
                onHoverDropChange?.(false);
              }}
              className="pointer-events-auto w-14 h-14 rounded-2xl flex flex-col items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer"
              style={{
                ...PAD_BASE_STYLE,
                backgroundColor: hoverDropActive ? '#f4be37' : PAD_BASE_STYLE.backgroundColor,
              }}
            >
              <span className="text-[11px] font-extrabold leading-tight">Brake</span>
              <span className="text-[9px] font-bold opacity-70 leading-tight">
                {isDelivery ? 'Park' : 'Drop'}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Hoverboard Jump and Backflip"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setHoverJumpActive(true);
                onHoverJumpChange?.(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setHoverJumpActive(false);
                onHoverJumpChange?.(false);
              }}
              onPointerCancel={() => {
                setHoverJumpActive(false);
                onHoverJumpChange?.(false);
              }}
              className="pointer-events-auto w-[74px] h-[74px] rounded-2xl flex flex-col items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer"
              style={{
                backgroundColor: hoverJumpActive ? '#f4be37' : '#171c24',
                border: '2px solid #171c24',
                boxShadow: '0 3px 0 rgba(23, 28, 36, 0.85)',
                color: hoverJumpActive ? '#171c24' : '#fffdf8',
              }}
            >
              <span className="font-display text-xs font-extrabold leading-tight">JUMP</span>
              <span className="text-[9px] font-bold opacity-80 leading-tight">Hold Flip</span>
            </button>
          </div>
        </div>
      ) : isKartRacing ? (
        <div key="kart-actions" className="pointer-events-none flex flex-col items-end gap-2">
          <button
            type="button"
            tabIndex={-1}
            data-testid="mobile-action-special"
            aria-label={isDeliveryMotorcycle ? 'Motorcycle Wheelie' : 'Kart Drift'}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setDriftActive(true);
              onKartDriftChange?.(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setDriftActive(false);
              onKartDriftChange?.(false);
            }}
            onPointerCancel={() => {
              setDriftActive(false);
              onKartDriftChange?.(false);
            }}
            className="pointer-events-auto h-11 px-4 rounded-xl flex items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer text-xs font-extrabold"
            style={{
              ...PAD_BASE_STYLE,
              backgroundColor: driftActive
                ? '#f4be37'
                : PAD_BASE_STYLE.backgroundColor,
            }}
          >
            {isDeliveryMotorcycle ? 'Wheelie' : 'Drift'}
          </button>

          <div className="flex items-end gap-2.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="mobile-action-brake"
              aria-label={isDelivery ? 'Brake and Park' : 'Kart Brake'}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setBrakeActive(true);
                onKartBrakeChange?.(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setBrakeActive(false);
                onKartBrakeChange?.(false);
              }}
              onPointerCancel={() => {
                setBrakeActive(false);
                onKartBrakeChange?.(false);
              }}
              className="pointer-events-auto w-14 h-14 rounded-2xl flex flex-col items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer"
              style={{
                ...PAD_BASE_STYLE,
                backgroundColor: brakeActive ? '#f5b5aa' : PAD_BASE_STYLE.backgroundColor,
              }}
            >
              <span className="text-[11px] font-extrabold leading-tight">Brake</span>
              {isDelivery && (
                <span className="text-[9px] font-bold opacity-70 leading-tight">Park</span>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Kart Gas Pedal"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setGasActive(true);
                onKartThrottleChange?.(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setGasActive(false);
                onKartThrottleChange?.(false);
              }}
              onPointerCancel={() => {
                setGasActive(false);
                onKartThrottleChange?.(false);
              }}
              className="pointer-events-auto w-[72px] h-[72px] rounded-2xl flex flex-col items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer"
              style={{
                backgroundColor: gasActive ? '#1f9d68' : '#e14932',
                border: '2px solid #171c24',
                boxShadow: '0 3px 0 #171c24',
                color: '#fffdf8',
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 19V5" />
                <path d="M5 12l7-7 7 7" />
              </svg>
              <span className="mt-0.5 font-display text-xs font-extrabold leading-none">Gas</span>
            </button>
          </div>
        </div>
      ) : (
        <div key="flight-actions" className="pointer-events-none flex flex-col items-end gap-2">
          {isInkDrawing ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Rewind Ink Road"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onRewindInk?.();
                }}
                className="pointer-events-auto h-11 px-3 rounded-xl flex items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer text-[11px] font-extrabold"
                style={PAD_BASE_STYLE}
              >
                Undo
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Dive Brush Underwater or Lower"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setInkVertDir(-1);
                  onInkVerticalChange?.(-1);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setInkVertDir(0);
                  onInkVerticalChange?.(0);
                }}
                onPointerCancel={() => {
                  setInkVertDir(0);
                  onInkVerticalChange?.(0);
                }}
                className="pointer-events-auto h-11 px-3 rounded-xl flex items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer text-[11px] font-extrabold"
                style={{
                  ...PAD_BASE_STYLE,
                  backgroundColor: inkVertDir === -1 ? '#4ac7de' : PAD_BASE_STYLE.backgroundColor,
                }}
              >
                Dive ↓
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Rise Brush Higher"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setInkVertDir(1);
                  onInkVerticalChange?.(1);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setInkVertDir(0);
                  onInkVerticalChange?.(0);
                }}
                onPointerCancel={() => {
                  setInkVertDir(0);
                  onInkVerticalChange?.(0);
                }}
                className="pointer-events-auto h-11 px-3 rounded-xl flex items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer text-[11px] font-extrabold"
                style={{
                  ...PAD_BASE_STYLE,
                  backgroundColor: inkVertDir === 1 ? '#35c989' : PAD_BASE_STYLE.backgroundColor,
                }}
              >
                Rise ↑
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Tilt Flyer Left"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setFlyTiltDir(-1);
                  onFlyRollChange?.(-1);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setFlyTiltDir(0);
                  onFlyRollChange?.(0);
                }}
                onPointerCancel={() => {
                  setFlyTiltDir(0);
                  onFlyRollChange?.(0);
                }}
                className="pointer-events-auto h-11 px-3 rounded-xl flex items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer text-[11px] font-extrabold"
                style={{
                  ...PAD_BASE_STYLE,
                  backgroundColor: flyTiltDir === -1 ? '#4ac7de' : PAD_BASE_STYLE.backgroundColor,
                }}
              >
                ◀ Tilt
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Tilt Flyer Right"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setFlyTiltDir(1);
                  onFlyRollChange?.(1);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setFlyTiltDir(0);
                  onFlyRollChange?.(0);
                }}
                onPointerCancel={() => {
                  setFlyTiltDir(0);
                  onFlyRollChange?.(0);
                }}
                className="pointer-events-auto h-11 px-3 rounded-xl flex items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer text-[11px] font-extrabold"
                style={{
                  ...PAD_BASE_STYLE,
                  backgroundColor: flyTiltDir === 1 ? '#4ac7de' : PAD_BASE_STYLE.backgroundColor,
                }}
              >
                Tilt ▶
              </button>
            </div>
          )}

          <div className="flex items-end gap-2.5">
            {!isInkDrawing && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Dive Tuck"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setTuckActive(true);
                  onTuckChange(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setTuckActive(false);
                  onTuckChange(false);
                }}
                onPointerCancel={() => {
                  setTuckActive(false);
                  onTuckChange(false);
                }}
                className="pointer-events-auto w-14 h-14 rounded-2xl flex flex-col items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer"
                style={{
                  ...PAD_BASE_STYLE,
                  backgroundColor: tuckActive ? '#d5cbb8' : PAD_BASE_STYLE.backgroundColor,
                }}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 7l6 6 6-6" />
                  <path d="M6 13l6 6 6-6" />
                </svg>
                <span className="text-[10px] font-extrabold leading-none mt-0.5">
                  {isDeliveryDrone ? 'Down' : isDeliveryPlane || isDeliveryBird ? 'Dive' : 'Tuck'}
                </span>
              </button>
            )}

            {isInkDrawing ? (
              <div className="flex items-end gap-2">
                {is3ColorHolo && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Switch Holo Ink Color"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onCycleRoadInkType?.();
                    }}
                    className="kaze-hud pointer-events-auto h-14 px-3 rounded-2xl flex flex-col items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer"
                    style={{
                      borderColor: activeInkMeta.cssHex,
                      color: activeInkMeta.cssHex,
                    }}
                  >
                    <span className="text-[10.5px] font-extrabold leading-tight">
                      {activeInkMeta.shortLabel}
                    </span>
                    <span className="text-[9px] font-bold text-[#c9c3b6]">Color ↻</span>
                  </button>
                )}

                <button
                  type="button"
                  tabIndex={-1}
                  aria-pressed={isPaintingInk}
                  aria-label="Toggle Road Painting On or Off"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onToggleInkPaint?.();
                  }}
                  className="pointer-events-auto w-[74px] h-[74px] rounded-2xl flex flex-col items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer"
                  style={{
                    backgroundColor: isPaintingInk ? roadAccentHex : '#171c24',
                    border: '2px solid #171c24',
                    boxShadow: '0 3px 0 rgba(23, 28, 36, 0.85)',
                    color: isPaintingInk ? '#171c24' : '#fffdf8',
                  }}
                >
                  <span className="font-display text-xs font-extrabold leading-tight">
                    {isPaintingInk ? 'INK ON' : 'INK OFF'}
                  </span>
                  <span className="text-[9px] font-bold leading-tight opacity-85">Tap</span>
                </button>
              </div>
            ) : (
              <button
                ref={surgeButtonRef}
                type="button"
                tabIndex={-1}
                data-cue="idle"
                aria-label="Wind Surge and Wing Beat"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setSurgeActive(true);
                  onSurgeChange(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setSurgeActive(false);
                  onSurgeChange(false);
                }}
                onPointerCancel={() => {
                  setSurgeActive(false);
                  onSurgeChange(false);
                }}
                className="pointer-events-auto w-[72px] h-[72px] rounded-2xl flex flex-col items-center justify-center touch-none select-none transition-transform active:scale-95 cursor-pointer"
                style={{
                  backgroundColor: surgeActive ? '#f4be37' : '#e14932',
                  border: '2px solid #171c24',
                  boxShadow: '0 3px 0 #171c24',
                  color: surgeActive ? '#171c24' : '#fffdf8',
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2" />
                </svg>
                <span className="mt-1 font-display text-[11px] font-extrabold leading-none">
                  {isSkyClimbBird
                    ? 'Flap'
                    : isDeliveryDrone
                      ? 'Boost'
                      : isDeliveryPlane
                        ? 'Burn'
                        : isDeliveryBird
                          ? 'Rush'
                          : 'Surge'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Contextual Skyline Courier Mobile Action Buttons */}
      {isDelivery && (canThrowParcel || canMorph) && (
        <div className="absolute right-3.5 bottom-[11.2rem] flex flex-col items-end gap-2 pointer-events-none">
          {canMorph && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="mobile-morph-btn"
              aria-label={`Morph to ${morphTargetLabel ?? 'Vehicle'}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                onTriggerMorph?.();
              }}
              className="kaze-btn-gold pointer-events-auto px-4 py-2.5 rounded-xl font-display text-xs font-extrabold touch-none select-none cursor-pointer"
            >
              Morph → {morphTargetLabel ?? 'Swap'}
            </button>
          )}
          {canThrowParcel && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="mobile-throw-btn"
              aria-label="Throw Delivery Parcel"
              onPointerDown={(e) => {
                e.stopPropagation();
                onTriggerThrow?.();
              }}
              className="pointer-events-auto px-4 py-2.5 rounded-xl font-display text-xs font-extrabold touch-none select-none active:scale-95 cursor-pointer"
              style={{
                backgroundColor: '#1f9d68',
                color: '#fffdf8',
                border: '2px solid #171c24',
                boxShadow: '0 3px 0 #171c24',
              }}
            >
              Throw Parcel
            </button>
          )}
        </div>
      )}
    </div>
  );
};
