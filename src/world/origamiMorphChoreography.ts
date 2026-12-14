import type { MorphTimingRating } from '../game/deliveryMorphSystem';
import type { MorphTerrain } from '../game/deliverySettings';

export const ORIGAMI_SWAP_APEX = 0.34;
export const ORIGAMI_DURATION_SEC = 1.12;

export interface MorphVfxPalette {
  /** Primary traditional Japanese dyed Washi paper color (front side of folded paper) */
  primary: number;
  /** Secondary contrasting Washi paper color for alternating flaps & cranes */
  secondary: number;
  /** Accent metallic foil / trim color (gold leaf kinpaku or subtle mineral accent) */
  prismRim: number;
  /** Crisp highlight paper tint */
  coreHot: number;
  /** Authentic warm unbleached Kozo cream underside of origami paper */
  paper: number;
  /** Secondary accent paper color for kamifubuki & inner folds */
  accent: number;
  /** Sumi-ink dark charcoal line color for crisp origami crease folds */
  ink: number;
  /** Metallic foil shimmer factor (0 = pure matte paper, 0.55 = gold-leaf kinpaku on Perfect) */
  foilFactor: number;
  scaleMult: number;
  intensity: number;
  lightPeak: number;
}

export interface MorphPhaseEnvelopes {
  /** 0..1 fold-in anticipation progress before apex */
  charge: number;
  /** 0..1 crisp fold-lock snap impulse peaking right at ORIGAMI_SWAP_APEX */
  apexFlash: number;
  /** 0..1 pop-up book unfold reveal after apex */
  bloom: number;
  /** 0..1 folded origami centerpiece visibility */
  core: number;
  /** 0..1 ground 3D pleated paper fan visibility */
  seal: number;
  /** 0..1 outward ground origami crease ripple (0 before apex) */
  shockDome: number;
  /** 0..1 subtle physical bounce-light envelope */
  light: number;
  /** 0..1 accordion-pleated paper ribbon uncurl visibility */
  ribbons: number;
  /** 0..1 flapping origami crane flock visibility */
  cranes: number;
  /** 0..1 fluttering folded kamifubuki paper squares visibility */
  sparks: number;
}

export interface OrigamiHingeKinematics {
  /** 0..1 overall closedness of the 3-tier origami folding shell (1 = tightly locked polyhedron at apex) */
  shellFold01: number;
  /** Tier 1 base flap hinge angle (radians): folds inward to lock, then opens wide like a lotus */
  tier1Angle: number;
  /** Tier 2 mid-crease flap hinge angle (radians): staggered secondary fold trailing Tier 1 */
  tier2Angle: number;
  /** Tier 3 outer tip flap hinge angle (radians): staggered tertiary fold trailing Tier 2 */
  tier3Angle: number;
  /** Pop-up book ground fan standing angle (radians): rises upright off road, then unfolds flat */
  groundFanTilt: number;
  /** Dihedral accordion pleat sharpness (radians) for ground fan & paper ribbons */
  pleatAngle: number;
  /** 0..1 vertex pleat/crease deformation sent to the vehicle's origami shader */
  vehicleCreaseFold: number;
}

export interface MorphCameraChoreography {
  /** Smooth FOV delta in degrees: negative (anticipation zoom-in) before apex, positive (unfold pop) after apex */
  fovOffsetDeg: number;
  /** Subtle dynamic camera roll impulse in radians */
  rollKickRad: number;
  /** Crisp physical snap shake at exact fold-lock apex */
  shakeIntensity: number;
}

/**
 * Authentic museum-grade Japanese Kami / Tant / Chiyogami paper pigments — matte dyed cardstock,
 * warm unbleached Kozo cream undersides, and brushed Kinpaku gold leaf (zero neon glow!).
 */
const WASHI_DOMAIN_PALETTES: Readonly<
  Record<
    MorphTerrain,
    { primary: number; secondary: number; prismRim: number; accent: number; coreHot: number }
  >
