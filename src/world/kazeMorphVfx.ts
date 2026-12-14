import * as THREE from 'three';
import type { MorphTimingRating } from '../game/deliveryMorphSystem';
import type { MorphTerrain } from '../game/deliverySettings';
import type { MorphCameraChoreography } from './origamiMorphChoreography';
import type { OrigamiMorphVfxHandle } from './origamiMorphVfx';
import {
  KAZE_DURATION_SEC,
  KAZE_SWAP_APEX,
  computeKazeCameraChoreography,
  computeKazePhaseEnvelopes,
  resolveKazeMorphPalette,
} from './kazeMorphChoreography';

// ---------------------------------------------------------------------------
// Fuyukaze — "Kaze Slipstream" Natural Wind-Current & Sakura Vortex Morph VFX
//
// A silky, cohesive, non-weird vehicle transformation tailored to Fuyukaze:
//   1. Swirling Aerodynamic Wind-Vapor Cocoon (Fresnel + dual-spiral FBM shroud)
//      that smoothly veils the exact vehicle swap at KAZE_SWAP_APEX (0.36)
//   2. 10 Helical Tapered Slipstream Wind Ribbons spiraling around the chassis
//      and unwinding seamlessly into trailing airflow wake wisps
//   3. Soft-Feathered Aerodynamic Vapor-Cone Gust Ring expanding outward at reveal
//   4. Swirling Ground Breeze Ring hugging road/grass/water beneath the vehicle
//   5. 96 Instanced Curved 3D Sakura Blossoms sweeping into the wind vortex and
//      drifting naturally away in the slipstream wake with realistic flutter
//   6. 64 Delicate Sunlit Air-Sparkle Pollen Motes + subtle warm sunlight bounce
//
// Zero per-frame GC allocations; complete GPU resource disposal.
// ---------------------------------------------------------------------------

// ---------- 1. Swirling Translucent Aerodynamic Wind-Vapor Shroud Shader ----------
const COCOON_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;
  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  varying vec2 vUv;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vec3 p = position;
    // Gentle organic wind-tunnel shear & spiral breathing (zero sharp spikes)
    float swirl = sin(p.y * 3.6 - uTime * 7.8 + atan(p.x, p.z) * 2.0) * 0.07;
    p.x += swirl * (1.0 - abs(p.y) * 0.42);
    p.z += cos(p.y * 3.2 - uTime * 7.0) * 0.06;
    vLocalPos = p;
    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    vNormalDir = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const COCOON_FRAG = /* glsl */ `
  uniform vec3 uWindColor;
  uniform vec3 uMistColor;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uRelease;
  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  varying vec2 vUv;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vNormalDir);
    vec3 V = normalize(vViewDir);
    float ndv = abs(dot(N, V));

    // Feather outer silhouette edge to 0 so it NEVER looks like a glass bubble!
    float rimFeather = smoothstep(0.05, 0.46, ndv);
    float coreSoft = pow(clamp(ndv, 0.0, 1.0), 0.72);

    // Three overlapping silky helical wind-vapor streams swirling around the chassis
    float angle = atan(vLocalPos.x, vLocalPos.z);
    float spiralA = sin(angle * 3.0 + vLocalPos.y * 5.8 - uTime * 10.2) * 0.5 + 0.5;
    float spiralB = sin(angle * 5.0 - vLocalPos.y * 8.2 - uTime * 13.0 + 1.5) * 0.5 + 0.5;
    float spiralC = sin(angle * 2.0 + vLocalPos.z * 3.6 - uTime * 7.4 + 2.8) * 0.5 + 0.5;
    float windStrands = smoothstep(0.22, 0.94, spiralA * 0.50 + spiralB * 0.32 + spiralC * 0.18);

    // Airy top/bottom pole feathering
    float poleFade = smoothstep(0.04, 0.28, vUv.y) * smoothstep(0.96, 0.70, vUv.y);

    // Dense silky mist veil at swap apex, eroding smoothly into wind wisps during release
    float erosion = smoothstep(uRelease * 0.88, uRelease * 0.88 + 0.36, windStrands + 0.12);
    float alpha = rimFeather * (0.28 + coreSoft * 0.56) * (0.34 + windStrands * 0.66) * poleFade * erosion * uOpacity;
    if (alpha < 0.015) discard;

    vec3 col = mix(uWindColor, uMistColor, 0.44 + windStrands * 0.44 + coreSoft * 0.12);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
  }
`;

