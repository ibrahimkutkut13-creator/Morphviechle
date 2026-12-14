import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { IslandSpec, WorldThemeSpec } from './worldLayout';
import type { CelPaletteSpec } from './celShading';

export const HEIGHTMAP_MIN_Y = -24.0;
export const HEIGHTMAP_MAX_Y = 56.0;

export function encodeHeightToByte(height: number): number {
  const t = Math.max(
    0,
    Math.min(1, (height - HEIGHTMAP_MIN_Y) / (HEIGHTMAP_MAX_Y - HEIGHTMAP_MIN_Y)),
  );
  return Math.round(t * 255);
}

export function decodeByteToHeight(byteVal: number): number {
  const t = Math.max(0, Math.min(255, byteVal)) / 255;
  return HEIGHTMAP_MIN_Y + t * (HEIGHTMAP_MAX_Y - HEIGHTMAP_MIN_Y);
}

export interface BakedHeightMapResult {
  texture: THREE.DataTexture;
  data: Uint8Array;
  resolution: number;
  worldSpan: number;
}

/**
 * Bakes a 256x256 terrain bathymetry & slope map for instant O(1) GPU lookup
 * in water (depth absorption + shoreline surf foam) and terrain (wet beaches + caustics).
 */
export function bakeWorldHeightMapData(
  worldSpan: number,
  resolution: number,
  groundHeightAt: (x: number, z: number) => number,
): { data: Uint8Array; resolution: number; worldSpan: number } {
  const data = new Uint8Array(resolution * resolution * 4);
  const halfSpan = worldSpan * 0.5;
  const eps = worldSpan / resolution;

  for (let iy = 0; iy < resolution; iy++) {
    const v = iy / (resolution - 1);
    const wz = -halfSpan + v * worldSpan;
    for (let ix = 0; ix < resolution; ix++) {
      const u = ix / (resolution - 1);
      const wx = -halfSpan + u * worldSpan;
      const h = groundHeightAt(wx, wz);
      const hx = groundHeightAt(wx + eps, wz);
      const hz = groundHeightAt(wx, wz + eps);
      const slope = Math.min(1, Math.hypot((hx - h) / eps, (hz - h) / eps) / 1.45);
      // Smooth coastal elevation proxy around sea level (y = 0)
      const shallowProx = Math.max(0, Math.min(1, 1 - Math.abs(h) / 5.5));

      const idx = (iy * resolution + ix) * 4;
      data[idx] = encodeHeightToByte(h);
      data[idx + 1] = Math.round(shallowProx * 255);
      data[idx + 2] = Math.round(slope * 255);
      data[idx + 3] = 255;
    }
  }

  return { data, resolution, worldSpan };
}

export function createWorldHeightMapTexture(
  worldSpan: number,
  groundHeightAt: (x: number, z: number) => number,
  resolution = 256,
): BakedHeightMapResult {
  const { data } = bakeWorldHeightMapData(worldSpan, resolution, groundHeightAt);
  const texture = new THREE.DataTexture(data, resolution, resolution, THREE.RGBAFormat);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.flipY = false;
  texture.needsUpdate = true;
  return { texture, data, resolution, worldSpan };
}

