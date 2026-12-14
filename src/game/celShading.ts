import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type GameModeId = 'delivery' | 'journey' | 'freedrift' | 'inkroad' | 'skyclimb';
export type ShadingStyle = 'standard' | 'celanime';

export const CEL_INK_COLOR = 0x111522;
export const CEL_TOON_STEPS = [118, 174, 228, 255] as const;

export interface CelPaletteSpec {
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  skyBottom: number;
  moonColor: number;
  moonShadowColor: number;
  moonHaloColor: number;
  fogColor: number;
  fogBaseDensity: number;
  sunColor: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  waterDeepColor: number;
  waterShallowColor: number;
  waterFoamColor: number;
  shoreColor: number;
  midTerrainColor: number;
  highTerrainColor: number;
  seabedColor: number;
  outcropColor: number;
  outcropHueBase: number;
  outcropSat: number;
  outcropLight: number;
  cloudColor: number;
  petalColor: number;
  streamColorA: number;
  streamColorB: number;
  thermalColor: number;
  ribbonHeadColor: number;
  ribbonTailColor: number;
  gateFrameColor: number;
  gateCrestColor: number;
  gateRecommendedColor: number;
  gateIdleColor: number;
  trunkColor: number;
  foliageColors: number[];
  archPrimaryColor: number;
  archCapColor: number;
  spiritBodyColor: number;
  spiritMantleColor: number;
  spiritAntlerColor: number;
  spiritAccentColor: number;
  spiritCoreColor: number;
  spiritEyeColor: number;
}

export const CEL_GLACIAL_PALETTE: CelPaletteSpec = {
  skyTop: 0x2059c2,
  skyMid: 0x4ba5f2,
  skyHorizon: 0xffe4d6,
  skyBottom: 0x99d2f5,
  moonColor: 0xfff8e6,
  moonShadowColor: 0xbad2f5,
  moonHaloColor: 0x9fe0ff,
  fogColor: 0xd9eeff,
  fogBaseDensity: 0.0019,
  sunColor: 0xfff4e0,
  hemiSkyColor: 0xf4f9ff,
  hemiGroundColor: 0x7ba4d9,
  waterDeepColor: 0x1877cc,
  waterShallowColor: 0x3ecbe6,
  waterFoamColor: 0xffffff,
  shoreColor: 0x52e0eb,
  midTerrainColor: 0xc2ebff,
  highTerrainColor: 0xf8fcff,
  seabedColor: 0x154b8c,
  outcropColor: 0x5bd4f5,
  outcropHueBase: 0.54,
  outcropSat: 0.78,
  outcropLight: 0.64,
  cloudColor: 0xffffff,
  petalColor: 0xff6fa5,
  streamColorA: 0x6ce8ff,
  streamColorB: 0xff7db4,
  thermalColor: 0xff82b8,
  ribbonHeadColor: 0xffffff,
  ribbonTailColor: 0xff5c99,
  gateFrameColor: 0xf7fbff,
  gateCrestColor: 0xff6fa5,
  gateRecommendedColor: 0xff639b,
  gateIdleColor: 0x4cd6f5,
  trunkColor: 0x3d293e,
  foliageColors: [0xff6ca2, 0xff8eb9, 0xffb3d1],
  archPrimaryColor: 0x5cd0f5,
  archCapColor: 0xfafdff,
  spiritBodyColor: 0xffffff,
  spiritMantleColor: 0x5992eb,
  spiritAntlerColor: 0x56e0ff,
  spiritAccentColor: 0xff639b,
  spiritCoreColor: 0xffe066,
  spiritEyeColor: 0x111522,
};

export const CEL_MEADOW_PALETTE: CelPaletteSpec = {
  skyTop: 0x1868c7,
  skyMid: 0x4cc4f0,
  skyHorizon: 0xfff4cc,
  skyBottom: 0xa2ebd8,
  moonColor: 0xfff9e2,
  moonShadowColor: 0xb7dcf2,
  moonHaloColor: 0xbef7df,
  fogColor: 0xdff5ee,
  fogBaseDensity: 0.0017,
  sunColor: 0xfff6d6,
  hemiSkyColor: 0xf4fcff,
  hemiGroundColor: 0x62ab90,
  waterDeepColor: 0x148c91,
  waterShallowColor: 0x3ad6be,
  waterFoamColor: 0xffffff,
  shoreColor: 0xf5dc78,
  midTerrainColor: 0x3bc75a,
  highTerrainColor: 0x72e058,
  seabedColor: 0x115961,
  outcropColor: 0x788a7d,
  outcropHueBase: 0.36,
  outcropSat: 0.34,
  outcropLight: 0.56,
  cloudColor: 0xffffff,
  petalColor: 0xffe042,
  streamColorA: 0x5ef2c8,
  streamColorB: 0xffe252,
  thermalColor: 0xffd94d,
  ribbonHeadColor: 0xffffff,
  ribbonTailColor: 0x3be0aa,
  gateFrameColor: 0xfaf7e8,
  gateCrestColor: 0xffd947,
  gateRecommendedColor: 0xffc836,
  gateIdleColor: 0x42e0b4,
  trunkColor: 0x6b3b24,
  foliageColors: [0x29bf55, 0x4ce067, 0x72eb59, 0x1da152],
  archPrimaryColor: 0xc2b99b,
  archCapColor: 0x34c756,
  spiritBodyColor: 0xffffff,
  spiritMantleColor: 0x3ec496,
  spiritAntlerColor: 0x5ce8d4,
  spiritAccentColor: 0xffcf40,
  spiritCoreColor: 0xfff078,
  spiritEyeColor: 0x111522,
};

