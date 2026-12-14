import * as THREE from 'three';
import {
  AtmosphereController,
  createAtmosphere,
} from './atmosphere';
import {
  DAY_NIGHT_PRESET_HOURS,
  DEFAULT_DAY_TIME_HOURS,
  type DayNightPresetId,
  normalizeDayHours,
} from './dayNightCycle';
import type { FoliageLoadStats } from './foliageAssets';
import { disposeGladeAssetCache } from './gladeAssets';
import {
  GLADE_HALF_SIZE,
  GLADE_SEGMENTS,
  GLADE_SIZE,
  GLADE_WATER_LEVEL,
  getGladeGroundHeight,
  getGladeLandmarkById,
} from './gladeBiomes';
import {
  getGraphicsQualityPreset,
  type GraphicsQualityId,
} from '../game/graphicsQuality';
import {
  GLADE_ATMOSPHERE_CONFIG,
  createGladeLevel,
  type GladeLevelController,
} from './gladeLevel';
import {
  GLADE_WEATHER_PRESETS,
  type GladeWeatherId,
} from './gladeWeather';
import {
  GLADE_BLOOM_SETTINGS,
  GLADE_COLOR_GRADE_SETTINGS,
  PostProcessingController,
  createPostProcessing,
} from './postProcessing';
import { disposeGhibliGradientMap } from './stylizedAAShader';
import { disposeToonGradientMaps } from './toonMaterials';

/**
 * Vertical shift applied to the Autumn Glade world root so MyMap's stylized
 * river and 5 lakes (local y = GLADE_WATER_LEVEL = -1.75) align identically
 * with Fuyukaze's global WATER_LEVEL = 0.
 */
export const MY_MAP_WATER_Y_OFFSET = -GLADE_WATER_LEVEL;

// Lazy-cached exact vertex heights matching PlaneGeometry(GLADE_SIZE, GLADE_SIZE, GLADE_SEGMENTS, GLADE_SEGMENTS)
// rotated -PI/2 around X, so physics collision matches every single rendered triangle bit-for-bit!
const GRID_STRIDE = GLADE_SEGMENTS + 1;
const CELL_SIZE = GLADE_SIZE / GLADE_SEGMENTS;
let cachedMeshHeightGrid: Float32Array | null = null;

function getMeshHeightGrid(): Float32Array {
  if (cachedMeshHeightGrid) return cachedMeshHeightGrid;
  const grid = new Float32Array(GRID_STRIDE * GRID_STRIDE);
  for (let iz = 0; iz <= GLADE_SEGMENTS; iz += 1) {
    const vz = -GLADE_HALF_SIZE + iz * CELL_SIZE;
    const rowOffset = iz * GRID_STRIDE;
    for (let ix = 0; ix <= GLADE_SEGMENTS; ix += 1) {
      const vx = -GLADE_HALF_SIZE + ix * CELL_SIZE;
      grid[rowOffset + ix] = getGladeGroundHeight(vx, vz) + MY_MAP_WATER_Y_OFFSET;
    }
  }
  cachedMeshHeightGrid = grid;
  return grid;
}

interface ArchedBridgeCollider {
  readonly x: number;
  readonly z: number;
  readonly cosY: number;
  readonly sinY: number;
  readonly halfSpan: number;
  readonly halfWidth: number;
  readonly archRise: number;
  readonly baseWorldY: number;
}

let cachedBridges: readonly ArchedBridgeCollider[] | null = null;

function getBridgeColliders(): readonly ArchedBridgeCollider[] {
  if (cachedBridges) return cachedBridges;
  const river = getGladeLandmarkById('river-bridge');
  const sakura = getGladeLandmarkById('sakura-bridge');
  cachedBridges = [
    {
      x: river.x,
      z: river.z,
      cosY: Math.cos(river.yaw),
      sinY: Math.sin(river.yaw),
      halfSpan: 15.5 * 0.5 + 0.55,
      halfWidth: 5.2 * 0.5 + 0.15,
      archRise: 1.7,
      baseWorldY: GLADE_WATER_LEVEL + 0.55 + 0.08 + MY_MAP_WATER_Y_OFFSET,
    },
    {
      x: sakura.x,
      z: sakura.z,
      cosY: Math.cos(sakura.yaw),
      sinY: Math.sin(sakura.yaw),
      halfSpan: 27.0 * 0.5 + 0.55,
      halfWidth: 3.8 * 0.5 + 0.15,
      archRise: 2.9,
      baseWorldY: GLADE_WATER_LEVEL + 0.52 + 0.08 + MY_MAP_WATER_Y_OFFSET,
    },
  ];
  return cachedBridges;
}