function hash2d(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2d(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2d(ix, iy);
  const b = hash2d(ix + 1, iy);
  const c = hash2d(ix, iy + 1);
  const d = hash2d(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/**
 * Generates a tileable 512x512 tangent-space micro-detail normal map for crisp rock/snow/turf relief.
 */
export function createTerrainNormalDetailTexture(maxAnisotropy: number): THREE.DataTexture {
  const size = 256;
  const heights = new Float32Array(size * size);

  const sampleTile = (x: number, y: number, freq: number): number => {
    const px = ((x % freq) + freq) % freq;
    const py = ((y % freq) + freq) % freq;
    return valueNoise2d(px, py);
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const h =
        sampleTile(u * 8, v * 8, 8) * 0.52 +
        sampleTile(u * 16 + 3.1, v * 16 + 1.7, 16) * 0.3 +
        sampleTile(u * 32 + 7.4, v * 32 + 5.3, 32) * 0.18;
      heights[y * size + x] = h;
    }
  }

  const data = new Uint8Array(size * size * 4);
  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tileable tangent-space asphalt micro-aggregate normal map for the Sky Highway.
 */
export function createRoadNormalDetailTexture(maxAnisotropy: number): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n1 = hash2d(x, y) - 0.5;
      const n2 = hash2d(x + 37, y + 91) - 0.5;
      // Smooth subtle longitudinal tire-grooves along V
      const groove = Math.sin((x / size) * Math.PI * 16) * 0.08;
      const nx = (n1 * 0.42 + groove);
      const ny = n2 * 0.42;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tileable tangent-space organic fibrous bark normal map for tree trunks & roots.
 */
export function createBarkNormalTexture(maxAnisotropy: number): THREE.DataTexture {
  const size = 128;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const ridge =
        Math.sin(u * Math.PI * 16 + Math.sin(v * Math.PI * 4) * 1.4) * 0.45 +
        Math.sin(u * Math.PI * 32 - v * Math.PI * 6) * 0.22;
      const grain = valueNoise2d(u * 24, v * 8) * 0.33;
      heights[y * size + x] = ridge * 0.5 + grain;
    }
  }
  const data = new Uint8Array(size * size * 4);
  const strength = 2.8;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength * 0.45;
      const invLen = 1 / Math.hypot(-dx, -dy, 1.0);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tileable tangent-space carved sanctuary stone / temple ashlar relief normal map.
 */
export function createStoneReliefNormalTexture(maxAnisotropy: number): THREE.DataTexture {
  const size = 128;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const flute = Math.sin(u * Math.PI * 12) * 0.25;
      const course = Math.abs(((v * 4) % 1) - 0.5) < 0.04 ? -0.35 : 0.0;
      const chisel = valueNoise2d(u * 18, v * 18) * 0.45 + valueNoise2d(u * 36 + 4.1, v * 36 + 2.3) * 0.2;
      heights[y * size + x] = flute + course + chisel;
    }
  }
  const data = new Uint8Array(size * size * 4);
  const strength = 2.4;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const invLen = 1 / Math.hypot(-dx, -dy, 1.0);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tileable diagonal chevron GT racing tire tread albedo/bump texture.
 */
export function createTireTreadTexture(maxAnisotropy: number): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const centerDist = Math.abs(v - 0.5) * 2.0;
      const chevron = Math.sin((u * 14.0 + centerDist * 1.45) * Math.PI * 2);
      const centerGroove = Math.abs(v - 0.5) < 0.045 || Math.abs(v - 0.25) < 0.03 || Math.abs(v - 0.75) < 0.03;
      const sipes = chevron > 0.55 || centerGroove;
      const base = sipes ? 20 : 42 + Math.round((hash2d(x, y) - 0.5) * 8);
      const idx = (y * size + x) * 4;
      data[idx] = base;
      data[idx + 1] = base + 3;
      data[idx + 2] = base + 8;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

const outdoorEnvRenderTargets = new WeakMap<THREE.Texture, THREE.WebGLRenderTarget>();

/**
 * Properly disposes both the PMREM WebGLRenderTarget and its texture to avoid leaking GPU framebuffers.
 */
export function disposeOutdoorEnvTexture(texture: THREE.Texture | null | undefined): void {
  if (!texture) return;
  const rt = outdoorEnvRenderTargets.get(texture);
  if (rt) {
    outdoorEnvRenderTargets.delete(texture);
    rt.dispose();
  }
  texture.dispose();
}

/**
 * Builds an outdoor sky + glowing sun + ocean bounce PMREM cubemap for realistic PBR reflections
 * tailored to each sanctuary's actual palette. Returns null safely if the WebGL context is lost.
 */
export function createOutdoorEnvTexture(
  renderer: THREE.WebGLRenderer,
  theme: WorldThemeSpec,
  sunDir: THREE.Vector3,
): THREE.Texture | null {
  const gl = renderer.getContext?.();
  if (!gl || (typeof gl.isContextLost === 'function' && gl.isContextLost())) {
    return null;
  }

  const envScene = new THREE.Scene();

  const domeGeo = new THREE.SphereGeometry(40, 24, 16);
  const domeMat = new THREE.ShaderMaterial({
    name: 'OutdoorEnvSkyDome',
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(theme.skyTop) },
      uMid: { value: new THREE.Color(theme.skyMid) },
      uHorizon: { value: new THREE.Color(theme.skyHorizon) },
      uWater: { value: new THREE.Color(theme.waterColor).multiplyScalar(0.88) },
      uSunCol: { value: new THREE.Color(theme.sunColor) },
      uSunDir: { value: sunDir.clone().normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uWater;
      uniform vec3 uSunCol;
      uniform vec3 uSunDir;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.3, max(h, 0.0)));
        col = mix(col, uTop, smoothstep(0.25, 0.85, max(h, 0.0)));
        col = mix(col, uWater, smoothstep(0.0, -0.22, min(h, 0.0)));
        float sd = max(dot(d, uSunDir), 0.0001);
        float sunGlow = (pow(sd, 10.0) * 0.52 + pow(sd, 96.0) * 2.5) * smoothstep(0.01, 0.22, sd);
        col += uSunCol * sunGlow;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  envScene.add(dome);

  const pmrem = new THREE.PMREMGenerator(renderer);
  let target: THREE.WebGLRenderTarget | null = null;
  try {
    target = pmrem.fromScene(envScene, 0.03);
  } finally {
    domeGeo.dispose();
    domeMat.dispose();
    pmrem.dispose();
  }

  if (!target || (typeof gl.isContextLost === 'function' && gl.isContextLost())) {
    target?.dispose();
    return null;
  }

  outdoorEnvRenderTargets.set(target.texture, target);
  return target.texture;
}

export interface TerrainShaderUniforms {
  uTime: { value: number };
  uWorldSpan: { value: number };
  uWaterLevel: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uHeightMap: { value: THREE.DataTexture };
  uBiomeMode: { value: number };
  uIsCel: { value: number };
}

/**
 * Enhances terrain materials (both Soft PBR & Anime Cel) with slope-driven cliff rock striations,
 * wet coastal sand/stone shorelines, snow/meadow/sandstone micro-contrast, and animated seabed sun caustics.
 */
export function enhanceTerrainMaterial(
  mat: THREE.MeshStandardMaterial | THREE.MeshToonMaterial,
  uniforms: TerrainShaderUniforms,
): void {
  const isToon = mat instanceof THREE.MeshToonMaterial;
  mat.customProgramCacheKey = () => (isToon ? 'pc-terrain-toon-v2' : 'pc-terrain-pbr-v2');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWorldSpan = uniforms.uWorldSpan;
    shader.uniforms.uWaterLevel = uniforms.uWaterLevel;
    shader.uniforms.uSunDir = uniforms.uSunDir;
    shader.uniforms.uHeightMap = uniforms.uHeightMap;
    shader.uniforms.uBiomeMode = uniforms.uBiomeMode;
    shader.uniforms.uIsCel = uniforms.uIsCel;
    mat.userData.shader = shader;

    shader.vertexShader =
      `
      varying vec3 vTerrainWorldPos;
      varying vec3 vTerrainWorldNormal;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      vec4 tWp = modelMatrix * vec4(transformed, 1.0);
      vTerrainWorldPos = tWp.xyz;
      vTerrainWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
      #include <project_vertex>
      `,
    );

    shader.fragmentShader =
      `
      uniform float uTime;
      uniform float uWorldSpan;
      uniform float uWaterLevel;
      uniform vec3 uSunDir;
      uniform sampler2D uHeightMap;
      uniform float uBiomeMode;
      uniform float uIsCel;
      varying vec3 vTerrainWorldPos;
      varying vec3 vTerrainWorldNormal;

      float pcHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float pcNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(pcHash(i), pcHash(i + vec2(1.0, 0.0)), u.x),
          mix(pcHash(i + vec2(0.0, 1.0)), pcHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float pcFbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 3; i++) {
          v += a * pcNoise(p);
          p *= 2.07;
          a *= 0.5;
        }
        return v;
      }
      float pcCaustics(vec2 xz, float t) {
        vec2 uvA = xz * 0.14 + vec2(t * 0.19, -t * 0.14);
        vec2 uvB = xz * 0.19 + vec2(-t * 0.15, t * 0.22);
        float wA = sin(uvA.x * 3.2 + sin(uvA.y * 2.4 + t)) * cos(uvA.y * 2.9 - t * 0.7);
        float wB = sin(uvB.x * 2.7 - t * 0.8) * cos(uvB.y * 3.4 + cos(uvB.x * 2.1));
        float ridge = 1.0 - abs(wA + wB) * 0.65;
        return pow(clamp(ridge, 0.0001, 1.0), 4.5);
      }
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      vec3 tN = length(vTerrainWorldNormal) > 0.0001 ? normalize(vTerrainWorldNormal) : vec3(0.0, 1.0, 0.0);
      float slope = 1.0 - clamp(tN.y, 0.0, 1.0);
      float macroN = pcFbm(vTerrainWorldPos.xz * 0.048);
      float microN = pcNoise(vTerrainWorldPos.xz * 0.26);
      float strata = sin(vTerrainWorldPos.y * 1.28 + macroN * 8.6 + microN * 2.1) * 0.5 + 0.5;

      // Cliff rock face shading for steep island slopes
      vec3 rockCol = uBiomeMode > 1.5
        ? vec3(0.42, 0.36, 0.31)
        : uBiomeMode > 0.5
          ? vec3(0.20, 0.26, 0.28)
          : vec3(0.27, 0.35, 0.48);
      float strataCrack = mix(0.82, smoothstep(0.25, 0.78, strata), smoothstep(0.28, 0.62, slope));
      float cliffFactor = uIsCel > 0.5
        ? smoothstep(0.20, 0.30, slope) * (0.86 + 0.14 * step(0.55, strata))
        : smoothstep(0.16, 0.42, slope);
      rockCol *= (0.76 + 0.38 * strataCrack) * (0.84 + 0.28 * microN);
      diffuseColor.rgb = mix(diffuseColor.rgb, rockCol, cliffFactor * 0.88);

      // Biome micro-albedo richness on island tops
      float topMask = (1.0 - cliffFactor) * smoothstep(uWaterLevel + 0.4, uWaterLevel + 2.0, vTerrainWorldPos.y);
      if (uBiomeMode > 0.5 && uBiomeMode < 1.5) {
        // Lush emerald meadow & warm sunlit pasture variation
        vec3 deepGrass = vec3(0.22, 0.54, 0.28);
        vec3 sunlitMeadow = vec3(0.48, 0.75, 0.30);
        diffuseColor.rgb = mix(diffuseColor.rgb, deepGrass, topMask * (1.0 - macroN) * 0.35);
        diffuseColor.rgb = mix(diffuseColor.rgb, sunlitMeadow, topMask * smoothstep(0.45, 0.82, macroN) * 0.42);
      } else if (uBiomeMode > 1.5) {
        // Warm sandstone limestone & golden sunlit ridges
        vec3 warmSand = vec3(0.84, 0.76, 0.56);
        diffuseColor.rgb = mix(diffuseColor.rgb, warmSand, topMask * smoothstep(0.4, 0.82, macroN) * 0.36);
      } else {
        // Glacial crisp frost drifts with subtle ice-blue shadow variation
        vec3 frostShadow = vec3(0.76, 0.87, 0.96);
        vec3 crispFrost = vec3(0.96, 0.99, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, frostShadow, topMask * (1.0 - macroN) * 0.24);
        diffuseColor.rgb = mix(diffuseColor.rgb, crispFrost, topMask * smoothstep(0.5, 0.85, macroN) * 0.28);
      }

      // Wet shoreline darkening right at wave lap zone
      float shoreBand = 1.0 - smoothstep(0.0, 0.75, abs(vTerrainWorldPos.y - uWaterLevel));
      diffuseColor.rgb *= mix(1.0, 0.60, shoreBand * 0.78);

      // Animated underwater sun caustics across submerged shelves & -20m ocean floor
      float depthBelow = max(0.0, uWaterLevel - vTerrainWorldPos.y);
      if (depthBelow > 0.05) {
        float depthFade = exp(-depthBelow * 0.065) * smoothstep(0.05, 0.45, depthBelow);
        float caust = pcCaustics(vTerrainWorldPos.xz, uTime);
        if (uIsCel > 0.5) {
          caust = step(0.44, caust) * 0.75;
        }
        vec3 causticTint = uBiomeMode > 0.5 ? vec3(0.38, 0.94, 0.86) : vec3(0.44, 0.90, 1.0);
        diffuseColor.rgb += causticTint * caust * depthFade * 0.46;
      }

      // Grounding ambient occlusion in cliff crevices & lower basins
      float hmSlope = texture2D(uHeightMap, clamp(vTerrainWorldPos.xz / uWorldSpan + 0.5, 0.0, 1.0)).b;
      diffuseColor.rgb *= (1.0 - hmSlope * 0.18 * (1.0 - topMask));

      // View-dependent biome micro-sparkles (diamond frost glints, sunlit meadow dew, sandstone mica)
      vec3 tViewDir = normalize(cameraPosition - vTerrainWorldPos);
      float tCamDist = length(cameraPosition - vTerrainWorldPos);
      float sparkleFade = (1.0 - smoothstep(18.0, 135.0, tCamDist)) * topMask;
      if (sparkleFade > 0.01 && uIsCel < 0.5) {
        vec2 glintCell = floor(vTerrainWorldPos.xz * 2.4 + tViewDir.xz * 1.9);
        float glintRnd = pcHash(glintCell);
        vec3 glintHalf = normalize(uSunDir + tViewDir);
        float glintAlign = max(0.0, dot(tN, glintHalf));
        float sparklePeak = smoothstep(0.968, 0.999, glintRnd) * pow(max(0.0001, glintAlign), 4.0);
        vec3 glintTint = uBiomeMode > 1.5
          ? vec3(1.0, 0.92, 0.72)
          : uBiomeMode > 0.5
            ? vec3(0.95, 1.0, 0.78)
            : vec3(0.96, 0.99, 1.0);
        diffuseColor.rgb += glintTint * sparklePeak * sparkleFade * (uBiomeMode < 0.5 ? 0.95 : 0.48);
      }

      // Painterly sunlit rim grazing on island crests & atmospheric Mie warmth toward sun
      float crestRim = pow(max(0.0001, 1.0 - max(0.0, dot(tN, tViewDir))), 3.2) * max(0.0, dot(tN, uSunDir));
      vec3 rimTint = uBiomeMode > 1.5
        ? vec3(1.0, 0.92, 0.76)
        : uBiomeMode > 0.5
          ? vec3(0.86, 0.98, 0.70)
          : vec3(1.0, 0.93, 0.97);
      diffuseColor.rgb += rimTint * crestRim * topMask * (uIsCel > 0.5 ? 0.18 : 0.24);
      `,
    );

    if (!isToon) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `
        #include <roughnessmap_fragment>
        float wBand = 1.0 - smoothstep(0.0, 0.8, abs(vTerrainWorldPos.y - uWaterLevel));
        float rSlope = 1.0 - clamp(normalize(vTerrainWorldNormal).y, 0.0, 1.0);
        // Wet beaches glisten; steep cliffs have varied stone roughness; frost has subtle crystal sheen
        roughnessFactor = mix(roughnessFactor, 0.22, wBand * 0.85);
        roughnessFactor = mix(roughnessFactor, 0.74, smoothstep(0.18, 0.48, rSlope));
        `,
      );
    }
  };
}

export interface PbrWaterShaderUniforms {
  uTime: { value: number };
  uWorldSpan: { value: number };
  uWaterLevel: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyTop: { value: THREE.Color };
  uSkyHorizon: { value: THREE.Color };
  uShallowColor: { value: THREE.Color };
  uDeepColor: { value: THREE.Color };
  uFoamColor: { value: THREE.Color };
  uFogColor: { value: THREE.Color };
  uFogDensity: { value: number };
  uHeightMap: { value: THREE.DataTexture };
  uOpacity: { value: number };
}

/**
 * Builds a custom Soft PBR Ocean ShaderMaterial with multi-wave Gerstner displacement,
 * analytical wave normals, Beer-Lambert coastal turquoise-to-sapphire depth absorption,
 * subsurface crest glow, crisp shoreline surf foam, and razor-sharp sun glitter.
 */
