import * as THREE from 'three';
import type { MorphTerrain } from '../game/deliverySettings';
import type { MorphTimingRating } from '../game/deliveryMorphSystem';
import {
  ORIGAMI_DURATION_SEC,
  ORIGAMI_SWAP_APEX,
  computeMorphCameraChoreography,
  computeMorphPhaseEnvelopes,
  computeOrigamiHingeKinematics,
  computeOrigamiVehicleScale,
  resolveMorphVfxPalette,
  type MorphCameraChoreography,
} from './origamiMorphChoreography';

export {
  ORIGAMI_DURATION_SEC,
  ORIGAMI_SWAP_APEX,
  computeMorphCameraChoreography,
  computeOrigamiHingeKinematics,
  computeOrigamiVehicleScale,
};

// ---------------------------------------------------------------------------
// Fuyukaze — Museum-Grade Tactile Physical Origami Morph VFX
// Pure solid opaque two-tone Japanese Kami / Washi paper — ZERO neon spells,
// ZERO muddy cellophane transparency, ZERO bulky cardboard tape bands!
//   1. Precision 2-Tier Articulated 8-Petal Origami Lotus Folding Sculpture
//      (snow-ivory Kozo backs + dyed Kami fronts + crisp ink crease edges)
//   2. Sculptural Faceted Kusudama Origami Star Core locking cleanly at apex
//   3. 16-Pleat Pop-Up Book Ground Origami Fan + Outward Unfolding Paper Rose
//   4. 60 Articulated Flapping-Wing 3D Japanese Tsuru Origami Cranes
//   5. 72 Fluttering V-Creased Kamifubuki Origami Paper Squares
// ---------------------------------------------------------------------------

const ORIGAMI_PETAL_COUNT = 8;
const GROUND_FAN_PLEATS = 16;
const GROUND_RIPPLE_FLAPS = 12;
const ORIGAMI_CRANE_COUNT = 60;
const KAMIFUBUKI_COUNT = 72;

interface CraneSeed {
  dirX: number;
  dirY: number;
  dirZ: number;
  radius: number;
  scale: number;
  phase: number;
  glideLift: number;
  colorSlot: 0 | 1 | 2 | 3;
}

interface KamifubukiSeed {
  dirX: number;
  dirY: number;
  dirZ: number;
  radius: number;
  speedMult: number;
  scale: number;
  phase: number;
  flutterFreq: number;
  spinX: number;
  spinY: number;
  colorSlot: 0 | 1 | 2 | 3;
}

interface ArticulatedLotusPetal {
  readonly holder: THREE.Group;
  readonly baseHinge: THREE.Group;
  readonly tipHinge: THREE.Group;
  readonly phaseOffset: number;
}

// ---------- Smooth Procedural Japanese Tant / Washi Paper Texture ----------
function createCrispWashiTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    let seed = 0x4f1bbcdc;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    // Whisper-fine Tant cross-laid linen embossing (reads super crisp, never noisy or dirty!)
    for (let y = 0; y < size; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(235,230,220,0.16)' : 'rgba(255,255,255,0.18)';
      ctx.fillRect(0, y, size, 1.5);
    }
    for (let x = 0; x < size; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? 'rgba(232,226,216,0.14)' : 'rgba(255,255,255,0.15)';
      ctx.fillRect(x, 0, 1.5, size);
    }

    // Fine translucent kozo mulberry fibers
    ctx.lineCap = 'round';
    for (let i = 0; i < 65; i += 1) {
      const x0 = rand() * size;
      const y0 = rand() * size;
      const ang = rand() * Math.PI * 2;
      const len = 10 + rand() * 18;
      const cx = x0 + Math.cos(ang + 0.25) * len * 0.5;
      const cy = y0 + Math.sin(ang + 0.25) * len * 0.5;
      const x1 = x0 + Math.cos(ang) * len;
      const y1 = y0 + Math.sin(ang) * len;
      ctx.strokeStyle = 'rgba(224,216,200,0.18)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.8, 1.8);
  tex.needsUpdate = true;
  return tex;
}

// ---------- 1. Solid Opaque Two-Tone Japanese Kami Origami Paper Shader ----------
const WASHI_PAPER_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vViewPos;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vec4 mvPos = viewMatrix * worldPos;
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const WASHI_PAPER_FRAG = /* glsl */ `
  uniform sampler2D uPaperMap;
  uniform vec3 uFrontColor;
  uniform vec3 uBackColor;
  uniform vec3 uGoldFoil;
  uniform vec3 uInkColor;
  uniform float uFoilMix;
  uniform float uApexGlint;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vViewPos;
  varying vec3 vWorldPos;

  void main() {
    // Razor-sharp flat-faceted origami normal per triangle
    vec3 crossN = cross(dFdx(vWorldPos), dFdy(vWorldPos));
    vec3 N = length(crossN) > 1e-5 ? normalize(crossN) : normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;

    vec3 V = normalize(vViewPos);
    vec3 L = normalize(vec3(0.48, 0.84, 0.45));

    vec3 paperGrain = texture2D(uPaperMap, vUv * 1.6).rgb;

    // Two-tone Kami origami paper: vibrant dyed front vs crisp snow-ivory underside!
    vec3 baseCol = gl_FrontFacing ? uFrontColor : uBackColor;
    baseCol *= mix(vec3(1.0), paperGrain, 0.45);

    // Bright studio daylight lighting (keeps handmade paper luminous & crisp, NEVER muddy brown!)
    float ndl = max(dot(N, L), 0.0);
    float diffuse = 0.78 + 0.30 * ndl;
    float skyBounce = N.y * 0.5 + 0.5;
    vec3 studioTint = mix(vec3(0.90, 0.93, 1.02), vec3(1.05, 1.03, 0.99), skyBounce);

    // Smooth brushed metallic Kinpaku gold-leaf sheen on Perfect panels (NO pixelated squares!)
    float foilSheen = 0.0;
    if (gl_FrontFacing && uFoilMix > 0.05) {
      vec3 H = normalize(L + V);
      foilSheen = pow(max(dot(N, H), 0.0), 12.0) * uFoilMix * 0.34;
    }

    // Crisp origami mountain/valley crease diagram lines printed delicately onto each panel:
    // 1. Center vertical mountain crease (x = 0.5)
    float centerDist = abs(vUv.x - 0.5) * 2.0;
    float centerCrease = smoothstep(0.032, 0.0, centerDist);
    // 2. Fine diagonal origami fold guide lines (45-degree classic crane fold pattern!)
    float diagA = abs((vUv.x - 0.5) * 1.4 - (vUv.y - 0.35));
    float diagB = abs(-(vUv.x - 0.5) * 1.4 - (vUv.y - 0.35));
    float diagCrease = smoothstep(0.024, 0.0, min(diagA, diagB)) * 0.35;
    // 3. Soft subtle fold-valley ambient occlusion right at the hinge root (vUv.y near 0)
    float hingeAO = 0.86 + 0.14 * smoothstep(0.0, 0.18, vUv.y);

    vec3 col = baseCol * diffuse * studioTint * hingeAO;
    col += uGoldFoil * foilSheen;
    col = mix(col, uInkColor, clamp(centerCrease * 0.28 + diagCrease * 0.22, 0.0, 0.42));

    // Delicate warm sunlit rim along crisp cut paper edge
    float edgeRim = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.8);
    col += uBackColor * edgeRim * (0.14 + uApexGlint * 0.16);
    // Refined gold-leaf glint strictly on the crease line at fold-lock apex
    col += uGoldFoil * centerCrease * uApexGlint * 0.35;

    gl_FragColor = vec4(col, 1.0);
  }
`;