function sampleBridgeSurfaceY(x: number, z: number): number | null {
  const bridges = getBridgeColliders();
  for (let i = 0; i < bridges.length; i += 1) {
    const b = bridges[i];
    const dx = x - b.x;
    const dz = z - b.z;
    // Quick bounding radius reject
    const maxR = b.halfSpan + b.halfWidth;
    if (dx * dx + dz * dz > maxR * maxR) continue;
    // Inverse Y rotation from world into bridge local frame (matching gladeLandmarks.ts)
    const lx = dx * b.cosY - dz * b.sinY;
    const lz = dx * b.sinY + dz * b.cosY;
    if (Math.abs(lx) <= b.halfWidth && Math.abs(lz) <= b.halfSpan) {
      const u = Math.max(-1, Math.min(1, lz / b.halfSpan));
      return b.baseWorldY + b.archRise * (1 - u * u);
    }
  }
  return null;
}

/**
 * Evaluates MyMap's Autumn Glade terrain & bridge deck height in Fuyukaze world coordinates
 * (where water surface sits at y = 0). Uses exact Three.js PlaneGeometry triangle interpolation
 * so hoverboards and cars never float above or clip inside rendered hill faces or bridges.
 */
export function getMyMapWorldHeight(x: number, z: number): number {
  const cx = Math.max(-GLADE_HALF_SIZE, Math.min(GLADE_HALF_SIZE, x));
  const cz = Math.max(-GLADE_HALF_SIZE, Math.min(GLADE_HALF_SIZE, z));
  const grid = getMeshHeightGrid();

  const fx = (cx + GLADE_HALF_SIZE) / CELL_SIZE;
  const fz = (cz + GLADE_HALF_SIZE) / CELL_SIZE;
  const ix = Math.min(GLADE_SEGMENTS - 1, Math.max(0, Math.floor(fx)));
  const iz = Math.min(GLADE_SEGMENTS - 1, Math.max(0, Math.floor(fz)));
  const u = fx - ix;
  const v = fz - iz;

  // PlaneGeometry (rotated -PI/2 around X) splits each quad along the diagonal (ix+1,iz)-(ix,iz+1):
  // Triangle 1: (0,0), (0,1), (1,0) when u + v <= 1
  // Triangle 2: (0,1), (1,1), (1,0) when u + v > 1
  const row0 = iz * GRID_STRIDE;
  const row1 = (iz + 1) * GRID_STRIDE;
  const h00 = grid[row0 + ix];
  const h10 = grid[row0 + ix + 1];
  const h01 = grid[row1 + ix];
  const h11 = grid[row1 + ix + 1];

  let terrainY: number;
  if (u + v <= 1) {
    terrainY = h00 + u * (h10 - h00) + v * (h01 - h00);
  } else {
    terrainY = h11 + (1 - u) * (h01 - h11) + (1 - v) * (h10 - h11);
  }

  const bridgeY = sampleBridgeSurfaceY(cx, cz);
  return bridgeY !== null ? Math.max(terrainY, bridgeY) : terrainY;
}

export interface MyMapWorldOptions {
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  isSoftwareGl: boolean;
  sunDirection: THREE.Vector3;
  graphicsQuality?: GraphicsQualityId;
  onFoliageLoaded?: (stats: FoliageLoadStats) => void;
}

export interface MyMapWorldHandle {
  readonly root: THREE.Group;
  readonly atmosphere: AtmosphereController;
  readonly postProcessing: PostProcessingController;
  readonly glade: GladeLevelController;
  setGraphicsQuality: (quality: GraphicsQualityId) => void;
  rollRandomWeather: () => GladeWeatherId;
  setWeather: (weather: GladeWeatherId, immediate?: boolean, lockAutoSwitch?: boolean) => void;
  update: (
    dt: number,
    elapsed: number,
    cameraPos: THREE.Vector3,
    focusX: number,
    focusZ: number,
  ) => void;
  render: () => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

const RANDOM_WEATHER_POOL: readonly GladeWeatherId[] = [
  'sunny',
  'sakura-breeze',
  'golden-sunset',
  'rain',
  'mist',
];

function hasExplicitWeatherInUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const param = new URLSearchParams(window.location.search).get('weather');
  return Boolean(param && param in GLADE_WEATHER_PRESETS);
}

export function pickNextRandomWeather(
  current: GladeWeatherId,
  randVal: number = Math.random(),
): GladeWeatherId {
  const candidates = RANDOM_WEATHER_POOL.filter((w) => w !== current);
  const idx = Math.floor(Math.max(0, Math.min(0.9999, randVal)) * candidates.length);
  return candidates[idx] ?? 'sunny';
}

function resolveInitialWeatherFromUrl(): GladeWeatherId {
  if (typeof window === 'undefined') return 'sunny';
  const param = new URLSearchParams(window.location.search).get('weather');
  if (param && param in GLADE_WEATHER_PRESETS) {
    return param as GladeWeatherId;
  }
  return 'sunny';
}