export function createUpgradedPbrWaterMaterial(
  uniforms: PbrWaterShaderUniforms,
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    toneMapped: true,
    uniforms: {
      uTime: uniforms.uTime,
      uWorldSpan: uniforms.uWorldSpan,
      uWaterLevel: uniforms.uWaterLevel,
      uSunDir: uniforms.uSunDir,
      uSunColor: uniforms.uSunColor,
      uSkyTop: uniforms.uSkyTop,
      uSkyHorizon: uniforms.uSkyHorizon,
      uShallowColor: uniforms.uShallowColor,
      uDeepColor: uniforms.uDeepColor,
      uFoamColor: uniforms.uFoamColor,
      uFogColor: uniforms.uFogColor,
      uFogDensity: uniforms.uFogDensity,
      uHeightMap: uniforms.uHeightMap,
      uOpacity: uniforms.uOpacity,
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWaterWorldPos;
      varying float vWaveH;
      varying float vViewDist;
      void main() {
        vec4 wBase = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wBase.x * 0.052 + wBase.z * 0.024 + uTime * 1.05);
        float w2 = cos(wBase.x * 0.036 - wBase.z * 0.058 + uTime * 0.82);
        float w3 = sin((wBase.x + wBase.z) * 0.095 - uTime * 1.42) * 0.42;
        float disp = (w1 + w2 * 0.8 + w3) * 0.14;
        vec3 pos = position;
        pos.y += disp;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWaterWorldPos = wp.xyz;
        vWaveH = disp;
        vec4 mv = viewMatrix * wp;
        vViewDist = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uWorldSpan;
      uniform float uWaterLevel;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform sampler2D uHeightMap;
      uniform float uOpacity;
      varying vec3 vWaterWorldPos;
      varying float vWaveH;
      varying float vViewDist;

      float wHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float wNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(wHash(i), wHash(i + vec2(1.0, 0.0)), u.x),
          mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float waterWaveH(vec2 p, float t) {
        float warp = (wNoise(p * 0.055 + vec2(t * 0.04, -t * 0.03)) - 0.5) * 3.6;
        float h = 0.0;
        h += sin(dot(p, vec2(0.11, 0.07)) + warp + t * 1.25) * 0.16;
        h += cos(dot(p, vec2(-0.08, 0.14)) - warp * 0.8 + t * 0.98) * 0.14;
        h += sin(dot(p, vec2(0.24, -0.17)) + t * 1.72) * 0.085;
        h += cos(dot(p, vec2(-0.31, -0.22)) - t * 2.15) * 0.05;
        h += (wNoise(p * 0.42 + vec2(t * 0.35, -t * 0.28)) - 0.5) * 0.11;
        // Fine capillary shimmer ripples for crisp PC-grade sunlight paths
        h += (wNoise(p * 1.15 + vec2(-t * 0.62, t * 0.48)) - 0.5) * 0.042;
        return h;
      }

      vec3 waterWaveNormalWorld(vec2 p, float t, float distFade) {
        float e = 0.30;
        float hC = waterWaveH(p, t);
        float hX = waterWaveH(p + vec2(e, 0.0), t);
        float hZ = waterWaveH(p + vec2(0.0, e), t);
        float strength = mix(0.24, 0.78, distFade);
        return normalize(vec3((hC - hX) * strength, 1.0, (hC - hZ) * strength));
      }

      float waterRefractCaustics(vec2 xz, float t) {
        vec2 a = xz * 0.18 + vec2(t * 0.24, -t * 0.17);
        vec2 b = xz * 0.23 + vec2(-t * 0.19, t * 0.26);
        float c1 = sin(a.x * 3.0 + sin(a.y * 2.5 + t)) * cos(a.y * 2.8 - t * 0.75);
        float c2 = sin(b.x * 2.6 - t * 0.85) * cos(b.y * 3.2 + cos(b.x * 2.2));
        return pow(clamp(1.0 - abs(c1 + c2) * 0.68, 0.0001, 1.0), 4.0);
      }

      void main() {
        vec2 hmUv = clamp(vWaterWorldPos.xz / uWorldSpan + 0.5, 0.0, 1.0);
        float hmByte = texture2D(uHeightMap, hmUv).r;
        float bedY = ${HEIGHTMAP_MIN_Y.toFixed(1)} + hmByte * ${(HEIGHTMAP_MAX_Y - HEIGHTMAP_MIN_Y).toFixed(1)};
        float waterDepth = max(0.0, uWaterLevel - bedY);

        // Beer-Lambert bathymetry: glowing reef shallows -> rich oceanic indigo-teal
        float shallowT = exp(-waterDepth * 0.24);
        vec3 baseSea = mix(uDeepColor, uShallowColor, shallowT);

        // Diffuse sun shading & subsurface wave-crest emerald glow
        float waveDetailFade = 1.0 - smoothstep(50.0, 290.0, vViewDist);
        vec3 wNorm = waterWaveNormalWorld(vWaterWorldPos.xz, uTime, waveDetailFade);
        vec3 viewDirW = normalize(cameraPosition - vWaterWorldPos);
        float ndotl = max(dot(wNorm, uSunDir), 0.0);
        float sssBase = max(0.0001, dot(viewDirW, -uSunDir + wNorm * 0.48));
        float sss = pow(sssBase, 3.0) * smoothstep(0.01, 0.25, sssBase) * smoothstep(-0.05, 0.25, vWaveH);
        baseSea *= (0.86 + 0.22 * ndotl);
        baseSea += uShallowColor * sss * 0.40;

        // Shimmering refracted seabed caustics visible through crystal-clear coastal shallows
        if (waterDepth < 6.0 && waveDetailFade > 0.02) {
          float caustVis = exp(-waterDepth * 0.34) * smoothstep(0.15, 0.9, waterDepth) * waveDetailFade;
          float cVal = waterRefractCaustics(vWaterWorldPos.xz + wNorm.xz * 1.4, uTime);
          baseSea += mix(uShallowColor, uFoamColor, 0.45) * cVal * caustVis * 0.42;
        }

        // Controlled Schlick Fresnel sky reflection + horizon bounce
        float ndotv = clamp(dot(wNorm, viewDirW), 0.0, 1.0);
        float fresnel = 0.035 + 0.965 * pow(max(0.0001, 1.0 - ndotv), 4.4);
        vec3 reflDir = reflect(-viewDirW, wNorm);
        vec3 skyRefl = mix(uSkyHorizon, uSkyTop, smoothstep(0.0, 0.45, max(reflDir.y, 0.0)));
        baseSea = mix(baseSea, skyRefl, fresnel * 0.40);

        // Dual-layer animated shoreline surf foam lace lapping around beaches
        float nearMask = 1.0 - smoothstep(230.0, 560.0, vViewDist);
        float shoreWaveNoise = wNoise(vWaterWorldPos.xz * 0.22 + vec2(uTime * 0.14, -uTime * 0.12));
        float shoreSurge = sin(waterDepth * 6.5 - uTime * 2.8 + shoreWaveNoise * 3.2);
        float shoreMask = (1.0 - smoothstep(0.08, 1.45, waterDepth));
        float foamLace = smoothstep(0.15, 0.72, shoreSurge * 0.5 + 0.5) * shoreMask;
        float outerSurf = (1.0 - smoothstep(0.0, 0.42, waterDepth)) * 0.9;
        float crestFoam = smoothstep(0.18, 0.32, vWaveH) * 0.26 * (1.0 - smoothstep(95.0, 270.0, vViewDist));
        float foam = clamp(foamLace * 0.78 + outerSurf + crestFoam, 0.0, 1.0) * nearMask;
        baseSea = mix(baseSea, uFoamColor, foam * 0.88);

        // Dual-stage razor-sharp diamond solar glitter sparkles across wavelets
        vec3 halfV = normalize(uSunDir + viewDirW);
        float halfDot = max(dot(wNorm, halfV), 0.0001);
        float specDiamond = pow(halfDot, 320.0) * smoothstep(0.15, 0.55, halfDot);
        float specCore = pow(halfDot, 140.0) * smoothstep(0.08, 0.45, halfDot);
        float broadGlint = pow(halfDot, 28.0) * 0.22 * smoothstep(0.02, 0.3, halfDot);
        baseSea += uSunColor * (specDiamond * 1.65 + specCore * 0.78 + broadGlint);

        // Atmospheric horizon fog with warm Mie glow toward sun
        float fogAmt = 1.0 - exp(-uFogDensity * uFogDensity * vViewDist * vViewDist);
        float sunViewAlign = max(0.0001, dot(-viewDirW, uSunDir));
        vec3 fogTarget = mix(uFogColor, mix(uFogColor, uSunColor, 0.28), pow(sunViewAlign, 3.0) * 0.55);
        baseSea = mix(baseSea, fogTarget, clamp(fogAmt, 0.0, 1.0));

        float depthOpacity = mix(0.62, 0.94, 1.0 - exp(-waterDepth * 0.25));
        float alpha = clamp(max(depthOpacity, foam * 0.92) * (uOpacity / 0.78), 0.32, 0.98);
        gl_FragColor = vec4(baseSea, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  mat.userData.shader = mat;
  return mat;
}

/**
 * Builds an upgraded Anime Cel Ocean ShaderMaterial with heightmap-driven shoreline surf bands,
 * stepped shallow-to-deep coastal bands, and sweeping stylized swell ribbons.
 */
export function createUpgradedCelWaterMaterial(
  celPal: CelPaletteSpec,
  uniforms: {
    uTime: { value: number };
    uOpacity: { value: number };
    uWorldSpan: { value: number };
    uWaterLevel: { value: number };
    uHeightMap: { value: THREE.DataTexture };
    uSunDir: { value: THREE.Vector3 };
  },
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: uniforms.uTime,
      uOpacity: uniforms.uOpacity,
      uWorldSpan: uniforms.uWorldSpan,
      uWaterLevel: uniforms.uWaterLevel,
      uHeightMap: uniforms.uHeightMap,
      uSunDir: uniforms.uSunDir,
      uDeepColor: { value: new THREE.Color(celPal.waterDeepColor) },
      uShallowColor: { value: new THREE.Color(celPal.waterShallowColor) },
      uFoamColor: { value: new THREE.Color(celPal.waterFoamColor) },
      uFogColor: { value: new THREE.Color(celPal.fogColor) },
      uFogDensity: { value: celPal.fogBaseDensity },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      varying float vViewDist;
      void main() {
        vec3 pos = position;
        float waveA = sin(pos.x * 0.075 + uTime * 1.1) * cos(pos.z * 0.065 + uTime * 0.85);
        float waveB = sin((pos.x - pos.z) * 0.052 - uTime * 0.72);
        float wave = (waveA + waveB * 0.7) * 0.14;
        pos.y += wave;
        vWave = wave;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vViewDist = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uWorldSpan;
      uniform float uWaterLevel;
      uniform sampler2D uHeightMap;
      uniform vec3 uSunDir;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFoamColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;
      varying float vWave;
      varying float vViewDist;

      void main() {
        vec2 hmUv = clamp(vWorldPos.xz / uWorldSpan + 0.5, 0.0, 1.0);
        float hmByte = texture2D(uHeightMap, hmUv).r;
        float bedY = ${HEIGHTMAP_MIN_Y.toFixed(1)} + hmByte * ${(HEIGHTMAP_MAX_Y - HEIGHTMAP_MIN_Y).toFixed(1)};
        float depth = max(0.0, uWaterLevel - bedY);

        // Stepped coastal reef vs open ocean bands
        float coastalShelf = 1.0 - smoothstep(3.6, 4.4, depth);
        float flowX = vWorldPos.x * 0.042 + vWorldPos.z * 0.022;
        float warp = sin(vWorldPos.z * 0.036 - uTime * 0.52) * 1.45 + cos(vWorldPos.x * 0.028 + uTime * 0.42) * 0.85;
        float swellCoord = flowX + warp - uTime * 0.46;
        float bandWave = sin(swellCoord * 1.65) + vWave * 2.2;
        float shallowStep = max(coastalShelf, smoothstep(0.12, 0.24, bandWave) * 0.65);
        vec3 col = mix(uDeepColor, uShallowColor, shallowStep);

        // Animated stepped shoreline surf rings around islands
        float nearMask = 1.0 - smoothstep(140.0, 320.0, vViewDist);
        float shoreWave = fract(depth * 0.62 - uTime * 0.45 + 0.15 * sin(vWorldPos.x * 0.25 + vWorldPos.z * 0.2));
        float shoreBand = (1.0 - smoothstep(2.1, 2.5, depth)) * smoothstep(0.64, 0.72, shoreWave);
        float innerFoam = 1.0 - smoothstep(0.48, 0.68, depth);
        col = mix(col, uFoamColor, max(innerFoam, shoreBand * 0.82));

        // Sweeping stylized vector foam ribbons along wave crests (smooth curved ends, no rectangular cutoffs)
        float crestWave = sin(swellCoord * 2.6 + 0.45 * sin(vWorldPos.x * 0.075 + uTime * 0.55));
        float ribbonLine = smoothstep(0.84, 0.90, crestWave);
        float ribbonBreak = smoothstep(0.15, 0.45, sin(vWorldPos.x * 0.068 - vWorldPos.z * 0.052 + uTime * 0.68));
        col = mix(col, uFoamColor, ribbonLine * ribbonBreak * 0.68 * nearMask);

        // Clean anime ink hairline along crest & shore edge
        float inkEdge = smoothstep(0.76, 0.82, crestWave) * (1.0 - smoothstep(0.82, 0.86, crestWave));
        col = mix(col, vec3(0.067, 0.082, 0.133), inkEdge * ribbonBreak * 0.22 * nearMask);

        float fogAmt = 1.0 - exp(-uFogDensity * uFogDensity * vViewDist * vViewDist);
        col = mix(col, uFogColor, clamp(fogAmt, 0.0, 1.0));
        float alpha = mix(uOpacity * 0.72, uOpacity, smoothstep(0.8, 4.5, depth));
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  mat.userData.shader = mat;
  return mat;
}

/**
 * Enhances Soft PBR clouds with backlit Mie sun rim scattering, warm golden sunlit crowns,
 * and cool lavender-indigo atmospheric undersides.
 */
export function enhancePbrCloudMaterial(
  mat: THREE.MeshStandardMaterial,
  sunDir: THREE.Vector3,
  skyHorizonColor: number,
  sunColor: number,
): void {
  const horizonCol = new THREE.Color(skyHorizonColor);
  const sCol = new THREE.Color(sunColor);
  mat.depthWrite = false;
  mat.customProgramCacheKey = () => 'pc-cloud-pbr-v3';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = { value: sunDir.clone().normalize() };
    shader.uniforms.uShadowTint = { value: horizonCol.clone().multiplyScalar(0.84) };
    shader.uniforms.uSunCol = { value: sCol };
    mat.userData.shader = shader;

    shader.vertexShader =
      `
      varying vec3 vCloudWorldPos;
      varying vec3 vCloudWorldNormal;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      vec4 cwPos = vec4(transformed, 1.0);
      vec3 cwNorm = objectNormal;
      #ifdef USE_INSTANCING
        cwPos = instanceMatrix * cwPos;
        cwNorm = mat3(instanceMatrix) * cwNorm;
      #endif
      cwPos = modelMatrix * cwPos;
      vCloudWorldPos = cwPos.xyz;
      vCloudWorldNormal = normalize(mat3(modelMatrix) * cwNorm);
      #include <project_vertex>
      `,
    );

    shader.fragmentShader =
      `
      uniform vec3 uSunDir;
      uniform vec3 uShadowTint;
      uniform vec3 uSunCol;
      varying vec3 vCloudWorldPos;
      varying vec3 vCloudWorldNormal;
      float cloudHash(vec3 p) {
        return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
      }
      float cloudNoise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n000 = cloudHash(i);
        float n100 = cloudHash(i + vec3(1.0, 0.0, 0.0));
        float n010 = cloudHash(i + vec3(0.0, 1.0, 0.0));
        float n110 = cloudHash(i + vec3(1.0, 1.0, 0.0));
        float n001 = cloudHash(i + vec3(0.0, 0.0, 1.0));
        float n101 = cloudHash(i + vec3(1.0, 0.0, 1.0));
        float n011 = cloudHash(i + vec3(0.0, 1.0, 1.0));
        float n111 = cloudHash(i + vec3(1.0, 1.0, 1.0));
        float nx00 = mix(n000, n100, f.x);
        float nx10 = mix(n010, n110, f.x);
        float nx01 = mix(n001, n101, f.x);
        float nx11 = mix(n011, n111, f.x);
        return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
      }
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      float camDist = length(cameraPosition - vCloudWorldPos);
      if (camDist < 7.0) discard;
      float nearFade = smoothstep(7.0, 21.0, camDist);
      vec3 cN = length(vCloudWorldNormal) > 0.0001 ? normalize(vCloudWorldNormal) : vec3(0.0, 1.0, 0.0);
      vec3 cView = normalize(cameraPosition - vCloudWorldPos);
      float billow = cloudNoise3(vCloudWorldPos * 0.14) * 0.65 + cloudNoise3(vCloudWorldPos * 0.32) * 0.35;
      float ndotvC = clamp(dot(cN, cView), 0.0, 1.0);
      // Soft painted cumulus wisps at grazing edges
      float softEdge = smoothstep(0.04, 0.44, ndotvC + (billow - 0.45) * 0.36);
      diffuseColor.a *= nearFade * mix(0.52, 1.0, softEdge);
      float topLight = smoothstep(-0.42, 0.72, dot(cN, normalize(uSunDir + vec3(0.0, 0.75, 0.0))) + (billow - 0.5) * 0.24);
      vec3 coolBottom = mix(uShadowTint, vec3(0.88, 0.93, 1.0), 0.76);
      vec3 warmCrown = mix(diffuseColor.rgb, uSunCol * 1.08, 0.26);
      diffuseColor.rgb = mix(coolBottom, warmCrown, topLight);
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      // Multi-scatter atmospheric sky bounce keeps cloud undersides luminous pastel instead of muddy grey
      vec3 cN2 = length(vCloudWorldNormal) > 0.0001 ? normalize(vCloudWorldNormal) : vec3(0.0, 1.0, 0.0);
      vec3 cView2 = normalize(cameraPosition - vCloudWorldPos);
      float ndotv2 = clamp(dot(cN2, cView2), 0.0, 1.0);
      float topMask2 = smoothstep(-0.35, 0.65, cN2.y);
      float viewSun2 = max(0.0001, dot(-cView2, uSunDir));
      float sunAlign2 = pow(viewSun2, 3.4) * smoothstep(0.01, 0.25, viewSun2);
      float rim2 = pow(max(0.0001, 1.0 - ndotv2), 2.0);
      vec3 softBounce = mix(mix(uShadowTint, vec3(0.82, 0.89, 0.99), 0.72), vec3(0.98, 0.99, 1.0), topMask2);
      totalEmissiveRadiance += softBounce * 0.34 + uSunCol * (sunAlign2 * 0.24 + rim2 * sunAlign2 * 0.42 + topMask2 * 0.12);
      `,
    );
  };
}

// ============================================================================
// AAA MATERIAL ENHANCERS (Foliage, Crystals, Iridescent Spirit, GT Paint,
// Wet-Sheen Highway, Energy Barriers, Plasma Exhaust & Volumetric Sunbeams)
// ============================================================================

/**
 * Enhances tree canopy materials with Zelda: BotW / Genshin stylized painterly dappled leaves,
 * sunlit subsurface leaf translucency glow, soft crown rim lighting, and gentle vertex wind sway.
 */
export function enhanceFoliageMaterial(
  mat: THREE.MeshStandardMaterial | THREE.MeshToonMaterial,
  sunDir: THREE.Vector3,
  uTime: { value: number },
  options: {
    warmTintHex: number;
    shadowTintHex: number;
    subsurfaceHex: number;
    swayAmp?: number;
  },
): void {
  const isToon = mat instanceof THREE.MeshToonMaterial;
  const warmCol = new THREE.Color(options.warmTintHex);
  const shadowCol = new THREE.Color(options.shadowTintHex);
  const sssCol = new THREE.Color(options.subsurfaceHex);
  const swayAmp = options.swayAmp ?? 0.13;
  mat.customProgramCacheKey = () =>
    `pc-foliage-${isToon ? 'toon' : 'pbr'}-${options.warmTintHex}-${options.subsurfaceHex}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uSunDir = { value: sunDir.clone().normalize() };
    shader.uniforms.uWarmTint = { value: warmCol };
    shader.uniforms.uShadowTint = { value: shadowCol };
    shader.uniforms.uSssCol = { value: sssCol };
    shader.uniforms.uSwayAmp = { value: swayAmp };
    mat.userData.shader = shader;

    shader.vertexShader =
      `
      uniform float uTime;
      uniform float uSwayAmp;
      varying vec3 vFolWorldPos;
      varying vec3 vFolWorldNormal;
      varying vec3 vFolLocalPos;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vFolLocalPos = position;
      vec4 fWorldBase = modelMatrix * vec4(transformed, 1.0);
      float breeze = sin(uTime * 1.65 + fWorldBase.x * 0.22 + fWorldBase.z * 0.19 + position.y * 0.65);
      float flutter = cos(uTime * 2.9 + fWorldBase.x * 0.45 - fWorldBase.z * 0.38);
      float flexMask = smoothstep(-0.6, 1.4, position.y);
      transformed.x += (breeze * 0.72 + flutter * 0.28) * uSwayAmp * flexMask;
      transformed.z += (cos(uTime * 1.38 + fWorldBase.z * 0.21) * 0.7 + flutter * 0.3) * uSwayAmp * 0.8 * flexMask;
      `,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      vec4 fWp = modelMatrix * vec4(transformed, 1.0);
      vFolWorldPos = fWp.xyz;
      // Blend true normal with outward spherized canopy normal for plush painterly shading
      vec3 sphereN = normalize(position + vec3(0.0, 0.55, 0.0));
      vec3 blendedN = normalize(mix(objectNormal, sphereN, 0.52));
      vFolWorldNormal = normalize(mat3(modelMatrix) * blendedN);
      #include <project_vertex>
      `,
    );

    shader.fragmentShader =
      `
      uniform vec3 uSunDir;
      uniform vec3 uWarmTint;
      uniform vec3 uShadowTint;
      uniform vec3 uSssCol;
      varying vec3 vFolWorldPos;
      varying vec3 vFolWorldNormal;
      varying vec3 vFolLocalPos;
      float folHash(vec3 p) {
        return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
      }
      float folNoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = mix(folHash(i), folHash(i + vec3(1.0, 0.0, 0.0)), f.x);
        float b = mix(folHash(i + vec3(0.0, 1.0, 0.0)), folHash(i + vec3(1.0, 1.0, 0.0)), f.x);
        float c = mix(folHash(i + vec3(0.0, 0.0, 1.0)), folHash(i + vec3(1.0, 0.0, 1.0)), f.x);
        float d = mix(folHash(i + vec3(0.0, 1.0, 1.0)), folHash(i + vec3(1.0, 1.0, 1.0)), f.x);
        return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
      }
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      vec3 fN = length(vFolWorldNormal) > 0.0001 ? normalize(vFolWorldNormal) : vec3(0.0, 1.0, 0.0);
      vec3 fV = normalize(cameraPosition - vFolWorldPos);
      // Multi-scale painterly leaf cluster dappling
      float clusterA = folNoise(vFolWorldPos * 1.15);
      float clusterB = folNoise(vFolWorldPos * 2.85 + vec3(3.1, 1.7, 5.4));
      float dapple = clusterA * 0.62 + clusterB * 0.38;
      float sunWrap = clamp(dot(fN, uSunDir) * 0.5 + 0.5, 0.0, 1.0);
      float crownLift = smoothstep(-0.35, 0.75, fN.y + (dapple - 0.5) * 0.42);
      vec3 canopyCol = mix(uShadowTint, diffuseColor.rgb, 0.32 + crownLift * 0.68);
      canopyCol = mix(canopyCol, uWarmTint, smoothstep(0.42, 0.88, sunWrap * 0.68 + dapple * 0.45) * 0.55);
      // Backlit sunlit subsurface translucency through petals & leaves
      float backLight = pow(max(0.0001, dot(fV, -uSunDir + fN * 0.35)), 3.2);
      float rimEdge = pow(max(0.0001, 1.0 - max(0.0, dot(fN, fV))), 2.6);
      canopyCol += uSssCol * (backLight * 0.42 + rimEdge * (0.14 + sunWrap * 0.22) * (0.65 + clusterB * 0.35));
      diffuseColor.rgb = canopyCol;
      `,
    );
  };
}