// ---------- 2. Helical Slipstream Wind-Current Ribbon Shader ----------
const RIBBON_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RIBBON_FRAG = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uOpacity;
  uniform float uScroll;
  varying vec2 vUv;

  void main() {
    // Silky aerodynamic tapering across ribbon width & crisp luminous slipstream core
    float across = sin(vUv.y * 3.14159265);
    float along = sin(vUv.x * 3.14159265);
    float flowWave = 0.58 + 0.42 * sin(vUv.x * 11.0 - uScroll * 11.5);
    float secondary = 0.75 + 0.25 * sin(vUv.x * 21.0 - uScroll * 16.0 + 1.2);
    float coreStreak = smoothstep(0.26, 0.96, across);
    float alpha = pow(across, 1.65) * pow(along, 0.78) * flowWave * secondary * uOpacity;
    if (alpha < 0.015) discard;
    vec3 col = mix(uColorA, uColorB, 0.30 + coreStreak * 0.68);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
  }
`;

// ---------- 3. Soft Aerodynamic Gust Ring & Ground Wind-Swirl Shader ----------
const RING_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAG = /* glsl */ `
  uniform vec3 uWindColor;
  uniform vec3 uMistColor;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uRingRadius;
  uniform float uRingWidth;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float angle = atan(p.y, p.x);

    // Primary soft-feathered wind pressure ring + delicate trailing whisper harmonic
    float band = exp(-pow((r - uRingRadius) / max(0.03, uRingWidth), 2.0));
    float innerEcho = exp(-pow((r - max(0.08, uRingRadius * 0.68)) / max(0.04, uRingWidth * 1.15), 2.0)) * 0.38;
    float swirl = 0.65 + 0.35 * sin(angle * 4.0 + r * 8.5 - uTime * 9.0);
    float outerFade = smoothstep(1.0, 0.78, r);

    float alpha = (band + innerEcho) * swirl * outerFade * uOpacity;
    if (alpha < 0.015) discard;
    vec3 col = mix(uWindColor, uMistColor, 0.48 + band * 0.46);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.76));
  }
`;

// ---------- 4. Curved 3D Sunlit Translucent Sakura Petal Shader ----------
const PETAL_VERT = /* glsl */ `
  varying vec3 vColor;
  varying vec3 vWorldNormal;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    #ifdef USE_INSTANCING_COLOR
      vColor = instanceColor;
    #else
      vColor = vec3(1.0, 0.78, 0.86);
    #endif
    mat3 normalMat = mat3(modelMatrix);
    #ifdef USE_INSTANCING
      normalMat = normalMat * mat3(instanceMatrix);
      vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
    #else
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
    #endif
    vWorldNormal = normalize(normalMat * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const PETAL_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 sunDir = normalize(vec3(0.45, 0.82, 0.35));
    // Soft translucent botanical sunlight wrap (cherry petals glow gently in sun!)
    float wrapDiff = clamp(dot(N, sunDir) * 0.42 + 0.66, 0.30, 1.08);
    // Warm blush gradient from delicate rose base to luminous ivory-pink tips
    vec3 baseTint = mix(vColor * 0.90, mix(vColor, vec3(1.0, 0.985, 0.97), 0.42), smoothstep(0.08, 0.92, vUv.y));
    vec3 col = baseTint * wrapDiff;
    gl_FragColor = vec4(col, uOpacity);
  }
`;

// ---------- 5. Soft Radial-Glow Sunlit Light-Mote Billboard Shader ----------
const MOTE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    #ifdef USE_INSTANCING
      vec4 worldCenter = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float instScale = length(vec3(instanceMatrix[0].x, instanceMatrix[0].y, instanceMatrix[0].z));
    #else
      vec4 worldCenter = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float instScale = 1.0;
    #endif
    vec4 mvCenter = viewMatrix * worldCenter;
    mvCenter.xy += position.xy * instScale;
    gl_Position = projectionMatrix * mvCenter;
  }
`;

