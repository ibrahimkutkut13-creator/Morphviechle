import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Skyline Courier — Stylized Anime-Arcade 3D VFX Scene Engine
//  1. Custom GLSL Anime Energy Shockwave Discs (14 pooled):
//     - Crisp white-hot leading rim + chromatic flare + 12-petal slash notches
//     - Horizontal ground ripples & vertical slipstream sonic rings
//  2. 3D Anime Cross-Starburst Hit-Flashes (`spawnImpactFlash`, 6 pooled):
//     - 3 intersecting elongated luminous diamond flare blades + core snap-pop
//     - Fired on Near-Miss, Morph Apex, Throw Launch/Catch, Pickups & Tricks
//  3. Custom GLSL Flowing Silk/Plasma Aerodynamic Ribbons (22 segments):
//     - UV-scrolling luminous wind ribbons starting subtly at Tier 1 / High Speed
//       and intensifying through Flow Tier 2–4 & Golden Apex Overdrive
//  4. Subtle GLSL Under-Vehicle Flow Ground-Aura Halo
//  5. Instanced 3D Shards, High-Speed Wind Needles, Water Spray, Off-Road
//     Foliage Kick-Up, Wheelie/Drift Spark Fans & Celebration Sakura Fountains
//     (260 instances, automatically scaled by Graphics Quality preset)
// Zero per-frame allocations inside `update()`; complete GPU `dispose()`.
// ---------------------------------------------------------------------------

export interface DeliveryVfxSceneHandle {
  readonly root: THREE.Group;
  setVisible: (visible: boolean) => void;
  setQualityScale: (scale: number) => void;
  spawnShockwave: (opts: {
    x: number;
    y: number;
    z: number;
    yaw?: number;
    colorHex: number;
    orientation: 'flat' | 'vertical';
    startRadius?: number;
    endRadius?: number;
    duration?: number;
    opacity?: number;
  }) => void;
  spawnImpactFlash: (opts: {
    x: number;
    y: number;
    z: number;
    colorHex: number;
    scale?: number;
    duration?: number;
  }) => void;
  spawnCelebrationBurst: (x: number, y: number, z: number, count?: number, isFinal?: boolean) => void;
  spawnEventSparks: (
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count?: number,
    speed?: number,
  ) => void;
  update: (
    dt: number,
    elapsed: number,
    player: {
      x: number;
      y: number;
      z: number;
      yaw: number;
      speed: number;
      flowTier: number;
      flowColorHex: number;
      apexActive: boolean;
      lowGActive: boolean;
      empActive: boolean;
      driftingOrWheelie: boolean;
      lowSkimActive: boolean;
      nitroColorHex: number;
      isAerial: boolean;
      onRoad?: boolean;
      inWater?: boolean;
      boostActive?: boolean;
    },
  ) => void;
  getActiveCounts: () => {
    readonly shockwaves: number;
    readonly shards: number;
    readonly ribbonsActive: boolean;
    readonly starbursts: number;
  };
  dispose: () => void;
}

interface ShockwaveSlot {
  active: boolean;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  peakOpacity: number;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}

interface StarburstSlot {
  active: boolean;
  life: number;
  maxLife: number;
  targetScale: number;
  group: THREE.Group;
  mat: THREE.ShaderMaterial;
}

interface ShardParticle {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinX: number;
  spinY: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  colorHex: number;
  flutter: boolean;
}

const MAX_SHOCKWAVES = 14;
const MAX_STARBURSTS = 6;
const MAX_SHARDS = 260;
const RIBBON_SEGMENTS = 22;

const CELEBRATION_PALETTE = [
  0xffd147, // Sunburst gold
  0xff7eb3, // Sakura pink
  0x36e6b8, // Emerald mint
  0x57d6ff, // Sky cyan
  0xfff5d6, // Warm cream
] as const;

const OFFROAD_LEAF_PALETTE = [0x65d46e, 0xa8e05f, 0xf2c96b, 0xff9ec2] as const;

// Module-scoped reusable scratch math objects (Zero GC in update loop)
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();

// ---------------------------------------------------------------------------
// Custom GLSL Shaders (Stylized Anime Shockwave, Flowing Ribbon, Flow Ground Halo)
// ---------------------------------------------------------------------------