/**
 * Enhances crystalline ice arches, glacial shard clusters, sentinel gems, and spirit antlers with
 * Fresnel glass rim glow, internal luminous caustic veins, and sparkling facet glints.
 */
export function enhanceCrystalMaterial(
  mat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial,
  sunDir: THREE.Vector3,
  uTime: { value: number },
  innerGlowHex: number,
  rimHex: number,
): void {
  const innerCol = new THREE.Color(innerGlowHex);
  const rimCol = new THREE.Color(rimHex);
  mat.customProgramCacheKey = () => `pc-crystal-${innerGlowHex}-${rimHex}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uSunDir = { value: sunDir.clone().normalize() };
    shader.uniforms.uInnerGlow = { value: innerCol };
    shader.uniforms.uRimCol = { value: rimCol };
    mat.userData.shader = shader;

    shader.vertexShader =
      `
      varying vec3 vCrysWorldPos;
      varying vec3 vCrysWorldNormal;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      vec4 crWp = vec4(transformed, 1.0);
      vec3 crNorm = objectNormal;
      #ifdef USE_INSTANCING
        crWp = instanceMatrix * crWp;
        crNorm = mat3(instanceMatrix) * crNorm;
      #endif
      crWp = modelMatrix * crWp;
      vCrysWorldPos = crWp.xyz;
      vCrysWorldNormal = normalize(mat3(modelMatrix) * crNorm);
      #include <project_vertex>
      `,
    );

    shader.fragmentShader =
      `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uInnerGlow;
      uniform vec3 uRimCol;
      varying vec3 vCrysWorldPos;
      varying vec3 vCrysWorldNormal;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      vec3 crN = length(vCrysWorldNormal) > 0.0001 ? normalize(vCrysWorldNormal) : vec3(0.0, 1.0, 0.0);
      vec3 crV = normalize(cameraPosition - vCrysWorldPos);
      float crFresnel = pow(max(0.0001, 1.0 - max(0.0, dot(crN, crV))), 2.6);
      float vein = 0.5 + 0.5 * sin(vCrysWorldPos.y * 1.45 - uTime * 1.6 + sin(vCrysWorldPos.x * 0.9 + vCrysWorldPos.z * 0.9));
      float innerDepth = pow(max(0.0001, max(0.0, dot(crN, crV))), 1.4) * (0.45 + 0.55 * vein);
      vec3 crH = normalize(uSunDir + crV);
      float facetGlint = pow(max(0.0001, dot(crN, crH)), 64.0);
      totalEmissiveRadiance += uRimCol * crFresnel * 0.58 + uInnerGlow * innerDepth * 0.28 + vec3(1.0) * facetGlint * 0.52;
      `,
    );
  };
}

/**
 * Enhances the Spirit Creature with pearlescent thin-film sakura-to-opal iridescence,
 * warm sunlit wing-edge subsurface translucency, and subtle flowing spirit energy ripples.
 */
export function enhanceSpiritPearlMaterial(
  mat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial,
  sunDir: THREE.Vector3,
  uTime: { value: number },
  options: {
    iridescenceA: number;
    iridescenceB: number;
    subsurfaceHex: number;
    isWing?: boolean;
  },
): void {
  const colA = new THREE.Color(options.iridescenceA);
  const colB = new THREE.Color(options.iridescenceB);
  const sssCol = new THREE.Color(options.subsurfaceHex);
  const isWing = options.isWing ? 1.0 : 0.0;
  mat.customProgramCacheKey = () =>
    `pc-spirit-stylized-pbr-v2-${options.iridescenceA}-${options.iridescenceB}-${isWing}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uSunDir = { value: sunDir.clone().normalize() };
    shader.uniforms.uIridA = { value: colA };
    shader.uniforms.uIridB = { value: colB };
    shader.uniforms.uSssCol = { value: sssCol };
    shader.uniforms.uIsWing = { value: isWing };
    mat.userData.shader = shader;

    shader.vertexShader =
      `
      uniform float uTime;
      uniform float uIsWing;
      varying vec3 vSpWorldPos;
      varying vec3 vSpWorldNormal;
      varying vec3 vSpLocalPos;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vSpLocalPos = position;
      if (uIsWing > 0.5) {
        // Graceful silk feather aero ripple along outer wing trailing edge
        float spanT = clamp(abs(position.x) * 0.45, 0.0, 1.0);
        float trailT = clamp(position.z * 0.9, 0.0, 1.0);
        transformed.y += sin(uTime * 9.5 - abs(position.x) * 3.8 + position.z * 2.4) * 0.024 * spanT * (0.35 + trailT);
      }
      `,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      vec4 spWp = modelMatrix * vec4(transformed, 1.0);
      vSpWorldPos = spWp.xyz;
      vSpWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
      #include <project_vertex>
      `,
    );

    shader.fragmentShader =
      `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uIridA;
      uniform vec3 uIridB;
      uniform vec3 uSssCol;
      uniform float uIsWing;
      varying vec3 vSpWorldPos;
      varying vec3 vSpWorldNormal;
      varying vec3 vSpLocalPos;
      ` + shader.fragmentShader;

    // Stylized watercolor wingtip sapphire-to-sakura gradient on wing feathers
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      if (uIsWing > 0.5) {
        float wingSpan = smoothstep(0.32, 0.96, abs(vSpLocalPos.x));
        float wingTrail = smoothstep(0.18, 0.44, vSpLocalPos.z);
        vec3 wingTipCol = mix(vec3(0.45, 0.80, 1.0), vec3(1.0, 0.56, 0.78), wingTrail);
        diffuseColor.rgb = mix(diffuseColor.rgb, wingTipCol, wingSpan * 0.48);
      }
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      vec3 spN = length(vSpWorldNormal) > 0.0001 ? normalize(vSpWorldNormal) : vec3(0.0, 1.0, 0.0);
      vec3 spV = normalize(cameraPosition - vSpWorldPos);
      float ndotvS = clamp(dot(spN, spV), 0.0, 1.0);
      float spFresnel = pow(max(0.0001, 1.0 - ndotvS), 2.5);
      // Crisp stylized anime-PBR rim band
      float stylizedRim = smoothstep(0.34, 0.72, spFresnel);
      float phaseShift = 0.5 + 0.5 * sin(ndotvS * 6.5 + vSpLocalPos.z * 2.2 - uTime * 2.2);
      vec3 opalTint = mix(uIridA, uIridB, phaseShift);
      // Warm backlit silk translucency on wing membranes
      float backGlow = pow(max(0.0001, dot(spV, -uSunDir + spN * 0.4)), 2.4);
      float flowVeins = smoothstep(0.56, 0.94, 0.5 + 0.5 * sin(vSpLocalPos.x * 5.2 - uTime * 3.8 + vSpLocalPos.z * 3.0));
      totalEmissiveRadiance += opalTint * (spFresnel * 0.28 + stylizedRim * 0.36)
        + uSssCol * backGlow * (0.18 + uIsWing * 0.28)
        + uIridB * flowVeins * 0.12 * uIsWing;
      `,
    );

    // Stylized soft-stepped PBR shading lift + cool luminous periwinkle shadow harmony
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      {
        vec3 spN2 = length(vSpWorldNormal) > 0.0001 ? normalize(vSpWorldNormal) : vec3(0.0, 1.0, 0.0);
        float sunWrap = dot(spN2, normalize(uSunDir)) * 0.5 + 0.5;
        float celBand = mix(sunWrap, smoothstep(0.28, 0.66, sunWrap), 0.58);
        float shadowAmt = 1.0 - celBand;
        vec3 stylizedShadow = outgoingLight * vec3(0.76, 0.84, 1.14) + diffuseColor.rgb * vec3(0.05, 0.07, 0.16);
        vec3 sunlitLift = outgoingLight * vec3(1.06, 1.05, 1.02);
        outgoingLight = mix(sunlitLift, stylizedShadow, shadowAmt * 0.46);
      }
      #include <opaque_fragment>
      `,
    );
  };
}

/**
 * Enhances Player & AI Spirit Kart painted hulls with AAA clearcoat metallic-flake shimmer
 * and crisp sky/sun grazing Fresnel reflections.
 */
export function enhanceAutomotivePaintMaterial(
  mat: THREE.MeshPhysicalMaterial,
  sunDir: THREE.Vector3,
  flakeTintHex: number,
  rimHex: number,
): void {
  const flakeCol = new THREE.Color(flakeTintHex);
  const rimCol = new THREE.Color(rimHex);
  mat.customProgramCacheKey = () => `pc-gt-paint-${flakeTintHex}-${rimHex}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = { value: sunDir.clone().normalize() };
    shader.uniforms.uFlakeTint = { value: flakeCol };
    shader.uniforms.uRimCol = { value: rimCol };
    mat.userData.shader = shader;

    shader.vertexShader =
      `
      varying vec3 vCarWorldPos;
      varying vec3 vCarWorldNormal;
      varying vec3 vCarLocalPos;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      vec4 carWp = modelMatrix * vec4(transformed, 1.0);
      vCarWorldPos = carWp.xyz;
      vCarWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
      vCarLocalPos = position;
      #include <project_vertex>
      `,
    );

    shader.fragmentShader =
      `
      uniform vec3 uSunDir;
      uniform vec3 uFlakeTint;
      uniform vec3 uRimCol;
      varying vec3 vCarWorldPos;
      varying vec3 vCarWorldNormal;
      varying vec3 vCarLocalPos;
      float carHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      vec3 cN = length(vCarWorldNormal) > 0.0001 ? normalize(vCarWorldNormal) : vec3(0.0, 1.0, 0.0);
      vec3 cV = normalize(cameraPosition - vCarWorldPos);
      vec3 cH = normalize(uSunDir + cV);
      float cFres = pow(max(0.0001, 1.0 - max(0.0, dot(cN, cV))), 3.4);
      float specBand = pow(max(0.0001, dot(cN, cH)), 42.0);
      // Micro metallic paint flake sparkle inside specular cone
      float flake = smoothstep(0.72, 0.98, carHash(floor(vCarLocalPos.xz * 82.0 + vCarLocalPos.y * 45.0)));
      float skyBounce = smoothstep(0.05, 0.85, cN.y);
      totalEmissiveRadiance += uRimCol * cFres * (0.28 + skyBounce * 0.16) + uFlakeTint * specBand * (0.24 + flake * 0.52);
      `,
    );
  };
}