// ---------- 2. Bright Crisp Flapping-Wing 3D Japanese Tsuru Origami Crane Shader ----------
const CRANE_VERT = /* glsl */ `
  attribute float aPhase;
  uniform float uFlapTime;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vInstColor;
  varying vec3 vWorldNormal;

  void main() {
    vec3 pos = position;
    // Authentic articulated origami crane wing flapping along the shoulder crease (|x| > 0.06)!
    float wingSpan = max(0.0, abs(pos.x) - 0.06);
    if (wingSpan > 0.0) {
      float flapAngle = sin(uFlapTime * 16.0 + aPhase) * 0.65;
      float s = sin(flapAngle);
      float c = cos(flapAngle);
      float sx = pos.x >= 0.0 ? 1.0 : -1.0;
      float rx = abs(pos.x) - 0.06;
      float ry = pos.y - 0.04;
      pos.x = sx * (0.06 + rx * c - ry * s);
      pos.y = 0.04 + rx * s + ry * c;
    }

    vLocalPos = position;
    #ifdef USE_INSTANCING_COLOR
      vInstColor = instanceColor;
    #else
      vInstColor = vec3(1.0, 0.99, 0.96);
    #endif

    mat4 instM = modelMatrix * instanceMatrix;
    vec4 worldPos = instM * vec4(pos, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(instM) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CRANE_FRAG = /* glsl */ `
  uniform vec3 uBackColor;
  uniform vec3 uInkColor;

  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vInstColor;
  varying vec3 vWorldNormal;

  void main() {
    vec3 crossN = cross(dFdx(vWorldPos), dFdy(vWorldPos));
    vec3 N = length(crossN) > 1e-5 ? normalize(crossN) : normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;

    vec3 L = normalize(vec3(0.48, 0.86, 0.42));
    // Bright cheerful daylight paper bounce so ZERO cranes ever look black or muddy!
    float diff = 0.78 + 0.30 * max(dot(N, L), 0.0);
    float skyFill = N.y * 0.5 + 0.5;
    vec3 envTint = mix(vec3(0.90, 0.93, 1.02), vec3(1.06, 1.04, 0.99), skyFill);

    vec3 col = (gl_FrontFacing ? vInstColor : uBackColor) * diff * envTint;

    // Crisp shoulder fold crease line along |x| = 0.075
    float shoulderFold = smoothstep(0.022, 0.0, abs(abs(vLocalPos.x) - 0.075));
    col = mix(col, uInkColor, shoulderFold * 0.36);

    gl_FragColor = vec4(col, 1.0);
  }
`;

// ---------- 3. Soft Ground Paper Contact Shadow ----------
const SHADOW_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHADOW_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float r = length((vUv - 0.5) * 2.0);
    float a = smoothstep(1.0, 0.15, r) * uOpacity;
    if (a < 0.005) discard;
    gl_FragColor = vec4(0.11, 0.13, 0.17, a);
  }
`;

// ---------- Clean Precision Origami Geometries ----------

/**
 * Tier 1 Base Lotus Petal: crisp diamond-kite paper sheet hinged along y = 0
 * with a clean mountain crease down x = 0 and top fold hinge at y = 0.96.
 */
