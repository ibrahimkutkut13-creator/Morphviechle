import type { MorphTimingRating } from '../game/deliveryMorphSystem';
import type { MorphTerrain } from '../game/deliverySettings';
import type { MorphCameraChoreography } from './origamiMorphChoreography';

// ---------------------------------------------------------------------------
// Fuyukaze "Kaze Slipstream" Morph VFX Choreography (Pure, zero Three.js)
// Smooth, natural wind-current & sakura-petal vortex transition that feels
// native to Fuyukaze's sunlit highlands — silky aerodynamic gather, veiled
// vapor-cocoon swap at apex, and graceful trailing slipstream & petal drift.
// ---------------------------------------------------------------------------

export const KAZE_SWAP_APEX = 0.36;
export const KAZE_DURATION_SEC = 0.96;

export interface KazeMorphPalette {
  /** Primary sunlit slipstream wind tint */
  readonly windPrimary: number;
  /** Secondary luminous mist highlight */
  readonly windMist: number;
  /** Primary curved sakura petal color */
  readonly petalPrimary: number;
  /** Secondary pale blossom ivory / gold petal color */
  readonly petalSecondary: number;
  /** Subtle sunlit breeze sparkle mote color */
  readonly moteColor: number;
  /** Soft ground wind-gust ring tint */
  readonly groundRing: number;
  readonly scaleMult: number;
  readonly intensity: number;
  readonly lightPeak: number;
}

export interface KazePhaseEnvelopes {
  /** 0..1 smooth aerodynamic gather progress before apex */
  readonly gather: number;
  /** 0..1 smooth release progress after apex */
  readonly release: number;
  /** 0..1 swirling translucent wind-cocoon shroud opacity (peaks smoothly across apex) */
  readonly cocoonOpacity: number;
  /** 0..1 helical wind-stream ribbon visibility */
  readonly ribbons: number;
  /** 0..1 expanding aerodynamic vapor-cone gust ring progress (0 before apex) */
  readonly gustRingProgress: number;
  /** 0..1 gust ring alpha */
  readonly gustRingAlpha: number;
  /** 0..1 ground wind-swirl ring visibility */
  readonly groundSwirl: number;
  /** 0..1 swirling & drifting sakura petal visibility */
  readonly petals: number;
  /** 0..1 sunlit air-sparkle mote visibility */
  readonly motes: number;
  /** 0..1 subtle warm daylight bounce-light intensity */
  readonly light: number;
}

const KAZE_DOMAIN_PALETTES: Readonly<
  Record<
    MorphTerrain,
    {
      windPrimary: number;
      windMist: number;
      petalPrimary: number;
      petalSecondary: number;
      moteColor: number;
      groundRing: number;
    }
  >
> = {
  road: {
    windPrimary: 0xffe4c4, // Warm golden-hour slipstream breeze
    windMist: 0xfff9f0, // Luminous warm pearl mist
    petalPrimary: 0xffa8c4, // Classic Sakura Blush
    petalSecondary: 0xfff1f5, // Soft Ivory Blossom
    moteColor: 0xffe09a, // Sunlit Gold Pollen
    groundRing: 0xffd7a8,
  },
  offroad: {
    windPrimary: 0xcff5e3, // Fresh sunlit highland meadow wind
    windMist: 0xf7fff9, // Crisp morning dew mist
    petalPrimary: 0xffb3cb, // Sakura Pink
    petalSecondary: 0xfff7e6, // Sunlit Meadow Cream
    moteColor: 0xb7f5d2, // Fresh Emerald-Gold Breeze
    groundRing: 0xbfead4,
  },
  air: {
    windPrimary: 0xbce6ff, // High-altitude sky-cerulean jetstream
    windMist: 0xf5fbff, // Crisp cloud-vapor white
    petalPrimary: 0xffbdd4, // High-wind Sakura
    petalSecondary: 0xf2f8ff, // Cloud-Petal Ivory
    moteColor: 0xd4f0ff, // Sky-Sunlit Shimmer
    groundRing: 0xc2e6ff,
  },
  water: {
    windPrimary: 0xaef0ee, // Cool coastal seafoam slipstream
    windMist: 0xf0fffe, // Fine ocean spray pearl
    petalPrimary: 0xffbed3, // River-Sakura Blossom
    petalSecondary: 0xe6fffd, // Seafoam Pearl
    moteColor: 0x9ef5ec, // Sun-on-Water Shimmer
    groundRing: 0xa3ece8,
  },
};