/**
 * Enhances the 3D Sky-Highway Viaduct asphalt with wet-sheen grazing sky reflections,
 * subtle mineral asphalt micro-glint, and animated forward-flowing turquoise energy chevrons on Boost Strips.
 */
export function enhanceRoadHighwayMaterial(
  mat: THREE.MeshStandardMaterial,
  sunDir: THREE.Vector3,
  uTime: { value: number },
): void {
  mat.customProgramCacheKey = () => 'pc-sky-highway-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uSunDir = { value: sunDir.clone().normalize() };
    mat.userData.shader = shader;

    shader.vertexShader =
      `
      varying vec3 vRoadWorldPos;
      varying vec3 vRoadWorldNormal;
      varying vec2 vRoadUv;
      varying vec3 vRoadVCol;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      vec4 rWp = modelMatrix * vec4(transformed, 1.0);
      vRoadWorldPos = rWp.xyz;
      vRoadWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
      vRoadUv = uv;
      #ifdef USE_COLOR
        vRoadVCol = color.rgb;
      #else
        vRoadVCol = vec3(1.0);
      #endif
      #include <project_vertex>
      `,
    );

    shader.fragmentShader =
      `
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vRoadWorldPos;
      varying vec3 vRoadWorldNormal;
      varying vec2 vRoadUv;
      varying vec3 vRoadVCol;
      float roadHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      vec3 rN = length(vRoadWorldNormal) > 0.0001 ? normalize(vRoadWorldNormal) : vec3(0.0, 1.0, 0.0);
      vec3 rV = normalize(cameraPosition - vRoadWorldPos);
      float topMask = smoothstep(0.65, 0.92, rN.y);
      // Silky grazing sky wet-sheen & pinpoint high-frequency quartz micro-glints (zero blocky squares!)
      float rFres = pow(max(0.0001, 1.0 - max(0.0, dot(rN, rV))), 3.4) * topMask;
      vec2 qCoord = vRoadWorldPos.xz * 26.0 + rV.xz * 3.5;
      vec2 qId = floor(qCoord);
      vec2 qF = fract(qCoord) - 0.5;
      float qRnd = roadHash(qId);
      float quartz = smoothstep(0.24, 0.04, length(qF)) * smoothstep(0.88, 0.985, qRnd);
      vec3 rH = normalize(uSunDir + rV);
      float roadSunGlint = pow(max(0.0001, dot(rN, rH)), 22.0);
      totalEmissiveRadiance +=
        vec3(0.62, 0.84, 1.0) * rFres * 0.28 +
        vec3(0.96, 0.98, 1.0) * (quartz * (0.28 + roadSunGlint * 0.85) + roadSunGlint * 0.08) * topMask;

      // Detect turquoise Boost Strip segments from vertex color & animate forward-flowing chevron pulses!
      float boostMask = smoothstep(0.28, 0.52, vRoadVCol.g - vRoadVCol.r) * topMask;
      if (boostMask > 0.01) {
        float laneU = abs(vRoadUv.x - 0.5) * 2.0;
        float chevronPhase = fract(vRoadUv.y * 1.85 - uTime * 2.6 + laneU * 0.55);
        float chevronBand = smoothstep(0.08, 0.22, chevronPhase) * (1.0 - smoothstep(0.36, 0.52, chevronPhase));
        float edgeGlow = smoothstep(0.65, 0.92, laneU);
        totalEmissiveRadiance += vec3(0.16, 0.96, 0.86) * (0.28 + chevronBand * 0.92 + edgeGlow * 0.35) * boostMask;
      }
      `,
    );
  };
}

