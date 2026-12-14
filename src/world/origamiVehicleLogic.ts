// ---------------------------------------------------------------------------
// Pure Origami Vehicle Shader Logic (zero Three.js / DOM dependencies)
// Decides which vehicle sub-meshes receive handmade Japanese washi paper
// styling, converts metallic/glossy PBR colors into rich cardstock tones,
// and picks crisp fold-crease edge line contrast & geometry thresholds.
// ---------------------------------------------------------------------------

export interface OrigamiMeshFilterInput {
  readonly name: string;
  readonly isCelOutline: boolean;
  readonly isOrigamiCrease: boolean;
  readonly isAdditiveBlending: boolean;
  readonly transparent: boolean;
  readonly opacity: number;
  readonly depthWrite: boolean;
  readonly isShadowOrGlow: boolean;
}

export interface OrigamiPaperRgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly luminance: number;
}

export interface OrigamiCreaseEdgeStyle {
  readonly colorHex: number;
  readonly opacity: number;
}

const EXCLUDED_NAME_RE =
  /(?:shadow|glow|flame|trail|beam|halo|aura|spark|smoke|plume|afterburn|jetcone|thrusterflame|poster|decal|livery|tft|screen|\bhalo\b|\bring\b)/i;

/**
 * Determines whether a vehicle child mesh should receive the origami paper
 * shader + crease-edge overlay, leaving exhaust flames, contact shadows,
 * cel outlines, custom livery posters, TFT screens, and translucent light cones untouched.
 */
export function shouldApplyOrigamiToMesh(input: OrigamiMeshFilterInput): boolean {
  if (input.isCelOutline || input.isOrigamiCrease || input.isShadowOrGlow) {
    return false;
  }
  if (input.isAdditiveBlending) {
    return false;
  }
  if (input.transparent && (input.opacity < 0.62 || !input.depthWrite)) {
    return false;
  }
  if (input.name && EXCLUDED_NAME_RE.test(input.name)) {
    return false;
  }
  return true;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Converts a linear/sRGB vehicle base color (0..1) into vibrant, crisp Japanese
 * Kami / Tant origami cardstock pigment:
 *  - Keeps pure whites bright, luminous pearl-ivory cardstock (never muddy beige!).
 *  - Lifts pure black rubber/carbon gently to sleek sumi-indigo cardstock so
 *    flat paper planes catch directional light cleanly.
 *  - Boosts colored pigments subtly so vermilion/cobalt/amber/jade pop like
 *    museum-grade dyed Kyoto Washi & Tant origami sheets.
 */
export function computeOrigamiPaperColor(r: number, g: number, b: number): OrigamiPaperRgb {
  const cr = clamp01(r);
  const cg = clamp01(g);
  const cb = clamp01(b);

  const lum = 0.2126 * cr + 0.7152 * cg + 0.0722 * cb;
  const maxC = Math.max(cr, cg, cb);
  const minC = Math.min(cr, cg, cb);
  const sat = maxC > 0.001 ? (maxC - minC) / maxC : 0;

  // Lift ultra-dark rubber/carbon gently to crisp sumi-slate cardstock
  const floorLift = lum < 0.17 ? (0.17 - lum) * 0.78 : 0;
  let pr = cr + floorLift * 0.94;
  let pg = cg + floorLift * 0.98;
  let pb = cb + floorLift * 1.15;

  // Delicate warm handmade-washi ivory tint ONLY (6% max — preserves crisp whites!)
  const warmth = (1 - sat * 0.85) * 0.06 * Math.min(1, lum * 1.2);
  pr = pr * (1 - warmth) + 0.996 * warmth;
  pg = pg * (1 - warmth) + 0.984 * warmth;
  pb = pb * (1 - warmth) + 0.954 * warmth;

  // Crisp Kami paper pigment vibrancy on saturated colors
  const midLum = 0.2126 * pr + 0.7152 * pg + 0.0722 * pb;
  const satBoost = sat > 0.12 ? 1.18 : 1.0;
  pr = clamp01(midLum + (pr - midLum) * satBoost);
  pg = clamp01(midLum + (pg - midLum) * satBoost);
  pb = clamp01(midLum + (pb - midLum) * satBoost);

  const outLum = 0.2126 * pr + 0.7152 * pg + 0.0722 * pb;
  return { r: pr, g: pg, b: pb, luminance: outLum };
}

/**
 * Selects crisp folded-paper architectural crease lines (inspired by Origami King / Tearaway):
 *  - Dark sumi cardstock gets crisp soft-ivory exposed-paper-core fold highlights
 *  - Pure bright white washi gets refined cool-slate architectural fold seams (never harsh black!)
 *  - Vibrant dyed Kami cardstock gets luminous warm-ivory mountain-fold ridge highlights
 */
export function selectCreaseEdgeStyle(paperLuminance: number): OrigamiCreaseEdgeStyle {
  if (paperLuminance < 0.24) {
    return { colorHex: 0xf7f1e3, opacity: 0.48 };
  }
  if (paperLuminance > 0.72) {
    return { colorHex: 0x7b8899, opacity: 0.46 };
  }
  return { colorHex: 0xfffcf5, opacity: 0.52 };
}

/**
 * Picks clean architectural fold-crease threshold angles (in degrees) so crisp
 * folded bodywork shows razor-clean origami creases without turning rounded
 * wheels, lathed tires, or helmets into cluttered wireframe grids.
 */
export function computeOrigamiCreaseThresholdDeg(vertexCount: number): number {
  if (vertexCount > 1200) return 48;
  if (vertexCount > 450) return 40;
  if (vertexCount > 160) return 32;
  return 24;
}

/**
 * Computes subtle Kinpaku gold-leaf fleck intensity [0..1] for a given cardstock
 * luminance & saturation — luxury Kyoto Washi flecks read clearest on rich
 * colored and deep sumi-indigo paper without over-glittering pure snow-white sheets.
 */
export function computeKinpakuFleckStrength(paperLuminance: number, saturation: number): number {
  const lum = clamp01(paperLuminance);
  const sat = clamp01(saturation);
  const darkAndMidBoost = 1 - Math.max(0, lum - 0.55) * 1.15;
  return clamp01(0.32 + sat * 0.46 + darkAndMidBoost * 0.28);
}