export const CEL_AZURE_PALETTE: CelPaletteSpec = {
  skyTop: 0x1653bd,
  skyMid: 0x45aef5,
  skyHorizon: 0xffe4bd,
  skyBottom: 0x8de2eb,
  moonColor: 0xfff8de,
  moonShadowColor: 0xaed4f5,
  moonHaloColor: 0x99f2ff,
  fogColor: 0xd6f2fa,
  fogBaseDensity: 0.00125,
  sunColor: 0xfff3d4,
  hemiSkyColor: 0xf4fcff,
  hemiGroundColor: 0x5ca3ad,
  waterDeepColor: 0x0e6fb8,
  waterShallowColor: 0x22d1d9,
  waterFoamColor: 0xffffff,
  shoreColor: 0xf7da77,
  midTerrainColor: 0x35c978,
  highTerrainColor: 0xe3a85b,
  seabedColor: 0x0d4f8a,
  outcropColor: 0xebaf67,
  outcropHueBase: 0.09,
  outcropSat: 0.56,
  outcropLight: 0.62,
  cloudColor: 0xffffff,
  petalColor: 0xffc642,
  streamColorA: 0x54f0ff,
  streamColorB: 0xffc94a,
  thermalColor: 0xffcc54,
  ribbonHeadColor: 0xffffff,
  ribbonTailColor: 0x2de0c8,
  gateFrameColor: 0xfff8eb,
  gateCrestColor: 0xffb83d,
  gateRecommendedColor: 0xffaa2b,
  gateIdleColor: 0x3be3e0,
  trunkColor: 0x6e432a,
  foliageColors: [0x2ec474, 0x4be086, 0x22ab78, 0xffc94d],
  archPrimaryColor: 0xe0ba84,
  archCapColor: 0x35c774,
  spiritBodyColor: 0xffffff,
  spiritMantleColor: 0x28b8d6,
  spiritAntlerColor: 0x66f5ff,
  spiritAccentColor: 0xffb338,
  spiritCoreColor: 0xffe666,
  spiritEyeColor: 0x111522,
};

export function getCelPalette(themeOrMeadow: boolean | 'glacial-sakura' | 'emerald-meadow' | 'azure-horizon'): CelPaletteSpec {
  if (themeOrMeadow === 'azure-horizon') return CEL_AZURE_PALETTE;
  if (themeOrMeadow === true || themeOrMeadow === 'emerald-meadow') return CEL_MEADOW_PALETTE;
  return CEL_GLACIAL_PALETTE;
}

export function isCelShadedStyle(style: ShadingStyle): boolean {
  return style === 'celanime';
}

export function isCelShadedMode(modeOrStyle: GameModeId | ShadingStyle): boolean {
  return modeOrStyle === 'celanime';
}

export function parseGameModeParam(param: string | null): GameModeId {
  if (param === 'delivery' || param === 'courier') {
    return 'delivery';
  }
  if (
    param === 'inkroad' ||
    param === 'freedrift' ||
    param === 'journey' ||
    param === 'skyclimb'
  ) {
    return param;
  }
  if (param === 'celanime') {
    return 'journey';
  }
  return 'delivery';
}

export function parseShadingStyleParam(
  styleParam: string | null,
  legacyModeParam?: string | null,
): ShadingStyle {
  if (styleParam === 'celanime' || styleParam === 'cel' || legacyModeParam === 'celanime') {
    return 'celanime';
  }
  return 'standard';
}

export function parseGameModeAndStyle(
  modeParam: string | null,
  styleParam: string | null,
): { mode: GameModeId; shadingStyle: ShadingStyle } {
  return {
    mode: parseGameModeParam(modeParam),
    shadingStyle: parseShadingStyleParam(styleParam, modeParam),
  };
}