/**
 * Enhances the No-Fall Side Guardrail Safety Barriers into sleek luminous energy-glass side rails
 * with animated forward-flowing chevron light seams.
 */
export function enhanceEnergyBarrierMaterial(
  mat: THREE.MeshStandardMaterial,
  uTime: { value: number },
): void {
  mat.customProgramCacheKey = () => 'pc-energy-barrier-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    mat.userData.shader = shader;

    shader.vertexShader =
      `
      varying vec3 vBarWorldPos;
      varying vec3 vBarWorldNormal;
      varying vec3 vBarVCol;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      vec4 bWp = modelMatrix * vec4(transformed, 1.0);
      vBarWorldPos = bWp.xyz;
      vBarWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
      #ifdef USE_COLOR
        vBarVCol = color.rgb;
      #else
        vBarVCol = vec3(0.5);
      #endif
      #include <project_vertex>
      `,
    );

    shader.fragmentShader =
      `
      uniform float uTime;
      varying vec3 vBarWorldPos;
      varying vec3 vBarWorldNormal;
      varying vec3 vBarVCol;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      vec3 bN = length(vBarWorldNormal) > 0.0001 ? normalize(vBarWorldNormal) : vec3(0.0, 1.0, 0.0);
      vec3 bV = normalize(cameraPosition - vBarWorldPos);
      float bFres = pow(max(0.0001, 1.0 - max(0.0, dot(bN, bV))), 2.2);
      float topRailMask = smoothstep(0.65, 0.9, vBarVCol.g);
      float scanPulse = 0.5 + 0.5 * sin((vBarWorldPos.x + vBarWorldPos.z) * 0.42 - uTime * 4.5);
      float holoGrid = smoothstep(0.84, 0.96, sin(vBarWorldPos.y * 12.0 + scanPulse * 1.4));
      totalEmissiveRadiance += vBarVCol * (topRailMask * (0.42 + scanPulse * 0.28) + bFres * 0.34 + holoGrid * 0.22);
      `,
    );
  };
}

/**
 * AAA Volumetric Supersonic Mach-Diamond Plasma Afterburner ShaderMaterial.
 * Features standing Mach compression shock diamonds, multi-octave turbulent flame
 * breakup, incandescent combustion throat -> saturated plasma mantle -> ionized tail
 * dissipation, radial pressure-wave vertex breathing, and HDR bloom core punch.
 */
export function createPlasmaAfterburnerMaterial(
  outerHex = 0x42f5dc,
  coreHex = 0xffffff,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uOuterColor: { value: new THREE.Color(outerHex) },
      uCoreColor: { value: new THREE.Color(coreHex) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying float vFresnel;
      varying float vAxial;
      void main() {
        vUv = uv;
        vec3 pos = position;
        // Local +Z extends from nozzle throat (z ~ 0) toward flame tail (z > 0)
        float tailT = clamp(pos.z * 0.72, 0.0, 1.0);
        vAxial = tailT;
        float energy = clamp(uIntensity, 0.25, 2.0);
        // High-frequency supersonic radial pressure breathing + aerodynamic whip along tail
        float radialPulse = 1.0 + sin(pos.z * 16.0 - uTime * 46.0) * 0.075 * (1.0 - tailT * 0.45) * min(1.3, energy);
        pos.x *= radialPulse;
        pos.y *= radialPulse;
        float flutterAmp = 0.036 * tailT * tailT * min(1.4, energy);
        pos.x += sin(uTime * 42.0 - pos.z * 13.5) * flutterAmp;
        pos.y += cos(uTime * 37.0 - pos.z * 11.2) * flutterAmp * 0.85;
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vec3 vNorm = normalize(normalMatrix * normal);
        vec3 vDir = normalize(-mvPos.xyz);
        vFresnel = abs(dot(vNorm, vDir));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uOuterColor;
      uniform vec3 uCoreColor;
      varying vec2 vUv;
      varying float vFresnel;
      varying float vAxial;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      void main() {
        if (uIntensity <= 0.01) discard;
        // Distance along flame: 0 at nozzle throat -> 1 at tip
        float t = clamp(vAxial, 0.0, 1.0);
        float throatSoft = smoothstep(0.0, 0.09, t);
        float tailTaper = pow(max(0.0001, 1.0 - t), 1.28);

        // Multi-octave turbulent supersonic plasma flow
        float angleCoord = vUv.x * 6.2831853;
        vec2 flowUv1 = vec2(sin(angleCoord) * 1.4 + cos(angleCoord) * 1.4, t * 5.8 - uTime * 9.5);
        vec2 flowUv2 = vec2(cos(angleCoord * 2.0) * 1.6, t * 11.5 - uTime * 15.5);
        float n1 = vnoise(flowUv1 * 2.2);
        float n2 = vnoise(flowUv2 * 3.1);
        float turb = n1 * 0.62 + n2 * 0.38;

        // Fiery plasma lick erosion at the tail so geometry never reads as a hard cone
        float erodeMask = smoothstep(0.18 + t * 0.52, 0.88, turb + (1.0 - t) * 0.65);

        // Standing Mach shock diamonds pulsing right down the supersonic centerline!
        float machWave = max(0.0, cos(t * 24.0 - uTime * 34.0));
        float shockDiamonds = pow(machWave, 5.5) * smoothstep(0.04, 0.16, t) * smoothstep(0.88, 0.20, t);

        // Cylindrical Fresnel soft edge & white-hot incandescent core
        float softEdge = pow(max(0.0001, vFresnel), 0.92);
        float hotCore = pow(max(0.0001, vFresnel), 2.15) * smoothstep(0.82, 0.04, t);
        float throatFlash = smoothstep(0.26, 0.0, t) * pow(max(0.0001, vFresnel), 1.35);

        // 3-tier thermal color ramp: ionized deep halo -> vibrant nitro plasma -> white-hot core
        vec3 deepHalo = uOuterColor * vec3(0.72, 0.86, 1.18);
        vec3 col = mix(deepHalo, uOuterColor, smoothstep(0.12, 0.72, softEdge + turb * 0.25));
        float coreBlend = clamp(hotCore * 1.05 + shockDiamonds * 0.95 + throatFlash * 0.9, 0.0, 1.0);
        col = mix(col, uCoreColor, coreBlend);

        float intensityBoost = clamp(uIntensity, 0.0, 1.85);
        float alpha = throatSoft * tailTaper * erodeMask * softEdge * (0.76 + 0.34 * turb + shockDiamonds * 0.45) * min(1.0, intensityBoost);
        if (alpha < 0.012) discard;

        // HDR luminance boost on core & Mach shock diamonds for silky UnrealBloom halos
        float hdrGain = 1.15 + coreBlend * 0.95 + shockDiamonds * 0.65;
        gl_FragColor = vec4(col * hdrGain, min(0.96, alpha));
      }
    `,
  });
}

/**
 * Custom GLSL Supersonic Exhaust Shock-Ring ShaderMaterial for pulsing nitro pressure rings.
 */
export function createPlasmaShockRingMaterial(colorHex = 0x3ef7dc): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vRim;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vec3 v = normalize(-mvPos.xyz);
        vRim = abs(dot(n, v));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vRim;
      void main() {
        if (uOpacity <= 0.01) discard;
        float notch = 0.68 + 0.32 * sin(vUv.x * 37.699 + uTime * 18.0);
        float core = pow(max(0.0001, vRim), 1.35);
        vec3 col = mix(uColor, vec3(1.0, 0.98, 0.94), core * 0.78);
        float alpha = core * notch * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * (1.25 + core * 0.65), min(0.95, alpha));
      }
    `,
  });
}

export interface VolumetricSunbeamsResult {
  group: THREE.Group;
  underwaterGroup: THREE.Group;
  timeUniform: { value: number };
  underwaterOpacityUniform: { value: number };
}