function resolveInitialTimeFromUrl(): number {
  if (typeof window === 'undefined') return DEFAULT_DAY_TIME_HOURS;
  const params = new URLSearchParams(window.location.search);
  const param = params.get('time');
  if (param) {
    if (param in DAY_NIGHT_PRESET_HOURS) {
      return DAY_NIGHT_PRESET_HOURS[param as DayNightPresetId];
    }
    const parsed = Number(param);
    if (Number.isFinite(parsed)) {
      return normalizeDayHours(parsed);
    }
  }
  if (params.get('weather') === 'golden-sunset') {
    return DAY_NIGHT_PRESET_HOURS.sunset;
  }
  return DEFAULT_DAY_TIME_HOURS;
}

function resolveInitialCyclePausedFromUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const param = new URLSearchParams(window.location.search).get('cycle');
  return param === '0' || param === 'false' || param === 'paused';
}

const _localCamPos = new THREE.Vector3();

/**
 * Mounts the complete MyMap Autumn Glade world with dynamic Low / optimized Medium / Ultra Epic graphics tiers.
 */
export function createMyMapWorld(options: MyMapWorldOptions): MyMapWorldHandle {
  const {
    scene,
    renderer,
    camera,
    isSoftwareGl,
    sunDirection,
    onFoliageLoaded,
  } = options;

  let disposed = false;
  let activeQuality: GraphicsQualityId = options.graphicsQuality ?? 'medium';
  let activePreset = getGraphicsQualityPreset(activeQuality);

  const initialWeather = resolveInitialWeatherFromUrl();
  const initialTimeOfDay = resolveInitialTimeFromUrl();
  const cyclePaused = resolveInitialCyclePausedFromUrl();
  const forceComposer =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('composer') === '1';

  // 1. MyMap Sky Dome, Exponential Distance Fog, Warm Sun & Hemisphere Fill
  const atmosphere = createAtmosphere(scene, {
    isSoftwareGl,
    castShadow: !isSoftwareGl && activePreset.castShadows,
    shadowMapSize: activePreset.shadowMapSize || 1024,
    config: GLADE_ATMOSPHERE_CONFIG,
  });
  atmosphere.applyMood(GLADE_WEATHER_PRESETS[initialWeather].atmosphere);
  atmosphere.sunLight.shadow.radius = activePreset.shadowRadius;
  atmosphere.setShadowCenter(0, 0, 68);

  // 2. MyMap FXAA + Half-Res Bloom + Anime Color Grade Post-Processing Pipeline
  const postProcessing = createPostProcessing(renderer, scene, camera, {
    aaMode: activePreset.aaMode,
    samples: 0,
    isSoftwareGl,
    bypassComposer: (isSoftwareGl && !forceComposer) || !activePreset.usePostProcessing,
    bloom: GLADE_BLOOM_SETTINGS,
    colorGrade: GLADE_COLOR_GRADE_SETTINGS,
  });

  // 3. Offset root so MyMap's water surface (GLADE_WATER_LEVEL = -1.75) sits at world y = 0
  const root = new THREE.Group();
  root.name = 'myMapWorldRoot';
  root.position.set(0, MY_MAP_WATER_Y_OFFSET, 0);
  scene.add(root);

  const gladeSun = GLADE_ATMOSPHERE_CONFIG.sunPosition ?? [86, 76, -130];
  const initialSunDir = new THREE.Vector3(gladeSun[0], gladeSun[1], gladeSun[2]).normalize();
  sunDirection.copy(initialSunDir);

  // 4. Complete 1920x1920 Multi-Biome Autumn Glade Level
  const glade = createGladeLevel(root, {
    sunDirection: initialSunDir,
    alphaToCoverage: !isSoftwareGl && activeQuality !== 'low',
    initialWeather,
    initialTimeOfDay,
    cyclePaused,
    onLoaded: onFoliageLoaded,
  });

  const applyQualityPreset = (quality: GraphicsQualityId): void => {
    activeQuality = quality;
    activePreset = getGraphicsQualityPreset(quality);
    atmosphere.setShadowQuality(
      activePreset.castShadows,
      activePreset.shadowMapSize || 512,
      activePreset.shadowRadius,
    );
    // Huge GPU optimization on Low/Medium: skip re-rendering the entire shadow map every frame!
    renderer.shadowMap.enabled = !isSoftwareGl && activePreset.castShadows;
    renderer.shadowMap.autoUpdate = activePreset.shadowAutoUpdate;
    if (!isSoftwareGl && activePreset.castShadows) {
      renderer.shadowMap.needsUpdate = true;
    }

    // Tighter far clip plane on Low/Medium reduces vertex & fragment overdraw substantially
    if (camera instanceof THREE.PerspectiveCamera && camera.far !== activePreset.cameraFar) {
      camera.far = activePreset.cameraFar;
      camera.updateProjectionMatrix();
    }

    postProcessing.setBypassComposer(
      (isSoftwareGl && !forceComposer) || !activePreset.usePostProcessing,
    );
    postProcessing.setBloomSettings({
      threshold: Math.max(0.4, GLADE_BLOOM_SETTINGS.threshold + activePreset.bloomThresholdOffset),
      strength: GLADE_BLOOM_SETTINGS.strength * activePreset.bloomStrengthScale,
      radius: quality === 'ultra' ? 0.56 : GLADE_BLOOM_SETTINGS.radius,
    });
    postProcessing.setColorGrade({
      enabled: activePreset.usePostProcessing,
      saturation:
        1.0 + (GLADE_COLOR_GRADE_SETTINGS.saturation - 1.0) * activePreset.colorVibranceScale,
      vibrance: GLADE_COLOR_GRADE_SETTINGS.vibrance * activePreset.colorVibranceScale,
      shadowTintStrength:
        GLADE_COLOR_GRADE_SETTINGS.shadowTintStrength * (quality === 'ultra' ? 1.25 : 1.0),
      highlightTintStrength:
        GLADE_COLOR_GRADE_SETTINGS.highlightTintStrength * (quality === 'ultra' ? 1.35 : 1.0),
    });
    glade.setGraphicsQuality(activePreset);
  };

  applyQualityPreset(activeQuality);

  // Apply initial atmosphere/day-night/water mood immediately on frame 0
  glade.update(0, 0, {
    cameraPosition: _localCamPos.set(0, 14, 36),
    atmosphere,
    renderer,
    postProcessing,
  });
  atmosphere.getSunDirection(sunDirection);

  let lastShadowCenterX = 0;
  let lastShadowCenterZ = 0;
  const allowRandomWeather = !hasExplicitWeatherInUrl();
  let weatherAutoSwitchLocked = false;
  let weatherSwitchCooldown = 34 + Math.random() * 22;

  const setWeather = (
    weather: GladeWeatherId,
    immediate = false,
    lockAutoSwitch = false,
  ): void => {
    glade.setWeather(weather, immediate);
    weatherAutoSwitchLocked = lockAutoSwitch;
    weatherSwitchCooldown = 38 + Math.random() * 28;
  };

  const rollRandomWeather = (): GladeWeatherId => {
    const next = pickNextRandomWeather(glade.getWeather());
    glade.setWeather(next, false);
    weatherSwitchCooldown = 38 + Math.random() * 28;
    return next;
  };

  const update = (
    dt: number,
    elapsed: number,
    cameraPos: THREE.Vector3,
    focusX: number,
    focusZ: number,
  ): void => {
    if (disposed) return;

    // Occasionally roll a new random weather mood (Sakura Breeze, Rain, Mist, Golden Sunset, Clear Day)
    if (allowRandomWeather && !weatherAutoSwitchLocked && dt > 0) {
      weatherSwitchCooldown -= dt;
      if (weatherSwitchCooldown <= 0) {
        rollRandomWeather();
      }
    }

    // Pass Glade-local camera position to petals/rain while world camera drives sky dome
    _localCamPos.set(cameraPos.x, cameraPos.y - MY_MAP_WATER_Y_OFFSET, cameraPos.z);

    glade.update(dt, elapsed, {
      cameraPosition: _localCamPos,
      atmosphere,
      renderer,
      postProcessing,
    });

    atmosphere.update(dt, elapsed, cameraPos);
    atmosphere.getSunDirection(sunDirection);

    if (activePreset.castShadows && !isSoftwareGl) {
      const dx = focusX - lastShadowCenterX;
      const dz = focusZ - lastShadowCenterZ;
      if (dx * dx + dz * dz > activePreset.shadowUpdateDistSq) {
        lastShadowCenterX = focusX;
        lastShadowCenterZ = focusZ;
        atmosphere.setShadowCenter(focusX, focusZ, activeQuality === 'ultra' ? 84 : 58);
        if (!activePreset.shadowAutoUpdate) {
          renderer.shadowMap.needsUpdate = true;
        }
      }
    }
  };

  const render = (): void => {
    if (disposed) return;
    postProcessing.render();
  };

  const resize = (width: number, height: number): void => {
    if (disposed) return;
    postProcessing.resize(width, height);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    glade.dispose();
    scene.remove(root);
    atmosphere.dispose();
    postProcessing.dispose();
    disposeGladeAssetCache();
    disposeGhibliGradientMap();
    disposeToonGradientMaps();
  };

  return {
    root,
    atmosphere,
    postProcessing,
    glade,
    setGraphicsQuality: applyQualityPreset,
    rollRandomWeather,
    setWeather,
    update,
    render,
    resize,
    dispose,
  };
}