const SHOCKWAVE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHOCKWAVE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uProgress;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0 || r < 0.22) discard;

    float angle = atan(p.y, p.x);

    // Subtle chromatic dispersion across the expanding supersonic shock front
    float rLead = r - 0.022 * (1.0 - uProgress);
    float rTrail = r + 0.024 * (1.0 - uProgress);

    float outerBand = smoothstep(0.54, 0.89, r) * (1.0 - smoothstep(0.91, 1.0, r));
    float crispRim = smoothstep(0.83, 0.92, r) * (1.0 - smoothstep(0.94, 1.0, r));
    float leadBand = smoothstep(0.80, 0.91, rLead) * (1.0 - smoothstep(0.93, 1.0, rLead));
    float trailBand = smoothstep(0.62, 0.82, rTrail) * (1.0 - smoothstep(0.86, 0.96, rTrail));

    // Dynamic 16-ray sonic speed notches + secondary harmonic slashes
    float notchA = 0.68 + 0.32 * sin(angle * 16.0 + uProgress * 8.0);
    float notchB = 0.80 + 0.20 * sin(angle * 7.0 - uProgress * 5.0);
    float innerRipple = smoothstep(0.32, 0.50, r) * (1.0 - smoothstep(0.52, 0.68, r)) * 0.48;

    float alpha = (outerBand * notchA * notchB * 0.84 + crispRim * 0.78 + innerRipple * 0.75) * uOpacity;
    if (alpha < 0.01) discard;

    vec3 leadTint = mix(uColor, vec3(0.75, 0.97, 1.25), 0.55);
    vec3 trailTint = mix(uColor * 0.82, vec3(1.0, 0.72, 0.92), 0.24);
    vec3 col = mix(trailTint, uColor * 1.15, clamp(outerBand * 1.1, 0.0, 1.0));
    col = mix(col, leadTint, clamp(leadBand * 0.45, 0.0, 1.0));
    col = mix(col, vec3(1.25, 1.22, 1.18), clamp(crispRim * 0.85, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
  }
`;

const RIBBON_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RIBBON_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    // vUv.x: 0 at head -> 1 at tail; vUv.y: 0..1 across ribbon width
    float edgeSoft = sin(vUv.y * 3.14159265);
    float coreStripe = pow(max(0.0, edgeSoft), 3.4);
    float lengthFade = pow(max(0.0, 1.0 - vUv.x), 1.38) * smoothstep(0.0, 0.055, vUv.x);

    // Dual-harmonic helical plasma filaments streaming rearward
    float veinA = 0.5 + 0.5 * sin(vUv.x * 28.0 - uTime * 21.0 + vUv.y * 6.28318);
    float veinB = 0.5 + 0.5 * sin(vUv.x * 15.0 - uTime * 13.0 - vUv.y * 9.42477);
    float streamWave = 0.70 + 0.30 * (veinA * 0.65 + veinB * 0.35);
    float headFlash = exp(-vUv.x * 10.0) * 0.45;

    float alpha = edgeSoft * lengthFade * streamWave * uOpacity;
    if (alpha < 0.008) discard;

    vec3 col = mix(uColor * 1.08, vec3(1.22, 1.22, 1.20), clamp(coreStripe * 0.58 + headFlash, 0.0, 1.0));
    col *= 0.96 + 0.24 * veinA;
    gl_FragColor = vec4(col, alpha);
  }
`;

const GROUND_AURA_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GROUND_AURA_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uBoost;
  varying vec2 vUv;

  void main() {
    // p.y > 0 is behind vehicle (+Z after -PI/2 X rotation + yaw rotation)
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float angle = atan(p.y, p.x);
    float ring = smoothstep(0.56, 0.80, r) * (1.0 - smoothstep(0.84, 0.99, r));
    float sweep = 0.75 + 0.25 * sin(angle * 4.0 - uTime * 5.2);
    float softFill = (1.0 - smoothstep(0.0, 0.84, r)) * 0.26;

    // Directional thermal exhaust ground-light splash trailing behind rear nozzles when boosting
    vec2 plumeP = vec2(p.x * 2.1, (p.y - 0.24) * 1.15);
    float exhaustPool = exp(-dot(plumeP, plumeP) * 3.8) * uBoost;
    float exhaustPulse = 0.86 + 0.14 * sin(p.y * 18.0 - uTime * 28.0);

    float alpha = (ring * sweep + softFill + exhaustPool * exhaustPulse * 0.85) * uOpacity;
    if (alpha < 0.01) discard;

    vec3 hotCore = vec3(1.22, 1.24, 1.20);
    vec3 col = mix(uColor * 1.08, hotCore, clamp(ring * 0.35 + exhaustPool * 0.62, 0.0, 1.0));
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
  }
`;

const STARBURST_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const STARBURST_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uProgress;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    // Anamorphic horizontal/vertical + 45-deg cross-flare rays with crisp incandescent center
    float ax = abs(p.x);
    float ay = abs(p.y);
    float rayH = exp(-ay * 13.5) * exp(-ax * 2.2);
    float rayV = exp(-ax * 13.5) * exp(-ay * 2.2);
    vec2 diag = vec2(p.x + p.y, p.x - p.y) * 0.70710678;
    float rayD = (exp(-abs(diag.x) * 16.0) * exp(-abs(diag.y) * 3.4) +
                  exp(-abs(diag.y) * 16.0) * exp(-abs(diag.x) * 3.4)) * 0.52;

    float coreGlow = exp(-r * r * 14.0);
    float haloRing = smoothstep(0.24, 0.44 + uProgress * 0.35, r) *
                     (1.0 - smoothstep(0.46 + uProgress * 0.35, 0.72 + uProgress * 0.25, r)) *
                     (1.0 - uProgress) * 0.42;

    float energy = (rayH + rayV + rayD + coreGlow * 1.35 + haloRing) * smoothstep(1.0, 0.75, r);
    float alpha = clamp(energy * uOpacity, 0.0, 1.0);
    if (alpha < 0.01) discard;

    vec3 col = mix(uColor * 1.18, vec3(1.35, 1.32, 1.28), clamp(coreGlow * 0.92 + (rayH + rayV) * 0.35, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
  }
`;

const SHARD_VERT = /* glsl */ `
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    #ifdef USE_INSTANCING_COLOR
      vColor = instanceColor;
    #else
      vColor = vec3(1.0);
    #endif

    vec4 localPos = vec4(position, 1.0);
    vec3 localNormal = normal;
    #ifdef USE_INSTANCING
      localPos = instanceMatrix * localPos;
      localNormal = mat3(instanceMatrix) * localNormal;
    #endif

    vec4 mvPos = modelViewMatrix * localPos;
    vNormal = normalize(normalMatrix * localNormal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SHARD_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float hotCore = pow(max(0.0, ndv), 1.85);
    float rimFade = smoothstep(0.04, 0.42, ndv);
    vec3 col = mix(vColor * 1.08, mix(vColor, vec3(1.28, 1.26, 1.22), 0.72), hotCore);
    float alpha = clamp(0.48 + rimFade * 0.48, 0.0, 0.96);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createDeliveryVfxScene(): DeliveryVfxSceneHandle {
  const root = new THREE.Group();
  root.name = 'DeliveryVfxScene';
  root.visible = false;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  let qualityScale = 1.0;

  // -------------------------------------------------------------------------
  // 1. Pooled Custom-GLSL Stylized Anime Shockwave Rings
  // -------------------------------------------------------------------------
  const shockPlaneGeo = trackGeo(new THREE.PlaneGeometry(2.0, 2.0));
  const shockwaves: ShockwaveSlot[] = [];
  let shockwaveCursor = 0;

  for (let i = 0; i < MAX_SHOCKWAVES; i += 1) {
    const mat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(0x36e6ff) },
          uProgress: { value: 0 },
          uOpacity: { value: 0 },
        },
        vertexShader: SHOCKWAVE_VERT,
        fragmentShader: SHOCKWAVE_FRAG,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const mesh = new THREE.Mesh(shockPlaneGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    root.add(mesh);
    shockwaves.push({
      active: false,
      life: 0,
      maxLife: 0.5,
      startScale: 1,
      endScale: 5,
      peakOpacity: 0.94,
      mesh,
      mat,
    });
  }

  // -------------------------------------------------------------------------
  // 2. Pooled 3D Custom-GLSL Anamorphic Cross-Starburst Lens-Flare Flashes
  // -------------------------------------------------------------------------
  const flareQuadGeo = trackGeo(new THREE.PlaneGeometry(2.0, 2.0));
  const starbursts: StarburstSlot[] = [];
  let starburstCursor = 0;

  for (let i = 0; i < MAX_STARBURSTS; i += 1) {
    const group = new THREE.Group();
    group.visible = false;

    const mat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(0x38bdf8) },
          uProgress: { value: 0 },
          uOpacity: { value: 0 },
        },
        vertexShader: STARBURST_VERT,
        fragmentShader: STARBURST_FRAG,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    // 3 orthogonal crossed flare cards so the anamorphic flash looks volumetric from every camera angle
    const cardXY = new THREE.Mesh(flareQuadGeo, mat);
    const cardZY = new THREE.Mesh(flareQuadGeo, mat);
    cardZY.rotation.y = Math.PI * 0.5;
    const cardXZ = new THREE.Mesh(flareQuadGeo, mat);
    cardXZ.rotation.x = Math.PI * 0.5;

    group.add(cardXY, cardZY, cardXZ);
    root.add(group);
    starbursts.push({
      active: false,
      life: 0,
      maxLife: 0.3,
      targetScale: 2.2,
      group,
      mat,
    });
  }

  // -------------------------------------------------------------------------
  // 3. Under-Vehicle Flow Halo + Directional Boost Exhaust Road-Light Splash
  // -------------------------------------------------------------------------
  const auraGeo = trackGeo(new THREE.PlaneGeometry(3.6, 4.4));
  auraGeo.rotateX(-Math.PI * 0.5);
  const auraMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0x38bdf8) },
        uOpacity: { value: 0 },
        uTime: { value: 0 },
        uBoost: { value: 0 },
      },
      vertexShader: GROUND_AURA_VERT,
      fragmentShader: GROUND_AURA_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.visible = false;
  auraMesh.frustumCulled = false;
  root.add(auraMesh);

  // -------------------------------------------------------------------------
  // 4. Instanced 3D Luminous Sparks, Nitro Embers, Speed Needles & Petals
  // -------------------------------------------------------------------------
  const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.095, 0));
  const shardMat = trackMat(
    new THREE.ShaderMaterial({
      vertexShader: SHARD_VERT,
      fragmentShader: SHARD_FRAG,
      transparent: true,
      depthWrite: false,
    }),
  );
  const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, MAX_SHARDS);
  shardMesh.frustumCulled = false;
  shardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(shardMesh);

  const shards: ShardParticle[] = [];
  for (let i = 0; i < MAX_SHARDS; i += 1) {
    shards.push({
      active: false,
      life: 0,
      maxLife: 1,
      x: 0,
      y: -120,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      gravity: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      spinX: 0,
      spinY: 0,
      scaleX: 1,
      scaleY: 1,
      scaleZ: 1,
      colorHex: 0xffffff,
      flutter: false,
    });
    _pos.set(0, -120, 0);
    _quat.identity();
    _scale.set(0.001, 0.001, 0.001);
    _mat4.compose(_pos, _quat, _scale);
    shardMesh.setMatrixAt(i, _mat4);
    shardMesh.setColorAt(i, _color.setHex(0xffffff));
  }
  shardMesh.instanceMatrix.needsUpdate = true;
  if (shardMesh.instanceColor) shardMesh.instanceColor.needsUpdate = true;
  let shardCursor = 0;

  // -------------------------------------------------------------------------
  // 5. Twin Custom-GLSL Flowing Aerodynamic Silk/Plasma Wind Ribbons
  // -------------------------------------------------------------------------
  const createRibbonTrack = () => {
    const positions = new Float32Array(RIBBON_SEGMENTS * 2 * 3);
    const uvs = new Float32Array(RIBBON_SEGMENTS * 2 * 2);
    const indices: number[] = [];
    for (let i = 0; i < RIBBON_SEGMENTS; i += 1) {
      const u = i / (RIBBON_SEGMENTS - 1);
      uvs[i * 4] = u;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u;
      uvs[i * 4 + 3] = 1;
    }
    for (let i = 0; i < RIBBON_SEGMENTS - 1; i += 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    const mat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(0x22d3ee) },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
        },
        vertexShader: RIBBON_VERT,
        fragmentShader: RIBBON_FRAG,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    root.add(mesh);

    const historyX = new Float32Array(RIBBON_SEGMENTS);
    const historyY = new Float32Array(RIBBON_SEGMENTS);
    const historyZ = new Float32Array(RIBBON_SEGMENTS);
    return { geo, mat, mesh, positions, historyX, historyY, historyZ, initialized: false };
  };

  const leftRibbon = createRibbonTrack();
  const rightRibbon = createRibbonTrack();
  let ribbonSampleTimer = 0;
  let trailSpawnTimer = 0;
  let windNeedleTimer = 0;
  let wasNitroActive = false;
  let nitroIgnitionCooldown = 0;
  let boostGroundSmooth = 0;

  const allocShard = (): ShardParticle => {
    const s = shards[shardCursor];
    shardCursor = (shardCursor + 1) % MAX_SHARDS;
    return s;
  };

  const setQualityScale = (scale: number): void => {
    qualityScale = Math.max(0.35, Math.min(1.0, scale));
  };

  const spawnShockwave: DeliveryVfxSceneHandle['spawnShockwave'] = (opts) => {
    const slot = shockwaves[shockwaveCursor];
    shockwaveCursor = (shockwaveCursor + 1) % MAX_SHOCKWAVES;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = opts.duration ?? 0.52;
    slot.startScale = opts.startRadius ?? 0.9;
    slot.endScale = opts.endRadius ?? 5.6;
    slot.peakOpacity = opts.opacity ?? 0.94;
    slot.mat.uniforms.uColor.value.setHex(opts.colorHex);
    slot.mat.uniforms.uProgress.value = 0;
    slot.mat.uniforms.uOpacity.value = slot.peakOpacity;
    slot.mesh.position.set(opts.x, opts.y, opts.z);
    if (opts.orientation === 'flat') {
      slot.mesh.rotation.set(-Math.PI * 0.5, 0, 0);
    } else {
      slot.mesh.rotation.set(0, opts.yaw ?? 0, 0);
    }
    slot.mesh.scale.setScalar(slot.startScale);
    slot.mesh.visible = true;
  };

  const spawnImpactFlash: DeliveryVfxSceneHandle['spawnImpactFlash'] = (opts) => {
    const slot = starbursts[starburstCursor];
    starburstCursor = (starburstCursor + 1) % MAX_STARBURSTS;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = opts.duration ?? 0.30;
    slot.targetScale = opts.scale ?? 2.35;
    slot.mat.uniforms.uColor.value.setHex(opts.colorHex);
    slot.mat.uniforms.uProgress.value = 0;
    slot.mat.uniforms.uOpacity.value = 1.0;
    slot.group.position.set(opts.x, opts.y, opts.z);
    slot.group.rotation.set(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI,
    );
    slot.group.scale.setScalar(0.25);
    slot.group.visible = true;
  };

  const spawnCelebrationBurst: DeliveryVfxSceneHandle['spawnCelebrationBurst'] = (
    x,
    y,
    z,
    count = 64,
    isFinal = false,
  ) => {
    spawnImpactFlash({
      x,
      y: y + 1.35,
      z,
      colorHex: 0xffd147,
      scale: isFinal ? 5.2 : 3.6,
      duration: isFinal ? 0.48 : 0.36,
    });
    spawnShockwave({
      x,
      y: y + 0.35,
      z,
      colorHex: 0xffd147,
      orientation: 'flat',
      startRadius: 1.4,
      endRadius: isFinal ? 13.5 : 9.2,
      duration: isFinal ? 0.92 : 0.68,
    });
    spawnShockwave({
      x,
      y: y + 0.85,
      z,
      colorHex: 0xff7eb3,
      orientation: 'flat',
      startRadius: 0.9,
      endRadius: isFinal ? 10.0 : 6.8,
      duration: isFinal ? 0.74 : 0.54,
    });
    spawnShockwave({
      x,
      y: y + 1.35,
      z,
      colorHex: 0x38bdf8,
      orientation: 'flat',
      startRadius: 0.6,
      endRadius: isFinal ? 7.4 : 5.2,
      duration: 0.46,
    });

    const scaledCount = Math.max(18, Math.round(count * qualityScale));
    const total = Math.min(MAX_SHARDS, scaledCount);
    for (let i = 0; i < total; i += 1) {
      const s = allocShard();
      const angle = (i / total) * Math.PI * 2 + Math.random() * 0.45;
      const radialSpeed = 3.2 + Math.random() * (isFinal ? 9.2 : 6.8);
      s.active = true;
      s.life = 0;
      s.maxLife = (isFinal ? 2.2 : 1.6) + Math.random() * 0.8;
      s.x = x + Math.cos(angle) * 0.8;
      s.y = y + 0.6 + Math.random() * 0.9;
      s.z = z + Math.sin(angle) * 0.8;
      s.vx = Math.cos(angle) * radialSpeed;
      s.vy = (isFinal ? 10.2 : 7.6) + Math.random() * 6.8;
      s.vz = Math.sin(angle) * radialSpeed;
      s.gravity = 7.0;
      s.rotX = Math.random() * Math.PI;
      s.rotY = Math.random() * Math.PI;
      s.rotZ = Math.random() * Math.PI;
      s.spinX = (Math.random() - 0.5) * 9.5;
      s.spinY = (Math.random() - 0.5) * 11.0;
      s.scaleX = 1.45 + Math.random() * 0.95;
      s.scaleY = 0.28;
      s.scaleZ = 0.95 + Math.random() * 0.65;
      s.colorHex = CELEBRATION_PALETTE[i % CELEBRATION_PALETTE.length];
      s.flutter = true;
    }
  };

  const spawnEventSparks: DeliveryVfxSceneHandle['spawnEventSparks'] = (
    x,
    y,
    z,
    colorHex,
    count = 18,
    speed = 8.8,
  ) => {
    const total = Math.min(48, Math.max(6, Math.round(count * qualityScale)));
    for (let i = 0; i < total; i += 1) {
      const s = allocShard();
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.2) * Math.PI * 0.65;
      const spd = speed * (0.45 + Math.random() * 0.78);
      s.active = true;
      s.life = 0;
      s.maxLife = 0.42 + Math.random() * 0.36;
      s.x = x + (Math.random() - 0.5) * 0.6;
      s.y = y + 0.3 + (Math.random() - 0.5) * 0.4;
      s.z = z + (Math.random() - 0.5) * 0.6;
      s.vx = Math.cos(theta) * Math.cos(phi) * spd;
      s.vy = Math.abs(Math.sin(phi)) * spd + 1.9;
      s.vz = Math.sin(theta) * Math.cos(phi) * spd;
      s.gravity = 12.2;
      s.rotX = 0;
      s.rotY = theta;
      s.rotZ = 0;
      s.spinX = (Math.random() - 0.5) * 12;
      s.spinY = (Math.random() - 0.5) * 12;
      s.scaleX = 0.44;
      s.scaleY = 0.44;
      s.scaleZ = 1.65;
      s.colorHex = i % 3 === 0 ? 0xffffff : colorHex;
      s.flutter = false;
    }
  };

  const updateRibbon = (
    r: ReturnType<typeof createRibbonTrack>,
    ax: number,
    ay: number,
    az: number,
    active: boolean,
    colorHex: number,
    opacity: number,
    halfWidth: number,
    sampleNow: boolean,
    elapsed: number,
  ) => {
    if (!active) {
      r.mesh.visible = false;
      r.initialized = false;
      return;
    }
    if (!r.initialized) {
      for (let i = 0; i < RIBBON_SEGMENTS; i += 1) {
        r.historyX[i] = ax;
        r.historyY[i] = ay;
        r.historyZ[i] = az;
      }
      r.initialized = true;
    } else if (sampleNow) {
      for (let i = RIBBON_SEGMENTS - 1; i > 0; i -= 1) {
        r.historyX[i] = r.historyX[i - 1];
        r.historyY[i] = r.historyY[i - 1];
        r.historyZ[i] = r.historyZ[i - 1];
      }
      r.historyX[0] = ax;
      r.historyY[0] = ay;
      r.historyZ[0] = az;
    } else {
      r.historyX[0] = ax;
      r.historyY[0] = ay;
      r.historyZ[0] = az;
    }

    r.mesh.visible = true;
    r.mat.uniforms.uColor.value.setHex(colorHex);
    r.mat.uniforms.uOpacity.value = opacity;
    r.mat.uniforms.uTime.value = elapsed;

    for (let i = 0; i < RIBBON_SEGMENTS; i += 1) {
      const t = i / (RIBBON_SEGMENTS - 1);
      const w = halfWidth * (1 - t * 0.86);
      const idx = i * 6;
      const hx = r.historyX[i];
      const hy = r.historyY[i];
      const hz = r.historyZ[i];
      r.positions[idx] = hx;
      r.positions[idx + 1] = hy + w;
      r.positions[idx + 2] = hz;
      r.positions[idx + 3] = hx;
      r.positions[idx + 4] = hy - w;
      r.positions[idx + 5] = hz;
    }
    (r.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  };

  const setVisible = (visible: boolean): void => {
    root.visible = visible;
    if (!visible) {
      leftRibbon.initialized = false;
      rightRibbon.initialized = false;
      leftRibbon.mesh.visible = false;
      rightRibbon.mesh.visible = false;
      auraMesh.visible = false;
      for (let i = 0; i < MAX_SHOCKWAVES; i += 1) {
        shockwaves[i].active = false;
        shockwaves[i].mesh.visible = false;
      }
      for (let i = 0; i < MAX_STARBURSTS; i += 1) {
        starbursts[i].active = false;
        starbursts[i].group.visible = false;
      }
      wasNitroActive = false;
      nitroIgnitionCooldown = 0;
      boostGroundSmooth = 0;
    }
  };

  const update: DeliveryVfxSceneHandle['update'] = (dtRaw, elapsed, player) => {
    if (!root.visible) return;
    const dt = Math.max(0.001, Math.min(0.1, dtRaw));

    const fx = -Math.sin(player.yaw);
    const fz = -Math.cos(player.yaw);
    const rx = Math.cos(player.yaw);
    const rz = -Math.sin(player.yaw);

    // 1. Update pooled GLSL shockwave discs
    for (let i = 0; i < MAX_SHOCKWAVES; i += 1) {
      const sw = shockwaves[i];
      if (!sw.active) continue;
      sw.life += dt;
      const t = sw.life / sw.maxLife;
      if (t >= 1) {
        sw.active = false;
        sw.mesh.visible = false;
      } else {
        const easeOut = 1 - (1 - t) * (1 - t);
        const sc = sw.startScale + (sw.endScale - sw.startScale) * easeOut;
        sw.mesh.scale.setScalar(sc);
        sw.mat.uniforms.uProgress.value = t;
        sw.mat.uniforms.uOpacity.value = (1 - t) * (1 - t) * sw.peakOpacity;
      }
    }

    // 2. Update pooled 3D Anamorphic Cross-Starburst Lens-Flare Flashes
    for (let i = 0; i < MAX_STARBURSTS; i += 1) {
      const sb = starbursts[i];
      if (!sb.active) continue;
      sb.life += dt;
      const t = sb.life / sb.maxLife;
      if (t >= 1) {
        sb.active = false;
        sb.group.visible = false;
      } else {
        const pop = t < 0.24 ? t / 0.24 : Math.pow(Math.max(0, 1 - (t - 0.24) / 0.76), 1.45);
        const sc = sb.targetScale * (0.28 + Math.sin(Math.min(1, t * 1.65) * Math.PI * 0.5) * 0.95);
        sb.group.scale.setScalar(sc);
        sb.group.rotation.z += dt * 5.2;
        sb.group.rotation.y += dt * 3.4;
        sb.mat.uniforms.uProgress.value = t;
        sb.mat.uniforms.uOpacity.value = Math.max(0, pop * 0.98);
      }
    }

    // 2.5. Supersonic Nitro Ignition Boom (rising-edge shock ring + exhaust starburst + ember blast)
    nitroIgnitionCooldown = Math.max(0, nitroIgnitionCooldown - dt);
    const nitroNow = Boolean(player.boostActive || player.apexActive);
    if (nitroNow && !wasNitroActive && nitroIgnitionCooldown <= 0 && player.speed > 3.5) {
      const boomHex = player.apexActive ? 0xffd23f : player.nitroColorHex;
      const rearDist = player.isAerial ? 2.0 : 1.7;
      const nozzleY = player.isAerial ? player.y + 0.12 : player.y + 0.42;
      const bx = player.x - fx * rearDist;
      const bz = player.z - fz * rearDist;

      spawnShockwave({
        x: bx,
        y: nozzleY,
        z: bz,
        yaw: player.yaw,
        colorHex: boomHex,
        orientation: 'vertical',
        startRadius: 0.65,
        endRadius: player.isAerial ? 6.0 : 4.2,
        duration: 0.38,
      });
      spawnImpactFlash({
        x: bx,
        y: nozzleY,
        z: bz,
        colorHex: boomHex,
        scale: player.isAerial ? 3.2 : 2.35,
        duration: 0.24,
      });

      const burstCount = Math.max(8, Math.round(16 * qualityScale));
      for (let k = 0; k < burstCount; k += 1) {
        const s = allocShard();
        const spreadAngle = (k / burstCount) * Math.PI * 2 + Math.random() * 0.35;
        const radial = 1.6 + Math.random() * 3.8;
        const backSpeed = 8.5 + Math.random() * 9.5;
        s.active = true;
        s.life = 0;
        s.maxLife = 0.32 + Math.random() * 0.24;
        s.x = bx + rx * Math.cos(spreadAngle) * 0.42;
        s.y = nozzleY + Math.sin(spreadAngle) * 0.32;
        s.z = bz + rz * Math.cos(spreadAngle) * 0.42;
        s.vx = -fx * backSpeed + rx * Math.cos(spreadAngle) * radial;
        s.vy = Math.sin(spreadAngle) * radial * 0.72 + 0.6;
        s.vz = -fz * backSpeed + rz * Math.cos(spreadAngle) * radial;
        s.gravity = player.isAerial ? 0.5 : 3.2;
        s.rotX = 0;
        s.rotY = player.yaw;
        s.rotZ = 0;
        s.spinX = 0;
        s.spinY = 0;
        s.scaleX = 0.26;
        s.scaleY = 0.26;
        s.scaleZ = 2.1 + Math.random() * 1.4;
        s.colorHex = k % 3 === 0 ? 0xffffff : boomHex;
        s.flutter = false;
      }
      nitroIgnitionCooldown = 0.42;
    }
    wasNitroActive = nitroNow;

    // 3. Under-Vehicle Flow Halo + Elongated Boost Exhaust Road-Light Splash
    const boostGroundTarget = !player.isAerial && nitroNow ? 1 : 0;
    boostGroundSmooth += (boostGroundTarget - boostGroundSmooth) * Math.min(1, dt * 11);
    const showGroundAura =
      !player.isAerial &&
      (player.flowTier >= 1 || player.apexActive || player.driftingOrWheelie || player.boostActive || boostGroundSmooth > 0.04);
    if (showGroundAura) {
      auraMesh.visible = true;
      auraMesh.position.set(
        player.x - fx * (boostGroundSmooth * 0.85),
        player.y + 0.08,
        player.z - fz * (boostGroundSmooth * 0.85),
      );
      auraMesh.rotation.set(0, player.yaw, 0);
      const pulse = 1.0 + Math.sin(elapsed * 8.5) * 0.07;
      const auraScale = player.apexActive ? 1.42 : 0.92 + player.flowTier * 0.11 + boostGroundSmooth * 0.26;
      auraMesh.scale.set(auraScale * pulse, 1, auraScale * (1.0 + boostGroundSmooth * 0.55) * pulse);
      const auraHex = player.apexActive
        ? 0xffd147
        : player.boostActive
          ? player.nitroColorHex
          : player.driftingOrWheelie
            ? player.nitroColorHex
            : player.flowColorHex;
      auraMat.uniforms.uColor.value.setHex(auraHex);
      auraMat.uniforms.uOpacity.value = player.apexActive
        ? 0.62
        : Math.min(0.58, 0.18 + player.flowTier * 0.07 + (player.driftingOrWheelie ? 0.12 : 0) + boostGroundSmooth * 0.26);
      auraMat.uniforms.uTime.value = elapsed;
      auraMat.uniforms.uBoost.value = boostGroundSmooth;
    } else {
      auraMesh.visible = false;
    }

    // 4. Continuous stylized trails for Nitro Afterburner Embers, Apex Overdrive, Low-G, Drift/Wheelie, Water Spray, Off-Road Leaves, EMP & Low-Skim
    const spawnInterval = qualityScale < 0.5 ? 0.062 : qualityScale < 0.8 ? 0.044 : 0.028;
    trailSpawnTimer += dt;
    if (trailSpawnTimer >= spawnInterval) {
      trailSpawnTimer = 0;

      if (player.boostActive && player.speed > 4.5) {
        const emberPairs = qualityScale < 0.5 ? 1 : 2;
        const nozzleBack = player.isAerial ? 2.05 : 1.78;
        const nozzleSpread = player.isAerial ? 0.58 : 0.42;
        const nozzleH = player.isAerial ? 0.06 : 0.34;
        for (let k = 0; k < emberPairs; k += 1) {
          const s = allocShard();
          const side = k === 0 ? -nozzleSpread : nozzleSpread;
          const swirl = Math.sin(elapsed * 22 + k * 3.14) * 0.18;
          s.active = true;
          s.life = 0;
          s.maxLife = 0.26 + Math.random() * 0.16;
          s.x = player.x - fx * nozzleBack + rx * (side + swirl) + (Math.random() - 0.5) * 0.16;
          s.y = player.y + nozzleH + (Math.random() - 0.5) * 0.22;
          s.z = player.z - fz * nozzleBack + rz * (side + swirl) + (Math.random() - 0.5) * 0.16;
          const jetVel = 9.5 + player.speed * 0.25 + Math.random() * 4.5;
          s.vx = -fx * jetVel + rx * (side * 1.4 + (Math.random() - 0.5) * 2.2);
          s.vy = 0.4 + Math.random() * 1.4;
          s.vz = -fz * jetVel + rz * (side * 1.4 + (Math.random() - 0.5) * 2.2);
          s.gravity = player.isAerial ? 0.2 : 2.6;
          s.rotX = 0;
          s.rotY = player.yaw;
          s.rotZ = 0;
          s.spinX = 0;
          s.spinY = 0;
          s.scaleX = 0.24;
          s.scaleY = 0.24;
          s.scaleZ = 2.0 + Math.random() * 1.25;
          s.colorHex = Math.random() > 0.62 ? 0xffffff : player.nitroColorHex;
          s.flutter = false;
        }
      }

      if (player.apexActive) {
        for (let k = 0; k < 2; k += 1) {
          const s = allocShard();
          const side = k === 0 ? -1.08 : 1.08;
          s.active = true;
          s.life = 0;
          s.maxLife = 0.48;
          s.x = player.x - fx * 1.4 + rx * side + (Math.random() - 0.5) * 0.35;
          s.y = player.y + 0.55 + (Math.random() - 0.5) * 0.45;
          s.z = player.z - fz * 1.4 + rz * side + (Math.random() - 0.5) * 0.35;
          s.vx = -fx * 4.8 + (Math.random() - 0.5) * 1.8;
          s.vy = 1.5 + Math.random() * 1.7;
          s.vz = -fz * 4.8 + (Math.random() - 0.5) * 1.8;
          s.gravity = 0.4;
          s.rotX = Math.random() * Math.PI;
          s.rotY = Math.random() * Math.PI;
          s.rotZ = 0;
          s.spinX = 8;
          s.spinY = 9;
          s.scaleX = 0.88;
          s.scaleY = 0.88;
          s.scaleZ = 1.95;
          s.colorHex = k === 0 ? 0xffd23f : 0xfff7c2;
          s.flutter = false;
        }
      }

      if (player.lowGActive) {
        const s = allocShard();
        const angle = Math.random() * Math.PI * 2;
        s.active = true;
        s.life = 0;
        s.maxLife = 0.85;
        s.x = player.x + Math.cos(angle) * (0.9 + Math.random() * 1.2);
        s.y = player.y + 0.1 + Math.random() * 0.5;
        s.z = player.z + Math.sin(angle) * (0.9 + Math.random() * 1.2);
        s.vx = (Math.random() - 0.5) * 0.8;
        s.vy = 2.6 + Math.random() * 1.8;
        s.vz = (Math.random() - 0.5) * 0.8;
        s.gravity = -1.2;
        s.rotX = 0;
        s.rotY = angle;
        s.rotZ = 0;
        s.spinX = 4;
        s.spinY = 5;
        s.scaleX = 0.68;
        s.scaleY = 0.68;
        s.scaleZ = 0.68;
        s.colorHex = Math.random() > 0.35 ? 0xc4a4ff : 0xffffff;
        s.flutter = false;
      }

      if (player.driftingOrWheelie && player.speed > 6.5) {
        for (let k = 0; k < 2; k += 1) {
          const s = allocShard();
          const side = k === 0 ? -0.76 : 0.76;
          s.active = true;
          s.life = 0;
          s.maxLife = 0.36;
          s.x = player.x - fx * 1.35 + rx * side;
          s.y = player.y + 0.18;
          s.z = player.z - fz * 1.35 + rz * side;
          s.vx = -fx * 5.8 + rx * side * 2.5 + (Math.random() - 0.5) * 1.8;
          s.vy = 1.9 + Math.random() * 2.4;
          s.vz = -fz * 5.8 + rz * side * 2.5 + (Math.random() - 0.5) * 1.8;
          s.gravity = 11.2;
          s.rotX = 0;
          s.rotY = player.yaw;
          s.rotZ = 0;
          s.spinX = 7;
          s.spinY = 7;
          s.scaleX = 0.38;
          s.scaleY = 0.38;
          s.scaleZ = 1.65;
          s.colorHex = k === 0 ? player.nitroColorHex : 0xffcb47;
          s.flutter = false;
        }
      }

      // Sparkling turquoise water spray rooster-tail when crossing/skimming water
      if (player.inWater && player.speed > 4.5) {
        for (let k = 0; k < 2; k += 1) {
          const s = allocShard();
          const side = k === 0 ? -0.92 : 0.92;
          s.active = true;
          s.life = 0;
          s.maxLife = 0.52;
          s.x = player.x - fx * 0.9 + rx * side;
          s.y = player.y + 0.12;
          s.z = player.z - fz * 0.9 + rz * side;
          s.vx = -fx * 3.5 + rx * side * (2.6 + Math.random() * 1.8);
          s.vy = 3.2 + Math.random() * 2.4;
          s.vz = -fz * 3.5 + rz * side * (2.6 + Math.random() * 1.8);
          s.gravity = 10.5;
          s.rotX = Math.random() * Math.PI;
          s.rotY = player.yaw;
          s.rotZ = 0;
          s.spinX = 6;
          s.spinY = 5;
          s.scaleX = 0.65;
          s.scaleY = 0.65;
          s.scaleZ = 1.15;
          s.colorHex = k === 0 ? 0x67e8f9 : 0xe0f2fe;
          s.flutter = false;
        }
      } else if (!player.isAerial && player.onRoad === false && player.speed > 8.5) {
        // Stylized fluttering emerald leaves & meadow dust shards kicking up off-road!
        const s = allocShard();
        const side = (Math.random() > 0.5 ? 1 : -1) * (0.65 + Math.random() * 0.35);
        s.active = true;
        s.life = 0;
        s.maxLife = 0.58;
        s.x = player.x - fx * 1.25 + rx * side;
        s.y = player.y + 0.14;
        s.z = player.z - fz * 1.25 + rz * side;
        s.vx = -fx * 2.4 + rx * side * 1.9;
        s.vy = 2.0 + Math.random() * 2.0;
        s.vz = -fz * 2.4 + rz * side * 1.9;
        s.gravity = 5.4;
        s.rotX = Math.random() * Math.PI;
        s.rotY = Math.random() * Math.PI;
        s.rotZ = Math.random() * Math.PI;
        s.spinX = 8;
        s.spinY = 9;
        s.scaleX = 0.85;
        s.scaleY = 0.24;
        s.scaleZ = 0.55;
        s.colorHex = OFFROAD_LEAF_PALETTE[shardCursor % OFFROAD_LEAF_PALETTE.length];
        s.flutter = true;
      }

      if (player.lowSkimActive && player.isAerial && player.speed > 10) {
        const s = allocShard();
        const side = Math.random() > 0.5 ? 2.15 : -2.15;
        s.active = true;
        s.life = 0;
        s.maxLife = 0.52;
        s.x = player.x - fx * 1.5 + rx * side;
        s.y = player.y - 0.55;
        s.z = player.z - fz * 1.5 + rz * side;
        s.vx = rx * side * 1.2;
        s.vy = -0.35;
        s.vz = rz * side * 1.2;
        s.gravity = 0;
        s.rotX = 0;
        s.rotY = player.yaw;
        s.rotZ = 0;
        s.spinX = 2;
        s.spinY = 3;
        s.scaleX = 1.1;
        s.scaleY = 0.35;
        s.scaleZ = 2.1;
        s.colorHex = 0x8ef5d4;
        s.flutter = false;
      }

      if (player.empActive) {
        const s = allocShard();
        const angle = Math.random() * Math.PI * 2;
        s.active = true;
        s.life = 0;
        s.maxLife = 0.24;
        s.x = player.x + Math.cos(angle) * 1.25;
        s.y = player.y + 0.5 + Math.random() * 0.9;
        s.z = player.z + Math.sin(angle) * 1.25;
        s.vx = (Math.random() - 0.5) * 4.5;
        s.vy = (Math.random() - 0.5) * 4.5;
        s.vz = (Math.random() - 0.5) * 4.5;
        s.gravity = 0;
        s.rotX = angle;
        s.rotY = angle;
        s.rotZ = 0;
        s.spinX = 18;
        s.spinY = 18;
        s.scaleX = 0.3;
        s.scaleY = 0.3;
        s.scaleZ = 1.65;
        s.colorHex = 0x52e6ff;
        s.flutter = false;
      }
    }

    // 5. High-Speed 3D Anime Slipstream Wind Needles streaking past vehicle!
    const baseWindInterval = qualityScale < 0.5 ? 0.085 : 0.042;
    const windInterval = nitroNow ? baseWindInterval * 0.58 : baseWindInterval;
    windNeedleTimer += dt;
    if ((player.speed > 13.5 || (nitroNow && player.speed > 8.5)) && windNeedleTimer >= windInterval) {
      windNeedleTimer = 0;
      const needle = allocShard();
      const sideDist = (Math.random() > 0.5 ? 1 : -1) * (1.25 + Math.random() * 2.5);
      const heightOff = 0.35 + Math.random() * (player.isAerial ? 2.5 : 1.8);
      needle.active = true;
      needle.life = 0;
      needle.maxLife = nitroNow ? 0.24 : 0.28;
      needle.x = player.x + fx * 4.2 + rx * sideDist;
      needle.y = player.y + heightOff;
      needle.z = player.z + fz * 4.2 + rz * sideDist;
      const streakVel = player.speed * (nitroNow ? 0.72 : 0.55) + (nitroNow ? 13 : 9);
      needle.vx = -fx * streakVel;
      needle.vy = 0;
      needle.vz = -fz * streakVel;
      needle.gravity = 0;
      needle.rotX = 0;
      needle.rotY = player.yaw;
      needle.rotZ = 0;
      needle.spinX = 0;
      needle.spinY = 0;
      needle.scaleX = nitroNow ? 0.19 : 0.16;
      needle.scaleY = nitroNow ? 0.19 : 0.16;
      needle.scaleZ = (nitroNow ? 4.4 : 3.2) + Math.min(3.2, Math.max(0, player.speed - 12) * 0.12);
      needle.colorHex = player.apexActive
        ? 0xfff3b0
        : player.boostActive
          ? (Math.random() > 0.45 ? player.nitroColorHex : 0xffffff)
          : player.flowTier >= 2
            ? player.flowColorHex
            : 0xe6f8ff;
      needle.flutter = false;
    }

    // 6. Step all active instanced 3D shards/petals/needles
    for (let i = 0; i < MAX_SHARDS; i += 1) {
      const s = shards[i];
      if (!s.active) {
        _pos.set(0, -120, 0);
        _quat.identity();
        _scale.set(0.001, 0.001, 0.001);
        _mat4.compose(_pos, _quat, _scale);
        shardMesh.setMatrixAt(i, _mat4);
        continue;
      }

      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        _pos.set(0, -120, 0);
        _quat.identity();
        _scale.set(0.001, 0.001, 0.001);
        _mat4.compose(_pos, _quat, _scale);
        shardMesh.setMatrixAt(i, _mat4);
        continue;
      }

      s.vy -= s.gravity * dt;
      if (s.flutter) {
        s.vx *= Math.exp(-1.15 * dt);
        s.vz *= Math.exp(-1.15 * dt);
        s.x += (s.vx + Math.sin(elapsed * 5.2 + i) * 1.45) * dt;
        s.z += (s.vz + Math.cos(elapsed * 4.7 + i) * 1.45) * dt;
        s.y += s.vy * dt;
      } else {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
      }
      s.rotX += s.spinX * dt;
      s.rotY += s.spinY * dt;

      const fade = Math.max(0, 1 - s.life / s.maxLife);
      _pos.set(s.x, s.y, s.z);
      _euler.set(s.rotX, s.rotY, s.rotZ);
      _quat.setFromEuler(_euler);
      _scale.set(s.scaleX * fade, s.scaleY * fade, s.scaleZ * fade);
      _mat4.compose(_pos, _quat, _scale);
      shardMesh.setMatrixAt(i, _mat4);
      shardMesh.setColorAt(i, _color.setHex(s.colorHex));
    }
    shardMesh.instanceMatrix.needsUpdate = true;
    if (shardMesh.instanceColor) shardMesh.instanceColor.needsUpdate = true;

    // 7. Update Twin GLSL Flowing Aerodynamic Wind Ribbons (starts subtly at Tier 1 / High Speed!)
    const ribbonsActive =
      (player.flowTier >= 1 || player.apexActive || player.boostActive || player.speed > 16.5) &&
      player.speed > 6.5;
    ribbonSampleTimer += dt;
    const sampleNow = ribbonSampleTimer >= 0.024;
    if (sampleNow) ribbonSampleTimer = 0;

    const ribbonColor = player.apexActive
      ? 0xffd23f
      : player.boostActive
        ? player.nitroColorHex
        : player.flowTier >= 1
          ? player.flowColorHex
          : 0xb8eeff;
    const ribbonOpacity = player.apexActive
      ? 0.56
      : player.flowTier >= 4
        ? 0.52
        : player.flowTier === 3
          ? 0.44
          : player.flowTier === 2
            ? 0.36
            : player.boostActive
              ? 0.42
              : 0.26;
    const ribbonHalfWidth = player.apexActive
      ? 0.115
      : 0.056 + player.flowTier * 0.013 + (player.boostActive ? 0.022 : 0);
    const sideOffset = player.isAerial ? 2.15 : 1.06;
    const yOffset = player.isAerial ? 0.16 : 0.64;

    updateRibbon(
      leftRibbon,
      player.x - fx * 1.15 - rx * sideOffset,
      player.y + yOffset,
      player.z - fz * 1.15 - rz * sideOffset,
      ribbonsActive,
      ribbonColor,
      ribbonOpacity,
      ribbonHalfWidth,
      sampleNow,
      elapsed,
    );
    updateRibbon(
      rightRibbon,
      player.x - fx * 1.15 + rx * sideOffset,
      player.y + yOffset,
      player.z - fz * 1.15 + rz * sideOffset,
      ribbonsActive,
      ribbonColor,
      ribbonOpacity,
      ribbonHalfWidth,
      sampleNow,
      elapsed,
    );
  };

  const getActiveCounts = () => {
    let sw = 0;
    for (let i = 0; i < MAX_SHOCKWAVES; i += 1) {
      if (shockwaves[i].active) sw += 1;
    }
    let sh = 0;
    for (let i = 0; i < MAX_SHARDS; i += 1) {
      if (shards[i].active) sh += 1;
    }
    let sb = 0;
    for (let i = 0; i < MAX_STARBURSTS; i += 1) {
      if (starbursts[i].active) sb += 1;
    }
    return {
      shockwaves: sw,
      shards: sh,
      ribbonsActive: leftRibbon.mesh.visible,
      starbursts: sb,
    };
  };

  const dispose = (): void => {
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    root.clear();
  };

  return {
    root,
    setVisible,
    setQualityScale,
    spawnShockwave,
    spawnImpactFlash,
    spawnCelebrationBurst,
    spawnEventSparks,
    update,
    getActiveCounts,
    dispose,
  };
}