/**
 * Builds soft volumetric diagonal Sun God-Ray light shafts over the sanctuary islands
 * PLUS shimmering underwater caustic god-ray curtains beneath WATER_LEVEL.
 */
export function createVolumetricSunbeamGroup(
  islands: ReadonlyArray<IslandSpec>,
  sunDir: THREE.Vector3,
  theme: WorldThemeSpec,
  isCel: boolean,
): VolumetricSunbeamsResult {
  const group = new THREE.Group();
  const underwaterGroup = new THREE.Group();
  const timeUniform = { value: 0 };
  const underwaterOpacityUniform = { value: 0 };

  const sunCol = new THREE.Color(theme.sunColor);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: timeUniform,
      uColor: { value: sunCol },
      uOpacity: { value: isCel ? 0.075 : 0.115 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vViewAlign;
      varying float vDist;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec3 wn = normalize(mat3(modelMatrix) * normal);
        vec3 vd = normalize(cameraPosition - wp.xyz);
        vViewAlign = abs(dot(wn, vd));
        vDist = length(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vViewAlign;
      varying float vDist;
      void main() {
        // Soft horizontal & vertical feathering so beam edges are completely invisible
        float horiz = sin(vUv.x * 3.14159265);
        float vert = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.14, vUv.y);
        float rays = 0.58 + 0.42 * sin(vUv.x * 16.0 + uTime * 0.25) * cos(vUv.x * 9.0 - uTime * 0.18);
        float nearFade = smoothstep(18.0, 52.0, vDist);
        float farFade = 1.0 - smoothstep(260.0, 560.0, vDist);
        float edgeSoft = smoothstep(0.12, 0.65, vViewAlign);
        float alpha = horiz * horiz * vert * rays * nearFade * farFade * edgeSoft * uOpacity;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  // Orient shaft curtains parallel to sun rays descending toward the sanctuary
  const shaftQuat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    sunDir.clone().normalize(),
  );
  const beamGeo = new THREE.PlaneGeometry(34, 118);

  const count = Math.min(7, islands.length);
  for (let i = 0; i < count; i++) {
    const isl = islands[i];
    const pivot = new THREE.Group();
    pivot.position.set(isl.x + sunDir.x * 18, 42, isl.z + sunDir.z * 18);
    pivot.quaternion.copy(shaftQuat);
    // Crossed twin planes so god-rays stay volumetric from every camera angle
    for (let p = 0; p < 2; p++) {
      const mesh = new THREE.Mesh(beamGeo, beamMat);
      mesh.rotation.y = p * (Math.PI * 0.5) + i * 0.4;
      mesh.renderOrder = 3;
      pivot.add(mesh);
    }
    group.add(pivot);
  }

  // Underwater caustic light-shaft curtains descending below WATER_LEVEL (y = 0..-20)
  const uwColor = new THREE.Color(theme.isMeadowNature ? 0x5ff5e0 : 0x72ecff);
  const uwMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: timeUniform,
      uColor: { value: uwColor },
      uOpacity: underwaterOpacityUniform,
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vViewAlign;
      varying float vDist;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec3 wn = normalize(mat3(modelMatrix) * normal);
        vec3 vd = normalize(cameraPosition - wp.xyz);
        vViewAlign = abs(dot(wn, vd));
        vDist = length(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vViewAlign;
      varying float vDist;
      void main() {
        if (uOpacity <= 0.005) discard;
        float horiz = sin(vUv.x * 3.14159265);
        float vert = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
        float shimmer = 0.5 + 0.5 * sin(vUv.x * 22.0 + uTime * 1.4) * cos(vUv.y * 6.0 - uTime * 0.9);
        float distFade = smoothstep(5.0, 16.0, vDist) * (1.0 - smoothstep(45.0, 115.0, vDist));
        float alpha = horiz * horiz * vert * (0.45 + 0.55 * shimmer) * smoothstep(0.1, 0.55, vViewAlign) * distFade * uOpacity * 0.24;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  const uwGeo = new THREE.PlaneGeometry(18, 22);
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const rad = 22 + (i % 3) * 26;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(ang) * rad, -10.5, Math.sin(ang) * rad);
    pivot.rotation.z = -0.14;
    for (let p = 0; p < 2; p++) {
      const m = new THREE.Mesh(uwGeo, uwMat);
      m.rotation.y = ang + p * Math.PI * 0.5;
      m.renderOrder = 3;
      pivot.add(m);
    }
    underwaterGroup.add(pivot);
  }

  return { group, underwaterGroup, timeUniform, underwaterOpacityUniform };
}

export interface VegetationSpot {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  colorT: number;
  kind: 'land' | 'seabed';
}

/**
 * Deterministically samples ground-hugging grass/crystal tufts across islands AND
 * coral/kelp clusters across sunken lagoon basins (`-19.5m..-2.5m`).
 */
export function sampleBiomeVegetationSpots(
  islands: ReadonlyArray<IslandSpec>,
  groundHeightAt: (x: number, z: number) => number,
  worldSoftRadius: number,
  waterLevel = 0,
): VegetationSpot[] {
  const spots: VegetationSpot[] = [];

  // 1. Island surface grass / frost-fern / blossom tufts
  for (let i = 0; i < islands.length; i++) {
    const isl = islands[i];
    const tuftCount = Math.min(24, Math.max(8, Math.round(isl.radius * 0.42)));
    for (let k = 0; k < tuftCount; k++) {
      const rndA = hash2d(i * 31 + k, k * 17 + 3);
      const rndR = hash2d(i * 19 + k, k * 29 + 11);
      const rndS = hash2d(i * 43 + k, k * 7 + 5);
      const ang = rndA * Math.PI * 2;
      // Keep center clear for arches/gates and hug slopes & plateaus cleanly
      const dist = isl.radius * (0.24 + rndR * 0.58);
      const x = isl.x + Math.cos(ang) * dist;
      const z = isl.z + Math.sin(ang) * dist;
      const y = groundHeightAt(x, z);
      if (y > waterLevel + 0.65) {
        spots.push({
          x,
          y,
          z,
          scale: 0.72 + rndS * 0.75,
          rotY: rndA * Math.PI * 2,
          colorT: rndR,
          kind: 'land',
        });
      }
    }
  }

  // 2. Submerged coral spires & sea-kelp ribbons on deep ocean floor (-19.5m..-2.4m)
  const reefRadius = Math.min(340, worldSoftRadius * 0.92);
  const candidates = 460;
  for (let i = 0; i < candidates; i++) {
    const u = hash2d(i * 13 + 7, 91);
    const v = hash2d(i * 23 + 19, 137);
    const ang = u * Math.PI * 2;
    const dist = 28 + Math.sqrt(v) * reefRadius;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    const y = groundHeightAt(x, z);
    if (y >= -19.8 && y <= waterLevel - 2.4) {
      const rndS = hash2d(i * 41, 19);
      spots.push({
        x,
        y,
        z,
        scale: 0.85 + rndS * 1.15,
        rotY: ang,
        colorT: hash2d(i * 7, 53),
        kind: 'seabed',
      });
    }
  }

  return spots;
}

function createCrossTuftGeometry(): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.ConeGeometry(0.18, 0.95, 4, 2);
    g.translate(0, 0.46, 0);
    const ang = (i / 3) * Math.PI * 2 + 0.2;
    g.rotateZ((i - 1) * 0.16);
    g.rotateY(ang);
    g.translate(Math.cos(ang) * 0.12, 0, Math.sin(ang) * 0.12);
    blades.push(g);
  }
  const merged = mergeGeometries(blades);
  blades.forEach((b) => b.dispose());
  return merged;
}

function createCoralClusterGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const h = 1.65 - i * 0.25;
    const g = new THREE.CylinderGeometry(0.12, 0.26, h, 5, 3);
    g.translate(0, h * 0.5, 0);
    const ang = (i / 3) * Math.PI * 2;
    g.rotateZ(0.22);
    g.rotateY(ang);
    g.translate(Math.cos(ang) * 0.18, 0, Math.sin(ang) * 0.18);
    parts.push(g);
  }
  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

export interface WorldFoliageResult {
  group: THREE.Group;
  timeUniforms: Array<{ value: number }>;
}

/**
 * Builds instanced wind-swaying island grass/crystal tufts AND submerged coral/kelp clusters
 * that sway softly in ocean currents, enriching both surface islands and the -20m seabed.
 */
export function createWorldFoliageAndReefProps(
  islands: ReadonlyArray<IslandSpec>,
  groundHeightAt: (x: number, z: number) => number,
  worldSoftRadius: number,
  theme: WorldThemeSpec,
  isCel: boolean,
  celToonGradient: THREE.DataTexture,
  celPal: CelPaletteSpec,
): WorldFoliageResult {
  const group = new THREE.Group();
  const timeUniforms: Array<{ value: number }> = [];
  const spots = sampleBiomeVegetationSpots(islands, groundHeightAt, worldSoftRadius, 0);
  const landSpots = spots.filter((s) => s.kind === 'land');
  const seabedSpots = spots.filter((s) => s.kind === 'seabed');

  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _e = new THREE.Euler();
  const _col = new THREE.Color();

  // 1. Island Grass / Frost Fern Tufts
  if (landSpots.length > 0) {
    const tuftGeo = createCrossTuftGeometry();
    const uTime = { value: 0 };
    timeUniforms.push(uTime);

    const tuftMat = isCel
      ? new THREE.MeshToonMaterial({
          color: 0xffffff,
          gradientMap: celToonGradient,
        })
      : new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: theme.isMeadowNature ? 0.72 : 0.45,
          metalness: 0.02,
        });

    tuftMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float hTip = clamp(transformed.y, 0.0, 1.0);
        float swayPhase = uTime * 2.1;
        #ifdef USE_INSTANCING
          swayPhase += instanceMatrix[3][0] * 0.25 + instanceMatrix[3][2] * 0.19;
        #endif
        transformed.x += sin(swayPhase) * 0.16 * hTip * hTip;
        transformed.z += cos(swayPhase * 0.85) * 0.12 * hTip * hTip;
        `,
      );
    };

    const landMesh = new THREE.InstancedMesh(tuftGeo, tuftMat, landSpots.length);
    landMesh.receiveShadow = true;
    const baseHue = theme.isHorizonSanctuary ? 0.25 : theme.isMeadowNature ? 0.28 : 0.56;
    const baseSat = isCel ? 0.72 : theme.isMeadowNature ? 0.58 : 0.36;
    const baseLight = theme.isMeadowNature ? 0.48 : 0.82;

    for (let i = 0; i < landSpots.length; i++) {
      const sp = landSpots[i];
      _p.set(sp.x, sp.y - 0.08, sp.z);
      _e.set(0, sp.rotY, 0);
      _q.setFromEuler(_e);
      _s.set(sp.scale, sp.scale * (0.85 + sp.colorT * 0.5), sp.scale);
      _m.compose(_p, _q, _s);
      landMesh.setMatrixAt(i, _m);
      _col.setHSL(baseHue + (sp.colorT - 0.5) * 0.06, baseSat, baseLight + sp.colorT * 0.1);
      landMesh.setColorAt(i, _col);
    }
    landMesh.instanceMatrix.needsUpdate = true;
    if (landMesh.instanceColor) landMesh.instanceColor.needsUpdate = true;
    landMesh.computeBoundingSphere();
    group.add(landMesh);
  }

  // 2. Submerged Coral Spires & Swaying Sea-Kelp
  if (seabedSpots.length > 0) {
    const coralGeo = createCoralClusterGeometry();
    const uTime = { value: 0 };
    timeUniforms.push(uTime);

    const coralMat = isCel
      ? new THREE.MeshToonMaterial({
          color: 0xffffff,
          emissive: new THREE.Color(celPal.streamColorA),
          emissiveIntensity: 0.22,
          gradientMap: celToonGradient,
        })
      : new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.52,
          metalness: 0.06,
          emissive: new THREE.Color(0x1f7e8a),
          emissiveIntensity: 0.24,
        });

    coralMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float hTip = clamp(transformed.y * 0.55, 0.0, 1.0);
        float cPhase = uTime * 1.35;
        #ifdef USE_INSTANCING
          cPhase += instanceMatrix[3][0] * 0.18 + instanceMatrix[3][2] * 0.22;
        #endif
        transformed.x += sin(cPhase) * 0.18 * hTip * hTip;
        transformed.z += cos(cPhase * 0.78) * 0.14 * hTip * hTip;
        `,
      );
    };

    const coralMesh = new THREE.InstancedMesh(coralGeo, coralMat, seabedSpots.length);
    for (let i = 0; i < seabedSpots.length; i++) {
      const sp = seabedSpots[i];
      _p.set(sp.x, sp.y - 0.12, sp.z);
      _e.set(0, sp.rotY, 0);
      _q.setFromEuler(_e);
      _s.set(sp.scale, sp.scale * (0.9 + sp.colorT * 0.7), sp.scale);
      _m.compose(_p, _q, _s);
      coralMesh.setMatrixAt(i, _m);

      // Rich bioluminescent coral & kelp reef palette
      if (sp.colorT < 0.35) {
        _col.setHex(0x4de0c8);
      } else if (sp.colorT < 0.7) {
        _col.setHex(0xf48fb1);
      } else {
        _col.setHex(0x52c4b0);
      }
      coralMesh.setColorAt(i, _col);
    }
    coralMesh.instanceMatrix.needsUpdate = true;
    if (coralMesh.instanceColor) coralMesh.instanceColor.needsUpdate = true;
    coralMesh.computeBoundingSphere();
    group.add(coralMesh);
  }

  return { group, timeUniforms };
}