const KAZE_RATING_SPECS: Readonly<
  Record<MorphTimingRating, { scaleMult: number; intensity: number; lightPeak: number; goldenPetals: boolean }>
> = {
  perfect: { scaleMult: 1.12, intensity: 1.18, lightPeak: 5.5, goldenPetals: true },
  great: { scaleMult: 1.03, intensity: 1.04, lightPeak: 4.0, goldenPetals: false },
  clean: { scaleMult: 0.96, intensity: 0.95, lightPeak: 3.0, goldenPetals: false },
  auto: { scaleMult: 0.84, intensity: 0.78, lightPeak: 2.0, goldenPetals: false },
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-5, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function resolveKazeMorphPalette(
  rating: MorphTimingRating,
  terrain: MorphTerrain = 'road',
): KazeMorphPalette {
  const dom = KAZE_DOMAIN_PALETTES[terrain] ?? KAZE_DOMAIN_PALETTES.road;
  const spec = KAZE_RATING_SPECS[rating] ?? KAZE_RATING_SPECS.clean;

  return {
    windPrimary: dom.windPrimary,
    windMist: dom.windMist,
    petalPrimary: dom.petalPrimary,
    petalSecondary: spec.goldenPetals ? 0xffe08a : dom.petalSecondary,
    moteColor: spec.goldenPetals ? 0xffe596 : dom.moteColor,
    groundRing: dom.groundRing,
    scaleMult: spec.scaleMult,
    intensity: spec.intensity,
    lightPeak: spec.lightPeak,
  };
}

/**
 * Computes silky aerodynamic vehicle transition scale across progress [0..1]:
 *  - Pre-apex (0.00 -> 0.36): Vehicle gently elongates forward along the wind current
 *    while tapering smoothly into the swirling vapor cocoon (no jarring snap!).
 *  - Post-apex (0.36 -> 1.00): Incoming vehicle glides effortlessly out of the slipstream
 *    with a refined 1.06x aerodynamic settle (smooth, confident, never cartoonish).
 */
export function computeKazeVehicleScale(progress: number): {
  scaleX: number;
  scaleY: number;
  scaleZ: number;
} {
  const p = clamp01(progress);
  if (p <= 0 || p >= 1) {
    return { scaleX: 1, scaleY: 1, scaleZ: 1 };
  }

  if (p < KAZE_SWAP_APEX) {
    const t = p / KAZE_SWAP_APEX;
    const easeIn = t * t * (3 - 2 * t);
    const tailEase = Math.pow(t, 2.2);
    // Gentle forward airflow stretch early, then smooth taper inside the wind cocoon
    const windStretch = Math.sin(t * Math.PI) * 0.14;
    return {
      scaleX: Math.max(0.14, 1 - easeIn * 0.86),
      scaleY: Math.max(0.16, 1 - easeIn * 0.84),
      scaleZ: Math.max(0.22, 1 + windStretch - tailEase * 0.78),
    };
  }

  const u = (p - KAZE_SWAP_APEX) / (1 - KAZE_SWAP_APEX);
  const emerge = smoothstep(0.0, 0.44, u);
  // Subtle aerodynamic overshoot (+6% peak) settling silkily to 1.0
  const settle = 1 + Math.sin(u * Math.PI * 1.45) * Math.exp(-u * 5.2) * 0.065;
  const sXY = Math.max(0.14, (0.14 + emerge * 0.86) * settle);
  const sZ = Math.max(0.24, (0.24 + emerge * 0.76) * (1 + (1 - emerge) * 0.12) * settle);
  return { scaleX: sXY, scaleY: sXY, scaleZ: sZ };
}

export function computeKazePhaseEnvelopes(progress: number): KazePhaseEnvelopes {
  const p = clamp01(progress);
  if (p <= 0 || p >= 1) {
    return {
      gather: 0,
      release: 0,
      cocoonOpacity: 0,
      ribbons: 0,
      gustRingProgress: 0,
      gustRingAlpha: 0,
      groundSwirl: 0,
      petals: 0,
      motes: 0,
      light: 0,
    };
  }

  const gather = p < KAZE_SWAP_APEX ? p / KAZE_SWAP_APEX : 1;
  const release = p >= KAZE_SWAP_APEX ? (p - KAZE_SWAP_APEX) / (1 - KAZE_SWAP_APEX) : 0;

  // Silky translucent wind-vapor cocoon builds smoothly into apex (0.28..0.44) and dissolves cleanly
  const cocoonIn = smoothstep(0.04, KAZE_SWAP_APEX, p);
  const cocoonOut = 1 - smoothstep(KAZE_SWAP_APEX + 0.05, 0.68, p);
  const cocoonOpacity = cocoonIn * cocoonOut;

  // Helical slipstream wind ribbons flow from start through 0.88
  const ribbons = smoothstep(0.0, 0.16, p) * (1 - smoothstep(0.56, 0.90, p));

  // Aerodynamic vapor-cone gust ring expands cleanly outward right at apex reveal
  const gustRingProgress = p >= KAZE_SWAP_APEX ? clamp01(release / 0.54) : 0;
  const gustRingAlpha =
    p >= KAZE_SWAP_APEX
      ? smoothstep(0.0, 0.10, gustRingProgress) * Math.pow(1 - gustRingProgress, 1.55)
      : 0;

  // Soft swirling ground breeze ring hugs terrain cleanly
  const groundSwirl = smoothstep(0.02, 0.18, p) * (1 - smoothstep(0.58, 0.88, p));

  // Swirling sakura petals enter smoothly and drift naturally through 0.98
  const petals = smoothstep(0.0, 0.14, p) * (1 - smoothstep(0.70, 0.98, p));

  // Sunlit air-sparkle motes shimmer lightly across the whole arc
  const motes = smoothstep(0.04, 0.22, p) * (1 - smoothstep(0.64, 0.96, p));

  // Gentle warm sunlight bounce peak at reveal
  const light =
    p < KAZE_SWAP_APEX
      ? 0.15 + Math.pow(gather, 1.5) * 0.85
      : Math.max(0, Math.pow(1 - clamp01(release / 0.42), 1.9));

  return {
    gather,
    release,
    cocoonOpacity,
    ribbons,
    gustRingProgress,
    gustRingAlpha,
    groundSwirl,
    petals,
    motes,
    light,
  };
}

/**
 * Smooth, subtle aerodynamic camera choreography for Kaze Slipstream:
 * gentle gather breath (-FOV) into silky wind-release widen (+FOV) with minimal shake.
 */
export function computeKazeCameraChoreography(
  progress: number,
  rating: MorphTimingRating,
): MorphCameraChoreography {
  const p = clamp01(progress);
  if (p <= 0 || p >= 1) {
    return { fovOffsetDeg: 0, rollKickRad: 0, shakeIntensity: 0 };
  }

  const mult =
    rating === 'perfect' ? 1.0 : rating === 'great' ? 0.78 : rating === 'clean' ? 0.60 : 0.35;

  if (p < KAZE_SWAP_APEX) {
    const t = p / KAZE_SWAP_APEX;
    const ease = Math.sin(t * Math.PI * 0.5);
    return {
      fovOffsetDeg: -2.8 * mult * ease,
      rollKickRad: -0.012 * mult * Math.sin(t * Math.PI),
      shakeIntensity: 0.02 * mult * t * t,
    };
  }

  const u = (p - KAZE_SWAP_APEX) / (1 - KAZE_SWAP_APEX);
  const attack = smoothstep(0.0, 0.18, u);
  const decay = Math.exp(-u * 4.2);
  const fovOffsetDeg = (7.2 * attack - 2.8 * (1 - attack)) * decay * mult;
  const rollKickRad = 0.022 * mult * Math.sin(u * Math.PI * 1.2) * Math.exp(-u * 4.0);
  const shakeIntensity = u < 0.18 ? 0.12 * mult * Math.pow(1 - u / 0.18, 2) : 0;

  return { fovOffsetDeg, rollKickRad, shakeIntensity };
}
