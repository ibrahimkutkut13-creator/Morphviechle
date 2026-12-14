export interface GyroCalibration {
  zeroBeta: number;
  zeroGamma: number;
}

export interface GyroSteerResult {
  steerX: number;
  steerY: number;
}

export function normalizeAngleDeltaDeg(deg: number): number {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  if (d === -180) d = 180;
  return d;
}

export function extractOrientedTilt(
  rawBeta: number,
  rawGamma: number,
  screenAngleDeg: number,
): { pitchDeg: number; rollDeg: number } {
  const angle = ((Math.round(screenAngleDeg / 90) * 90) % 360 + 360) % 360;
  if (angle === 90) {
    // Landscape-left (device rotated counter-clockwise): gamma controls pitch, beta controls roll
    return { pitchDeg: -rawGamma, rollDeg: rawBeta };
  }
  if (angle === 270) {
    // Landscape-right: inverted gamma controls pitch, inverted beta controls roll
    return { pitchDeg: rawGamma, rollDeg: -rawBeta };
  }
  if (angle === 180) {
    return { pitchDeg: -rawBeta, rollDeg: -rawGamma };
  }
  // Portrait (0 deg)
  return { pitchDeg: rawBeta, rollDeg: rawGamma };
}

function applyDeadzoneAndNormalize(
  deltaDeg: number,
  deadzoneDeg: number,
  maxTiltDeg: number,
): number {
  const abs = Math.abs(deltaDeg);
  if (abs <= deadzoneDeg) return 0;
  const effectiveSpan = Math.max(4, maxTiltDeg - deadzoneDeg);
  const norm = Math.min(1, (abs - deadzoneDeg) / effectiveSpan);
  return Math.sign(deltaDeg) * norm;
}

export function computeGyroSteer(
  rawBeta: number,
  rawGamma: number,
  screenAngleDeg: number,
  calibration: GyroCalibration,
  deadzoneDeg = 2.4,
  maxTiltDeg = 23,
): GyroSteerResult {
  if (!Number.isFinite(rawBeta) || !Number.isFinite(rawGamma)) {
    return { steerX: 0, steerY: 0 };
  }
  const current = extractOrientedTilt(rawBeta, rawGamma, screenAngleDeg);
  const base = extractOrientedTilt(calibration.zeroBeta, calibration.zeroGamma, screenAngleDeg);

  const deltaRoll = normalizeAngleDeltaDeg(current.rollDeg - base.rollDeg);
  const deltaPitch = normalizeAngleDeltaDeg(current.pitchDeg - base.pitchDeg);

  return {
    steerX: applyDeadzoneAndNormalize(deltaRoll, deadzoneDeg, maxTiltDeg),
    steerY: applyDeadzoneAndNormalize(deltaPitch, deadzoneDeg, maxTiltDeg),
  };
}