> = {
  road: {
    primary: 0xf25238, // Crisp Shu-iro Vermilion Origami Paper
    secondary: 0xffb347, // Sunlit Persimmon Kami Paper
    prismRim: 0xf5c84c, // Luminous Kinpaku Gold Leaf
    accent: 0xff7b54, // Warm Coral Paper
    coreHot: 0xfffdf7,
  },
  offroad: {
    primary: 0x2fb573, // Crisp Matcha-Emerald Origami Paper
    secondary: 0xf28b49, // Warm Persimmon Autumn Paper
    prismRim: 0xf2c95c, // Bamboo Gold Leaf
    accent: 0x6dd69c, // Fresh Mint Kami Paper
    coreHot: 0xfcfdf7,
  },
  air: {
    primary: 0x3b86e0, // Crisp Sky-Indigo Origami Paper
    secondary: 0x7dc4f7, // Pale Cerulean Cloud Paper
    prismRim: 0xf5cb52, // Sunlit Gold Foil
    accent: 0xf26450, // Crane-Crown Vermilion Accent
    coreHot: 0xfdfeff,
  },
  water: {
    primary: 0x22b3c4, // Crisp Turquoise Wave Origami Paper
    secondary: 0x6ee0d2, // Luminous Seafoam Celadon Paper
    prismRim: 0xf5d06e, // Champagne Gold Leaf
    accent: 0x4ca1e6, // Clear Lagoon Blue Paper
    coreHot: 0xf6feff,
  },
};

const RATING_SPECS: Readonly<
  Record<
    MorphTimingRating,
    {
      scaleMult: number;
      intensity: number;
      lightPeak: number;
      paper: number;
      ink: number;
      foilFactor: number;
      crownGoldLeaf: boolean;
    }
  >
> = {
  perfect: {
    scaleMult: 1.15,
    intensity: 1.22,
    lightPeak: 6.5,
    paper: 0xfffcf4, // Crisp bright warm-ivory Kozo paper
    ink: 0x24201c, // Crisp Sumi charcoal crease ink
    foilFactor: 0.45,
    crownGoldLeaf: true,
  },
  great: {
    scaleMult: 1.04,
    intensity: 1.05,
    lightPeak: 4.5,
    paper: 0xfffcf5,
    ink: 0x292521,
    foilFactor: 0.16,
    crownGoldLeaf: false,
  },
  clean: {
    scaleMult: 0.96,
    intensity: 0.94,
    lightPeak: 3.0,
    paper: 0xfffcf6,
    ink: 0x2e2a26,
    foilFactor: 0.08,
    crownGoldLeaf: false,
  },
  auto: {
    scaleMult: 0.78,
    intensity: 0.68,
    lightPeak: 1.8,
    paper: 0xfdfbf7,
    ink: 0x3e3a35,
    foilFactor: 0.0,
    crownGoldLeaf: false,
  },
};

export function resolveMorphVfxPalette(
  rating: MorphTimingRating,
  terrain: MorphTerrain = 'road',
): MorphVfxPalette {
  const dom = WASHI_DOMAIN_PALETTES[terrain] ?? WASHI_DOMAIN_PALETTES.road;
  const spec = RATING_SPECS[rating] ?? RATING_SPECS.clean;

  // PERFECT morphs crown alternating flaps in luminous Japanese Kinpaku Gold-Leaf paper
  // paired with the target terrain's crisp dyed Kami paper & bright snow-ivory backs!
  if (spec.crownGoldLeaf) {
    return {
      primary: 0xf2c144, // Luminous Japanese Kinpaku Gold-Leaf Paper
      secondary: dom.primary,
      prismRim: dom.prismRim,
      coreHot: spec.paper,
      paper: spec.paper,
      accent: dom.secondary,
      ink: spec.ink,
      foilFactor: spec.foilFactor,
      scaleMult: spec.scaleMult,
      intensity: spec.intensity,
      lightPeak: spec.lightPeak,
    };
  }

  return {
    primary: dom.primary,
    secondary: dom.secondary,
    prismRim: dom.prismRim,
    coreHot: dom.coreHot,
    paper: spec.paper,
    accent: dom.accent,
    ink: spec.ink,
    foilFactor: spec.foilFactor,
    scaleMult: spec.scaleMult,
    intensity: spec.intensity,
    lightPeak: spec.lightPeak,
  };
}