function createLotusBasePetalGeometry(): THREE.BufferGeometry {
  const positions = new Float32Array([
    // Left half-facet
    -0.34, 0.0, 0.0,
    0.0, 0.0, -0.09,
    -0.56, 0.96, 0.05,

    0.0, 0.0, -0.09,
    0.0, 0.96, -0.14,
    -0.56, 0.96, 0.05,

    // Right half-facet
    0.0, 0.0, -0.09,
    0.34, 0.0, 0.0,
    0.56, 0.96, 0.05,

    0.0, 0.0, -0.09,
    0.56, 0.96, 0.05,
    0.0, 0.96, -0.14,
  ]);
  const uvs = new Float32Array([
    0.12, 0.0, 0.5, 0.0, 0.0, 1.0,
    0.5, 0.0, 0.5, 1.0, 0.0, 1.0,
    0.5, 0.0, 0.88, 0.0, 1.0, 1.0,
    0.5, 0.0, 1.0, 1.0, 0.5, 1.0,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tier 2 Pointed Origami Crown Tip: hinged flush onto Tier 1's top crease (y = 0)
 * tapering smoothly into a crisp origami lotus peak at y = 1.04!
 */
function createLotusTipFlapGeometry(): THREE.BufferGeometry {
  const positions = new Float32Array([
    -0.56, 0.0, 0.05,
    0.0, 0.0, -0.14,
    0.0, 1.04, 0.04,

    0.0, 0.0, -0.14,
    0.56, 0.0, 0.05,
    0.0, 1.04, 0.04,
  ]);
  const uvs = new Float32Array([
    0.0, 0.0, 0.5, 0.0, 0.5, 1.0,
    0.5, 0.0, 1.0, 0.0, 0.5, 1.0,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Clean Geometric Kusudama Origami Star Core (24 crisp faceted paper triangles).
 */
function createKusudamaStarGeometry(): THREE.BufferGeometry {
  const verts: number[] = [];
  const uvs: number[] = [];
  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
  ) => {
    verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uvs.push(0.5, 1.0, 0.0, 0.0, 1.0, 0.0);
  };

  const tip = 1.18;
  const waist = 0.44;
  const baseOffset = 0.42;
  const dirs: [number, number, number][] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  const tangents: [[number, number, number], [number, number, number]][] = [
    [[0, 1, 0], [0, 0, 1]],
    [[0, 1, 0], [0, 0, -1]],
    [[1, 0, 0], [0, 0, -1]],
    [[1, 0, 0], [0, 0, 1]],
    [[1, 0, 0], [0, 1, 0]],
    [[-1, 0, 0], [0, 1, 0]],
  ];

  for (let d = 0; d < 6; d += 1) {
    const n = dirs[d];
    const [u, v] = tangents[d];
    const apex: [number, number, number] = [n[0] * tip, n[1] * tip, n[2] * tip];
    const c0: [number, number, number] = [
      n[0] * baseOffset + (u[0] + v[0]) * waist,
      n[1] * baseOffset + (u[1] + v[1]) * waist,
      n[2] * baseOffset + (u[2] + v[2]) * waist,
    ];
    const c1: [number, number, number] = [
      n[0] * baseOffset + (-u[0] + v[0]) * waist,
      n[1] * baseOffset + (-u[1] + v[1]) * waist,
      n[2] * baseOffset + (-u[2] + v[2]) * waist,
    ];
    const c2: [number, number, number] = [
      n[0] * baseOffset + (-u[0] - v[0]) * waist,
      n[1] * baseOffset + (-u[1] - v[1]) * waist,
      n[2] * baseOffset + (-u[2] - v[2]) * waist,
    ];
    const c3: [number, number, number] = [
      n[0] * baseOffset + (u[0] - v[0]) * waist,
      n[1] * baseOffset + (u[1] - v[1]) * waist,
      n[2] * baseOffset + (u[2] - v[2]) * waist,
    ];
    pushTri(apex, c0, c1);
    pushTri(apex, c1, c2);
    pushTri(apex, c2, c3);
    pushTri(apex, c3, c0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Clean Pop-Up Book Ground Origami Fan Triangle with crisp central mountain ridge.
 */
function createGroundFanPleatGeometry(): THREE.BufferGeometry {
  const positions = new Float32Array([
    -0.42, 0.0, 0.0,
    0.0, 0.0, -0.09,
    0.0, 1.38, 0.06,

    0.0, 0.0, -0.09,
    0.42, 0.0, 0.0,
    0.0, 1.38, 0.06,
  ]);
  const uvs = new Float32Array([
    0.0, 0.0, 0.5, 0.0, 0.5, 1.0,
    0.5, 0.0, 1.0, 0.0, 0.5, 1.0,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Genuine 3D Sculpted Japanese Tsuru Origami Crane Geometry with wide flapping wings,
 * peaked folded body, angled neck, downward beak head, and swept tail!
 */
function createTrueOrigamiCraneGeometry(): THREE.BufferGeometry {
  const positions = new Float32Array([
    // Left Wing (hinges along x = -0.06)
    -0.06, 0.04, -0.18,
    -0.64, 0.14, 0.05,
    -0.06, 0.03, 0.18,

    // Right Wing (hinges along x = +0.06)
    0.06, 0.04, -0.18,
    0.06, 0.03, 0.18,
    0.64, 0.14, 0.05,

    // Peaked Origami Body Left & Right
    0.0, 0.20, 0.0,
    -0.06, 0.04, -0.18,
    -0.06, 0.03, 0.18,

    0.0, 0.20, 0.0,
    0.06, 0.03, 0.18,
    0.06, 0.04, -0.18,

    // Underbody Keel Left & Right
    0.0, -0.08, 0.0,
    -0.06, 0.03, 0.18,
    -0.06, 0.04, -0.18,

    0.0, -0.08, 0.0,
    0.06, 0.04, -0.18,
    0.06, 0.03, 0.18,

    // Upright Origami Neck
    -0.05, 0.04, -0.17,
    0.05, 0.04, -0.17,
    0.0, 0.35, -0.45,

    // Folded Crane Head / Beak
    -0.032, 0.29, -0.40,
    0.032, 0.29, -0.40,
    0.0, 0.24, -0.58,

    // Upturned Pointed Tail
    -0.05, 0.03, 0.17,
    0.0, 0.32, 0.47,
    0.05, 0.03, 0.17,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Miniature V-Creased Origami Kamifubuki Square creased along its diagonal.
 */
function createFoldedKamifubukiGeometry(): THREE.BufferGeometry {
  const s = 0.135;
  const foldZ = 0.055;
  const positions = new Float32Array([
    0.0, s, 0.0,
    -s, 0.0, foldZ,
    0.0, -s, 0.0,

    0.0, s, 0.0,
    0.0, -s, 0.0,
    s, 0.0, foldZ,
  ]);
  const uvs = new Float32Array([
    0.5, 1.0, 0.0, 0.5, 0.5, 0.0,
    0.5, 1.0, 0.5, 0.0, 1.0, 0.5,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

export interface OrigamiMorphVfxHandle {
  readonly root: THREE.Group;
  readonly isActive: () => boolean;
  readonly getProgress: () => number;
  readonly getRating: () => MorphTimingRating;
  readonly getCameraChoreography: () => MorphCameraChoreography;
  trigger: (
    worldX: number,
    worldY: number,
    worldZ: number,
    yaw: number,
    rating: MorphTimingRating,
    terrain?: MorphTerrain,
  ) => void;
  update: (
    dt: number,
    followX: number,
    followY: number,
    followZ: number,
    followYaw: number,
    camera?: THREE.Camera,
  ) => void;
  poseAtProgress: (
    progress: number,
    worldX: number,
    worldY: number,
    worldZ: number,
    yaw: number,
    rating: MorphTimingRating,
    terrain: MorphTerrain,
    camera?: THREE.Camera,
  ) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

export function createOrigamiMorphVfx(): OrigamiMorphVfxHandle {
  const root = new THREE.Group();
  root.name = 'origamiMorphVfxRoot';
  root.visible = false;

  const paperTex = createCrispWashiTexture();

  // 100% SOLID OPAQUE crisp handmade Japanese Kami origami paper (NO muddy transparency!)
  const makeSolidWashiMat = (
    frontHex: number,
    backHex: number,
    foilMix: number,
  ): THREE.ShaderMaterial =>
    new THREE.ShaderMaterial({
      uniforms: {
        uPaperMap: { value: paperTex },
        uFrontColor: { value: new THREE.Color(frontHex) },
        uBackColor: { value: new THREE.Color(backHex) },
        uGoldFoil: { value: new THREE.Color(0xf5c84c) },
        uInkColor: { value: new THREE.Color(0x24201c) },
        uFoilMix: { value: foilMix },
        uApexGlint: { value: 0 },
      },
      vertexShader: WASHI_PAPER_VERT,
      fragmentShader: WASHI_PAPER_FRAG,
      transparent: false,
      depthWrite: true,
      side: THREE.DoubleSide,
    });

  // High-contrast traditional Kami paper pairs: Snow-Ivory vs Dyed Color vs Gold Leaf!
  const ivoryFrontMat = makeSolidWashiMat(0xfffcf4, 0xf25238, 0.14);
  const primaryFrontMat = makeSolidWashiMat(0xf25238, 0xfffcf4, 0.25);
  const secondaryFrontMat = makeSolidWashiMat(0x3b86e0, 0xfffcf4, 0.12);

  const inkCreaseMat = new THREE.LineBasicMaterial({
    color: 0x24201c,
    transparent: false,
  });

  // =========================================================================
  // LAYER 1: Clean Precision 2-Tier 8-Petal Articulated Origami Lotus Shell
  // =========================================================================
  const lotusGroup = new THREE.Group();
  root.add(lotusGroup);

  const basePetalGeo = createLotusBasePetalGeometry();
  const tipFlapGeo = createLotusTipFlapGeometry();
  const baseEdgeGeo = new THREE.EdgesGeometry(basePetalGeo, 10);
  const tipEdgeGeo = new THREE.EdgesGeometry(tipFlapGeo, 10);

  const petals: ArticulatedLotusPetal[] = [];

  for (let i = 0; i < ORIGAMI_PETAL_COUNT; i += 1) {
    const angle = (i / ORIGAMI_PETAL_COUNT) * Math.PI * 2;
    // Crisp high-contrast alternation: Snow-Ivory petals framed by Vivid Colored / Gold-Leaf petals!
    const baseMat =
      i % 2 === 0 ? ivoryFrontMat : i % 4 === 1 ? primaryFrontMat : secondaryFrontMat;
    const tipMat = i % 2 === 0 ? primaryFrontMat : ivoryFrontMat;

    const holder = new THREE.Group();
    holder.rotation.y = angle;

    const baseHinge = new THREE.Group();
    baseHinge.position.set(0, -0.52, 0.95);
    const baseMesh = new THREE.Mesh(basePetalGeo, baseMat);
    baseMesh.add(new THREE.LineSegments(baseEdgeGeo, inkCreaseMat));
    baseHinge.add(baseMesh);

    const tipHinge = new THREE.Group();
    tipHinge.position.set(0, 0.96, -0.05);
    const tipMesh = new THREE.Mesh(tipFlapGeo, tipMat);
    tipMesh.add(new THREE.LineSegments(tipEdgeGeo, inkCreaseMat));
    tipHinge.add(tipMesh);

    baseHinge.add(tipHinge);
    holder.add(baseHinge);
    lotusGroup.add(holder);

    petals.push({
      holder,
      baseHinge,
      tipHinge,
      phaseOffset: (i % 2) * 0.08,
    });
  }

  // Sculptural Faceted Kusudama Star Core (crisp solid ivory & dyed origami star at exact apex!)
  const kusudamaGeo = createKusudamaStarGeometry();
  const kusudamaEdgeGeo = new THREE.EdgesGeometry(kusudamaGeo, 12);
  const kusudamaMesh = new THREE.Mesh(kusudamaGeo, ivoryFrontMat);
  kusudamaMesh.add(new THREE.LineSegments(kusudamaEdgeGeo, inkCreaseMat));
  root.add(kusudamaMesh);

  // Subtle warm paper bounce light
  const bounceLight = new THREE.PointLight(0xfff5e0, 0, 14, 1.8);
  bounceLight.position.set(0, 0.7, 0);
  root.add(bounceLight);

  // =========================================================================
  // LAYER 2: 16-Pleat Pop-Up Book Ground Origami Fan + Unfolding Paper Rose
  // =========================================================================
  const groundFanGroup = new THREE.Group();
  groundFanGroup.position.set(0, -0.72, 0);
  root.add(groundFanGroup);

  const fanPleatGeo = createGroundFanPleatGeometry();
  const fanPleatEdgeGeo = new THREE.EdgesGeometry(fanPleatGeo, 10);
  const fanPleatPivots: THREE.Group[] = [];

  for (let i = 0; i < GROUND_FAN_PLEATS; i += 1) {
    const holder = new THREE.Group();
    holder.rotation.y = (i / GROUND_FAN_PLEATS) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.set(0, 0, 0.92);
    const mat =
      i % 2 === 0 ? ivoryFrontMat : i % 4 === 1 ? primaryFrontMat : secondaryFrontMat;
    const mesh = new THREE.Mesh(fanPleatGeo, mat);
    mesh.add(new THREE.LineSegments(fanPleatEdgeGeo, inkCreaseMat));
    pivot.add(mesh);
    holder.add(pivot);
    groundFanGroup.add(holder);
    fanPleatPivots.push(pivot);
  }

  // Outer Unfolding Ground Paper Rose Flaps (pops open radially across the ground post-apex!)
  const groundRippleGroup = new THREE.Group();
  groundRippleGroup.position.set(0, -0.71, 0);
  root.add(groundRippleGroup);
  const ripplePivots: THREE.Group[] = [];

  for (let i = 0; i < GROUND_RIPPLE_FLAPS; i += 1) {
    const holder = new THREE.Group();
    holder.rotation.y = ((i + 0.5) / GROUND_RIPPLE_FLAPS) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.set(0, 0, 1.45);
    const mat = i % 2 === 0 ? primaryFrontMat : ivoryFrontMat;
    const mesh = new THREE.Mesh(fanPleatGeo, mat);
    mesh.scale.set(0.76, 0.84, 0.76);
    mesh.add(new THREE.LineSegments(fanPleatEdgeGeo, inkCreaseMat));
    pivot.add(mesh);
    holder.add(pivot);
    groundRippleGroup.add(holder);
    ripplePivots.push(pivot);
  }

  // Crisp soft contact shadow grounding the pop-up paper sculpture on the road
  const shadowGeo = new THREE.PlaneGeometry(5.2, 5.2);
  const shadowMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: SHADOW_VERT,
    fragmentShader: SHADOW_FRAG,
    transparent: true,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI * 0.5;
  contactShadow.position.y = -0.74;
  root.add(contactShadow);

  // =========================================================================
  // LAYER 3: 60 Articulated Flapping-Wing 3D Japanese Tsuru Origami Cranes
  // =========================================================================
  const craneGeo = createTrueOrigamiCraneGeometry();
  const cranePhases = new Float32Array(ORIGAMI_CRANE_COUNT);
  const craneSeeds: CraneSeed[] = [];

  for (let i = 0; i < ORIGAMI_CRANE_COUNT; i += 1) {
    const t = (i + 0.5) / ORIGAMI_CRANE_COUNT;
    const phi = Math.acos(1 - 2 * t);
    const theta = i * 2.3999632;
    let dx = Math.sin(phi) * Math.cos(theta);
    const dy = Math.cos(phi) * 0.54 + 0.40;
    let dz = Math.sin(phi) * Math.sin(theta);

    // Keep cranes gracefully framing the sides & sky, clear of the rear chase camera lens
    if (dz > 0.22 && Math.abs(dx) < 0.58) {
      dx = (dx >= 0 ? 1 : -1) * 0.76;
      dz *= 0.34;
    }

    const phase = i * 0.47;
    cranePhases[i] = phase;
    craneSeeds.push({
      dirX: dx,
      dirY: dy,
      dirZ: dz,
      radius: 2.35 + (i % 6) * 0.46,
      scale: 0.56 + (i % 4) * 0.13,
      phase,
      glideLift: 0.38 + (i % 5) * 0.14,
      colorSlot: (i % 4) as 0 | 1 | 2 | 3,
    });
  }
  craneGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(cranePhases, 1));

  const craneMat = new THREE.ShaderMaterial({
    uniforms: {
      uFlapTime: { value: 0 },
      uBackColor: { value: new THREE.Color(0xfffcf4) },
      uInkColor: { value: new THREE.Color(0x24201c) },
    },
    vertexShader: CRANE_VERT,
    fragmentShader: CRANE_FRAG,
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  const cranes = new THREE.InstancedMesh(craneGeo, craneMat, ORIGAMI_CRANE_COUNT);
  cranes.frustumCulled = false;
  root.add(cranes);

  // =========================================================================
  // LAYER 4: 72 Fluttering V-Creased Kamifubuki Paper Squares
  // =========================================================================
  const kamiGeo = createFoldedKamifubukiGeometry();
  const kamiMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: paperTex,
    roughness: 0.78,
    metalness: 0.04,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const kamifubuki = new THREE.InstancedMesh(kamiGeo, kamiMat, KAMIFUBUKI_COUNT);
  kamifubuki.frustumCulled = false;
  root.add(kamifubuki);

  const kamiSeeds: KamifubukiSeed[] = [];
  for (let i = 0; i < KAMIFUBUKI_COUNT; i += 1) {
    const t = (i + 0.5) / KAMIFUBUKI_COUNT;
    const phi = Math.acos(1 - 2 * t);
    const theta = i * 2.3999632 + 1.1;
    let dx = Math.sin(phi) * Math.cos(theta);
    const dy = Math.cos(phi) * 0.62 + 0.28;
    let dz = Math.sin(phi) * Math.sin(theta);
    if (dz > 0.24 && Math.abs(dx) < 0.56) {
      dx = (dx >= 0 ? 1 : -1) * 0.74;
      dz *= 0.34;
    }
    kamiSeeds.push({
      dirX: dx,
      dirY: dy,
      dirZ: dz,
      radius: 2.2 + (i % 7) * 0.44,
      speedMult: 0.76 + (i % 5) * 0.16,
      scale: 0.62 + (i % 4) * 0.18,
      phase: i * 0.39,
      flutterFreq: 10.5 + (i % 5) * 2.5,
      spinX: (i % 2 === 0 ? 1 : -1) * (3.0 + (i % 4)),
      spinY: (i % 3 === 0 ? 1 : -1) * (3.8 + (i % 3)),
      colorSlot: (i % 4) as 0 | 1 | 2 | 3,
    });
  }

  let active = false;
  let elapsed = 0;
  let activeScaleMult = 1.0;
  let activeLightPeak = 5.0;
  let activeRating: MorphTimingRating = 'clean';

  const applyPalette = (rating: MorphTimingRating, terrain: MorphTerrain): void => {
    const pal = resolveMorphVfxPalette(rating, terrain);
    activeRating = rating;
    activeScaleMult = pal.scaleMult;
    activeLightPeak = pal.lightPeak;

    ivoryFrontMat.uniforms.uFrontColor.value.setHex(pal.paper);
    ivoryFrontMat.uniforms.uBackColor.value.setHex(pal.primary);
    ivoryFrontMat.uniforms.uGoldFoil.value.setHex(pal.prismRim);
    ivoryFrontMat.uniforms.uInkColor.value.setHex(pal.ink);
    ivoryFrontMat.uniforms.uFoilMix.value = pal.foilFactor * 0.3;

    primaryFrontMat.uniforms.uFrontColor.value.setHex(pal.primary);
    primaryFrontMat.uniforms.uBackColor.value.setHex(pal.paper);
    primaryFrontMat.uniforms.uGoldFoil.value.setHex(pal.prismRim);
    primaryFrontMat.uniforms.uInkColor.value.setHex(pal.ink);
    primaryFrontMat.uniforms.uFoilMix.value = pal.foilFactor;

    secondaryFrontMat.uniforms.uFrontColor.value.setHex(pal.secondary);
    secondaryFrontMat.uniforms.uBackColor.value.setHex(pal.paper);
    secondaryFrontMat.uniforms.uGoldFoil.value.setHex(pal.prismRim);
    secondaryFrontMat.uniforms.uInkColor.value.setHex(pal.ink);
    secondaryFrontMat.uniforms.uFoilMix.value = pal.foilFactor * 0.45;

    inkCreaseMat.color.setHex(pal.ink);
    craneMat.uniforms.uBackColor.value.setHex(pal.paper);
    craneMat.uniforms.uInkColor.value.setHex(pal.ink);
    bounceLight.color.setHex(pal.coreHot);

    for (let i = 0; i < ORIGAMI_CRANE_COUNT; i += 1) {
      const slot = craneSeeds[i].colorSlot;
      // 50% crisp snow-ivory cranes + 50% bright dyed Kami cranes for unmistakable origami beauty!
      const hex =
        slot === 0 || slot === 2
          ? pal.paper
          : slot === 1
            ? pal.primary
            : pal.secondary;
      cranes.setColorAt(i, _tmpColor.setHex(hex));
    }
    if (cranes.instanceColor) cranes.instanceColor.needsUpdate = true;

    for (let i = 0; i < KAMIFUBUKI_COUNT; i += 1) {
      const slot = kamiSeeds[i].colorSlot;
      const hex =
        slot === 0
          ? pal.paper
          : slot === 1
            ? pal.primary
            : slot === 2
              ? pal.secondary
              : pal.prismRim;
      kamifubuki.setColorAt(i, _tmpColor.setHex(hex));
    }
    if (kamifubuki.instanceColor) kamifubuki.instanceColor.needsUpdate = true;
  };

  const applyFrameAtProgress = (
    p: number,
    followX: number,
    followY: number,
    followZ: number,
    followYaw: number,
  ): void => {
    const env = computeMorphPhaseEnvelopes(p);
    const kin = computeOrigamiHingeKinematics(p);

    root.position.set(followX, followY + 0.96, followZ);
    root.rotation.set(0, followYaw, 0);
    root.scale.setScalar(activeScaleMult);

    const glint = env.apexFlash * 0.65;
    ivoryFrontMat.uniforms.uApexGlint.value = glint;
    primaryFrontMat.uniforms.uApexGlint.value = glint;
    secondaryFrontMat.uniforms.uApexGlint.value = glint * 0.8;

    // -----------------------------------------------------------------------
    // LAYER 1: Precision 2-Tier 8-Petal Articulated Origami Lotus Shell
    // 100% solid opaque paper — shrinks crisply via scale as it folds flat away!
    // -----------------------------------------------------------------------
    const lotusVis = p > 0.01 && p < 0.78;
    lotusGroup.visible = lotusVis;
    if (lotusVis) {
      lotusGroup.rotation.y = p * (p < ORIGAMI_SWAP_APEX ? 3.8 : 2.6);

      let radius: number;
      let petalScale: number;
      let baseTilt: number;
      let tipFold: number;

      if (p < ORIGAMI_SWAP_APEX) {
        const u = p / ORIGAMI_SWAP_APEX;
        const popIn = Math.min(1, u * 4.5);
        // Clean geometric close: petals stand around vehicle, then hinge cleanly inward into a lotus dome!
        radius = 1.62 - kin.shellFold01 * 0.78;
        petalScale = popIn * (0.86 + kin.shellFold01 * 0.24);
        baseTilt = 0.72 - kin.shellFold01 * 1.12; // +0.72 rad open -> -0.40 rad closed upright lotus!
        tipFold = 0.22 + kin.shellFold01 * 1.18;  // tips fold inward cleanly over the crown!
      } else {
        const u = Math.min(1, (p - ORIGAMI_SWAP_APEX) / 0.44);
        const bloomOut = 1 - Math.pow(1 - u, 2.2);
        // Pop-up book bloom: petals hinge WIDE OPEN flat outward revealing the new vehicle cleanly!
        radius = 0.84 + bloomOut * 2.15;
        // Solid origami paper stays crisp & full-sized through the reveal, then folds cleanly down to 0!
        const foldAway = u > 0.58 ? Math.max(0, 1 - (u - 0.58) / 0.42) : 1;
        petalScale = 1.10 * Math.pow(foldAway, 1.35);
        baseTilt = -0.40 + bloomOut * 1.98; // swings cleanly wide open (+1.58 rad flat lotus!)
        tipFold = 1.40 * (1 - bloomOut * 0.92); // tips uncurl crisp & flat outward!
      }

      for (let i = 0; i < petals.length; i += 1) {
        const pt = petals[i];
        const stagger = i % 2 === 0 ? 1.0 : 0.88;
        pt.baseHinge.position.z = radius;
        pt.baseHinge.rotation.x = baseTilt * stagger;
        pt.tipHinge.rotation.x = -tipFold * stagger;
        pt.baseHinge.scale.setScalar(Math.max(0.001, petalScale));
      }
    }

    // Sculptural Faceted Kusudama Origami Star Core (appears right at apex lock!)
    const coreVis = env.core > 0.08;
    kusudamaMesh.visible = coreVis;
    if (coreVis) {
      const kScale =
        p < ORIGAMI_SWAP_APEX
          ? 0.15 + Math.pow(kin.shellFold01, 1.4) * 0.85
          : Math.max(0.001, env.core * 1.02);
      kusudamaMesh.scale.setScalar(kScale);
      kusudamaMesh.rotation.set(p * 3.8, p * 6.5, p * 2.4);
    }

    bounceLight.intensity = env.light * activeLightPeak;

    // -----------------------------------------------------------------------
    // LAYER 2: 16-Pleat Pop-Up Book Ground Origami Fan + Unfolding Paper Rose
    // -----------------------------------------------------------------------
    const fanVis = env.seal > 0.04;
    groundFanGroup.visible = fanVis;
    contactShadow.visible = fanVis;
    if (fanVis) {
      groundFanGroup.rotation.y = p * 1.1;
      const fanRadius =
        p < ORIGAMI_SWAP_APEX
          ? 1.44 - kin.shellFold01 * 0.36
          : 1.08 + Math.pow(env.bloom, 0.62) * 1.55;
      const fanScale =
        p < 0.12
          ? p / 0.12
          : p > 0.68
            ? Math.max(0.001, 1 - (p - 0.68) / 0.24)
            : 1.0;

      for (let i = 0; i < fanPleatPivots.length; i += 1) {
        const piv = fanPleatPivots[i];
        const parity = i % 2 === 0 ? 1 : -1;
        piv.position.z = fanRadius;
        piv.rotation.x = Math.PI * 0.5 - kin.groundFanTilt * 0.88;
        piv.rotation.z = parity * kin.pleatAngle * 0.72;
        piv.scale.setScalar(Math.max(0.001, fanScale * (0.78 + kin.groundFanTilt * 0.24)));
      }

      shadowMat.uniforms.uOpacity.value = env.seal * 0.28;
      contactShadow.scale.setScalar(0.82 + (p >= ORIGAMI_SWAP_APEX ? env.bloom * 0.52 : kin.shellFold01 * 0.18));
    }

    // Outer Ground Paper Rose Ripple Flaps (unfolds cleanly across road post-apex!)
    const rippleActive = env.shockDome > 0.02 && env.shockDome < 0.96;
    groundRippleGroup.visible = rippleActive;
    if (rippleActive) {
      const d = env.shockDome;
      const rippleR = 1.48 + Math.pow(d, 0.56) * 3.15;
      const rippleStand = Math.sin(d * Math.PI) * 0.82;
      const rippleScale = Math.sin(d * Math.PI) * 0.95;
      groundRippleGroup.rotation.y = -p * 0.75;

      for (let i = 0; i < ripplePivots.length; i += 1) {
        const piv = ripplePivots[i];
        piv.position.z = rippleR;
        piv.rotation.x = Math.PI * 0.5 - rippleStand;
        piv.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.28 * (1 - d);
        piv.scale.setScalar(Math.max(0.001, rippleScale));
      }
    }

    // -----------------------------------------------------------------------
    // LAYER 3: 60 Articulated Flapping-Wing 3D Japanese Tsuru Origami Cranes
    // -----------------------------------------------------------------------
    cranes.visible = env.cranes > 0.02;
    if (cranes.visible) {
      craneMat.uniforms.uFlapTime.value = p * ORIGAMI_DURATION_SEC * 2.25;

      for (let i = 0; i < ORIGAMI_CRANE_COUNT; i += 1) {
        const s = craneSeeds[i];
        let dist: number;
        let climbY: number;

        if (p < ORIGAMI_SWAP_APEX) {
          const u = p / ORIGAMI_SWAP_APEX;
          dist = (2.3 - u * 1.15) * (0.85 + (i % 3) * 0.12);
          climbY = 0.12;
        } else {
          const u = (p - ORIGAMI_SWAP_APEX) / (1 - ORIGAMI_SWAP_APEX);
          const flight = 1 - Math.pow(1 - u, 2.2);
          dist = 1.15 + flight * s.radius * 1.48;
          climbY = 0.12 + Math.sin(u * Math.PI * 0.85) * s.glideLift * 1.55;
        }

        const swirl =
          (p < ORIGAMI_SWAP_APEX ? p * 5.6 : 1.9 + (p - ORIGAMI_SWAP_APEX) * 2.8) + s.phase * 0.5;
        const cosS = Math.cos(swirl * 0.4);
        const sinS = Math.sin(swirl * 0.4);
        let rx = s.dirX * cosS - s.dirZ * sinS;
        let rz = s.dirX * sinS + s.dirZ * cosS;

        // Keep cranes gracefully framing left/right/sky — never clipping the rear camera lens
        if (rz * dist > 1.7 && Math.abs(rx * dist) < 1.55) {
          rx = (rx >= 0 ? 1 : -1) * Math.max(Math.abs(rx), 0.82);
          rz *= 0.4;
        }
        const slipZ = p > ORIGAMI_SWAP_APEX ? (p - ORIGAMI_SWAP_APEX) * 1.35 : 0;

        _dummy.position.set(rx * dist, s.dirY * dist + climbY, rz * dist + slipZ);

        // Nose-first flight heading + natural origami glider banking
        const tangentYaw = Math.atan2(-rx, -rz) + (p < ORIGAMI_SWAP_APEX ? Math.PI : 0);
        const bankRoll = Math.sin(p * 11.5 + s.phase) * 0.32;
        const pitchNose = p >= ORIGAMI_SWAP_APEX ? 0.22 : -0.15;
        _dummy.rotation.set(pitchNose, tangentYaw, bankRoll);

        const size =
          s.scale * (0.5 + Math.sin(Math.min(1, p * 1.15) * Math.PI) * 0.58) * env.cranes;
        _dummy.scale.setScalar(Math.max(0.001, size));
        _dummy.updateMatrix();
        cranes.setMatrixAt(i, _dummy.matrix);
      }
      cranes.instanceMatrix.needsUpdate = true;
    }

    // -----------------------------------------------------------------------
    // LAYER 4: 72 Fluttering V-Creased Kamifubuki Paper Squares
    // -----------------------------------------------------------------------
    kamifubuki.visible = env.sparks > 0.02;
    if (kamifubuki.visible) {
      for (let i = 0; i < KAMIFUBUKI_COUNT; i += 1) {
        const s = kamiSeeds[i];
        let dist: number;
        if (p < ORIGAMI_SWAP_APEX) {
          const pull = 1 - Math.pow(env.charge, 1.35);
          dist = 0.72 + pull * s.radius * 0.84;
        } else {
          const u = (p - ORIGAMI_SWAP_APEX) / (1 - ORIGAMI_SWAP_APEX);
          const drift = 1 - Math.pow(1 - u, 2.3);
          dist = 0.8 + drift * s.radius * 1.45 * s.speedMult;
        }

        const swirl = s.phase * 0.6 + p * (p < ORIGAMI_SWAP_APEX ? 5.2 : 2.1);
        const cosS = Math.cos(swirl * 0.35);
        const sinS = Math.sin(swirl * 0.35);
        let rx = s.dirX * cosS - s.dirZ * sinS;
        let rz = s.dirX * sinS + s.dirZ * cosS;
        if (rz * dist > 1.65 && Math.abs(rx * dist) < 1.45) {
          rx = (rx >= 0 ? 1 : -1) * Math.max(Math.abs(rx), 0.8);
          rz *= 0.36;
        }

        const flutter = Math.sin(p * s.flutterFreq + s.phase);
        const slipZ = p > ORIGAMI_SWAP_APEX ? (p - ORIGAMI_SWAP_APEX) * 1.2 : 0;
        _dummy.position.set(
          rx * dist + flutter * 0.15,
          s.dirY * dist + Math.cos(p * s.flutterFreq * 0.7 + s.phase) * 0.12,
          rz * dist + slipZ,
        );
        _dummy.rotation.set(
          s.phase + p * s.spinX + flutter * 0.75,
          s.phase + p * s.spinY,
          flutter * 1.05,
        );
        const kSize = s.scale * env.sparks;
        _dummy.scale.setScalar(Math.max(0.001, kSize));
        _dummy.updateMatrix();
        kamifubuki.setMatrixAt(i, _dummy.matrix);
      }
      kamifubuki.instanceMatrix.needsUpdate = true;
    }
  };

  const trigger = (
    worldX: number,
    worldY: number,
    worldZ: number,
    yaw: number,
    rating: MorphTimingRating,
    terrain: MorphTerrain = 'road',
  ): void => {
    applyPalette(rating, terrain);
    active = true;
    elapsed = 0;
    root.visible = true;
    applyFrameAtProgress(0.005, worldX, worldY, worldZ, yaw);
  };

  const update = (
    dt: number,
    followX: number,
    followY: number,
    followZ: number,
    followYaw: number,
    _camera?: THREE.Camera,
  ): void => {
    if (!active) return;

    elapsed += dt;
    const p = elapsed / ORIGAMI_DURATION_SEC;
    if (p >= 1) {
      active = false;
      root.visible = false;
      bounceLight.intensity = 0;
      return;
    }

    applyFrameAtProgress(p, followX, followY, followZ, followYaw);
  };

  const poseAtProgress = (
    progress: number,
    worldX: number,
    worldY: number,
    worldZ: number,
    yaw: number,
    rating: MorphTimingRating,
    terrain: MorphTerrain,
    _camera?: THREE.Camera,
  ): void => {
    applyPalette(rating, terrain);
    const clamped = Math.max(0.005, Math.min(0.995, progress));
    active = true;
    elapsed = clamped * ORIGAMI_DURATION_SEC;
    root.visible = true;
    applyFrameAtProgress(clamped, worldX, worldY, worldZ, yaw);
  };

  const dispose = (): void => {
    paperTex.dispose();
    basePetalGeo.dispose();
    tipFlapGeo.dispose();
    baseEdgeGeo.dispose();
    tipEdgeGeo.dispose();
    kusudamaGeo.dispose();
    kusudamaEdgeGeo.dispose();
    fanPleatGeo.dispose();
    fanPleatEdgeGeo.dispose();
    shadowGeo.dispose();
    craneGeo.dispose();
    kamiGeo.dispose();
    ivoryFrontMat.dispose();
    primaryFrontMat.dispose();
    secondaryFrontMat.dispose();
    inkCreaseMat.dispose();
    shadowMat.dispose();
    craneMat.dispose();
    kamiMat.dispose();
  };

  return {
    root,
    isActive: () => active,
    getProgress: () => (active ? Math.min(1, elapsed / ORIGAMI_DURATION_SEC) : 0),
    getRating: () => activeRating,
    getCameraChoreography: () =>
      active
        ? computeMorphCameraChoreography(
            Math.min(1, elapsed / ORIGAMI_DURATION_SEC),
            activeRating,
          )
        : { fovOffsetDeg: 0, rollKickRad: 0, shakeIntensity: 0 },
    trigger,
    update,
    poseAtProgress,
    dispose,
  };
}