export function getNextGameMode(current: GameModeId): GameModeId {
  switch (current) {
    case 'delivery':
      return 'journey';
    case 'journey':
      return 'freedrift';
    case 'freedrift':
      return 'inkroad';
    case 'inkroad':
      return 'skyclimb';
    case 'skyclimb':
      return 'delivery';
  }
}

export function getNextShadingStyle(current: ShadingStyle): ShadingStyle {
  return current === 'celanime' ? 'standard' : 'celanime';
}

/**
 * Generates a sharp stepped 4-band toon DataTexture for crisp anime "moon shading".
 * Uses NearestFilter + RedFormat with zero mipmaps so lighting bands stay razor clean.
 */
export function createCelGradientTexture(): THREE.DataTexture {
  const data = new Uint8Array(CEL_TOON_STEPS);
  const tex = new THREE.DataTexture(data, CEL_TOON_STEPS.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a welded smooth-normal geometry clone so inverted-hull ink outlines extrude
 * without gaps across flat-shaded or hard-edged geometric facets.
 */
export function createSmoothOutlineGeometry(sourceGeo: THREE.BufferGeometry): THREE.BufferGeometry {
  const cloned = sourceGeo.clone();
  cloned.deleteAttribute('uv');
  cloned.deleteAttribute('color');
  try {
    const welded = mergeVertices(cloned, 1e-4);
    cloned.dispose();
    welded.computeVertexNormals();
    return welded;
  } catch {
    cloned.computeVertexNormals();
    return cloned;
  }
}

/**
 * Inverted-hull sumi-e black ink outline shader with distance-adaptive stroke thickness
 * and instanced mesh support (#ifdef USE_INSTANCING).
 */
export function createCelOutlineMaterial(
  outlineWidth = 0.032,
  inkColorHex = CEL_INK_COLOR,
  fogColorHex = 0xd9eeff,
  distScale = 0.035,
  minAdapt = 0.72,
  maxAdapt = 2.4,
  nearFadeDist = 9.5,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: true,
    uniforms: {
      uOutlineWidth: { value: outlineWidth },
      uInkColor: { value: new THREE.Color(inkColorHex) },
      uFogColor: { value: new THREE.Color(fogColorHex) },
      uDistScale: { value: distScale },
      uMinAdapt: { value: minAdapt },
      uMaxAdapt: { value: maxAdapt },
      uNearFade: { value: nearFadeDist },
    },
    vertexShader: `
      uniform float uOutlineWidth;
      uniform float uDistScale;
      uniform float uMinAdapt;
      uniform float uMaxAdapt;
      varying float vCamDist;

      void main() {
        vec3 rawN = length(normal) > 0.0001 ? normal : (length(position) > 0.0001 ? position : vec3(0.0, 1.0, 0.0));
        vec3 n = normalize(rawN);
        #ifdef USE_INSTANCING
          vec4 worldBase = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vec4 mvPos = viewMatrix * worldBase;
          float dist = length(mvPos.xyz);
          float adapt = clamp(dist * uDistScale, uMinAdapt, uMaxAdapt);
          vec3 extruded = position + n * (uOutlineWidth * adapt);
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(extruded, 1.0);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          float dist = length(mvPos.xyz);
          float adapt = clamp(dist * uDistScale, uMinAdapt, uMaxAdapt);
          vec3 extruded = position + n * (uOutlineWidth * adapt);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
        #endif
        vCamDist = dist;
      }
    `,
    fragmentShader: `
      uniform vec3 uInkColor;
      uniform vec3 uFogColor;
      uniform float uNearFade;
      varying float vCamDist;

      void main() {
        if (vCamDist < uNearFade) discard;
        float fogMix = smoothstep(140.0, 410.0, vCamDist) * 0.72;
        vec3 col = mix(uInkColor, uFogColor, fogMix);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Attaches an inverted-hull ink outline child mesh to a geometric part.
 * Uses smooth welded normals so hard-edged low-poly silhouettes never split at edges.
 */
export function attachCelOutline(
  parentMesh: THREE.Mesh,
  outlineMat: THREE.Material,
  visible = true,
  useSmoothClone = true,
): THREE.Mesh {
  const outlineGeo = useSmoothClone
    ? createSmoothOutlineGeometry(parentMesh.geometry)
    : parentMesh.geometry;
  const outlineMesh = new THREE.Mesh(outlineGeo, outlineMat);
  outlineMesh.visible = visible;
  outlineMesh.castShadow = false;
  outlineMesh.receiveShadow = false;
  outlineMesh.userData.isCelOutline = true;
  outlineMesh.userData.ownsGeometry = useSmoothClone;
  parentMesh.add(outlineMesh);
  return outlineMesh;
}

export interface CelStyleOptions {
  toonGradient: THREE.DataTexture;
  outlineMat: THREE.ShaderMaterial;
  propOutlineMat?: THREE.ShaderMaterial;
  palette: CelPaletteSpec;
}