/**
 * Stop-motion inspired snappy crease curve: gives origami folds crisp mechanical detents
 * (like Laika's Kubo and the Two Strings) instead of mushy linear interpolation!
 */
export function snapFoldEase(t01: number, steps = 3): number {
  const t = Math.max(0, Math.min(1, t01));
  const smooth = t * t * (3 - 2 * t);
  const scaled = t * steps;
  const stepIdx = Math.floor(scaled);
  const frac = scaled - stepIdx;
  // Crisp mechanical snap inside each fold beat
  const beat = frac < 0.5 ? 2 * frac * frac : 1 - Math.pow(-2 * frac + 2, 2) * 0.5;
  const stepped = Math.min(1, (stepIdx + beat) / steps);
  return smooth * 0.45 + stepped * 0.55;
}

/**
 * Computes hierarchical 3-tier origami hinge angles + ground pop-up fan kinematics + vehicle crease fold.
 */
export function computeOrigamiHingeKinematics(progress: number): OrigamiHingeKinematics {
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0 || p >= 1) {
    return {
      shellFold01: 0,
      tier1Angle: 1.55,
      tier2Angle: 0,
      tier3Angle: 0,
      groundFanTilt: 0.04,
      pleatAngle: 0.08,
      vehicleCreaseFold: 0,
    };
  }

  // Sub-phase A (0.00 -> 0.34): Crisp 3-stage sequential fold inward into a locked origami polyhedron
  // Sub-phase B (0.34 -> 0.40): Brief sculptural crease-lock hold so the eye clearly reads the folded form!
  // Sub-phase C (0.40 -> 0.86): Staggered pop-up book unfold (Tier 3 -> Tier 2 -> Tier 1 peel back wide!)
  const holdEnd = ORIGAMI_SWAP_APEX + 0.045;

  let t1Fold: number;
  let t2Fold: number;
  let t3Fold: number;
  let shellFold01: number;
  let groundFanTilt: number;
  let pleatAngle: number;
  let vehicleCreaseFold: number;

  if (p < ORIGAMI_SWAP_APEX) {
    const u = p / ORIGAMI_SWAP_APEX;
    // Staggered fold-in: Tier 1 closes first, then Tier 2 hinges over it, then Tier 3 locks the seam!
    t1Fold = snapFoldEase(Math.min(1, u / 0.78), 2);
    t2Fold = snapFoldEase(Math.max(0, Math.min(1, (u - 0.14) / 0.74)), 2);
    t3Fold = snapFoldEase(Math.max(0, Math.min(1, (u - 0.28) / 0.72)), 2);
    shellFold01 = snapFoldEase(u, 3);
    // Ground pop-up book pleats stand sharply upright as the sheet folds in
    groundFanTilt = 0.08 + snapFoldEase(u, 2) * 1.18;
    pleatAngle = 0.12 + shellFold01 * 0.62;
    vehicleCreaseFold = Math.pow(u, 1.35);
  } else if (p < holdEnd) {
    // Crisp 2-frame sculptural lock hold at exact apex
    t1Fold = 1;
    t2Fold = 1;
    t3Fold = 1;
    shellFold01 = 1;
    groundFanTilt = 1.26;
    pleatAngle = 0.74;
    vehicleCreaseFold = 1;
  } else {
    const u = Math.min(1, (p - holdEnd) / (0.86 - holdEnd));
    // Reverse staggered unfold: outer tips (Tier 3) pop open FIRST, then Tier 2, then Tier 1 swings wide!
    const t3Open = snapFoldEase(Math.min(1, u / 0.56), 2);
    const t2Open = snapFoldEase(Math.max(0, Math.min(1, (u - 0.10) / 0.62)), 2);
    const t1Open = snapFoldEase(Math.max(0, Math.min(1, (u - 0.18) / 0.68)), 2);

    t3Fold = 1 - t3Open;
    t2Fold = 1 - t2Open;
    t1Fold = 1 - t1Open;
    shellFold01 = Math.max(0, 1 - snapFoldEase(u, 3));
    // Pop-up book ground fan opens wide outward and flattens gracefully back onto the road!
    groundFanTilt = Math.max(0.03, 1.26 * (1 - snapFoldEase(Math.min(1, u * 1.15), 2)));
    pleatAngle = Math.max(0.06, 0.74 * (1 - u * 0.85));
    vehicleCreaseFold = Math.max(0, Math.pow(1 - Math.min(1, u * 1.95), 1.45));
  }

  // Convert 0..1 fold weights into genuine 3D dihedral hinge angles (radians):
  // Tier 1: open flat outward (+1.38 rad) -> locked steeply inward (-0.42 rad)
  // Tier 2: straight sheet (0 rad) -> sharp valley crease (+1.42 rad)
  // Tier 3: straight tip (0 rad) -> crisp tuck fold (+1.32 rad)
  const tier1Angle = 1.38 - t1Fold * 1.80;
  const tier2Angle = t2Fold * 1.42;
  const tier3Angle = t3Fold * 1.32;

  return {
    shellFold01,
    tier1Angle,
    tier2Angle,
    tier3Angle,
    groundFanTilt,
    pleatAngle,
    vehicleCreaseFold,
  };
}

