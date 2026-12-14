export interface LevelProgressState {
  completedLevels: number[];
  bestTimes: Record<number, number>;
  inkCompletedLevels: number[];
  inkBestTimes: Record<number, number>;
}

export const LEVEL_PROGRESS_STORAGE_KEY = 'fuyukaze_level_progress_v1';

export function createEmptyLevelProgress(): LevelProgressState {
  return {
    completedLevels: [],
    bestTimes: {},
    inkCompletedLevels: [],
    inkBestTimes: {},
  };
}

function sanitizeLevelArray(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw.filter(
        (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 10,
      ),
    ),
  ).sort((a, b) => a - b);
}

function sanitizeBestTimes(raw: unknown): Record<number, number> {
  const out: Record<number, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw)) {
    const lvl = Number(k);
    if (Number.isInteger(lvl) && lvl >= 1 && lvl <= 10 && typeof v === 'number' && Number.isFinite(v) && v > 0) {
      out[lvl] = v;
    }
  }
  return out;
}

export function loadLevelProgress(): LevelProgressState {
  try {
    const raw = window.localStorage.getItem(LEVEL_PROGRESS_STORAGE_KEY);
    if (!raw) return createEmptyLevelProgress();
    const parsed = JSON.parse(raw) as Partial<LevelProgressState>;
    return {
      completedLevels: sanitizeLevelArray(parsed.completedLevels),
      bestTimes: sanitizeBestTimes(parsed.bestTimes),
      inkCompletedLevels: sanitizeLevelArray(parsed.inkCompletedLevels),
      inkBestTimes: sanitizeBestTimes(parsed.inkBestTimes),
    };
  } catch {
    return createEmptyLevelProgress();
  }
}

export function saveLevelProgress(state: LevelProgressState): void {
  try {
    window.localStorage.setItem(LEVEL_PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage limits
  }
}

export function recordLevelCompletion(
  prev: LevelProgressState,
  levelNumber: number,
  elapsedTime: number,
): LevelProgressState {
  const lvl = Math.max(1, Math.min(10, Math.round(levelNumber)));
  const cleanTime = Math.max(0.1, elapsedTime);
  const completedSet = new Set(prev.completedLevels);
  completedSet.add(lvl);
  const prevBest = prev.bestTimes[lvl];
  const nextBest = prevBest === undefined ? cleanTime : Math.min(prevBest, cleanTime);

  return {
    ...prev,
    completedLevels: Array.from(completedSet).sort((a, b) => a - b),
    bestTimes: {
      ...prev.bestTimes,
      [lvl]: nextBest,
    },
  };
}

export function recordInkLevelCompletion(
  prev: LevelProgressState,
  levelNumber: number,
  raceTime: number,
): LevelProgressState {
  const lvl = Math.max(1, Math.min(10, Math.round(levelNumber)));
  const cleanTime = Math.max(0.1, raceTime);
  const completedSet = new Set(prev.inkCompletedLevels);
  completedSet.add(lvl);
  const prevBest = prev.inkBestTimes[lvl];
  const nextBest = prevBest === undefined ? cleanTime : Math.min(prevBest, cleanTime);

  return {
    ...prev,
    inkCompletedLevels: Array.from(completedSet).sort((a, b) => a - b),
    inkBestTimes: {
      ...prev.inkBestTimes,
      [lvl]: nextBest,
    },
  };
}

export function formatClearDuration(sec: number): string {
  const whole = Math.floor(Math.max(0, sec));
  const m = String(Math.floor(whole / 60)).padStart(2, '0');
  const s = String(whole % 60).padStart(2, '0');
  return `${m}:${s}`;
}