const MOTE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r2 = dot(p, p);
    if (r2 > 1.0) discard;
    float r = sqrt(r2);
    // Smooth Gaussian sunlit dew/pollen spark with warm bright pinpoint center + soft halo
    float core = exp(-r2 * 15.0);
    float halo = exp(-r2 * 4.2) * 0.42;
    float edgeFade = smoothstep(1.0, 0.42, r);
    float alpha = (core + halo) * edgeFade * uOpacity;
    if (alpha < 0.015) discard;
    vec3 col = mix(uColor, vec3(1.0, 0.995, 0.97), core * 0.85);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
  }
`;

// ---------- Procedural Geometries ----------

/**
 * Builds a sleek helical tapered wind-stream ribbon (zero sharp box edges!).
 */
function createSlipstreamRibbonGeometry(
  arcRad: number,
  radiusStart: number,
  radiusEnd: number,
  heightSpan: number,
  maxWidth: number,
  segments = 36,
): THREE.BufferGeometry {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const ang = t * arcRad;
    const rad = radiusStart + (radiusEnd - radiusStart) * t;
    const y = (t - 0.5) * heightSpan;
    const taper = Math.sin(t * Math.PI);
    const hw = maxWidth * (0.18 + 0.82 * taper) * 0.5;

    const cx = Math.cos(ang) * rad;
    const cz = Math.sin(ang) * rad;
    // Slight inward aerodynamic bank on the ribbon strip
    const bx = Math.cos(ang) * hw * 0.34;
    const bz = Math.sin(ang) * hw * 0.34;

    const vIdx = i * 2;
    positions[vIdx * 3] = cx - bx;
    positions[vIdx * 3 + 1] = y - hw;
    positions[vIdx * 3 + 2] = cz - bz;

    positions[(vIdx + 1) * 3] = cx + bx;
    positions[(vIdx + 1) * 3 + 1] = y + hw;
    positions[(vIdx + 1) * 3 + 2] = cz + bz;

    uvs[vIdx * 2] = t;
    uvs[vIdx * 2 + 1] = 0;
    uvs[(vIdx + 1) * 2] = t;
    uvs[(vIdx + 1) * 2 + 1] = 1;

    if (i < segments) {
      const a = vIdx;
      const b = vIdx + 1;
      const c = vIdx + 2;
      const d = vIdx + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth, rounded, delicately cupped 18-vertex botanical sakura (cherry-blossom) petal!
 */
function createCuppedSakuraPetalGeometry(): THREE.BufferGeometry {
  // Smooth rounded teardrop silhouette with dainty notched tip & natural bowl cup (0.64× dainty scale)
  const positions = new Float32Array([
    0.0, 0.0, 0.0,            // 0: stem base
    -0.018, 0.020, 0.005,     // 1: lower-left curve
    0.0, 0.028, -0.004,       // 2: lower center
    0.018, 0.020, 0.005,      // 3: lower-right curve
    -0.035, 0.048, 0.010,     // 4: mid-left belly
    0.0, 0.052, -0.006,       // 5: center bowl
    0.035, 0.048, 0.010,      // 6: mid-right belly
    -0.039, 0.076, 0.014,     // 7: upper-left shoulder
    -0.018, 0.075, 0.001,     // 8: upper-left inner
    0.018, 0.075, 0.001,      // 9: upper-right inner
    0.039, 0.076, 0.014,      // 10: upper-right shoulder
    -0.028, 0.095, 0.016,     // 11: left lobe outer tip
    -0.012, 0.098, 0.011,     // 12: left lobe apex
    0.0, 0.084, 0.004,        // 13: delicate sakura notch
    0.012, 0.098, 0.011,      // 14: right lobe apex
    0.028, 0.095, 0.016,      // 15: right lobe outer tip
  ]);
  const uvs = new Float32Array([
    0.5, 0.0,
    0.26, 0.20,
    0.5, 0.28,
    0.74, 0.20,
    0.08, 0.49,
    0.5, 0.53,
    0.92, 0.49,
    0.04, 0.77,
    0.28, 0.76,
    0.72, 0.76,
    0.96, 0.77,
    0.16, 0.96,
    0.35, 1.0,
    0.5, 0.85,
    0.65, 1.0,
    0.84, 0.96,
  ]);
  const indices = [
    // Base fan
    0, 2, 1,
    0, 3, 2,
    // Lower to mid
    1, 2, 4,
    2, 5, 4,
    2, 3, 6,
    2, 6, 5,
    // Mid to upper
    4, 5, 8,
    4, 8, 7,
    5, 6, 9,
    6, 10, 9,
    // Center bridge to notch
    5, 9, 13,
    5, 13, 8,
    // Left rounded lobe
    7, 8, 11,
    8, 12, 11,
    8, 13, 12,
    // Right rounded lobe
    9, 10, 15,
    9, 15, 14,
    9, 14, 13,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface PetalSeed {
  readonly baseAngle: number;
  readonly orbitRadius: number;
  readonly heightOff: number;
  readonly spinSpeed: number;
  readonly driftOut: number;
  readonly driftBack: number;
  readonly driftUp: number;
  readonly scale: number;
  readonly phase: number;
  readonly isSecondary: boolean;
}

interface MoteSeed {
  readonly baseAngle: number;
  readonly radius: number;
  readonly heightOff: number;
  readonly speed: number;
  readonly driftOut: number;
  readonly driftBack: number;
  readonly scale: number;
  readonly phase: number;
}

const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

export interface KazeMorphVfxHandle extends OrigamiMorphVfxHandle {
  reset: () => void;
}

export function createKazeMorphVfx(): KazeMorphVfxHandle {
  const root = new THREE.Group();
  root.name = 'kazeSlipstreamMorphVfxRoot';
  root.visible = false;

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // --- LAYER 1: Airy Swirling Wind-Vapor Shroud (zero bubble rim!) ---
  const cocoonGeo = track(new THREE.SphereGeometry(1.38, 28, 20));
  cocoonGeo.scale(0.96, 0.78, 1.52); // Sleek elongated slipstream envelope
  const cocoonMat = track(
    new THREE.ShaderMaterial({
      vertexShader: COCOON_VERT,
      fragmentShader: COCOON_FRAG,
      uniforms: {
        uWindColor: { value: new THREE.Color(0xffe4c4) },
        uMistColor: { value: new THREE.Color(0xfff9f0) },
        uOpacity: { value: 0 },
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uRelease: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const cocoonMesh = new THREE.Mesh(cocoonGeo, cocoonMat);
  cocoonMesh.position.y = 0.60;
  cocoonMesh.renderOrder = 3;
  root.add(cocoonMesh);

  // --- LAYER 2: 14 Sleek Helical Tapered Slipstream Wind Ribbons ---
  const RIBBON_COUNT = 14;
  const ribbonRoot = new THREE.Group();
  ribbonRoot.position.y = 0.56;
  root.add(ribbonRoot);

  const ribbonMat = track(
    new THREE.ShaderMaterial({
      vertexShader: RIBBON_VERT,
      fragmentShader: RIBBON_FRAG,
      uniforms: {
        uColorA: { value: new THREE.Color(0xffe4c4) },
        uColorB: { value: new THREE.Color(0xfff9f0) },
        uOpacity: { value: 0 },
        uScroll: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const ribbonGeoOuter = track(createSlipstreamRibbonGeometry(Math.PI * 1.75, 1.95, 0.92, 1.32, 0.22, 36));
  const ribbonGeoMid = track(createSlipstreamRibbonGeometry(Math.PI * 1.55, 1.52, 0.72, 1.02, 0.17, 32));
  const ribbonGeoCore = track(createSlipstreamRibbonGeometry(Math.PI * 1.35, 1.15, 0.56, 0.78, 0.13, 28));

  const ribbons: { mesh: THREE.Mesh; baseAngle: number; tiltX: number; tiltZ: number; speedMult: number }[] = [];
  for (let i = 0; i < RIBBON_COUNT; i += 1) {
    const tier = i % 3;
    const geo = tier === 0 ? ribbonGeoOuter : tier === 1 ? ribbonGeoMid : ribbonGeoCore;
    const mesh = new THREE.Mesh(geo, ribbonMat);
    const baseAngle = (i / RIBBON_COUNT) * Math.PI * 2;
    const tiltX = ((i % 3) - 1) * 0.24;
    const tiltZ = (((i + 1) % 3) - 1) * 0.20;
    mesh.renderOrder = 4;
    ribbonRoot.add(mesh);
    ribbons.push({
      mesh,
      baseAngle,
      tiltX,
      tiltZ,
      speedMult: tier === 2 ? 1.32 : tier === 1 ? 1.08 : 0.88,
    });
  }

  // --- LAYER 3: Aerodynamic Vapor-Cone Gust Ring (expands around chassis at apex) ---
  const gustRingGeo = track(new THREE.PlaneGeometry(5.0, 5.0));
  const gustRingMat = track(
    new THREE.ShaderMaterial({
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      uniforms: {
        uWindColor: { value: new THREE.Color(0xffe4c4) },
        uMistColor: { value: new THREE.Color(0xfff9f0) },
        uOpacity: { value: 0 },
        uTime: { value: 0 },
        uRingRadius: { value: 0.45 },
        uRingWidth: { value: 0.13 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const gustRing = new THREE.Mesh(gustRingGeo, gustRingMat);
  gustRing.position.set(0, 0.62, 0.12);
  gustRing.renderOrder = 4;
  root.add(gustRing);

  // --- LAYER 4: Soft Swirling Ground Wind-Current Ring ---
  const groundSwirlGeo = track(new THREE.PlaneGeometry(5.6, 5.6));
  groundSwirlGeo.rotateX(-Math.PI * 0.5);
  const groundSwirlMat = track(
    new THREE.ShaderMaterial({
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      uniforms: {
        uWindColor: { value: new THREE.Color(0xffd7a8) },
        uMistColor: { value: new THREE.Color(0xfff9f0) },
        uOpacity: { value: 0 },
        uTime: { value: 0 },
        uRingRadius: { value: 0.52 },
        uRingWidth: { value: 0.14 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const groundSwirl = new THREE.Mesh(groundSwirlGeo, groundSwirlMat);
  groundSwirl.position.y = 0.06;
  groundSwirl.renderOrder = 2;
  root.add(groundSwirl);

  // --- LAYER 5: 108 Instanced Smooth Rounded 3D Sakura Petals ---
  const PETAL_COUNT = 108;
  const petalGeo = track(createCuppedSakuraPetalGeometry());
  const petalMat = track(
    new THREE.ShaderMaterial({
      vertexShader: PETAL_VERT,
      fragmentShader: PETAL_FRAG,
      uniforms: {
        uOpacity: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, PETAL_COUNT);
  petalInst.frustumCulled = false;
  petalInst.renderOrder = 5;
  root.add(petalInst);

  const petalSeeds: PetalSeed[] = [];
  let seed = 0x9e3779b9;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < PETAL_COUNT; i += 1) {
    petalSeeds.push({
      baseAngle: rand() * Math.PI * 2,
      orbitRadius: 0.78 + rand() * 1.38,
      heightOff: -0.08 + rand() * 1.55,
      spinSpeed: 2.6 + rand() * 2.9,
      driftOut: 1.75 + rand() * 2.2,
      driftBack: 0.25 + rand() * 1.25,
      driftUp: 0.42 + rand() * 1.25,
      scale: 0.82 + rand() * 0.78,
      phase: rand() * Math.PI * 2,
      isSecondary: i % 3 === 0,
    });
  }

  // --- LAYER 6: 64 Soft Radial-Glow Sunlit Light Motes (zero polygonal edges!) ---
  const MOTE_COUNT = 64;
  const moteGeo = track(new THREE.PlaneGeometry(0.14, 0.14));
  const moteMat = track(
    new THREE.ShaderMaterial({
      vertexShader: MOTE_VERT,
      fragmentShader: MOTE_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(0xffe09a) },
        uOpacity: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const moteInst = new THREE.InstancedMesh(moteGeo, moteMat, MOTE_COUNT);
  moteInst.frustumCulled = false;
  moteInst.renderOrder = 5;
  root.add(moteInst);

  const moteSeeds: MoteSeed[] = [];
  for (let i = 0; i < MOTE_COUNT; i += 1) {
    moteSeeds.push({
      baseAngle: rand() * Math.PI * 2,
      radius: 0.65 + rand() * 1.50,
      heightOff: 0.14 + rand() * 1.45,
      speed: 2.3 + rand() * 2.6,
      driftOut: 1.35 + rand() * 1.75,
      driftBack: 0.20 + rand() * 1.10,
      scale: 0.55 + rand() * 0.82,
      phase: rand() * Math.PI * 2,
    });
  }

  const bounceLight = new THREE.PointLight(0xffe4c4, 0, 14, 1.8);
  bounceLight.position.set(0, 1.35, 0);
  root.add(bounceLight);

  // --- Runtime Playback State ---
  let active = false;
  let elapsedSec = 0;
  let activeRating: MorphTimingRating = 'clean';
  let activeTerrain: MorphTerrain = 'road';
  let activeScaleMult = 1;
  let activeLightPeak = 3.5;

  const applyPalette = (rating: MorphTimingRating, terrain: MorphTerrain): void => {
    const pal = resolveKazeMorphPalette(rating, terrain);
    activeScaleMult = pal.scaleMult;
    activeLightPeak = pal.lightPeak;

    cocoonMat.uniforms.uWindColor.value.setHex(pal.windPrimary);
    cocoonMat.uniforms.uMistColor.value.setHex(pal.windMist);
    ribbonMat.uniforms.uColorA.value.setHex(pal.windPrimary);
    ribbonMat.uniforms.uColorB.value.setHex(pal.windMist);
    gustRingMat.uniforms.uWindColor.value.setHex(pal.windPrimary);
    gustRingMat.uniforms.uMistColor.value.setHex(pal.windMist);
    groundSwirlMat.uniforms.uWindColor.value.setHex(pal.groundRing);
    groundSwirlMat.uniforms.uMistColor.value.setHex(pal.windMist);
    moteMat.uniforms.uColor.value.setHex(pal.moteColor);
    bounceLight.color.setHex(pal.windPrimary);

    for (let i = 0; i < PETAL_COUNT; i += 1) {
      _tmpColor.setHex(petalSeeds[i].isSecondary ? pal.petalSecondary : pal.petalPrimary);
      petalInst.setColorAt(i, _tmpColor);
    }
    if (petalInst.instanceColor) {
      petalInst.instanceColor.needsUpdate = true;
    }
  };

  const applyPose = (
    progress: number,
    worldX: number,
    worldY: number,
    worldZ: number,
    yaw: number,
    camera?: THREE.Camera,
  ): void => {
    const p = Math.max(0, Math.min(1, progress));
    const env = computeKazePhaseEnvelopes(p);
    const tSec = p * KAZE_DURATION_SEC;

    root.position.set(worldX, worldY, worldZ);
    root.rotation.set(0, yaw, 0);

    // 1. Airy Swirling Wind-Vapor Shroud: gathers into silky vortex at apex, then dissolves cleanly
    cocoonMesh.visible = env.cocoonOpacity > 0.01;
    if (cocoonMesh.visible) {
      const preGrow = 0.68 + env.gather * 0.36;
      const postExpand = 1.04 + env.release * 0.62;
      const sc = (p < KAZE_SWAP_APEX ? preGrow : postExpand) * activeScaleMult;
      cocoonMesh.scale.set(sc * (1 - env.release * 0.10), sc * 0.92, sc * (1 + env.release * 0.34));
      cocoonMesh.position.set(0, 0.60 + env.release * 0.12, env.release * 0.55);
      cocoonMesh.rotation.y = tSec * 4.2;
      cocoonMat.uniforms.uTime.value = tSec;
      cocoonMat.uniforms.uProgress.value = p;
      cocoonMat.uniforms.uRelease.value = env.release;
      cocoonMat.uniforms.uOpacity.value = env.cocoonOpacity * 0.84;
    }

    // 2. 14 Sleek Helical Slipstream Wind Ribbons: coil inward, then unwind gracefully outward
    ribbonRoot.visible = env.ribbons > 0.01;
    if (ribbonRoot.visible) {
      ribbonMat.uniforms.uOpacity.value = env.ribbons * 0.84;
      ribbonMat.uniforms.uScroll.value = tSec;
      const tightPull = p < KAZE_SWAP_APEX ? 1.18 - env.gather * 0.30 : 0.88 + env.release * 0.88;
      for (let i = 0; i < RIBBON_COUNT; i += 1) {
        const r = ribbons[i];
        r.mesh.rotation.set(
          r.tiltX * (1 - env.release * 0.42),
          r.baseAngle + tSec * 4.8 * r.speedMult,
          r.tiltZ * (1 - env.release * 0.42),
        );
        const wakeStretch = 1 + env.release * 0.42;
        r.mesh.scale.set(
          tightPull * activeScaleMult,
          (0.84 + env.gather * 0.22) * activeScaleMult,
          tightPull * wakeStretch * activeScaleMult,
        );
        r.mesh.position.z = env.release * 0.68;
      }
    }

    // 3. Soft Aerodynamic Gust Ring
    gustRing.visible = env.gustRingAlpha > 0.01;
    if (gustRing.visible) {
      const gScale = (0.55 + env.gustRingProgress * 1.28) * activeScaleMult;
      gustRing.scale.setScalar(gScale);
      gustRing.position.set(0, 0.62, 0.12 + env.gustRingProgress * 0.45);
      if (camera) {
        gustRing.lookAt(camera.position);
      } else {
        gustRing.rotation.set(0, 0, 0);
      }
      gustRingMat.uniforms.uOpacity.value = env.gustRingAlpha * 0.68;
      gustRingMat.uniforms.uTime.value = tSec;
      gustRingMat.uniforms.uRingRadius.value = 0.28 + env.gustRingProgress * 0.56;
      gustRingMat.uniforms.uRingWidth.value = 0.15 - env.gustRingProgress * 0.05;
    }

    // 4. Ground Wind-Swirl Breeze Ring
    groundSwirl.visible = env.groundSwirl > 0.01;
    if (groundSwirl.visible) {
      const grScale = (0.68 + env.gather * 0.22 + env.release * 0.85) * activeScaleMult;
      groundSwirl.scale.setScalar(grScale);
      groundSwirl.rotation.y = tSec * 2.4;
      groundSwirlMat.uniforms.uOpacity.value = env.groundSwirl * 0.58;
      groundSwirlMat.uniforms.uTime.value = tSec;
      groundSwirlMat.uniforms.uRingRadius.value = 0.34 + env.release * 0.50;
      groundSwirlMat.uniforms.uRingWidth.value = 0.16 - env.release * 0.05;
    }

    // 5. 108 Instanced Smooth Rounded 3D Sakura Petals (helical vortex -> camera-safe lateral wake!)
    petalInst.visible = env.petals > 0.01;
    if (petalInst.visible) {
      petalMat.uniforms.uOpacity.value = env.petals;
      for (let i = 0; i < PETAL_COUNT; i += 1) {
        const ps = petalSeeds[i];
        const ang = ps.baseAngle + tSec * ps.spinSpeed * (1 - env.release * 0.40);
        const gatherRad = ps.orbitRadius * (1.22 - env.gather * 0.42);
        const rad = (gatherRad + env.release * env.release * ps.driftOut) * activeScaleMult;
        let px = Math.cos(ang) * rad;
        const pz = Math.sin(ang) * rad + env.release * ps.driftBack;
        // Gently part trailing petals laterally away from chase-camera center sightline
        if (pz > 0.9 && Math.abs(px) < 1.05) {
          px += (px >= 0 ? 1 : -1) * (1.05 - Math.abs(px)) * 0.68 * (0.35 + env.release * 0.65);
        }
        const py =
          0.34 +
          ps.heightOff * (0.72 + env.gather * 0.28) +
          env.release * ps.driftUp +
          Math.sin(tSec * 6.5 + ps.phase) * 0.14;

        _dummy.position.set(px, py, pz);
        // Natural aerodynamic petal flutter & bank into airflow
        _dummy.rotation.set(
          Math.sin(tSec * 7.2 + ps.phase) * 1.12,
          ang + Math.PI * 0.5,
          Math.cos(tSec * 5.8 + ps.phase) * 0.92,
        );
        const s = ps.scale * activeScaleMult * (0.58 + 0.42 * Math.sin(p * Math.PI));
        _dummy.scale.setScalar(s);
        _dummy.updateMatrix();
        petalInst.setMatrixAt(i, _dummy.matrix);
      }
      petalInst.instanceMatrix.needsUpdate = true;
    }

    // 6. 64 Delicate Soft Radial-Glow Sunlit Light Motes + Soft Warm Daylight Bounce
    moteInst.visible = env.motes > 0.01;
    if (moteInst.visible) {
      moteMat.uniforms.uOpacity.value = env.motes * 0.88;
      for (let i = 0; i < MOTE_COUNT; i += 1) {
        const ms = moteSeeds[i];
        const ang = ms.baseAngle + tSec * ms.speed;
        const rad = (ms.radius * (1.14 - env.gather * 0.28) + env.release * ms.driftOut) * activeScaleMult;
        let mx = Math.cos(ang) * rad;
        const mz = Math.sin(ang) * rad + env.release * ms.driftBack;
        if (mz > 0.9 && Math.abs(mx) < 0.9) {
          mx += (mx >= 0 ? 1 : -1) * (0.9 - Math.abs(mx)) * 0.65;
        }
        const my = 0.28 + ms.heightOff + env.release * 0.82 + Math.sin(tSec * 5.5 + ms.phase) * 0.12;
        _dummy.position.set(mx, my, mz);
        _dummy.rotation.set(0, 0, 0);
        const twinkle = 0.52 + 0.48 * Math.sin(tSec * 14.0 + ms.phase * 3.0);
        _dummy.scale.setScalar(ms.scale * (0.48 + twinkle * 0.72) * env.motes);
        _dummy.updateMatrix();
        moteInst.setMatrixAt(i, _dummy.matrix);
      }
      moteInst.instanceMatrix.needsUpdate = true;
    }

    bounceLight.intensity = env.light * activeLightPeak;
  };

  const reset = (): void => {
    active = false;
    elapsedSec = 0;
    root.visible = false;
    bounceLight.intensity = 0;
  };

  const trigger = (
    worldX: number,
    worldY: number,
    worldZ: number,
    yaw: number,
    rating: MorphTimingRating,
    terrain: MorphTerrain = 'road',
  ): void => {
    active = true;
    elapsedSec = 0;
    activeRating = rating;
    activeTerrain = terrain;
    applyPalette(rating, terrain);
    root.visible = true;
    applyPose(0.01, worldX, worldY, worldZ, yaw);
  };

  const update = (
    dt: number,
    followX: number,
    followY: number,
    followZ: number,
    followYaw: number,
    camera?: THREE.Camera,
  ): void => {
    if (!active) return;
    elapsedSec += Math.min(0.05, Math.max(0.001, dt));
    const progress = elapsedSec / KAZE_DURATION_SEC;
    if (progress >= 1) {
      reset();
      return;
    }
    applyPose(progress, followX, followY, followZ, followYaw, camera);
  };

  const poseAtProgress = (
    progress: number,
    worldX: number,
    worldY: number,
    worldZ: number,
    yaw: number,
    rating: MorphTimingRating,
    terrain: MorphTerrain,
    camera?: THREE.Camera,
  ): void => {
    const p = Math.max(0, Math.min(1, progress));
    active = p > 0 && p < 1;
    elapsedSec = p * KAZE_DURATION_SEC;
    activeRating = rating;
    activeTerrain = terrain;
    applyPalette(rating, terrain);
    root.visible = active;
    if (active) {
      applyPose(p, worldX, worldY, worldZ, yaw, camera);
    } else {
      bounceLight.intensity = 0;
    }
  };

  const getProgress = (): number => (active ? Math.min(1, elapsedSec / KAZE_DURATION_SEC) : 0);

  const getCameraChoreography = (): MorphCameraChoreography =>
    active ? computeKazeCameraChoreography(getProgress(), activeRating) : { fovOffsetDeg: 0, rollKickRad: 0, shakeIntensity: 0 };

  const dispose = (): void => {
    reset();
    for (let i = 0; i < disposables.length; i += 1) {
      disposables[i].dispose();
    }
  };

  return {
    root,
    isActive: () => active,
    getProgress,
    getRating: () => activeRating,
    getCameraChoreography,
    trigger,
    update,
    poseAtProgress,
    reset,
    dispose,
  };
}