/**
 * Computes crisp two-phase origami vehicle fold/unfold scale factors across morph progress (0..1):
 *  - 0.00 -> ORIGAMI_SWAP_APEX (0.34): Outgoing vehicle flattens & folds along paper crease axes!
 *  - ORIGAMI_SWAP_APEX (0.34) -> 1.00: Incoming vehicle unfolds crisply with elastic cardstock snap!
 */
export function computeOrigamiVehicleScale(progress: number): {
  scaleX: number;
  scaleY: number;
  scaleZ: number;
} {
  if (progress <= 0 || progress >= 1) {
    return { scaleX: 1, scaleY: 1, scaleZ: 1 };
  }
  if (progress < ORIGAMI_SWAP_APEX) {
    const t = progress / ORIGAMI_SWAP_APEX;
    const ease = snapFoldEase(t, 2);
    // Paper-flatten silhouette: squeezes thin like a folded paper card before collapsing into the core!
    return {
      scaleX: Math.max(0.07, 1 - ease * 0.93),
      scaleY: Math.max(0.14, 1 + Math.sin(t * Math.PI) * 0.18 - ease * 0.86),
      scaleZ: Math.max(0.09, 1 - ease * 0.91),
    };
  }
  const u = (progress - ORIGAMI_SWAP_APEX) / (1 - ORIGAMI_SWAP_APEX);
  const ramp = Math.min(1, u * 3.15);
  const smoothRamp = ramp * ramp * (3 - 2 * ramp);
  const elastic = 1 + Math.sin(u * Math.PI * 1.9) * Math.exp(-u * 3.8) * 0.28;
  const sXZ = Math.max(0.08, (0.08 + smoothRamp * 0.92) * elastic);
  const sY = Math.max(
    0.12,
    (0.12 + smoothRamp * 0.88) * (1 + Math.sin(u * Math.PI * 1.35) * Math.exp(-u * 3.6) * 0.18),
  );
  return { scaleX: sXZ, scaleY: sY, scaleZ: sXZ };
}

/**
 * Synchronized 4-act envelopes governing all 6 tactile physical origami morph layers.
 */