/**
 * Custom post-processing shader adding crisp micro-clarity, delicate cinematic vignette,
 * boost radial chromatic speed-accent, and subtle underwater teal refraction tint.
 */
const PcCinematicShader = {
  uniforms: {
    tDiffuse: { value: null },
    uBoostMix: { value: 0 },
    uSubmerged: { value: 0 },
    uVignetteStrength: { value: 0.20 },
    uTime: { value: 0 },
    uClarity: { value: 0.11 },
    uSplitTone: { value: 0.075 },
    uSunScreenPos: { value: new THREE.Vector2(0.72, 0.78) },
    uSunVis: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uBoostMix;
    uniform float uSubmerged;
    uniform float uVignetteStrength;
    uniform float uTime;
    uniform float uClarity;
    uniform float uSplitTone;
    uniform vec2 uSunScreenPos;
    uniform float uSunVis;
    varying vec2 vUv;

    vec3 sanitizeHdr(vec3 c) {
      return vec3(
        (c.r >= 0.0 && c.r <= 64.0) ? c.r : 0.0,
        (c.g >= 0.0 && c.g <= 64.0) ? c.g : 0.0,
        (c.b >= 0.0 && c.b <= 64.0) ? c.b : 0.0
      );
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      vec2 uv = vUv;

      // Subtle underwater gentle refraction wave
      if (uSubmerged > 0.01) {
        uv.x += sin(vUv.y * 22.0 + uTime * 3.1) * 0.0022 * uSubmerged;
        uv.y += cos(vUv.x * 18.0 + uTime * 2.6) * 0.0018 * uSubmerged;
      }

      // Radial speed-boost edge chromatic separation (zero center blur!)
      float ab = uBoostMix * 0.0038 * smoothstep(0.18, 0.75, dist);
      vec2 dir = dist > 0.0001 ? centered / dist : vec2(0.0);
      vec3 centerSample = sanitizeHdr(texture2D(tDiffuse, uv).rgb);
      vec3 col = centerSample;
      if (ab > 0.00005) {
        float r = sanitizeHdr(texture2D(tDiffuse, uv + dir * ab).rgb).r;
        float b = sanitizeHdr(texture2D(tDiffuse, uv - dir * ab).rgb).b;
        col = vec3(r, centerSample.g, b);
      }

      // Gentle highlight-safe micro-clarity S-curve lift
      vec3 blurred = (
        sanitizeHdr(texture2D(tDiffuse, uv + vec2(0.0011, 0.0)).rgb) +
        sanitizeHdr(texture2D(tDiffuse, uv - vec2(0.0011, 0.0)).rgb) +
        sanitizeHdr(texture2D(tDiffuse, uv + vec2(0.0, 0.0011)).rgb) +
        sanitizeHdr(texture2D(tDiffuse, uv - vec2(0.0, 0.0011)).rgb)
      ) * 0.25;
      col += (col - blurred) * uClarity;

      // Subtle screen-space solar lens halo & soft anamorphic warmth when facing the sun
      if (uSunVis > 0.01) {
        vec2 sunDelta = vUv - uSunScreenPos;
        float sunDist = length(sunDelta * vec2(1.45, 1.0));
        float halo = exp(-sunDist * 3.4) * 0.14;
        float streak = exp(-abs(sunDelta.y) * 26.0) * exp(-abs(sunDelta.x) * 2.6) * 0.085;
        col += vec3(1.0, 0.92, 0.76) * (halo + streak) * uSunVis * (1.0 - uSubmerged * 0.8);
      }

      // Genshin Impact vibrant anime color grading: cool slate-blue shadows (#4E5A6E), warm golden sunlight, rich saturation
      if (uSplitTone > 0.001) {
        float luma = clamp(dot(col, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.5);
        // Subtle shadow deepening + cool slate-blue shadow split tone vs warm golden highlight lift
        vec3 shadowTint = col * vec3(0.88, 0.94, 1.08);
        vec3 highTint = col * vec3(1.06, 1.02, 0.94);
        col = mix(col, mix(shadowTint, highTint, smoothstep(0.18, 0.78, luma)), uSplitTone);

        // Increase anime color saturation & midtone vibrance cleanly before ACESFilmicToneMapping
        float maxC = max(col.r, max(col.g, col.b));
        float minC = min(col.r, min(col.g, col.b));
        float sat = maxC - minC;
        float postLuma = clamp(dot(col, vec3(0.2126, 0.7152, 0.0722)), 0.0, 2.0);
        float satBoost = 1.18 + (1.0 - clamp(sat, 0.0, 1.0)) * 0.14;
        col = max(mix(vec3(postLuma), col, satBoost), vec3(0.0));
      }

      // Serene underwater cyan-jade optical tint when submerged
      if (uSubmerged > 0.01) {
        vec3 uwTint = vec3(0.76, 0.97, 1.0);
        col = mix(col, col * uwTint, uSubmerged * 0.34);
      }

      // Soft cinematic lens vignette
      float vig = smoothstep(0.46, 0.98, dist);
      col *= 1.0 - vig * uVignetteStrength;

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

export interface PcPostPipeline {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  cinematicPass: ShaderPass;
  setMode: (isCel: boolean) => void;
  setSize: (width: number, height: number, pixelRatio: number) => void;
  render: (
    elapsed: number,
    boostMix: number,
    submerged: number,
    sunScreenX?: number,
    sunScreenY?: number,
    sunVis?: number,
  ) => void;
  dispose: () => void;
}

/**
 * Verifies that the active WebGL context supports rendering & linear filtering
 * on HalfFloatType framebuffers (required by EffectComposer & UnrealBloomPass).
 */
export function canUseHdrPostPipeline(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    if (!gl || (typeof gl.isContextLost === 'function' && gl.isContextLost())) return false;
    const isWebGL2 = renderer.capabilities.isWebGL2;
    const hasColorFloat = isWebGL2
      ? Boolean(
          gl.getExtension('EXT_color_buffer_float') ||
            gl.getExtension('EXT_color_buffer_half_float'),
        )
      : Boolean(
          gl.getExtension('EXT_color_buffer_half_float') &&
            gl.getExtension('OES_texture_half_float_linear'),
        );
    if (!hasColorFloat) return false;

    const probeRt = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
    });
    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(probeRt);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    renderer.setRenderTarget(prevTarget);
    probeRt.dispose();
    return status === gl.FRAMEBUFFER_COMPLETE;
  } catch {
    return false;
  }
}

export function createPcPostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  pixelRatio: number,
): PcPostPipeline {
  const rtWidth = Math.max(1, Math.floor(width * pixelRatio));
  const rtHeight = Math.max(1, Math.floor(height * pixelRatio));
  // Keep samples=0 to avoid WebGL2 MSAA HalfFloat FBO black-screen incompatibilities across GPU drivers
  const renderTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
    type: THREE.HalfFloatType,
  });

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
    0.22,
    0.38,
    0.89,
  );
  composer.addPass(bloomPass);

  const cinematicPass = new ShaderPass(PcCinematicShader);
  composer.addPass(cinematicPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  return {
    composer,
    bloomPass,
    cinematicPass,
    setMode: (isCel: boolean) => {
      if (isCel) {
        bloomPass.strength = 0.12;
        bloomPass.radius = 0.24;
        bloomPass.threshold = 0.94;
        cinematicPass.uniforms.uVignetteStrength.value = 0.10;
        cinematicPass.uniforms.uClarity.value = 0.12;
        cinematicPass.uniforms.uSplitTone.value = 0.14;
      } else {
        bloomPass.strength = 0.20;
        bloomPass.radius = 0.34;
        bloomPass.threshold = 0.90;
        cinematicPass.uniforms.uVignetteStrength.value = 0.16;
        cinematicPass.uniforms.uClarity.value = 0.13;
        cinematicPass.uniforms.uSplitTone.value = 0.22;
      }
    },
    setSize: (w: number, h: number, pr: number) => {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    },
    render: (
      elapsed: number,
      boostMix: number,
      submerged: number,
      sunScreenX = 0.72,
      sunScreenY = 0.78,
      sunVis = 0.0,
    ) => {
      cinematicPass.uniforms.uTime.value = elapsed;
      cinematicPass.uniforms.uBoostMix.value = boostMix;
      cinematicPass.uniforms.uSubmerged.value = submerged;
      cinematicPass.uniforms.uSunScreenPos.value.set(sunScreenX, sunScreenY);
      cinematicPass.uniforms.uSunVis.value = sunVis;
      composer.render();
    },
    dispose: () => {
      bloomPass.dispose();
      renderTarget.dispose();
      composer.dispose();
    },
  };
}
