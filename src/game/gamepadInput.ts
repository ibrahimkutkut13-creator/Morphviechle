/**
 * Pure, testable HTML5 Gamepad API polling & standard controller mapping.
 * Supports Xbox, PlayStation DualSense/DualShock, Nintendo Switch Pro, and generic standard pads.
 */

export interface RawGamepadLike {
  readonly connected: boolean;
  readonly id: string;
  readonly axes: ReadonlyArray<number>;
  readonly buttons: ReadonlyArray<{ readonly pressed: boolean; readonly value: number }>;
}

export interface GamepadSnapshot {
  connected: boolean;
  padName: string;
  moveX: number; // Left stick X (or D-pad L/R), -1..+1
  moveY: number; // Left stick Y (or D-pad U/D), -1..+1 (up = +1)
  lookX: number; // Right stick X, -1..+1
  lookY: number; // Right stick Y, -1..+1
  primaryHeld: boolean; // A / Cross (Jump/Flip, Ink Paint, Gas, Surge)
  primaryJustPressed: boolean;
  secondaryHeld: boolean; // B / Circle (Fast Drop, Drift, Tuck)
  xHeld: boolean; // X / Square (Brake / Cycle Ink Color)
  xJustPressed: boolean;
  yJustPressed: boolean; // Y / Triangle (Rewind road)
  leftBumperHeld: boolean; // LB / L1 (Tilt Left on all flyers & hoverboard)
  rightBumperHeld: boolean; // RB / R1 (Tilt Right on all flyers & hoverboard)
  leftBumperJustPressed: boolean;
  rightBumperJustPressed: boolean;
  leftTrigger: number; // LT / L2 (0..1)
  rightTrigger: number; // RT / R2 (0..1)
  rightTriggerJustPressed: boolean;
  startJustPressed: boolean; // Start / Options (Pause)
}

export function createEmptyGamepadSnapshot(): GamepadSnapshot {
  return {
    connected: false,
    padName: '',
    moveX: 0,
    moveY: 0,
    lookX: 0,
    lookY: 0,
    primaryHeld: false,
    primaryJustPressed: false,
    secondaryHeld: false,
    xHeld: false,
    xJustPressed: false,
    yJustPressed: false,
    leftBumperHeld: false,
    rightBumperHeld: false,
    leftBumperJustPressed: false,
    rightBumperJustPressed: false,
    leftTrigger: 0,
    rightTrigger: 0,
    rightTriggerJustPressed: false,
    startJustPressed: false,
  };
}

/**
 * Applies a symmetric deadzone and smooth response curve to an analog stick axis.
 */
export function applyAxisDeadzone(raw: number, deadzone = 0.12): number {
  if (!Number.isFinite(raw)) return 0;
  const abs = Math.abs(raw);
  if (abs <= deadzone) return 0;
  const scaled = Math.min(1, (abs - deadzone) / (1 - deadzone));
  // Smooth progressive curve: small stick nudges give fine precision, max deflection delivers full authority
  return Math.sign(raw) * (scaled * 0.48 + scaled * scaled * 0.52);
}

function readBtn(pad: RawGamepadLike, index: number): { pressed: boolean; value: number } {
  const b = pad.buttons[index];
  if (!b) return { pressed: false, value: 0 };
  const val = Number.isFinite(b.value) ? Math.max(0, Math.min(1, b.value)) : b.pressed ? 1 : 0;
  return { pressed: Boolean(b.pressed) || val > 0.35, value: val };
}

/**
 * Pure mapper from a RawGamepadLike + previous snapshot into a GamepadSnapshot with edge triggers.
 */
export function mapRawGamepad(
  pad: RawGamepadLike | null | undefined,
  prev: GamepadSnapshot,
): GamepadSnapshot {
  if (!pad || !pad.connected) {
    return createEmptyGamepadSnapshot();
  }

  const lx = applyAxisDeadzone(pad.axes[0] ?? 0);
  const ly = applyAxisDeadzone(-(pad.axes[1] ?? 0)); // invert so push up = +1
  const rx = applyAxisDeadzone(pad.axes[2] ?? 0, 0.16);
  const ry = applyAxisDeadzone(-(pad.axes[3] ?? 0), 0.16);

  // D-Pad fallback on standard mapping (12=Up, 13=Down, 14=Left, 15=Right)
  const dUp = readBtn(pad, 12).pressed ? 1 : 0;
  const dDown = readBtn(pad, 13).pressed ? 1 : 0;
  const dLeft = readBtn(pad, 14).pressed ? 1 : 0;
  const dRight = readBtn(pad, 15).pressed ? 1 : 0;

  const moveX = Math.abs(lx) > 0.01 ? lx : dRight - dLeft;
  const moveY = Math.abs(ly) > 0.01 ? ly : dUp - dDown;

  const btnA = readBtn(pad, 0).pressed;
  const btnB = readBtn(pad, 1).pressed;
  const btnX = readBtn(pad, 2).pressed;
  const btnY = readBtn(pad, 3).pressed;
  const btnLB = readBtn(pad, 4).pressed;
  const btnRB = readBtn(pad, 5).pressed;
  const lt = readBtn(pad, 6).value;
  const rt = readBtn(pad, 7).value;
  const rtActive = rt > 0.35;
  const btnStart = readBtn(pad, 9).pressed;

  // Track previous pressed states cleanly
  const prevTyped = prev as GamepadSnapshot & {
    _yHeld?: boolean;
    _startHeld?: boolean;
    _rtHeld?: boolean;
  };
  const prevYHeld = Boolean(prevTyped._yHeld);
  const prevStartHeld = Boolean(prevTyped._startHeld);
  const prevRtHeld = Boolean(prevTyped._rtHeld);

  const snap: GamepadSnapshot & { _yHeld?: boolean; _startHeld?: boolean; _rtHeld?: boolean } = {
    connected: true,
    padName: pad.id || 'Game Controller',
    moveX,
    moveY,
    lookX: rx,
    lookY: ry,
    primaryHeld: btnA,
    primaryJustPressed: btnA && !prev.primaryHeld,
    secondaryHeld: btnB,
    xHeld: btnX,
    xJustPressed: btnX && !prev.xHeld,
    yJustPressed: btnY && !prevYHeld,
    leftBumperHeld: btnLB,
    rightBumperHeld: btnRB,
    leftBumperJustPressed: btnLB && !prev.leftBumperHeld,
    rightBumperJustPressed: btnRB && !prev.rightBumperHeld,
    leftTrigger: lt > 0.08 ? lt : 0,
    rightTrigger: rt > 0.08 ? rt : 0,
    rightTriggerJustPressed: rtActive && !prevRtHeld,
    startJustPressed: btnStart && !prevStartHeld,
    _yHeld: btnY,
    _startHeld: btnStart,
    _rtHeld: rtActive,
  };
  return snap;
}

/**
 * Browser-safe helper that polls the first connected gamepad via navigator.getGamepads().
 */
export function pollBrowserGamepad(prev: GamepadSnapshot): GamepadSnapshot {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return prev.connected ? createEmptyGamepadSnapshot() : prev;
  }
  const pads = navigator.getGamepads();
  if (!pads) return prev.connected ? createEmptyGamepadSnapshot() : prev;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (p && p.connected) {
      return mapRawGamepad(p, prev);
    }
  }
  return prev.connected ? createEmptyGamepadSnapshot() : prev;
}