export function computeMorphPhaseEnvelopes(progress: number): MorphPhaseEnvelopes {
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0 || p >= 1) {
    return {
      charge: 0,
      apexFlash: 0,
      bloom: 0,
      core: 0,
      seal: 0,
      shockDome: 0,
      light: 0,
      ribbons: 0,
      cranes: 0,
      sparks: 0,
    };
  }

  const charge = p < ORIGAMI_SWAP_APEX ? p / ORIGAMI_SWAP_APEX : 0;
  const postU = p >= ORIGAMI_SWAP_APEX ? (p - ORIGAMI_SWAP_APEX) / (1 - ORIGAMI_SWAP_APEX) : 0;

  // Brief physical gold-leaf crease glint peaking right at the fold lock
  const apexDist =
    p < ORIGAMI_SWAP_APEX ? (ORIGAMI_SWAP_APEX - p) / 0.12 : (p - ORIGAMI_SWAP_APEX) / 0.16;
  const apexFlash = apexDist < 1 ? Math.pow(1 - apexDist, 2.3) : 0;

  const bloom = p >= ORIGAMI_SWAP_APEX ? Math.min(1, postU / 0.62) : 0;

  // Sculptural folded inner waterbomb core peaks at apex, pops open quickly after hold
  const core =
    p < ORIGAMI_SWAP_APEX
      ? Math.pow(charge, 0.72)
      : Math.max(0, Math.pow(1 - Math.min(1, postU / 0.34), 1.5));

  // 3D Pop-Up Book Ground Paper Fan stays crisply planted from start through reveal
  const sealIn = Math.min(1, p / 0.12);
  const sealOut = p > 0.66 ? Math.max(0, 1 - (p - 0.66) / 0.28) : 1;
  const seal = sealIn * sealOut;

  // Outward ground paper-crease wave expands strictly post-apex
  const shockDome = p >= ORIGAMI_SWAP_APEX ? Math.min(1, postU / 0.56) : 0;

  // Subtle warm paper bounce light
  const light =
    p < ORIGAMI_SWAP_APEX
      ? 0.18 + Math.pow(charge, 1.4) * 0.82
      : Math.max(0, Math.pow(1 - Math.min(1, postU / 0.45), 2.0));

  // Accordion-pleated paper ribbons coil & uncurl cleanly out to 0.88
  const ribbons = p < 0.88 ? Math.sin((p / 0.88) * Math.PI) : 0;

  // Flapping origami cranes emerge & glide gracefully out to the end
  const cranes = p < 0.10 ? p / 0.10 : p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;

  // Folded kamifubuki paper squares flutter out to 0.96
  const sparks = p < ORIGAMI_SWAP_APEX ? 0.25 + charge * 0.75 : Math.max(0, 1 - Math.pow(postU, 1.2));

  return {
    charge,
    apexFlash,
    bloom,
    core,
    seal,
    shockDome,
    light,
    ribbons,
    cranes,
    sparks,
  };
}

/**
 * Tactile Camera Choreography during origami morph:
 *  - Fold-In (0.00 -> 0.34): Subtle anticipation zoom-in (-FOV) focuses on the folding sheet.
 *  - Fold Lock Apex (0.34): Crisp pop-out FOV kick (+FOV) + slight roll snap + tactile thump shake!
 *  - Unfold (0.34 -> 1.00): Silky settle back to cruise FOV.
 */
export function computeMorphCameraChoreography(
  progress: number,
  rating: MorphTimingRating,
): MorphCameraChoreography {
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0 || p >= 1) {
    return { fovOffsetDeg: 0, rollKickRad: 0, shakeIntensity: 0 };
  }

  const mult =
    rating === 'perfect' ? 1.0 : rating === 'great' ? 0.74 : rating === 'clean' ? 0.54 : 0.24;

  if (p < ORIGAMI_SWAP_APEX) {
    const t = p / ORIGAMI_SWAP_APEX;
    const pullIn = Math.sin(t * Math.PI * 0.5);
    return {
      fovOffsetDeg: -4.4 * mult * pullIn,
      rollKickRad: -0.022 * mult * Math.sin(t * Math.PI),
      shakeIntensity: 0.05 * mult * t * t,
    };
  }

  const u = (p - ORIGAMI_SWAP_APEX) / (1 - ORIGAMI_SWAP_APEX);
  const punchAttack = Math.min(1, u / 0.14);
  const punchDecay = Math.exp(-u * 4.5);
  const fovOffsetDeg = (10.2 * punchAttack - 4.4 * (1 - punchAttack)) * punchDecay * mult;
  const rollKickRad = 0.042 * mult * Math.sin(u * Math.PI * 1.4) * Math.exp(-u * 4.2);
  const shakeIntensity = u < 0.22 ? 0.28 * mult * Math.pow(1 - u / 0.22, 2) : 0;

  return { fovOffsetDeg, rollKickRad, shakeIntensity };
}
