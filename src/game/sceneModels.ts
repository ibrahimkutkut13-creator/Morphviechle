import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  CEL_INK_COLOR,
  CelStyleOptions,
  attachCelOutline,
  createCelGradientTexture,
  createCelOutlineMaterial,
  getCelPalette,
} from './celShading';
import type { WorldMapId } from './worldLayout';
import { ROAD_MODIFIER_META, type RoadModifierType } from './inkRoadMode';
import {
  createPlasmaAfterburnerMaterial,
  createRoadNormalDetailTexture,
  enhanceAutomotivePaintMaterial,
  enhanceCrystalMaterial,
  enhanceEnergyBarrierMaterial,
  enhanceFoliageMaterial,
  enhanceRoadHighwayMaterial,
  enhanceSpiritPearlMaterial,
} from './pcGraphics';
import {
  RIDER_SHIN_LEN,
  RIDER_THIGH_LEN,
  computeHoverboardRiderPose,
} from './hoverboardKinematics';

export interface AaaShaderContext {
  sunDir: THREE.Vector3;
  uTime: { value: number };
  barkNormalTex?: THREE.DataTexture;
  stoneNormalTex?: THREE.DataTexture;
  tireTreadTex?: THREE.DataTexture;
}

const DEFAULT_SUN_DIR = new THREE.Vector3(140, 120, -75).normalize();
const FALLBACK_TIME = { value: 0 };

let _softFlameCoreAlphaMap: THREE.CanvasTexture | null = null;
function getSoftFlameCoreAlphaMap(): THREE.CanvasTexture | null {
  if (_softFlameCoreAlphaMap) return _softFlameCoreAlphaMap;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  // ConeGeometry UVs: top of canvas (y=0, uv.y=1) is cone tip -> transparent;
  // bottom of canvas (y=128, uv.y=0) is nozzle throat -> incandescent white core!
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0.0, 'rgb(0,0,0)');
  grad.addColorStop(0.28, 'rgb(52,52,52)');
  grad.addColorStop(0.62, 'rgb(188,188,188)');
  grad.addColorStop(0.88, 'rgb(255,255,255)');
  grad.addColorStop(0.96, 'rgb(225,225,225)');
  grad.addColorStop(1.0, 'rgb(40,40,40)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  _softFlameCoreAlphaMap = tex;
  return tex;
}

/**
 * Builds a sculpted multi-shard faceted crystal cluster geometry (replaces single-cone outcrops).
 */
export function createCrystalClusterGeometry(): THREE.BufferGeometry {
  const shards: THREE.BufferGeometry[] = [];
  const specs: Array<[number, number, number, number, number, number, number]> = [
    // [radius, height, x, y, z, tiltX, tiltZ]
    [1.0, 4.6, 0, 2.1, 0, 0.04, -0.04],
    [0.68, 3.2, 0.72, 1.4, 0.42, 0.22, -0.28],
    [0.62, 2.85, -0.78, 1.25, 0.3, 0.16, 0.32],
    [0.54, 2.4, 0.12, 1.05, -0.75, -0.30, 0.08],
    [0.44, 1.85, -0.35, 0.85, -0.62, -0.24, 0.26],
  ];
  for (const [r, h, x, y, z, rx, rz] of specs) {
    const g = new THREE.CylinderGeometry(r * 0.14, r, h, 6, 1);
    g.rotateX(rx);
    g.rotateZ(rz);
    g.translate(x, y, z);
    shards.push(g);
  }
  const merged = mergeGeometries(shards);
  shards.forEach((s) => s.dispose());
  merged.computeVertexNormals();
  return merged;
}

/**
 * Multi-slab sculpted sanctuary boulder cluster (replaces plain single dodecahedrons
 * in Emerald Meadow & Azure Horizon for organic AAA geological silhouettes).
 */
export function createBoulderClusterGeometry(): THREE.BufferGeometry {
  const stones: THREE.BufferGeometry[] = [];
  const specs = [
    { r: 1.45, sx: 1.28, sy: 0.72, sz: 1.08, x: 0, y: 0.48, z: 0, rx: 0.06, ry: 0.25, rz: -0.05 },
    { r: 0.98, sx: 1.15, sy: 0.68, sz: 0.92, x: 1.12, y: 0.32, z: 0.45, rx: 0.14, ry: 1.4, rz: 0.08 },
    { r: 0.82, sx: 1.05, sy: 0.78, sz: 1.12, x: -0.95, y: 0.34, z: -0.52, rx: -0.1, ry: 2.6, rz: -0.12 },
    { r: 0.55, sx: 1.2, sy: 0.55, sz: 0.9, x: 0.25, y: 0.18, z: 1.08, rx: 0.05, ry: 0.9, rz: 0.1 },
  ];
  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i];
    const g = new THREE.IcosahedronGeometry(sp.r, 1);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const vx = pos.getX(v);
      const vy = pos.getY(v);
      const vz = pos.getZ(v);
      const facetNoise = 0.88 + 0.18 * Math.sin(vx * 2.7 + i * 1.9) * Math.cos(vz * 2.5 - vy * 1.8);
      const flatBottom = vy < -sp.r * 0.35 ? -sp.r * 0.35 : vy;
      pos.setXYZ(v, vx * sp.sx * facetNoise, flatBottom * sp.sy * facetNoise, vz * sp.sz * facetNoise);
    }
    g.rotateX(sp.rx);
    g.rotateY(sp.ry);
    g.rotateZ(sp.rz);
    g.translate(sp.x, sp.y, sp.z);
    const nonIdx = g.index ? g.toNonIndexed() : g;
    if (nonIdx !== g) g.dispose();
    stones.push(nonIdx);
  }
  const merged = mergeGeometries(stones);
  stones.forEach((s) => s.dispose());
  merged.computeVertexNormals();
  return merged;
}

export const TAIL_SEGMENT_LENGTHS = [0.56, 0.52, 0.48, 0.44, 0.4, 0.36, 0.34];

export interface SpiritRig {
  root: THREE.Group;
  spinGroup: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  antlerPivot: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  leftOuterWing: THREE.Group;
  rightOuterWing: THREE.Group;
  leftFeatherPivot: THREE.Group;
  rightFeatherPivot: THREE.Group;
  leftWingTip: THREE.Object3D;
  rightWingTip: THREE.Object3D;
  tailRootAnchor: THREE.Object3D;
  tailWorldRoot: THREE.Group;
  tailSegments: THREE.Group[];
  coreLightMesh: THREE.Mesh;
  coreLightMat: THREE.MeshStandardMaterial;
  pearlMat: THREE.MeshPhysicalMaterial;
  wingPearlMat: THREE.MeshPhysicalMaterial;
  silkMantleMat: THREE.MeshStandardMaterial;
  antlerMat: THREE.MeshPhysicalMaterial;
  accentMat: THREE.MeshStandardMaterial;
  inkQuillMat: THREE.MeshStandardMaterial;
  auraRing: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  harmonicRing: THREE.Mesh;
  harmonicMat: THREE.MeshBasicMaterial;
  celOutlines: THREE.Mesh[];
  celOutlineMat: THREE.ShaderMaterial;
  celToonGradient: THREE.DataTexture;
  setCelShaded: (enabled: boolean, themeOrMeadow?: boolean | WorldMapId) => void;
}

export interface WingRibbonTrail {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  positions: Float32Array;
  history: Float32Array;
  sampleCount: number;
  initialized: boolean;
}

export interface GateVisual {
  group: THREE.Group;
  haloRing: THREE.Mesh;
  innerHalo: THREE.Mesh;
  haloMat: THREE.MeshStandardMaterial;
  passed: boolean;
  recommended: boolean;
  pulseScale: number;
}

export interface BreezeRingVisual {
  group: THREE.Group;
  innerRing: THREE.Mesh;
  outerRing: THREE.Mesh;
  ringMat: THREE.MeshStandardMaterial;
  veilMat: THREE.MeshBasicMaterial;
  pulseScale: number;
  baseY: number;
}

/**
 * Generates a tileable soft snow/frost micro-relief bump texture via HTML5 2D Canvas.
 * Kept in linear color space (NoColorSpace) for bump/roughness usage.
 */
export function createFrostBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 4 + Math.random() * 14;
    const v = 110 + Math.floor(Math.random() * 45);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${v},${v},${v},0.35)`);
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a soft radial contact shadow texture for grounding trees and landmarks.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(34, 52, 74, 0.45)');
  grad.addColorStop(0.55, 'rgba(34, 52, 74, 0.16)');
  grad.addColorStop(1, 'rgba(34, 52, 74, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Composite 12-part procedural Mystical Sky Spirit Creature:
 * - Sculpted aerodynamic pearlescent head/mask + brow gem + serene eye arcs
 * - Dual curved crystalline frost antlers
 * - Silk-matte frost mantle torso + warm luminous sakura-pearl heart core
 * - Articulated sweeping wing-fins (left/right)
 * - 7-segment articulated undulating ribbon tail
 */
export function createSpiritCreature(aaaCtx?: AaaShaderContext): SpiritRig {
  const root = new THREE.Group();
  const spinGroup = new THREE.Group();
  const bodyGroup = new THREE.Group();
  spinGroup.add(bodyGroup);
  root.add(spinGroup);

  const sunDir = aaaCtx?.sunDir ?? DEFAULT_SUN_DIR;
  const uTime = aaaCtx?.uTime ?? FALLBACK_TIME;

  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: 0xfcfdff,
    roughness: 0.3,
    metalness: 0.04,
    clearcoat: 0.62,
    clearcoatRoughness: 0.22,
    sheen: 0.9,
    sheenColor: new THREE.Color(0xffcde6),
  });
  enhanceSpiritPearlMaterial(pearlMat, sunDir, uTime, {
    iridescenceA: 0xffaad4,
    iridescenceB: 0x7aeaff,
    subsurfaceHex: 0xffcde0,
    isWing: false,
  });

  const wingPearlMat = new THREE.MeshPhysicalMaterial({
    color: 0xfcfdff,
    roughness: 0.28,
    metalness: 0.04,
    clearcoat: 0.58,
    clearcoatRoughness: 0.22,
    sheen: 0.95,
    sheenColor: new THREE.Color(0xffcce4),
  });
  enhanceSpiritPearlMaterial(wingPearlMat, sunDir, uTime, {
    iridescenceA: 0xffa6d2,
    iridescenceB: 0x76ecff,
    subsurfaceHex: 0xffd6c2,
    isWing: true,
  });

  // Rich Genshin/Wuthering Waves stylized sapphire-azure mantle for crisp contrast in Soft PBR
  const silkMantleMat = new THREE.MeshStandardMaterial({
    color: 0x4f88eb,
    roughness: 0.44,
    metalness: 0.08,
    emissive: new THREE.Color(0x1b3b78),
    emissiveIntensity: 0.16,
  });
  enhanceSpiritPearlMaterial(silkMantleMat, sunDir, uTime, {
    iridescenceA: 0x76d6ff,
    iridescenceB: 0xffb8dc,
    subsurfaceHex: 0x8ce2ff,
    isWing: false,
  });

  // Radiant aqua-crystal antlers & dorsal tail fins
  const crystalAntlerMat = new THREE.MeshPhysicalMaterial({
    color: 0x52e4ff,
    roughness: 0.12,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    emissive: new THREE.Color(0x28c6f2),
    emissiveIntensity: 0.54,
  });
  enhanceCrystalMaterial(crystalAntlerMat, sunDir, uTime, 0x62e6ff, 0xe8fdff);

  // Vivid sakura-rose brow gem, dorsal runes & tail plume
  const blossomAccentMat = new THREE.MeshStandardMaterial({
    color: 0xff629a,
    roughness: 0.3,
    metalness: 0.08,
    emissive: new THREE.Color(0xe63d7a),
    emissiveIntensity: 0.54,
  });

  // Luminous sakura-coral trailing wingtip quills
  const inkQuillMat = new THREE.MeshStandardMaterial({
    color: 0xff74ac,
    roughness: 0.32,
    metalness: 0.06,
    emissive: new THREE.Color(0xe34b86),
    emissiveIntensity: 0.52,
  });

  // Brushed gold stylized wing-rib & collar accent
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xffd76e,
    roughness: 0.26,
    metalness: 0.65,
    emissive: new THREE.Color(0xe8a838),
    emissiveIntensity: 0.24,
  });

  const eyeArcMat = new THREE.MeshStandardMaterial({
    color: 0x223052,
    roughness: 0.22,
    metalness: 0.18,
  });

  const celToonGradient = createCelGradientTexture();
  // Refined deep-indigo stylized silhouette contour (active in Soft PBR at thin 0.017 width so creature pops cleanly against sky & meadow)
  const SOFT_PBR_SPIRIT_OUTLINE_COLOR = 0x2b3e72;
  const celOutlineMat = createCelOutlineMaterial(
    0.017,
    SOFT_PBR_SPIRIT_OUTLINE_COLOR,
    0xc4ecff,
    0.032,
    0.75,
    1.55,
    1.6,
  );
  const celOutlines: THREE.Mesh[] = [];
  const spiritMeshSwaps: Array<{
    mesh: THREE.Mesh;
    pbrMat: THREE.Material;
    celMat: THREE.Material;
  }> = [];

  const celBodyMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0x283e63),
    emissiveIntensity: 0.22,
    gradientMap: celToonGradient,
  });
  const celMantleMat = new THREE.MeshToonMaterial({
    color: 0x5992eb,
    emissive: new THREE.Color(0x162b4d),
    emissiveIntensity: 0.16,
    gradientMap: celToonGradient,
  });
  const celAntlerMat = new THREE.MeshToonMaterial({
    color: 0x56e0ff,
    emissive: new THREE.Color(0x1f82b8),
    emissiveIntensity: 0.22,
    gradientMap: celToonGradient,
  });
  const celAccentMat = new THREE.MeshToonMaterial({
    color: 0xff639b,
    emissive: new THREE.Color(0xd93872),
    emissiveIntensity: 0.28,
    gradientMap: celToonGradient,
  });
  const celInkQuillMat = new THREE.MeshToonMaterial({
    color: 0xff70a8,
    emissive: new THREE.Color(0xe64580),
    emissiveIntensity: 0.35,
    gradientMap: celToonGradient,
  });
  const celCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffe066,
  });
  const celEyeMat = new THREE.MeshBasicMaterial({
    color: CEL_INK_COLOR,
  });

  const registerCelPart = (
    mesh: THREE.Mesh,
    pbrMat: THREE.Material,
    celMat: THREE.Material,
    outline = true,
    smoothClone = true,
  ) => {
    spiritMeshSwaps.push({ mesh, pbrMat, celMat });
    if (outline) {
      // Visible by default so the Spirit Creature carries a refined stylized indigo contour in Soft PBR
      celOutlines.push(attachCelOutline(mesh, celOutlineMat, true, smoothClone));
    }
  };

  // 1. Primary Silhouette: Sculpted sleek spirit head & mantle (LatheGeometry along Z)
  // Ordered bottom-to-top (-1.15 -> +0.95) so LatheGeometry face winding points normals outward!
  const headProfile = [
    new THREE.Vector2(0.001, -1.15),
    new THREE.Vector2(0.22, -0.95),
    new THREE.Vector2(0.38, -0.45),
    new THREE.Vector2(0.46, 0.05),
    new THREE.Vector2(0.42, 0.42),
    new THREE.Vector2(0.24, 0.75),
    new THREE.Vector2(0.001, 0.95),
  ];
  const headGeo = new THREE.LatheGeometry(headProfile, 20);
  headGeo.rotateX(-Math.PI / 2); // Tip points toward -Z (forward)
  headGeo.scale(1.05, 0.78, 1.0);
  headGeo.computeVertexNormals();
  const headMesh = new THREE.Mesh(headGeo, pearlMat);
  headMesh.castShadow = true;
  registerCelPart(headMesh, pearlMat, celBodyMat, true, false);
  bodyGroup.add(headMesh);

  // 2. Shoulder/Mantle Collar (soft matte contrast)
  const collarGeo = new THREE.TorusGeometry(0.42, 0.11, 12, 24);
  collarGeo.rotateX(Math.PI * 0.44);
  const collarMesh = new THREE.Mesh(collarGeo, silkMantleMat);
  collarMesh.position.set(0, -0.04, 0.22);
  collarMesh.scale.set(1.1, 0.75, 1.15);
  registerCelPart(collarMesh, silkMantleMat, celMantleMat, true, false);
  bodyGroup.add(collarMesh);

  // 3. Articulated Head-Look Group (brow gem, eye arcs, crystalline antlers pivot subtly into turns)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.04, -0.32);
  bodyGroup.add(headGroup);

  const gemGeo = new THREE.OctahedronGeometry(0.11, 0);
  gemGeo.scale(0.85, 0.6, 1.25);
  const browGem = new THREE.Mesh(gemGeo, blossomAccentMat);
  browGem.position.set(0, 0.2, -0.2);
  registerCelPart(browGem, blossomAccentMat, celAccentMat, true);
  headGroup.add(browGem);

  const coreLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff099,
    emissive: new THREE.Color(0xffcb4d),
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });
  const coreLightMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 16, 14),
    coreLightMat,
  );
  coreLightMesh.position.set(0, -0.08, 0.15);
  registerCelPart(coreLightMesh, coreLightMat, celCoreMat, true);
  bodyGroup.add(coreLightMesh);

  // 4. Serene closed/curved Spirit Eye markings
  for (const side of [-1, 1]) {
    const eyeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.16, 0.08, -0.36),
      new THREE.Vector3(side * 0.27, 0.11, -0.23),
      new THREE.Vector3(side * 0.32, 0.07, -0.08),
    ]);
    const eyeGeo = new THREE.TubeGeometry(eyeCurve, 10, 0.022, 6, false);
    const eyeMesh = new THREE.Mesh(eyeGeo, eyeArcMat);
    registerCelPart(eyeMesh, eyeArcMat, celEyeMat, false);
    headGroup.add(eyeMesh);
  }

  // 5. Dual Curved Crystalline Antlers on articulated follow-through pivot
  const antlerPivot = new THREE.Group();
  antlerPivot.position.set(0, 0.2, 0.04);
  headGroup.add(antlerPivot);

  for (const side of [-1, 1]) {
    const antlerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.16, 0.04, 0.03),
      new THREE.Vector3(side * 0.30, 0.32, 0.36),
      new THREE.Vector3(side * 0.26, 0.48, 0.83),
      new THREE.Vector3(side * 0.14, 0.44, 1.20),
    ]);
    const antlerGeo = new THREE.TubeGeometry(antlerCurve, 14, 0.042, 8, false);
    const antlerMesh = new THREE.Mesh(antlerGeo, crystalAntlerMat);
    antlerMesh.castShadow = true;
    registerCelPart(antlerMesh, crystalAntlerMat, celAntlerMat, true);
    antlerPivot.add(antlerMesh);

    const tineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.28, 0.30, 0.43),
      new THREE.Vector3(side * 0.42, 0.44, 0.62),
    ]);
    const tineMesh = new THREE.Mesh(
      new THREE.TubeGeometry(tineCurve, 6, 0.024, 6, false),
      crystalAntlerMat,
    );
    registerCelPart(tineMesh, crystalAntlerMat, celAntlerMat, true);
    antlerPivot.add(tineMesh);
  }

  // 6. Two-Stage Articulated Swept Wing-Fins (explicit outward-normal left & right geometries, rounded elbow cuffs, sculpted feathers)
  const buildWingPlateGeo = (
    rawPoints: Array<[number, number]>,
    depth: number,
    bevel: number,
    mirrorX: boolean,
  ): THREE.ExtrudeGeometry => {
    const curvePts = rawPoints.map(([x, y]) => new THREE.Vector2(mirrorX ? -x : x, y));
    const spline = new THREE.SplineCurve(curvePts);
    const sampled = spline.getPoints(32);
    if (mirrorX) sampled.reverse();
    const shape = new THREE.Shape(sampled);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
    });
    geo.rotateX(Math.PI / 2);
    geo.translate(0, depth * 0.5, 0);
    geo.computeVertexNormals();
    return geo;
  };

  const innerControlPts: Array<[number, number]> = [
    [0.0, -0.02],
    [0.24, 0.01],
    [0.54, 0.09],
    [0.77, 0.22],
    [0.83, 0.30],
    [0.75, 0.41],
    [0.50, 0.46],
    [0.20, 0.39],
    [0.02, 0.24],
    [0.0, -0.02],
  ];

  const outerControlPts: Array<[number, number]> = [
    [-0.04, -0.04],
    [0.22, 0.01],
    [0.54, 0.14],
    [0.84, 0.33],
    [0.96, 0.44],
    [0.74, 0.39],
    [0.44, 0.33],
    [0.14, 0.25],
    [-0.04, 0.12],
    [-0.04, -0.04],
  ];

  const rightInnerWingGeo = buildWingPlateGeo(innerControlPts, 0.036, 0.015, false);
  const leftInnerWingGeo = buildWingPlateGeo(innerControlPts, 0.036, 0.015, true);
  const rightOuterWingGeo = buildWingPlateGeo(outerControlPts, 0.026, 0.012, false);
  const leftOuterWingGeo = buildWingPlateGeo(outerControlPts, 0.026, 0.012, true);

  // Sleek sculpted feather blade pointing along +Z from root (0, 0)
  const featherShape = new THREE.Shape();
  featherShape.moveTo(0, 0);
  featherShape.bezierCurveTo(0.055, 0.12, 0.05, 0.34, 0.0, 0.52);
  featherShape.bezierCurveTo(-0.05, 0.34, -0.055, 0.12, 0, 0);
  const featherBladeGeo = new THREE.ExtrudeGeometry(featherShape, {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.005,
    bevelSegments: 1,
  });
  featherBladeGeo.rotateX(Math.PI / 2);
  featherBladeGeo.translate(0, 0.005, 0);
  featherBladeGeo.computeVertexNormals();

  const buildWingAssembly = (side: -1 | 1) => {
    const isLeft = side === -1;
    const wing = new THREE.Group();
    wing.position.set(side * 0.26, 0.02, -0.06);

    const innerMesh = new THREE.Mesh(isLeft ? leftInnerWingGeo : rightInnerWingGeo, wingPearlMat);
    innerMesh.castShadow = true;
    registerCelPart(innerMesh, wingPearlMat, celBodyMat, true);
    wing.add(innerMesh);

    // Stylized leading-edge wing shoulder crest trim (sapphire + gold ornament)
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.05, 0.025, 0.01),
      new THREE.Vector3(side * 0.36, 0.032, 0.08),
      new THREE.Vector3(side * 0.72, 0.026, 0.24),
    ]);
    const ribMesh = new THREE.Mesh(
      new THREE.TubeGeometry(ribCurve, 12, 0.028, 7, false),
      silkMantleMat,
    );
    registerCelPart(ribMesh, silkMantleMat, celMantleMat, false);
    wing.add(ribMesh);

    const shoulderGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), goldTrimMat);
    shoulderGem.position.set(side * 0.18, 0.04, 0.04);
    shoulderGem.scale.set(1.2, 0.55, 1.4);
    registerCelPart(shoulderGem, goldTrimMat, celCoreMat, false);
    wing.add(shoulderGem);

    const outerWing = new THREE.Group();
    outerWing.position.set(side * 0.72, 0.004, 0.25);

    const outerMesh = new THREE.Mesh(isLeft ? leftOuterWingGeo : rightOuterWingGeo, wingPearlMat);
    outerMesh.castShadow = true;
    registerCelPart(outerMesh, wingPearlMat, celBodyMat, true);
    outerWing.add(outerMesh);

    const featherPivot = new THREE.Group();
    featherPivot.position.set(side * 0.2, 0.002, 0.21);
    for (let f = 0; f < 4; f++) {
      const pbrFeatherMat = f >= 2 ? inkQuillMat : silkMantleMat;
      const celFeatherMat = f >= 2 ? celInkQuillMat : celMantleMat;
      const feather = new THREE.Mesh(
        featherBladeGeo,
        pbrFeatherMat,
      );
      const scale = 0.88 + f * 0.14;
      feather.scale.set(0.95 - f * 0.05, 1, scale);
      feather.position.set(side * (f * 0.16), 0.002 * f, f * 0.055);
      feather.rotation.y = side * (0.48 + f * 0.13);
      registerCelPart(feather, pbrFeatherMat, celFeatherMat, true);
      featherPivot.add(feather);
    }
    outerWing.add(featherPivot);

    const wingTip = new THREE.Object3D();
    wingTip.position.set(side * 0.94, 0.01, 0.43);
    outerWing.add(wingTip);

    wing.add(outerWing);
    bodyGroup.add(wing);

    return { wing, outerWing, featherPivot, wingTip };
  };

  const leftAssembly = buildWingAssembly(-1);
  const rightAssembly = buildWingAssembly(1);
  const leftWing = leftAssembly.wing;
  const leftOuterWing = leftAssembly.outerWing;
  const leftFeatherPivot = leftAssembly.featherPivot;
  const leftWingTip = leftAssembly.wingTip;
  const rightWing = rightAssembly.wing;
  const rightOuterWing = rightAssembly.outerWing;
  const rightFeatherPivot = rightAssembly.featherPivot;
  const rightWingTip = rightAssembly.wingTip;

  // Tail root socket anchored to rear of body
  const tailRootAnchor = new THREE.Object3D();
  tailRootAnchor.position.set(0, -0.02, 0.85);
  bodyGroup.add(tailRootAnchor);

  // 7. World-Space 7-Segment Articulated Flowing Spirit Tail Ribbon
  const tailWorldRoot = new THREE.Group();
  const tailSegments: THREE.Group[] = [];

  for (let i = 0; i < TAIL_SEGMENT_LENGTHS.length; i++) {
    const segGroup = new THREE.Group();
    const t = i / (TAIL_SEGMENT_LENGTHS.length - 1);
    const radiusTop = 0.21 * (1 - t * 0.72);
    const radiusBottom = 0.18 * (1 - t * 0.78);
    const segLen = TAIL_SEGMENT_LENGTHS[i];

    const segGeo = new THREE.CylinderGeometry(radiusBottom, radiusTop, segLen * 1.06, 10, 1);
    segGeo.rotateX(Math.PI / 2);
    segGeo.translate(0, 0, segLen * 0.5);

    const mat = i % 2 === 0 ? pearlMat : silkMantleMat;
    const celMat = i % 2 === 0 ? celBodyMat : celMantleMat;
    const segMesh = new THREE.Mesh(segGeo, mat);
    segMesh.scale.set(1.15, 0.58, 1.0);
    segMesh.castShadow = true;
    registerCelPart(segMesh, mat, celMat, true);
    segGroup.add(segMesh);

    if (i === TAIL_SEGMENT_LENGTHS.length - 1) {
      const plumeGeo = new THREE.ConeGeometry(0.16, 0.75, 8);
      plumeGeo.rotateX(Math.PI / 2);
      plumeGeo.translate(0, 0, 0.42);
      const plume = new THREE.Mesh(plumeGeo, blossomAccentMat);
      plume.scale.set(1.4, 0.35, 1.0);
      registerCelPart(plume, blossomAccentMat, celAccentMat, true);
      segGroup.add(plume);
    } else if (i % 2 === 1) {
      const finGeo = new THREE.ConeGeometry(0.085 * (1 - t * 0.4), 0.34, 6);
      finGeo.rotateX(Math.PI * 0.42);
      const fin = new THREE.Mesh(finGeo, crystalAntlerMat);
      fin.position.set(0, 0.08 * (1 - t * 0.5), segLen * 0.5);
      fin.scale.set(0.35, 1, 1);
      registerCelPart(fin, crystalAntlerMat, celAntlerMat, true);
      segGroup.add(fin);
    } else {
      // Glowing dorsal opal rune bead along alternating tail joints
      const runeGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.055 * (1 - t * 0.45), 0),
        blossomAccentMat,
      );
      runeGem.position.set(0, 0.095 * (1 - t * 0.5), segLen * 0.46);
      runeGem.scale.set(0.85, 0.65, 1.35);
      registerCelPart(runeGem, blossomAccentMat, celAccentMat, false);
      segGroup.add(runeGem);
    }

    tailWorldRoot.add(segGroup);
    tailSegments.push(segGroup);
  }

  // Subtle multi-ring luminous spirit halo around body
  const auraGeo = new THREE.RingGeometry(0.68, 0.75, 40);
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xf7cddb,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(auraGeo, auraMat);
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.set(0, -0.1, 0.1);
  const innerRuneRing = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.57, 32), auraMat);
  auraRing.add(innerRuneRing);
  bodyGroup.add(auraRing);

  // Diegetic Harmonic Timing Halo (gently blooms when the Harmonic Wing-Beat window opens)
  const harmonicGeo = new THREE.RingGeometry(0.95, 1.09, 36);
  const harmonicMat = new THREE.MeshBasicMaterial({
    color: 0xffe4a8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const harmonicRing = new THREE.Mesh(harmonicGeo, harmonicMat);
  harmonicRing.rotation.x = Math.PI / 2;
  harmonicRing.position.set(0, -0.05, 0.1);
  bodyGroup.add(harmonicRing);

  const setCelShaded = (enabled: boolean, themeOrMeadow: boolean | WorldMapId = false) => {
    const pal = getCelPalette(themeOrMeadow);
    if (enabled) {
      celBodyMat.color.setHex(pal.spiritBodyColor);
      celMantleMat.color.setHex(pal.spiritMantleColor);
      celAntlerMat.color.setHex(pal.spiritAntlerColor);
      celAccentMat.color.setHex(pal.spiritAccentColor);
      celInkQuillMat.color.setHex(pal.spiritAccentColor);
      celCoreMat.color.setHex(pal.spiritCoreColor);
      celOutlineMat.uniforms.uInkColor.value.setHex(CEL_INK_COLOR);
      celOutlineMat.uniforms.uOutlineWidth.value = 0.028;
      celOutlineMat.uniforms.uFogColor.value.setHex(pal.fogColor);
    } else {
      celOutlineMat.uniforms.uInkColor.value.setHex(SOFT_PBR_SPIRIT_OUTLINE_COLOR);
      celOutlineMat.uniforms.uOutlineWidth.value = 0.017;
      celOutlineMat.uniforms.uFogColor.value.setHex(0xc4ecff);
    }
    for (let i = 0; i < spiritMeshSwaps.length; i++) {
      const entry = spiritMeshSwaps[i];
      entry.mesh.material = enabled ? entry.celMat : entry.pbrMat;
    }
    // Keep stylized silhouette contour active in both Soft PBR (thin indigo) and Cel modes
    for (let i = 0; i < celOutlines.length; i++) {
      celOutlines[i].visible = true;
    }
  };

  return {
    root,
    spinGroup,
    bodyGroup,
    headGroup,
    antlerPivot,
    leftWing,
    rightWing,
    leftOuterWing,
    rightOuterWing,
    leftFeatherPivot,
    rightFeatherPivot,
    leftWingTip,
    rightWingTip,
    tailRootAnchor,
    tailWorldRoot,
    tailSegments,
    coreLightMesh,
    coreLightMat,
    pearlMat,
    wingPearlMat,
    silkMantleMat,
    antlerMat: crystalAntlerMat,
    accentMat: blossomAccentMat,
    inkQuillMat,
    auraRing,
    auraMat,
    harmonicRing,
    harmonicMat,
    celOutlines,
    celOutlineMat,
    celToonGradient,
    setCelShaded,
  };
}

/**
 * Dynamic zero-GC 3D silk ribbon trail mesh attached to wingtips.
 */
export function createWingRibbonTrail(sampleCount = 34): WingRibbonTrail {
  const vertexCount = sampleCount * 2;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const history = new Float32Array(sampleCount * 3);
  const indices: number[] = [];

  for (let i = 0; i < sampleCount; i++) {
    const u = i / (sampleCount - 1);
    uvs[i * 4] = u;
    uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = u;
    uvs[i * 4 + 3] = 1;
    if (i < sampleCount - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.45 },
      uCelMode: { value: 0 },
      uColorHead: { value: new THREE.Color(0xfcf6fa) },
      uColorTail: { value: new THREE.Color(0xf1a9c0) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uCelMode;
      uniform vec3 uColorHead;
      uniform vec3 uColorTail;
      varying vec2 vUv;
      void main() {
        if (uCelMode > 0.5) {
          float distMid = abs(vUv.y - 0.5) * 2.0;
          float taper = 1.0 - smoothstep(0.68, 1.0, vUv.x);
          float inkBorder = step(0.76, distMid) * step(distMid, 0.98);
          float fillMask = step(distMid, 0.98) * step(vUv.x, 0.96);
          float bandMix = step(0.42, vUv.x + 0.1 * sin(vUv.x * 14.0 - uTime * 5.0));
          vec3 bodyCol = mix(uColorHead, uColorTail, bandMix);
          vec3 col = mix(bodyCol, vec3(0.067, 0.082, 0.133), inkBorder);
          float celAlpha = fillMask * taper * min(1.0, uOpacity * 1.45);
          gl_FragColor = vec4(col, celAlpha);
          return;
        }
        float headBlend = smoothstep(0.0, 0.055, vUv.x);
        float fade = pow(max(0.0001, 1.0 - vUv.x), 1.32) * headBlend;
        float edge = sin(vUv.y * 3.14159265);
        float coreLine = pow(max(0.0001, edge), 3.4);
        float helixA = 0.5 + 0.5 * sin(vUv.x * 26.0 - uTime * 7.2 + vUv.y * 6.28318);
        float helixB = 0.5 + 0.5 * sin(vUv.x * 13.0 - uTime * 4.4 - vUv.y * 9.42477);
        float filament = 0.72 + 0.28 * pow(helixA * 0.65 + helixB * 0.35, 1.6);
        float twinStrand = 0.70 + 0.30 * pow(max(0.0001, abs(cos((vUv.y - 0.5) * 3.14159265 * 2.0))), 1.7);
        vec3 col = mix(uColorHead, uColorTail, smoothstep(0.0, 0.76, vUv.x)) * (0.98 + 0.24 * filament);
        col = mix(col, vec3(1.18, 1.16, 1.14), coreLine * (0.48 + 0.22 * helixA));
        gl_FragColor = vec4(col, fade * edge * twinStrand * filament * uOpacity);
      }
    `,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  return {
    mesh,
    geometry,
    material,
    positions,
    history,
    sampleCount,
    initialized: false,
  };
}

export interface InkBrushStream {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  positions: Float32Array;
  segmentCount: number;
}

const _bsP0 = new THREE.Vector3();
const _bsP1 = new THREE.Vector3();
const _bsP2 = new THREE.Vector3();
const _bsP3 = new THREE.Vector3();
const _bsPrev = new THREE.Vector3();
const _bsCur = new THREE.Vector3();
const _bsTang = new THREE.Vector3();
const _bsToCam = new THREE.Vector3();
const _bsSide = new THREE.Vector3();

/**
 * Calligraphic Bezier Ink Brush Stream connecting each wingtip down to the live sky-road ribbon
 * during Ink Road drawing, visually showing the feathers painting the luminous road below.
 */
export function createInkBrushStream(segmentCount = 20): InkBrushStream {
  const vertexCount = segmentCount * 2;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  for (let i = 0; i < segmentCount; i++) {
    const u = i / (segmentCount - 1);
    uvs[i * 4] = u;
    uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = u;
    uvs[i * 4 + 3] = 1;
    if (i < segmentCount - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.92 },
      uBoostMix: { value: 0 },
      uColorWing: { value: new THREE.Color(0x2a69b8) },
      uColorRoad: { value: new THREE.Color(0x3ad4e8) },
      uColorEdge: { value: new THREE.Color(0xf69fc2) },
      uColorBoost: { value: new THREE.Color(0x2cf2d2) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vCamDist;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vCamDist = length(mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uBoostMix;
      uniform vec3 uColorWing;
      uniform vec3 uColorRoad;
      uniform vec3 uColorEdge;
      uniform vec3 uColorBoost;
      varying vec2 vUv;
      varying float vCamDist;
      void main() {
        float camClear = smoothstep(4.0, 10.5, vCamDist);
        if (camClear <= 0.01) discard;
        float distMid = abs(vUv.y - 0.5) * 2.0;
        float coreMask = smoothstep(0.96, 0.0, distMid);
        float crispCore = pow(max(0.0001, coreMask), 1.25);
        float filament = 0.88 + 0.12 * sin(vUv.x * 16.0 - uTime * 11.0);
        float endsFade = smoothstep(0.0, 0.05, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x) * 0.3);
        vec3 inkGrad = mix(uColorWing, uColorRoad, smoothstep(0.08, 0.92, vUv.x));
        vec3 edgeTint = mix(uColorEdge, inkGrad, crispCore);
        vec3 baseCol = mix(edgeTint, vec3(0.98, 1.0, 1.0), pow(max(0.0001, coreMask), 2.4) * 0.65);
        vec3 finalCol = mix(baseCol, uColorBoost, uBoostMix * 0.72) * filament;
        gl_FragColor = vec4(finalCol, crispCore * endsFade * uOpacity * camClear);
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;

  return {
    mesh,
    geometry,
    material,
    positions,
    segmentCount,
  };
}

/**
 * Updates one calligraphic wingtip-to-road Bezier ink stream in place (zero GC).
 */
export function syncInkBrushStream(
  stream: InkBrushStream,
  wingTip: THREE.Vector3,
  roadEdgeTarget: THREE.Vector3,
  backDir: THREE.Vector3,
  camPos: THREE.Vector3,
  elapsed: number,
  boostMix: number,
  opacity: number,
): void {
  stream.material.uniforms.uTime.value = elapsed;
  stream.material.uniforms.uBoostMix.value = boostMix;
  stream.material.uniforms.uOpacity.value = opacity;

  _bsP0.copy(wingTip);
  _bsP3.copy(roadEdgeTarget);

  // Control point 1 arches gracefully downward from the feather tip toward the road margin
  _bsP1.set(
    _bsP0.x + backDir.x * 0.42,
    _bsP0.y - 1.15 + backDir.y * 0.25,
    _bsP0.z + backDir.z * 0.42,
  );
  // Control point 2 glides smoothly onto the outer edge of the newly laid road ribbon
  _bsP2.set(
    _bsP3.x - backDir.x * 0.25,
    _bsP3.y + 0.55,
    _bsP3.z - backDir.z * 0.25,
  );

  const pos = stream.positions;
  const n = stream.segmentCount;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;
    const b0 = mt2 * mt;
    const b1 = 3 * mt2 * t;
    const b2 = 3 * mt * t2;
    const b3 = t2 * t;

    _bsCur.set(
      b0 * _bsP0.x + b1 * _bsP1.x + b2 * _bsP2.x + b3 * _bsP3.x,
      b0 * _bsP0.y + b1 * _bsP1.y + b2 * _bsP2.y + b3 * _bsP3.y,
      b0 * _bsP0.z + b1 * _bsP1.z + b2 * _bsP2.z + b3 * _bsP3.z,
    );

    if (i === 0) {
      _bsTang.subVectors(_bsP1, _bsP0);
    } else {
      _bsTang.subVectors(_bsCur, _bsPrev);
    }
    _bsPrev.copy(_bsCur);

    if (_bsTang.lengthSq() < 0.00001) {
      _bsTang.copy(backDir);
    } else {
      _bsTang.normalize();
    }

    _bsToCam.subVectors(camPos, _bsCur);
    if (_bsToCam.lengthSq() < 0.0001) {
      _bsSide.set(1, 0, 0);
    } else {
      _bsToCam.normalize();
      _bsSide.crossVectors(_bsTang, _bsToCam);
      if (_bsSide.lengthSq() < 0.0001) {
        _bsSide.set(1, 0, 0);
      } else {
        _bsSide.normalize();
      }
    }

    // Sleek calligraphic brush filament tapering smoothly into the painted road edge
    const hw = 0.045 + Math.sin(t * Math.PI) * 0.055 + t * 0.085;
    const vIdx = i * 6;
    pos[vIdx] = _bsCur.x - _bsSide.x * hw;
    pos[vIdx + 1] = _bsCur.y - _bsSide.y * hw;
    pos[vIdx + 2] = _bsCur.z - _bsSide.z * hw;
    pos[vIdx + 3] = _bsCur.x + _bsSide.x * hw;
    pos[vIdx + 4] = _bsCur.y + _bsSide.y * hw;
    pos[vIdx + 5] = _bsCur.z + _bsSide.z * hw;
  }

  (stream.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
}

/**
 * Translucent ascending spiral wind helix showing Sakura Thermal updraft columns.
 */
export function createThermalPlumeGroup(
  height: number,
  radius: number,
  colorHex = 0xf7c9d8,
): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float pulseA = fract(vUv.x * 3.0 - uTime * 0.62);
        float pulseB = fract(vUv.x * 5.0 - uTime * 0.95 + 0.35);
        float wispA = smoothstep(0.0, 0.26, pulseA) * (1.0 - smoothstep(0.45, 0.94, pulseA));
        float wispB = smoothstep(0.0, 0.2, pulseB) * (1.0 - smoothstep(0.35, 0.85, pulseB));
        float ends = sin(vUv.x * 3.14159);
        float softEdge = max(0.0001, sin(vUv.y * 3.14159));
        float core = pow(softEdge, 2.5);
        vec3 col = mix(uColor, vec3(1.0), core * 0.36);
        float alpha = (wispA * 0.32 + wispB * 0.16) * ends * softEdge;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  group.userData.shaderMat = mat;

  for (let s = 0; s < 2; s++) {
    const pts: THREE.Vector3[] = [];
    const steps = 22;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = t * Math.PI * 3.2 + s * Math.PI;
      const r = radius * (0.68 - t * 0.22);
      pts.push(new THREE.Vector3(Math.cos(angle) * r, t * height, Math.sin(angle) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.48, 6, false), mat);
    group.add(tube);
  }

  return group;
}

/**
 * Composite 5-part Sakura Tree (gnarled plum trunk, 3 sweeping limbs, layered sakura canopy puffs)
 * Pivoted at bottom-center (0, 0, 0) so it rests flush on terrain.
 */
export function createSakuraTreeGroup(
  seed: number,
  celStyle?: CelStyleOptions,
  aaaCtx?: AaaShaderContext,
): THREE.Group {
  const group = new THREE.Group();
  const sunDir = aaaCtx?.sunDir ?? DEFAULT_SUN_DIR;
  const uTime = aaaCtx?.uTime ?? FALLBACK_TIME;
  const trunkMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: celStyle.palette.trunkColor,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: 0x4f3d4a,
        roughness: 0.84,
        metalness: 0.04,
        normalMap: aaaCtx?.barkNormalTex ?? null,
        normalScale: new THREE.Vector2(0.85, 0.85),
      });

  const blossomPalette = celStyle
    ? celStyle.palette.foliageColors
    : [0xf8c6d6, 0xf3a7bf, 0xfce3ec];
  const leanX = Math.sin(seed * 3.1) * 0.65;
  const leanZ = Math.cos(seed * 2.3) * 0.65;
  const propOutMat = celStyle ? (celStyle.propOutlineMat ?? celStyle.outlineMat) : null;

  const makeSakuraCanopyMat = (colHex: number) => {
    const m = celStyle
      ? new THREE.MeshToonMaterial({
          color: colHex,
          gradientMap: celStyle.toonGradient,
        })
      : new THREE.MeshStandardMaterial({
          color: colHex,
          roughness: 0.78,
          metalness: 0.0,
        });
    enhanceFoliageMaterial(m, sunDir, uTime, {
      warmTintHex: 0xfff0f5,
      shadowTintHex: celStyle ? 0xc87498 : 0xbd7d9d,
      subsurfaceHex: 0xffd2e4,
      swayAmp: 0.14,
    });
    return m;
  };

  // Sculpted gnarled trunk + flared grounding root buttresses
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.45, 0),
    new THREE.Vector3(leanX * 0.4, 1.8, leanZ * 0.4),
    new THREE.Vector3(leanX, 3.85, leanZ),
  ]);
  const trunkMesh = new THREE.Mesh(
    new THREE.TubeGeometry(trunkCurve, celStyle ? 8 : 12, 0.32, celStyle ? 6 : 9, false),
    trunkMat,
  );
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  if (propOutMat) attachCelOutline(trunkMesh, propOutMat, true, true);
  group.add(trunkMesh);

  for (let r = 0; r < 3; r++) {
    const ang = (r / 3) * Math.PI * 2 + seed * 0.7;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * 0.14, 0.65, Math.sin(ang) * 0.14),
      new THREE.Vector3(Math.cos(ang) * 0.56, 0.1, Math.sin(ang) * 0.56),
      new THREE.Vector3(Math.cos(ang) * 0.85, -0.35, Math.sin(ang) * 0.85),
    ]);
    const rootMesh = new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 5, 0.14, 5, false), trunkMat);
    rootMesh.receiveShadow = true;
    group.add(rootMesh);
  }

  // 3 sweeping branches + lush multi-tuft painterly blossom clusters
  const branchOffsets = [
    { dx: 1.65, dy: 5.1, dz: 0.85, r: 1.85 },
    { dx: -1.45, dy: 4.8, dz: 1.15, r: 1.65 },
    { dx: 0.22, dy: 5.5, dz: -1.45, r: 1.95 },
  ];

  branchOffsets.forEach((b, idx) => {
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(leanX * 0.75, 2.8, leanZ * 0.75),
      new THREE.Vector3(leanX + b.dx * 0.6, b.dy - 0.7, leanZ + b.dz * 0.6),
      new THREE.Vector3(leanX + b.dx, b.dy, leanZ + b.dz),
    ]);
    const bMesh = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 6, 0.14, 6, false), trunkMat);
    bMesh.castShadow = true;
    if (propOutMat) attachCelOutline(bMesh, propOutMat, true, true);
    group.add(bMesh);

    const puffColor = blossomPalette[(idx + Math.floor(seed)) % blossomPalette.length];
    const puffMat = makeSakuraCanopyMat(puffColor);
    const puffGeo = new THREE.IcosahedronGeometry(b.r, celStyle ? 1 : 2);
    const puff = new THREE.Mesh(puffGeo, puffMat);
    puff.position.set(leanX + b.dx, b.dy + 0.35, leanZ + b.dz);
    puff.scale.set(1.26, 0.66, 1.22);
    puff.castShadow = true;
    puff.receiveShadow = true;
    if (propOutMat) attachCelOutline(puff, propOutMat, true, true);
    group.add(puff);

    // Secondary offset blossom sub-tuft for organic painterly silhouette
    const sub = new THREE.Mesh(new THREE.IcosahedronGeometry(b.r * 0.68, 1), puffMat);
    sub.position.set(
      leanX + b.dx * 1.28,
      b.dy + 0.65,
      leanZ + b.dz * 1.18,
    );
    sub.scale.set(1.22, 0.64, 1.18);
    sub.castShadow = true;
    sub.receiveShadow = true;
    group.add(sub);
  });

  // Sunlit tiered crown canopy
  const crownMat = makeSakuraCanopyMat(celStyle ? blossomPalette[0] : 0xfad8e3);
  const crown = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.12, celStyle ? 1 : 2),
    crownMat,
  );
  crown.position.set(leanX * 0.9, 5.85, leanZ * 0.9);
  crown.scale.set(1.36, 0.72, 1.32);
  crown.castShadow = true;
  crown.receiveShadow = true;
  if (propOutMat) attachCelOutline(crown, propOutMat, true, true);
  group.add(crown);

  const crestTuft = new THREE.Mesh(new THREE.IcosahedronGeometry(1.28, 1), crownMat);
  crestTuft.position.set(leanX * 0.9 + 0.55, 6.75, leanZ * 0.9 - 0.35);
  crestTuft.scale.set(1.3, 0.65, 1.25);
  group.add(crestTuft);

  return group;
}

/**
 * Composite Glacial Ice Archway with snow-capped top, glowing keystone crystal, and crystalline ice pillars.
 */
export function createIceArchGroup(
  span: number,
  height: number,
  celStyle?: CelStyleOptions,
  aaaCtx?: AaaShaderContext,
): THREE.Group {
  const group = new THREE.Group();
  const propOutMat = celStyle ? (celStyle.propOutlineMat ?? celStyle.outlineMat) : null;
  const sunDir = aaaCtx?.sunDir ?? DEFAULT_SUN_DIR;
  const uTime = aaaCtx?.uTime ?? FALLBACK_TIME;

  const iceMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: celStyle.palette.archPrimaryColor,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x99d2eb,
        roughness: 0.14,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });
  if (!celStyle) {
    enhanceCrystalMaterial(iceMat as THREE.MeshPhysicalMaterial, sunDir, uTime, 0x52c4f0, 0xe8fbff);
  }

  const snowCapMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: celStyle.palette.archCapColor,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: 0xf4f9fe,
        roughness: 0.82,
        metalness: 0.0,
      });

  // Sculpted arch curve
  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-span * 0.5, -2.5, 0),
    new THREE.Vector3(-span * 0.42, height * 0.55, 0.5),
    new THREE.Vector3(0, height, 0),
    new THREE.Vector3(span * 0.42, height * 0.55, -0.5),
    new THREE.Vector3(span * 0.5, -2.5, 0),
  ]);

  const archMesh = new THREE.Mesh(
    new THREE.TubeGeometry(archCurve, celStyle ? 16 : 26, 2.2, celStyle ? 6 : 8, false),
    iceMat,
  );
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  if (propOutMat) attachCelOutline(archMesh, propOutMat, true, true);
  group.add(archMesh);

  // Snow cap ridge along top crest
  const capCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-span * 0.28, height * 0.78, 0.2),
    new THREE.Vector3(0, height + 1.25, 0),
    new THREE.Vector3(span * 0.28, height * 0.78, -0.2),
  ]);
  const capMesh = new THREE.Mesh(new THREE.TubeGeometry(capCurve, 14, 1.35, 7, false), snowCapMat);
  capMesh.scale.set(1, 0.65, 1.15);
  capMesh.receiveShadow = true;
  if (propOutMat) attachCelOutline(capMesh, propOutMat, true, true);
  group.add(capMesh);

  // Luminous hanging ice keystone diamond under the crown
  const keyGemMat = new THREE.MeshStandardMaterial({
    color: 0xbaf0ff,
    emissive: new THREE.Color(0x6ad4f8),
    emissiveIntensity: 0.85,
    roughness: 0.12,
    metalness: 0.15,
  });
  const keyGem = new THREE.Mesh(new THREE.OctahedronGeometry(1.45, 0), keyGemMat);
  keyGem.position.set(0, height - 2.6, 0);
  keyGem.scale.set(0.7, 1.55, 0.7);
  group.add(keyGem);

  // Flanking multi-shard crystalline base clusters
  const shardClusterGeo = createCrystalClusterGeometry();
  for (const side of [-1, 1]) {
    const cluster = new THREE.Mesh(shardClusterGeo, iceMat);
    cluster.position.set(side * (span * 0.52), -0.6, 1.2 * side);
    cluster.scale.setScalar(1.85);
    cluster.rotation.y = side * 0.7;
    cluster.rotation.z = side * -0.14;
    cluster.castShadow = true;
    if (propOutMat) attachCelOutline(cluster, propOutMat, true, true);
    group.add(cluster);
  }

  return group;
}

/**
 * Lush sunlit Emerald/Jade nature tree with layered painterly foliage canopies, bark normals & wind sway.
 */
export function createMeadowTreeGroup(
  seed: number,
  celStyle?: CelStyleOptions,
  aaaCtx?: AaaShaderContext,
): THREE.Group {
  const group = new THREE.Group();
  const propOutMat = celStyle ? (celStyle.propOutlineMat ?? celStyle.outlineMat) : null;
  const sunDir = aaaCtx?.sunDir ?? DEFAULT_SUN_DIR;
  const uTime = aaaCtx?.uTime ?? FALLBACK_TIME;

  const trunkMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: celStyle.palette.trunkColor,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: 0x66442f,
        roughness: 0.88,
        metalness: 0.02,
        normalMap: aaaCtx?.barkNormalTex ?? null,
        normalScale: new THREE.Vector2(0.95, 0.95),
      });

  const foliagePalette = celStyle
    ? celStyle.palette.foliageColors
    : [0x2f9148, 0x42a84e, 0x5ec049, 0x267c4c];
  const leanX = Math.sin(seed * 2.7) * 0.55;
  const leanZ = Math.cos(seed * 2.1) * 0.55;

  const makeLeafMat = (colHex: number) => {
    const m = celStyle
      ? new THREE.MeshToonMaterial({
          color: colHex,
          gradientMap: celStyle.toonGradient,
        })
      : new THREE.MeshStandardMaterial({
          color: colHex,
          roughness: 0.78,
          metalness: 0.0,
        });
    enhanceFoliageMaterial(m, sunDir, uTime, {
      warmTintHex: 0xa6e35c,
      shadowTintHex: celStyle ? 0x165944 : 0x1a4f46,
      subsurfaceHex: 0x9cf05a,
      swayAmp: 0.15,
    });
    return m;
  };

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.45, 0),
    new THREE.Vector3(leanX * 0.4, 1.9, leanZ * 0.4),
    new THREE.Vector3(leanX, 4.15, leanZ),
  ]);
  const trunkMesh = new THREE.Mesh(
    new THREE.TubeGeometry(trunkCurve, celStyle ? 8 : 12, 0.34, celStyle ? 6 : 9, false),
    trunkMat,
  );
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  if (propOutMat) attachCelOutline(trunkMesh, propOutMat, true, true);
  group.add(trunkMesh);

  for (let r = 0; r < 3; r++) {
    const ang = (r / 3) * Math.PI * 2 + seed;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * 0.16, 0.7, Math.sin(ang) * 0.16),
      new THREE.Vector3(Math.cos(ang) * 0.62, 0.1, Math.sin(ang) * 0.62),
      new THREE.Vector3(Math.cos(ang) * 0.92, -0.35, Math.sin(ang) * 0.92),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 5, 0.15, 5, false), trunkMat));
  }

  const branchOffsets = [
    { dx: 1.75, dy: 5.2, dz: 0.92, r: 2.0 },
    { dx: -1.55, dy: 4.9, dz: 1.12, r: 1.85 },
    { dx: 0.32, dy: 5.6, dz: -1.52, r: 2.1 },
  ];

  branchOffsets.forEach((b, idx) => {
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(leanX * 0.75, 2.9, leanZ * 0.75),
      new THREE.Vector3(leanX + b.dx * 0.6, b.dy - 0.7, leanZ + b.dz * 0.6),
      new THREE.Vector3(leanX + b.dx, b.dy, leanZ + b.dz),
    ]);
    const bMesh = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 6, 0.14, 6, false), trunkMat);
    bMesh.castShadow = true;
    if (propOutMat) attachCelOutline(bMesh, propOutMat, true, true);
    group.add(bMesh);

    const puffColor = foliagePalette[(idx + Math.floor(seed)) % foliagePalette.length];
    const puffMat = makeLeafMat(puffColor);
    const puff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(b.r, celStyle ? 1 : 2),
      puffMat,
    );
    puff.position.set(leanX + b.dx, b.dy + 0.35, leanZ + b.dz);
    puff.scale.set(1.24, 0.76, 1.2);
    puff.castShadow = true;
    puff.receiveShadow = true;
    if (propOutMat) attachCelOutline(puff, propOutMat, true, true);
    group.add(puff);

    const sub = new THREE.Mesh(new THREE.IcosahedronGeometry(b.r * 0.66, 1), puffMat);
    sub.position.set(leanX + b.dx * 1.25, b.dy + 0.75, leanZ + b.dz * 1.15);
    sub.scale.set(1.2, 0.72, 1.15);
    sub.castShadow = true;
    group.add(sub);
  });

  // Sunlit crown + golden wild-blossom highlight tuft
  const crownMat = makeLeafMat(celStyle ? foliagePalette[1 % foliagePalette.length] : 0x4fb348);
  const crown = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.25, celStyle ? 1 : 2),
    crownMat,
  );
  crown.position.set(leanX * 0.9, 6.0, leanZ * 0.9);
  crown.scale.set(1.32, 0.78, 1.28);
  crown.castShadow = true;
  crown.receiveShadow = true;
  if (propOutMat) attachCelOutline(crown, propOutMat, true, true);
  group.add(crown);

  if (seed % 2 === 0) {
    const bloomMat = celStyle
      ? new THREE.MeshToonMaterial({
          color: celStyle.palette.petalColor,
          gradientMap: celStyle.toonGradient,
        })
      : new THREE.MeshStandardMaterial({
          color: 0xfad25a,
          roughness: 0.72,
        });
    enhanceFoliageMaterial(bloomMat, sunDir, uTime, {
      warmTintHex: 0xfff5b0,
      shadowTintHex: 0xd99b2e,
      subsurfaceHex: 0xffe888,
      swayAmp: 0.14,
    });
    const bloom = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.92, 1),
      bloomMat,
    );
    bloom.position.set(leanX + 1.1, 6.8, leanZ + 0.4);
    bloom.scale.set(1.22, 0.75, 1.12);
    if (propOutMat) attachCelOutline(bloom, propOutMat, true, true);
    group.add(bloom);
  }

  return group;
}

/**
 * Mossy warm carved limestone archway for Emerald Meadow islands.
 */
export function createMossyArchGroup(
  span: number,
  height: number,
  celStyle?: CelStyleOptions,
  aaaCtx?: AaaShaderContext,
): THREE.Group {
  const group = new THREE.Group();
  const propOutMat = celStyle ? (celStyle.propOutlineMat ?? celStyle.outlineMat) : null;
  const sunDir = aaaCtx?.sunDir ?? DEFAULT_SUN_DIR;
  const uTime = aaaCtx?.uTime ?? FALLBACK_TIME;

  const stoneMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: celStyle.palette.archPrimaryColor,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: 0xa69f89,
        roughness: 0.82,
        metalness: 0.04,
        normalMap: aaaCtx?.stoneNormalTex ?? null,
        normalScale: new THREE.Vector2(0.85, 0.85),
      });

  const mossCapMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: celStyle.palette.archCapColor,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: 0x3e9449,
        roughness: 0.84,
        metalness: 0.0,
      });
  enhanceFoliageMaterial(mossCapMat, sunDir, uTime, {
    warmTintHex: 0x9ce058,
    shadowTintHex: 0x1d5e3a,
    subsurfaceHex: 0x8ef066,
    swayAmp: 0.04,
  });

  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-span * 0.5, -2.5, 0),
    new THREE.Vector3(-span * 0.42, height * 0.55, 0.5),
    new THREE.Vector3(0, height, 0),
    new THREE.Vector3(span * 0.42, height * 0.55, -0.5),
    new THREE.Vector3(span * 0.5, -2.5, 0),
  ]);

  const archMesh = new THREE.Mesh(
    new THREE.TubeGeometry(archCurve, celStyle ? 16 : 26, 2.2, celStyle ? 6 : 8, false),
    stoneMat,
  );
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  if (propOutMat) attachCelOutline(archMesh, propOutMat, true, true);
  group.add(archMesh);

  const capCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-span * 0.3, height * 0.76, 0.2),
    new THREE.Vector3(0, height + 1.25, 0),
    new THREE.Vector3(span * 0.3, height * 0.76, -0.2),
  ]);
  const capMesh = new THREE.Mesh(new THREE.TubeGeometry(capCurve, 14, 1.4, 7, false), mossCapMat);
  capMesh.scale.set(1, 0.65, 1.15);
  capMesh.receiveShadow = true;
  if (propOutMat) attachCelOutline(capMesh, propOutMat, true, true);
  group.add(capMesh);

  // Hanging jade sanctuary spirit lantern crystal
  const jadeMat = new THREE.MeshPhysicalMaterial({
    color: 0x62f0bc,
    emissive: new THREE.Color(0x2eb886),
    emissiveIntensity: 0.8,
    roughness: 0.14,
    clearcoat: 1.0,
  });
  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(1.35, 0), jadeMat);
  lantern.position.set(0, height - 2.6, 0);
  lantern.scale.set(0.75, 1.45, 0.75);
  group.add(lantern);

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.85, 2.55, 8.8, 8),
      stoneMat,
    );
    pillar.position.set(side * (span * 0.52), 2.0, 1.1 * side);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    if (propOutMat) attachCelOutline(pillar, propOutMat, true, true);
    group.add(pillar);
  }

  return group;
}

/**
 * Coastal Horizon Umbrella-Pine & Golden Blossom Tree for Azure Horizon islands.
 */
export function createAzureTreeGroup(
  seed: number,
  celStyle?: CelStyleOptions,
  aaaCtx?: AaaShaderContext,
): THREE.Group {
  const group = new THREE.Group();
  const propOutMat = celStyle ? (celStyle.propOutlineMat ?? celStyle.outlineMat) : null;
  const sunDir = aaaCtx?.sunDir ?? DEFAULT_SUN_DIR;
  const uTime = aaaCtx?.uTime ?? FALLBACK_TIME;

  const trunkMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: celStyle.palette.trunkColor,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: 0x734a30,
        roughness: 0.86,
        metalness: 0.02,
        normalMap: aaaCtx?.barkNormalTex ?? null,
        normalScale: new THREE.Vector2(0.9, 0.9),
      });

  const foliagePalette = celStyle
    ? celStyle.palette.foliageColors
    : [0x2fa86e, 0x4bc97d, 0x218c6c, 0xf2c955];
  const leanX = Math.sin(seed * 2.5) * 0.72;
  const leanZ = Math.cos(seed * 1.9) * 0.72;

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.45, 0),
    new THREE.Vector3(leanX * 0.45, 2.3, leanZ * 0.45),
    new THREE.Vector3(leanX, 4.9, leanZ),
  ]);
  const trunkMesh = new THREE.Mesh(
    new THREE.TubeGeometry(trunkCurve, celStyle ? 8 : 12, 0.3, celStyle ? 6 : 8, false),
    trunkMat,
  );
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  if (propOutMat) attachCelOutline(trunkMesh, propOutMat, true, true);
  group.add(trunkMesh);

  // Tiered umbrella canopy discs with backlit painterly leaf shader
  const tiers = [
    { ox: -1.35, oy: 4.9, oz: 0.9, r: 2.15 },
    { ox: 1.45, oy: 5.4, oz: -0.75, r: 2.05 },
    { ox: 0.0, oy: 6.3, oz: 0.0, r: 2.5 },
  ];
  tiers.forEach((tier, idx) => {
    const col = foliagePalette[(idx + Math.floor(seed)) % 3];
    const canopyMat = celStyle
      ? new THREE.MeshToonMaterial({
          color: col,
          gradientMap: celStyle.toonGradient,
        })
      : new THREE.MeshStandardMaterial({
          color: col,
          roughness: 0.78,
          metalness: 0.0,
        });
    enhanceFoliageMaterial(canopyMat, sunDir, uTime, {
      warmTintHex: 0x9cf0a8,
      shadowTintHex: 0x165e54,
      subsurfaceHex: 0x8ef5c8,
      swayAmp: 0.14,
    });
    const puff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(tier.r, celStyle ? 1 : 2),
      canopyMat,
    );
    puff.position.set(leanX + tier.ox, tier.oy, leanZ + tier.oz);
    puff.scale.set(1.42, 0.56, 1.38);
    puff.castShadow = true;
    puff.receiveShadow = true;
    if (propOutMat) attachCelOutline(puff, propOutMat, true, true);
    group.add(puff);
  });

  if (seed % 2 === 0) {
    const bloomMat = celStyle
      ? new THREE.MeshToonMaterial({
          color: celStyle.palette.petalColor,
          gradientMap: celStyle.toonGradient,
        })
      : new THREE.MeshStandardMaterial({
          color: 0xffd166,
          roughness: 0.72,
        });
    enhanceFoliageMaterial(bloomMat, sunDir, uTime, {
      warmTintHex: 0xfff3b8,
      shadowTintHex: 0xd49635,
      subsurfaceHex: 0xffe590,
      swayAmp: 0.12,
    });
    const crest = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.95, 1),
      bloomMat,
    );
    crest.position.set(leanX + 0.6, 7.15, leanZ - 0.35);
    crest.scale.set(1.25, 0.65, 1.2);
    if (propOutMat) attachCelOutline(crest, propOutMat, true, true);
    group.add(crest);
  }

  return group;
}

/**
 * Grand Sunlit Sandstone & Jade Sky-Shrine Archway for Azure Horizon sanctuary landmarks.
 */
export function createSkyShrineArchGroup(
  span: number,
  height: number,
  celStyle?: CelStyleOptions,
  aaaCtx?: AaaShaderContext,
): THREE.Group {
  const group = new THREE.Group();
  const propOutMat = celStyle ? (celStyle.propOutlineMat ?? celStyle.outlineMat) : null;
  const sunDir = aaaCtx?.sunDir ?? DEFAULT_SUN_DIR;
  const uTime = aaaCtx?.uTime ?? FALLBACK_TIME;

  const stoneMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: celStyle.palette.archPrimaryColor,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: 0xe0bc86,
        roughness: 0.78,
        metalness: 0.05,
        normalMap: aaaCtx?.stoneNormalTex ?? null,
        normalScale: new THREE.Vector2(0.82, 0.82),
      });

  const jadeCapMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: celStyle.palette.archCapColor,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: 0x30a872,
        roughness: 0.74,
        metalness: 0.08,
      });

  const goldTrimMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: celStyle.palette.petalColor,
        emissive: new THREE.Color(celStyle.palette.petalColor),
        emissiveIntensity: 0.25,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xf8cc60,
        roughness: 0.22,
        metalness: 0.72,
        clearcoat: 0.8,
        emissive: new THREE.Color(0xc98824),
        emissiveIntensity: 0.28,
      });
  if (!celStyle) {
    enhanceCrystalMaterial(goldTrimMat as THREE.MeshPhysicalMaterial, sunDir, uTime, 0xffd260, 0xfff4c4);
  }

  // Sweeping twin-curve canyon sanctuary arch
  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-span * 0.54, -3.0, 0),
    new THREE.Vector3(-span * 0.44, height * 0.58, 0.4),
    new THREE.Vector3(0, height * 1.05, 0),
    new THREE.Vector3(span * 0.44, height * 0.58, -0.4),
    new THREE.Vector3(span * 0.54, -3.0, 0),
  ]);
  const archMesh = new THREE.Mesh(
    new THREE.TubeGeometry(archCurve, celStyle ? 18 : 26, 2.55, celStyle ? 6 : 8, false),
    stoneMat,
  );
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  if (propOutMat) attachCelOutline(archMesh, propOutMat, true, true);
  group.add(archMesh);

  // Jade terrace mantle along the upper crest
  const capCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-span * 0.34, height * 0.78, 0.2),
    new THREE.Vector3(0, height * 1.11, 0),
    new THREE.Vector3(span * 0.34, height * 0.78, -0.2),
  ]);
  const capMesh = new THREE.Mesh(new THREE.TubeGeometry(capCurve, 14, 1.5, 7, false), jadeCapMat);
  capMesh.scale.set(1, 0.62, 1.18);
  capMesh.receiveShadow = true;
  if (propOutMat) attachCelOutline(capMesh, propOutMat, true, true);
  group.add(capMesh);

  // Floating Golden Sky-Crest Diamond perched above apex
  const sunDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(2.3, 0), goldTrimMat);
  sunDiamond.position.set(0, height * 1.18 + 2.8, 0);
  sunDiamond.scale.set(0.85, 1.48, 0.85);
  if (propOutMat) attachCelOutline(sunDiamond, propOutMat, true, true);
  group.add(sunDiamond);

  // Flanking carved stone obelisks
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.9, 10.5, 8), stoneMat);
    pillar.position.set(side * (span * 0.55), 2.8, 0.8 * side);
    pillar.rotation.z = side * -0.1;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    if (propOutMat) attachCelOutline(pillar, propOutMat, true, true);
    group.add(pillar);

    const finial = new THREE.Mesh(new THREE.ConeGeometry(1.3, 3.2, 6), goldTrimMat);
    finial.position.set(side * (span * 0.58), 9.4, 0.8 * side);
    finial.rotation.z = side * -0.1;
    if (propOutMat) attachCelOutline(finial, propOutMat, true, true);
    group.add(finial);
  }

  return group;
}

export interface GateThemeColors {
  frameColor: number;
  crestColor: number;
  recommendedColor: number;
  recommendedEmissive: number;
  idleColor: number;
  idleEmissive: number;
}

const DEFAULT_GATE_COLORS: GateThemeColors = {
  frameColor: 0xdbe9f4,
  crestColor: 0xf4b6c8,
  recommendedColor: 0xf6c1d1,
  recommendedEmissive: 0xee96b2,
  idleColor: 0xa5ddf2,
  idleEmissive: 0x7ac7e8,
};

/**
 * Composite 5-part Floating Spirit Wind Gate (stone/ice crescent frame + luminous wind ring + crest accents).
 */
export function createWindGateGroup(
  radius: number,
  isRecommended: boolean,
  colors: GateThemeColors = DEFAULT_GATE_COLORS,
  celStyle?: CelStyleOptions,
): GateVisual {
  const group = new THREE.Group();
  const propOutMat = celStyle ? (celStyle.propOutlineMat ?? celStyle.outlineMat) : null;

  const frameMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: colors.frameColor,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshPhysicalMaterial({
        color: colors.frameColor,
        roughness: 0.42,
        metalness: 0.08,
        clearcoat: 0.4,
      });

  const haloMat = new THREE.MeshStandardMaterial({
    color: isRecommended ? colors.recommendedColor : colors.idleColor,
    emissive: new THREE.Color(isRecommended ? colors.recommendedEmissive : colors.idleEmissive),
    emissiveIntensity: celStyle ? (isRecommended ? 1.1 : 0.72) : isRecommended ? 0.75 : 0.45,
    roughness: 0.2,
    transparent: true,
    opacity: celStyle ? 0.96 : 0.88,
  });

  // Outer stone/ice ring
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius, celStyle ? 0.42 : 0.36, 10, celStyle ? 28 : 36),
    frameMat,
  );
  outerRing.castShadow = true;
  if (propOutMat) attachCelOutline(outerRing, propOutMat, true, false);
  group.add(outerRing);

  // Inner luminous wind halo
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.65, 0.18, 10, 32), haloMat);
  group.add(haloRing);

  // Subtle translucent inner wind veil
  const innerHalo = new THREE.Mesh(
    new THREE.RingGeometry(radius - 1.8, radius - 0.7, 32),
    new THREE.MeshBasicMaterial({
      color: isRecommended ? colors.recommendedColor : colors.idleColor,
      transparent: true,
      opacity: isRecommended ? (celStyle ? 0.36 : 0.24) : celStyle ? 0.2 : 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  group.add(innerHalo);

  // 2 top crest fins
  const crestMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: colors.crestColor,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: colors.crestColor,
        roughness: 0.6,
      });
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.48, 2.3, 5), crestMat);
    fin.position.set(side * (radius * 0.48), radius * 0.92, 0);
    fin.rotation.z = side * -0.55;
    if (propOutMat) attachCelOutline(fin, propOutMat, true, true);
    group.add(fin);
  }

  return {
    group,
    haloRing,
    innerHalo,
    haloMat,
    passed: false,
    recommended: isRecommended,
    pulseScale: 1,
  };
}

/**
 * Composite luminous Floating Breeze Ring (boost hoop) placed along scenic lines.
 */
export function createBreezeRingGroup(
  radius: number,
  ringColor: number,
  accentColor: number,
  celStyle?: CelStyleOptions,
): BreezeRingVisual {
  const group = new THREE.Group();
  const propOutMat = celStyle ? (celStyle.propOutlineMat ?? celStyle.outlineMat) : null;

  const ringMat = new THREE.MeshStandardMaterial({
    color: ringColor,
    emissive: new THREE.Color(accentColor),
    emissiveIntensity: celStyle ? 1.0 : 0.72,
    roughness: 0.22,
    transparent: true,
    opacity: celStyle ? 0.95 : 0.86,
  });

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.22, 10, 28), ringMat);
  if (propOutMat) attachCelOutline(outerRing, propOutMat, true, false);
  group.add(outerRing);

  const innerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(ringColor),
    emissiveIntensity: 0.9,
    roughness: 0.15,
    transparent: true,
    opacity: celStyle ? 0.9 : 0.75,
  });
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.55, 0.09, 8, 28), innerMat);
  group.add(innerRing);

  const veilMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: celStyle ? 0.22 : 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const veil = new THREE.Mesh(new THREE.RingGeometry(radius - 1.25, radius - 0.5, 28), veilMat);
  group.add(veil);

  // 3 delicate wind-vane fins spaced around hoop
  const finMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: accentColor,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: accentColor,
        emissive: new THREE.Color(accentColor),
        emissiveIntensity: 0.4,
        roughness: 0.4,
      });
  const finGeo = new THREE.ConeGeometry(0.26, 1.2, 5);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.position.set(Math.cos(a) * (radius + 0.42), Math.sin(a) * (radius + 0.42), 0);
    fin.rotation.z = a - Math.PI / 2;
    if (propOutMat) attachCelOutline(fin, propOutMat, true, true);
    group.add(fin);
  }

  return {
    group,
    innerRing,
    outerRing,
    ringMat,
    veilMat,
    pulseScale: 1,
    baseY: 0,
  };
}

/**
 * Shimmering water-surface mist vortex rising softly from open lagoons.
 */
export function createLagoonDraftGroup(
  height: number,
  radius: number,
  colorHex: number,
): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float pulse = fract(vUv.x * 2.8 - uTime * 0.72);
        float shimmer = 0.82 + 0.18 * sin(vUv.x * 16.0 - uTime * 2.4);
        float wisp = smoothstep(0.0, 0.22, pulse) * (1.0 - smoothstep(0.42, 0.94, pulse));
        float ends = sin(vUv.x * 3.14159);
        float softEdge = max(0.0001, sin(vUv.y * 3.14159));
        vec3 col = mix(uColor, vec3(0.95, 1.0, 1.0), pow(softEdge, 2.4) * 0.42);
        gl_FragColor = vec4(col, wisp * ends * softEdge * shimmer * 0.3);
      }
    `,
  });
  group.userData.shaderMat = mat;

  for (let s = 0; s < 2; s++) {
    const pts: THREE.Vector3[] = [];
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = t * Math.PI * 2.5 + s * Math.PI;
      const r = radius * (0.72 - t * 0.3);
      pts.push(new THREE.Vector3(Math.cos(angle) * r, t * height, Math.sin(angle) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.42, 6, false), mat);
    group.add(tube);
  }

  return group;
}

export interface SciFiCarWaterMorphHandles {
  wheelTiltPivots: [THREE.Group, THREE.Group, THREE.Group, THREE.Group];
  hydroFinLeft: THREE.Group;
  hydroFinRight: THREE.Group;
  dorsalHydroFin: THREE.Mesh;
  aquaShellMesh: THREE.Mesh;
  aquaShellMat: THREE.MeshBasicMaterial;
  morphRing: THREE.Mesh;
  morphRingMat: THREE.MeshBasicMaterial;
  hydroTurbineGlowMat: THREE.MeshBasicMaterial;
  cyanNeonMat: THREE.MeshStandardMaterial;
  baseTrimHex: number;
  baseAccentHex: number;
}

export interface SpiritKartRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  driverGroup: THREE.Group;
  activeWingPivot: THREE.Group;
  wheels: THREE.Group[];
  frontWheelSteerPivots: [THREE.Group, THREE.Group];
  brakeLightsMat: THREE.MeshStandardMaterial;
  brakeDiscMat: THREE.MeshStandardMaterial;
  exhaustFlames: [THREE.Mesh, THREE.Mesh];
  exhaustInnerFlames: [THREE.Mesh, THREE.Mesh];
  exhaustMat: THREE.MeshBasicMaterial;
  exhaustInnerMat: THREE.MeshBasicMaterial;
  exhaustPlasmaMat: THREE.ShaderMaterial;
  exhaustTurbines: [THREE.Group, THREE.Group];
  driverScarf: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  underGlowMat: THREE.MeshBasicMaterial;
  bodyMat?: THREE.MeshPhysicalMaterial | THREE.MeshToonMaterial;
  sciFiMorph?: SciFiCarWaterMorphHandles;
}

export interface KartLiveryColors {
  bodyHex: number;
  trimHex: number;
  accentHex: number;
}

export function createCuteSpiritKart(
  isMeadow: boolean,
  shadowTex: THREE.CanvasTexture,
  celStyle?: CelStyleOptions,
  livery?: KartLiveryColors,
  aaaCtx?: AaaShaderContext,
): SpiritKartRig {
  const root = new THREE.Group();
  root.scale.setScalar(0.68);
  const chassisGroup = new THREE.Group();
  chassisGroup.position.y = 0.42;
  root.add(chassisGroup);

  const propOutMat = celStyle ? (celStyle.propOutlineMat ?? celStyle.outlineMat) : null;
  const sunDir = aaaCtx?.sunDir ?? DEFAULT_SUN_DIR;

  const bodyColorHex = livery
    ? livery.bodyHex
    : celStyle
      ? celStyle.palette.spiritBodyColor
      : isMeadow
        ? 0xf7fbf2
        : 0xf6faff;
  const trimColorHex = livery
    ? livery.trimHex
    : celStyle
      ? celStyle.palette.spiritAccentColor
      : isMeadow
        ? 0x3ec896
        : 0xf27ea8;
  const accentColorHex = livery ? livery.accentHex : celStyle ? 0xffd25a : 0xf6ca5e;

  const bodyMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: bodyColorHex,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshPhysicalMaterial({
        color: bodyColorHex,
        roughness: 0.16,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });
  if (!celStyle) {
    enhanceAutomotivePaintMaterial(
      bodyMat as THREE.MeshPhysicalMaterial,
      sunDir,
      0xfff8f2,
      0xcfeaff,
    );
  }

  const trimMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: trimColorHex,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshPhysicalMaterial({
        color: trimColorHex,
        roughness: 0.22,
        metalness: 0.34,
        clearcoat: 0.92,
        clearcoatRoughness: 0.1,
        emissive: new THREE.Color(trimColorHex).multiplyScalar(0.55),
        emissiveIntensity: 0.24,
      });
  if (!celStyle) {
    enhanceAutomotivePaintMaterial(
      trimMat as THREE.MeshPhysicalMaterial,
      sunDir,
      0xffffff,
      trimColorHex,
    );
  }

  const carbonMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: 0x1c2436,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: 0x202938,
        roughness: 0.44,
        metalness: 0.44,
      });

  const goldAccentMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: accentColorHex,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: accentColorHex,
        roughness: 0.22,
        metalness: 0.84,
        emissive: new THREE.Color(accentColorHex).multiplyScalar(0.55),
        emissiveIntensity: 0.22,
      });

  const canopyMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: celStyle.palette.spiritAntlerColor,
        gradientMap: celStyle.toonGradient,
        transparent: true,
        opacity: 0.78,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x9ce8ff,
        roughness: 0.05,
        metalness: 0.16,
        transparent: true,
        opacity: 0.74,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      });

  const rubberMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: 0x1a2030,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: aaaCtx?.tireTreadTex ?? null,
        roughness: 0.82,
        metalness: 0.08,
      });
  if (!celStyle && !aaaCtx?.tireTreadTex) {
    (rubberMat as THREE.MeshStandardMaterial).color.setHex(0x1f2733);
  }

  const rimMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: 0xf4f8ff,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: 0xeef3fa,
        roughness: 0.16,
        metalness: 0.88,
      });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: trimColorHex,
    emissive: new THREE.Color(trimColorHex),
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.55,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e2,
    emissive: new THREE.Color(0xffe194),
    emissiveIntensity: 1.65,
    roughness: 0.12,
  });

  const brakeLightsMat = new THREE.MeshStandardMaterial({
    color: 0xff546e,
    emissive: new THREE.Color(0xf02448),
    emissiveIntensity: 0.48,
    roughness: 0.16,
  });

  const brakeDiscMat = new THREE.MeshStandardMaterial({
    color: 0x3b4250,
    emissive: new THREE.Color(0xff5218),
    emissiveIntensity: 0.0,
    roughness: 0.34,
    metalness: 0.78,
  });

  const underGlowMat = new THREE.MeshBasicMaterial({
    color: isMeadow ? 0x42f5c8 : 0x48e5ff,
    transparent: true,
    opacity: 0.62,
  });

  // 1. Primary Silhouette: Sculpted Chamfered GT Racing Monocoque Hull + Nose Cone
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.56, -1.55);
  hullShape.quadraticCurveTo(0, -1.92, 0.56, -1.55);
  hullShape.bezierCurveTo(0.84, -1.02, 0.9, -0.5, 0.94, 0.78);
  hullShape.quadraticCurveTo(0.78, 1.46, 0.52, 1.54);
  hullShape.lineTo(-0.52, 1.54);
  hullShape.quadraticCurveTo(-0.78, 1.46, -0.94, 0.78);
  hullShape.bezierCurveTo(-0.9, -0.5, -0.84, -1.02, -0.56, -1.55);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    steps: 1,
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.13,
    bevelSegments: 5,
  });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 0.31, 0);
  const hullMesh = new THREE.Mesh(hullGeo, bodyMat);
  hullMesh.castShadow = true;
  if (propOutMat) attachCelOutline(hullMesh, propOutMat, true, true);
  chassisGroup.add(hullMesh);

  // Sculpted tapered central aero hood ridge & racing stripe
  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(-0.14, -0.72);
  hoodShape.quadraticCurveTo(0, -0.82, 0.14, -0.72);
  hoodShape.lineTo(0.24, 0.68);
  hoodShape.lineTo(-0.24, 0.68);
  hoodShape.closePath();
  const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
    steps: 1,
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 3,
  });
  hoodGeo.rotateX(Math.PI / 2);
  const hoodCrest = new THREE.Mesh(hoodGeo, trimMat);
  hoodCrest.position.set(0, 0.42, -0.8);
  hoodCrest.rotation.x = 0.08;
  if (propOutMat) attachCelOutline(hoodCrest, propOutMat, true, true);
  chassisGroup.add(hoodCrest);

  // 2. Carbon Front Aero Splitter, Swept Canards & Rear Venturi Diffuser
  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.065, 0.56), carbonMat);
  frontSplitter.position.set(0, 0.03, -1.52);
  if (propOutMat) attachCelOutline(frontSplitter, propOutMat, true, true);
  chassisGroup.add(frontSplitter);

  const splitterLip = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.035, 0.14), trimMat);
  splitterLip.position.set(0, 0.045, -1.78);
  chassisGroup.add(splitterLip);

  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.15, 0.42), carbonMat);
  rearDiffuser.position.set(0, 0.06, 1.5);
  chassisGroup.add(rearDiffuser);

  for (const sx of [-0.52, -0.26, 0, 0.26, 0.52]) {
    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.19, 0.46), carbonMat);
    strake.position.set(sx, 0.05, 1.54);
    chassisGroup.add(strake);
  }

  // 3. Sculpted Beveled Aero Sidepods (replaces boxy cubes!) + Intake Scoops + Luminous Hydro-Rails
  const sidepodShape = new THREE.Shape();
  sidepodShape.moveTo(-0.15, -0.76);
  sidepodShape.quadraticCurveTo(0.18, -0.72, 0.21, -0.15);
  sidepodShape.quadraticCurveTo(0.22, 0.52, 0.04, 0.78);
  sidepodShape.lineTo(-0.18, 0.74);
  sidepodShape.lineTo(-0.18, -0.72);
  sidepodShape.closePath();
  const sidepodGeo = new THREE.ExtrudeGeometry(sidepodShape, {
    steps: 1,
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  sidepodGeo.rotateX(Math.PI / 2);

  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(sidepodGeo, bodyMat);
    pod.position.set(side * 0.94, 0.30, 0.08);
    if (side === -1) pod.scale.x = -1;
    pod.castShadow = true;
    if (propOutMat) attachCelOutline(pod, propOutMat, true, true);
    chassisGroup.add(pod);

    const podAccent = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, 1.32), trimMat);
    podAccent.position.set(side * 1.13, 0.23, 0.05);
    chassisGroup.add(podAccent);

    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.20, 0.14), carbonMat);
    intake.position.set(side * 0.94, 0.19, -0.68);
    chassisGroup.add(intake);

    // Luminous hydro-fin strip along lower rocker (glows brightly underwater & on boost)
    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 1.56), underGlowMat);
    glowStrip.position.set(side * 1.13, 0.05, 0.06);
    chassisGroup.add(glowStrip);
  }

  // 4. Recessed Dark Cockpit Tub, Wraparound Aero Windscreen & Roll Hoop
  const cockpitTub = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.52, 0.28, 16), carbonMat);
  cockpitTub.scale.set(1.0, 1.0, 1.38);
  cockpitTub.position.set(0, 0.34, 0.04);
  chassisGroup.add(cockpitTub);

  const windscreen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.68, 0.36, 22, 1, true, Math.PI * 0.62, Math.PI * 0.76),
    canopyMat,
  );
  windscreen.scale.set(0.96, 1.0, 1.24);
  windscreen.position.set(0, 0.52, -0.14);
  windscreen.rotation.x = -0.22;
  chassisGroup.add(windscreen);

  const rollHoop = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.065, 10, 20, Math.PI),
    goldAccentMat,
  );
  rollHoop.position.set(0, 0.56, 0.54);
  if (propOutMat) attachCelOutline(rollHoop, propOutMat, true, false);
  chassisGroup.add(rollHoop);

  // 5. Stylized Spirit Driver with Racing Goggles, Curved Antlers & Animated Flowing Scarf
  const driverGroup = new THREE.Group();
  driverGroup.position.set(0, 0.58, 0.06);
  chassisGroup.add(driverGroup);

  const driverHead = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 16), bodyMat);
  if (propOutMat) attachCelOutline(driverHead, propOutMat, true, false);
  driverGroup.add(driverHead);

  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.31, 0.31, 0.12, 16, 1, true, Math.PI * 0.68, Math.PI * 0.64),
    canopyMat,
  );
  visor.position.set(0, 0.04, -0.02);
  driverGroup.add(visor);

  const visorFrame = new THREE.Mesh(
    new THREE.TorusGeometry(0.31, 0.022, 6, 16, Math.PI * 0.66),
    goldAccentMat,
  );
  visorFrame.rotation.x = Math.PI / 2;
  visorFrame.rotation.z = Math.PI * 0.17;
  visorFrame.position.set(0, 0.10, -0.02);
  driverGroup.add(visorFrame);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.38, 8), trimMat);
    ear.position.set(side * 0.18, 0.32, 0.08);
    ear.rotation.set(-0.42, 0, -side * 0.28);
    if (propOutMat) attachCelOutline(ear, propOutMat, true, true);
    driverGroup.add(ear);

    const antler = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.3, 6), goldAccentMat);
    antler.position.set(side * 0.11, 0.34, -0.02);
    antler.rotation.set(-0.22, 0, -side * 0.18);
    driverGroup.add(antler);
  }

  // Animated flowing silk scarf ribbon pivoted at driver collar
  const scarfGeo = new THREE.ConeGeometry(0.14, 0.72, 8);
  scarfGeo.rotateX(Math.PI * 0.48);
  scarfGeo.translate(0, 0, 0.34);
  const driverScarf = new THREE.Mesh(scarfGeo, trimMat);
  driverScarf.position.set(0, -0.08, 0.14);
  driverScarf.scale.set(1.3, 0.42, 1.0);
  driverGroup.add(driverScarf);

  // 6. Sculpted Swept Dual-Element GT Rear Wing + Curved Endplates + LED Wingtip Strips
  const wingCurveShape = new THREE.Shape();
  wingCurveShape.moveTo(-0.96, -0.14);
  wingCurveShape.quadraticCurveTo(0, -0.26, 0.96, -0.14);
  wingCurveShape.lineTo(0.92, 0.18);
  wingCurveShape.quadraticCurveTo(0, 0.08, -0.92, 0.18);
  wingCurveShape.closePath();
  const mainWingGeo = new THREE.ExtrudeGeometry(wingCurveShape, {
    steps: 1,
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  mainWingGeo.rotateX(Math.PI / 2);
  const mainWing = new THREE.Mesh(mainWingGeo, trimMat);
  mainWing.position.set(0, 0.89, 1.24);
  mainWing.rotation.x = -0.16;
  mainWing.castShadow = true;
  if (propOutMat) attachCelOutline(mainWing, propOutMat, true, true);
  chassisGroup.add(mainWing);

  const activeWingPivot = new THREE.Group();
  activeWingPivot.position.set(0, 0.94, 1.32);
  const upperFlap = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.045, 0.22), carbonMat);
  upperFlap.position.set(0, 0.03, 0.06);
  upperFlap.rotation.x = -0.24;
  activeWingPivot.add(upperFlap);
  const flapTrim = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.02, 0.04), trimMat);
  flapTrim.position.set(0, 0.052, 0.15);
  activeWingPivot.add(flapTrim);
  chassisGroup.add(activeWingPivot);

  for (const side of [-1, 1]) {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.56), bodyMat);
    endplate.position.set(side * 0.98, 0.88, 1.24);
    endplate.rotation.x = -0.12;
    if (propOutMat) attachCelOutline(endplate, propOutMat, true, true);
    chassisGroup.add(endplate);

    const wingLed = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.28, 0.06), underGlowMat);
    wingLed.position.set(side * 1.01, 0.88, 1.50);
    chassisGroup.add(wingLed);

    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.54, 0.15), carbonMat);
    strut.position.set(side * 0.44, 0.58, 1.16);
    strut.rotation.x = 0.24;
    chassisGroup.add(strut);
  }

  // 7. Angled LED Projector Headlamps + Full-Width Neon Taillight Bar + Machined Twin Turbine Exhausts
  const exhaustTurbines: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.24), carbonMat);
    housing.position.set(side * 0.56, 0.26, -1.42);
    housing.rotation.y = side * -0.18;
    chassisGroup.add(housing);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.075, 0.09), headlightMat);
    lamp.position.set(side * 0.56, 0.27, -1.52);
    lamp.rotation.y = side * -0.18;
    chassisGroup.add(lamp);

    const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.34, 14), rimMat);
    exhaustPipe.rotation.x = Math.PI / 2;
    exhaustPipe.position.set(side * 0.34, 0.17, 1.62);
    chassisGroup.add(exhaustPipe);

    const nozzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 8, 16), goldAccentMat);
    nozzleRing.position.set(side * 0.34, 0.17, 1.79);
    chassisGroup.add(nozzleRing);

    // Spinning glowing turbine impeller blades inside exhaust nozzle
    const turbine = new THREE.Group();
    turbine.position.set(side * 0.34, 0.17, 1.74);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.024, 0.03), underGlowMat);
      blade.rotation.z = (b / 4) * Math.PI;
      turbine.add(blade);
    }
    chassisGroup.add(turbine);
    exhaustTurbines.push(turbine);
  }

  const tailPanel = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.16, 0.08), carbonMat);
  tailPanel.position.set(0, 0.31, 1.63);
  chassisGroup.add(tailPanel);

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.085, 0.08), brakeLightsMat);
  tailBar.position.set(0, 0.32, 1.66);
  chassisGroup.add(tailBar);

  // Animated Turbulent Plasma Afterburner ShaderMaterial (with backwards-compat proxy refs)
  const exhaustPlasmaMat = createPlasmaAfterburnerMaterial(0x42f5dc, 0xffffff);
  const exhaustMat = new THREE.MeshBasicMaterial({
    color: 0x62f2e0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const exhaustInnerMat = new THREE.MeshBasicMaterial({
    color: 0xfff8e6,
    transparent: true,
    opacity: 0,
    alphaMap: getSoftFlameCoreAlphaMap(),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const flameGeo = new THREE.ConeGeometry(0.22, 1.48, 16, 7, true);
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 0.74);
  const innerFlameGeo = new THREE.ConeGeometry(0.11, 0.92, 12, 4, true);
  innerFlameGeo.rotateX(Math.PI / 2);
  innerFlameGeo.translate(0, 0, 0.46);

  const exhaustLeft = new THREE.Mesh(flameGeo, exhaustPlasmaMat);
  exhaustLeft.position.set(-0.34, 0.17, 1.74);
  const exhaustRight = new THREE.Mesh(flameGeo, exhaustPlasmaMat);
  exhaustRight.position.set(0.34, 0.17, 1.74);
  const exhaustInnerLeft = new THREE.Mesh(innerFlameGeo, exhaustInnerMat);
  exhaustInnerLeft.position.set(-0.34, 0.17, 1.74);
  const exhaustInnerRight = new THREE.Mesh(innerFlameGeo, exhaustInnerMat);
  exhaustInnerRight.position.set(0.34, 0.17, 1.74);
  chassisGroup.add(exhaustLeft, exhaustRight, exhaustInnerLeft, exhaustInnerRight);

  // 8. Four Articulated 5-Spoke Alloy Racing Wheels with Tire Tread & Painted Brake Calipers
  const wheels: THREE.Group[] = [];
  const frontSteerLeft = new THREE.Group();
  frontSteerLeft.position.set(-1.14, 0.455, -0.96);
  const frontSteerRight = new THREE.Group();
  frontSteerRight.position.set(1.14, 0.455, -0.96);
  root.add(frontSteerLeft, frontSteerRight);

  const tireGeo = new THREE.CylinderGeometry(0.43, 0.43, 0.36, 22);
  tireGeo.rotateZ(Math.PI / 2);
  const shoulderGeo = new THREE.TorusGeometry(0.38, 0.055, 8, 22);
  shoulderGeo.rotateY(Math.PI / 2);
  const rimOuterGeo = new THREE.TorusGeometry(0.27, 0.038, 8, 20);
  rimOuterGeo.rotateY(Math.PI / 2);
  const discGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16);
  discGeo.rotateZ(Math.PI / 2);
  const hubCapGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.39, 12);
  hubCapGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.38, 0.048, 0.26);

  const buildWheel = (isRear: boolean): THREE.Group => {
    const wg = new THREE.Group();
    if (isRear) {
      wg.scale.set(1.12, 1.08, 1.08);
    }
    const tire = new THREE.Mesh(tireGeo, rubberMat);
    const shL = new THREE.Mesh(shoulderGeo, rubberMat);
    shL.position.x = -0.14;
    const shR = new THREE.Mesh(shoulderGeo, rubberMat);
    shR.position.x = 0.14;
    const rimOuterL = new THREE.Mesh(rimOuterGeo, rimMat);
    rimOuterL.position.x = -0.16;
    const rimOuterR = new THREE.Mesh(rimOuterGeo, rimMat);
    rimOuterR.position.x = 0.16;
    const brakeDisc = new THREE.Mesh(discGeo, brakeDiscMat);
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.09), caliperMat);
    caliper.position.set(0, 0.16, 0.12);
    const hubCap = new THREE.Mesh(hubCapGeo, goldAccentMat);

    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2;
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.rotation.x = a;
      sp.position.set(0, Math.cos(a) * 0.13, Math.sin(a) * 0.13);
      wg.add(sp);
    }

    if (propOutMat) attachCelOutline(tire, propOutMat, true, false);
    wg.add(tire, shL, shR, rimOuterL, rimOuterR, brakeDisc, caliper, hubCap);
    return wg;
  };

  const wFL = buildWheel(false);
  frontSteerLeft.add(wFL);
  wheels.push(wFL);

  const wFR = buildWheel(false);
  frontSteerRight.add(wFR);
  wheels.push(wFR);

  const wRL = buildWheel(true);
  wRL.position.set(-1.18, 0.485, 0.96);
  root.add(wRL);
  wheels.push(wRL);

  const wRR = buildWheel(true);
  wRR.position.set(1.18, 0.485, 0.96);
  root.add(wRR);
  wheels.push(wRR);

  // Double-wishbone suspension arms connecting chassis to wheel hubs
  for (const side of [-1, 1]) {
    for (const zPos of [-0.96, 0.96]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.12), carbonMat);
      arm.position.set(side * 0.85, 0.06, zPos);
      chassisGroup.add(arm);
    }
  }

  // 9. Grounded Soft Contact Shadow Disc (no Z-fighting)
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 4.4), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  root.add(shadowDisc);

  return {
    root,
    chassisGroup,
    driverGroup,
    activeWingPivot,
    wheels,
    frontWheelSteerPivots: [frontSteerLeft, frontSteerRight],
    brakeLightsMat,
    brakeDiscMat,
    exhaustFlames: [exhaustLeft, exhaustRight],
    exhaustInnerFlames: [exhaustInnerLeft, exhaustInnerRight],
    exhaustMat,
    exhaustInnerMat,
    exhaustPlasmaMat,
    exhaustTurbines: [exhaustTurbines[0], exhaustTurbines[1]],
    driverScarf,
    shadowDisc,
    underGlowMat,
    bodyMat,
  };
}

/**
 * Sculpted AAA Futuristic Sci-Fi Cyber-Hypercar implementing the exact SpiritKartRig interface:
 * - Continuous aerodynamic side-profile monocoque extruded with smooth multi-segment bevels (ZERO boxy bricks!)
 * - Muscular wide-body curved wheel haunches & floating flying-buttress aero shoulders
 * - Flush faceted dark smoked-sapphire stealth cockpit glass + angled mid-engine fastback louvers
 * - Iconic rear profile: razor-thin Y-wing crimson-magenta plasma taillights, 5-fin carbon diffuser,
 *   floating curved-airfoil swan-neck active cyber wing, and twin recessed hexagonal ion thrusters
 * - 4 sleek low-profile Tron light-cycle wheels with crisp hairline cyan halos & twin tread channels
 */
export function createSciFiFutureCar(
  shadowTex: THREE.CanvasTexture,
  livery?: KartLiveryColors,
  aaaCtx?: AaaShaderContext,
): SpiritKartRig {
  const root = new THREE.Group();
  root.scale.setScalar(0.7);
  const chassisGroup = new THREE.Group();
  chassisGroup.position.y = 0.4;
  root.add(chassisGroup);

  const sunDir = aaaCtx?.sunDir ?? DEFAULT_SUN_DIR;

  // Player hypercar uses deep obsidian-sapphire metallic + satin titanium-silver aero blades + electric cyan light-lines.
  // AI rival hypercars shift their metallic hull & accent tint cleanly from their livery while keeping the same sculpted form.
  const isDefaultPlayer = !livery;
  const primaryMetalHex = isDefaultPlayer ? 0x162234 : livery.bodyHex;
  const secondaryBladeHex = isDefaultPlayer ? 0xdbeaf8 : 0x131d2c;
  const trimHex = livery ? livery.trimHex : 0x00eeff;
  const accentHex = livery ? livery.accentHex : 0x72fcff;

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: primaryMetalHex,
    roughness: 0.16,
    metalness: 0.84,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    emissive: new THREE.Color(isDefaultPlayer ? 0x041422 : primaryMetalHex),
    emissiveIntensity: isDefaultPlayer ? 0.22 : 0.12,
  });
  enhanceAutomotivePaintMaterial(hullMat, sunDir, 0x9cf7ff, trimHex);

  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: secondaryBladeHex,
    roughness: 0.18,
    metalness: 0.74,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    emissive: new THREE.Color(0x061a2a),
    emissiveIntensity: 0.14,
  });
  enhanceAutomotivePaintMaterial(titaniumMat, sunDir, 0xffffff, 0x62f5ff);

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x0a1019,
    roughness: 0.36,
    metalness: 0.74,
  });

  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x041524,
    emissive: new THREE.Color(0x006c8f),
    emissiveIntensity: 0.28,
    roughness: 0.04,
    metalness: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
  });

  const cyanNeonMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: new THREE.Color(trimHex),
    emissiveIntensity: 2.25,
    roughness: 0.1,
    metalness: 0.1,
  });

  const brakeLightsMat = new THREE.MeshStandardMaterial({
    color: 0xff2266,
    emissive: new THREE.Color(0xff1052),
    emissiveIntensity: 1.85,
    roughness: 0.12,
    metalness: 0.15,
  });

  const brakeDiscMat = new THREE.MeshStandardMaterial({
    color: 0x48faff,
    emissive: new THREE.Color(0x00e5ff),
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.65,
  });

  // Helper to extrude a smooth side-profile shape along X (shape.x = -Z forward, shape.y = +Y height)
  const extrudeSideProfile = (
    shape: THREE.Shape,
    width: number,
    bevelSize: number,
    bevelThickness: number,
    bevelSegments = 4,
  ): THREE.BufferGeometry => {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: true,
      bevelSegments,
      steps: 1,
      bevelSize,
      bevelThickness,
      curveSegments: 18,
    });
    geo.translate(0, 0, -width * 0.5);
    geo.rotateY(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  };

  // 1. Sculpted Aerodynamic Center Monocoque Tub (needle nose -> raked windshield -> sleek teardrop fastback -> Kamm-tail)
  const monoShape = new THREE.Shape();
  monoShape.moveTo(2.38, 0.11); // Razor front nose tip
  monoShape.quadraticCurveTo(2.05, 0.26, 1.38, 0.36); // Low sloping hypercar hood
  monoShape.quadraticCurveTo(0.86, 0.44, 0.56, 0.62); // Raked windshield lower sweep
  monoShape.quadraticCurveTo(0.18, 0.84, -0.28, 0.83); // Sleek teardrop roof crown
  monoShape.quadraticCurveTo(-1.05, 0.78, -1.96, 0.58); // Fastback spine sweeping into tail deck
  monoShape.lineTo(-2.08, 0.46); // Crisp Kamm-tail upper lip
  monoShape.lineTo(-2.02, 0.20); // Rear fascia undercut
  monoShape.lineTo(-1.72, 0.06); // Diffuser upsweep entry
  monoShape.lineTo(1.92, 0.04); // Flat ground-effect underfloor
  monoShape.quadraticCurveTo(2.26, 0.05, 2.38, 0.11);
  monoShape.closePath();

  const monoMesh = new THREE.Mesh(extrudeSideProfile(monoShape, 1.06, 0.11, 0.13, 4), hullMat);
  monoMesh.castShadow = true;
  chassisGroup.add(monoMesh);

  // Flush Faceted Dark Smoked-Sapphire Stealth Cockpit Glass (nestled seamlessly into monocoque spine — ZERO bubble ball!)
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(1.14, 0.41);
  canopyShape.quadraticCurveTo(0.66, 0.58, 0.16, 0.855);
  canopyShape.quadraticCurveTo(-0.26, 0.865, -0.78, 0.75);
  canopyShape.lineTo(-0.92, 0.64);
  canopyShape.lineTo(0.98, 0.36);
  canopyShape.closePath();

  const canopyMesh = new THREE.Mesh(extrudeSideProfile(canopyShape, 0.86, 0.065, 0.085, 4), canopyMat);
  chassisGroup.add(canopyMesh);

  // Hairline glowing cyan canopy A-pillar & spine light-seams
  const spineLightShape = new THREE.Shape();
  spineLightShape.moveTo(-0.88, 0.745);
  spineLightShape.quadraticCurveTo(-1.38, 0.69, -1.96, 0.59);
  spineLightShape.lineTo(-1.96, 0.56);
  spineLightShape.quadraticCurveTo(-1.38, 0.66, -0.88, 0.715);
  spineLightShape.closePath();
  const spineLight = new THREE.Mesh(extrudeSideProfile(spineLightShape, 0.036, 0.008, 0.008, 2), cyanNeonMat);
  chassisGroup.add(spineLight);

  // Angled Mid-Engine Fastback Carbon Louvers stepping down the rear deck
  for (let l = 0; l < 4; l++) {
    const zL = 0.88 + l * 0.24;
    const yL = 0.75 - l * 0.042;
    const wL = 0.84 - l * 0.06;
    const louver = new THREE.Mesh(new THREE.BoxGeometry(wL, 0.035, 0.14), carbonMat);
    louver.position.set(0, yL, zL);
    louver.rotation.x = 0.24;
    chassisGroup.add(louver);
  }

  // Sculpted carbon front aero splitter blade + crisp twin cyan front fangs
  const splitterShape = new THREE.Shape();
  splitterShape.moveTo(-1.14, 0.0);
  splitterShape.lineTo(-0.84, -0.58);
  splitterShape.quadraticCurveTo(0.0, -0.78, 0.84, -0.58);
  splitterShape.lineTo(1.14, 0.0);
  splitterShape.closePath();
  const splitterGeo = new THREE.ExtrudeGeometry(splitterShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.015,
    bevelThickness: 0.015,
  });
  splitterGeo.rotateX(Math.PI / 2);
  const splitter = new THREE.Mesh(splitterGeo, carbonMat);
  splitter.position.set(0, 0.05, -1.82);
  chassisGroup.add(splitter);

  // 2. Muscular Sculpted Wide-Body Curved Haunches, Flying-Buttress Shoulders & Cyber Side-Skirts
  const haunchShape = new THREE.Shape();
  haunchShape.moveTo(2.14, 0.14); // Tapered front fender tip
  haunchShape.quadraticCurveTo(1.78, 0.56, 1.24, 0.58); // Sculpted front wheel arch crest
  haunchShape.quadraticCurveTo(0.74, 0.54, 0.22, 0.36); // Pinched mid-body wasp-waist aero intake dip
  haunchShape.quadraticCurveTo(-0.42, 0.34, -0.82, 0.64); // Dramatic sweeping climb over rear haunch
  haunchShape.quadraticCurveTo(-1.38, 0.74, -2.02, 0.56); // Wide sculpted rear fender crown
  haunchShape.lineTo(-2.06, 0.22); // Crisp vertical aero exit
  haunchShape.lineTo(-1.74, 0.18);
  haunchShape.quadraticCurveTo(-1.26, 0.42, -0.78, 0.18); // Sculpted rear wheel-well arch cutout
  haunchShape.lineTo(0.76, 0.12); // Low sculpted side-skirt sill
  haunchShape.quadraticCurveTo(1.24, 0.36, 1.72, 0.14); // Sculpted front wheel-well arch cutout
  haunchShape.closePath();
  const haunchGeo = extrudeSideProfile(haunchShape, 0.48, 0.085, 0.095, 4);

  // Satin Titanium Flying-Buttress Aero Shoulder Blade arcing along each side of the cockpit
  const buttressShape = new THREE.Shape();
  buttressShape.moveTo(1.88, 0.24);
  buttressShape.quadraticCurveTo(1.26, 0.58, 0.42, 0.52);
  buttressShape.quadraticCurveTo(-0.34, 0.54, -1.16, 0.72);
  buttressShape.quadraticCurveTo(-1.62, 0.72, -2.02, 0.59);
  buttressShape.lineTo(-1.98, 0.51);
  buttressShape.quadraticCurveTo(-1.32, 0.61, -0.58, 0.46);
  buttressShape.quadraticCurveTo(0.32, 0.42, 1.24, 0.48);
  buttressShape.quadraticCurveTo(1.66, 0.44, 1.92, 0.22);
  buttressShape.closePath();
  const buttressGeo = extrudeSideProfile(buttressShape, 0.14, 0.025, 0.03, 3);

  for (const side of [-1, 1]) {
    const haunch = new THREE.Mesh(haunchGeo, hullMat);
    haunch.position.set(side * 0.92, 0.02, 0.0);
    haunch.rotation.z = side * -0.14;
    haunch.rotation.y = side * 0.04;
    haunch.castShadow = true;
    chassisGroup.add(haunch);

    const buttress = new THREE.Mesh(buttressGeo, titaniumMat);
    buttress.position.set(side * 0.84, 0.06, 0.0);
    buttress.rotation.z = side * -0.16;
    chassisGroup.add(buttress);

    // Sculpted lower carbon ground-effect side-skirt fin
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 2.25), carbonMat);
    skirt.position.set(side * 1.18, 0.06, 0.0);
    chassisGroup.add(skirt);

    // Razor-thin glowing electric-cyan side-skirt & intake accent strips
    const skirtLaser = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.028, 2.15), cyanNeonMat);
    skirtLaser.position.set(side * 1.31, 0.07, 0.0);
    chassisGroup.add(skirtLaser);

    const shoulderPiping = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.024, 1.38), cyanNeonMat);
    shoulderPiping.position.set(side * 0.88, 0.68, 1.24);
    shoulderPiping.rotation.x = -0.11;
    shoulderPiping.rotation.z = side * -0.16;
    chassisGroup.add(shoulderPiping);

    // Glowing cyan fastback engine-bay heat-extractor slit flanking rear louvers
    const deckVentGlow = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.024, 0.96), cyanNeonMat);
    deckVentGlow.position.set(side * 0.46, 0.74, 1.24);
    deckVentGlow.rotation.x = -0.14;
    chassisGroup.add(deckVentGlow);

    // Razor-sharp angled cyan front DRL blade headlights
    const headlightBlade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.038, 0.07), cyanNeonMat);
    headlightBlade.position.set(side * 0.72, 0.28, -2.02);
    headlightBlade.rotation.y = side * -0.34;
    headlightBlade.rotation.z = side * 0.12;
    chassisGroup.add(headlightBlade);

    // Sleek cyber side-mirror winglet
    const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.08), carbonMat);
    mirrorStem.position.set(side * 0.98, 0.58, -0.58);
    mirrorStem.rotation.z = side * 0.16;
    chassisGroup.add(mirrorStem);
  }

  // Subtle holographic interior AI core (satisfies driverGroup & driverScarf cleanly)
  const driverGroup = new THREE.Group();
  driverGroup.position.set(0, 0.64, -0.02);
  const driverScarf = new THREE.Mesh(
    new THREE.PlaneGeometry(0.01, 0.01),
    new THREE.MeshBasicMaterial({ color: 0x00f2ff, transparent: true, opacity: 0.0 }),
  );
  driverScarf.visible = false;
  driverGroup.add(driverScarf);
  chassisGroup.add(driverGroup);

  // 3. Iconic Rear Silhouette: Recessed Carbon Fascia, Unclipped Full-Width Y-Wing Plasma Taillights & 5-Fin Diffuser
  const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.42, 0.16), carbonMat);
  rearFascia.position.set(0, 0.34, 2.13);
  chassisGroup.add(rearFascia);

  // Razor-thin full-width crimson-magenta plasma light-bar + outer angled Y-fang signatures (cleanly proud at z=2.24!)
  const tailCenterBar = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.044, 0.055), brakeLightsMat);
  tailCenterBar.position.set(0, 0.52, 2.24);
  chassisGroup.add(tailCenterBar);

  for (const side of [-1, 1]) {
    const tailUpperFang = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.042, 0.055), brakeLightsMat);
    tailUpperFang.position.set(side * 1.04, 0.57, 2.20);
    tailUpperFang.rotation.z = side * 0.24;
    tailUpperFang.rotation.y = side * -0.22;
    chassisGroup.add(tailUpperFang);

    const tailLowerFang = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.04, 0.055), brakeLightsMat);
    tailLowerFang.position.set(side * 1.00, 0.45, 2.21);
    tailLowerFang.rotation.z = side * -0.26;
    tailLowerFang.rotation.y = side * -0.18;
    chassisGroup.add(tailLowerFang);
  }

  // Aggressive 5-fin carbon rear diffuser + hairline cyan lower energy lip
  const diffuserBase = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.12, 0.42), carbonMat);
  diffuserBase.position.set(0, 0.1, 2.04);
  diffuserBase.rotation.x = 0.16;
  chassisGroup.add(diffuserBase);

  for (const fx of [-0.94, -0.46, 0.0, 0.46, 0.94]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.22, 0.34), carbonMat);
    fin.position.set(fx, 0.15, 2.14);
    chassisGroup.add(fin);
  }

  const diffuserNeonLip = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.024, 0.045), cyanNeonMat);
  diffuserNeonLip.position.set(0, 0.055, 2.26);
  chassisGroup.add(diffuserNeonLip);

  // 4. Sculpted V-Dihedral Gull-Wing Swan-Neck Active Cyber Rear Wing (tilts dynamically with braking & boost!)
  const activeWingPivot = new THREE.Group();
  activeWingPivot.position.set(0, 0.94, 1.98);
  chassisGroup.add(activeWingPivot);

  // Sculpted half-span airfoil extruded cleanly so left/right blades sweep back with sleek V-dihedral arch!
  const airfoilShape = new THREE.Shape();
  airfoilShape.moveTo(0.24, 0.03);
  airfoilShape.quadraticCurveTo(0.02, 0.06, -0.24, -0.02);
  airfoilShape.quadraticCurveTo(0.0, -0.015, 0.24, 0.03);
  airfoilShape.closePath();
  const halfWingGeo = extrudeSideProfile(airfoilShape, 1.28, 0.012, 0.012, 2);

  // Sculpted curved swan-neck pylons & outward-canted stealth winglet endplates
  const pylonShape = new THREE.Shape();
  pylonShape.moveTo(0.18, -0.34);
  pylonShape.quadraticCurveTo(0.06, -0.08, 0.12, 0.04);
  pylonShape.lineTo(-0.12, 0.04);
  pylonShape.quadraticCurveTo(-0.18, -0.1, -0.04, -0.34);
  pylonShape.closePath();
  const pylonGeo = extrudeSideProfile(pylonShape, 0.052, 0.01, 0.01, 2);

  const endplateShape = new THREE.Shape();
  endplateShape.moveTo(0.32, -0.14);
  endplateShape.lineTo(0.12, 0.24);
  endplateShape.lineTo(-0.36, 0.16);
  endplateShape.lineTo(-0.24, -0.2);
  endplateShape.closePath();
  const endplateGeo = extrudeSideProfile(endplateShape, 0.042, 0.01, 0.01, 2);

  for (const side of [-1, 1]) {
    const wingBlade = new THREE.Mesh(halfWingGeo, titaniumMat);
    wingBlade.position.set(side * 0.63, -0.03, 0.04);
    wingBlade.rotation.x = 0.09;
    wingBlade.rotation.y = side * -0.08;
    wingBlade.rotation.z = side * -0.075;
    wingBlade.castShadow = true;
    activeWingPivot.add(wingBlade);

    // Hairline electric-cyan trailing edge plasma strip following the gull-wing sweep
    const wingEdgeGlow = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.022, 0.028), cyanNeonMat);
    wingEdgeGlow.position.set(side * 0.63, -0.01, 0.28);
    wingEdgeGlow.rotation.y = side * -0.08;
    wingEdgeGlow.rotation.z = side * -0.075;
    activeWingPivot.add(wingEdgeGlow);

    const pylon = new THREE.Mesh(pylonGeo, carbonMat);
    pylon.position.set(side * 0.48, -0.02, -0.04);
    activeWingPivot.add(pylon);

    const endplate = new THREE.Mesh(endplateGeo, hullMat);
    endplate.position.set(side * 1.28, -0.06, 0.09);
    endplate.rotation.z = side * -0.18;
    activeWingPivot.add(endplate);

    const endplateNeon = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.3, 0.03), cyanNeonMat);
    endplateNeon.position.set(side * 1.30, -0.07, 0.35);
    endplateNeon.rotation.x = 0.28;
    endplateNeon.rotation.z = side * -0.18;
    activeWingPivot.add(endplateNeon);
  }

  // 5. Twin Recessed Hexagonal Ion-Thruster Shrouds + Pure-Cyan Plasma Afterburners (cleanly unclipped at z=2.18!)
  const exhaustMat = new THREE.MeshBasicMaterial({
    color: 0x00eeff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const exhaustInnerMat = new THREE.MeshBasicMaterial({
    color: 0xc8feff,
    transparent: true,
    opacity: 0.55,
    alphaMap: getSoftFlameCoreAlphaMap(),
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const exhaustPlasmaMat = createPlasmaAfterburnerMaterial(0x00d8ff, 0xe8ffff);
  exhaustPlasmaMat.blending = THREE.NormalBlending;
  const exhaustFlames: THREE.Mesh[] = [];
  const exhaustInnerFlames: THREE.Mesh[] = [];
  const exhaustTurbines: THREE.Group[] = [];

  // Multi-segment tapered flame cones for smooth animated plasma turbulence
  const outerFlameGeo = new THREE.ConeGeometry(0.19, 1.72, 16, 7, true);
  outerFlameGeo.rotateX(Math.PI / 2);
  outerFlameGeo.translate(0, 0, 0.86);

  const innerFlameGeo = new THREE.ConeGeometry(0.082, 0.98, 12, 4, true);
  innerFlameGeo.rotateX(Math.PI / 2);
  innerFlameGeo.translate(0, 0, 0.49);

  for (const side of [-1, 1]) {
    const thrusterGroup = new THREE.Group();
    thrusterGroup.position.set(side * 0.44, 0.30, 2.18);
    chassisGroup.add(thrusterGroup);

    // Tapered hexagonal metallic exhaust shroud
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.32, 6), carbonMat);
    shroud.rotation.x = Math.PI / 2;
    thrusterGroup.add(shroud);

    // Deep dark recessed combustion throat
    const throat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.155, 0.24, 6),
      new THREE.MeshBasicMaterial({ color: 0x020810 }),
    );
    throat.rotation.x = Math.PI / 2;
    throat.position.z = 0.05;
    thrusterGroup.add(throat);

    // Crisp full unclipped glowing electric-cyan hexagonal plasma collar
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.02, 8, 6), cyanNeonMat);
    ring.position.z = 0.17;
    thrusterGroup.add(ring);

    // Recessed spinning metallic-cyan turbine vanes
    const turbine = new THREE.Group();
    turbine.position.z = 0.07;
    for (let b = 0; b < 6; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.25, 0.024), brakeDiscMat);
      blade.rotation.z = (b / 6) * Math.PI;
      turbine.add(blade);
    }
    thrusterGroup.add(turbine);
    exhaustTurbines.push(turbine);

    const outerFlame = new THREE.Mesh(outerFlameGeo, exhaustPlasmaMat);
    outerFlame.position.z = 0.17;
    thrusterGroup.add(outerFlame);
    exhaustFlames.push(outerFlame);

    const innerFlame = new THREE.Mesh(innerFlameGeo, exhaustInnerMat);
    innerFlame.position.z = 0.17;
    thrusterGroup.add(innerFlame);
    exhaustInnerFlames.push(innerFlame);
  }

  // 6. 4 Sleek Low-Profile Tron Light-Cycle Wheels (hairline glowing cyan rim halos + twin tread grooves)
  const wheels: THREE.Group[] = [];
  const frontSteerLeft = new THREE.Group();
  const frontSteerRight = new THREE.Group();
  frontSteerLeft.position.set(-1.14, 0.47, -1.24);
  frontSteerRight.position.set(1.14, 0.47, -1.24);
  root.add(frontSteerLeft, frontSteerRight);

  const rearLeftMount = new THREE.Group();
  const rearRightMount = new THREE.Group();
  rearLeftMount.position.set(-1.2, 0.51, 1.18);
  rearRightMount.position.set(1.2, 0.51, 1.18);
  root.add(rearLeftMount, rearRightMount);

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x090e16,
    roughness: 0.46,
    metalness: 0.34,
  });

  const rimMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1c2838,
    roughness: 0.24,
    metalness: 0.86,
  });

  const hydroTurbineGlowMat = new THREE.MeshBasicMaterial({
    color: 0x18ffd8,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const buildTronWheel = (radius: number, width: number): THREE.Group => {
    const wheelGroup = new THREE.Group();

    // Wide low-profile dark composite tire barrel
    const tireHoop = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width, 28, 1, true),
      tireMat,
    );
    tireHoop.rotation.z = Math.PI / 2;
    tireHoop.castShadow = true;
    wheelGroup.add(tireHoop);

    // Twin hairline cyan energy tread channels (crisp Tron light-runner detail from behind!)
    for (const tz of [-width * 0.24, width * 0.24]) {
      const treadLine = new THREE.Mesh(
        new THREE.CylinderGeometry(radius + 0.008, radius + 0.008, width * 0.055, 28, 1, true),
        cyanNeonMat,
      );
      treadLine.rotation.z = Math.PI / 2;
      treadLine.position.x = tz;
      wheelGroup.add(treadLine);
    }

    // Concave dark machined wheel barrel + crisp hairline glowing cyan outer-rim halo on both sidewalls
    for (const face of [-1, 1]) {
      const sidewall = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.86, radius * 0.145, 10, 28), tireMat);
      sidewall.rotation.y = Math.PI / 2;
      sidewall.position.x = face * (width * 0.42);
      wheelGroup.add(sidewall);

      const haloRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.72, 0.026, 10, 28), cyanNeonMat);
      haloRing.rotation.y = Math.PI / 2;
      haloRing.position.x = face * (width * 0.47);
      wheelGroup.add(haloRing);
    }

    // Ventral Aqua Hydro-Thruster Disc (glows vividly when wheels fold 90° horizontally underwater!)
    const hydroCoreDisc = new THREE.Mesh(
      new THREE.CircleGeometry(radius * 0.68, 22),
      hydroTurbineGlowMat,
    );
    hydroCoreDisc.rotation.y = Math.PI / 2;
    hydroCoreDisc.position.x = 0.0;
    wheelGroup.add(hydroCoreDisc);

    // Center dark machined hub ring + 5 sleek sculpted Y-turbine metallic spokes
    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.26, radius * 0.26, width * 0.56, 16), rimMetalMat);
    hubCap.rotation.z = Math.PI / 2;
    wheelGroup.add(hubCap);

    const caliperRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.34, 0.018, 8, 20), brakeDiscMat);
    caliperRing.rotation.y = Math.PI / 2;
    wheelGroup.add(caliperRing);

    for (let sp = 0; sp < 5; sp++) {
      const angle = (sp / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(width * 0.58, radius * 0.68, 0.036), rimMetalMat);
      spoke.position.set(0, Math.cos(angle) * radius * 0.36, Math.sin(angle) * radius * 0.36);
      spoke.rotation.x = angle + 0.24;
      wheelGroup.add(spoke);
    }

    return wheelGroup;
  };

  // Wrap each wheel inside a tilt pivot so all 4 fold 90° flat into horizontal hydro-turbines underwater!
  const tiltFL = new THREE.Group();
  const tiltFR = new THREE.Group();
  const tiltRL = new THREE.Group();
  const tiltRR = new THREE.Group();
  frontSteerLeft.add(tiltFL);
  frontSteerRight.add(tiltFR);
  rearLeftMount.add(tiltRL);
  rearRightMount.add(tiltRR);

  const wFL = buildTronWheel(0.45, 0.44);
  const wFR = buildTronWheel(0.45, 0.44);
  const wRL = buildTronWheel(0.49, 0.54);
  const wRR = buildTronWheel(0.49, 0.54);
  tiltFL.add(wFL);
  tiltFR.add(wFR);
  tiltRL.add(wRL);
  tiltRR.add(wRR);
  wheels.push(wFL, wFR, wRL, wRR);

  // 6b. Retractable Aquatic Submersible Hydro-Fins, Dorsal Stabilizer & Pressurized Aqua Energy Shell
  const hydroFinShape = new THREE.Shape();
  hydroFinShape.moveTo(0.0, -0.45);
  hydroFinShape.lineTo(0.88, 0.12);
  hydroFinShape.lineTo(0.74, 0.52);
  hydroFinShape.lineTo(0.0, 0.42);
  hydroFinShape.closePath();
  const hydroFinGeo = new THREE.ExtrudeGeometry(hydroFinShape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.012,
    bevelThickness: 0.012,
  });
  hydroFinGeo.rotateX(Math.PI / 2);

  const buildSideHydroFin = (side: number): THREE.Group => {
    const finGroup = new THREE.Group();
    finGroup.position.set(side * 0.96, 0.22, 0.14);
    const holder = new THREE.Group();
    if (side < 0) holder.scale.x = -1;
    const blade = new THREE.Mesh(hydroFinGeo, titaniumMat);
    holder.add(blade);
    const glowEdge = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.024, 0.032), cyanNeonMat);
    glowEdge.position.set(0.44, 0.01, -0.14);
    glowEdge.rotation.y = -0.58;
    holder.add(glowEdge);
    finGroup.add(holder);
    finGroup.scale.set(0.02, 1, 0.4);
    finGroup.visible = false;
    chassisGroup.add(finGroup);
    return finGroup;
  };
  const hydroFinLeft = buildSideHydroFin(-1);
  const hydroFinRight = buildSideHydroFin(1);

  const dorsalFinShape = new THREE.Shape();
  dorsalFinShape.moveTo(0.48, 0.0);
  dorsalFinShape.lineTo(-0.36, 0.52);
  dorsalFinShape.lineTo(-0.74, 0.44);
  dorsalFinShape.lineTo(-0.62, 0.0);
  dorsalFinShape.closePath();
  const dorsalHydroFin = new THREE.Mesh(
    extrudeSideProfile(dorsalFinShape, 0.045, 0.012, 0.012, 2),
    titaniumMat,
  );
  dorsalHydroFin.position.set(0, 0.7, 0.92);
  dorsalHydroFin.scale.set(1, 0.02, 1);
  dorsalHydroFin.visible = false;
  chassisGroup.add(dorsalHydroFin);

  const aquaShellMat = new THREE.MeshBasicMaterial({
    color: 0x26ffe6,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    wireframe: false,
  });
  const aquaShellMesh = new THREE.Mesh(new THREE.SphereGeometry(1.18, 22, 16), aquaShellMat);
  aquaShellMesh.scale.set(1.14, 0.46, 2.08);
  aquaShellMesh.position.set(0, 0.46, 0.04);
  aquaShellMesh.visible = false;
  chassisGroup.add(aquaShellMesh);

  const morphRingMat = new THREE.MeshBasicMaterial({
    color: 0x38ffe8,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const morphRing = new THREE.Mesh(new THREE.RingGeometry(1.55, 2.05, 36), morphRingMat);
  morphRing.rotation.x = -Math.PI / 2;
  morphRing.position.y = 0.46;
  morphRing.visible = false;
  chassisGroup.add(morphRing);

  // 7. Soft Radial Electric-Cyan Underbody Glow + Grounded Contact Shadow Disc
  const underGlowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    color: 0x00efff,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const underGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 4.7), underGlowMat);
  underGlow.rotation.x = -Math.PI / 2;
  underGlow.position.y = 0.035;
  root.add(underGlow);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 4.9), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  return {
    root,
    chassisGroup,
    driverGroup,
    activeWingPivot,
    wheels,
    frontWheelSteerPivots: [frontSteerLeft, frontSteerRight],
    brakeLightsMat,
    brakeDiscMat,
    exhaustFlames: [exhaustFlames[0], exhaustFlames[1]],
    exhaustInnerFlames: [exhaustInnerFlames[0], exhaustInnerFlames[1]],
    exhaustMat,
    exhaustInnerMat,
    exhaustPlasmaMat,
    exhaustTurbines: [exhaustTurbines[0], exhaustTurbines[1]],
    driverScarf,
    shadowDisc,
    underGlowMat,
    bodyMat: hullMat,
    sciFiMorph: {
      wheelTiltPivots: [tiltFL, tiltFR, tiltRL, tiltRR],
      hydroFinLeft,
      hydroFinRight,
      dorsalHydroFin,
      aquaShellMesh,
      aquaShellMat,
      morphRing,
      morphRingMat,
      hydroTurbineGlowMat,
      cyanNeonMat,
      baseTrimHex: trimHex,
      baseAccentHex: accentHex,
    },
  };
}

const _morphColorA = new THREE.Color();
const _morphColorB = new THREE.Color();

/**
 * Clean, satisfying Sci-Fi Hypercar <-> Aquatic Hydro-Submersible water transformation:
 * - All 4 Tron light-cycle wheels smoothly fold 90° flat underneath into glowing aqua hydro-turbines
 * - Sculpted side hydro-planes & dorsal fin extend out of the monocoque body
 * - Active gull-wing flattens into a sleek dive-plane stabilizer & pressurized aqua shield shimmers on
 * - Radial morph shockwave ring expands cleanly on water entry/exit
 */
export function updateSciFiCarWaterTransform(
  rig: SpiritKartRig,
  morph: number,
  elapsed: number,
  pulseProgress = 0,
): void {
  const m = rig.sciFiMorph;
  if (!m) return;
  const clamped = Math.max(0, Math.min(1, morph));
  // Smooth S-curve easing for crisp robotic servo articulation
  const eased = clamped * clamped * (3 - 2 * clamped);

  // 1. Fold all 4 Tron wheels 90° flat underneath into glowing horizontal hydro-propulsion pods!
  const sides = [-1, 1, -1, 1];
  for (let i = 0; i < 4; i++) {
    const pivot = m.wheelTiltPivots[i];
    const side = sides[i];
    pivot.rotation.z = side * eased * (Math.PI * 0.5);
    pivot.position.x = -side * eased * 0.14;
    pivot.position.y = -eased * 0.12;
  }
  m.hydroTurbineGlowMat.opacity = eased * (0.68 + Math.sin(elapsed * 14) * 0.14);

  // 2. Extend sleek lateral hydro-fins & dorsal keel stabilizer smoothly from chassis pods
  const showFins = eased > 0.02;
  m.hydroFinLeft.visible = showFins;
  m.hydroFinRight.visible = showFins;
  m.dorsalHydroFin.visible = showFins;
  if (showFins) {
    const finSpan = 0.04 + eased * 0.96;
    const finChord = 0.45 + eased * 0.55;
    m.hydroFinLeft.position.x = -(0.96 + eased * 0.18);
    m.hydroFinRight.position.x = 0.96 + eased * 0.18;
    m.hydroFinLeft.scale.set(finSpan, 1, finChord);
    m.hydroFinRight.scale.set(finSpan, 1, finChord);
    const finDivePitch = -0.14 * eased + Math.sin(elapsed * 4.5) * 0.04 * eased;
    m.hydroFinLeft.rotation.x = finDivePitch;
    m.hydroFinRight.rotation.x = finDivePitch;
    m.dorsalHydroFin.scale.set(1, 0.04 + eased * 0.96, 1);
  }

  // 3. Lower & flatten active gull-wing smoothly into a sleek hydrodynamic rear stabilizer
  rig.activeWingPivot.position.y = 0.94 - eased * 0.18;
  rig.activeWingPivot.rotation.x += (-0.28 - rig.activeWingPivot.rotation.x) * eased * 0.7;

  // 4. Pressurized aqua energy dome sheen + electric cyan -> bioluminescent deep-sea aqua trim shift
  m.aquaShellMesh.visible = eased > 0.04;
  m.aquaShellMat.opacity = eased * (0.14 + Math.sin(elapsed * 6.5) * 0.035);

  _morphColorA.setHex(m.baseTrimHex);
  _morphColorB.setHex(0x14ffd8);
  m.cyanNeonMat.emissive.lerpColors(_morphColorA, _morphColorB, eased);
  _morphColorA.setHex(m.baseAccentHex);
  _morphColorB.setHex(0x88fff0);
  m.cyanNeonMat.color.lerpColors(_morphColorA, _morphColorB, eased);
  m.cyanNeonMat.emissiveIntensity = 2.25 + eased * 0.65;

  // 5. Radial morph energy pulse ring expanding outward on entry/exit transition
  if (pulseProgress > 0.001 && pulseProgress < 0.999) {
    m.morphRing.visible = true;
    const s = 0.65 + pulseProgress * 1.95;
    m.morphRing.scale.set(s, s, 1);
    m.morphRingMat.opacity = (1 - pulseProgress) * 0.72;
  } else {
    m.morphRing.visible = false;
    m.morphRingMat.opacity = 0;
  }
}

export interface SciFiPlaneRig {
  root: THREE.Group;
  spinGroup: THREE.Group;
  bodyGroup: THREE.Group;
  leftCanard: THREE.Group;
  rightCanard: THREE.Group;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  leftWingletPivot: THREE.Group;
  rightWingletPivot: THREE.Group;
  leftVTailPivot: THREE.Group;
  rightVTailPivot: THREE.Group;
  dorsalHydroFin: THREE.Mesh;
  aquaShellMesh: THREE.Mesh;
  aquaShellMat: THREE.MeshBasicMaterial;
  morphRing: THREE.Mesh;
  morphRingMat: THREE.MeshBasicMaterial;
  leftWingTip: THREE.Object3D;
  rightWingTip: THREE.Object3D;
  thrusterOuterFlames: [THREE.Mesh, THREE.Mesh];
  thrusterInnerFlames: [THREE.Mesh, THREE.Mesh];
  thrusterPlasmaMat: THREE.ShaderMaterial;
  thrusterMat: THREE.MeshBasicMaterial;
  thrusterInnerMat: THREE.MeshBasicMaterial;
  hullMat: THREE.MeshPhysicalMaterial;
  darkStealthMat: THREE.MeshPhysicalMaterial;
  energyTrimMat: THREE.MeshStandardMaterial;
  holoRing: THREE.Mesh;
  holoRingMat: THREE.MeshBasicMaterial;
}

/**
 * Sculpted AAA Futuristic Sci-Fi Starfighter / Interceptor Plane replacing the organic Spirit in Sci-Fi Mode:
 * - Smooth 14-station sculpted lifting-body LatheGeometry fuselage (needle pitot nose -> wasp waist -> twin engine fairing)
 * - Flush elongated stealth glass cockpit canopy contoured cleanly into the dorsal spine (NO bubble egg!)
 * - Compound-swept curved airfoil delta-wings with razor spear-tip canted winglets & recessed cyan plasma veins
 * - Tapered beveled twin outward-canted stealth V-tails + articulated swept beveled forward canards
 * - Twin recessed vectoring thruster bells with volumetric animated Plasma Afterburner Shader flames (NO hula-hoop!)
 */
export function createSciFiPlaneRig(): SciFiPlaneRig {
  const root = new THREE.Group();
  const spinGroup = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(spinGroup);
  spinGroup.add(bodyGroup);

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f2ff,
    roughness: 0.18,
    metalness: 0.76,
    clearcoat: 0.96,
    clearcoatRoughness: 0.07,
    emissive: new THREE.Color(0x061b2c),
    emissiveIntensity: 0.16,
  });
  enhanceAutomotivePaintMaterial(hullMat, DEFAULT_SUN_DIR, 0xffffff, 0x62f5ff);

  const darkStealthMat = new THREE.MeshPhysicalMaterial({
    color: 0x121d2e,
    roughness: 0.22,
    metalness: 0.84,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    emissive: new THREE.Color(0x041220),
    emissiveIntensity: 0.16,
  });
  enhanceAutomotivePaintMaterial(darkStealthMat, DEFAULT_SUN_DIR, 0x8ef5ff, 0x00d4ff);

  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x041a2c,
    emissive: new THREE.Color(0x0088b8),
    emissiveIntensity: 0.36,
    roughness: 0.04,
    metalness: 0.96,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
  });

  const energyTrimMat = new THREE.MeshStandardMaterial({
    color: 0x7efbff,
    emissive: new THREE.Color(0x00eeff),
    emissiveIntensity: 2.2,
    roughness: 0.1,
    metalness: 0.1,
  });

  // Helper to extrude a smooth side-profile shape along X (shape.x = -Z forward, shape.y = +Y height)
  const extrudeSideProfile = (
    shape: THREE.Shape,
    width: number,
    bevelSize: number,
    bevelThickness: number,
    bevelSegments = 3,
  ): THREE.BufferGeometry => {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: true,
      bevelSegments,
      steps: 1,
      bevelSize,
      bevelThickness,
      curveSegments: 16,
    });
    geo.translate(0, 0, -width * 0.5);
    geo.rotateY(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  };

  // 1. Smooth Multi-Station Sculpted Lifting-Body Fuselage (LatheGeometry rotated to align with -Z nose forward)
  // Lathe y goes from -2.72 (sharp pitot nose) to +1.72 (twin-engine rear boat-tail)
  const fuselagePts = [
    new THREE.Vector2(0.005, -2.76),
    new THREE.Vector2(0.045, -2.52),
    new THREE.Vector2(0.14, -2.12),
    new THREE.Vector2(0.28, -1.56),
    new THREE.Vector2(0.42, -0.95),
    new THREE.Vector2(0.52, -0.35),
    new THREE.Vector2(0.56, 0.18),
    new THREE.Vector2(0.53, 0.72),
    new THREE.Vector2(0.58, 1.18),
    new THREE.Vector2(0.52, 1.54),
    new THREE.Vector2(0.38, 1.72),
    new THREE.Vector2(0.01, 1.74),
  ];
  const fuselageGeo = new THREE.LatheGeometry(fuselagePts, 24);
  fuselageGeo.rotateX(Math.PI / 2); // +Y maps to +Z tail, -Y maps to -Z nose!
  fuselageGeo.scale(1.26, 0.54, 1.0); // Sleek wide lifting-body aerospace cross-section
  fuselageGeo.computeVertexNormals();
  const fuselage = new THREE.Mesh(fuselageGeo, hullMat);
  fuselage.castShadow = true;
  bodyGroup.add(fuselage);

  // Sculpted obsidian stealth dorsal spine fairing running cleanly behind canopy to tail
  const spineShape = new THREE.Shape();
  spineShape.moveTo(0.25, 0.24);
  spineShape.quadraticCurveTo(-0.35, 0.38, -1.08, 0.32);
  spineShape.lineTo(-1.66, 0.16);
  spineShape.lineTo(-1.62, 0.04);
  spineShape.lineTo(0.25, 0.06);
  spineShape.closePath();
  const dorsalSpine = new THREE.Mesh(extrudeSideProfile(spineShape, 0.34, 0.055, 0.06, 3), darkStealthMat);
  bodyGroup.add(dorsalSpine);

  // Razor-thin glowing electric-cyan dorsal energy seam
  const dorsalLaser = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.024, 1.85), energyTrimMat);
  dorsalLaser.position.set(0, 0.36, 0.62);
  dorsalLaser.rotation.x = -0.075;
  bodyGroup.add(dorsalLaser);

  // Sleek obsidian ventral keel & holographic projector emitter strip underneath
  const keelShape = new THREE.Shape();
  keelShape.moveTo(1.75, -0.04);
  keelShape.quadraticCurveTo(0.55, -0.26, -0.75, -0.25);
  keelShape.lineTo(-1.55, -0.14);
  keelShape.lineTo(-1.45, 0.0);
  keelShape.lineTo(1.65, 0.0);
  keelShape.closePath();
  const ventralKeel = new THREE.Mesh(extrudeSideProfile(keelShape, 0.42, 0.05, 0.05, 3), darkStealthMat);
  bodyGroup.add(ventralKeel);

  const bellyEmitter = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 2.05), energyTrimMat);
  bellyEmitter.position.set(0, -0.285, 0.12);
  bodyGroup.add(bellyEmitter);

  const courierAccentMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6452e, // High-craft Skyline Express vermilion interceptor livery accent
    roughness: 0.24,
    metalness: 0.46,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });

  const titaniumTrimMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.26,
    metalness: 0.88,
  });

  const portNavMat = new THREE.MeshStandardMaterial({
    color: 0xff5a5a,
    emissive: 0xff2b2b,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  const stbdNavMat = new THREE.MeshStandardMaterial({
    color: 0x34f59f,
    emissive: 0x10b981,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  // Titanium pitot sensor needle & sharp courier nose livery bands
  const pitotCone = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.46, 10), titaniumTrimMat);
  pitotCone.rotation.x = -Math.PI / 2;
  pitotCone.position.set(0, 0.0, -2.92);
  bodyGroup.add(pitotCone);

  const noseBand = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.22, 18), courierAccentMat);
  noseBand.rotation.x = Math.PI / 2;
  noseBand.scale.set(1.26, 0.54, 1.0);
  noseBand.position.set(0, 0, -1.94);
  bodyGroup.add(noseBand);

  // Brushed titanium side fuselage chine rails for crisp multi-layered aerospace silhouette
  for (const side of [-1, 1]) {
    const chine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.042, 2.2), titaniumTrimMat);
    chine.position.set(side * 0.52, 0.04, -0.58);
    chine.rotation.y = side * -0.14;
    bodyGroup.add(chine);
  }

  // 2. Flush Elongated Sculpted Fighter-Jet Stealth Canopy + Titanium Frame Ribs + Interior Holo HUD
  const jetCanopyShape = new THREE.Shape();
  jetCanopyShape.moveTo(1.52, 0.14);
  jetCanopyShape.quadraticCurveTo(1.04, 0.36, 0.48, 0.44);
  jetCanopyShape.quadraticCurveTo(-0.08, 0.44, -0.58, 0.30);
  jetCanopyShape.lineTo(-0.62, 0.14);
  jetCanopyShape.lineTo(1.48, 0.08);
  jetCanopyShape.closePath();
  const canopy = new THREE.Mesh(extrudeSideProfile(jetCanopyShape, 0.36, 0.065, 0.085, 4), canopyMat);
  bodyGroup.add(canopy);

  // Titanium structural canopy arch mullions & dorsal sensor pod behind canopy
  const archGeo = new THREE.TorusGeometry(0.24, 0.022, 8, 16, Math.PI);
  const frontArch = new THREE.Mesh(archGeo, titaniumTrimMat);
  frontArch.position.set(0, 0.24, -0.82);
  frontArch.rotation.x = 0.48;
  bodyGroup.add(frontArch);

  const rearArch = new THREE.Mesh(archGeo, titaniumTrimMat);
  rearArch.position.set(0, 0.25, -0.02);
  rearArch.rotation.x = -0.18;
  bodyGroup.add(rearArch);

  const hudGlass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.02), energyTrimMat);
  hudGlass.position.set(0, 0.32, -1.04);
  hudGlass.rotation.x = -0.45;
  bodyGroup.add(hudGlass);

  // Subtle glowing hairline cockpit brow HUD rim
  const browShape = new THREE.Shape();
  browShape.moveTo(1.48, 0.155);
  browShape.quadraticCurveTo(0.95, 0.22, -0.54, 0.25);
  browShape.lineTo(-0.54, 0.225);
  browShape.quadraticCurveTo(0.95, 0.195, 1.48, 0.13);
  browShape.closePath();
  const canopyTrim = new THREE.Mesh(extrudeSideProfile(browShape, 0.46, 0.01, 0.01, 2), energyTrimMat);
  bodyGroup.add(canopyTrim);

  // 3. Compound-Swept Curved Airfoil Delta-Wings + Sculpted Spear-Tip Canted Winglets + Recessed Plasma Veins
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.0, -1.08); // Forward blended LERX root strake
  wingShape.quadraticCurveTo(0.44, -0.62, 1.05, -0.26); // Compound sweep elbow
  wingShape.lineTo(2.58, 0.74); // Swept outer razor leading edge
  wingShape.lineTo(2.44, 1.08); // Sleek arrow wingtip chord
  wingShape.lineTo(1.18, 0.72); // Notched stealth trailing edge
  wingShape.lineTo(0.52, 0.94); // Inner elevon trailing edge
  wingShape.lineTo(0.0, 0.88);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.028,
    curveSegments: 14,
  });
  wingGeo.rotateX(Math.PI / 2);
  wingGeo.computeVertexNormals();

  // Dark stealth composite upper wing inlay panel
  const inlayShape = new THREE.Shape();
  inlayShape.moveTo(0.28, -0.42);
  inlayShape.lineTo(1.94, 0.56);
  inlayShape.lineTo(1.82, 0.80);
  inlayShape.lineTo(0.42, 0.58);
  inlayShape.closePath();
  const inlayGeo = new THREE.ExtrudeGeometry(inlayShape, {
    depth: 0.072,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.012,
    bevelThickness: 0.012,
  });
  inlayGeo.rotateX(Math.PI / 2);

  // Swept razor spear-tip winglet profile (replaces flat black square paddles!)
  const wingletShape = new THREE.Shape();
  wingletShape.moveTo(0.32, 0.0);
  wingletShape.lineTo(-0.22, 0.56);
  wingletShape.lineTo(-0.46, 0.52);
  wingletShape.lineTo(-0.24, 0.0);
  wingletShape.closePath();
  const wingletGeo = extrudeSideProfile(wingletShape, 0.042, 0.012, 0.012, 2);

  // Tapered beveled stealth V-tail stabilizer profile
  const vTailShape = new THREE.Shape();
  vTailShape.moveTo(0.58, 0.0);
  vTailShape.lineTo(-0.18, 0.92);
  vTailShape.lineTo(-0.56, 0.86);
  vTailShape.lineTo(-0.42, 0.0);
  vTailShape.closePath();
  const vTailGeo = extrudeSideProfile(vTailShape, 0.048, 0.014, 0.014, 2);

  // Sculpted streamlined lateral intake fairing
  const intakeShape = new THREE.Shape();
  intakeShape.moveTo(0.94, 0.08);
  intakeShape.lineTo(0.68, -0.14);
  intakeShape.lineTo(-1.12, -0.14);
  intakeShape.lineTo(-1.32, 0.04);
  intakeShape.lineTo(-0.88, 0.18);
  intakeShape.lineTo(0.62, 0.16);
  intakeShape.closePath();
  const intakeGeo = extrudeSideProfile(intakeShape, 0.34, 0.045, 0.05, 3);

  const leftWingTip = new THREE.Object3D();
  leftWingTip.position.set(-3.04, 0.16, 1.06);
  bodyGroup.add(leftWingTip);

  const rightWingTip = new THREE.Object3D();
  rightWingTip.position.set(3.04, 0.16, 1.06);
  bodyGroup.add(rightWingTip);

  const wingPivots: THREE.Group[] = [];
  const wingletPivots: THREE.Group[] = [];
  const vTailPivots: THREE.Group[] = [];

  for (const side of [-1, 1]) {
    // Dedicated sweep pivot so compound delta wings sweep cleanly backward into a Manta Hydro-Submarine underwater!
    const wingPivot = new THREE.Group();
    wingPivot.position.set(side * 0.46, 0.0, 0.12);
    bodyGroup.add(wingPivot);
    wingPivots.push(wingPivot);

    const wingHolder = new THREE.Group();
    if (side < 0) wingHolder.scale.x = -1;
    wingPivot.add(wingHolder);

    const wingMesh = new THREE.Mesh(wingGeo, hullMat);
    wingMesh.castShadow = true;
    wingHolder.add(wingMesh);

    const inlayMesh = new THREE.Mesh(inlayGeo, darkStealthMat);
    inlayMesh.position.y = 0.012;
    wingHolder.add(inlayMesh);

    // Razor-thin glowing cyan plasma conduit embedded along the swept wing crease
    const wingVein = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.026, 0.036), energyTrimMat);
    wingVein.position.set(1.48, 0.018, 0.14);
    wingVein.rotation.y = -0.575;
    wingHolder.add(wingVein);

    // High-contrast Skyline Express crimson wing chevron accent + trailing elevon hinge trim
    const wingExpressStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.072, 0.54),
      courierAccentMat,
    );
    wingExpressStripe.position.set(1.74, 0.01, 0.62);
    wingExpressStripe.rotation.y = -0.52;
    wingHolder.add(wingExpressStripe);

    const elevonPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.045, 0.16),
      titaniumTrimMat,
    );
    elevonPanel.position.set(1.06, 0.0, 0.84);
    elevonPanel.rotation.y = -0.22;
    wingHolder.add(elevonPanel);

    // Dedicated folding winglet pivot (folds flat outward into stabilizing dive-plane underwater!)
    const wingletPivot = new THREE.Group();
    wingletPivot.position.set(2.54, 0.0, 0.96);
    wingletPivot.rotation.z = -0.34;
    wingHolder.add(wingletPivot);
    wingletPivots.push(wingletPivot);

    const winglet = new THREE.Mesh(wingletGeo, darkStealthMat);
    wingletPivot.add(winglet);

    const wingletGlow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.54, 0.028), energyTrimMat);
    wingletGlow.position.set(0.08, 0.26, -0.08);
    wingletGlow.rotation.x = 0.62;
    wingletPivot.add(wingletGlow);

    // Crisp port (red) / starboard (emerald) aviation strobe pod at each wingtip
    const navBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 8, 8),
      side < 0 ? portNavMat : stbdNavMat,
    );
    navBulb.position.set(0.04, 0.52, -0.18);
    wingletPivot.add(navBulb);

    // Sculpted blended lateral intake fairing flanking the fuselage + recessed glowing compressor ring
    const intake = new THREE.Mesh(intakeGeo, darkStealthMat);
    intake.position.set(side * 0.62, -0.02, 0.28);
    bodyGroup.add(intake);

    const intakeLip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.06), titaniumTrimMat);
    intakeLip.position.set(side * 0.62, 0.13, -0.64);
    intakeLip.rotation.y = side * -0.26;
    bodyGroup.add(intakeLip);

    const intakeSlit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.048), energyTrimMat);
    intakeSlit.position.set(side * 0.62, 0.05, -0.64);
    intakeSlit.rotation.y = side * -0.26;
    bodyGroup.add(intakeSlit);

    const intakeFanRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 14), energyTrimMat);
    intakeFanRing.position.set(side * 0.62, -0.02, -0.56);
    intakeFanRing.rotation.y = side * -0.22;
    bodyGroup.add(intakeFanRing);

    // Tapered beveled outward-canted stealth V-tail pivot (flattens sleekly into dive-rudders underwater!)
    const vTailPivot = new THREE.Group();
    vTailPivot.position.set(side * 0.54, 0.12, 1.38);
    vTailPivot.rotation.z = side * -0.52;
    bodyGroup.add(vTailPivot);
    vTailPivots.push(vTailPivot);

    const vTail = new THREE.Mesh(vTailGeo, hullMat);
    vTailPivot.add(vTail);

    const vTailStripe = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.24, 0.42), courierAccentMat);
    vTailStripe.position.set(0, 0.68, 0.24);
    vTailPivot.add(vTailStripe);

    const vTailAccent = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.84, 0.028), energyTrimMat);
    vTailAccent.position.set(0, 0.42, 0.36);
    vTailAccent.rotation.x = 0.16;
    vTailPivot.add(vTailAccent);
  }

  // Retractable aquatic dorsal keel fin + pressurized aqua energy shell + morph shockwave ring
  const planeDorsalShape = new THREE.Shape();
  planeDorsalShape.moveTo(0.65, 0.0);
  planeDorsalShape.lineTo(-0.42, 0.64);
  planeDorsalShape.lineTo(-0.92, 0.54);
  planeDorsalShape.lineTo(-0.78, 0.0);
  planeDorsalShape.closePath();
  const dorsalHydroFin = new THREE.Mesh(
    extrudeSideProfile(planeDorsalShape, 0.044, 0.012, 0.012, 2),
    darkStealthMat,
  );
  dorsalHydroFin.position.set(0, 0.32, 0.86);
  dorsalHydroFin.scale.set(1, 0.02, 1);
  dorsalHydroFin.visible = false;
  bodyGroup.add(dorsalHydroFin);

  const aquaShellMat = new THREE.MeshBasicMaterial({
    color: 0x22ffe4,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const aquaShellMesh = new THREE.Mesh(new THREE.SphereGeometry(0.95, 22, 16), aquaShellMat);
  aquaShellMesh.scale.set(0.96, 0.52, 2.55);
  aquaShellMesh.position.set(0, 0.05, -0.18);
  aquaShellMesh.visible = false;
  bodyGroup.add(aquaShellMesh);

  const morphRingMat = new THREE.MeshBasicMaterial({
    color: 0x38ffe8,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const morphRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.55, 36), morphRingMat);
  morphRing.position.set(0, 0.0, 0.1);
  morphRing.visible = false;
  bodyGroup.add(morphRing);

  // 4. Articulated Swept Beveled Forward Maneuver Canards
  const canardShape = new THREE.Shape();
  canardShape.moveTo(0.0, -0.22);
  canardShape.lineTo(0.84, 0.14);
  canardShape.lineTo(0.76, 0.30);
  canardShape.lineTo(0.0, 0.18);
  canardShape.closePath();
  const canardGeo = new THREE.ExtrudeGeometry(canardShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.012,
    bevelThickness: 0.012,
  });
  canardGeo.rotateX(Math.PI / 2);

  const buildCanard = (side: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.42, -0.02, -1.16);
    const holder = new THREE.Group();
    if (side < 0) holder.scale.x = -1;
    const blade = new THREE.Mesh(canardGeo, hullMat);
    holder.add(blade);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.022, 0.026), energyTrimMat);
    edge.position.set(0.42, 0.0, -0.04);
    edge.rotation.y = -0.38;
    holder.add(edge);
    pivot.add(holder);
    bodyGroup.add(pivot);
    return pivot;
  };
  const leftCanard = buildCanard(-1);
  const rightCanard = buildCanard(1);

  // 5. Twin Recessed Vectoring Thruster Bells + Pure-Cyan Volumetric Animated Plasma Afterburners
  // NormalBlending keeps thruster plasma pure neon electric cyan over sunlit green grass (never tints yellow-green!)
  const thrusterPlasmaMat = createPlasmaAfterburnerMaterial(0x00d8ff, 0xe8ffff);
  thrusterPlasmaMat.blending = THREE.NormalBlending;
  const thrusterMat = new THREE.MeshBasicMaterial({
    color: 0x00f2ff,
    transparent: true,
    opacity: 0.55,
    blending: THREE.NormalBlending,
    depthWrite: false,
  });
  const thrusterInnerMat = new THREE.MeshBasicMaterial({
    color: 0xe4ffff,
    transparent: true,
    opacity: 0.72,
    alphaMap: getSoftFlameCoreAlphaMap(),
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const outerConeGeo = new THREE.ConeGeometry(0.22, 2.18, 16, 7, true);
  outerConeGeo.rotateX(Math.PI / 2);
  outerConeGeo.translate(0, 0, 1.09);

  const innerConeGeo = new THREE.ConeGeometry(0.092, 1.18, 12, 4, true);
  innerConeGeo.rotateX(Math.PI / 2);
  innerConeGeo.translate(0, 0, 0.59);

  const thrusterOuterFlames: THREE.Mesh[] = [];
  const thrusterInnerFlames: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    // Tapered metallic vectoring thruster bell + brushed titanium heat-shroud + 8-petal exhaust nozzle
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.26, 0.5, 16), darkStealthMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(side * 0.42, -0.01, 1.66);
    bodyGroup.add(nozzle);

    const heatShroud = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.026, 8, 18), titaniumTrimMat);
    heatShroud.position.set(side * 0.42, -0.01, 1.54);
    bodyGroup.add(heatShroud);

    const petalGeo = new THREE.BoxGeometry(0.065, 0.024, 0.22);
    for (let p = 0; p < 8; p += 1) {
      const ang = (p / 8) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, titaniumTrimMat);
      petal.position.set(
        side * 0.42 + Math.cos(ang) * 0.205,
        -0.01 + Math.sin(ang) * 0.205,
        1.83,
      );
      petal.rotation.z = ang + Math.PI * 0.5;
      petal.rotation.x = 0.12;
      bodyGroup.add(petal);
    }

    // Deep dark recessed thruster throat
    const throat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.16, 0.24, 12),
      new THREE.MeshBasicMaterial({ color: 0x020912 }),
    );
    throat.rotation.x = Math.PI / 2;
    throat.position.set(side * 0.42, -0.01, 1.76);
    bodyGroup.add(throat);

    // Crisp hairline cyan plasma nozzle collar
    const nozzleGlow = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.022, 8, 20), energyTrimMat);
    nozzleGlow.position.set(side * 0.42, -0.01, 1.89);
    bodyGroup.add(nozzleGlow);

    const outerFlame = new THREE.Mesh(outerConeGeo, thrusterPlasmaMat);
    outerFlame.position.set(side * 0.42, -0.01, 1.88);
    bodyGroup.add(outerFlame);
    thrusterOuterFlames.push(outerFlame);

    const innerFlame = new THREE.Mesh(innerConeGeo, thrusterInnerMat);
    innerFlame.position.set(side * 0.42, -0.01, 1.88);
    bodyGroup.add(innerFlame);
    thrusterInnerFlames.push(innerFlame);
  }

  // Keep holoRing field for API compatibility, hidden so no distracting floating hula-hoop surrounds the sleek starfighter
  const holoRingMat = new THREE.MeshBasicMaterial({
    color: 0x00e8ff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const holoRing = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.12, 12), holoRingMat);
  holoRing.visible = false;
  bodyGroup.add(holoRing);

  root.visible = false;

  return {
    root,
    spinGroup,
    bodyGroup,
    leftCanard,
    rightCanard,
    leftWingPivot: wingPivots[0],
    rightWingPivot: wingPivots[1],
    leftWingletPivot: wingletPivots[0],
    rightWingletPivot: wingletPivots[1],
    leftVTailPivot: vTailPivots[0],
    rightVTailPivot: vTailPivots[1],
    dorsalHydroFin,
    aquaShellMesh,
    aquaShellMat,
    morphRing,
    morphRingMat,
    leftWingTip,
    rightWingTip,
    thrusterOuterFlames: [thrusterOuterFlames[0], thrusterOuterFlames[1]],
    thrusterInnerFlames: [thrusterInnerFlames[0], thrusterInnerFlames[1]],
    thrusterPlasmaMat,
    thrusterMat,
    thrusterInnerMat,
    hullMat,
    darkStealthMat,
    energyTrimMat,
    holoRing,
    holoRingMat,
  };
}

export function updateSciFiPlaneRig(
  rig: SciFiPlaneRig,
  elapsed: number,
  speedNorm: number,
  surgeFactor: number,
  flapIntensity: number,
  pitchVel: number,
  rollAngle: number,
  spiralAngle: number,
  submergeMorph = 0,
  morphPulseProgress = 0,
  customNitroHex?: number,
): void {
  const m = Math.max(0, Math.min(1, submergeMorph));
  const eased = m * m * (3 - 2 * m);

  rig.spinGroup.rotation.z = spiralAngle;
  // Crisp aerospace pitch & subtle aerodynamic/hydrodynamic trim response
  rig.bodyGroup.position.y = Math.sin(elapsed * (5.2 - eased * 1.6)) * (0.032 + eased * 0.014);
  rig.bodyGroup.rotation.x = Math.max(-0.22, Math.min(0.22, pitchVel * 0.14));

  // Articulated swept forward canards deflect with pitch/roll & sweep into sleek dive-planes underwater!
  const canardBase = Math.max(-0.34, Math.min(0.34, -pitchVel * 0.24));
  const rollTrim = Math.max(-0.24, Math.min(0.24, rollAngle * 0.32));
  rig.leftCanard.rotation.x = canardBase + rollTrim;
  rig.rightCanard.rotation.x = canardBase - rollTrim;
  rig.leftCanard.rotation.y = -eased * 0.36;
  rig.rightCanard.rotation.y = eased * 0.36;

  // Clean, satisfying Sci-Fi Plane <-> Manta Hydro-Submarine Water Transformation:
  // 1. Compound delta wings sweep sharply backward & cant slightly downward into sleek torpedo manta profile!
  rig.leftWingPivot.rotation.y = eased * 0.48;
  rig.rightWingPivot.rotation.y = -eased * 0.48;
  rig.leftWingPivot.rotation.z = eased * 0.15;
  rig.rightWingPivot.rotation.z = -eased * 0.15;

  // 2. Upturned spear-tip winglets fold smoothly flat into horizontal hydro-stabilizers!
  const wingletAngle = -0.34 - eased * 1.12;
  rig.leftWingletPivot.rotation.z = wingletAngle;
  rig.rightWingletPivot.rotation.z = wingletAngle;

  // 3. Twin V-tails cant cleanly outward/downward into streamlined dive-rudders!
  rig.leftVTailPivot.rotation.z = 0.52 + eased * 0.62;
  rig.rightVTailPivot.rotation.z = -(0.52 + eased * 0.62);

  // 4. Retractable dorsal hydro-keel fin & translucent pressurized aqua shell
  rig.dorsalHydroFin.visible = eased > 0.02;
  if (rig.dorsalHydroFin.visible) {
    rig.dorsalHydroFin.scale.set(1, 0.04 + eased * 0.96, 1);
  }
  rig.aquaShellMesh.visible = eased > 0.04;
  rig.aquaShellMat.opacity = eased * (0.14 + Math.sin(elapsed * 6.0) * 0.03);

  // 5. Radial morph energy pulse ring on water entry/exit transition
  if (morphPulseProgress > 0.001 && morphPulseProgress < 0.999) {
    rig.morphRing.visible = true;
    const s = 0.7 + morphPulseProgress * 2.2;
    rig.morphRing.scale.set(s, s, 1);
    rig.morphRingMat.opacity = (1 - morphPulseProgress) * 0.78;
  } else {
    rig.morphRing.visible = false;
    rig.morphRingMat.opacity = 0;
  }

  // Keep wingtip ribbon emitters synced cleanly with swept wing tips!
  rig.leftWingTip.position.set(-(3.04 - eased * 0.92), 0.16 - eased * 0.22, 1.06 + eased * 0.95);
  rig.rightWingTip.position.set(3.04 - eased * 0.92, 0.16 - eased * 0.22, 1.06 + eased * 0.95);

  // Volumetric animated twin ion plasma / aqua-hydro thruster shader + high-frequency thrust stretch
  rig.thrusterPlasmaMat.uniforms.uTime.value = elapsed;
  _morphColorA.setHex(customNitroHex ?? 0x00d8ff);
  _morphColorB.setHex(0x14ffd8);
  rig.thrusterPlasmaMat.uniforms.uOuterColor.value.lerpColors(_morphColorA, _morphColorB, eased);
  rig.thrusterPlasmaMat.uniforms.uIntensity.value = Math.min(
    1.75,
    0.72 + speedNorm * 0.55 + surgeFactor * 0.65 + flapIntensity * 0.35 + eased * 0.22,
  );
  const pulse = 0.94 + Math.sin(elapsed * 42.0) * 0.06 + Math.cos(elapsed * 29.0) * 0.04;
  const flameLen = (0.68 + speedNorm * 1.05 + surgeFactor * 1.15 + flapIntensity * 0.55) * pulse;
  const flameRad = 0.88 + surgeFactor * 0.26 + flapIntensity * 0.14 + eased * 0.12;
  for (let i = 0; i < 2; i++) {
    rig.thrusterOuterFlames[i].scale.set(flameRad, flameRad, flameLen);
    rig.thrusterInnerFlames[i].scale.set(flameRad * 0.78, flameRad * 0.78, flameLen * 0.82);
  }
  rig.thrusterInnerMat.opacity = Math.min(0.75, 0.32 + speedNorm * 0.22 + surgeFactor * 0.24);
  _morphColorA.setHex(customNitroHex ?? 0x00eeff);
  _morphColorB.setHex(0x18ffd8);
  rig.energyTrimMat.emissive.lerpColors(_morphColorA, _morphColorB, eased);
  _morphColorA.setHex(customNitroHex ?? 0x7efbff);
  _morphColorB.setHex(0x98fff0);
  rig.energyTrimMat.color.lerpColors(_morphColorA, _morphColorB, eased);
  rig.energyTrimMat.emissiveIntensity = 1.95 + surgeFactor * 0.95 + flapIntensity * 0.5 + eased * 0.45;
}

export function disposeSciFiPlaneRig(rig: SciFiPlaneRig): void {
  rig.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material?.dispose();
      }
    }
  });
}

/**
 * Architectural Sanctuary Sentinel Spire & Crystalline Seal Obelisk obstacle for Ink Road:
 * - Luminous carved alabaster-slate sanctuary stonework with stone normal relief (never dark/muddy!)
 * - Glowing inset vertical rune veins along all 4 faces
 * - Faceted translucent coral-ruby crystal shards enhanced with Fresnel crystal shader
 * - Animated levitating apex crystal & counter-rotating orbital rune halos
 */
export function createInkObstacleGroup(
  radius: number,
  height: number,
  isMeadow: boolean,
  celStyle?: CelStyleOptions,
  aaaCtx?: AaaShaderContext,
): THREE.Group {
  const group = new THREE.Group();
  const propOutMat = celStyle ? (celStyle.propOutlineMat ?? celStyle.outlineMat) : null;
  const sunDir = aaaCtx?.sunDir ?? DEFAULT_SUN_DIR;
  const uTime = aaaCtx?.uTime ?? FALLBACK_TIME;

  const stoneMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: celStyle.palette.outcropColor,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: isMeadow ? 0x6f8c8a : 0x7e97b2,
        roughness: 0.58,
        metalness: 0.14,
        normalMap: aaaCtx?.stoneNormalTex ?? null,
        normalScale: new THREE.Vector2(0.85, 0.85),
      });

  const trimGoldMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: 0xf7c95e,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: 0xf0c45e,
        roughness: 0.24,
        metalness: 0.82,
        emissive: new THREE.Color(0xa86f18),
        emissiveIntensity: 0.28,
      });

  const crystalCoreMat = new THREE.MeshPhysicalMaterial({
    color: 0xff7a96,
    emissive: new THREE.Color(0xe6355e),
    emissiveIntensity: celStyle ? 1.05 : 0.88,
    roughness: 0.12,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  if (!celStyle) {
    enhanceCrystalMaterial(crystalCoreMat, sunDir, uTime, 0xff5a82, 0xffd2de);
  }

  const warnMat = new THREE.MeshStandardMaterial({
    color: 0xff7b95,
    emissive: new THREE.Color(0xe63b60),
    emissiveIntensity: celStyle ? 0.98 : 0.78,
    roughness: 0.2,
    transparent: true,
    opacity: celStyle ? 0.96 : 0.9,
  });

  // 1. Stepped octagonal sea-temple foundation plinth
  const basePlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.96, radius * 1.15, height * 0.22, 12),
    stoneMat,
  );
  basePlinth.position.y = height * 0.11;
  basePlinth.castShadow = true;
  basePlinth.receiveShadow = true;
  if (propOutMat) attachCelOutline(basePlinth, propOutMat, true, true);
  group.add(basePlinth);

  // 2. Smoothly sculpted fluted central obelisk shaft tapering toward crown
  const shaftHeight = height * 0.68;
  const mainPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.48, radius * 0.78, shaftHeight, 12),
    stoneMat,
  );
  mainPillar.position.y = height * 0.22 + shaftHeight * 0.5;
  mainPillar.castShadow = true;
  mainPillar.receiveShadow = true;
  if (propOutMat) attachCelOutline(mainPillar, propOutMat, true, true);
  group.add(mainPillar);

  // 3. Four carved flying-buttress fins + vertical luminous rune seams + flanking crystal shards
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.28, height * 0.58, radius * 0.62),
      stoneMat,
    );
    fin.position.set(Math.cos(a) * radius * 0.58, height * 0.34, Math.sin(a) * radius * 0.58);
    fin.rotation.y = -a;
    fin.rotation.x = 0.18;
    fin.castShadow = true;
    if (propOutMat) attachCelOutline(fin, propOutMat, true, true);
    group.add(fin);

    // Vertical glowing rune vein inset along buttress spine
    const runeVein = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.08, height * 0.44, radius * 0.10),
      warnMat,
    );
    runeVein.position.set(Math.cos(a) * radius * 0.72, height * 0.44, Math.sin(a) * radius * 0.72);
    runeVein.rotation.y = -a;
    group.add(runeVein);

    const spireShard = new THREE.Mesh(
      new THREE.OctahedronGeometry(radius * 0.26, 0),
      crystalCoreMat,
    );
    spireShard.scale.set(0.65, 1.7, 0.65);
    spireShard.position.set(
      Math.cos(a) * radius * 0.76,
      height * 0.56,
      Math.sin(a) * radius * 0.76,
    );
    if (propOutMat) attachCelOutline(spireShard, propOutMat, true, true);
    group.add(spireShard);
  }

  // 4. Ornate golden collar bands & capital crown
  for (const hFrac of [0.23, 0.56, 0.86]) {
    const rScale = hFrac < 0.3 ? 0.92 : hFrac < 0.6 ? 0.68 : 0.54;
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(radius * rScale, 0.24, 10, 20),
      trimGoldMat,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = height * hFrac;
    if (propOutMat) attachCelOutline(collar, propOutMat, true, false);
    group.add(collar);
  }

  // 5. Levitating ruby-sakura diamond sentinel crystal above spire crown
  const apexCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(Math.max(1.35, radius * 0.4), 0),
    crystalCoreMat,
  );
  apexCrystal.scale.set(0.84, 1.52, 0.84);
  apexCrystal.position.y = height + 2.0;
  if (propOutMat) attachCelOutline(apexCrystal, propOutMat, true, true);
  group.add(apexCrystal);

  // 6. Luminous dual counter-rotating orbital hazard rings at flight altitude
  const halo = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.85, 0.26, 10, 40), warnMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = Math.min(height * 0.45, 9.8);
  if (propOutMat) attachCelOutline(halo, propOutMat, true, false);
  group.add(halo);

  const upperHalo = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.78 + 0.55, 0.16, 8, 32),
    trimGoldMat,
  );
  upperHalo.rotation.x = Math.PI / 2 + 0.16;
  upperHalo.position.y = Math.min(height * 0.76, 15.2);
  group.add(upperHalo);

  group.userData.apexCrystal = apexCrystal;
  group.userData.apexBaseY = height + 2.0;
  group.userData.halo = halo;
  group.userData.upperHalo = upperHalo;

  return group;
}

let cachedXRayBeaconTex: THREE.CanvasTexture | null = null;
function getXRayBeaconTexture(): THREE.CanvasTexture {
  if (cachedXRayBeaconTex) return cachedXRayBeaconTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;

  // Soft radiant outer bloom
  const grad = ctx.createRadialGradient(half, half, 6, half, half, half - 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.82)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.28)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Crisp glowing inner diamond + ring emblem so occluded targets read cleanly from any distance
  ctx.strokeStyle = 'rgba(255,255,255,0.96)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(half, half, 26, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(half, half - 38);
  ctx.lineTo(half + 14, half - 14);
  ctx.lineTo(half + 38, half);
  ctx.lineTo(half + 14, half + 14);
  ctx.lineTo(half, half + 38);
  ctx.lineTo(half - 14, half + 14);
  ctx.lineTo(half - 38, half);
  ctx.lineTo(half - 14, half - 14);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedXRayBeaconTex = tex;
  return tex;
}

export interface XRayBeaconHandle {
  group: THREE.Group;
  sprite: THREE.Sprite;
  spriteMat: THREE.SpriteMaterial;
  xrayRing: THREE.Mesh;
  xrayRingMat: THREE.MeshBasicMaterial;
  baseScale: number;
}

/**
 * Always-visible glowing X-ray indicator (`depthTest: false`, `fog: false`, `renderOrder: 960`)
 * so target rings and the unlocked Finish Arch glow clearly even when terrain, trees, or walls block them.
 */
export function createXRayRingBeacon(
  colorHex: number,
  ringRadius: number,
  isFinish = false,
): XRayBeaconHandle {
  const group = new THREE.Group();
  group.renderOrder = 960;

  const spriteMat = new THREE.SpriteMaterial({
    map: getXRayBeaconTexture(),
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity: isFinish ? 0.96 : 0.88,
    depthTest: false,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(spriteMat);
  const baseScale = isFinish ? 16.0 : 11.5;
  sprite.scale.set(baseScale, baseScale, 1);
  sprite.position.set(0, isFinish ? ringRadius * 0.45 : 0, 0);
  sprite.renderOrder = 962;
  group.add(sprite);

  const xrayRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity: isFinish ? 0.56 : 0.44,
    depthTest: false,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  });
  const xrayRing = new THREE.Mesh(
    new THREE.TorusGeometry(ringRadius, isFinish ? 0.44 : 0.30, 8, 28),
    xrayRingMat,
  );
  xrayRing.renderOrder = 961;
  group.add(xrayRing);

  return { group, sprite, spriteMat, xrayRing, xrayRingMat, baseScale };
}

/** Mandatory upright fly-through Ink Ring Portal for Ink Road levels */
export function createKeystoneShrineGroup(
  isMeadow: boolean,
  ringRadius = 7.8,
  celStyle?: CelStyleOptions,
): {
  group: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  crystalMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
  veilMat: THREE.MeshBasicMaterial;
  xrayBeacon: XRayBeaconHandle;
} {
  const group = new THREE.Group();
  const propOutMat = celStyle ? (celStyle.propOutlineMat ?? celStyle.outlineMat) : null;
  const torusR = Math.max(5.6, ringRadius * 0.9);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xffdf6b,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: celStyle ? 1.15 : 0.95,
    roughness: 0.18,
    metalness: 0.22,
  });

  // Upright main Ink Ring torus for flying straight through
  const ring = new THREE.Mesh(new THREE.TorusGeometry(torusR, 0.44, 10, 34), ringMat);
  if (propOutMat) attachCelOutline(ring, propOutMat, true, false);
  group.add(ring);

  // Subtle luminous inner shimmer portal ring
  const veilMat = new THREE.MeshBasicMaterial({
    color: isMeadow ? 0xfff0b8 : 0xffe4a3,
    transparent: true,
    opacity: celStyle ? 0.26 : 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const innerVeil = new THREE.Mesh(
    new THREE.RingGeometry(torusR - 1.6, torusR - 0.4, 30),
    veilMat,
  );
  group.add(innerVeil);

  // Floating keystone crown gem hovering directly at ring top apex (sightline always clean!)
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xffd65c,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 1.05,
    roughness: 0.16,
    metalness: 0.25,
  });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.6, 0), crystalMat);
  crystal.scale.set(0.85, 1.35, 0.85);
  crystal.position.y = torusR + 1.55;
  if (propOutMat) attachCelOutline(crystal, propOutMat, true, true);
  group.add(crystal);

  // Winged ring anchor brackets at 9 & 3 o'clock
  const finMat = celStyle
    ? new THREE.MeshToonMaterial({
        color: celStyle.palette.spiritAccentColor,
        gradientMap: celStyle.toonGradient,
      })
    : new THREE.MeshStandardMaterial({
        color: isMeadow ? 0xf6d16a : 0xf4a8c0,
        emissive: new THREE.Color(isMeadow ? 0xd99e26 : 0xc96e8c),
        emissiveIntensity: 0.35,
        roughness: 0.35,
      });
  const finGeo = new THREE.ConeGeometry(0.48, 1.75, 5);
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.position.set(side * (torusR + 0.7), 0, 0);
    fin.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    if (propOutMat) attachCelOutline(fin, propOutMat, true, true);
    group.add(fin);
  }

  // Always-visible glowing Gold X-Ray indicator so required rings shine through hills & trees
  const xrayBeacon = createXRayRingBeacon(0xffd94a, torusR, false);
  group.add(xrayBeacon.group);
  group.userData.xrayBeacon = xrayBeacon;

  return { group, crystal, ring, crystalMat, ringMat, veilMat, xrayBeacon };
}

/** Floating Ink Dewdrop Orb */
export function createInkOrbGroup(celStyle?: CelStyleOptions): THREE.Group {
  const group = new THREE.Group();
  const propOutMat = celStyle ? (celStyle.propOutlineMat ?? celStyle.outlineMat) : null;
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffe3a8,
    emissive: new THREE.Color(0xebaa44),
    emissiveIntensity: 0.72,
    roughness: 0.14,
    clearcoat: 1.0,
  });
  const drop = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 2), mat);
  drop.scale.set(0.85, 1.25, 0.85);
  if (propOutMat) attachCelOutline(drop, propOutMat, true, true);
  group.add(drop);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(2.4, 0.12, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff1c9, transparent: true, opacity: 0.78 }),
  );
  halo.rotation.x = Math.PI / 3;
  group.add(halo);
  return group;
}

/**
 * Fixed-color Modifier Ring along optional creative arcs:
 * Green = Boost, Violet = Moon Bounce, Cyan = Magnet Rail, Blue = Hydro Jet,
 * Orange = Drift Blaze, Magenta = Chrono Pulse.
 */
export function createInkBoostPadGroup(
  modifierType: RoadModifierType = 'boost',
  celStyle?: CelStyleOptions,
): THREE.Group {
  const group = new THREE.Group();
  const propOutMat = celStyle ? (celStyle.propOutlineMat ?? celStyle.outlineMat) : null;
  const meta = ROAD_MODIFIER_META[modifierType];
  const isGoldenRare = modifierType === 'golden-chaos';
  const mainRadius = isGoldenRare ? 6.5 : 6.0;

  const ringMat = new THREE.MeshStandardMaterial({
    color: meta.colorHex,
    emissive: new THREE.Color(meta.emissiveHex),
    emissiveIntensity: isGoldenRare ? 1.65 : 1.25,
    roughness: isGoldenRare ? 0.12 : 0.18,
    metalness: isGoldenRare ? 0.76 : 0.22,
  });
  const outer = new THREE.Mesh(
    new THREE.TorusGeometry(mainRadius, isGoldenRare ? 0.52 : 0.44, 12, 36),
    ringMat,
  );
  if (propOutMat) attachCelOutline(outer, propOutMat, true, false);
  group.add(outer);

  const accentRing = new THREE.Mesh(
    new THREE.TorusGeometry(mainRadius + 0.85, isGoldenRare ? 0.18 : 0.14, 8, 32),
    new THREE.MeshBasicMaterial({
      color: isGoldenRare ? 0xfff3b0 : 0xffffff,
      transparent: true,
      opacity: isGoldenRare ? 0.92 : 0.72,
    }),
  );
  group.add(accentRing);

  const veilMat = new THREE.MeshBasicMaterial({
    color: meta.colorHex,
    transparent: true,
    opacity: isGoldenRare ? 0.36 : 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const inner = new THREE.Mesh(
    new THREE.RingGeometry(isGoldenRare ? 3.0 : 3.2, mainRadius - 0.55, 28),
    veilMat,
  );
  group.add(inner);

  if (isGoldenRare) {
    // Dazzling Royal-Gold Double Counter-Rotating Ornate Filigree Halos + 8 Star-Diamond Prongs!
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffe566,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const chaosHaloA = new THREE.Mesh(new THREE.TorusGeometry(mainRadius + 1.35, 0.14, 8, 36), haloMat);
    chaosHaloA.rotation.x = 0.42;
    chaosHaloA.rotation.y = 0.28;
    group.add(chaosHaloA);

    const chaosHaloB = new THREE.Mesh(new THREE.TorusGeometry(mainRadius + 1.7, 0.11, 8, 36), haloMat);
    chaosHaloB.rotation.x = -0.38;
    chaosHaloB.rotation.y = -0.34;
    group.add(chaosHaloB);

    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfff4b8,
      emissive: new THREE.Color(0xffb800),
      emissiveIntensity: 1.85,
      roughness: 0.1,
      metalness: 0.65,
    });
    const starGeo = new THREE.OctahedronGeometry(0.95, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const star = new THREE.Mesh(starGeo, starMat);
      star.position.set(Math.cos(a) * (mainRadius + 1.05), Math.sin(a) * (mainRadius + 1.05), 0);
      star.scale.set(0.82, 1.5, 0.82);
      star.rotation.z = a - Math.PI * 0.5;
      group.add(star);
    }

    group.userData.chaosHaloA = chaosHaloA;
    group.userData.chaosHaloB = chaosHaloB;
  } else {
    // 4 glowing directional chevron prongs around the modifier ring perimeter
    const prongGeo = new THREE.OctahedronGeometry(0.75, 0);
    const prongMat = new THREE.MeshBasicMaterial({ color: meta.colorHex });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const prong = new THREE.Mesh(prongGeo, prongMat);
      prong.position.set(Math.cos(a) * 6.9, Math.sin(a) * 6.9, 0);
      prong.scale.set(0.85, 1.35, 0.85);
      group.add(prong);
    }
  }

  // Always-visible glowing X-ray beacon in the modifier's exact fixed color!
  const xrayBeacon = createXRayRingBeacon(meta.colorHex, mainRadius, false);
  group.add(xrayBeacon.group);

  group.userData.ringMat = ringMat;
  group.userData.veilMat = veilMat;
  group.userData.modifierType = modifierType;
  group.userData.xrayBeacon = xrayBeacon;
  return group;
}

/** Checkered / luminous Finish Sanctuary Arch for Ink Road (hidden until all required rings & rule are met!) */
export function createInkFinishArchGroup(radius: number, celStyle?: CelStyleOptions): THREE.Group {
  const group = new THREE.Group();
  const propOutMat = celStyle ? (celStyle.propOutlineMat ?? celStyle.outlineMat) : null;
  const archMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0x34f5c5),
    emissiveIntensity: 0.95,
    roughness: 0.18,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffdf70,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 1.1,
    roughness: 0.18,
  });

  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.62, 12, 40), archMat);
  if (propOutMat) attachCelOutline(ring, propOutMat, true, false);
  group.add(ring);

  const crown = new THREE.Mesh(new THREE.TorusGeometry(radius + 1.15, 0.24, 8, 40), goldMat);
  if (propOutMat) attachCelOutline(crown, propOutMat, true, false);
  group.add(crown);

  const veilMat = new THREE.MeshBasicMaterial({
    color: 0x6ffce0,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const veil = new THREE.Mesh(new THREE.CircleGeometry(radius - 0.65, 32), veilMat);
  group.add(veil);

  // Always-visible emerald-gold X-ray beacon (automatically hidden while Finish Arch group is hidden!)
  const xrayBeacon = createXRayRingBeacon(0x34f5c5, radius, true);
  group.add(xrayBeacon.group);

  group.userData.crown = crown;
  group.userData.veilMat = veilMat;
  group.userData.archMat = archMat;
  group.userData.xrayBeacon = xrayBeacon;
  return group;
}

/**
 * Generates a tileable procedural Sky-Highway asphalt & lane-marking texture via HTML5 2D Canvas.
 */
export function createRoadSurfaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Crisp twilight-slate base asphalt
  ctx.fillStyle = '#364659';
  ctx.fillRect(0, 0, size, size);

  // Subtle deterministic micro-aggregate & speed chevron texture so car speed reads crisply
  for (let i = 0; i < 2800; i++) {
    const rx = ((i * 73) % 997) / 997;
    const ry = ((i * 193) % 991) / 991;
    const shade = i % 2 === 0 ? 255 : 18;
    ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.05)`;
    ctx.fillRect(rx * size, ry * size, 2.5, 2.5);
  }

  // Subtle road-center speed chevrons
  ctx.strokeStyle = 'rgba(130, 225, 240, 0.14)';
  ctx.lineWidth = 4;
  for (let c = 0; c < 4; c++) {
    const cy = (c + 0.5) * (size / 4);
    ctx.beginPath();
    ctx.moveTo(size * 0.34, cy + 22);
    ctx.lineTo(size * 0.5, cy - 10);
    ctx.lineTo(size * 0.66, cy + 22);
    ctx.stroke();
  }

  // Outer shoulder solid white/cyan lines (u ~ 0.09 & 0.91)
  ctx.fillStyle = 'rgba(244, 249, 255, 0.92)';
  ctx.fillRect(size * 0.075, 0, size * 0.032, size);
  ctx.fillRect(size * 0.893, 0, size * 0.032, size);

  // Subtle inner track-tire wear bands
  ctx.fillStyle = 'rgba(20, 30, 42, 0.2)';
  ctx.fillRect(size * 0.25, 0, size * 0.14, size);
  ctx.fillRect(size * 0.61, 0, size * 0.14, size);

  // Center dashed lane divider (u = 0.5)
  ctx.fillStyle = 'rgba(255, 232, 160, 0.9)';
  const dashCount = 4;
  const dashStep = size / dashCount;
  for (let d = 0; d < dashCount; d++) {
    ctx.fillRect(size * 0.486, d * dashStep + dashStep * 0.16, size * 0.028, dashStep * 0.56);
  }

  // Outer U edges reserved for neutral solid tint on curbs/underside
  ctx.fillStyle = '#d9e3ee';
  ctx.fillRect(0, 0, size * 0.04, size);
  ctx.fillRect(size * 0.96, 0, size * 0.04, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export interface InkRoadDeckMesh {
  group: THREE.Group;
  drawRibbonMesh: THREE.Mesh;
  drawRibbonMat: THREE.ShaderMaterial;
  drawGeo: THREE.BufferGeometry;
  drawPositions: Float32Array;
  drawUvs: Float32Array;
  drawColors: Float32Array;
  drawMaxSamples: number;
  highwayMesh: THREE.Mesh;
  standardHighwayMat: THREE.MeshStandardMaterial;
  sciFiHighwayMat: THREE.ShaderMaterial;
  highwayGeo: THREE.BufferGeometry;
  highwayPositions: Float32Array;
  highwayNormals: Float32Array;
  highwayUvs: Float32Array;
  highwayColors: Float32Array;
  highwayTopMask: Float32Array;
  highwayBaseIndices: Uint32Array;
  highwayLiveIndices: Uint32Array;
  highwayMaxSamples: number;
  guardrailMesh: THREE.Mesh;
  standardGuardrailMat: THREE.MeshStandardMaterial;
  sciFiGuardrailMat: THREE.ShaderMaterial;
  guardrailGeo: THREE.BufferGeometry;
  guardrailPositions: Float32Array;
  guardrailNormals: Float32Array;
  guardrailColors: Float32Array;
  guardrailBaseIndices: Uint32Array;
  guardrailLiveIndices: Uint32Array;
  roadTexture: THREE.CanvasTexture;
  roadNormalTexture: THREE.DataTexture;
}

/**
 * Multi-stage pre-allocated 3D Sky-Road assembly:
 * 1) `drawRibbonMesh`: Soft Airbrush Graffiti Spray Trail (feathered aerosol mist & paint speckles that
 *    do not show a sharp 3D road during Stage 1 Drawing when Graffiti Spray mode is enabled).
 * 2) `highwayMesh`: Wide 8-vertex-per-ring 3D textured viaduct highway with raised curbs, lane lines & keel.
 * 3) `guardrailMesh`: Visible 3D Left & Right Safety Guardrail Barrier Walls with luminous chevron top rails
 *    shown when the No-Fall Side Barriers setting is enabled.
 */
export function createInkRoadDeckMesh(
  maxSamples = 3600,
  maxAnisotropy = 4,
  aaaCtx?: AaaShaderContext,
): InkRoadDeckMesh {
  const group = new THREE.Group();
  const sunDir = aaaCtx?.sunDir ?? DEFAULT_SUN_DIR;
  const uTime = aaaCtx?.uTime ?? FALLBACK_TIME;

  // 1. Soft Airbrush Graffiti Spray Trail Mesh (supports full-length path with locked world-space UVs)
  const drawVerts = maxSamples * 2;
  const drawPositions = new Float32Array(drawVerts * 3);
  const drawUvs = new Float32Array(drawVerts * 2);
  const drawColors = new Float32Array(drawVerts * 3);
  const drawIndices: number[] = [];
  for (let i = 0; i < maxSamples - 1; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2;
    const d = (i + 1) * 2 + 1;
    drawIndices.push(a, b, c, b, d, c);
  }
  const drawGeo = new THREE.BufferGeometry();
  drawGeo.setAttribute('position', new THREE.BufferAttribute(drawPositions, 3));
  drawGeo.setAttribute('uv', new THREE.BufferAttribute(drawUvs, 2));
  drawGeo.setAttribute('color', new THREE.BufferAttribute(drawColors, 3));
  drawGeo.setIndex(drawIndices);
  drawGeo.setDrawRange(0, 0);

  const drawRibbonMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      attribute vec3 color;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vCamDist;
      void main() {
        vUv = uv;
        vColor = color;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vCamDist = length(mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vCamDist;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        float camClear = smoothstep(4.2, 11.2, vCamDist);
        if (camClear <= 0.015) discard;
        // vUv.x is 0..1 across spray width; vUv.y is locked world-space arc distance so spray never slides!
        float distCenter = abs(vUv.x - 0.5) * 2.0;

        // Soft feathered airbrush cloud core + fine aerosol paint stipple
        vec2 worldUv = vec2(vUv.x * 5.5, vUv.y * 1.35);
        float cloudMist = valueNoise(worldUv) * 0.65 + valueNoise(worldUv * 2.7) * 0.35;
        float fineSpeckle = hash21(floor(vec2(vUv.x * 56.0, vUv.y * 18.0)));
        float speckleDots = smoothstep(0.62, 0.96, fineSpeckle) * (1.0 - smoothstep(0.86, 1.0, distCenter));

        float softGaussian = exp(-distCenter * distCenter * 3.6) * (1.0 - smoothstep(0.75, 1.0, distCenter));
        float sprayDensity = softGaussian * (0.55 + cloudMist * 0.45) + speckleDots * 0.24 * (1.0 - distCenter * 0.6);

        // Subtle, airy graffiti spray opacity (not sharp or overpowering)
        float alpha = sprayDensity * 0.36 * camClear;
        if (alpha < 0.012) discard;

        vec3 softTint = mix(vColor, vec3(1.0, 0.97, 0.94), softGaussian * 0.28);
        gl_FragColor = vec4(softTint, min(0.36, alpha));
      }
    `,
  });
  const drawRibbonMesh = new THREE.Mesh(drawGeo, drawRibbonMat);
  drawRibbonMesh.frustumCulled = false;
  drawRibbonMesh.renderOrder = 2;
  group.add(drawRibbonMesh);

  // 2. 3D Viaduct Highway Mesh (8 vertices per cross-section ring, with analytic vertex normals for zero-lag 60fps updates)
  const highwayPositions = new Float32Array(maxSamples * 8 * 3);
  const highwayNormals = new Float32Array(maxSamples * 8 * 3);
  const highwayUvs = new Float32Array(maxSamples * 8 * 2);
  const highwayColors = new Float32Array(maxSamples * 8 * 3);
  const highwayTopMask = new Float32Array(maxSamples * 8);
  const ringQuads: Array<[number, number]> = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 6],
    [7, 0],
  ];
  const highwayBaseIndices = new Uint32Array((maxSamples - 1) * 42);
  let hIdxCursor = 0;
  for (let i = 0; i < maxSamples - 1; i++) {
    const r0 = i * 8;
    const r1 = (i + 1) * 8;
    for (const [s, sn] of ringQuads) {
      const a = r0 + s;
      const b = r0 + sn;
      const c = r1 + s;
      const d = r1 + sn;
      highwayBaseIndices[hIdxCursor++] = a;
      highwayBaseIndices[hIdxCursor++] = b;
      highwayBaseIndices[hIdxCursor++] = c;
      highwayBaseIndices[hIdxCursor++] = b;
      highwayBaseIndices[hIdxCursor++] = d;
      highwayBaseIndices[hIdxCursor++] = c;
    }
  }
  const highwayLiveIndices = new Uint32Array(highwayBaseIndices);
  const highwayGeo = new THREE.BufferGeometry();
  highwayGeo.setAttribute('position', new THREE.BufferAttribute(highwayPositions, 3));
  highwayGeo.setAttribute('normal', new THREE.BufferAttribute(highwayNormals, 3));
  highwayGeo.setAttribute('uv', new THREE.BufferAttribute(highwayUvs, 2));
  highwayGeo.setAttribute('color', new THREE.BufferAttribute(highwayColors, 3));
  highwayGeo.setAttribute('aTopMask', new THREE.BufferAttribute(highwayTopMask, 1));
  highwayGeo.setIndex(new THREE.BufferAttribute(highwayLiveIndices, 1));
  highwayGeo.setDrawRange(0, 0);

  const roadTexture = createRoadSurfaceTexture(maxAnisotropy);
  const roadNormalTexture = createRoadNormalDetailTexture(maxAnisotropy);
  const highwayMat = new THREE.MeshStandardMaterial({
    map: roadTexture,
    normalMap: roadNormalTexture,
    normalScale: new THREE.Vector2(0.54, 0.54),
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.22,
    side: THREE.DoubleSide,
  });
  enhanceRoadHighwayMaterial(highwayMat, sunDir, uTime);

  // Serene Architectural Hard-Light Optical Glass Hologram Highway Shader
  // Crisp world-locked edge rails & true-aspect subtle micro-hex weave (zero stretched diamonds, zero moiré, never blinding!)
  const sciFiHighwayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      attribute vec3 color;
      attribute float aTopMask;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying float vCamDist;
      varying float vTopMask;
      void main() {
        vUv = uv;
        vColor = color;
        vTopMask = aTopMask;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vec4 mvPos = viewMatrix * worldPos;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        vCamDist = length(mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying float vCamDist;
      varying float vTopMask;

      // True regular hexagonal lattice distance to cell border
      float hexEdgeDist(vec2 p) {
        const vec2 s = vec2(1.0, 1.7320508);
        vec2 h = s * 0.5;
        vec2 a = mod(p, s) - h;
        vec2 b = mod(p - h, s) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float e = max(dot(abs(gv), normalize(s)), abs(gv.x));
        return 0.5 - e;
      }

      void main() {
        // Gentle camera-proximity clearance so hologram deck never cuts harshly across the camera lens
        float camClear = smoothstep(5.2, 12.8, vCamDist);
        if (camClear <= 0.015) discard;

        float across = vUv.x;
        float along = vUv.y;
        float ndotv = abs(dot(normalize(vWorldNormal), normalize(vViewDir)));
        // Rotation-invariant top-deck mask so 90deg banked walls & 360deg corkscrew roads stay crisp!
        float topSurface = clamp(vTopMask, 0.0, 1.0);

        // True world-meter coordinates (19.6m total deck width across, 9.0m per along UV unit)
        vec2 worldMeters = vec2((across - 0.5) * 19.6, along * 9.0);

        // 1. Delicate regular micro-hex weave (world-locked for real speed feel, smoothly mip-faded with distance & grazing angle)
        vec2 hexUv = worldMeters * 0.34;
        float hd = hexEdgeDist(hexUv);
        float fw = max(0.008, fwidth(hd) * 1.15);
        float hexMipFade = (1.0 - smoothstep(22.0, 86.0, vCamDist)) * smoothstep(0.08, 0.32, ndotv);
        float deckInterior = smoothstep(0.052, 0.095, across) * (1.0 - smoothstep(0.905, 0.948, across));
        float hexLine = (1.0 - smoothstep(0.008, 0.008 + fw * 1.35, hd)) * hexMipFade * deckInterior * topSurface;

        // 2. Subtle architectural expansion joints & twin hairline guide rails (keeps crisp depth & motion sense)
        float jointPhase = abs(fract(worldMeters.y * 0.09) - 0.5);
        float crossJoint = (1.0 - smoothstep(0.006, 0.022, jointPhase)) * (1.0 - smoothstep(32.0, 110.0, vCamDist)) * deckInterior * topSurface;
        float innerHairline =
          (smoothstep(0.008, 0.002, abs(across - 0.28)) +
           smoothstep(0.008, 0.002, abs(across - 0.72))) *
          (1.0 - smoothstep(36.0, 120.0, vCamDist)) * topSurface;

        // 3. Razor-clean architectural containment borders right along drivable deck edges (crystal-clear silhouette & jump gap read, zero thick neon walls!)
        float edgeDist = min(abs(across - 0.058), abs(across - 0.942));
        float mainEdgeRail = smoothstep(0.011, 0.0022, edgeDist) * topSurface;
        float outerRimLine =
          (smoothstep(0.009, 0.002, abs(across - 0.018)) +
           smoothstep(0.009, 0.002, abs(across - 0.982))) * 0.45;
        float edgeGlowHalo = smoothstep(0.042, 0.0, edgeDist) * 0.24 * topSurface;

        // 4. Serene minimal center directional flow ticks (slow calm breath, zero harsh strobe!)
        float chevCoord = worldMeters.y * 0.085 - abs(across - 0.5) * 1.15;
        float chevPhase = abs(fract(chevCoord) - 0.5);
        float chevron =
          smoothstep(0.024, 0.006, chevPhase) *
          smoothstep(0.105, 0.02, abs(across - 0.5)) *
          (1.0 - smoothstep(30.0, 105.0, vCamDist)) * topSurface;
        float calmBreath = 0.74 + 0.26 * sin(worldMeters.y * 0.14 - uTime * 2.1);

        // Soft optical glass Fresnel sheen
        float fresnel = pow(1.0 - ndotv, 2.8);
        float centerVeil = exp(-pow((across - 0.5) / 0.42, 2.0));

        // Preserve exact 3-color lane identity (Cyan Speed / Gold Aero / Emerald Control) & Modifier pads
        float maxC = max(vColor.r, max(vColor.g, vColor.b));
        float minC = min(vColor.r, min(vColor.g, vColor.b));
        float colorSat = smoothstep(0.14, 0.32, maxC - minC);

        vec3 defaultCyan = vec3(0.16, 0.86, 0.96);
        vec3 laneTint = mix(defaultCyan, clamp(vColor, 0.0, 1.0), colorSat);
        // Calm frosted optical glass body (pastel-refined, never neon retina burn)
        vec3 glassBody = mix(vec3(0.08, 0.26, 0.36), laneTint * 0.46 + vec3(0.10, 0.14, 0.18), colorSat);
        vec3 frostedSheen = mix(laneTint * 0.80, vec3(0.94, 0.99, 1.0), 0.44);
        vec3 railCore = mix(laneTint, vec3(0.97, 1.0, 1.0), 0.54);

        vec3 col = mix(glassBody, frostedSheen, 0.24 + centerVeil * 0.14 + fresnel * 0.30);
        col = mix(col, railCore, clamp(hexLine * 0.28 + crossJoint * 0.18 + innerHairline * 0.22, 0.0, 0.65));
        col += laneTint * (mainEdgeRail * 0.58 + outerRimLine * 0.24 + edgeGlowHalo * 0.20 + chevron * 0.24 * calmBreath);
        col += railCore * (mainEdgeRail * 0.30 + chevron * 0.12 * calmBreath);

        // Calm, airy opacity inside the lane so landscape shines gently through; razor borders for effortless readability
        float surfaceWeight = mix(0.16, 1.0, topSurface);
        float baseAlpha = 0.125 + fresnel * 0.085 + edgeGlowHalo * 0.095 + colorSat * 0.032;
        float lineAlpha =
          hexLine * 0.145 +
          crossJoint * 0.09 +
          innerHairline * 0.10 +
          chevron * 0.16 +
          mainEdgeRail * 0.44 +
          outerRimLine * 0.20;
        float alpha = clamp((baseAlpha + lineAlpha) * surfaceWeight, 0.0, 0.58) * camClear;
        if (alpha <= 0.012) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const highwayMesh = new THREE.Mesh(highwayGeo, highwayMat);
  highwayMesh.frustumCulled = false;
  highwayMesh.receiveShadow = true;
  highwayMesh.visible = false;
  group.add(highwayMesh);

  // 3. 3D Side Guardrail Energy-Glass Safety Barrier Walls Mesh
  const guardrailPositions = new Float32Array(maxSamples * 8 * 3);
  const guardrailNormals = new Float32Array(maxSamples * 8 * 3);
  const guardrailColors = new Float32Array(maxSamples * 8 * 3);
  const wallQuads: Array<[number, number]> = [
    [0, 1],
    [1, 2],
    [2, 3],
    [4, 5],
    [5, 6],
    [6, 7],
  ];
  const guardrailBaseIndices = new Uint32Array((maxSamples - 1) * 36);
  let gIdxCursor = 0;
  for (let i = 0; i < maxSamples - 1; i++) {
    const r0 = i * 8;
    const r1 = (i + 1) * 8;
    for (const [s, sn] of wallQuads) {
      const a = r0 + s;
      const b = r0 + sn;
      const c = r1 + s;
      const d = r1 + sn;
      guardrailBaseIndices[gIdxCursor++] = a;
      guardrailBaseIndices[gIdxCursor++] = b;
      guardrailBaseIndices[gIdxCursor++] = c;
      guardrailBaseIndices[gIdxCursor++] = b;
      guardrailBaseIndices[gIdxCursor++] = d;
      guardrailBaseIndices[gIdxCursor++] = c;
    }
  }
  const guardrailLiveIndices = new Uint32Array(guardrailBaseIndices);
  const guardrailGeo = new THREE.BufferGeometry();
  guardrailGeo.setAttribute('position', new THREE.BufferAttribute(guardrailPositions, 3));
  guardrailGeo.setAttribute('normal', new THREE.BufferAttribute(guardrailNormals, 3));
  guardrailGeo.setAttribute('color', new THREE.BufferAttribute(guardrailColors, 3));
  guardrailGeo.setIndex(new THREE.BufferAttribute(guardrailLiveIndices, 1));
  guardrailGeo.setDrawRange(0, 0);

  const guardrailMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.22,
    metalness: 0.36,
    emissive: new THREE.Color(0x2d7c96),
    emissiveIntensity: 0.32,
    side: THREE.DoubleSide,
  });
  enhanceEnergyBarrierMaterial(guardrailMat, uTime);

  const sciFiGuardrailMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      attribute vec3 color;
      varying vec3 vWorldPos;
      varying vec3 vColor;
      varying float vCamDist;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec4 mvPos = viewMatrix * wp;
        vWorldPos = wp.xyz;
        vColor = color;
        vCamDist = length(mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vColor;
      varying float vCamDist;
      void main() {
        float camClear = smoothstep(5.4, 13.0, vCamDist);
        if (camClear <= 0.015) discard;
        // Rotation-invariant guardrail top-rim detection via vertex color brightness
        float topRim = smoothstep(0.58, 0.86, max(vColor.r, max(vColor.g, vColor.b)));
        float breathe = 0.85 + 0.15 * sin((vWorldPos.x + vWorldPos.z) * 0.22 - uTime * 2.0);
        vec3 glassCol = mix(vec3(0.18, 0.72, 0.88), vec3(0.84, 0.98, 1.0), topRim * 0.72);
        float a = (0.14 + topRim * 0.36) * breathe * camClear;
        if (a <= 0.01) discard;
        gl_FragColor = vec4(glassCol, a);
      }
    `,
  });

  const guardrailMesh = new THREE.Mesh(guardrailGeo, guardrailMat);
  guardrailMesh.frustumCulled = false;
  guardrailMesh.castShadow = true;
  guardrailMesh.receiveShadow = true;
  guardrailMesh.visible = false;
  group.add(guardrailMesh);

  return {
    group,
    drawRibbonMesh,
    drawRibbonMat,
    drawGeo,
    drawPositions,
    drawUvs,
    drawColors,
    drawMaxSamples: maxSamples,
    highwayMesh,
    standardHighwayMat: highwayMat,
    sciFiHighwayMat,
    highwayGeo,
    highwayPositions,
    highwayNormals,
    highwayUvs,
    highwayColors,
    highwayTopMask,
    highwayBaseIndices,
    highwayLiveIndices,
    highwayMaxSamples: maxSamples,
    guardrailMesh,
    standardGuardrailMat: guardrailMat,
    sciFiGuardrailMat,
    guardrailGeo,
    guardrailPositions,
    guardrailNormals,
    guardrailColors,
    guardrailBaseIndices,
    guardrailLiveIndices,
    roadTexture,
    roadNormalTexture,
  };
}

/**
 * Switches the drawn 19m highway deck & side guardrails cleanly between Classic Asphalt and
 * Translucent Hologram Cyan Hard-Light Highway in Sci-Fi Mode.
 */
export function setInkDeckSciFiMode(deck: InkRoadDeckMesh, enabled: boolean, elapsed: number): void {
  const targetHighwayMat = enabled ? deck.sciFiHighwayMat : deck.standardHighwayMat;
  if (deck.highwayMesh.material !== targetHighwayMat) {
    deck.highwayMesh.material = targetHighwayMat;
    deck.highwayMesh.receiveShadow = !enabled;
  }
  const targetRailMat = enabled ? deck.sciFiGuardrailMat : deck.standardGuardrailMat;
  if (deck.guardrailMesh.material !== targetRailMat) {
    deck.guardrailMesh.material = targetRailMat;
    deck.guardrailMesh.castShadow = !enabled;
  }
  if (enabled) {
    deck.sciFiHighwayMat.uniforms.uTime.value = elapsed;
    deck.sciFiGuardrailMat.uniforms.uTime.value = elapsed;
  }
}

function resolveModifierRgb(
  modifier: RoadModifierType | undefined,
  isBoost: boolean,
): [number, number, number] | null {
  const key: RoadModifierType | undefined = modifier ?? (isBoost ? 'boost' : undefined);
  if (!key) return null;
  const hex = ROAD_MODIFIER_META[key].colorHex;
  return [
    ((hex >> 16) & 255) / 255,
    ((hex >> 8) & 255) / 255,
    (hex & 255) / 255,
  ];
}

/**
 * Computes the exact 3D orthonormal cross-section frame (R, U) rotated around the road tangent
 * by `roll` (matching Three.js YXZ Euler `rotation.set(pitch, yaw, roll)` of the flying Drone/Jet/Spirit!).
 */
function computeRolledRoadBasis(
  tx: number,
  ty: number,
  tz: number,
  roll: number,
): { rx: number; ry: number; rz: number; ux: number; uy: number; uz: number } {
  const hLen = Math.hypot(tx, tz);
  const r0x = hLen > 0.001 ? -tz / hLen : 1;
  const r0z = hLen > 0.001 ? tx / hLen : 0;

  const tLen = Math.max(0.001, Math.hypot(tx, ty, tz));
  const tnx = tx / tLen;
  const tny = ty / tLen;
  const tnz = tz / tLen;

  // Slope-perpendicular up vector U0 = normalize(cross(R0, T))
  let u0x = -r0z * tny;
  let u0y = r0z * tnx - r0x * tnz;
  let u0z = r0x * tny;
  const u0Len = Math.hypot(u0x, u0y, u0z);
  if (u0Len > 0.001) {
    u0x /= u0Len;
    u0y /= u0Len;
    u0z /= u0Len;
  } else {
    u0x = 0;
    u0y = 1;
    u0z = 0;
  }

  if (Math.abs(roll) < 1e-4) {
    return { rx: r0x, ry: 0, rz: r0z, ux: u0x, uy: u0y, uz: u0z };
  }

  const cosR = Math.cos(roll);
  const sinR = Math.sin(roll);
  return {
    rx: r0x * cosR + u0x * sinR,
    ry: u0y * sinR,
    rz: r0z * cosR + u0z * sinR,
    ux: u0x * cosR - r0x * sinR,
    uy: u0y * cosR,
    uz: u0z * cosR - r0z * sinR,
  };
}

function writeGuardrailRing(
  gPos: Float32Array,
  gNorm: Float32Array,
  gCol: Float32Array,
  i: number,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  ux: number,
  uy: number,
  uz: number,
  halfWidth: number,
  outerW: number,
  runningDist: number,
  isBoost: boolean,
  isMeadow: boolean,
  modifier?: RoadModifierType,
): void {
  const chevronAlt = Math.floor(runningDist / 2.6) % 2 === 0;
  // [lat, dy, nLat, nUp, isTop] in local rotated (R, U) road frame
  const wallSpecs: Array<[number, number, number, number, boolean]> = [
    [-halfWidth - 0.04, 0.14, 0.96, 0.25, false],
    [-halfWidth - 0.08, 0.96, 0.45, 0.89, true],
    [-outerW - 0.04, 0.96, -0.45, 0.89, true],
    [-outerW - 0.08, -0.02, -0.96, 0.25, false],
    [halfWidth + 0.04, 0.14, -0.96, 0.25, false],
    [halfWidth + 0.08, 0.96, -0.45, 0.89, true],
    [outerW + 0.04, 0.96, 0.45, 0.89, true],
    [outerW + 0.08, -0.02, 0.96, 0.25, false],
  ];

  const modRgb = resolveModifierRgb(modifier, isBoost);
  const topR = modRgb ? modRgb[0] : chevronAlt ? 0.98 : isMeadow ? 0.34 : 0.38;
  const topG = modRgb ? modRgb[1] : chevronAlt ? 0.99 : isMeadow ? 0.92 : 0.88;
  const topB = modRgb ? modRgb[2] : chevronAlt ? 1.0 : isMeadow ? 0.68 : 0.98;

  for (let s = 0; s < 8; s++) {
    const [lat, dy, nLat, nUp, isTop] = wallSpecs[s];
    const pIdx = (i * 8 + s) * 3;
    gPos[pIdx] = cx + rx * lat + ux * dy;
    gPos[pIdx + 1] = cy + ry * lat + uy * dy;
    gPos[pIdx + 2] = cz + rz * lat + uz * dy;

    gNorm[pIdx] = rx * nLat + ux * nUp;
    gNorm[pIdx + 1] = ry * nLat + uy * nUp;
    gNorm[pIdx + 2] = rz * nLat + uz * nUp;

    if (isTop) {
      gCol[pIdx] = topR;
      gCol[pIdx + 1] = topG;
      gCol[pIdx + 2] = topB;
    } else {
      gCol[pIdx] = chevronAlt ? 0.34 : 0.24;
      gCol[pIdx + 1] = chevronAlt ? 0.44 : 0.33;
      gCol[pIdx + 2] = chevronAlt ? 0.56 : 0.44;
    }
  }
}

/**
 * Updates Stage 1 (Drawing) wide 3D road geometry at 60fps:
 * Rotates the 19m 3D Sky-Highway Viaduct in full 3D to follow the flyer's exact roll/tilt angle!
 */
function resolveRoadInkRgb(
  roadType?: 'speed' | 'aerial' | 'control',
): [number, number, number] | null {
  if (roadType === 'speed') return [0.0, 0.9, 1.0];
  if (roadType === 'aerial') return [1.0, 0.74, 0.14];
  if (roadType === 'control') return [0.13, 0.94, 0.6];
  return null;
}

export function syncInkDrawRibbonGeometry(
  deck: InkRoadDeckMesh,
  nodes: ReadonlyArray<{
    x: number;
    y: number;
    z: number;
    roll?: number;
    dist?: number;
    isBoost: boolean;
    modifier?: RoadModifierType;
    roadType?: 'speed' | 'aerial' | 'control';
    gapBreak?: boolean;
  }>,
  liveTip: {
    x: number;
    y: number;
    z: number;
    roll?: number;
    isBoost: boolean;
    modifier?: RoadModifierType;
    roadType?: 'speed' | 'aerial' | 'control';
    gapBreak?: boolean;
  } | null,
  isMeadow: boolean,
  guardrailsEnabled = false,
  _graffitiSprayMode = false,
  roadVisible = true,
): void {
  const baseCount = nodes.length;
  if (baseCount === 0) {
    deck.drawRibbonMesh.visible = false;
    deck.highwayMesh.visible = false;
    deck.guardrailMesh.visible = false;
    deck.drawGeo.setDrawRange(0, 0);
    deck.highwayGeo.setDrawRange(0, 0);
    deck.guardrailGeo.setDrawRange(0, 0);
    return;
  }

  const includeTip = Boolean(liveTip);
  const totalPts = Math.min(deck.highwayMaxSamples, baseCount + (includeTip ? 1 : 0));

  if (totalPts < 2) {
    deck.drawRibbonMesh.visible = false;
    deck.highwayMesh.visible = false;
    deck.guardrailMesh.visible = false;
    deck.drawGeo.setDrawRange(0, 0);
    deck.highwayGeo.setDrawRange(0, 0);
    deck.guardrailGeo.setDrawRange(0, 0);
    return;
  }

  // Hide the 3D road when looking normally forward in Spray mode; reveal smoothly when looking back!
  deck.drawRibbonMesh.visible = false;
  deck.highwayMesh.visible = roadVisible;
  deck.guardrailMesh.visible = roadVisible && guardrailsEnabled;

  const halfWidth = 9.0;
  const curbWidth = 0.80;
  const outerW = halfWidth + curbWidth;

  const hPos = deck.highwayPositions;
  const hNorm = deck.highwayNormals;
  const hUv = deck.highwayUvs;
  const hCol = deck.highwayColors;
  const hTopMask = deck.highwayTopMask;

  const gPos = deck.guardrailPositions;
  const gNorm = deck.guardrailNormals;
  const gCol = deck.guardrailColors;

  const getPt = (
    idx: number,
  ): {
    x: number;
    y: number;
    z: number;
    roll?: number;
    dist?: number;
    isBoost: boolean;
    modifier?: RoadModifierType;
    roadType?: 'speed' | 'aerial' | 'control';
    gapBreak?: boolean;
  } => (idx < baseCount ? nodes[idx] : liveTip!);

  // [lat, dy, uCoord, nLat, nUp, topMask] in local rolled road frame
  const crossSection: Array<[number, number, number, number, number, number]> = [
    [-outerW, -0.10, 0.015, -0.85, 0.52, 1.0],
    [-halfWidth, 0.22, 0.015, 0.0, 1.0, 1.0],
    [-halfWidth + 0.08, 0.0, 0.055, 0.0, 1.0, 1.0],
    [halfWidth - 0.08, 0.0, 0.945, 0.0, 1.0, 1.0],
    [halfWidth, 0.22, 0.985, 0.0, 1.0, 1.0],
    [outerW, -0.10, 0.985, 0.85, 0.52, 1.0],
    [0, -1.35, 0.985, 0.45, -0.89, 0.0],
    [0, -1.35, 0.015, -0.45, -0.89, 0.0],
  ];

  let runningDist = 0;

  for (let i = 0; i < totalPts; i++) {
    const cur = getPt(i);
    if (i === 0) {
      runningDist = cur.dist ?? 0;
    } else if (i < baseCount && cur.dist !== undefined) {
      runningDist = cur.dist;
    } else {
      const prevPt = getPt(i - 1);
      runningDist += cur.gapBreak
        ? 2.0
        : Math.hypot(cur.x - prevPt.x, cur.y - prevPt.y, cur.z - prevPt.z);
    }

    let tx: number;
    let ty: number;
    let tz: number;
    const isStartOfChunk = i === 0 || Boolean(cur.gapBreak);
    if (isStartOfChunk) {
      const nextPt = i + 1 < totalPts ? getPt(i + 1) : cur;
      tx = nextPt.x - cur.x;
      ty = nextPt.y - cur.y;
      tz = nextPt.z - cur.z;
    } else {
      const p1 = getPt(Math.max(0, i - 1));
      const p2 = p1.gapBreak ? p1 : getPt(Math.max(0, i - 2));
      tx = cur.x - p2.x;
      ty = cur.y - p2.y;
      tz = cur.z - p2.z;
    }
    const { rx, ry, rz, ux, uy, uz } = computeRolledRoadBasis(tx, ty, tz, cur.roll ?? 0);

    const vCoord = runningDist / 9.0;
    const rumbleAlt = Math.floor(runningDist / 2.6) % 2 === 0;

    const modRgb = resolveModifierRgb(cur.modifier, cur.isBoost);
    const inkRgb = resolveRoadInkRgb(cur.roadType);
    const activeRgb = modRgb ?? inkRgb;
    const curbR = activeRgb ? activeRgb[0] : rumbleAlt ? 0.98 : isMeadow ? 0.98 : 0.94;
    const curbG = activeRgb ? activeRgb[1] : rumbleAlt ? 0.98 : isMeadow ? 0.84 : 0.62;
    const curbB = activeRgb ? activeRgb[2] : rumbleAlt ? 0.98 : isMeadow ? 0.14 : 0.72;

    for (let s = 0; s < 8; s++) {
      const [lat, dy, uCoord, nLat, nUp, topMask] = crossSection[s];
      const vIdx = i * 8 + s;
      const pIdx = vIdx * 3;
      const uIdx = vIdx * 2;
      hPos[pIdx] = cur.x + rx * lat + ux * dy;
      hPos[pIdx + 1] = cur.y + ry * lat + uy * dy;
      hPos[pIdx + 2] = cur.z + rz * lat + uz * dy;

      hNorm[pIdx] = rx * nLat + ux * nUp;
      hNorm[pIdx + 1] = ry * nLat + uy * nUp;
      hNorm[pIdx + 2] = rz * nLat + uz * nUp;

      hUv[uIdx] = uCoord;
      hUv[uIdx + 1] = vCoord;
      hTopMask[vIdx] = topMask;

      if (s === 2 || s === 3) {
        if (modRgb) {
          hCol[pIdx] = 0.28 + modRgb[0] * 0.95;
          hCol[pIdx + 1] = 0.28 + modRgb[1] * 0.95;
          hCol[pIdx + 2] = 0.28 + modRgb[2] * 0.95;
        } else if (inkRgb) {
          hCol[pIdx] = inkRgb[0];
          hCol[pIdx + 1] = inkRgb[1];
          hCol[pIdx + 2] = inkRgb[2];
        } else {
          hCol[pIdx] = 1.0;
          hCol[pIdx + 1] = 1.0;
          hCol[pIdx + 2] = 1.0;
        }
      } else if (s === 6 || s === 7) {
        hCol[pIdx] = activeRgb ? activeRgb[0] * 0.55 : 0.46;
        hCol[pIdx + 1] = activeRgb ? activeRgb[1] * 0.55 : 0.54;
        hCol[pIdx + 2] = activeRgb ? activeRgb[2] * 0.55 : 0.62;
      } else {
        hCol[pIdx] = curbR;
        hCol[pIdx + 1] = curbG;
        hCol[pIdx + 2] = curbB;
      }
    }

    if (guardrailsEnabled) {
      writeGuardrailRing(
        gPos,
        gNorm,
        gCol,
        i,
        cur.x,
        cur.y,
        cur.z,
        rx,
        ry,
        rz,
        ux,
        uy,
        uz,
        halfWidth,
        outerW,
        runningDist,
        cur.isBoost,
        isMeadow,
        cur.modifier,
      );
    }
  }

  // Collapse segment triangles across intentional floating jump gaps (`gapBreak === true`)
  const hLive = deck.highwayLiveIndices;
  const hBase = deck.highwayBaseIndices;
  const gLive = deck.guardrailLiveIndices;
  const gBase = deck.guardrailBaseIndices;
  for (let i = 0; i < totalPts - 1; i++) {
    const isGap = Boolean(getPt(i + 1).gapBreak);
    const hOff = i * 42;
    if (isGap) {
      hLive.fill(0, hOff, hOff + 42);
    } else {
      for (let k = 0; k < 42; k++) hLive[hOff + k] = hBase[hOff + k];
    }
    if (guardrailsEnabled) {
      const gOff = i * 36;
      if (isGap) {
        gLive.fill(0, gOff, gOff + 36);
      } else {
        for (let k = 0; k < 36; k++) gLive[gOff + k] = gBase[gOff + k];
      }
    }
  }
  if (deck.highwayGeo.index) deck.highwayGeo.index.needsUpdate = true;

  (deck.highwayGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  (deck.highwayGeo.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
  (deck.highwayGeo.attributes.uv as THREE.BufferAttribute).needsUpdate = true;
  (deck.highwayGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  (deck.highwayGeo.attributes.aTopMask as THREE.BufferAttribute).needsUpdate = true;
  deck.highwayGeo.setDrawRange(0, (totalPts - 1) * 42);
  deck.drawGeo.setDrawRange(0, 0);

  if (guardrailsEnabled) {
    if (deck.guardrailGeo.index) deck.guardrailGeo.index.needsUpdate = true;
    (deck.guardrailGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (deck.guardrailGeo.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
    (deck.guardrailGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    deck.guardrailGeo.setDrawRange(0, (totalPts - 1) * 36);
  } else {
    deck.guardrailGeo.setDrawRange(0, 0);
  }
}

/**
 * Builds the solid 3D Sky-Highway Viaduct Bridge for Kart & Hoverboard Racing Stage with wide 19m deck,
 * full 3D flyer-synchronized roll banking, raised alternating rumble curbs, 3-color holographic road tinting,
 * clean floating jump gaps, optional 3D Side Guardrail Safety Walls, and fixed-color painted Modifier Strips!
 */
export function syncInkHighwayGeometry(
  deck: InkRoadDeckMesh,
  nodes: ReadonlyArray<{
    x: number;
    y: number;
    z: number;
    roll?: number;
    dist: number;
    isBoost: boolean;
    modifier?: RoadModifierType;
    roadType?: 'speed' | 'aerial' | 'control';
    gapBreak?: boolean;
  }>,
  halfWidth: number,
  curbWidth: number,
  isMeadow: boolean,
  guardrailsEnabled = false,
): void {
  deck.drawRibbonMesh.visible = false;
  deck.highwayMesh.visible = true;
  deck.guardrailMesh.visible = guardrailsEnabled;

  const count = Math.min(nodes.length, deck.highwayMaxSamples);
  if (count < 2) {
    deck.highwayGeo.setDrawRange(0, 0);
    deck.guardrailGeo.setDrawRange(0, 0);
    return;
  }

  const pos = deck.highwayPositions;
  const norm = deck.highwayNormals;
  const uv = deck.highwayUvs;
  const col = deck.highwayColors;
  const topMaskAttr = deck.highwayTopMask;

  const gPos = deck.guardrailPositions;
  const gNorm = deck.guardrailNormals;
  const gCol = deck.guardrailColors;

  const outerW = halfWidth + curbWidth;
  const crossSection: Array<[number, number, number, number, number, number]> = [
    [-outerW, -0.10, 0.015, -0.85, 0.52, 1.0],
    [-halfWidth, 0.22, 0.015, 0.0, 1.0, 1.0],
    [-halfWidth + 0.08, 0.0, 0.055, 0.0, 1.0, 1.0],
    [halfWidth - 0.08, 0.0, 0.945, 0.0, 1.0, 1.0],
    [halfWidth, 0.22, 0.985, 0.0, 1.0, 1.0],
    [outerW, -0.10, 0.985, 0.85, 0.52, 1.0],
    [0, -1.35, 0.985, 0.45, -0.89, 0.0],
    [0, -1.35, 0.015, -0.45, -0.89, 0.0],
  ];

  for (let i = 0; i < count; i++) {
    const cur = nodes[i];
    const prev = i > 0 && !cur.gapBreak ? nodes[i - 1] : cur;
    const next = i < count - 1 && !nodes[i + 1].gapBreak ? nodes[i + 1] : cur;
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const tz = next.z - prev.z;
    const hLen = Math.max(0.001, Math.hypot(tx, tz));
    const { rx, ry, rz, ux, uy, uz } = computeRolledRoadBasis(tx, ty, tz, cur.roll ?? 0);

    const txNorm = tx / hLen;
    const tzNorm = tz / hLen;
    const endExt = i === 0 ? -14.0 : i === count - 1 ? 3.5 : 0.0;
    const baseCx = cur.x + txNorm * endExt;
    const baseCz = cur.z + tzNorm * endExt;

    const vCoord = (cur.dist + endExt) / 9.0;
    const rumbleAlt = Math.floor(cur.dist / 2.6) % 2 === 0;

    const modRgb = resolveModifierRgb(cur.modifier, cur.isBoost);
    const inkRgb = resolveRoadInkRgb(cur.roadType);
    const activeRgb = modRgb ?? inkRgb;
    const curbR = activeRgb ? activeRgb[0] : rumbleAlt ? 0.98 : isMeadow ? 0.98 : 0.94;
    const curbG = activeRgb ? activeRgb[1] : rumbleAlt ? 0.98 : isMeadow ? 0.84 : 0.62;
    const curbB = activeRgb ? activeRgb[2] : rumbleAlt ? 0.98 : isMeadow ? 0.14 : 0.72;

    for (let s = 0; s < 8; s++) {
      const [lat, dy, uCoord, nLat, nUp, topMask] = crossSection[s];
      const vIdx = i * 8 + s;
      const pIdx = vIdx * 3;
      const uIdx = vIdx * 2;
      pos[pIdx] = baseCx + rx * lat + ux * dy;
      pos[pIdx + 1] = cur.y + ry * lat + uy * dy;
      pos[pIdx + 2] = baseCz + rz * lat + uz * dy;

      norm[pIdx] = rx * nLat + ux * nUp;
      norm[pIdx + 1] = ry * nLat + uy * nUp;
      norm[pIdx + 2] = rz * nLat + uz * nUp;

      uv[uIdx] = uCoord;
      uv[uIdx + 1] = vCoord;
      topMaskAttr[vIdx] = topMask;

      if (s === 2 || s === 3) {
        if (modRgb) {
          col[pIdx] = 0.28 + modRgb[0] * 0.95;
          col[pIdx + 1] = 0.28 + modRgb[1] * 0.95;
          col[pIdx + 2] = 0.28 + modRgb[2] * 0.95;
        } else if (inkRgb) {
          col[pIdx] = inkRgb[0];
          col[pIdx + 1] = inkRgb[1];
          col[pIdx + 2] = inkRgb[2];
        } else {
          col[pIdx] = 1.0;
          col[pIdx + 1] = 1.0;
          col[pIdx + 2] = 1.0;
        }
      } else if (s === 6 || s === 7) {
        col[pIdx] = activeRgb ? activeRgb[0] * 0.55 : 0.46;
        col[pIdx + 1] = activeRgb ? activeRgb[1] * 0.55 : 0.54;
        col[pIdx + 2] = activeRgb ? activeRgb[2] * 0.55 : 0.62;
      } else {
        col[pIdx] = curbR;
        col[pIdx + 1] = curbG;
        col[pIdx + 2] = curbB;
      }
    }

    writeGuardrailRing(
      gPos,
      gNorm,
      gCol,
      i,
      baseCx,
      cur.y,
      baseCz,
      rx,
      ry,
      rz,
      ux,
      uy,
      uz,
      halfWidth,
      outerW,
      cur.dist + endExt,
      cur.isBoost,
      isMeadow,
      cur.modifier,
    );
  }

  // Collapse segment triangles across intentional floating jump gaps (`gapBreak === true`)
  const hLive = deck.highwayLiveIndices;
  const hBase = deck.highwayBaseIndices;
  const gLive = deck.guardrailLiveIndices;
  const gBase = deck.guardrailBaseIndices;
  for (let i = 0; i < count - 1; i++) {
    const isGap = Boolean(nodes[i + 1].gapBreak);
    const hOff = i * 42;
    if (isGap) {
      hLive.fill(0, hOff, hOff + 42);
    } else {
      for (let k = 0; k < 42; k++) hLive[hOff + k] = hBase[hOff + k];
    }
    const gOff = i * 36;
    if (isGap) {
      gLive.fill(0, gOff, gOff + 36);
    } else {
      for (let k = 0; k < 36; k++) gLive[gOff + k] = gBase[gOff + k];
    }
  }
  if (deck.highwayGeo.index) deck.highwayGeo.index.needsUpdate = true;
  if (deck.guardrailGeo.index) deck.guardrailGeo.index.needsUpdate = true;

  (deck.highwayGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  (deck.highwayGeo.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
  (deck.highwayGeo.attributes.uv as THREE.BufferAttribute).needsUpdate = true;
  (deck.highwayGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  (deck.highwayGeo.attributes.aTopMask as THREE.BufferAttribute).needsUpdate = true;
  deck.highwayGeo.setDrawRange(0, (count - 1) * 42);

  (deck.guardrailGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  (deck.guardrailGeo.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
  (deck.guardrailGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  deck.guardrailGeo.setDrawRange(0, guardrailsEnabled ? (count - 1) * 36 : 0);
}

/**
 * Deterministic PRNG for crisp, repeatable procedural graffiti splatter atlas generation.
 */
function graffitiRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a crisp 512x512 2x2 Graffiti Paint-Splatter & Fine Aerosol Mist Atlas:
 * - Cell (0,0): Spiky star graffiti paint splat with radiating drips & satellite micro-drops
 * - Cell (1,0): Pure fine-grain airbrush aerosol mist cluster (60+ razor-sharp micro-speckles, zero round blob)
 * - Cell (0,1): High-velocity directional paint-whip streak & spray droplets
 * - Cell (1,1): Fat-cap graffiti splash cluster with offset paint drops & fine overspray dust
 */
function createGraffitiSplatterAtlasTexture(): THREE.CanvasTexture {
  const size = 512;
  const cell = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const rand = graffitiRng(90210);

  const drawSplatCore = (ox: number, oy: number, rBase: number, spikes: number, jitter: number) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    const steps = spikes * 2;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const isTip = i % 2 === 0;
      const r = isTip
        ? rBase * (1.25 + rand() * jitter)
        : rBase * (0.48 + rand() * 0.34);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // --- Cell (0,0): Spiky Graffiti Paint Splat ---
  {
    const cx = 128;
    const cy = 128;
    drawSplatCore(cx, cy, 34, 11, 0.95);
    // Crisp shooting paint streaks & satellite droplets
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const d = 46 + rand() * 62;
      const dx = cx + Math.cos(a) * d;
      const dy = cy + Math.sin(a) * d;
      const rx = 4 + rand() * 8;
      const ry = 2 + rand() * 4;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(a);
      ctx.fillStyle = `rgba(255,255,255,${0.78 + rand() * 0.22})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Fine overspray mist dots around splat
    for (let i = 0; i < 42; i++) {
      const a = rand() * Math.PI * 2;
      const d = 28 + rand() * 86;
      const r = 1.2 + rand() * 2.8;
      ctx.fillStyle = `rgba(255,255,255,${0.55 + rand() * 0.45})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- Cell (1,0): Pure Fine-Grain Aerosol Airbrush Mist Cluster (NO solid ball!) ---
  {
    const cx = cell + 128;
    const cy = 128;
    for (let i = 0; i < 110; i++) {
      const a = rand() * Math.PI * 2;
      // Denser in center, tapering into authentic spray-can overspray grain
      const distNorm = Math.pow(rand(), 0.72);
      const d = distNorm * 108;
      const r = (1.1 + rand() * 3.6) * (1.15 - distNorm * 0.55);
      const alpha = (0.45 + rand() * 0.55) * (1.0 - distNorm * 0.42);
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- Cell (0,1): Velocity Paint-Whip Streak & Mist Spray ---
  {
    const cx = 128;
    const cy = cell + 128;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.35);
    // Elongated irregular whip splash
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-98, -2);
    ctx.quadraticCurveTo(-22, -26, 78, -5);
    ctx.quadraticCurveTo(106, 0, 74, 9);
    ctx.quadraticCurveTo(-18, 22, -98, 4);
    ctx.closePath();
    ctx.fill();
    // Fine mist speckles streaming alongside whip
    for (let i = 0; i < 55; i++) {
      const px = (rand() - 0.5) * 204;
      const py = (rand() - 0.5) * 76 * (1.0 - Math.abs(px) / 145);
      const r = 1.4 + rand() * 3.4;
      ctx.fillStyle = `rgba(255,255,255,${0.55 + rand() * 0.45})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // --- Cell (1,1): Fat-Cap Graffiti Drip-Dot Cluster ---
  {
    const cx = cell + 128;
    const cy = cell + 128;
    drawSplatCore(cx - 18, cy - 12, 24, 9, 0.72);
    drawSplatCore(cx + 34, cy + 20, 16, 7, 0.65);
    drawSplatCore(cx + 12, cy - 38, 11, 6, 0.55);
    for (let i = 0; i < 65; i++) {
      const a = rand() * Math.PI * 2;
      const d = 16 + rand() * 94;
      const r = 1.2 + rand() * 3.2;
      ctx.fillStyle = `rgba(255,255,255,${0.52 + rand() * 0.48})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

interface SprayTrailSample {
  x: number;
  y: number;
  z: number;
  rx: number;
  rz: number;
}

export interface StreetSpraySmokeSystem {
  /** Root THREE.Group containing the 3-layer Graffiti Aerosol Spray VFX (plume ribbon, nozzle cones, splatter mist). */
  points: THREE.Group;
  splatterPoints: THREE.Points;
  plumeMesh: THREE.Mesh;
  plumeFinMesh: THREE.Mesh;
  plumeGeo: THREE.BufferGeometry;
  plumeFinGeo: THREE.BufferGeometry;
  plumeMat: THREE.ShaderMaterial;
  nozzleGroup: THREE.Group;
  nozzleGeo: THREE.BufferGeometry;
  nozzleMats: THREE.ShaderMaterial[];
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
  texture: THREE.CanvasTexture;
  maxCount: number;
  trailSamples: SprayTrailSample[];
  trailMaxSamples: number;
  trailInitialized: boolean;
  positions: Float32Array;
  velocities: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  baseSizes: Float32Array;
  alphas: Float32Array;
  rotations: Float32Array;
  spinRates: Float32Array;
  variants: Float32Array;
  ages: Float32Array;
  lifetimes: Float32Array;
  cursor: number;
  spawnAccum: number;
}

// High-contrast Street Graffiti Fat-Cap Palette: Electric Yellow, Deep Tag Black, Crisp Chalk White
const GRAFFITI_SPLAT_COLORS: ReadonlyArray<[number, number, number]> = [
  [1.0, 0.90, 0.0],   // Electric Street Yellow (#FFE600)
  [1.0, 0.80, 0.02],  // Deep Spray Can Yellow
  [0.04, 0.05, 0.08], // Pure Graffiti Tag Black
  [0.08, 0.09, 0.13], // Street Asphalt Black
  [1.0, 1.0, 1.0],    // Crisp Chalk White
  [0.94, 0.97, 1.0],  // High-Press Mist White
];

/**
 * Builds a tapered pressurized spray-cone geometry (crossed horizontal + angled mist fans)
 * extending backward from z = 0 (tight nozzle tip) to z = +length (wide feathered mist cone).
 */
function createPressurizedNozzleFanGeometry(
  tipHalfW: number,
  endHalfW: number,
  length: number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const segs = 8;

  // 2 crossed mist fan sheets (horizontal + 52deg angled fin) for crisp volumetric spray presence
  const rolls = [0, 0.92, -0.92];
  for (let sheet = 0; sheet < rolls.length; sheet++) {
    const baseV = pos.length / 3;
    const roll = rolls[sheet];
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const hw = tipHalfW + (endHalfW - tipHalfW) * Math.pow(t, 0.86);
      const z = t * length;
      const dropY = -t * t * 0.65;
      // Left vertex
      pos.push(-hw * cr, -hw * sr + dropY, z);
      uvs.push(0, t);
      // Right vertex
      pos.push(hw * cr, hw * sr + dropY, z);
      uvs.push(1, t);
    }
    for (let i = 0; i < segs; i++) {
      const v0 = baseV + i * 2;
      const v1 = v0 + 1;
      const v2 = v0 + 2;
      const v3 = v0 + 3;
      indices.push(v0, v2, v1, v1, v2, v3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Authentic 3-Layer Graffiti Aerosol Spray VFX System (Electric Street Yellow, Jet Black & Chalk White):
 * 1. Continuous 3D Curved Fat-Cap Aerosol Spray Ribbon with procedural fine-grain stipple overspray shader.
 * 2. Three High-Pressure Directional Wing/Tail Nozzle Spray Cones blasting fine-grain mist streams backward.
 * 3. 560 Razor-Sharp Paint-Splatter & Airbrush Micro-Speckle Droplets (2x2 splatter atlas — zero blurry balls!).
 * Stays cleanly behind & below the Spirit with camera clearance; vanishes immediately when looking back.
 */
export function createStreetSpraySmokeSystem(maxCount = 560): StreetSpraySmokeSystem {
  const rootGroup = new THREE.Group();
  rootGroup.frustumCulled = false;

  // ---------------------------------------------------------------------------
  // LAYER 1: Continuous 3D Curved Fat-Cap Graffiti Aerosol Spray Plume Ribbon
  // ---------------------------------------------------------------------------
  const trailMaxSamples = 40;
  const ribbonVertCount = trailMaxSamples * 2;
  const ribbonPositions = new Float32Array(ribbonVertCount * 3);
  const ribbonUvs = new Float32Array(ribbonVertCount * 2);
  const ribbonIndices: number[] = [];
  for (let i = 0; i < trailMaxSamples; i++) {
    const t = i / (trailMaxSamples - 1);
    ribbonUvs[i * 4] = 0;
    ribbonUvs[i * 4 + 1] = t;
    ribbonUvs[i * 4 + 2] = 1;
    ribbonUvs[i * 4 + 3] = t;
    if (i < trailMaxSamples - 1) {
      const a = i * 2;
      ribbonIndices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const plumeGeo = new THREE.BufferGeometry();
  plumeGeo.setAttribute('position', new THREE.BufferAttribute(ribbonPositions, 3));
  plumeGeo.setAttribute('uv', new THREE.BufferAttribute(ribbonUvs, 2));
  plumeGeo.setIndex(ribbonIndices);

  const finPositions = new Float32Array(ribbonVertCount * 3);
  const plumeFinGeo = new THREE.BufferGeometry();
  plumeFinGeo.setAttribute('position', new THREE.BufferAttribute(finPositions, 3));
  plumeFinGeo.setAttribute('uv', new THREE.BufferAttribute(ribbonUvs.slice(), 2));
  plumeFinGeo.setIndex(ribbonIndices);

  const plumeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uVisibility: { value: 1.0 },
      uSciFiMode: { value: 0.0 },
      uHoloColor: { value: new THREE.Color(0x00e5ff) },
    },
    vertexShader: `
      uniform float uSciFiMode;
      varying vec2 vUv;
      varying float vCamFade;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vec4 clipPos = projectionMatrix * mvPos;
        float camDist = length(mvPos.xyz);
        float ndcY = clipPos.y / max(0.001, clipPos.w);
        // Strict camera-proximity & upper-screen headroom clearance so hologram/spray NEVER hits the lens!
        float nearMin = mix(3.2, 5.8, uSciFiMode);
        float nearMax = mix(6.8, 13.5, uSciFiMode);
        float distFade = smoothstep(nearMin, nearMax, camDist);
        float headroomFade = mix(1.0, smoothstep(0.06, -0.22, ndcY), uSciFiMode);
        vCamFade = distFade * headroomFade;
        gl_Position = clipPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uVisibility;
      uniform float uSciFiMode;
      uniform vec3 uHoloColor;
      varying vec2 vUv;
      varying float vCamFade;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      vec2 hash22(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.xx + p3.yz) * p3.zy);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // Organic circular aerosol paint-droplet stipple (zero blocky square pixels!)
      float aerosolDots(vec2 p, float density) {
        vec2 ip = floor(p);
        vec2 fp = fract(p) - 0.5;
        vec2 rnd = hash22(ip);
        vec2 jitter = (rnd - 0.5) * 0.68;
        float dist = length(fp - jitter);
        float dropThreshold = hash21(ip + 17.3);
        float radius = mix(0.14, 0.44, density) * (0.65 + 0.55 * rnd.x);
        float exists = smoothstep(dropThreshold - 0.18, dropThreshold + 0.08, density * 1.18);
        return (1.0 - smoothstep(radius * 0.45, radius, dist)) * exists;
      }

      void main() {
        if (uVisibility * vCamFade <= 0.01) discard;
        float across = vUv.x;
        float along = vUv.y; // 0 = right behind Spirit/Plane nozzle, 1 = dissolving tail

        // --- SCI-FI MODE: Sleek Hexagonal Hard-Light Hologram Cyan Projection Ribbon ---
        if (uSciFiMode > 0.5) {
          float nozzleIn = smoothstep(0.0, 0.045, along);
          float tailOut = 1.0 - smoothstep(0.40, 1.0, along);
          float edgeMask = smoothstep(0.02, 0.14, across) * smoothstep(0.98, 0.86, across);

          // Crisp hexagonal hard-light tessellation streaming smoothly behind the starfighter
          vec2 hexP = vec2(across * 9.0, along * 14.0 - uTime * 8.5);
          vec2 s = vec2(1.0, 1.7320508);
          vec2 h = s * 0.5;
          vec2 a = mod(hexP, s) - h;
          vec2 b = mod(hexP - h, s) - h;
          vec2 gv = dot(a, a) < dot(b, b) ? a : b;
          float hexDist = 0.5 - max(dot(abs(gv), normalize(s)), abs(gv.x));
          float hexLine = 1.0 - smoothstep(0.025, 0.085, hexDist);

          // Twin razor-thin electric-cyan laser edge filaments + focused core beam
          float edgeFilament =
            smoothstep(0.026, 0.005, abs(across - 0.14)) +
            smoothstep(0.026, 0.005, abs(across - 0.86));
          float coreBeam = exp(-pow((across - 0.5) / 0.20, 2.0));
          float scanBands = 0.72 + 0.28 * sin(along * 48.0 - uTime * 22.0);
          float pulseLine = smoothstep(
            0.055,
            0.012,
            abs(fract((along * 4.5 - abs(across - 0.5) * 1.5) - uTime * 3.4) - 0.5)
          ) * smoothstep(0.32, 0.08, abs(across - 0.5));

          float lightBody = (0.18 + coreBeam * 0.22 + hexLine * 0.62 + edgeFilament * 0.95 + pulseLine * 0.48) * scanBands;
          float holoAlpha = clamp(lightBody * nozzleIn * tailOut * edgeMask * 0.82, 0.0, 0.80) * uVisibility * vCamFade;
          if (holoAlpha <= 0.015) discard;

          vec3 cyanDeep = uHoloColor * 0.42;
          vec3 cyanNeon = uHoloColor;
          vec3 holoIce = mix(uHoloColor, vec3(1.0), 0.78);

          vec3 col = mix(cyanDeep, cyanNeon, clamp(0.32 + coreBeam * 0.35 + hexLine * 0.72, 0.0, 1.0));
          col = mix(col, holoIce, clamp(edgeFilament * 0.65 + pulseLine * 0.42, 0.0, 0.84));
          gl_FragColor = vec4(col, holoAlpha);
          return;
        }

        // --- CLASSIC MODE: High-speed Fat-Cap Graffiti Aerosol Spray (Yellow / Black / White) ---
        vec2 flowUv = vec2(across * 10.0, along * 5.2 - uTime * 9.5);
        float fbm1 = vnoise(flowUv);
        float fbm2 = vnoise(flowUv * 2.15 + vec2(3.7, -uTime * 5.2));
        float fbm3 = vnoise(flowUv * 4.4 + vec2(-2.1, -uTime * 8.4));
        float mistFlow = fbm1 * 0.52 + fbm2 * 0.30 + fbm3 * 0.18;

        // Three lush, pressurized Fat-Cap graffiti paint jets weaving smoothly in mid-air:
        // 1) Bold Electric Street Yellow swath
        float yCenter = 0.34 + sin(along * 7.8 - uTime * 4.2) * 0.10 + (fbm1 - 0.5) * 0.11;
        float yJet = exp(-pow((across - yCenter) / 0.19, 2.0));

        // 2) Deep High-Contrast Jet Tag Black swath
        float bCenter = 0.52 + cos(along * 7.2 - uTime * 3.8) * 0.11 + (fbm2 - 0.5) * 0.10;
        float bJet = exp(-pow((across - bCenter) / 0.17, 2.0));

        // 3) Crisp Chalk White highlight & wildstyle outer overspray jets
        float wCenter1 = 0.70 + sin(along * 8.6 - uTime * 4.8 + 1.4) * 0.10;
        float wCenter2 = 0.20 + cos(along * 8.0 - uTime * 4.5) * 0.08;
        float wJet = max(
          exp(-pow((across - wCenter1) / 0.15, 2.0)),
          exp(-pow((across - wCenter2) / 0.13, 2.0)) * 0.90
        );

        float nozzleIn = smoothstep(0.0, 0.05, along);
        float tailOut = 1.0 - smoothstep(0.52, 1.0, along);
        float edgeKeep = smoothstep(0.01, 0.15, across) * smoothstep(0.99, 0.85, across);

        float yDens = yJet * (0.68 + mistFlow * 0.58) * nozzleIn * tailOut * edgeKeep;
        float bDens = bJet * (0.66 + mistFlow * 0.56) * nozzleIn * tailOut * edgeKeep;
        float wDens = wJet * (0.66 + mistFlow * 0.58) * nozzleIn * tailOut * edgeKeep;
        float totalDens = max(max(yDens, bDens), wDens);

        // Dual-layer real airbrush mist: velvety pressurized mist core + organic round overspray droplets!
        float softMist = smoothstep(0.20, 0.78, totalDens) * (0.58 + 0.42 * mistFlow);
        vec2 dotUvFine = vec2(across * 135.0, along * 175.0 - uTime * 28.0);
        vec2 dotUvCoarse = vec2(across * 62.0 + 4.3, along * 82.0 - uTime * 18.0);
        float dotsFine = aerosolDots(dotUvFine, totalDens);
        float dotsCoarse = aerosolDots(dotUvCoarse, totalDens * 0.86);
        float sprayMask = clamp(softMist * 0.78 + dotsFine * 0.62 + dotsCoarse * 0.48, 0.0, 0.94);

        float alpha = sprayMask * uVisibility * vCamFade;
        if (alpha <= 0.02) discard;

        // Ultra-vibrant graffiti paint colors (pure saturated Yellow, deep Jet Black, gleaming White)
        vec3 colYellow = mix(vec3(1.0, 0.84, 0.0), vec3(1.0, 0.97, 0.34), fbm2);
        vec3 colBlack = mix(vec3(0.03, 0.04, 0.07), vec3(0.11, 0.13, 0.19), fbm3 * 0.45);
        vec3 colWhite = vec3(1.0, 1.0, 1.0);

        // Smooth airbrush color blending in the soft mist core + crisp pure-color overspray droplets!
        float sumW = yDens + bDens + wDens + 0.0001;
        vec3 col = colYellow;
        if (bDens >= yDens && bDens >= wDens) {
          col = mix(colBlack, colYellow, smoothstep(0.42, 0.58, yDens / sumW) * 0.35);
        } else if (wDens >= yDens && wDens >= bDens) {
          col = mix(colWhite, colYellow, smoothstep(0.42, 0.58, yDens / sumW) * 0.25);
        } else {
          col = mix(colYellow, colWhite, smoothstep(0.38, 0.56, wDens / sumW) * 0.35);
        }
        // Crisp single-color paint droplets popping cleanly over the mist edges
        if (dotsCoarse > 0.55) {
          if (yDens > bDens && yDens > wDens) col = colYellow;
          else if (bDens > wDens) col = colBlack;
          else col = colWhite;
        }

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const plumeMesh = new THREE.Mesh(plumeGeo, plumeMat);
  plumeMesh.frustumCulled = false;
  plumeMesh.renderOrder = 13;
  rootGroup.add(plumeMesh);

  const plumeFinMesh = new THREE.Mesh(plumeFinGeo, plumeMat);
  plumeFinMesh.frustumCulled = false;
  plumeFinMesh.renderOrder = 13;
  rootGroup.add(plumeFinMesh);

  // ---------------------------------------------------------------------------
  // LAYER 2: 3 High-Pressure Directional Wing & Tail Aerosol Nozzle Spray Cones
  // ---------------------------------------------------------------------------
  const nozzleGroup = new THREE.Group();
  nozzleGroup.frustumCulled = false;
  const nozzleGeo = createPressurizedNozzleFanGeometry(0.14, 1.85, 6.2);
  const nozzleSpecs: Array<{
    offset: [number, number, number];
    yawOut: number;
    color: [number, number, number];
    accent: [number, number, number];
  }> = [
    // Left Wing Nozzle — Electric Street Yellow
    { offset: [-1.45, -0.32, 0.55], yawOut: 0.16, color: [1.0, 0.89, 0.0], accent: [1.0, 1.0, 0.78] },
    // Center Tail Nozzle — Deep Jet Black with sharp chalk-white aerosol core edge
    { offset: [0.0, -0.46, 0.95], yawOut: 0.0, color: [0.04, 0.05, 0.08], accent: [0.95, 0.97, 1.0] },
    // Right Wing Nozzle — Pure Chalk White with yellow aerosol accent
    { offset: [1.45, -0.32, 0.55], yawOut: -0.16, color: [1.0, 1.0, 1.0], accent: [1.0, 0.92, 0.18] },
  ];

  const nozzleMats: THREE.ShaderMaterial[] = [];
  for (let i = 0; i < nozzleSpecs.length; i++) {
    const spec = nozzleSpecs[i];
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uVisibility: { value: 1.0 },
        uSciFiMode: { value: 0.0 },
        uHoloColor: { value: new THREE.Color(0x00e5ff) },
        uColor: { value: new THREE.Color(spec.color[0], spec.color[1], spec.color[2]) },
        uAccent: { value: new THREE.Color(spec.accent[0], spec.accent[1], spec.accent[2]) },
      },
      vertexShader: `
        uniform float uSciFiMode;
        varying vec2 vUv;
        varying float vCamFade;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vec4 clipPos = projectionMatrix * mv;
          float camDist = length(mv.xyz);
          float ndcY = clipPos.y / max(0.001, clipPos.w);
          float distFade = smoothstep(mix(2.8, 5.0, uSciFiMode), mix(5.8, 11.2, uSciFiMode), camDist);
          float headroomFade = mix(1.0, smoothstep(0.08, -0.20, ndcY), uSciFiMode);
          vCamFade = distFade * headroomFade;
          gl_Position = clipPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uVisibility;
        uniform float uSciFiMode;
        uniform vec3 uHoloColor;
        uniform vec3 uColor;
        uniform vec3 uAccent;
        varying vec2 vUv;
        varying float vCamFade;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 41.3);
          return fract(p.x * p.y);
        }

        vec2 hash22(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.xx + p3.yz) * p3.zy);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float nozzleDrop(vec2 p, float dens) {
          vec2 ip = floor(p);
          vec2 fp = fract(p) - 0.5;
          vec2 rnd = hash22(ip);
          float d = length(fp - (rnd - 0.5) * 0.62);
          float r = mix(0.15, 0.42, dens);
          float ex = smoothstep(hash21(ip + 9.2) - 0.15, hash21(ip + 9.2) + 0.10, dens * 1.2);
          return (1.0 - smoothstep(r * 0.4, r, d)) * ex;
        }

        void main() {
          if (uVisibility * vCamFade <= 0.01) discard;
          float across = abs(vUv.x - 0.5) * 2.0; // 0 = center nozzle jet, 1 = outer cone edge
          float along = vUv.y;                   // 0 = nozzle tip, 1 = mist fan end

          // Sci-Fi / Drone Mode: Tight Focused Translucent Hologram Plasma Light-Streamer
          if (uSciFiMode > 0.5) {
            float beamCore = exp(-across * across * 7.8);
            float scanline = 0.74 + 0.26 * sin(along * 44.0 - uTime * 30.0);
            float lenFade = smoothstep(0.0, 0.04, along) * (1.0 - smoothstep(0.28, 1.0, along));
            float holoA = beamCore * scanline * lenFade * 0.64 * uVisibility * vCamFade;
            if (holoA <= 0.015) discard;
            vec3 col = mix(uHoloColor, mix(uHoloColor, vec3(1.0), 0.78), beamCore * (1.0 - along * 0.6));
            gl_FragColor = vec4(col, holoA);
            return;
          }

          // Silky pressurized mist jet + fine organic circular aerosol droplets blasting from nozzle cap
          float mistStreak = vnoise(vec2(vUv.x * 16.0, along * 8.0 - uTime * 22.0));
          float core = (1.0 - smoothstep(0.10, 0.96, across)) * (0.62 + 0.38 * mistStreak);
          float lenFade = smoothstep(0.0, 0.07, along) * (1.0 - smoothstep(0.42, 1.0, along));
          float density = core * lenFade;

          float fineMist = smoothstep(0.16, 0.72, density) * 0.72;
          float drops = nozzleDrop(vec2(vUv.x * 58.0, along * 96.0 - uTime * 34.0), density);
          float alpha = clamp(fineMist + drops * 0.58, 0.0, 0.86) * uVisibility * vCamFade;
          if (alpha <= 0.02) discard;

          vec3 col = mix(uColor, uAccent, drops * 0.28 + (1.0 - along) * 0.16);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const fan = new THREE.Mesh(nozzleGeo, mat);
    fan.position.set(spec.offset[0], spec.offset[1], spec.offset[2]);
    fan.rotation.y = spec.yawOut;
    fan.renderOrder = 14;
    nozzleGroup.add(fan);
    nozzleMats.push(mat);
  }
  rootGroup.add(nozzleGroup);

  // ---------------------------------------------------------------------------
  // LAYER 3: 560 Razor-Sharp Graffiti Paint-Splatter & Fine Aerosol Micro-Droplets
  // ---------------------------------------------------------------------------
  const positions = new Float32Array(maxCount * 3);
  const velocities = new Float32Array(maxCount * 3);
  const colors = new Float32Array(maxCount * 3);
  const sizes = new Float32Array(maxCount);
  const baseSizes = new Float32Array(maxCount);
  const alphas = new Float32Array(maxCount);
  const rotations = new Float32Array(maxCount);
  const spinRates = new Float32Array(maxCount);
  const variants = new Float32Array(maxCount);
  const ages = new Float32Array(maxCount);
  const lifetimes = new Float32Array(maxCount);

  for (let i = 0; i < maxCount; i++) {
    ages[i] = 99;
    lifetimes[i] = 1;
    alphas[i] = 0;
    sizes[i] = 0;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute('aRotation', new THREE.BufferAttribute(rotations, 1));
  geometry.setAttribute('aVariant', new THREE.BufferAttribute(variants, 1));

  const texture = createGraffitiSplatterAtlasTexture();

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
    uniforms: {
      uMap: { value: texture },
      uVisibility: { value: 1.0 },
      uSciFiMode: { value: 0.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aAlpha;
      attribute float aRotation;
      attribute float aVariant;
      uniform float uPixelRatio;
      uniform float uSciFiMode;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vRotation;
      varying float vVariant;
      varying float vCamFade;
      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vRotation = aRotation;
        vVariant = aVariant;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vec4 clipPos = projectionMatrix * mvPosition;
        float camDist = -mvPosition.z;
        float ndcY = clipPos.y / max(0.001, clipPos.w);
        // Never block camera lens OR climb over the Spirit/Plane/Drone & rings ahead
        float distFade = smoothstep(mix(3.6, 5.2, uSciFiMode), mix(7.0, 10.5, uSciFiMode), length(mvPosition.xyz));
        float headroomFade = smoothstep(mix(0.16, 0.06, uSciFiMode), -0.18, ndcY);
        vCamFade = distFade * headroomFade;
        float safeDist = max(4.2, camDist);
        // Classic Mode: crisp paint splatters. Sci-Fi Mode: ultra-fine crystalline micro-sparks (NEVER big polka-dot balls!)
        float sizeScale = mix(145.0, 44.0, uSciFiMode);
        float maxPt = mix(58.0, 16.0, uSciFiMode);
        gl_PointSize = clamp((aSize * sizeScale * uPixelRatio) / safeDist, 0.0, maxPt * uPixelRatio);
        gl_Position = clipPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uVisibility;
      uniform float uSciFiMode;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vRotation;
      varying float vVariant;
      varying float vCamFade;
      void main() {
        float effAlpha = vAlpha * uVisibility * vCamFade;
        if (effAlpha <= 0.015) discard;

        // Sci-Fi Mode: Razor-Fine Crystalline Cyan Star-Sparks & Micro Light-Glints (zero big polka-dots!)
        if (uSciFiMode > 0.5) {
          vec2 p = gl_PointCoord - 0.5;
          float c = cos(vRotation);
          float s = sin(vRotation);
          vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
          // Elongated crisp photonic light-glint cross + pinpoint diamond core
          float streakH = exp(-abs(rp.y) * 18.0) * exp(-abs(rp.x) * 4.5);
          float streakV = exp(-abs(rp.x) * 18.0) * exp(-abs(rp.y) * 4.5);
          float diamond = exp(-(abs(rp.x) + abs(rp.y)) * 10.5);
          float spark = clamp(diamond * 1.15 + (streakH + streakV) * 0.72, 0.0, 1.0);
          float a = clamp(spark * effAlpha * 0.92, 0.0, 0.92);
          if (a <= 0.02) discard;
          vec3 col = mix(vec3(0.0, 0.92, 1.0), vec3(0.92, 1.0, 1.0), clamp(diamond * 0.95, 0.0, 1.0));
          gl_FragColor = vec4(col, a);
          return;
        }

        vec2 centered = gl_PointCoord - 0.5;
        float c = cos(vRotation);
        float s = sin(vRotation);
        vec2 localUv = vec2(centered.x * c - centered.y * s, centered.x * s + centered.y * c) + 0.5;
        if (localUv.x < 0.02 || localUv.x > 0.98 || localUv.y < 0.02 || localUv.y > 0.98) discard;

        // Pick cell from 2x2 graffiti splatter & micro-mist atlas
        float cellX = mod(floor(vVariant + 0.1), 2.0);
        float cellY = floor((vVariant + 0.1) * 0.5);
        vec2 atlasUv = (vec2(cellX, cellY) + localUv) * 0.5;

        float mask = texture2D(uMap, atlasUv).a;
        // Crisp ink/paint cutout edge — razor-sharp splatters & fine spray dots!
        float crisp = smoothstep(0.24, 0.54, mask);
        float a = crisp * effAlpha;
        if (a <= 0.02) discard;

        gl_FragColor = vec4(vColor, min(0.96, a));
      }
    `,
  });

  const splatterPoints = new THREE.Points(geometry, material);
  splatterPoints.frustumCulled = false;
  splatterPoints.renderOrder = 15;
  rootGroup.add(splatterPoints);

  const trailSamples: SprayTrailSample[] = [];
  for (let i = 0; i < trailMaxSamples; i++) {
    trailSamples.push({ x: 0, y: -999, z: 0, rx: 1, rz: 0 });
  }

  return {
    points: rootGroup,
    splatterPoints,
    plumeMesh,
    plumeFinMesh,
    plumeGeo,
    plumeFinGeo,
    plumeMat,
    nozzleGroup,
    nozzleGeo,
    nozzleMats,
    material,
    geometry,
    texture,
    maxCount,
    trailSamples,
    trailMaxSamples,
    trailInitialized: false,
    positions,
    velocities,
    colors,
    sizes,
    baseSizes,
    alphas,
    rotations,
    spinRates,
    variants,
    ages,
    lifetimes,
    cursor: 0,
    spawnAccum: 0,
  };
}

export function resetStreetSpraySmokeSystem(sys: StreetSpraySmokeSystem): void {
  for (let i = 0; i < sys.maxCount; i++) {
    sys.ages[i] = 99;
    sys.alphas[i] = 0;
    sys.sizes[i] = 0;
  }
  sys.spawnAccum = 0;
  sys.trailInitialized = false;
  (sys.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
  (sys.geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
}

export function disposeStreetSpraySmokeSystem(sys: StreetSpraySmokeSystem): void {
  sys.plumeGeo.dispose();
  sys.plumeFinGeo.dispose();
  sys.plumeMat.dispose();
  sys.nozzleGeo.dispose();
  sys.nozzleMats.forEach((m) => m.dispose());
  sys.geometry.dispose();
  sys.material.dispose();
  sys.texture.dispose();
}

/**
 * Updates the 3-layer Graffiti Aerosol Spray VFX (Curved Fat-Cap Ribbon + High-Pressure Wing/Tail Nozzle Cones +
 * 560 Crisp Paint-Splatter & Aerosol Micro-Droplets) cleanly behind & below the Spirit.
 */
export function updateStreetSpraySmokeSystem(
  sys: StreetSpraySmokeSystem,
  dt: number,
  elapsed: number,
  emitting: boolean,
  visibilityFactor: number,
  originX: number,
  originY: number,
  originZ: number,
  fwdX: number,
  fwdY: number,
  fwdZ: number,
  rightX: number,
  rightZ: number,
  speed: number,
  pixelRatio: number,
  sciFiMode = false,
  holoColorHex = 0x00e5ff,
): void {
  const effectiveVis = emitting ? visibilityFactor : visibilityFactor * 0.08;
  const isVisible = effectiveVis > 0.015;
  sys.points.visible = visibilityFactor > 0.015;
  // Hide vertical volumetric fin in Hologram mode so nothing protrudes upward into the chase camera view
  sys.plumeFinMesh.visible = !sciFiMode && isVisible;
  sys.plumeMesh.visible = isVisible;

  const sciFiVal = sciFiMode ? 1.0 : 0.0;
  sys.plumeMat.uniforms.uTime.value = elapsed;
  sys.plumeMat.uniforms.uVisibility.value = effectiveVis;
  sys.plumeMat.uniforms.uSciFiMode.value = sciFiVal;
  (sys.plumeMat.uniforms.uHoloColor.value as THREE.Color).setHex(holoColorHex);
  for (let i = 0; i < sys.nozzleMats.length; i++) {
    sys.nozzleMats[i].uniforms.uTime.value = elapsed;
    sys.nozzleMats[i].uniforms.uVisibility.value = effectiveVis * (sciFiMode ? 0.65 : 1.0);
    sys.nozzleMats[i].uniforms.uSciFiMode.value = sciFiVal;
    (sys.nozzleMats[i].uniforms.uHoloColor.value as THREE.Color).setHex(holoColorHex);
  }
  sys.material.uniforms.uVisibility.value = visibilityFactor;
  sys.material.uniforms.uSciFiMode.value = sciFiVal;
  sys.material.uniforms.uPixelRatio.value = pixelRatio;

  // --- Update Layer 2: Align the 3 High-Pressure Nozzle Spray Cones behind the Spirit/Drone ---
  const yaw = Math.atan2(-fwdX, -fwdZ);
  const horizLen = Math.max(0.001, Math.hypot(fwdX, fwdZ));
  const pitch = Math.atan2(fwdY, horizLen);
  sys.nozzleGroup.position.set(originX, originY - (sciFiMode ? 0.42 : 0), originZ);
  sys.nozzleGroup.rotation.order = 'YXZ';
  sys.nozzleGroup.rotation.set(pitch, yaw, 0);
  sys.nozzleGroup.scale.setScalar(sciFiMode ? 0.62 : 1.0);

  // --- Update Layer 1: Curved 3D Graffiti / Hologram Projection Ribbon along live flight path ---
  const headX = originX - fwdX * (sciFiMode ? 1.35 : 0.95);
  const headY = originY - fwdY * (sciFiMode ? 1.35 : 0.95) - (sciFiMode ? 1.25 : 0.65);
  const headZ = originZ - fwdZ * (sciFiMode ? 1.35 : 0.95);

  if (!sys.trailInitialized) {
    for (let i = 0; i < sys.trailMaxSamples; i++) {
      const dist = i * 0.42;
      const drop = (i / (sys.trailMaxSamples - 1)) * (sciFiMode ? 2.1 : 1.25);
      const s = sys.trailSamples[i];
      s.x = headX - fwdX * dist;
      s.y = headY - fwdY * dist - drop;
      s.z = headZ - fwdZ * dist;
      s.rx = rightX;
      s.rz = rightZ;
    }
    sys.trailInitialized = true;
  } else if (emitting && speed > 0.6) {
    const first = sys.trailSamples[0];
    const second = sys.trailSamples[1];
    const segDist = Math.hypot(headX - second.x, headY - second.y, headZ - second.z);
    if (segDist >= 0.45) {
      for (let i = sys.trailMaxSamples - 1; i >= 1; i--) {
        const dst = sys.trailSamples[i];
        const src = sys.trailSamples[i - 1];
        dst.x = src.x;
        dst.y = src.y - (sciFiMode ? 0.075 : 0.032); // Settle cleanly downward away from camera sightline
        dst.z = src.z;
        dst.rx = src.rx;
        dst.rz = src.rz;
      }
    }
    first.x = headX;
    first.y = headY;
    first.z = headZ;
    first.rx = rightX;
    first.rz = rightZ;
  }

  // Write ribbon & subtle center volumetric fin vertices
  const pArr = (sys.plumeGeo.attributes.position as THREE.BufferAttribute).array as Float32Array;
  const finArr = (sys.plumeFinGeo.attributes.position as THREE.BufferAttribute).array as Float32Array;
  for (let i = 0; i < sys.trailMaxSamples; i++) {
    const t = i / (sys.trailMaxSamples - 1);
    const s = sys.trailSamples[i];
    // Hologram light stream stays sleek & tight beneath the craft; Graffiti aerosol fans lushly behind
    const halfW = sciFiMode
      ? 1.05 + Math.pow(t, 0.72) * 2.15
      : 2.15 + Math.pow(t, 0.72) * 5.65;
    const dropExtra = t * t * (sciFiMode ? 1.85 : 0.95);
    const base = i * 6;
    pArr[base] = s.x - s.rx * halfW;
    pArr[base + 1] = s.y - dropExtra;
    pArr[base + 2] = s.z - s.rz * halfW;
    pArr[base + 3] = s.x + s.rx * halfW;
    pArr[base + 4] = s.y - dropExtra;
    pArr[base + 5] = s.z + s.rz * halfW;

    const finHalfH = 0.55 + Math.pow(t, 0.75) * 1.15;
    finArr[base] = s.x - s.rx * (halfW * 0.25);
    finArr[base + 1] = s.y - dropExtra - finHalfH * 0.8;
    finArr[base + 2] = s.z - s.rz * (halfW * 0.25);
    finArr[base + 3] = s.x + s.rx * (halfW * 0.25);
    finArr[base + 4] = s.y - dropExtra + finHalfH * 0.45;
    finArr[base + 5] = s.z + s.rz * (halfW * 0.25);
  }
  (sys.plumeGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  (sys.plumeFinGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

  // --- Update Layer 3: Crisp Graffiti Paint-Splatter & Airbrush Micro-Speckle Droplets ---
  if (emitting && speed > 0.8) {
    sys.spawnAccum += dt * (240 + Math.min(120, speed * 3.0));
    const toSpawn = Math.min(36, Math.max(8, Math.floor(sys.spawnAccum)));
    sys.spawnAccum = Math.max(0, sys.spawnAccum - toSpawn);

    for (let s = 0; s < toSpawn; s++) {
      const idx = sys.cursor;
      sys.cursor = (sys.cursor + 1) % sys.maxCount;

      // Fire from the 3 pressurized nozzles: Left Wing (Yellow), Center Tail (Black), Right Wing (White)
      const nozzle = idx % 3;
      const nozzleLat = nozzle === 0 ? -1.55 : nozzle === 1 ? 0.0 : 1.55;
      const latJitter = (Math.random() - 0.5) * 1.8;
      const backDist = 0.65 + Math.random() * 2.4;
      const vertSpread = -0.75 - Math.random() * 1.35;

      const p3 = idx * 3;
      sys.positions[p3] = originX - fwdX * backDist + rightX * (nozzleLat + latJitter);
      sys.positions[p3 + 1] = originY - fwdY * backDist + vertSpread;
      sys.positions[p3 + 2] = originZ - fwdZ * backDist + rightZ * (nozzleLat + latJitter);

      // Pressurized outward spray fan velocity (sprays outward & downward along the plume, away from camera lens)
      const fanDir = nozzle === 0 ? -1 : nozzle === 2 ? 1 : (Math.random() - 0.5) * 2.0;
      const outSpeed = (4.6 + Math.random() * 8.2) * fanDir;
      sys.velocities[p3] = fwdX * (speed * 0.14) + rightX * outSpeed;
      sys.velocities[p3 + 1] = -1.05 + (Math.random() - 0.5) * 1.5;
      sys.velocities[p3 + 2] = fwdZ * (speed * 0.14) + rightZ * outSpeed;

      if (sciFiMode) {
        // Luminous Hologram light motes tinted to the active ink color (Cyan / Gold / Emerald)
        const hi = Math.random() > 0.65;
        const hc = sys.plumeMat.uniforms.uHoloColor.value as THREE.Color;
        sys.colors[p3] = hi ? Math.min(1, hc.r * 0.35 + 0.72) : hc.r;
        sys.colors[p3 + 1] = hi ? Math.min(1, hc.g * 0.35 + 0.72) : hc.g;
        sys.colors[p3 + 2] = hi ? Math.min(1, hc.b * 0.35 + 0.72) : hc.b;
      } else {
        // Match each nozzle's signature street-art color with vibrant cross-overspray accents
        const colorGroup = Math.random() < 0.74 ? nozzle : (nozzle + 1 + (idx % 2)) % 3;
        const col = GRAFFITI_SPLAT_COLORS[colorGroup * 2 + (Math.random() > 0.5 ? 1 : 0)];
        sys.colors[p3] = col[0];
        sys.colors[p3 + 1] = col[1];
        sys.colors[p3 + 2] = col[2];
      }

      // Mix fine aerosol mist speckle bursts (variant 1) + spiky graffiti paint splatters & whip streaks (variants 0, 2, 3)
      const vRoll = Math.random();
      const variant = vRoll < 0.45 ? 1 : vRoll < 0.72 ? 0 : vRoll < 0.88 ? 2 : 3;
      sys.variants[idx] = variant;

      // Crisp micro-speckle bursts & expressive spiky paint splatters
      sys.baseSizes[idx] = variant === 1 ? 1.05 + Math.random() * 1.25 : 0.62 + Math.random() * 0.88;
      sys.sizes[idx] = sys.baseSizes[idx];
      sys.rotations[idx] = Math.random() * Math.PI * 2;
      sys.spinRates[idx] = (Math.random() - 0.5) * 4.2;
      sys.ages[idx] = 0.02;
      sys.lifetimes[idx] = 0.52 + Math.random() * 0.48;
      sys.alphas[idx] = 0.94;
    }
  }

  for (let i = 0; i < sys.maxCount; i++) {
    const age = sys.ages[i] + dt;
    sys.ages[i] = age;
    const life = sys.lifetimes[i];
    if (age >= life) {
      sys.alphas[i] = 0;
      sys.sizes[i] = 0;
      continue;
    }

    const t = age / life;
    const p3 = i * 3;
    const drag = Math.exp(-3.4 * dt);
    sys.velocities[p3] *= drag;
    sys.velocities[p3 + 1] = sys.velocities[p3 + 1] * drag - 1.4 * dt;
    sys.velocities[p3 + 2] *= drag;

    sys.positions[p3] += sys.velocities[p3] * dt;
    sys.positions[p3 + 1] += sys.velocities[p3 + 1] * dt;
    sys.positions[p3 + 2] += sys.velocities[p3 + 2] * dt;

    sys.rotations[i] += sys.spinRates[i] * dt;
    // Slight pressurized expansion then crisp fade
    sys.sizes[i] = sys.baseSizes[i] * (0.75 + Math.min(1, t * 2.2) * 0.55);
    const fadeIn = Math.min(1, t / 0.08);
    const fadeOut = 1.0 - Math.pow(Math.max(0, (t - 0.42) / 0.58), 1.6);
    sys.alphas[i] = fadeIn * fadeOut * 0.95;
  }

  (sys.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  (sys.geometry.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
  (sys.geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
  (sys.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
  (sys.geometry.attributes.aRotation as THREE.BufferAttribute).needsUpdate = true;
  (sys.geometry.attributes.aVariant as THREE.BufferAttribute).needsUpdate = true;
}

export interface RoadConstructionVfxRig {
  group: THREE.Group;
  blueprintMesh: THREE.Mesh;
  blueprintMat: THREE.ShaderMaterial;
  scannerBar: THREE.Group;
  welderCarriage: THREE.Group;
  scannerBeamMat: THREE.MeshBasicMaterial;
  curtainMat: THREE.MeshBasicMaterial;
  weldSpotMat: THREE.MeshBasicMaterial;
  pylonBodyMat: THREE.MeshStandardMaterial;
  deckEdgeMat: THREE.LineBasicMaterial;
  tileMeshes: THREE.Mesh[];
  tileMats: THREE.MeshStandardMaterial[];
  tileSeeds: Array<{ lat: number; phase: number; speed: number; isCurb: boolean; width: number }>;
  sparkPoints: THREE.Points;
  sparkGeo: THREE.BufferGeometry;
  sparkMat: THREE.ShaderMaterial;
  sparkPos: Float32Array;
  sparkVel: Float32Array;
  sparkCol: Float32Array;
  sparkLife: Float32Array;
  sparkMaxLife: Float32Array;
  sparkCursor: number;
}

/**
 * Polished AAA Road-Construction VFX mounted flush at the leading assembly end of the 19m highway:
 * - Holographic blueprint roadway skeleton with crisp grid, marching build chevrons, & molten solidification seam
 * - Elevated dual-pylon laser construction gantry arch with translucent laser light-curtain
 * - Animated plasma welding carriage zipping across the 19m width firing a vertical weld beam + hotspot
 * - 20 crisp 3D dark-asphalt deck slabs & yellow curb blocks descending & snapping into place with weld flashes
 * - 140 high-contrast golden-yellow, white, & cyan welding sparks arcing off the welder head and seam
 */
export function createRoadConstructionVfxRig(): RoadConstructionVfxRig {
  const group = new THREE.Group();
  group.visible = false;

  // 1. Crisp Holographic Blueprint Roadway Apron (19.4m wide x 13.5m extending ahead of solid asphalt seam)
  const blueprintGeo = new THREE.PlaneGeometry(19.4, 13.5, 1, 1);
  blueprintGeo.rotateX(-Math.PI / 2);
  // z = 0 is the exact solid road seam; z = -13.5 extends forward toward the flying Spirit
  blueprintGeo.translate(0, 0.16, -6.75);

  const blueprintMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1.0 },
      uSciFiMode: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vCamDist;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vCamDist = length(mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uSciFiMode;
      varying vec2 vUv;
      varying float vCamDist;

      void main() {
        float camClear = smoothstep(5.2, 13.0, vCamDist);
        if (camClear <= 0.015) discard;

        // vUv.y = 0 at solid asphalt seam (z=0), vUv.y = 1 at leading holographic edge (z=-13.5)
        float along = vUv.y;
        float across = vUv.x;

        // Crisp dark architectural hologram substrate so neon grid lines POP vividly over bright green grass!
        vec3 baseTint = mix(vec3(0.05, 0.10, 0.18), vec3(0.01, 0.18, 0.28), uSciFiMode);

        // Razor-sharp engineering blueprint grid
        vec2 gridUv = vec2(across * 16.0, along * 11.0 - uTime * 3.6);
        vec2 gFrac = abs(fract(gridUv - 0.5) - 0.5) / max(vec2(0.002), fwidth(gridUv));
        float gridLine = 1.0 - min(min(gFrac.x, gFrac.y), 1.0);

        // Bold double outer curb rails + center lane dashes
        float edgeRail =
          smoothstep(0.045, 0.012, abs(across - 0.025)) +
          smoothstep(0.045, 0.012, abs(across - 0.975)) +
          0.55 * (smoothstep(0.025, 0.006, abs(across - 0.07)) + smoothstep(0.025, 0.006, abs(across - 0.93)));
        float centerDash = smoothstep(0.022, 0.006, abs(across - 0.5)) * step(0.42, fract(along * 4.5 - uTime * 2.8));

        // Animated marching construction chevrons (>>>) guiding the road build forward
        float chevCoord = fract((along - abs(across - 0.5) * 0.72) * 3.6 - uTime * 2.2);
        float chevron = smoothstep(0.09, 0.02, abs(chevCoord - 0.5)) * smoothstep(0.44, 0.32, abs(across - 0.5));

        // High-energy sweeping laser scan wave
        float scanPos = fract(uTime * 1.15);
        float scanWave = exp(-pow((along - scanPos) * 11.0, 2.0));

        // Incandescent solidification seam right where road locks in (along ~ 0)
        float seamCore = exp(-along * 11.0);
        float seamHalo = exp(-along * 4.2);

        // Crisp taper at far leading edge
        float tailFade = (1.0 - smoothstep(0.65, 1.0, along)) * smoothstep(0.0, 0.03, along + 0.02);

        vec3 accentBeam = mix(vec3(1.0, 0.90, 0.04), vec3(0.0, 0.96, 1.0), uSciFiMode);
        vec3 holoCyan = vec3(0.22, 0.94, 1.0);
        vec3 hotWhite = vec3(0.96, 1.0, 1.0);

        vec3 col = baseTint;
        col = mix(col, holoCyan, clamp(gridLine * 0.85 + seamHalo * 0.25, 0.0, 1.0));
        col += accentBeam * (edgeRail * 1.25 + centerDash * 1.15 + chevron * 0.95 + scanWave * 1.1);
        col += hotWhite * (seamCore * 1.85 + scanWave * gridLine * 0.9);

        float alpha = clamp(
          (0.32 + gridLine * 0.55 + edgeRail * 0.85 + centerDash * 0.72 + chevron * 0.55 + scanWave * 0.65 + seamCore * 0.95) *
            tailFade *
            uOpacity *
            camClear,
          0.0,
          0.95
        );
        if (alpha <= 0.015) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const blueprintMesh = new THREE.Mesh(blueprintGeo, blueprintMat);
  blueprintMesh.renderOrder = 10;
  group.add(blueprintMesh);

  // 2. Heroic Dual-Pylon Construction Gantry Arch + Laser Curtain + Zipping Plasma Welder Carriage
  const scannerBar = new THREE.Group();
  const scannerBeamMat = new THREE.MeshBasicMaterial({
    color: 0xffe600,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const hotCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const curtainMat = new THREE.MeshBasicMaterial({
    color: 0x38e8ff,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pylonBodyMat = new THREE.MeshStandardMaterial({
    color: 0x161c28,
    emissive: 0xffe000,
    emissiveIntensity: 0.28,
    roughness: 0.35,
    metalness: 0.65,
  });

  // Sleek low-profile holographic projection laser bar at y = 2.15m (stays well below look-back camera eye level!)
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.075, 0.10), scannerBeamMat);
  topBeam.position.y = 2.15;
  scannerBar.add(topBeam);

  const topHotCore = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.036, 0.055), hotCoreMat);
  topHotCore.position.y = 2.15;
  scannerBar.add(topHotCore);

  // Lower seam solidification laser bar skimming just above the road deck
  const lowSeamBar = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.08, 0.12), scannerBeamMat);
  lowSeamBar.position.y = 0.22;
  scannerBar.add(lowSeamBar);

  // Translucent cyan holographic laser curtain sheet linking projection bar to road surface
  const laserCurtain = new THREE.Mesh(new THREE.PlaneGeometry(19.4, 1.96), curtainMat);
  laserCurtain.position.y = 1.18;
  scannerBar.add(laserCurtain);

  // Twin sleek low-profile holographic curb emitter pylons framing both sides of the 19m highway
  for (const side of [-1, 1]) {
    const pylon = new THREE.Group();
    pylon.position.set(side * 9.85, 0, 0);

    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.35, 0.34), pylonBodyMat);
    mast.position.y = 1.18;
    pylon.add(mast);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.4), scannerBeamMat);
    stripe.position.y = 2.15;
    pylon.add(stripe);

    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), scannerBeamMat);
    beacon.position.y = 2.65;
    beacon.scale.set(0.85, 1.45, 0.85);
    pylon.add(beacon);

    scannerBar.add(pylon);
  }

  // Animated Sleek Diamond Holographic Emitter Node zipping across the laser rail and welding the deck
  const welderCarriage = new THREE.Group();
  const carriageHull = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 1), pylonBodyMat);
  carriageHull.scale.set(1.75, 0.52, 0.72);
  carriageHull.position.y = 2.15;
  welderCarriage.add(carriageHull);

  const weldBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.14, 1.98, 8), hotCoreMat);
  weldBeam.position.y = 1.16;
  welderCarriage.add(weldBeam);

  const weldGlowHalo = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.34, 1.98, 8), scannerBeamMat);
  weldGlowHalo.position.y = 1.16;
  welderCarriage.add(weldGlowHalo);

  const weldSpotMat = new THREE.MeshBasicMaterial({
    color: 0xfff6a8,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const weldSpot = new THREE.Mesh(new THREE.RingGeometry(0.12, 1.35, 20), weldSpotMat);
  weldSpot.rotation.x = -Math.PI / 2;
  weldSpot.position.y = 0.22;
  welderCarriage.add(weldSpot);

  scannerBar.add(welderCarriage);
  group.add(scannerBar);

  // 3. 20 Crisp 3D Assembling Asphalt Deck Slabs & Yellow Curb Blocks with neon blueprint edges snapping into place
  const tileMeshes: THREE.Mesh[] = [];
  const tileMats: THREE.MeshStandardMaterial[] = [];
  const tileSeeds: Array<{ lat: number; phase: number; speed: number; isCurb: boolean; width: number }> = [];
  const deckTileGeo = new THREE.BoxGeometry(2.25, 0.30, 1.95);
  const curbTileGeo = new THREE.BoxGeometry(1.10, 0.46, 2.05);
  const deckEdgeGeo = new THREE.EdgesGeometry(deckTileGeo);
  const curbEdgeGeo = new THREE.EdgesGeometry(curbTileGeo);
  const deckEdgeMat = new THREE.LineBasicMaterial({ color: 0xffe600, transparent: true, opacity: 0.85 });
  const curbEdgeMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });

  for (let i = 0; i < 20; i++) {
    const isCurb = i === 0 || i === 1 || i === 18 || i === 19;
    const lat = isCurb
      ? i < 10
        ? -9.25
        : 9.25
      : -7.65 + ((i - 2) / 15) * 15.3;
    const mat = new THREE.MeshStandardMaterial({
      color: isCurb ? 0xffe600 : 0x181e2c,
      emissive: isCurb ? 0xffd500 : 0x1b3a54,
      emissiveIntensity: isCurb ? 0.65 : 0.25,
      roughness: 0.42,
      metalness: 0.32,
      transparent: true,
      opacity: 0.98,
    });
    const mesh = new THREE.Mesh(isCurb ? curbTileGeo : deckTileGeo, mat);
    mesh.add(new THREE.LineSegments(isCurb ? curbEdgeGeo : deckEdgeGeo, isCurb ? curbEdgeMat : deckEdgeMat));
    mesh.renderOrder = 11;
    group.add(mesh);
    tileMeshes.push(mesh);
    tileMats.push(mat);
    tileSeeds.push({
      lat,
      phase: (i * 0.31) % 1.0,
      speed: 1.35 + (i % 5) * 0.16,
      isCurb,
      width: isCurb ? 1.10 : 2.25,
    });
  }

  // 4. 140 High-Contrast Arcing Welding Sparks erupting from both the moving welder head & full 19m seam
  const sparkCount = 140;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkVel = new Float32Array(sparkCount * 3);
  const sparkCol = new Float32Array(sparkCount * 3);
  const sparkLife = new Float32Array(sparkCount);
  const sparkMaxLife = new Float32Array(sparkCount);
  for (let i = 0; i < sparkCount; i++) {
    sparkLife[i] = 9;
    sparkMaxLife[i] = 0.5;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('aColor', new THREE.BufferAttribute(sparkCol, 3));
  sparkGeo.setAttribute('aLifeNorm', new THREE.BufferAttribute(new Float32Array(sparkCount), 1));

  const sparkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uOpacity: { value: 1.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aLifeNorm;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vLife;
      void main() {
        vColor = aColor;
        vLife = aLifeNorm;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float dist = max(3.0, -mv.z);
        gl_PointSize = clamp(((1.0 - aLifeNorm) * 98.0 * uPixelRatio) / dist, 0.0, 32.0 * uPixelRatio);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vLife;
      void main() {
        if (vLife >= 1.0) discard;
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float core = exp(-d * d * 4.5);
        float halo = exp(-d * d * 1.8) * 0.55;
        float glow = (core + halo) * (1.0 - vLife);
        if (glow <= 0.02) discard;
        gl_FragColor = vec4(vColor, glow * uOpacity);
      }
    `,
  });

  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  sparkPoints.renderOrder = 15;
  group.add(sparkPoints);

  return {
    group,
    blueprintMesh,
    blueprintMat,
    scannerBar,
    welderCarriage,
    scannerBeamMat,
    curtainMat,
    weldSpotMat,
    pylonBodyMat,
    deckEdgeMat,
    tileMeshes,
    tileMats,
    tileSeeds,
    sparkPoints,
    sparkGeo,
    sparkMat,
    sparkPos,
    sparkVel,
    sparkCol,
    sparkLife,
    sparkMaxLife,
    sparkCursor: 0,
  };
}

/**
 * Updates the polished AAA Road-Construction VFX rig right at the leading edge of the drawn highway.
 */
export function updateRoadConstructionVfxRig(
  rig: RoadConstructionVfxRig,
  dt: number,
  elapsed: number,
  visibleFactor: number,
  tipX: number,
  tipY: number,
  tipZ: number,
  roadYaw: number,
  roadPitch: number,
  pixelRatio: number,
  sciFiMode = false,
  holoColorHex = 0x00f2ff,
  camX?: number,
  camY?: number,
  camZ?: number,
): void {
  let camClear = 1.0;
  if (camX !== undefined && camY !== undefined && camZ !== undefined) {
    const camDist = Math.hypot(tipX - camX, tipY - camY, tipZ - camZ);
    const t = Math.max(0, Math.min(1, (camDist - 5.5) / 8.5));
    camClear = t * t * (3 - 2 * t);
  }
  const effVis = visibleFactor * camClear;
  const show = effVis > 0.04;
  rig.group.visible = show;
  if (!show) return;

  rig.group.position.set(tipX, tipY, tipZ);
  rig.group.rotation.order = 'YXZ';
  rig.group.rotation.set(roadPitch, roadYaw, 0);

  rig.blueprintMat.uniforms.uTime.value = elapsed;
  rig.blueprintMat.uniforms.uOpacity.value = effVis;
  rig.blueprintMat.uniforms.uSciFiMode.value = sciFiMode ? 1.0 : 0.0;
  rig.scannerBeamMat.color.setHex(sciFiMode ? holoColorHex : 0xffe600);
  rig.scannerBeamMat.opacity = 0.92 * effVis;
  rig.curtainMat.color.setHex(sciFiMode ? holoColorHex : 0x38e8ff);
  rig.curtainMat.opacity = (0.20 + 0.08 * Math.sin(elapsed * 9.0)) * effVis;
  rig.weldSpotMat.color.setHex(sciFiMode ? 0xf2ffff : 0xfff6a8);
  rig.weldSpotMat.opacity = (0.78 + 0.22 * Math.sin(elapsed * 22.0)) * effVis;
  rig.pylonBodyMat.emissive.setHex(sciFiMode ? holoColorHex : 0xffe000);
  rig.pylonBodyMat.emissiveIntensity = sciFiMode ? 0.55 : 0.28;
  rig.deckEdgeMat.color.setHex(sciFiMode ? holoColorHex : 0xffe600);
  rig.sparkMat.uniforms.uOpacity.value = effVis;
  rig.sparkMat.uniforms.uPixelRatio.value = pixelRatio;

  // Sweep laser gantry arch smoothly across the active assembly seam (z = -0.2..-2.6)
  const sweep = Math.sin(elapsed * 4.4) * 0.5 + 0.5;
  const gantryZ = -0.25 - sweep * 2.35;
  rig.scannerBar.position.z = gantryZ;
  rig.scannerBar.position.y = Math.sin(elapsed * 8.8) * 0.04;

  // Zip plasma welder carriage rapidly back-and-forth across the 19m gantry bar
  const welderX = Math.sin(elapsed * 4.6) * 8.6;
  rig.welderCarriage.position.x = welderX;

  // Animate 20 crisp deck slabs descending, aligning, and snapping into the road!
  for (let i = 0; i < rig.tileMeshes.length; i++) {
    const mesh = rig.tileMeshes[i];
    const mat = rig.tileMats[i];
    const seed = rig.tileSeeds[i];
    const cycle = (elapsed * seed.speed + seed.phase) % 1.0;
    const fallT = Math.min(1, cycle / 0.68);
    const inv = 1 - fallT;
    const easeDrop = inv * inv * inv;

    mesh.position.set(
      seed.lat + Math.sin(elapsed * 2.8 + i) * easeDrop * 0.55,
      0.16 + easeDrop * 4.2,
      -0.75 - easeDrop * 9.8,
    );
    mesh.rotation.set(
      easeDrop * (i % 2 === 0 ? 0.95 : -0.85),
      easeDrop * (i % 3 === 0 ? 0.75 : -0.65),
      easeDrop * 0.55,
    );
    const scaleIn = Math.min(1, cycle / 0.14);
    const lockFlash = cycle > 0.66 ? Math.max(0, 1 - (cycle - 0.66) / 0.34) : 0;
    mesh.scale.setScalar(scaleIn * (1 + lockFlash * 0.06));
    mat.opacity = Math.min(1, scaleIn * (1 - Math.max(0, (cycle - 0.86) / 0.14))) * visibleFactor * (sciFiMode ? 0.72 : 1.0);
    if (sciFiMode) {
      mat.color.setHex(seed.isCurb ? holoColorHex : 0x0c2434);
      mat.emissive.setHex(lockFlash > 0.05 ? 0xe8ffff : holoColorHex);
      mat.emissiveIntensity = lockFlash > 0.05 ? 0.95 + lockFlash * 2.4 : seed.isCurb ? 1.15 : 0.65;
    } else if (lockFlash > 0.05) {
      mat.color.setHex(seed.isCurb ? 0xffe600 : 0x181e2c);
      mat.emissive.setHex(0xffe94d);
      mat.emissiveIntensity = 0.6 + lockFlash * 2.4;
    } else {
      mat.color.setHex(seed.isCurb ? 0xffe600 : 0x181e2c);
      mat.emissive.setHex(seed.isCurb ? 0xffd500 : 0x38d8ff);
      mat.emissiveIntensity = seed.isCurb ? 0.72 : 0.28 + easeDrop * 0.35;
    }
  }

  // Spawn & step bright welding sparks from the zipping plasma welder head AND across the 19m seam
  const sparkLifeNorm = (rig.sparkGeo.attributes.aLifeNorm as THREE.BufferAttribute).array as Float32Array;
  const holoRgb = new THREE.Color(holoColorHex);
  const spawns = 10;
  for (let s = 0; s < spawns; s++) {
    const idx = rig.sparkCursor;
    rig.sparkCursor = (rig.sparkCursor + 1) % rig.sparkLife.length;
    const p3 = idx * 3;
    const fromWelder = s < 6;
    if (fromWelder) {
      rig.sparkPos[p3] = welderX + (Math.random() - 0.5) * 0.75;
      rig.sparkPos[p3 + 1] = 0.28 + Math.random() * 0.35;
      rig.sparkPos[p3 + 2] = gantryZ + (Math.random() - 0.5) * 0.45;
      rig.sparkVel[p3] = (Math.random() - 0.5) * 7.5;
      rig.sparkVel[p3 + 1] = 4.2 + Math.random() * 6.5;
      rig.sparkVel[p3 + 2] = 1.5 + Math.random() * 5.0;
    } else {
      rig.sparkPos[p3] = (Math.random() - 0.5) * 19.2;
      rig.sparkPos[p3 + 1] = 0.25 + Math.random() * 0.45;
      rig.sparkPos[p3 + 2] = -Math.random() * 2.8;
      rig.sparkVel[p3] = (Math.random() - 0.5) * 4.5;
      rig.sparkVel[p3 + 1] = 3.2 + Math.random() * 5.0;
      rig.sparkVel[p3 + 2] = 1.2 + Math.random() * 3.8;
    }

    if (sciFiMode) {
      const hi = idx % 2 === 0;
      rig.sparkCol[p3] = hi ? Math.min(1, holoRgb.r * 0.4 + 0.65) : holoRgb.r;
      rig.sparkCol[p3 + 1] = hi ? Math.min(1, holoRgb.g * 0.4 + 0.65) : holoRgb.g;
      rig.sparkCol[p3 + 2] = hi ? Math.min(1, holoRgb.b * 0.4 + 0.65) : holoRgb.b;
    } else {
      const pick = idx % 3;
      if (pick === 0) {
        rig.sparkCol[p3] = 1.0;
        rig.sparkCol[p3 + 1] = 0.90;
        rig.sparkCol[p3 + 2] = 0.06;
      } else if (pick === 1) {
        rig.sparkCol[p3] = 1.0;
        rig.sparkCol[p3 + 1] = 1.0;
        rig.sparkCol[p3 + 2] = 0.94;
      } else {
        rig.sparkCol[p3] = 0.25;
        rig.sparkCol[p3 + 1] = 0.92;
        rig.sparkCol[p3 + 2] = 1.0;
      }
    }

    rig.sparkLife[idx] = 0;
    rig.sparkMaxLife[idx] = 0.36 + Math.random() * 0.36;
  }

  for (let i = 0; i < rig.sparkLife.length; i++) {
    rig.sparkLife[i] += dt;
    const norm = rig.sparkLife[i] / rig.sparkMaxLife[i];
    if (norm >= 1) {
      sparkLifeNorm[i] = 1;
      continue;
    }
    sparkLifeNorm[i] = norm;
    const p3 = i * 3;
    rig.sparkVel[p3 + 1] -= 13.5 * dt;
    rig.sparkPos[p3] += rig.sparkVel[p3] * dt;
    rig.sparkPos[p3 + 1] += rig.sparkVel[p3 + 1] * dt;
    rig.sparkPos[p3 + 2] += rig.sparkVel[p3 + 2] * dt;
  }

  (rig.sparkGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  (rig.sparkGeo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
  (rig.sparkGeo.attributes.aLifeNorm as THREE.BufferAttribute).needsUpdate = true;
}

export function disposeRoadConstructionVfxRig(rig: RoadConstructionVfxRig): void {
  rig.blueprintMesh.geometry.dispose();
  rig.blueprintMat.dispose();
  rig.scannerBeamMat.dispose();
  rig.curtainMat.dispose();
  rig.weldSpotMat.dispose();
  rig.tileMeshes.forEach((m) => m.geometry.dispose());
  rig.tileMats.forEach((m) => m.dispose());
  rig.sparkGeo.dispose();
  rig.sparkMat.dispose();
}

// ============================================================================
// FUTURISTIC QUAD-DUCTED HOLO-INK DRONE RIG (Hoverboard Mode Flying Stage)
// ============================================================================

export interface DroneRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  rotorArmPivots: THREE.Group[];
  rotorBlades: THREE.Mesh[];
  hullWhiteMat: THREE.MeshStandardMaterial;
  carbonMat: THREE.MeshStandardMaterial;
  glowMat: THREE.MeshStandardMaterial;
  beamCone: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  hydroThrusterRings: THREE.Mesh[];
  morphPulseRing: THREE.Mesh;
  morphPulseMat: THREE.MeshBasicMaterial;
}

export function createDroneRig(): DroneRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const hullWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.24,
    metalness: 0.42,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x161c28,
    roughness: 0.36,
    metalness: 0.68,
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.28,
    metalness: 0.82,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x06101c,
    roughness: 0.08,
    metalness: 0.92,
    emissive: 0x004e64,
    emissiveIntensity: 0.45,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 2.2,
    roughness: 0.18,
    metalness: 0.1,
  });

  // Sculpted central composite aerodynamic fuselage
  const coreGeo = new THREE.BoxGeometry(1.18, 0.36, 1.95);
  const coreMesh = new THREE.Mesh(coreGeo, carbonMat);
  coreMesh.castShadow = true;
  bodyGroup.add(coreMesh);

  // Sleek white ceramic upper cowl
  const cowlMesh = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 1.72), hullWhiteMat);
  cowlMesh.position.set(0, 0.2, 0.02);
  cowlMesh.castShadow = true;
  bodyGroup.add(cowlMesh);

  // Tapered forward nose cowling & panoramic optic sensor visor
  const noseMesh = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.05, 6), hullWhiteMat);
  noseMesh.rotation.x = -Math.PI * 0.5;
  noseMesh.scale.set(1.05, 1.0, 0.42);
  noseMesh.position.set(0, 0.06, -1.32);
  bodyGroup.add(noseMesh);

  const visorMesh = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 12), visorMat);
  visorMesh.scale.set(1.25, 0.46, 0.88);
  visorMesh.position.set(0, 0.1, -1.06);
  bodyGroup.add(visorMesh);

  // Glowing front telemetry eye-strip & dorsal spine bar
  const eyeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.08), glowMat);
  eyeStrip.position.set(0, 0.12, -1.44);
  bodyGroup.add(eyeStrip);

  const spineBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 1.55), glowMat);
  spineBar.position.set(0, 0.33, 0.05);
  bodyGroup.add(spineBar);

  // Twin swept vertical rear aero-stabilizer winglets
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.54, 0.78), hullWhiteMat);
    fin.position.set(side * 0.52, 0.3, 0.78);
    fin.rotation.z = side * -0.26;
    fin.rotation.x = -0.22;
    bodyGroup.add(fin);

    const finLed = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, 0.06), glowMat);
    finLed.position.set(side * 0.55, 0.32, 1.15);
    finLed.rotation.z = side * -0.26;
    bodyGroup.add(finLed);
  }

  // Four Quad-Ducted Tilting Rotor Arms (fold into Hydro-Sub pods underwater!)
  const rotorArmPivots: THREE.Group[] = [];
  const rotorBlades: THREE.Mesh[] = [];
  const hydroThrusterRings: THREE.Mesh[] = [];

  const armSpecs: Array<{ x: number; z: number; sx: number; sz: number }> = [
    { x: -0.62, z: -0.66, sx: -1, sz: -1 },
    { x: 0.62, z: -0.66, sx: 1, sz: -1 },
    { x: -0.66, z: 0.66, sx: -1, sz: 1 },
    { x: 0.66, z: 0.66, sx: 1, sz: 1 },
  ];

  const bladeMat = new THREE.MeshBasicMaterial({
    color: 0xe2f8ff,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });

  for (const spec of armSpecs) {
    const pivot = new THREE.Group();
    pivot.position.set(spec.x, 0.04, spec.z);
    bodyGroup.add(pivot);
    rotorArmPivots.push(pivot);

    // Swept carbon strut arm
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.2), carbonMat);
    strut.position.set(spec.sx * 0.48, 0.02, spec.sz * 0.24);
    strut.rotation.y = spec.sx * spec.sz * -0.45;
    pivot.add(strut);

    // Ducted shroud ring at arm tip
    const ductX = spec.sx * 0.96;
    const ductZ = spec.sz * 0.48;
    const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.085, 12, 26), hullWhiteMat);
    shroud.rotation.x = Math.PI * 0.5;
    shroud.position.set(ductX, 0.05, ductZ);
    pivot.add(shroud);

    // Luminous inner holo-ring inside each rotor duct
    const innerGlow = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.032, 8, 24), glowMat);
    innerGlow.rotation.x = Math.PI * 0.5;
    innerGlow.position.set(ductX, 0.05, ductZ);
    pivot.add(innerGlow);
    hydroThrusterRings.push(innerGlow);

    // Hub + spinning rotor disc
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 12), titaniumMat);
    hub.position.set(ductX, 0.05, ductZ);
    pivot.add(hub);

    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.025, 16), bladeMat);
    blade.position.set(ductX, 0.06, ductZ);
    pivot.add(blade);
    rotorBlades.push(blade);
  }

  // Downward Holographic Ink Emitter Lens + Projection Cone
  const emitterPod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.26, 16), titaniumMat);
  emitterPod.position.set(0, -0.26, 0.12);
  bodyGroup.add(emitterPod);

  const emitterLens = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), glowMat);
  emitterLens.position.set(0, -0.36, 0.12);
  bodyGroup.add(emitterLens);

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const beamCone = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.55, 20, 1, true), beamMat);
  beamCone.position.set(0, -1.62, 0.22);
  beamCone.rotation.x = 0.12;
  bodyGroup.add(beamCone);

  const morphPulseMat = new THREE.MeshBasicMaterial({
    color: 0x38f2ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const morphPulseRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.07, 10, 32), morphPulseMat);
  morphPulseRing.rotation.x = Math.PI * 0.5;
  bodyGroup.add(morphPulseRing);

  return {
    group,
    bodyGroup,
    rotorArmPivots,
    rotorBlades,
    hullWhiteMat,
    carbonMat,
    glowMat,
    beamCone,
    beamMat,
    hydroThrusterRings,
    morphPulseRing,
    morphPulseMat,
  };
}

export function updateDroneRig(
  rig: DroneRig,
  elapsed: number,
  speedNorm: number,
  roll: number,
  pitch: number,
  activeInkHex: number,
  isPainting: boolean,
  submergeMorph = 0,
  morphPulse = 0,
): void {
  const m = Math.max(0, Math.min(1, submergeMorph));
  const targetHex = m > 0.5 ? 0x38e8ff : activeInkHex;
  rig.glowMat.color.setHex(targetHex);
  rig.glowMat.emissive.setHex(targetHex);
  rig.glowMat.emissiveIntensity = isPainting ? 2.4 + Math.sin(elapsed * 12) * 0.35 : 1.15;

  // Dynamic drone flight tilt + lively micro-hover bob
  rig.bodyGroup.position.y = Math.sin(elapsed * 5.2) * 0.06;
  rig.bodyGroup.rotation.z = roll * 0.65;
  rig.bodyGroup.rotation.x = pitch * 0.55 - speedNorm * 0.16;

  // Spin all 4 ducted rotors fast & fold arms cleanly into rearward Hydro-Torpedo thrusters underwater!
  for (let i = 0; i < rig.rotorArmPivots.length; i++) {
    const pivot = rig.rotorArmPivots[i];
    const isLeft = i % 2 === 0;
    const isFront = i < 2;
    // Pitch ducts forward slightly when accelerating; rotate 78° vertical into rear hydro-jets when submerged!
    pivot.rotation.x = -speedNorm * 0.22 + m * (Math.PI * 0.44);
    pivot.rotation.y = (isLeft ? 1 : -1) * m * (isFront ? 0.42 : 0.25);
    rig.rotorBlades[i].rotation.y = elapsed * (28 + speedNorm * 22) * (isLeft ? 1 : -1);
  }

  // Holographic ink projector cone flares brightly when actively laying ink, dims when coasting over gaps
  rig.beamMat.color.setHex(activeInkHex);
  if (isPainting) {
    rig.beamCone.visible = true;
    const pulse = 0.88 + 0.16 * Math.sin(elapsed * 18);
    rig.beamCone.scale.set(pulse, 1.0, pulse);
    rig.beamMat.opacity = 0.26 + 0.1 * Math.sin(elapsed * 14);
  } else {
    rig.beamCone.visible = true;
    rig.beamCone.scale.set(0.32, 0.45, 0.32);
    rig.beamMat.opacity = 0.08;
  }

  if (morphPulse > 0.02) {
    rig.morphPulseRing.visible = true;
    const expand = 1.0 + (1.0 - morphPulse) * 1.4;
    rig.morphPulseRing.scale.setScalar(expand);
    rig.morphPulseMat.opacity = morphPulse * 0.72;
  } else {
    rig.morphPulseRing.visible = false;
  }
}

// ============================================================================
// NEXT-LEVEL VALKYRIE AERO-HOVERBOARD & ARTICULATED AERO-NOMAD RIDER RIG
// ============================================================================

export interface HoverboardLegRig {
  bootGroup: THREE.Group;
  thighGroup: THREE.Group;
  kneeJoint: THREE.Group;
  shinGroup: THREE.Group;
}

export interface HoverboardEdgeTrail {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  positions: Float32Array;
  history: Float32Array;
  sampleCount: number;
  initialized: boolean;
}

export interface HoverboardRig {
  group: THREE.Group;
  boardPivot: THREE.Group;
  riderGroup: THREE.Group;
  hipPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  hairTailPivot: THREE.Group;
  cloakPivot: THREE.Group;
  coatLeftPivot: THREE.Group;
  coatRightPivot: THREE.Group;
  sashPivot: THREE.Group;
  leftArm: THREE.Group;
  leftElbow: THREE.Group;
  rightArm: THREE.Group;
  rightElbow: THREE.Group;
  frontLeg: HoverboardLegRig;
  backLeg: HoverboardLegRig;
  scarfPrimaryMesh: THREE.Mesh;
  scarfPrimaryPositions: Float32Array;
  scarfSecondaryMesh: THREE.Mesh;
  scarfSecondaryPositions: Float32Array;
  scarfMat: THREE.ShaderMaterial;
  scarfPhase: number;
  scarfLastElapsed: number;
  scarfSmoothWind: number;
  scarfSmoothCarve: number;
  scarfSmoothLen: number;
  backRelicHalo: THREE.Group;
  backAeroVanes: THREE.Mesh[];
  deckPearlMat: THREE.MeshPhysicalMaterial;
  deckCarbonMat: THREE.MeshStandardMaterial;
  trimGlowMat: THREE.MeshStandardMaterial;
  statorRings: THREE.Mesh[];
  thrusterCones: THREE.Mesh[];
  thrusterMat: THREE.ShaderMaterial;
  hoverHaloMesh: THREE.Mesh;
  hoverHaloMat: THREE.ShaderMaterial;
  contactShadowMesh: THREE.Mesh;
  contactShadowMat: THREE.MeshBasicMaterial;
  hydroFins: THREE.Mesh[];
  morphPulseRing: THREE.Mesh;
  morphPulseMat: THREE.MeshBasicMaterial;
  leftTrailAnchor: THREE.Object3D;
  rightTrailAnchor: THREE.Object3D;
  trailsWorldGroup: THREE.Group;
  leftTrail: HoverboardEdgeTrail;
  rightTrail: HoverboardEdgeTrail;
}

const SCARF_SEGMENTS = 22;
const HOVER_TRAIL_SAMPLES = 28;

// Pre-allocated zero-GC math scratch objects for 60fps IK bone alignment & edge ribbon trails
const _hbUpY = new THREE.Vector3(0, 1, 0);
const _hbDir = new THREE.Vector3();
const _hbQuat = new THREE.Quaternion();
const _hbTipL = new THREE.Vector3();
const _hbTipR = new THREE.Vector3();
const _hbRight = new THREE.Vector3();
const _hbUp = new THREE.Vector3();
const _hbBack = new THREE.Vector3();

function createSwallowtailBoardGeometry(
  halfWidth: number,
  noseZ: number,
  tailZ: number,
  depth: number,
  bevelSize: number,
  bevelThickness: number,
): THREE.ExtrudeGeometry {
  // Sleek waisted Aero-Blade surf silhouette (+Y in 2D shape maps to -Z nose after rotation)
  const shape = new THREE.Shape();
  shape.moveTo(0, noseZ);
  shape.bezierCurveTo(
    halfWidth * 0.42,
    noseZ * 0.94,
    halfWidth * 1.05,
    noseZ * 0.44,
    halfWidth * 0.94,
    0.16,
  );
  // Subtle hourglass carving waist for agile visual proportion
  shape.bezierCurveTo(
    halfWidth * 0.84,
    -tailZ * 0.22,
    halfWidth * 0.96,
    -tailZ * 0.68,
    halfWidth * 0.72,
    -tailZ,
  );
  // Crisp deep swallowtail aero split
  shape.lineTo(halfWidth * 0.28, -tailZ * 0.72);
  shape.quadraticCurveTo(0, -tailZ * 0.64, -halfWidth * 0.28, -tailZ * 0.72);
  shape.lineTo(-halfWidth * 0.72, -tailZ);
  shape.bezierCurveTo(
    -halfWidth * 0.96,
    -tailZ * 0.68,
    -halfWidth * 0.84,
    -tailZ * 0.22,
    -halfWidth * 0.94,
    0.16,
  );
  shape.bezierCurveTo(
    -halfWidth * 1.05,
    noseZ * 0.44,
    -halfWidth * 0.42,
    noseZ * 0.94,
    0,
    noseZ,
  );

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 22,
  });
  geo.rotateX(-Math.PI * 0.5);

  // Progressive surfboard rocker curve: graceful upturned aero nose + subtle tail kick + gentle concave rail lift
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    let dy = 0;
    if (z < -0.52) {
      const t = (-0.52 - z) / Math.max(0.25, noseZ - 0.52);
      dy += t * t * 0.21;
    } else if (z > 0.64) {
      const t = (z - 0.64) / Math.max(0.25, tailZ - 0.64);
      dy += t * t * 0.11;
    }
    // Subtle surf deck edge concave (0.018m lift along outer rails)
    const railFrac = Math.min(1, Math.abs(x) / Math.max(0.1, halfWidth));
    dy += railFrac * railFrac * 0.018;
    pos.setY(i, y + dy);
  }
  geo.computeVertexNormals();
  return geo;
}

function createHoverboardEdgeTrail(sampleCount = HOVER_TRAIL_SAMPLES): HoverboardEdgeTrail {
  const vertexCount = sampleCount * 2;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const history = new Float32Array(sampleCount * 3);
  const indices: number[] = [];

  for (let i = 0; i < sampleCount; i++) {
    const u = i / (sampleCount - 1);
    uvs[i * 4] = u;
    uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = u;
    uvs[i * 4 + 3] = 1;
    if (i < sampleCount - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0x00e5ff) },
      uOpacity: { value: 0.42 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float headFade = smoothstep(0.0, 0.06, vUv.x);
        float tailFade = pow(max(0.0001, 1.0 - vUv.x), 1.65);
        float across = sin(vUv.y * 3.14159265);
        float core = pow(max(0.0001, across), 2.8);
        float veinA = 0.5 + 0.5 * sin(vUv.x * 24.0 - uTime * 15.0 + vUv.y * 6.28318);
        float veinB = 0.5 + 0.5 * sin(vUv.x * 11.0 - uTime * 8.5 - vUv.y * 9.42477);
        float energyPulse = 0.76 + 0.24 * (veinA * 0.65 + veinB * 0.35);
        float headFlash = exp(-vUv.x * 9.0) * 0.45;
        vec3 col = mix(uColor, vec3(1.18, 1.24, 1.28), clamp(core * 0.62 + headFlash, 0.0, 1.0)) * (1.05 + 0.25 * energyPulse);
        float a = headFade * tailFade * across * energyPulse * uOpacity;
        if (a <= 0.008) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;

  return {
    mesh,
    geometry,
    material,
    positions,
    history,
    sampleCount,
    initialized: false,
  };
}

/**
 * Generates a rich 1024x1024 woven terracotta-crimson Nomad tapestry albedo texture
 * featuring velvety multi-layered drapery shading, fine herringbone linen weave,
 * upper collar filigree, mid-cloak sacred constellation diamonds, and double-tiered
 * Journey-inspired antique gold geometric hem embroidery.
 */
function createNomadCloakTexture(): THREE.CanvasTexture {
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  // 1. Rich Journey sunset-vermilion -> deep velvety garnet cloth depth gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, S);
  baseGrad.addColorStop(0.0, '#e35138');
  baseGrad.addColorStop(0.28, '#c9342a');
  baseGrad.addColorStop(0.66, '#9c1f22');
  baseGrad.addColorStop(0.88, '#72141a');
  baseGrad.addColorStop(1.0, '#590d14');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, S, S);

  // 2. Sculptural velvety vertical drapery shading (painterly warm crest + cool garnet troughs)
  const folds = 6;
  for (let i = 0; i < folds; i++) {
    const x = (i / folds) * S;
    const w = S / folds;
    const foldGrad = ctx.createLinearGradient(x, 0, x + w, 0);
    foldGrad.addColorStop(0.0, 'rgba(34, 4, 9, 0.16)');
    foldGrad.addColorStop(0.36, 'rgba(255, 186, 138, 0.11)');
    foldGrad.addColorStop(0.68, 'rgba(62, 10, 14, 0.10)');
    foldGrad.addColorStop(1.0, 'rgba(34, 4, 9, 0.16)');
    ctx.fillStyle = foldGrad;
    ctx.fillRect(x, 0, w + 2, S);
  }

  // 3. Fine woven herringbone desert linen micro-grain
  ctx.strokeStyle = 'rgba(255, 228, 194, 0.045)';
  ctx.lineWidth = 1.2;
  for (let y = 0; y < S; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(S, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(40, 5, 10, 0.055)';
  for (let x = 0; x < S; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, S);
    ctx.stroke();
  }

  const goldBright = '#fae094';
  const goldWarm = '#d8a446';
  const goldDeep = '#9a6b20';
  const ivoryGlow = '#fff9e6';

  // 4. Delicate upper collar filigree rule & stitch beads (y = 14..42)
  ctx.fillStyle = goldWarm;
  ctx.fillRect(0, 16, S, 8);
  ctx.fillStyle = goldBright;
  ctx.fillRect(0, 28, S, 3);
  for (let x = 16; x < S; x += 32) {
    ctx.beginPath();
    ctx.arc(x, 38, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Subtle mid-cloak sacred rune constellation diamonds (y = 430..640)
  ctx.strokeStyle = 'rgba(246, 206, 122, 0.28)';
  ctx.lineWidth = 3.0;
  for (let tx = 0; tx < S; tx += 128) {
    const cx = tx + 64;
    const cy = 540;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 36);
    ctx.lineTo(cx + 24, cy);
    ctx.lineTo(cx, cy + 36);
    ctx.lineTo(cx - 24, cy);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 232, 168, 0.34)';
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Deep royal burgundy foundation band along lower hem (v = 0.72..1.0)
  ctx.fillStyle = 'rgba(54, 8, 12, 0.62)';
  ctx.fillRect(0, 742, S, 282);

  // Double gold architectural hem borders
  ctx.fillStyle = goldDeep;
  ctx.fillRect(0, 740, S, 6);
  ctx.fillStyle = goldWarm;
  ctx.fillRect(0, 748, S, 12);
  ctx.fillStyle = goldBright;
  ctx.fillRect(0, 766, S, 5);

  ctx.fillStyle = goldBright;
  ctx.fillRect(0, 976, S, 6);
  ctx.fillStyle = goldWarm;
  ctx.fillRect(0, 988, S, 18);
  ctx.fillStyle = goldDeep;
  ctx.fillRect(0, 1008, S, 10);

  // 7. Ornate Sacred Geometric Journey Hem Embroidery (stepped diamonds + sunburst runes + fretwork)
  const tileW = 128;
  for (let tx = 0; tx < S; tx += tileW) {
    const cx = tx + tileW * 0.5;
    const cy = 872;

    // Outer stepped sacred diamond
    ctx.strokeStyle = goldBright;
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 68);
    ctx.lineTo(cx + 48, cy);
    ctx.lineTo(cx, cy + 68);
    ctx.lineTo(cx - 48, cy);
    ctx.closePath();
    ctx.stroke();

    // Inner nested antique-gold diamond
    ctx.strokeStyle = goldWarm;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 40);
    ctx.lineTo(cx + 28, cy);
    ctx.lineTo(cx, cy + 40);
    ctx.lineTo(cx - 28, cy);
    ctx.closePath();
    ctx.stroke();

    // Radiant ivory-gold 4-point star core
    ctx.fillStyle = ivoryGlow;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 18);
    ctx.lineTo(cx + 6, cy - 6);
    ctx.lineTo(cx + 16, cy);
    ctx.lineTo(cx + 6, cy + 6);
    ctx.lineTo(cx, cy + 18);
    ctx.lineTo(cx - 6, cy + 6);
    ctx.lineTo(cx - 16, cy);
    ctx.lineTo(cx - 6, cy - 6);
    ctx.closePath();
    ctx.fill();

    // Interlocking twin chevron bridges between medallions
    ctx.strokeStyle = goldWarm;
    ctx.lineWidth = 5.0;
    ctx.beginPath();
    ctx.moveTo(tx, cy - 32);
    ctx.lineTo(tx + 18, cy);
    ctx.lineTo(tx, cy + 32);
    ctx.moveTo(tx + tileW, cy - 32);
    ctx.lineTo(tx + tileW - 18, cy);
    ctx.lineTo(tx + tileW, cy + 32);
    ctx.stroke();

    // Crisp antique-gold stitch beads along upper & lower embroidery tracks
    ctx.fillStyle = goldBright;
    for (const dx of [24, 64, 104]) {
      ctx.beginPath();
      ctx.arc(tx + dx, 790, 4.2, 0, Math.PI * 2);
      ctx.arc(tx + dx, 954, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false; // v = 0 -> collar/crown, v = 1 -> ornate gold hem embroidery
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a matching 512x512 woven linen & raised gold embroidery relief bump map.
 */
function createNomadClothBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#767676';
  ctx.fillRect(0, 0, 512, 512);

  // Fine woven herringbone cloth relief
  ctx.fillStyle = '#8d8d8d';
  for (let y = 0; y < 512; y += 4) {
    ctx.fillRect(0, y, 512, 1.5);
  }
  ctx.fillStyle = '#626262';
  for (let x = 0; x < 512; x += 4) {
    ctx.fillRect(x, 0, 1.5, 512);
  }

  // Raised gold collar & lower hem embroidery relief
  ctx.fillStyle = '#e6e6e6';
  ctx.fillRect(0, 8, 512, 5);
  ctx.fillRect(0, 372, 512, 9);
  ctx.fillRect(0, 490, 512, 12);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.5;
  for (let tx = 0; tx < 512; tx += 64) {
    const cx = tx + 32;
    const cy = 436;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 34);
    ctx.lineTo(cx + 24, cy);
    ctx.lineTo(cx, cy + 34);
    ctx.lineTo(cx - 24, cy);
    ctx.closePath();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a warm ivory woven desert-linen texture with subtle vertical tailoring pleats
 * and gold filigree trim for the Nomad's inner tunic & ceremonial tabards.
 */
function createNomadTunicTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#f7efe0');
  grad.addColorStop(0.55, '#eadbc2');
  grad.addColorStop(1.0, '#d8c3a0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft tailored vertical pleats
  for (let i = 0; i < 8; i++) {
    const x = (i / 8) * 512;
    const w = 512 / 8;
    const pg = ctx.createLinearGradient(x, 0, x + w, 0);
    pg.addColorStop(0.0, 'rgba(98, 72, 44, 0.12)');
    pg.addColorStop(0.45, 'rgba(255, 252, 244, 0.16)');
    pg.addColorStop(1.0, 'rgba(98, 72, 44, 0.12)');
    ctx.fillStyle = pg;
    ctx.fillRect(x, 0, w + 1, 512);
  }

  // Fine parchment weave lines
  ctx.strokeStyle = 'rgba(130, 102, 68, 0.06)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 512; y += 5) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Gold embroidered lower edge border
  ctx.fillStyle = '#d49f42';
  ctx.fillRect(0, 466, 512, 8);
  ctx.fillStyle = '#f6da8a';
  ctx.fillRect(0, 480, 512, 4);
  ctx.fillStyle = '#c89236';
  ctx.fillRect(0, 492, 512, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Computes a point along the sculpted overarching Journey Nomad hood surface.
 * Shared by the outer sculpted cloth shell, inner velvet liner, and thickened 3D front rim.
 */
function sampleNomadHoodPoint(u: number, v: number, radialOffset = 0): [number, number, number] {
  const angle = (u - 0.5) * Math.PI * 1.94;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const topMask = Math.max(0, cosA);
  const botMask = Math.max(0, -cosA);
  const cheekMask = Math.pow(Math.abs(sinA), 1.6);

  // Sleek, iconic Journey pointed-cowl hood silhouette (graceful forward sweep, zero miter ballooning!)
  const baseRadius = 0.042 + Math.pow(v, 0.58) * 0.132 + radialOffset;
  const pleat =
    (Math.sin(angle * 4.0) * 0.0048 + Math.cos(angle * 7.0 + v * 3.0) * 0.0024) *
    v *
    (1.0 - topMask * 0.48);
  const browArch = Math.pow(topMask, 2.0) * 0.046 * Math.pow(v, 0.72);
  const cowlFlare = botMask * 0.044 * v * v;
  const cheekPinch = -cheekMask * 0.008 * Math.sin(v * Math.PI);

  const rx = (baseRadius + pleat + cowlFlare + cheekPinch) * (0.90 + botMask * 0.18);
  const ry = baseRadius + browArch + cowlFlare * 1.15;

  const x = sinA * rx;
  const y = 0.022 + cosA * ry - botMask * 0.082 * v - (1 - v) * 0.014;
  const frontReach = -0.142 - Math.pow(topMask, 1.7) * 0.072 + botMask * 0.032;
  const rearCrown = 0.192;
  const z =
    rearCrown * (1 - v) +
    frontReach * Math.pow(v, 0.86) +
    Math.sin(v * Math.PI) * 0.028 +
    radialOffset * (v > 0.85 ? -0.35 : 0.25);

  return [x, y, z];
}

/**
 * Sculpts a high-resolution overarching Journey-style pointed Nomad hood (44x26)
 * with graceful gothic brow peak, sculpted cheek pleats, and rolled front edge cuff.
 */
function createNomadHoodGeometry(): THREE.BufferGeometry {
  const segU = 44;
  const segV = 26;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const lipCurl = v > 0.92 ? -Math.pow((v - 0.92) / 0.08, 2) * 0.0075 : 0;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const [x, y, z] = sampleNomadHoodPoint(u, v, lipCurl);
      positions.push(x, y, z);
      uvs.push(u * 2.0, 0.14 + v * 0.86);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a refined 3D rolled antique-gold piping trim that traces the exact gothic
 * overhanging front rim of the Nomad hood.
 */
function createNomadHoodRimTube(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const count = 34;
  for (let i = 0; i <= count; i++) {
    const u = 0.06 + (i / count) * 0.88;
    const [x, y, z] = sampleNomadHoodPoint(u, 0.985, 0.0015);
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 44, 0.0068, 8, false);
}

/**
 * Sculpts an organic multi-fold draped cowl neck scarf wrapping around the throat
 * and bridging the hood cleanly into the shoulder mantle (replaces primitive torus).
 */
function createNomadCowlCollarGeometry(): THREE.BufferGeometry {
  const segU = 40;
  const segV = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = upper chin fold -> 1 = lower shoulder tuck
    const foldProfile = Math.sin(v * Math.PI);
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const phi = u * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      // Asymmetric layered scarf folds with soft diagonal drape ribs
      const rib1 = Math.sin(v * Math.PI * 3.0 + phi * 1.0) * 0.0085;
      const rib2 = Math.cos(phi * 5.0 - v * 2.4) * 0.0045;
      const baseR = 0.112 + v * 0.044 + foldProfile * 0.022 + rib1 + rib2;
      const frontDrop = Math.max(0, -cosP) * 0.032 * v;

      const x = sinP * baseR * 1.08;
      const z = cosP * baseR * 0.92 - Math.max(0, -cosP) * 0.015 * foldProfile;
      const y = -0.082 - v * 0.112 - frontDrop + Math.sin(phi * 3.0) * 0.006 * v;

      positions.push(x, y, z);
      uvs.push(u * 2.0, 0.12 + v * 0.45);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts a graceful high-res draped rear hood-fold (22x16) cascading smoothly downward
 * over the upper mantle like an authentic Journey cloth cowl rather than a stiff horn.
 */
function createNomadHoodTailGeometry(): THREE.BufferGeometry {
  const segU = 22;
  const segV = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const radius = 0.072 * Math.pow(1 - v, 1.08) + 0.006;
    const z = v * 0.165 + Math.sin(v * Math.PI) * 0.022;
    const yCenter = -0.095 * v - 0.135 * v * v;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const ang = u * Math.PI * 2;
      const pleat = 1.0 + Math.sin(ang * 3.0 + v * 2.0) * 0.07 * (1 - v * 0.4);
      const x = Math.cos(ang) * radius * 0.98 * pleat;
      const y = yCenter + Math.sin(ang) * radius * 0.66 * pleat;
      positions.push(x, y, z);
      uvs.push(u, 0.14 + v * 0.56);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts the high-resolution pleated Journey shoulder mantle / draped poncho capelet (56x20)
 * with deep organic cloth drapery folds, ceremonial pointed V-shawl drop on chest & back,
 * and sculpted rolled bottom hem contour.
 */
function sampleNomadMantlePoint(u: number, v: number): [number, number, number] {
  const phi = u * Math.PI * 2; // 0 = back (+Z), PI = front (-Z), +-PI/2 = shoulders (+-X)
  const sinP = Math.sin(phi);
  const cosP = Math.cos(phi);

  const shoulderFlare = 0.116 + Math.pow(v, 0.64) * 0.232;
  const pleatPrimary = Math.sin(phi * 6.0) * 0.017 * v * v;
  const pleatFine = Math.cos(phi * 12.0 + v * 1.4) * 0.0055 * v * v;
  const shoulderShelf = Math.pow(Math.abs(sinP), 2.2) * 0.022 * Math.sin(v * Math.PI);
  const rx = (shoulderFlare + pleatPrimary + pleatFine + shoulderShelf) * 1.10;
  const rz = (shoulderFlare + pleatPrimary + pleatFine) * 0.87;

  // Iconic ceremonial pointed V-shawl drop on chest & upper back, gracefully arched over arms
  const centerDip = Math.pow(Math.abs(cosP), 1.65) * 0.155;
  const armScallop = -Math.pow(Math.abs(sinP), 3.0) * 0.028;
  const dropLen = 0.255 + centerDip + armScallop;

  const x = sinP * rx;
  const z = cosP * rz;
  const y = 0.618 - Math.pow(v, 0.84) * dropLen + Math.sin(v * Math.PI) * 0.014;
  return [x, y, z];
}

function createNomadMantleGeometry(): THREE.BufferGeometry {
  const segU = 56;
  const segV = 20;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const [x, y, z] = sampleNomadMantlePoint(u, v);
      positions.push(x, y, z);
      uvs.push(u * 2.0, 0.06 + v * 0.92);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a continuous 3D antique-gold piping trim hugging the scalloped V-pointed
 * lower edge of the Nomad shoulder mantle so it catches crisp specular rim light.
 */
function createNomadMantleHemTrim(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const count = 48;
  for (let i = 0; i < count; i++) {
    const u = i / count;
    const [x, y, z] = sampleNomadMantlePoint(u, 0.995);
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  return new THREE.TubeGeometry(curve, 64, 0.0075, 6, true);
}

/**
 * Sculpts a high-resolution billowing Journey rear cloak cape (32x22) with deep organic
 * drapery flutes, arched wrap volume, and dramatic ceremonial swallowtail-chevron hem.
 */
function createNomadCapeGeometry(scaleLen = 1.0, scaleWidth = 1.0, aftOffset = 0): THREE.BufferGeometry {
  const segU = 32;
  const segV = 22;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const s = (u - 0.5) * 2.0; // -1..+1

      const halfWidth = (0.168 + Math.pow(v, 0.82) * 0.255) * scaleWidth;
      const x = s * halfWidth;

      // Ceremonial chevron point longer down the center spine + subtle scalloped wingtips
      const centerPoint = Math.pow(1.0 - Math.abs(s), 1.3) * 0.16;
      const edgeSweep = Math.pow(Math.abs(s), 3.0) * 0.035;
      const length = (0.66 + centerPoint + edgeSweep) * scaleLen;
      const y = -v * length;

      // Deep sculptural multi-frequency vertical drapery folds + natural gravity drape (billows aft via cloakPivot with speed)
      const archWrap = (1.0 - s * s) * (0.042 + v * 0.052);
      const pleats =
        Math.cos(s * Math.PI * 2.5) * 0.022 * Math.pow(v, 0.85) +
        Math.sin(s * Math.PI * 5.0) * 0.007 * v;
      const billowAft = v * v * 0.095 * scaleLen + aftOffset;
      const z = archWrap + pleats + billowAft;

      positions.push(x, y, z);
      uvs.push(u * 1.6, 0.05 + v * 0.93);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts high-res split lower-robe hip drapes (20x16) with organic desert cloth pleats
 * framing the hips cleanly while showcasing the wrapped 2-bone IK legs.
 */
function createNomadHipDrapeGeometry(side: -1 | 1): THREE.BufferGeometry {
  const segU = 20;
  const segV = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const wrapAng = (0.16 + u * 0.90) * Math.PI * 0.72;
      const pleat =
        Math.sin(u * Math.PI * 3.0) * 0.013 * v + Math.cos(u * Math.PI * 6.0) * 0.004 * v;
      const rad = 0.148 + v * 0.102 + pleat;
      const x = side * (0.02 + Math.sin(wrapAng) * rad);
      const z = -Math.cos(wrapAng) * rad * 0.84 + v * v * 0.105;
      const hemLen = 0.37 + u * 0.175 + Math.sin(u * Math.PI) * 0.025;
      const y = -v * hemLen;

      positions.push(x, y, z);
      uvs.push(u, 0.10 + v * 0.88);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      if (side === 1) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts a pleated, flared Nomad bell sleeve hanging gracefully along -Y (28x14)
 * with organic drapery folds, shoulder cap taper, and wide sculpted elbow flare.
 */
function createNomadBellSleeveGeometry(side: -1 | 1): THREE.BufferGeometry {
  const segU = 28;
  const segV = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = shoulder cap, 1 = flared embroidered bell cuff
    const baseR = 0.056 + Math.pow(v, 1.35) * 0.036;
    const y = -v * 0.262;
    const xShift = side * (0.008 + v * 0.018);

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const phi = u * Math.PI * 2;
      const fold = Math.sin(phi * 5.0 + v * 1.6) * 0.0065 * v;
      const r = baseR + fold;
      const x = xShift + Math.cos(phi) * r;
      const z = Math.sin(phi) * r * 0.94;
      // Graceful asymmetrical cuff dip on outer underside of bell sleeve
      const cuffDip = Math.max(0, Math.cos(phi) * side) * 0.022 * v * v;
      positions.push(x, y - cuffDip, z);
      uvs.push(u, 0.18 + v * 0.80);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts a multi-fold draped Nomad waist sash cummerbund with diagonal linen pleats.
 */
function createNomadWaistSashGeometry(): THREE.BufferGeometry {
  const segU = 36;
  const segV = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = upper belt -> 1 = lower hip edge
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const phi = u * Math.PI * 2;
      const pleat = Math.sin(v * Math.PI * 4.0 + phi * 1.0) * 0.0065;
      const r = 0.154 + v * 0.015 + Math.sin(v * Math.PI) * 0.008 + pleat;
      const x = Math.sin(phi) * r * 1.07;
      const z = Math.cos(phi) * r * 0.84;
      const y = 0.104 - v * 0.114;
      positions.push(x, y, z);
      uvs.push(u * 2.0, v * 0.85);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a continuous 3D helical cloth-wrap spiral ribbon (puttees / forearm wraps)
 * using TubeGeometry along a tapered helix.
 */
function createHelicalClothWrap(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  turns: number,
  tubeRadius: number,
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const steps = Math.max(24, Math.round(turns * 16));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * Math.PI * 2 * turns;
    const r = radiusTop * (1 - t) + radiusBottom * t;
    const y = height * 0.5 - t * height;
    pts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, steps, tubeRadius, 6, false);
}

/**
 * Sculpts a sleek curved Nomad desert boot upper + pointed upturned toe silhouette.
 */
function createNomadDesertBootGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Side profile of sleek Nomad boot along X (heel at -0.10, upturned desert toe at +0.165)
  shape.moveTo(-0.098, 0.0);
  shape.lineTo(0.115, 0.0);
  shape.quadraticCurveTo(0.162, 0.008, 0.172, 0.044); // upturned pointed desert toe
  shape.quadraticCurveTo(0.132, 0.068, 0.068, 0.088); // sleek arched instep
  shape.quadraticCurveTo(0.036, 0.118, 0.038, 0.155); // front ankle shaft
  shape.lineTo(-0.056, 0.158); // rear ankle collar
  shape.quadraticCurveTo(-0.078, 0.095, -0.098, 0.048); // heel counter
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.088,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 4,
    curveSegments: 12,
  });
  geo.translate(0, 0, -0.044);
  return geo;
}

/**
 * Sculpts a softly curved draped cloth tabard banner (front or rear) with gentle organic
 * vertical folds and tapered pointed hem (replaces flat rigid extruded slab).
 */
function createNomadTabardGeometry(zDir: -1 | 1): THREE.BufferGeometry {
  const segU = 14;
  const segV = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const s = (u - 0.5) * 2.0; // -1..+1
      // Graceful taper out toward mid-thigh then sharp ceremonial diamond point at bottom
      const widthCurve = v < 0.74 ? 0.068 + v * 0.032 : (1.0 - (v - 0.74) / 0.26) * 0.092;
      const x = s * widthCurve;
      const y = -v * 0.44;
      const arch = (1.0 - s * s) * 0.012 + Math.cos(s * Math.PI * 2.0) * 0.005 * v;
      const sway = v * v * 0.048;
      const z = zDir * (0.142 + sway + arch);
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      if (zDir === 1) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts a beveled antique-gold leaf-crest shoulder pauldron plate (`ExtrudeGeometry`).
 */
function createNomadPauldronGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.075);
  shape.quadraticCurveTo(0.062, 0.042, 0.072, -0.022);
  shape.quadraticCurveTo(0.044, -0.066, 0, -0.092);
  shape.quadraticCurveTo(-0.044, -0.066, -0.072, -0.022);
  shape.quadraticCurveTo(-0.062, 0.042, 0, 0.075);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.006,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.center();
  return geo;
}

function createScarfRibbonGeometry(segments: number): {
  geometry: THREE.BufferGeometry;
  positions: Float32Array;
} {
  const vertCount = (segments + 1) * 2;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    uvs[i * 4] = t;
    uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = t;
    uvs[i * 4 + 3] = 1;
    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return { geometry, positions };
}

export function createHoverboardRig(): HoverboardRig {
  const group = new THREE.Group();
  const boardPivot = new THREE.Group();
  group.add(boardPivot);

  // Studio-grade PBR Hoverboard Palette
  const deckCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x243652,
    emissive: 0x0b1628,
    emissiveIntensity: 0.24,
    roughness: 0.28,
    metalness: 0.52,
  });
  const deckPearlMat = new THREE.MeshPhysicalMaterial({
    color: 0xf6f9ff,
    roughness: 0.22,
    metalness: 0.18,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });
  const deckTitaniumMat = new THREE.MeshStandardMaterial({
    color: 0x627896,
    emissive: 0x132036,
    emissiveIntensity: 0.18,
    roughness: 0.26,
    metalness: 0.72,
  });
  const warmGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf2cb78,
    emissive: 0x4f350a,
    emissiveIntensity: 0.28,
    roughness: 0.24,
    metalness: 0.72,
  });
  const gripPadMat = new THREE.MeshStandardMaterial({
    color: 0x25354f,
    roughness: 0.78,
    metalness: 0.1,
  });
  const trimGlowMat = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 2.15,
    roughness: 0.16,
    metalness: 0.14,
  });

  // --- Faceless Cloaked Nomad (Journey-Style Ethereal Minimalism) Studio PBR Material Suite ---
  const nomadCloakTex = createNomadCloakTexture();
  const nomadClothBump = createNomadClothBumpTexture();
  const nomadTunicTex = createNomadTunicTexture();

  const nomadCloakMat = new THREE.MeshPhysicalMaterial({
    map: nomadCloakTex,
    bumpMap: nomadClothBump,
    bumpScale: 0.022,
    emissive: 0x300a0c,
    emissiveIntensity: 0.24,
    roughness: 0.80,
    metalness: 0.04,
    sheen: 0.82,
    sheenRoughness: 0.52,
    sheenColor: new THREE.Color(0xffb686),
    side: THREE.DoubleSide,
  });
  const nomadUnderCloakMat = new THREE.MeshPhysicalMaterial({
    color: 0x6a151b,
    bumpMap: nomadClothBump,
    bumpScale: 0.016,
    emissive: 0x220609,
    emissiveIntensity: 0.18,
    roughness: 0.86,
    metalness: 0.04,
    sheen: 0.60,
    sheenRoughness: 0.60,
    sheenColor: new THREE.Color(0xd97358),
    side: THREE.DoubleSide,
  });
  const nomadHoodMat = new THREE.MeshPhysicalMaterial({
    map: nomadCloakTex,
    bumpMap: nomadClothBump,
    bumpScale: 0.018,
    emissive: 0x380c0f,
    emissiveIntensity: 0.26,
    roughness: 0.78,
    metalness: 0.05,
    sheen: 0.86,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color(0xffbe8e),
    side: THREE.DoubleSide,
  });
  const nomadInnerTunicMat = new THREE.MeshPhysicalMaterial({
    map: nomadTunicTex,
    bumpMap: nomadClothBump,
    bumpScale: 0.012,
    emissive: 0x2b2014,
    emissiveIntensity: 0.16,
    roughness: 0.82,
    metalness: 0.03,
    sheen: 0.45,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xfff5e0),
    side: THREE.DoubleSide,
  });
  const nomadWrapMat = new THREE.MeshStandardMaterial({
    color: 0xdfcfb6,
    bumpMap: nomadClothBump,
    bumpScale: 0.010,
    roughness: 0.85,
    metalness: 0.02,
  });
  const nomadLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x3b2319,
    emissive: 0x120906,
    emissiveIntensity: 0.14,
    roughness: 0.56,
    metalness: 0.12,
  });
  const nomadShadowVoidMat = new THREE.MeshStandardMaterial({
    color: 0x040409,
    roughness: 0.97,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const nomadEyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfffef2,
    emissive: 0xfff0b8,
    emissiveIntensity: 3.1,
    roughness: 0.08,
    metalness: 0.0,
  });
  const nomadEyeHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffe49c,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const nomadObsidianLegMat = new THREE.MeshStandardMaterial({
    color: 0x1a1925,
    emissive: 0x090812,
    emissiveIntensity: 0.20,
    roughness: 0.76,
    metalness: 0.14,
  });
  const nomadGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1cd74,
    emissive: 0x623d0a,
    emissiveIntensity: 0.30,
    roughness: 0.22,
    metalness: 0.90,
    clearcoat: 0.38,
    clearcoatRoughness: 0.18,
  });
  const nomadRuneGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff4c8,
    emissive: 0xffd570,
    emissiveIntensity: 2.35,
    roughness: 0.16,
    metalness: 0.25,
  });

  // --- 1. Sculpted Valkyrie Aero-Blade Hoverboard ---
  const mainHullGeo = createSwallowtailBoardGeometry(0.47, 1.62, 1.38, 0.068, 0.028, 0.024);
  const mainHull = new THREE.Mesh(mainHullGeo, deckCarbonMat);
  mainHull.position.y = 0.255;
  mainHull.castShadow = true;
  mainHull.receiveShadow = true;
  boardPivot.add(mainHull);

  // Recessed Satin Pearl Aero-Deck Inlay
  const deckInlayGeo = createSwallowtailBoardGeometry(0.36, 1.44, 1.16, 0.028, 0.015, 0.012);
  const deckInlay = new THREE.Mesh(deckInlayGeo, deckPearlMat);
  deckInlay.position.y = 0.312;
  deckInlay.castShadow = true;
  boardPivot.add(deckInlay);

  // Brushed Titanium Center Keel Spine + Warm Gold Nose Crest + Glowing Energy Vein
  const spineRail = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 1.78, 6, 10), deckTitaniumMat);
  spineRail.rotation.x = Math.PI * 0.5;
  spineRail.scale.set(1.25, 1.0, 0.42);
  spineRail.position.set(0, 0.352, -0.06);
  boardPivot.add(spineRail);

  const noseFin = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.42, 4), warmGoldMat);
  noseFin.rotation.x = -Math.PI * 0.5 + 0.16;
  noseFin.scale.set(0.5, 1, 0.28);
  noseFin.position.set(0, 0.46, -1.36);
  boardPivot.add(noseFin);

  const spineGlow = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 1.62, 4, 8), trimGlowMat);
  spineGlow.rotation.x = Math.PI * 0.5;
  spineGlow.position.set(0, 0.364, -0.08);
  boardPivot.add(spineGlow);

  // Continuous Curved Luminous Edge Light-Pipes + Rear Swept Aero Stabilizer Winglets
  for (const side of [-1, 1]) {
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.035, 0.49, -1.61),
      new THREE.Vector3(side * 0.31, 0.37, -1.06),
      new THREE.Vector3(side * 0.48, 0.305, -0.18),
      new THREE.Vector3(side * 0.43, 0.305, 0.52),
      new THREE.Vector3(side * 0.38, 0.365, 1.36),
    ]);
    const railTube = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 28, 0.018, 8, false), trimGlowMat);
    boardPivot.add(railTube);

    // Sculpted rear upturned swallowtail stabilizer winglet
    const wingletCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.37, 0.33, 0.86),
      new THREE.Vector3(side * 0.45, 0.39, 1.18),
      new THREE.Vector3(side * 0.49, 0.46, 1.42),
    ]);
    const winglet = new THREE.Mesh(
      new THREE.TubeGeometry(wingletCurve, 10, 0.022, 6, false),
      deckTitaniumMat,
    );
    winglet.scale.set(0.65, 1.3, 1.0);
    boardPivot.add(winglet);
  }

  // Sculpted matte footpad traction plates + recessed magnetic binding rings (shoulder-width surf stance)
  for (const pad of [
    { x: -0.05, z: -0.24, yaw: 0.92 },
    { x: 0.05, z: 0.25, yaw: 0.62 },
  ]) {
    const padMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.022, 16), gripPadMat);
    padMesh.scale.set(0.84, 1, 1.32);
    padMesh.position.set(pad.x, 0.352, pad.z);
    padMesh.rotation.y = pad.yaw;
    boardPivot.add(padMesh);

    const lockRing = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.011, 8, 20), trimGlowMat);
    lockRing.rotation.x = Math.PI * 0.5;
    lockRing.position.set(pad.x, 0.364, pad.z);
    boardPivot.add(lockRing);
  }

  // Sculpted Under-Deck Antigrav Repulsor Turbines + Spinning Glowing Stator Rings
  const turbineProfile = [
    new THREE.Vector2(0.15, 0.0),
    new THREE.Vector2(0.24, 0.014),
    new THREE.Vector2(0.27, 0.062),
    new THREE.Vector2(0.21, 0.082),
    new THREE.Vector2(0.15, 0.044),
  ];
  const turbineShroudGeo = new THREE.LatheGeometry(turbineProfile, 20);
  const statorRings: THREE.Mesh[] = [];
  for (const zPos of [-0.66, 0.62]) {
    const shroud = new THREE.Mesh(turbineShroudGeo, deckTitaniumMat);
    shroud.position.set(0, 0.175, zPos);
    boardPivot.add(shroud);

    const stator = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.014, 6, 16), trimGlowMat);
    stator.rotation.x = Math.PI * 0.5;
    stator.position.set(0, 0.19, zPos);
    boardPivot.add(stator);
    statorRings.push(stator);
  }

  // Shader-Driven Soft Volumetric Under-Board Repulsor Halo (replaces flat solid circle!)
  const hoverHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0x00e5ff) },
      uTime: { value: 0 },
      uOpacity: { value: 0.42 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float softFill = exp(-r * r * 3.8) * 0.45;
        float ring1 = exp(-pow((r - 0.62) / 0.11, 2.0)) * 0.72;
        float ring2 = exp(-pow((r - (0.36 + 0.08 * sin(uTime * 5.0))) / 0.09, 2.0)) * 0.55;
        float edgeFade = smoothstep(1.0, 0.72, r);
        float intensity = (softFill + ring1 + ring2) * edgeFade;
        vec3 col = mix(uColor, vec3(0.95, 1.0, 1.0), ring1 * 0.45);
        gl_FragColor = vec4(col, intensity * uOpacity);
      }
    `,
  });
  const hoverHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 3.2), hoverHaloMat);
  hoverHaloMesh.rotation.x = -Math.PI * 0.5;
  hoverHaloMesh.position.set(0, 0.055, 0.02);
  boardPivot.add(hoverHaloMesh);

  const contactShadowMat = new THREE.MeshBasicMaterial({
    color: 0x050a18,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const contactShadowMesh = new THREE.Mesh(new THREE.CircleGeometry(0.66, 24), contactShadowMat);
  contactShadowMesh.rotation.x = -Math.PI * 0.5;
  contactShadowMesh.scale.set(0.84, 1.95, 1);
  contactShadowMesh.position.set(0, 0.028, 0.04);
  boardPivot.add(contactShadowMesh);

  // Twin Sculpted Titanium Vector-Thrust Nacelles + Volumetric Shader Plasma Plumes
  const thrusterCones: THREE.Mesh[] = [];
  const thrusterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0x00f2ff) },
      uTime: { value: 0 },
      uIntensity: { value: 0.7 },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float tailT = 1.0 - uv.y;
        float pulse = 1.0 + sin(tailT * 18.0 - uTime * 42.0) * 0.08 * tailT * clamp(uIntensity, 0.2, 1.6);
        pos.xy *= pulse;
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        // vUv.y: 1.0 near nozzle base -> 0.0 at cone tip
        float t = 1.0 - vUv.y;
        float throat = smoothstep(0.0, 0.08, t);
        float tipFade = pow(max(0.0001, 1.0 - t), 1.48);

        float fresnel = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float softBody = pow(max(0.0, fresnel), 1.25);
        float hotCore = pow(max(0.0, fresnel), 2.55);

        // Dual-octave supersonic plasma noise + standing Mach shock diamonds
        float n1 = vNoise(vec2(vUv.x * 7.0 + uTime * 2.2, t * 8.5 - uTime * 19.0));
        float n2 = vNoise(vec2(vUv.x * 14.0 - uTime * 3.4, t * 16.0 - uTime * 32.0));
        float plasma = n1 * 0.62 + n2 * 0.38;

        float diamondWave = pow(max(0.0, sin(t * 25.1327 - uTime * 10.0)), 6.0);
        float machDiamonds = diamondWave * exp(-t * 2.6) * smoothstep(0.04, 0.14, t) * (0.45 + 0.55 * hotCore);

        float throatFlash = exp(-t * 11.5) * 0.85;
        float tailErode = smoothstep(0.18 * t, 0.18 * t + 0.55, plasma + (1.0 - t) * 0.65);

        vec3 deepHalo = uColor * 0.68;
        vec3 outerTone = mix(deepHalo, uColor * 1.22, clamp(softBody * 0.72 + plasma * 0.35, 0.0, 1.0));
        float coreBlend = clamp(hotCore * (1.0 - t * 0.48) * 0.78 + machDiamonds * 0.92 + throatFlash, 0.0, 1.0);
        vec3 col = mix(outerTone, vec3(1.22, 1.30, 1.36), coreBlend);
        col *= 1.0 + clamp(uIntensity, 0.0, 2.0) * 0.32 * coreBlend;

        float alpha = throat * tipFade * tailErode * (softBody * 0.84 + machDiamonds * 0.55) * uIntensity;
        alpha = clamp(alpha, 0.0, 0.98);
        if (alpha <= 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const nozzleProfile = [
    new THREE.Vector2(0.062, 0.0),
    new THREE.Vector2(0.092, 0.05),
    new THREE.Vector2(0.106, 0.24),
    new THREE.Vector2(0.082, 0.34),
  ];
  const nozzleGeo = new THREE.LatheGeometry(nozzleProfile, 16);
  const plumeGeo = new THREE.ConeGeometry(0.125, 1.46, 16, 7, true);
  // Shift cone so base (y = +0.73) sits at origin and tip extends along -Y -> after rotateX(-PI/2) extends along +Z!
  plumeGeo.translate(0, -0.73, 0);
  plumeGeo.rotateX(-Math.PI * 0.5);

  for (const side of [-1, 1]) {
    const nozzle = new THREE.Mesh(nozzleGeo, deckTitaniumMat);
    nozzle.rotation.x = Math.PI * 0.5;
    nozzle.position.set(side * 0.23, 0.305, 1.02);
    boardPivot.add(nozzle);

    const nozzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.01, 6, 14), warmGoldMat);
    nozzleRing.position.set(side * 0.23, 0.305, 1.32);
    boardPivot.add(nozzleRing);

    const plume = new THREE.Mesh(plumeGeo, thrusterMat);
    plume.position.set(side * 0.23, 0.305, 1.33);
    boardPivot.add(plume);
    thrusterCones.push(plume);
  }

  // Twin Tail-Edge Anchors for World-Space Carve Light Ribbons
  const leftTrailAnchor = new THREE.Object3D();
  leftTrailAnchor.position.set(-0.46, 0.37, 1.36);
  boardPivot.add(leftTrailAnchor);

  const rightTrailAnchor = new THREE.Object3D();
  rightTrailAnchor.position.set(0.46, 0.37, 1.36);
  boardPivot.add(rightTrailAnchor);

  const trailsWorldGroup = new THREE.Group();
  const leftTrail = createHoverboardEdgeTrail();
  const rightTrail = createHoverboardEdgeTrail();
  trailsWorldGroup.add(leftTrail.mesh, rightTrail.mesh);

  // Swept Airfoil Underwater Hydro-Wings
  const hydroFins: THREE.Mesh[] = [];
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0.24);
  finShape.quadraticCurveTo(0.48, 0.15, 0.78, -0.2);
  finShape.lineTo(0.66, -0.36);
  finShape.quadraticCurveTo(0.3, -0.18, 0, -0.22);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  finGeo.rotateX(-Math.PI * 0.5);
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(finGeo, deckPearlMat);
    fin.position.set(side * 0.34, 0.27, 0.24);
    fin.scale.set(side * 0.04, 1, 1);
    boardPivot.add(fin);
    hydroFins.push(fin);
  }

  // --- 2. Sculpted Faceless Cloaked Nomad (Journey-Style Ethereal Hero Rig) ---
  const riderGroup = new THREE.Group();
  riderGroup.position.set(0, 0.355, 0.0);
  boardPivot.add(riderGroup);

  const sharedBootGeo = createNomadDesertBootGeometry();
  const sharedShinWrapGeo = createHelicalClothWrap(0.060, 0.050, 0.22, 4.2, 0.0076);
  const sharedArmWrapGeo = createHelicalClothWrap(0.039, 0.034, 0.125, 3.2, 0.0056);
  const sharedPauldronGeo = createNomadPauldronGeometry();

  // Anatomically tapered sculpted thigh & shin LatheGeometries (replaces plain uniform capsules!)
  const thighLathePts = [
    new THREE.Vector2(0.056, -RIDER_THIGH_LEN * 0.48),
    new THREE.Vector2(0.066, -RIDER_THIGH_LEN * 0.20),
    new THREE.Vector2(0.080, RIDER_THIGH_LEN * 0.18),
    new THREE.Vector2(0.086, RIDER_THIGH_LEN * 0.44),
    new THREE.Vector2(0.062, RIDER_THIGH_LEN * 0.50),
  ];
  const sharedThighGeo = new THREE.LatheGeometry(thighLathePts, 18);

  const shinLathePts = [
    new THREE.Vector2(0.046, -RIDER_SHIN_LEN * 0.48),
    new THREE.Vector2(0.054, -RIDER_SHIN_LEN * 0.18),
    new THREE.Vector2(0.064, RIDER_SHIN_LEN * 0.16),
    new THREE.Vector2(0.060, RIDER_SHIN_LEN * 0.42),
    new THREE.Vector2(0.050, RIDER_SHIN_LEN * 0.50),
  ];
  const sharedShinGeo = new THREE.LatheGeometry(shinLathePts, 18);

  const buildIKLegRig = (isFront: boolean): HoverboardLegRig => {
    // 1. Sculpted Upturned Nomad Desert Boot (anchored flush on Valkyrie deck footpad!)
    const bootGroup = new THREE.Group();
    const footYaw = isFront ? 0.92 : 0.62;

    const bootHull = new THREE.Mesh(sharedBootGeo, nomadObsidianLegMat);
    bootHull.rotation.y = footYaw;
    bootHull.position.set(0, 0.018, 0);
    bootHull.castShadow = true;
    bootHull.receiveShadow = true;
    bootGroup.add(bootHull);

    // Sculpted dark leather sole tread & antique-gold instep buckle clasp
    const bootSolePlate = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.022, 0.110), nomadLeatherMat);
    bootSolePlate.rotation.y = footYaw;
    bootSolePlate.position.set(Math.cos(footYaw) * 0.018, 0.014, -Math.sin(footYaw) * 0.018);
    bootGroup.add(bootSolePlate);

    const instepClasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.020, 0), nomadGoldMat);
    instepClasp.rotation.y = footYaw;
    instepClasp.scale.set(0.85, 0.55, 1.15);
    instepClasp.position.set(Math.cos(footYaw) * 0.072, 0.095, -Math.sin(footYaw) * 0.072);
    bootGroup.add(instepClasp);

    // Subtle luminous Valkyrie hover-anchor ring around boot sole
    const soleGlow = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.0095, 6, 20), trimGlowMat);
    soleGlow.rotation.x = Math.PI * 0.5;
    soleGlow.rotation.z = -footYaw;
    soleGlow.scale.set(1.36, 0.74, 1.0);
    soleGlow.position.set(0, 0.034, 0);
    bootGroup.add(soleGlow);

    // Flared folded linen boot cuff & ornate antique-gold ankle clasp
    const cuffProfile = [
      new THREE.Vector2(0.068, 0.0),
      new THREE.Vector2(0.078, 0.052),
      new THREE.Vector2(0.088, 0.095),
      new THREE.Vector2(0.074, 0.105),
    ];
    const bootCuff = new THREE.Mesh(new THREE.LatheGeometry(cuffProfile, 16), nomadWrapMat);
    bootCuff.position.set(0, 0.098, 0.002);
    bootGroup.add(bootCuff);

    const ankleRing = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.0105, 8, 18), nomadGoldMat);
    ankleRing.rotation.x = Math.PI * 0.5 + 0.10;
    ankleRing.position.set(0, 0.175, 0.004);
    bootGroup.add(ankleRing);
    riderGroup.add(bootGroup);

    // 2. Anatomically Tapered Sculpted Obsidian Thigh (oriented hip -> knee every frame via 2-bone IK)
    const thighGroup = new THREE.Group();
    const thighMesh = new THREE.Mesh(sharedThighGeo, nomadObsidianLegMat);
    thighMesh.scale.set(0.95, 1.0, 1.04);
    thighMesh.castShadow = true;
    thighGroup.add(thighMesh);

    const thighBand = new THREE.Mesh(new THREE.TorusGeometry(0.077, 0.0095, 8, 18), nomadGoldMat);
    thighBand.rotation.x = Math.PI * 0.5 + 0.08;
    thighBand.position.y = isFront ? 0.032 : -0.018;
    thighGroup.add(thighBand);
    riderGroup.add(thighGroup);

    // 3. Sculpted Articulated Knee Joint + Beveled Antique-Gold Nomad Knee Greave Shield
    const kneeJoint = new THREE.Group();
    kneeJoint.rotation.y = isFront ? -0.32 : -0.46;
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), nomadObsidianLegMat);
    kneeCap.scale.set(0.92, 1.04, 1.08);
    kneeJoint.add(kneeCap);

    const kneeShield = new THREE.Mesh(sharedPauldronGeo, nomadGoldMat);
    kneeShield.scale.set(0.68, 0.72, 0.75);
    kneeShield.position.set(0, 0.008, -0.062);
    kneeShield.rotation.x = 0.16;
    kneeJoint.add(kneeShield);

    const kneeRune = new THREE.Mesh(new THREE.OctahedronGeometry(0.012, 0), nomadRuneGlowMat);
    kneeRune.position.set(0, 0.008, -0.074);
    kneeRune.scale.set(0.8, 1.2, 0.4);
    kneeJoint.add(kneeRune);
    riderGroup.add(kneeJoint);

    // 4. Anatomically Tapered Calf with Continuous 3D Helical Desert Puttee Bindings
    const shinGroup = new THREE.Group();
    const shinMesh = new THREE.Mesh(sharedShinGeo, nomadObsidianLegMat);
    shinMesh.castShadow = true;
    shinGroup.add(shinMesh);

    const shinSpiralWrap = new THREE.Mesh(sharedShinWrapGeo, nomadWrapMat);
    shinGroup.add(shinSpiralWrap);

    // Front brushed-gold shin greave strip
    const shinCrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.16, 4, 8), nomadGoldMat);
    shinCrest.position.set(0, 0.01, -0.056);
    shinCrest.scale.set(1.2, 1.0, 0.45);
    shinGroup.add(shinCrest);
    riderGroup.add(shinGroup);

    return { bootGroup, thighGroup, kneeJoint, shinGroup };
  };

  const frontLeg = buildIKLegRig(true);
  const backLeg = buildIKLegRig(false);

  // Articulated Hip & Pelvis Pivot + Sculpted Pleated Waist Sash & Sacred Gold Belt Clasp
  const hipPivot = new THREE.Group();
  hipPivot.position.set(0, 0.84, 0.0);
  riderGroup.add(hipPivot);

  const pelvisMesh = new THREE.Mesh(new THREE.SphereGeometry(0.152, 18, 14), nomadObsidianLegMat);
  pelvisMesh.scale.set(1.04, 0.82, 0.84);
  pelvisMesh.position.y = -0.02;
  hipPivot.add(pelvisMesh);

  // Sculpted multi-fold draped ivory waist cummerbund sash
  const waistSash = new THREE.Mesh(createNomadWaistSashGeometry(), nomadInnerTunicMat);
  waistSash.castShadow = true;
  hipPivot.add(waistSash);

  const beltLeather = new THREE.Mesh(new THREE.CylinderGeometry(0.164, 0.168, 0.032, 24), nomadLeatherMat);
  beltLeather.scale.set(1.06, 1.0, 0.85);
  beltLeather.position.y = 0.048;
  hipPivot.add(beltLeather);

  const beltGoldUpper = new THREE.Mesh(new THREE.TorusGeometry(0.160, 0.010, 8, 28), nomadGoldMat);
  beltGoldUpper.rotation.x = Math.PI * 0.5;
  beltGoldUpper.scale.set(1.07, 0.85, 1);
  beltGoldUpper.position.y = 0.098;
  hipPivot.add(beltGoldUpper);

  const beltGoldLower = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.0085, 8, 28), nomadGoldMat);
  beltGoldLower.rotation.x = Math.PI * 0.5;
  beltGoldLower.scale.set(1.07, 0.85, 1);
  beltGoldLower.position.y = 0.004;
  hipPivot.add(beltGoldLower);

  // Glowing sacred stepped diamond buckle at front & rear waist
  for (const zSign of [-1, 1]) {
    const claspFrame = new THREE.Mesh(new THREE.OctahedronGeometry(0.040, 0), nomadGoldMat);
    claspFrame.position.set(0, 0.052, zSign * 0.146);
    claspFrame.scale.set(1.15, 1.32, 0.42);
    hipPivot.add(claspFrame);

    const claspCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.020, 0), nomadRuneGlowMat);
    claspCore.position.set(0, 0.052, zSign * 0.160);
    claspCore.scale.set(1.0, 1.25, 0.32);
    hipPivot.add(claspCore);
  }

  // Ornate twin gold hip medallions + knotted crimson-gold hip tassels
  for (const side of [-1, 1]) {
    const hipMedallion = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.030, 0.014, 16), nomadGoldMat);
    hipMedallion.position.set(side * 0.172, 0.048, 0);
    hipMedallion.rotation.z = Math.PI * 0.5;
    hipPivot.add(hipMedallion);

    const hipGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.014, 0), nomadRuneGlowMat);
    hipGem.position.set(side * 0.181, 0.048, 0);
    hipPivot.add(hipGem);

    const tasselCord = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.174, 0.032, 0.015),
      new THREE.Vector3(side * 0.194, -0.065, 0.032),
      new THREE.Vector3(side * 0.205, -0.175, 0.052),
    ]);
    const cordMesh = new THREE.Mesh(new THREE.TubeGeometry(tasselCord, 8, 0.0055, 6, false), nomadGoldMat);
    hipPivot.add(cordMesh);

    const hipTasselBell = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.042, 8), nomadGoldMat);
    hipTasselBell.position.set(side * 0.206, -0.192, 0.055);
    hipPivot.add(hipTasselBell);
  }

  // Flowing Sculpted Draped Ivory Front & Rear Ceremonial Tabard (`sashPivot`)
  const sashPivot = new THREE.Group();
  sashPivot.position.set(0, 0.02, 0.0);
  hipPivot.add(sashPivot);

  const frontTabard = new THREE.Mesh(createNomadTabardGeometry(-1), nomadInnerTunicMat);
  frontTabard.castShadow = true;
  sashPivot.add(frontTabard);

  const tabardRune = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), nomadGoldMat);
  tabardRune.position.set(0, -0.23, -0.172);
  tabardRune.scale.set(1.05, 1.45, 0.25);
  sashPivot.add(tabardRune);

  const tabardRuneGlow = new THREE.Mesh(new THREE.OctahedronGeometry(0.013, 0), nomadRuneGlowMat);
  tabardRuneGlow.position.set(0, -0.23, -0.180);
  tabardRuneGlow.scale.set(0.9, 1.32, 0.24);
  sashPivot.add(tabardRuneGlow);

  const rearTabard = new THREE.Mesh(createNomadTabardGeometry(1), nomadInnerTunicMat);
  sashPivot.add(rearTabard);

  // --- Articulated Upper Torso: Sculpted Ivory Tunic + Diagonal Bandolier + Royal Journey Mantle & Pauldrons ---
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.055, 0);
  hipPivot.add(torsoGroup);

  // Sculpted ivory woven desert inner tunic (smooth 28-segment tailored torso lathe)
  const innerTunicProfile = [
    new THREE.Vector2(0.138, 0.0),
    new THREE.Vector2(0.148, 0.14),
    new THREE.Vector2(0.184, 0.34),
    new THREE.Vector2(0.198, 0.47),
    new THREE.Vector2(0.152, 0.56),
    new THREE.Vector2(0.095, 0.615),
  ];
  const innerTunic = new THREE.Mesh(new THREE.LatheGeometry(innerTunicProfile, 28), nomadInnerTunicMat);
  innerTunic.scale.set(1.04, 1.0, 0.77);
  innerTunic.castShadow = true;
  innerTunic.receiveShadow = true;
  torsoGroup.add(innerTunic);

  // Sculpted diagonal leather-and-gold nomad chest bandolier strap (hugs innerTunic cleanly)
  const bandolierCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.152, 0.515, -0.018),
    new THREE.Vector3(-0.072, 0.355, -0.128),
    new THREE.Vector3(0.068, 0.165, -0.114),
    new THREE.Vector3(0.142, 0.075, -0.008),
    new THREE.Vector3(0.078, 0.215, 0.116),
    new THREE.Vector3(-0.078, 0.425, 0.126),
  ], true);
  const bandolierMesh = new THREE.Mesh(
    new THREE.TubeGeometry(bandolierCurve, 32, 0.012, 6, true),
    nomadLeatherMat,
  );
  torsoGroup.add(bandolierMesh);

  // High-Res Sculpted Journey Draped Shoulder Mantle + 3D Rolled Gold Hem Trim
  const mantleMesh = new THREE.Mesh(createNomadMantleGeometry(), nomadCloakMat);
  mantleMesh.castShadow = true;
  mantleMesh.receiveShadow = true;
  torsoGroup.add(mantleMesh);

  const mantleTrim = new THREE.Mesh(createNomadMantleHemTrim(), nomadGoldMat);
  torsoGroup.add(mantleTrim);

  // Ornate Brushed-Gold Collar Torc & Layered Sun-Diamond Chest Brooch
  const collarTorc = new THREE.Mesh(new THREE.TorusGeometry(0.136, 0.015, 10, 28), nomadGoldMat);
  collarTorc.rotation.x = Math.PI * 0.5 + 0.14;
  collarTorc.position.set(0, 0.588, -0.012);
  torsoGroup.add(collarTorc);

  const chestBroochBack = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.056, 0.016, 8), nomadGoldMat);
  chestBroochBack.rotation.x = Math.PI * 0.5;
  chestBroochBack.position.set(0, 0.486, -0.172);
  torsoGroup.add(chestBroochBack);

  const chestBrooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), nomadGoldMat);
  chestBrooch.position.set(0, 0.486, -0.180);
  chestBrooch.scale.set(1.0, 1.38, 0.36);
  torsoGroup.add(chestBrooch);

  const chestBroochRune = new THREE.Mesh(new THREE.OctahedronGeometry(0.023, 0), nomadRuneGlowMat);
  chestBroochRune.position.set(0, 0.486, -0.194);
  chestBroochRune.scale.set(0.95, 1.30, 0.25);
  torsoGroup.add(chestBroochRune);

  // Heroic Celestial Back Cloak Clasp + Floating Rotating Relic Halo & Twin Swept Aero-Vanes
  // (High-impact focal silhouette from the 3rd-person chase camera!)
  const backClaspHalo = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.009, 10, 24), nomadGoldMat);
  backClaspHalo.position.set(0, 0.528, 0.176);
  torsoGroup.add(backClaspHalo);

  const backClasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), nomadGoldMat);
  backClasp.position.set(0, 0.528, 0.180);
  backClasp.scale.set(1.15, 1.42, 0.38);
  torsoGroup.add(backClasp);

  const backClaspCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), nomadRuneGlowMat);
  backClaspCore.position.set(0, 0.528, 0.198);
  backClaspCore.scale.set(1.0, 1.32, 0.25);
  torsoGroup.add(backClaspCore);

  // Floating Celestial Back Relic Halo Ring + 4 Cardinal Rune Studs
  const backRelicHalo = new THREE.Group();
  backRelicHalo.position.set(0, 0.585, 0.235);
  torsoGroup.add(backRelicHalo);

  const relicOuterRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.0085, 8, 32), nomadGoldMat);
  backRelicHalo.add(relicOuterRing);
  const relicInnerRing = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.0055, 8, 28), nomadRuneGlowMat);
  backRelicHalo.add(relicInnerRing);
  for (let q = 0; q < 4; q++) {
    const ang = (q * Math.PI) / 2;
    const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.017, 0), nomadGoldMat);
    stud.position.set(Math.cos(ang) * 0.148, Math.sin(ang) * 0.148, 0);
    stud.scale.set(0.85, 0.85, 0.55);
    backRelicHalo.add(stud);
  }

  // Twin Sculpted Swept Cyber-Nomad Aero Winglet Vanes behind the shoulders
  const vaneShape = new THREE.Shape();
  vaneShape.moveTo(0, 0);
  vaneShape.quadraticCurveTo(0.11, 0.09, 0.25, 0.15);
  vaneShape.lineTo(0.21, 0.04);
  vaneShape.quadraticCurveTo(0.09, -0.02, 0, -0.055);
  vaneShape.closePath();
  const vaneGeo = new THREE.ExtrudeGeometry(vaneShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  const backAeroVanes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const vane = new THREE.Mesh(vaneGeo, nomadGoldMat);
    vane.position.set(side * 0.085, 0.535, 0.185);
    vane.scale.set(side, 1, 1);
    vane.rotation.y = -side * 0.42;
    vane.rotation.x = -0.14;
    vane.castShadow = true;
    torsoGroup.add(vane);

    const vaneTrim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.018), nomadRuneGlowMat);
    vaneTrim.position.set(0.125, 0.075, 0.006);
    vaneTrim.rotation.z = 0.46;
    vane.add(vaneTrim);
    backAeroVanes.push(vane);
  }

  // Antique-gold nape clasp collar anchoring the twin flowing scarves cleanly without neck jitter
  const napeClasp = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.011, 8, 18), nomadGoldMat);
  napeClasp.position.set(0, 0.545, 0.142);
  napeClasp.rotation.x = 0.28;
  torsoGroup.add(napeClasp);

  // Sculpted Beveled Antique-Gold Shoulder Pauldrons & Twin Catenary Mantle Chains
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(sharedPauldronGeo, nomadGoldMat);
    pauldron.position.set(side * 0.222, 0.518, 0.004);
    pauldron.rotation.y = side * Math.PI * 0.5;
    pauldron.rotation.x = 0.08;
    pauldron.rotation.z = -side * 0.34;
    pauldron.scale.set(1.12, 1.18, 1.05);
    pauldron.castShadow = true;
    torsoGroup.add(pauldron);

    const pauldronRune = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), nomadRuneGlowMat);
    pauldronRune.position.set(side * 0.242, 0.522, 0.004);
    pauldronRune.scale.set(0.45, 1.42, 0.9);
    torsoGroup.add(pauldronRune);

    const claspChain = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.528, 0.180),
      new THREE.Vector3(side * 0.115, 0.550, 0.140),
      new THREE.Vector3(side * 0.205, 0.525, 0.025),
    ]);
    const chainMesh = new THREE.Mesh(new THREE.TubeGeometry(claspChain, 14, 0.0085, 6, false), nomadGoldMat);
    torsoGroup.add(chainMesh);

    const frontChainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.486, -0.178),
      new THREE.Vector3(side * 0.105, 0.508, -0.148),
      new THREE.Vector3(side * 0.205, 0.525, -0.022),
    ]);
    const frontChain = new THREE.Mesh(new THREE.TubeGeometry(frontChainCurve, 14, 0.0075, 6, false), nomadGoldMat);
    torsoGroup.add(frontChain);
  }

  // Multi-Layered High-Res Billowing Journey Rear Cloak (`cloakPivot` — outer embroidered cape + inner velvet under-cape!)
  const cloakPivot = new THREE.Group();
  cloakPivot.position.set(0, 0.525, 0.168);
  torsoGroup.add(cloakPivot);

  const nomadCapeMesh = new THREE.Mesh(createNomadCapeGeometry(1.0, 1.0, 0.014), nomadCloakMat);
  nomadCapeMesh.castShadow = true;
  nomadCapeMesh.receiveShadow = true;
  cloakPivot.add(nomadCapeMesh);

  // Shorter darker-garnet layered under-cape adds genuine 3D cloth volume during flight & flips
  const nomadUnderCapeMesh = new THREE.Mesh(
    createNomadCapeGeometry(0.84, 0.90, -0.012),
    nomadUnderCloakMat,
  );
  cloakPivot.add(nomadUnderCapeMesh);

  // Articulated Left & Right Embroidered Split Hip Drapes (`coatLeftPivot`, `coatRightPivot`)
  const coatLeftPivot = new THREE.Group();
  coatLeftPivot.position.set(-0.04, 0.06, 0.0);
  torsoGroup.add(coatLeftPivot);

  const coatLeftMesh = new THREE.Mesh(createNomadHipDrapeGeometry(-1), nomadCloakMat);
  coatLeftMesh.castShadow = true;
  coatLeftPivot.add(coatLeftMesh);

  const coatRightPivot = new THREE.Group();
  coatRightPivot.position.set(0.04, 0.06, 0.0);
  torsoGroup.add(coatRightPivot);

  const coatRightMesh = new THREE.Mesh(createNomadHipDrapeGeometry(1), nomadCloakMat);
  coatRightMesh.castShadow = true;
  coatRightPivot.add(coatRightMesh);

  // --- Sculpted Faceless Ethereal Head inside Deep Gothic-Pointed Nomad Hood ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.728, -0.012);
  torsoGroup.add(headGroup);

  // Sculpted obsidian neck & recessed faceless shadow visage (100% tucked inside hood — zero clipping!)
  const neckVoid = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.15, 16), nomadShadowVoidMat);
  neckVoid.position.y = -0.11;
  headGroup.add(neckVoid);

  const visageProfile = [
    new THREE.Vector2(0.001, -0.112),
    new THREE.Vector2(0.050, -0.092),
    new THREE.Vector2(0.092, -0.038),
    new THREE.Vector2(0.104, 0.022),
    new THREE.Vector2(0.098, 0.080),
    new THREE.Vector2(0.064, 0.118),
    new THREE.Vector2(0.001, 0.128),
  ];
  const faceVoid = new THREE.Mesh(new THREE.LatheGeometry(visageProfile, 24), nomadShadowVoidMat);
  faceVoid.scale.set(0.88, 0.96, 0.88);
  faceVoid.position.set(0, 0.002, -0.010);
  headGroup.add(faceVoid);

  // Sculpted Ethereal Crescent-Almond Glowing Eyes + Soft Luminous Aura Halos inside the shadow void
  const eyeShape = new THREE.Shape();
  eyeShape.moveTo(-0.025, 0);
  eyeShape.quadraticCurveTo(0, 0.013, 0.025, 0.002);
  eyeShape.quadraticCurveTo(0, -0.010, -0.025, 0);
  eyeShape.closePath();
  const eyeGeo = new THREE.ExtrudeGeometry(eyeShape, {
    depth: 0.005,
    bevelEnabled: true,
    bevelThickness: 0.0022,
    bevelSize: 0.0018,
    bevelSegments: 2,
  });
  eyeGeo.center();

  for (const side of [-1, 1]) {
    const eyeMesh = new THREE.Mesh(eyeGeo, nomadEyeGlowMat);
    eyeMesh.position.set(side * 0.040, 0.014, -0.106);
    eyeMesh.rotation.z = -side * 0.16;
    eyeMesh.rotation.y = side * 0.24;
    headGroup.add(eyeMesh);

    const eyeHalo = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), nomadEyeHaloMat);
    eyeHalo.scale.set(1.32, 0.58, 0.32);
    eyeHalo.position.set(side * 0.040, 0.014, -0.108);
    eyeHalo.rotation.z = -side * 0.16;
    headGroup.add(eyeHalo);
  }

  // Sculpted Obsidian-and-Gold Aero Half-Mask Visor Plate framing the glowing eyes inside the hood
  const browMask = new THREE.Mesh(
    new THREE.TorusGeometry(0.095, 0.011, 8, 22, Math.PI * 0.88),
    nomadGoldMat,
  );
  browMask.position.set(0, 0.038, -0.048);
  browMask.rotation.set(Math.PI * 0.54, 0, Math.PI * 0.06);
  headGroup.add(browMask);

  // High-Res Sculpted Pointed Woven Crimson-Gold Nomad Hood + 3D Rolled Gold Opening Trim
  const hoodMesh = new THREE.Mesh(createNomadHoodGeometry(), nomadHoodMat);
  hoodMesh.castShadow = true;
  hoodMesh.receiveShadow = true;
  headGroup.add(hoodMesh);

  const hoodRimTube = new THREE.Mesh(createNomadHoodRimTube(), nomadGoldMat);
  headGroup.add(hoodRimTube);

  // Sculpted Multi-Fold Draped Cowl Neck Scarf seamlessly overlapping shoulder mantle
  const cowlWrap = new THREE.Mesh(createNomadCowlCollarGeometry(), nomadHoodMat);
  cowlWrap.position.y = -0.010;
  cowlWrap.castShadow = true;
  headGroup.add(cowlWrap);

  const cowlGoldTrim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.009, 8, 26), nomadGoldMat);
  cowlGoldTrim.rotation.x = Math.PI * 0.5 + 0.14;
  cowlGoldTrim.position.set(0, -0.105, -0.008);
  headGroup.add(cowlGoldTrim);

  // Ornate Antique-Gold Gothic Brow Peak Finial + Glowing Forehead Rune Gem
  const browCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), nomadGoldMat);
  browCrest.position.set(0, 0.208, -0.194);
  browCrest.scale.set(0.76, 1.38, 0.58);
  headGroup.add(browCrest);

  const browCrestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.012, 0), nomadRuneGlowMat);
  browCrestGem.position.set(0, 0.206, -0.206);
  browCrestGem.scale.set(0.78, 1.28, 0.42);
  headGroup.add(browCrestGem);

  // Articulated Cascading Rear Hood Fold + Antique-Gold Lantern Tassel (`hairTailPivot`)
  const hairTailPivot = new THREE.Group();
  hairTailPivot.position.set(0, -0.015, 0.128);
  headGroup.add(hairTailPivot);

  const hoodTailMesh = new THREE.Mesh(createNomadHoodTailGeometry(), nomadHoodMat);
  hoodTailMesh.castShadow = true;
  hairTailPivot.add(hoodTailMesh);

  const tasselCollar = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.004, 6, 12), nomadGoldMat);
  tasselCollar.position.set(0, -0.228, 0.165);
  tasselCollar.rotation.x = 0.88;
  hairTailPivot.add(tasselCollar);

  const tasselCap = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.046, 8), nomadGoldMat);
  tasselCap.rotation.x = -Math.PI * 0.5 - 0.92;
  tasselCap.position.set(0, -0.248, 0.176);
  hairTailPivot.add(tasselCap);

  const tasselOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.013, 0), nomadRuneGlowMat);
  tasselOrb.position.set(0, -0.274, 0.188);
  hairTailPivot.add(tasselOrb);

  // --- Articulated Nomad Arms: Sculpted Pleated Bell Sleeves + Helical Wraps + Fluted Bracers + Articulated Hands ---
  const forearmLathePts = [
    new THREE.Vector2(0.026, -0.115),
    new THREE.Vector2(0.032, -0.045),
    new THREE.Vector2(0.041, 0.055),
    new THREE.Vector2(0.038, 0.105),
  ];
  const sharedForearmGeo = new THREE.LatheGeometry(forearmLathePts, 16);

  const bracerLathePts = [
    new THREE.Vector2(0.033, -0.044),
    new THREE.Vector2(0.037, -0.012),
    new THREE.Vector2(0.043, 0.036),
    new THREE.Vector2(0.039, 0.044),
  ];
  const sharedBracerGeo = new THREE.LatheGeometry(bracerLathePts, 16);

  const buildArticulatedArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.220, 0.478, 0.005);

    // Sculpted flared pleated crimson bell-sleeve hanging naturally along -Y
    const upperSleeve = new THREE.Mesh(createNomadBellSleeveGeometry(side), nomadCloakMat);
    upperSleeve.castShadow = true;
    upperSleeve.receiveShadow = true;
    shoulder.add(upperSleeve);

    const upperGoldBand = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.0075, 8, 22), nomadGoldMat);
    upperGoldBand.rotation.x = Math.PI * 0.5;
    upperGoldBand.rotation.y = side * 0.10;
    upperGoldBand.position.set(side * 0.025, -0.252, 0);
    shoulder.add(upperGoldBand);

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.026, -0.262, 0);
    shoulder.add(elbow);

    // Layered pleated ivory inner cuff at elbow fold
    const elbowCuff = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 8, 16), nomadInnerTunicMat);
    elbowCuff.rotation.x = Math.PI * 0.5;
    elbowCuff.position.set(0, -0.012, 0);
    elbow.add(elbowCuff);

    // Anatomically tapered obsidian forearm + continuous 3D helical linen wrap
    const forearmMesh = new THREE.Mesh(sharedForearmGeo, nomadObsidianLegMat);
    forearmMesh.position.set(side * 0.008, -0.112, -0.010);
    forearmMesh.rotation.z = side * 0.05;
    forearmMesh.rotation.x = 0.06;
    forearmMesh.castShadow = true;
    elbow.add(forearmMesh);

    const forearmSpiral = new THREE.Mesh(sharedArmWrapGeo, nomadWrapMat);
    forearmSpiral.position.set(side * 0.006, -0.086, -0.008);
    forearmSpiral.rotation.z = side * 0.05;
    forearmSpiral.rotation.x = 0.06;
    elbow.add(forearmSpiral);

    // Sculpted Fluted Antique-Gold Nomad Gauntlet Bracer + Glowing Rune Channel
    const wristBracer = new THREE.Mesh(sharedBracerGeo, nomadGoldMat);
    wristBracer.position.set(side * 0.014, -0.195, -0.018);
    wristBracer.rotation.z = side * 0.05;
    wristBracer.rotation.x = 0.06;
    elbow.add(wristBracer);

    const wristGlow = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.006, 8, 16), nomadRuneGlowMat);
    wristGlow.position.set(side * 0.015, -0.214, -0.020);
    wristGlow.rotation.x = Math.PI * 0.5;
    elbow.add(wristGlow);

    // Sculpted Articulated Nomad Gloved Hand (contoured palm + thumb + relaxed curved fingers!)
    const handGroup = new THREE.Group();
    handGroup.position.set(side * 0.018, -0.256, -0.024);
    handGroup.rotation.z = side * 0.04;
    handGroup.rotation.x = 0.06;
    elbow.add(handGroup);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.062, 0.052), nomadObsidianLegMat);
    palm.scale.set(0.82, 1.0, 1.0);
    handGroup.add(palm);

    // Relaxed curved sculpted fingers (index, middle, ring/pinky tapered silhouettes)
    const fingerOffsets = [
      { z: -0.017, len: 0.044, rotX: 0.14 },
      { z: 0.0, len: 0.050, rotX: 0.18 },
      { z: 0.017, len: 0.042, rotX: 0.22 },
    ];
    for (const f of fingerOffsets) {
      const finger = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.0072, f.len, 4, 6),
        nomadObsidianLegMat,
      );
      finger.position.set(-side * 0.004, -0.046, f.z);
      finger.rotation.z = -side * 0.16;
      finger.rotation.x = f.rotX;
      handGroup.add(finger);
    }

    // Sculpted opposable thumb angled naturally forward-inward
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0078, 0.032, 4, 6), nomadObsidianLegMat);
    thumb.position.set(-side * 0.008, -0.014, -0.032);
    thumb.rotation.x = -0.45;
    thumb.rotation.z = -side * 0.28;
    handGroup.add(thumb);

    // Luminous antique-gold diamond sigil on back of gauntlet hand
    const handSigil = new THREE.Mesh(new THREE.OctahedronGeometry(0.015, 0), nomadGoldMat);
    handSigil.position.set(side * 0.017, -0.004, 0.0);
    handSigil.scale.set(0.45, 1.25, 0.92);
    handGroup.add(handSigil);

    return { shoulder, elbow };
  };

  const leftArmRig = buildArticulatedArm(-1);
  const rightArmRig = buildArticulatedArm(1);
  torsoGroup.add(leftArmRig.shoulder, rightArmRig.shoulder);

  // --- 3. Iconic Journey-Style Glowing Rune-Etched Flowing Silk Scarf (Crimson, Gold Filigree & Luminous Sacred Glyphs!) ---
  const scarfPrimary = createScarfRibbonGeometry(SCARF_SEGMENTS);
  const scarfSecondary = createScarfRibbonGeometry(SCARF_SEGMENTS);

  const scarfMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0x00e5ff) },
      uTime: { value: 0 },
      uOpacity: { value: 0.94 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float edgeDist = abs(vUv.y - 0.5) * 2.0;
        // Double antique-gold filigree border along scarf edges
        float outerGold = smoothstep(0.72, 0.88, edgeDist);
        float innerPin = smoothstep(0.55, 0.61, edgeDist) * (1.0 - smoothstep(0.61, 0.67, edgeDist));

        // Repeating sacred Journey rune diamonds running down the glowing scarf spine!
        float cellX = fract(vUv.x * 9.0) - 0.5;
        float cellY = (vUv.y - 0.5) * 1.9;
        float diamondDist = abs(cellX) * 1.45 + abs(cellY) * 0.95;
        float runeOutline = smoothstep(0.42, 0.34, diamondDist) - smoothstep(0.24, 0.16, diamondDist);
        float runeCore = smoothstep(0.14, 0.04, diamondDist);
        float runePulse = 0.72 + 0.28 * sin(vUv.x * 16.0 - uTime * 6.5);

        float tipFade = 1.0 - smoothstep(0.80, 1.0, vUv.x);
        float weave = 0.90 + 0.10 * sin(vUv.x * 28.0 - uTime * 5.0);

        // Sunset-crimson silk fading softly toward luminous gold-rose near the trailing tip
        vec3 crimsonSilk = mix(vec3(0.84, 0.21, 0.17), vec3(0.58, 0.10, 0.13), smoothstep(0.10, 0.78, vUv.x));
        vec3 goldEmbroidery = vec3(0.97, 0.80, 0.42);
        vec3 runeWhiteGold = mix(vec3(1.0, 0.96, 0.80), uColor * 0.55 + vec3(0.62, 0.58, 0.45), 0.22);

        vec3 col = crimsonSilk * weave;
        col = mix(col, goldEmbroidery, clamp(outerGold * 0.92 + innerPin * 0.55, 0.0, 1.0));
        col = mix(col, runeWhiteGold, clamp((runeOutline * 0.85 + runeCore * 1.0) * runePulse, 0.0, 1.0));
        col += runeWhiteGold * (runeCore * 0.55 + outerGold * 0.18) * runePulse;

        float alpha = tipFade * (1.0 - smoothstep(0.94, 1.0, edgeDist)) * uOpacity;
        if (alpha <= 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const scarfPrimaryMesh = new THREE.Mesh(scarfPrimary.geometry, scarfMat);
  scarfPrimaryMesh.frustumCulled = false;
  torsoGroup.add(scarfPrimaryMesh);

  const scarfSecondaryMesh = new THREE.Mesh(scarfSecondary.geometry, scarfMat);
  scarfSecondaryMesh.frustumCulled = false;
  torsoGroup.add(scarfSecondaryMesh);

  // Expanding energy ring for underwater morph / Perfect Landing shockwave
  const morphPulseMat = new THREE.MeshBasicMaterial({
    color: 0x38f2ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const morphPulseRing = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.05, 10, 32), morphPulseMat);
  morphPulseRing.rotation.x = Math.PI * 0.5;
  morphPulseRing.position.y = 0.28;
  boardPivot.add(morphPulseRing);

  return {
    group,
    boardPivot,
    riderGroup,
    hipPivot,
    torsoGroup,
    headGroup,
    hairTailPivot,
    cloakPivot,
    coatLeftPivot,
    coatRightPivot,
    sashPivot,
    leftArm: leftArmRig.shoulder,
    leftElbow: leftArmRig.elbow,
    rightArm: rightArmRig.shoulder,
    rightElbow: rightArmRig.elbow,
    frontLeg,
    backLeg,
    scarfPrimaryMesh,
    scarfPrimaryPositions: scarfPrimary.positions,
    scarfSecondaryMesh,
    scarfSecondaryPositions: scarfSecondary.positions,
    scarfMat,
    scarfPhase: 0,
    scarfLastElapsed: 0,
    scarfSmoothWind: 0.15,
    scarfSmoothCarve: 0,
    scarfSmoothLen: 0.9,
    backRelicHalo,
    backAeroVanes,
    deckPearlMat,
    deckCarbonMat,
    trimGlowMat,
    statorRings,
    thrusterCones,
    thrusterMat,
    hoverHaloMesh,
    hoverHaloMat,
    contactShadowMesh,
    contactShadowMat,
    hydroFins,
    morphPulseRing,
    morphPulseMat,
    leftTrailAnchor,
    rightTrailAnchor,
    trailsWorldGroup,
    leftTrail,
    rightTrail,
  };
}

export function resetHoverboardTrails(rig: HoverboardRig): void {
  rig.leftTrail.initialized = false;
  rig.rightTrail.initialized = false;
  rig.leftTrail.positions.fill(0);
  rig.rightTrail.positions.fill(0);
  (rig.leftTrail.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  (rig.rightTrail.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
}

function updateHoverboardEdgeTrail(
  trail: HoverboardEdgeTrail,
  anchorWorld: THREE.Vector3,
  ribbonRight: THREE.Vector3,
  halfWidth: number,
  colorHex: number,
  opacity: number,
  elapsed: number,
): void {
  const n = trail.sampleCount;
  const hist = trail.history;
  const pos = trail.positions;

  if (!trail.initialized) {
    for (let i = 0; i < n; i++) {
      hist[i * 3] = anchorWorld.x;
      hist[i * 3 + 1] = anchorWorld.y;
      hist[i * 3 + 2] = anchorWorld.z;
    }
    trail.initialized = true;
  } else {
    // Shift history back by 1 sample (zero GC)
    for (let i = n - 1; i > 0; i--) {
      hist[i * 3] = hist[(i - 1) * 3];
      hist[i * 3 + 1] = hist[(i - 1) * 3 + 1];
      hist[i * 3 + 2] = hist[(i - 1) * 3 + 2];
    }
    hist[0] = anchorWorld.x;
    hist[1] = anchorWorld.y;
    hist[2] = anchorWorld.z;
  }

  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const w = halfWidth * (1.0 - t * 0.85);
    const hx = hist[i * 3];
    const hy = hist[i * 3 + 1];
    const hz = hist[i * 3 + 2];
    const vIdx = i * 6;
    pos[vIdx] = hx - ribbonRight.x * w;
    pos[vIdx + 1] = hy - ribbonRight.y * w;
    pos[vIdx + 2] = hz - ribbonRight.z * w;
    pos[vIdx + 3] = hx + ribbonRight.x * w;
    pos[vIdx + 4] = hy + ribbonRight.y * w;
    pos[vIdx + 5] = hz + ribbonRight.z * w;
  }

  (trail.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  trail.material.uniforms.uColor.value.setHex(colorHex);
  trail.material.uniforms.uOpacity.value = opacity;
  trail.material.uniforms.uTime.value = elapsed;
}

function alignBoneSegment(
  boneGroup: THREE.Group,
  midX: number,
  midY: number,
  midZ: number,
  dirX: number,
  dirY: number,
  dirZ: number,
): void {
  boneGroup.position.set(midX, midY, midZ);
  _hbDir.set(dirX, dirY, dirZ).normalize();
  _hbQuat.setFromUnitVectors(_hbUpY, _hbDir);
  boneGroup.quaternion.copy(_hbQuat);
}

function updateScarfRibbon(
  positions: Float32Array,
  geometry: THREE.BufferGeometry,
  continuousPhase: number,
  smoothWind: number,
  smoothLen: number,
  smoothCarve: number,
  flipTuck: number,
  grounded: boolean,
  lengthScale: number,
  widthScale: number,
  anchorOffsetX: number,
  phaseOffset: number,
  flipArcSweep = 0,
): void {
  // Continuous monotonic wave phase (NEVER elapsed * variableSpeed!) eliminates ALL speed-change vibration!
  const scarfLen = smoothLen * lengthScale;
  const baseWidth = 0.168 * widthScale;

  for (let i = 0; i <= SCARF_SEGMENTS; i++) {
    const t = i / SCARF_SEGMENTS;
    // Pin root (t=0) cleanly inside the golden nape clasp with quadratic ramp so neck NEVER jitters!
    const neckPin = t * t;
    const zPos = 0.155 + t * scarfLen;
    const gravityDroop = (0.075 + (1 - smoothWind) * 0.42) * t + (0.095 + (1 - smoothWind) * 0.16) * t * t;
    const flutterX =
      anchorOffsetX * (0.34 + t * 0.96) +
      Math.sin(continuousPhase - t * 4.4 + phaseOffset) *
        (0.036 + smoothWind * 0.145) *
        neckPin +
      Math.sin(continuousPhase * 0.62 - t * 6.2 + phaseOffset * 1.3) *
        (0.022 * smoothWind) *
        neckPin +
      smoothCarve * neckPin * 0.46;
    const flutterY =
      0.508 -
      gravityDroop -
      t * (0.04 - (grounded ? 0 : 0.16)) +
      Math.cos(continuousPhase * 0.85 - t * 4.1 + phaseOffset) *
        (0.024 + smoothWind * 0.082) *
        neckPin -
      flipTuck * neckPin * 0.26 +
      flipArcSweep * Math.sin(t * Math.PI) * 0.18;
    const rootTaper = Math.min(1.0, 0.24 + t * 5.2);
    const halfW = baseWidth * rootTaper * (1.0 - t * 0.56) * (0.88 + 0.12 * Math.sin(t * Math.PI));
    const twist = Math.sin(continuousPhase * 0.55 - t * 3.2 + phaseOffset) * 0.28 * neckPin;
    const wx = Math.cos(twist) * halfW;
    const wy = Math.sin(twist) * halfW;

    const lIdx = i * 6;
    positions[lIdx] = flutterX - wx;
    positions[lIdx + 1] = flutterY - wy;
    positions[lIdx + 2] = zPos;

    positions[lIdx + 3] = flutterX + wx;
    positions[lIdx + 4] = flutterY + wy;
    positions[lIdx + 5] = zPos;
  }
  (geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
}

export function updateHoverboardRig(
  rig: HoverboardRig,
  params: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    roll: number;
    speed: number;
    vy?: number;
    grounded: boolean;
    isFlipping: boolean;
    isFastDropping: boolean;
    isCrashing: boolean;
    crashTimer: number;
    landingSquash: number;
    hoverFloat?: number;
    boostTimer: number;
    roadColorHex: number;
    submergeMorph: number;
    morphPulse: number;
    carveLean?: number;
    carveEnergy?: number;
    steerInput?: number;
    tuck?: number;
    dropCrouch?: number;
    throttleBoost?: number;
    flipRot?: number;
    rollFlipRot?: number;
    rollSpinRate?: number;
    carveVel?: number;
    airTime?: number;
    perfectPulse?: number;
    crestPopCharge?: number;
  },
  elapsed: number,
): void {
  const m = Math.max(0, Math.min(1, params.submergeMorph));
  const speedNorm = Math.max(0, Math.min(1.3, params.speed / 28));
  const carve = params.carveLean ?? 0;
  const carveEnergy = params.carveEnergy ?? Math.min(1, Math.abs(carve) * 1.4);
  const aeroTuck = params.throttleBoost ?? 0;
  const tuckVal = params.tuck ?? (params.isFlipping ? 1 : 0);
  const dropVal = params.dropCrouch ?? (params.isFastDropping ? 1 : 0);
  const hoverFloat = params.hoverFloat ?? 0;

  // Solve complete video-matched 4-phase freestyle backflip & surf carving pose (pure module!)
  const pose = computeHoverboardRiderPose({
    speed: params.speed,
    vy: params.vy ?? 0,
    grounded: params.grounded,
    carve,
    steerInput: params.steerInput ?? 0,
    pitch: params.pitch,
    roll: params.roll,
    landingSquash: params.landingSquash,
    tuck: tuckVal,
    dropCrouch: dropVal,
    throttleBoost: aeroTuck,
    boostTimer: params.boostTimer,
    carveEnergy,
    isCrashing: params.isCrashing,
    elapsed,
    flipRot: params.flipRot,
    rollFlipRot: params.rollFlipRot,
    rollSpinRate: params.rollSpinRate,
    carveVel: params.carveVel,
    airTime: params.airTime,
    perfectPulse: params.perfectPulse,
    crestPopCharge: params.crestPopCharge,
  });

  rig.group.position.set(params.x, params.y, params.z);
  rig.group.rotation.order = 'YXZ';
  rig.group.rotation.set(params.pitch, params.yaw, params.roll);

  // Smooth hover cushion float + subtle backflip knee pull-up + squash/stretch
  const squashClamped = Math.max(-0.35, Math.min(0.45, params.landingSquash));
  const squashY = 1 - squashClamped * 0.14;
  const squashXZ = 1 + squashClamped * 0.06;
  rig.boardPivot.position.y = pose.boardHoverBob + hoverFloat * 0.42 + pose.boardTuckLift * 0.35;
  rig.boardPivot.scale.set(squashXZ, squashY, squashXZ);

  if (params.isCrashing) {
    rig.boardPivot.rotation.set(
      elapsed * 10.5,
      elapsed * 6.8,
      Math.sin(elapsed * 13) * 1.1,
    );
  } else {
    rig.boardPivot.rotation.set(
      pose.boardPitchTrim + pose.boardGrabTweakPitch,
      pose.boardCarveYaw + pose.boardGrabTweakYaw,
      pose.boardCarveRoll + pose.boardGrabTweakRoll,
    );
  }

  // Keep riderGroup locked flush at deck height so 2-bone IK boots stay glued to footpads;
  // Negate X pitch on hipPivot, torsoGroup & headGroup because Nomad faces -Z (Three.js -rotation.x leans +Y forward toward -Z!).
  rig.riderGroup.position.set(0, 0.355, 0);
  rig.riderGroup.rotation.set(0, 0, 0);
  rig.hipPivot.position.set(pose.pelvisPos.x, pose.pelvisPos.y, pose.pelvisPos.z);
  rig.hipPivot.rotation.set(
    -(pose.pelvisRot.x + pose.riderFlipLeadPitch),
    pose.pelvisRot.y,
    pose.pelvisRot.z,
  );

  rig.torsoGroup.rotation.set(-pose.torsoRot.x, pose.torsoRot.y, pose.torsoRot.z);
  rig.headGroup.rotation.set(-pose.headRot.x, pose.headRot.y, pose.headRot.z);
  // Negative X rotation lifts trailing hood-tail & hanging cape/drapes cleanly BACKWARD (+Z) into the wind!
  rig.hairTailPivot.rotation.set(
    -pose.hairTailRot.x * 0.45,
    pose.hairTailRot.y * 0.55,
    pose.hairTailRot.z * 0.42,
  );

  rig.cloakPivot.rotation.set(-pose.cloakPitch * 0.72, 0, pose.cloakRoll * 0.45);
  rig.cloakPivot.scale.set(pose.cloakFlare, 1.0, 1.0);
  rig.coatLeftPivot.rotation.set(-pose.coatLeftRot.x * 0.58, pose.coatLeftRot.y, pose.coatLeftRot.z);
  rig.coatRightPivot.rotation.set(-pose.coatRightRot.x * 0.58, pose.coatRightRot.y, pose.coatRightRot.z);
  rig.sashPivot.rotation.set(-pose.sashPitch * 0.52, 0, pose.sashRoll * 0.55);

  rig.leftArm.rotation.set(pose.leftShoulderRot.x, pose.leftShoulderRot.y, pose.leftShoulderRot.z);
  rig.leftElbow.rotation.set(pose.leftElbowRot.x, pose.leftElbowRot.y, pose.leftElbowRot.z);
  rig.rightArm.rotation.set(pose.rightShoulderRot.x, pose.rightShoulderRot.y, pose.rightShoulderRot.z);
  rig.rightElbow.rotation.set(pose.rightElbowRot.x, pose.rightElbowRot.y, pose.rightElbowRot.z);

  // Apply Analytical 2-Bone IK to Front & Back Legs (boots stay locked on footpads; knees flex naturally!)
  const applyLegIK = (leg: HoverboardLegRig, ik: typeof pose.frontLegIK, footBaseY: number) => {
    leg.bootGroup.position.set(ik.foot.x, footBaseY, ik.foot.z);
    leg.kneeJoint.position.set(ik.knee.x, ik.knee.y, ik.knee.z);
    alignBoneSegment(
      leg.thighGroup,
      ik.thighMid.x,
      ik.thighMid.y,
      ik.thighMid.z,
      ik.thighDir.x,
      ik.thighDir.y,
      ik.thighDir.z,
    );
    alignBoneSegment(
      leg.shinGroup,
      ik.shinMid.x,
      ik.shinMid.y,
      ik.shinMid.z,
      ik.shinDir.x,
      ik.shinDir.y,
      ik.shinDir.z,
    );
  };
  applyLegIK(rig.frontLeg, pose.frontLegIK, 0);
  applyLegIK(rig.backLeg, pose.backLegIK, 0);

  // Update Iconic Long Journey Rune-Etched Scarf with continuous phase integration (ZERO vibration!)
  const boostActive = params.boostTimer > 0;
  const scarfDt =
    rig.scarfLastElapsed > 0 ? Math.min(0.05, Math.max(0.001, elapsed - rig.scarfLastElapsed)) : 1 / 60;
  rig.scarfLastElapsed = elapsed;
  const targetWind = Math.min(1, speedNorm * 1.05 + (boostActive ? 0.35 : 0) + (params.grounded ? 0 : 0.28));
  const targetLen = 0.72 + targetWind * 1.38 + speedNorm * 0.52 + (boostActive ? 0.32 : 0);
  const smoothAlpha = 1 - Math.exp(-5.8 * scarfDt);
  rig.scarfSmoothWind += (targetWind - rig.scarfSmoothWind) * smoothAlpha;
  rig.scarfSmoothCarve += (carve - rig.scarfSmoothCarve) * smoothAlpha;
  rig.scarfSmoothLen += (targetLen - rig.scarfSmoothLen) * smoothAlpha;
  rig.scarfPhase += scarfDt * (2.6 + rig.scarfSmoothWind * 4.4);

  // Gently rotate Celestial Back Relic Halo & flare Aero Vanes with speed/boost!
  rig.backRelicHalo.rotation.z += scarfDt * (0.85 + rig.scarfSmoothWind * 1.85 + (boostActive ? 1.5 : 0));
  const relicScale = 0.96 + rig.scarfSmoothWind * 0.1 + (boostActive ? 0.12 : 0);
  rig.backRelicHalo.scale.setScalar(relicScale);
  for (let i = 0; i < rig.backAeroVanes.length; i++) {
    const side = i === 0 ? -1 : 1;
    rig.backAeroVanes[i].rotation.y = -side * (0.44 - rig.scarfSmoothWind * 0.16 - (boostActive ? 0.1 : 0));
  }

  const scarfFlipPull = Math.max(tuckVal * 0.85, pose.flipGrabFactor);
  const scarfArcSweep = pose.flipLaunchPopFactor + pose.flipOpenOutFactor;
  updateScarfRibbon(
    rig.scarfPrimaryPositions,
    rig.scarfPrimaryMesh.geometry,
    rig.scarfPhase,
    rig.scarfSmoothWind,
    rig.scarfSmoothLen,
    rig.scarfSmoothCarve,
    scarfFlipPull,
    params.grounded,
    1.08,
    1.0,
    -0.032,
    0.0,
    scarfArcSweep,
  );
  updateScarfRibbon(
    rig.scarfSecondaryPositions,
    rig.scarfSecondaryMesh.geometry,
    rig.scarfPhase,
    rig.scarfSmoothWind,
    rig.scarfSmoothLen,
    rig.scarfSmoothCarve,
    scarfFlipPull,
    params.grounded,
    0.72,
    0.74,
    0.068,
    1.65,
    scarfArcSweep,
  );

  // Dynamic Lane Color Sync (Cyan Speed / Gold Aero / Emerald Control / Aquatic)
  const activeHex = m > 0.5 ? 0x38e8ff : params.roadColorHex;
  const glowHex = boostActive ? 0xffffff : activeHex;
  rig.trimGlowMat.color.setHex(activeHex);
  rig.trimGlowMat.emissive.setHex(glowHex);
  rig.trimGlowMat.emissiveIntensity = boostActive ? 3.0 : 2.0 + aeroTuck * 0.4 + carveEnergy * 0.35;

  rig.scarfMat.uniforms.uColor.value.setHex(activeHex);
  rig.scarfMat.uniforms.uTime.value = rig.scarfPhase * 0.42;
  rig.scarfMat.uniforms.uOpacity.value = 0.90 + (boostActive ? 0.08 : 0);

  // Spin recessed under-deck antigrav stator rings smoothly
  for (let i = 0; i < rig.statorRings.length; i++) {
    rig.statorRings[i].rotation.z = elapsed * (i === 0 ? 7.5 : -7.5) * (0.6 + speedNorm);
  }

  // Shader-Driven Ground Hover Repulsor Halo & Contact Shadow
  const groundVis = params.grounded ? 1.0 : 0.14;
  rig.hoverHaloMat.uniforms.uColor.value.setHex(activeHex);
  rig.hoverHaloMat.uniforms.uTime.value = elapsed;
  rig.hoverHaloMat.uniforms.uOpacity.value =
    (0.36 + carveEnergy * 0.16 + (boostActive ? 0.22 : 0)) * groundVis;
  const haloScale = 0.96 + Math.sin(elapsed * 7.5) * 0.04 + (boostActive ? 0.12 : 0);
  rig.hoverHaloMesh.scale.set(haloScale, haloScale, 1);
  rig.contactShadowMat.opacity = params.grounded ? 0.24 : 0.03;

  // Volumetric Shader Plasma Thruster Plumes
  const flameLen = 0.42 + speedNorm * 0.88 + aeroTuck * 0.36 + (boostActive ? 0.72 : 0);
  rig.thrusterMat.uniforms.uColor.value.setHex(activeHex);
  rig.thrusterMat.uniforms.uTime.value = elapsed;
  rig.thrusterMat.uniforms.uIntensity.value =
    0.58 + Math.min(0.42, speedNorm * 0.26 + aeroTuck * 0.16 + (boostActive ? 0.22 : 0));
  for (let i = 0; i < rig.thrusterCones.length; i++) {
    const plume = rig.thrusterCones[i];
    const flicker = 0.94 + 0.12 * Math.sin(elapsed * 28 + i * 2.1);
    const widthScale = 0.86 + speedNorm * 0.18 + (boostActive ? 0.16 : 0);
    plume.scale.set(widthScale, widthScale, flameLen * flicker);
  }

  // Deploy swept underwater airfoil hydro-wings cleanly when submerged!
  for (let i = 0; i < rig.hydroFins.length; i++) {
    const side = i === 0 ? -1 : 1;
    const fin = rig.hydroFins[i];
    fin.scale.x = side * (0.04 + m * 0.96);
    fin.position.x = side * (0.34 + m * 0.12);
  }

  if (params.morphPulse > 0.02) {
    rig.morphPulseRing.visible = true;
    rig.morphPulseRing.scale.setScalar(1.0 + (1.0 - params.morphPulse) * 1.48);
    rig.morphPulseMat.color.setHex(activeHex);
    rig.morphPulseMat.opacity = params.morphPulse * 0.68;
  } else {
    rig.morphPulseRing.visible = false;
  }

  // Update Twin World-Space Board-Edge Carve Light Ribbons
  rig.group.updateMatrixWorld(true);
  rig.leftTrailAnchor.getWorldPosition(_hbTipL);
  rig.rightTrailAnchor.getWorldPosition(_hbTipR);
  rig.boardPivot.matrixWorld.extractBasis(_hbRight, _hbUp, _hbBack);
  const trailVisible = rig.group.visible && !params.isCrashing && params.speed > 5.0;
  rig.trailsWorldGroup.visible = trailVisible;
  if (trailVisible) {
    const baseTrailOpacity =
      0.16 + speedNorm * 0.22 + carveEnergy * 0.34 + (boostActive ? 0.28 : 0);
    const trailWidth = 0.065 + carveEnergy * 0.045 + (boostActive ? 0.035 : 0);
    updateHoverboardEdgeTrail(
      rig.leftTrail,
      _hbTipL,
      _hbRight,
      trailWidth,
      activeHex,
      Math.min(0.72, baseTrailOpacity),
      elapsed,
    );
    updateHoverboardEdgeTrail(
      rig.rightTrail,
      _hbTipR,
      _hbRight,
      trailWidth,
      activeHex,
      Math.min(0.72, baseTrailOpacity),
      elapsed,
    );
  }
}

// ============================================================================
// 3D HOVERBOARD LANDING ALIGNMENT RING (Perfect / OK / Rough / Crash)
// ============================================================================

export interface LandingRingVisual {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  dirArrow: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
}

export function createLandingRingVisual(): LandingRingVisual {
  const group = new THREE.Group();
  group.visible = false;

  const outerMat = new THREE.MeshBasicMaterial({
    color: 0x4dff88,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.28, 36), outerMat);
  outerRing.rotation.x = -Math.PI * 0.5;
  group.add(outerRing);

  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.98, 28), innerMat);
  innerRing.rotation.x = -Math.PI * 0.5;
  innerRing.position.y = 0.03;
  group.add(innerRing);

  // Forward heading chevron inside the ring
  const arrowGeo = new THREE.ConeGeometry(0.42, 0.85, 3);
  const dirArrow = new THREE.Mesh(arrowGeo, outerMat);
  dirArrow.rotation.x = -Math.PI * 0.5;
  dirArrow.position.set(0, 0.05, -1.25);
  group.add(dirArrow);

  return { group, outerRing, innerRing, dirArrow, outerMat, innerMat };
}

export function updateLandingRingVisual(
  ring: LandingRingVisual,
  preview: {
    visible: boolean;
    x: number;
    y: number;
    z: number;
    slopePitch: number;
    slopeRoll: number;
    yaw: number;
    colorHex: number;
  },
  elapsed: number,
): void {
  ring.group.visible = preview.visible;
  if (!preview.visible) return;

  ring.group.position.set(preview.x, preview.y + 0.14, preview.z);
  ring.group.rotation.order = 'YXZ';
  ring.group.rotation.set(preview.slopePitch, preview.yaw, preview.slopeRoll);

  ring.outerMat.color.setHex(preview.colorHex);
  const pulse = 1 + Math.sin(elapsed * 12) * 0.07;
  ring.outerRing.scale.setScalar(pulse);
  ring.innerRing.scale.setScalar(0.95 + Math.cos(elapsed * 10) * 0.08);
}





