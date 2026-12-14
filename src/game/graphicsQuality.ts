export type GraphicsQualityId = 'low' | 'medium' | 'ultra';

export interface GraphicsQualityPreset {
  readonly id: GraphicsQualityId;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
  /** Maximum device pixel ratio on hardware WebGL GPUs (software GL always clamps to 1). */
  readonly maxPixelRatio: number;
  /** Shadow map resolution (0 disables real-time shadow maps). */
  readonly shadowMapSize: number;
  readonly castShadows: boolean;
  readonly shadowRadius: number;
  /** Whether renderer.shadowMap.autoUpdate stays true every frame (false = update only when moving past shadowUpdateDistSq!). */
  readonly shadowAutoUpdate: boolean;
  /** Whether post-processing EffectComposer (Bloom + Anime Color Grade + FXAA) is enabled on hardware GPUs. */
  readonly usePostProcessing: boolean;
  /** Anti-aliasing mode inside EffectComposer. */
  readonly aaMode: 'none' | 'fxaa' | 'smaa';
  /** Multiplier applied to bloom intensity (0 disables bloom pass). */
  readonly bloomStrengthScale: number;
  /** Bloom threshold offset (negative makes sunlit rim highlights glow richer in Ultra). */
  readonly bloomThresholdOffset: number;
  /** Saturation & vibrance boost multiplier for stylized anime color grade. */
  readonly colorVibranceScale: number;
  /** Far clip distance and fog stretch multiplier. */
  readonly fogFarScale: number;
  /** PerspectiveCamera far plane in meters (shorter on Low/Medium saves frustum culling & overdraw). */
  readonly cameraFar: number;
  /** Foliage & instanced grass visibility density (0..1). */
  readonly foliageDensity: number;
  /** Ambient petals / fireflies / snow particle ratio (0..1). */
  readonly particleDensity: number;
  /** Volumetric sunbeam shafts visibility & opacity scale. */
  readonly sunbeamIntensityScale: number;
  /** Water foam, caustic shimmer & specular highlight detail scale. */
  readonly waterDetailScale: number;
  /** Shadow update hysteresis squared distance in meters² (higher = fewer shadow-camera updates). */
  readonly shadowUpdateDistSq: number;
  /** Live 2D route minimap redraw frequency (Hz). */
  readonly minimapHz: number;
  /** World-space VFX burst particle budget multiplier (0..1). */
  readonly vfxParticleScale: number;
  /** Shader/environment update step divider (1 = every frame, 2 = alternate frames for non-critical foliage/cloud drift). */
  readonly envUpdateStep: 1 | 2;
}

export const GRAPHICS_QUALITY_STORAGE_KEY = 'fuyukaze_graphics_quality_v1';

export const GRAPHICS_QUALITY_ORDER: readonly GraphicsQualityId[] = ['low', 'medium', 'ultra'];

export const GRAPHICS_QUALITY_PRESETS: Readonly<Record<GraphicsQualityId, GraphicsQualityPreset>> = {
  low: {
    id: 'low',
    label: 'Low',
    shortLabel: 'Low',
    description: 'Ultra-smooth FPS · 0.78× render scale, no shadows or post-FX, lean foliage & particles',
    maxPixelRatio: 0.78,
    shadowMapSize: 0,
    castShadows: false,
    shadowRadius: 1.0,
    shadowAutoUpdate: false,
    usePostProcessing: false,
    aaMode: 'none',
    bloomStrengthScale: 0,
    bloomThresholdOffset: 0.4,
    colorVibranceScale: 1.0,
    fogFarScale: 0.65,
    cameraFar: 320,
    foliageDensity: 0.22,
    particleDensity: 0.16,
    sunbeamIntensityScale: 0,
    waterDetailScale: 0.25,
    shadowUpdateDistSq: 120,
    minimapHz: 6,
    vfxParticleScale: 0.4,
    envUpdateStep: 2,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    shortLabel: 'Medium',
    description: 'Smooth default · 1.0× native render, direct-pass pipeline (no heavy post-FX), cached 512px shadows',
    maxPixelRatio: 1.0,
    shadowMapSize: 512,
    castShadows: true,
    shadowRadius: 1.5,
    shadowAutoUpdate: false,
    usePostProcessing: false,
    aaMode: 'none',
    bloomStrengthScale: 0,
    bloomThresholdOffset: 0.15,
    colorVibranceScale: 1.0,
    fogFarScale: 0.86,
    cameraFar: 460,
    foliageDensity: 0.5,
    particleDensity: 0.42,
    sunbeamIntensityScale: 0.35,
    waterDetailScale: 0.65,
    shadowUpdateDistSq: 64,
    minimapHz: 10,
    vfxParticleScale: 0.7,
    envUpdateStep: 1,
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra Epic',
    shortLabel: 'Ultra Epic',
    description: 'Cinematic maximum · high-res crisp shadows, radiant golden bloom, lush foliage & rich water shimmer',
    maxPixelRatio: 2.0,
    shadowMapSize: 2048,
    castShadows: true,
    shadowRadius: 3.0,
    shadowAutoUpdate: true,
    usePostProcessing: true,
    aaMode: 'fxaa',
    bloomStrengthScale: 1.65,
    bloomThresholdOffset: -0.14,
    colorVibranceScale: 1.24,
    fogFarScale: 1.22,
    cameraFar: 720,
    foliageDensity: 1.0,
    particleDensity: 1.0,
    sunbeamIntensityScale: 1.55,
    waterDetailScale: 1.45,
    shadowUpdateDistSq: 12,
    minimapHz: 15,
    vfxParticleScale: 1.0,
    envUpdateStep: 1,
  },
};

export function isGraphicsQualityId(value: unknown): value is GraphicsQualityId {
  return value === 'low' || value === 'medium' || value === 'ultra';
}

export function getGraphicsQualityPreset(id: GraphicsQualityId): GraphicsQualityPreset {
  return GRAPHICS_QUALITY_PRESETS[id] ?? GRAPHICS_QUALITY_PRESETS.medium;
}

export function resolveInitialGraphicsQuality(
  urlSearch?: string,
  storedValue?: string | null,
): GraphicsQualityId {
  const search =
    urlSearch !== undefined
      ? urlSearch
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  if (search) {
    const param = new URLSearchParams(search).get('graphics')?.toLowerCase().trim();
    if (param === 'ultra-epic' || param === 'epic') return 'ultra';
    if (isGraphicsQualityId(param)) return param;
  }

  let saved = storedValue;
  if (saved === undefined && typeof window !== 'undefined') {
    try {
      saved = window.localStorage.getItem(GRAPHICS_QUALITY_STORAGE_KEY);
    } catch {
      saved = null;
    }
  }
  if (isGraphicsQualityId(saved)) {
    return saved;
  }
  return 'medium';
}

export function persistGraphicsQuality(id: GraphicsQualityId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GRAPHICS_QUALITY_STORAGE_KEY, id);
  } catch {
    // Ignore restricted storage environments
  }
}
