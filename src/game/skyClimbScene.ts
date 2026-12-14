/**
 * 3D Three.js Visual Scene Manager for Infinite Vertical Sky Climb Mode.
 *
 * Crafts the floating rotated cliffs, sunlit ochre launch trails, hanging roots/vines,
 * sakura/meadow trees, ancient mossy ruins, swirling overhead sky vortex,
 * 5 distinctive power-up & curse totems, and glowing Sky-Root energy bridges.
 *
 * Uses shared materials, procedural canvas textures, and strict disposal hygiene.
 */

import * as THREE from 'three';
import {
  SKY_CLIMB_POWERUP_META,
  SkyClimbBuiltBridge,
  SkyClimbCliff,
  SkyClimbDraftRing,
  SkyClimbPowerUpOrb,
  SkyClimbPowerUpType,
  SkyClimbState,
  seededRandom,
} from './skyClimbMode';
import {
  createBoulderClusterGeometry,
  createMeadowTreeGroup,
  createMossyArchGroup,
  createSakuraTreeGroup,
} from './sceneModels';

interface OrbVisualEntry {
  id: string;
  type: SkyClimbPowerUpType;
  group: THREE.Group;
  core: THREE.Object3D;
  ringA: THREE.Object3D;
  ringB: THREE.Object3D;
  baseY: number;
  phase: number;
}

interface DraftRingVisualEntry {
  id: string;
  group: THREE.Group;
  innerRing: THREE.Object3D;
  outerRing: THREE.Object3D;
  baseY: number;
  phase: number;
}

interface BridgeVisualEntry {
  id: string;
  group: THREE.Group;
  deckMat: THREE.MeshStandardMaterial;
  railMat: THREE.MeshStandardMaterial;
}

export interface SkyClimbSceneController {
  root: THREE.Group;
  syncFromState: (state: SkyClimbState, playerY: number, elapsed: number, dt: number) => void;
  addGeneratedBatch: (
    cliffs: readonly SkyClimbCliff[],
    orbs: readonly SkyClimbPowerUpOrb[],
    rings?: readonly SkyClimbDraftRing[],
  ) => void;
  addBridge: (bridge: SkyClimbBuiltBridge) => void;
  setVisible: (visible: boolean) => void;
  dispose: () => void;
}

/**
 * Generates a warm painterly stratified cliff rock CanvasTexture (ochre, sienna, umber fissures)
 * matching the stylized hand-painted cliff undersides in the Sky Climb concept art.
 */
function createStratifiedCliffTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#d8a46e');
    grad.addColorStop(0.35, '#be8754');
    grad.addColorStop(0.72, '#9e6b40');
    grad.addColorStop(1.0, '#7c5030');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Painted horizontal sandstone strata & crisp stylized cliff fissures
    for (let i = 0; i < 24; i += 1) {
      const y = (i / 24) * 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 224, 170, 0.22)' : 'rgba(72, 42, 24, 0.20)';
      ctx.fillRect(0, y, 256, 3 + (i % 4) * 2);
    }
    ctx.strokeStyle = 'rgba(56, 34, 20, 0.34)';
    ctx.lineWidth = 2.2;
    for (let x = 20; x < 256; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + ((x % 3) - 1) * 9, 128);
      ctx.lineTo(x + ((x % 5) - 2) * 7, 256);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a warm golden-ochre dirt trail texture with crisp sunlit edges & subtle arrow grain.
 */
function createDirtTrailTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Transparent outer margin so trail blends cleanly onto the grassy cliff cap
    ctx.clearRect(0, 0, 256, 512);
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0.0, 'rgba(198, 146, 78, 0.0)');
    grad.addColorStop(0.16, 'rgba(206, 152, 82, 0.92)');
    grad.addColorStop(0.5, 'rgba(232, 184, 108, 0.98)');
    grad.addColorStop(0.84, 'rgba(206, 152, 82, 0.92)');
    grad.addColorStop(1.0, 'rgba(198, 146, 78, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Subtle sunlit pebbles & launch chevrons pointing toward -Z (top of UV)
    ctx.strokeStyle = 'rgba(255, 240, 186, 0.34)';
    ctx.lineWidth = 6;
    for (let y = 76; y < 460; y += 112) {
      ctx.beginPath();
      ctx.moveTo(82, y + 26);
      ctx.lineTo(128, y - 10);
      ctx.lineTo(174, y + 26);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the custom sculpted tapered floating cliff island geometry:
 * - Top face sits EXACTLY at local `y = 0` matching `projectOntoCliffDeck` footprint.
 * - Underside tapers cleanly to a jagged floating spire point at `y = -rockDepth`.
 */
function buildTaperedCliffGeometries(
  halfW: number,
  halfL: number,
  rockDepth: number,
  seed: number,
): { rockGeo: THREE.BufferGeometry; grassGeo: THREE.BufferGeometry } {
  const rand = seededRandom(seed);

  // 8-point spacious polygonal perimeter matching projectOntoCliffDeck (gentle prow taper for wide rideable room)
  const prowW = halfW * 0.92;
  const tailW = halfW * 0.98;
  const ringTop: Array<[number, number]> = [
    [-prowW, -halfL],
    [0, -halfL * 1.04],
    [prowW, -halfL],
    [halfW, -halfL * 0.10],
    [tailW, halfL * 0.86],
    [0, halfL * 1.02],
    [-tailW, halfL * 0.86],
    [-halfW, -halfL * 0.10],
  ];

  // 1. Thick Grass Cap Slab (y = 0 down to y = -0.75 with slight overhanging lip)
  const grassShape = new THREE.Shape();
  grassShape.moveTo(ringTop[0][0], -ringTop[0][1]);
  for (let i = 1; i < ringTop.length; i += 1) {
    grassShape.lineTo(ringTop[i][0], -ringTop[i][1]);
  }
  grassShape.closePath();

  const grassGeo = new THREE.ExtrudeGeometry(grassShape, {
    depth: 0.68,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.18,
    bevelSegments: 2,
    curveSegments: 1,
  });
  // ExtrudeGeometry extrudes in +Z from 0..depth; rotateX(-PI/2) puts shape (x, -z) -> (x, y, z)
  // Align top face strictly at y = 0 (accounting for bevelThickness)
  grassGeo.rotateX(-Math.PI * 0.5);
  grassGeo.translate(0, -0.68 - 0.16, 0);
  grassGeo.computeVertexNormals();

  // 2. Sculpted Multi-Tier Faceted Rock Underside Spire (y = -0.62 -> mid bulge -> jagged tip at -rockDepth)
  const positions: number[] = [];
  const uvs: number[] = [];
  const n = ringTop.length;
  const yTop = -0.58;
  const yMid1 = -rockDepth * 0.34;
  const yMid2 = -rockDepth * 0.70;
  const tipX = (rand() - 0.5) * halfW * 0.25;
  const tipZ = (rand() - 0.5) * halfL * 0.25;
  const tipY = -rockDepth;

  const ringMid1 = ringTop.map(([px, pz]) => {
    const s = 0.76 + (rand() - 0.5) * 0.14;
    return [px * s, yMid1 + (rand() - 0.5) * 1.1, pz * s] as [number, number, number];
  });
  const ringMid2 = ringTop.map(([px, pz]) => {
    const s = 0.42 + (rand() - 0.5) * 0.12;
    return [px * s + tipX * 0.4, yMid2 + (rand() - 0.5) * 1.2, pz * s + tipZ * 0.4] as [
      number,
      number,
      number,
    ];
  });

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    ua: [number, number],
    ub: [number, number],
    uc: [number, number],
  ) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };

  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    const u0 = i / n;
    const u1 = (i + 1) / n;

    const tA: [number, number, number] = [ringTop[i][0] * 0.96, yTop, ringTop[i][1] * 0.96];
    const tB: [number, number, number] = [ringTop[j][0] * 0.96, yTop, ringTop[j][1] * 0.96];
    const m1A = ringMid1[i];
    const m1B = ringMid1[j];
    const m2A = ringMid2[i];
    const m2B = ringMid2[j];
    const tip: [number, number, number] = [tipX, tipY, tipZ];

    // Upper rock wall (outward winding)
    pushTri(tA, tB, m1B, [u0, 1], [u1, 1], [u1, 0.66]);
    pushTri(tA, m1B, m1A, [u0, 1], [u1, 0.66], [u0, 0.66]);
    // Lower tapered rock wall
    pushTri(m1A, m1B, m2B, [u0, 0.66], [u1, 0.66], [u1, 0.30]);
    pushTri(m1A, m2B, m2A, [u0, 0.66], [u1, 0.30], [u0, 0.30]);
    // Spire tip cone
    pushTri(m2A, m2B, tip, [u0, 0.30], [u1, 0.30], [(u0 + u1) * 0.5, 0]);
  }

  const rockGeo = new THREE.BufferGeometry();
  rockGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  rockGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  rockGeo.computeVertexNormals();

  return { rockGeo, grassGeo };
}

/** Creates the iconic glowing Sky Vortex & Swirling Cloud Halo overhead (matching reference artwork). */
function createSkyVortexRig(): {
  group: THREE.Group;
  ringA: THREE.Group;
  ringB: THREE.Group;
  ringC: THREE.Group;
  shardsGroup: THREE.Group;
} {
  const group = new THREE.Group();

  // Radiant cyan-white sky portal core
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xe6fbff,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coreMesh = new THREE.Mesh(new THREE.CircleGeometry(15, 28), coreMat);
  coreMesh.rotation.x = Math.PI * 0.5;
  group.add(coreMesh);

  const haloMat = new THREE.MeshBasicMaterial({
    color: 0x62e8ff,
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const haloMesh = new THREE.Mesh(new THREE.RingGeometry(13, 33, 32), haloMat);
  haloMesh.rotation.x = Math.PI * 0.5;
  haloMesh.position.y = -0.4;
  group.add(haloMesh);

  // Concentric swirling luminous cloud rings
  const cloudRingMat = new THREE.MeshBasicMaterial({
    color: 0xf6fcff,
    transparent: true,
    opacity: 0.78,
  });
  const ringA = new THREE.Group();
  const ringB = new THREE.Group();
  const ringC = new THREE.Group();

  const buildArcSet = (target: THREE.Group, radius: number, tube: number, count: number, yOff: number) => {
    for (let i = 0; i < count; i += 1) {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(radius, tube, 8, 18, Math.PI * 0.42),
        cloudRingMat,
      );
      arc.rotation.x = Math.PI * 0.5;
      arc.rotation.z = (i / count) * Math.PI * 2;
      arc.position.y = yOff + Math.sin(i * 1.9) * 1.4;
      target.add(arc);
    }
  };

  buildArcSet(ringA, 28, 3.4, 4, -2);
  buildArcSet(ringB, 46, 4.6, 5, -6);
  buildArcSet(ringC, 68, 5.8, 6, -11);

  group.add(ringA, ringB, ringC);

  // Orbiting floating stone fragments circling the vortex column
  const shardsGroup = new THREE.Group();
  const shardGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0x7b563c,
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
  });
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2;
    const r = 34 + (i % 4) * 11;
    const shard = new THREE.Mesh(shardGeo, shardMat);
    shard.position.set(Math.cos(a) * r, -16 - (i % 5) * 9, Math.sin(a) * r);
    shard.scale.set(1.2 + (i % 3) * 0.7, 1.8 + (i % 4) * 0.8, 1.1 + (i % 2) * 0.6);
    shard.rotation.set(i * 0.7, i * 1.1, i * 0.4);
    shardsGroup.add(shard);
  }
  group.add(shardsGroup);

  return { group, ringA, ringB, ringC, shardsGroup };
}

/**
 * Creates a composite 4-part floating Power-Up or Bad Curse totem mesh with unmistakable
 * silhouette and color coding so players can target good boosts or dodge bad curses.
 */
function createPowerUpOrbVisual(orb: SkyClimbPowerUpOrb): OrbVisualEntry {
  const meta = SKY_CLIMB_POWERUP_META[orb.type];
  const group = new THREE.Group();
  group.position.set(orb.x, orb.y, orb.z);

  const coreMat = new THREE.MeshStandardMaterial({
    color: meta.colorHex,
    emissive: meta.colorHex,
    emissiveIntensity: meta.isBad ? 0.85 : 0.75,
    roughness: 0.18,
    metalness: 0.35,
    flatShading: true,
  });

  const ringMat = new THREE.MeshStandardMaterial({
    color: meta.isBad ? 0x1f142e : 0xfff8dc,
    emissive: meta.colorHex,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.65,
  });

  // Core silhouette unique to each of the 5 power-ups
  const core = new THREE.Group();
  if (orb.type === 'bird') {
    // Golden diamond core + twin soaring sculpted wings!
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), coreMat);
    gem.scale.set(0.9, 1.35, 0.9);
    core.add(gem);
    const wingGeo = new THREE.ConeGeometry(0.42, 1.55, 4);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, coreMat);
      wing.position.set(side * 0.88, 0.16, 0);
      wing.rotation.z = -side * 1.18;
      wing.scale.set(0.55, 1.0, 0.26);
      core.add(wing);
    }
  } else if (orb.type === 'path') {
    // Emerald prism framed by a bridge arch chevron
    const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.15, 6), coreMat);
    core.add(prism);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.11, 8, 18, Math.PI), ringMat);
    arch.position.y = -0.05;
    core.add(arch);
  } else if (orb.type === 'speed') {
    // Sleek double-stacked solar lightning octahedrons
    const topCone = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), coreMat);
    topCone.scale.set(0.75, 1.45, 0.75);
    core.add(topCone);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 4), ringMat);
    fin.rotation.x = -Math.PI * 0.5;
    fin.position.z = -0.35;
    core.add(fin);
  } else if (orb.type === 'slow') {
    // Bad Curse: jagged dark-violet heavy dodecahedron hex with spikes
    const hex = new THREE.Mesh(new THREE.DodecahedronGeometry(0.74, 0), coreMat);
    core.add(hex);
    const spikeGeo = new THREE.ConeGeometry(0.22, 0.72, 4);
    for (const dir of [
      [0, 1, 0],
      [0, -1, 0],
      [1, 0, 0],
      [-1, 0, 0],
    ] as const) {
      const sp = new THREE.Mesh(spikeGeo, ringMat);
      sp.position.set(dir[0] * 0.78, dir[1] * 0.78, dir[2] * 0.78);
      sp.rotation.z = dir[0] !== 0 ? -dir[0] * Math.PI * 0.5 : dir[1] < 0 ? Math.PI : 0;
      core.add(sp);
    }
  } else {
    // Bad Curse (`slippery`): jagged frost-blue crystal shard cluster
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), coreMat);
    shard.scale.set(0.65, 1.55, 0.65);
    core.add(shard);
    const shardB = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), ringMat);
    shardB.scale.set(0.55, 1.15, 0.55);
    shardB.rotation.set(0.45, 0.5, 0.65);
    core.add(shardB);
  }
  group.add(core);

  // Dual counter-rotating rune rings
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.065, 8, 24), ringMat);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.045, 6, 20), coreMat);
  ringB.rotation.x = Math.PI * 0.42;
  group.add(ringA, ringB);

  // Soft vertical beacon aura so orbs are clearly readable from lower cliffs!
  const beamMat = new THREE.MeshBasicMaterial({
    color: meta.colorHex,
    transparent: true,
    opacity: meta.isBad ? 0.16 : 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.75, 4.4, 10, 1, true), beamMat);
  beam.position.y = 0.8;
  group.add(beam);

  return {
    id: orb.id,
    type: orb.type,
    group,
    core,
    ringA,
    ringB,
    baseY: orb.y,
    phase: orb.x * 0.13 + orb.z * 0.17,
  };
}

/**
 * Instantiates the full Sky Climb 3D visual controller attached to the main Three.js scene.
 */
export function createSkyClimbSceneController(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): SkyClimbSceneController {
  const root = new THREE.Group();
  root.name = 'SkyClimbRoot';
  root.visible = false;

  const cliffsContainer = new THREE.Group();
  const orbsContainer = new THREE.Group();
  const ringsContainer = new THREE.Group();
  const bridgesContainer = new THREE.Group();
  root.add(cliffsContainer, orbsContainer, ringsContainer, bridgesContainer);

  // Shared procedural textures & PBR materials (disposed cleanly on teardown)
  const rockTex = createStratifiedCliffTexture(maxAnisotropy);
  const trailTex = createDirtTrailTexture(maxAnisotropy);

  const rockMat = new THREE.MeshStandardMaterial({
    map: rockTex,
    color: 0xffebd6,
    emissive: 0x6a4426,
    emissiveIntensity: 0.36,
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x67cc48,
    emissive: 0x1b4214,
    emissiveIntensity: 0.16,
    roughness: 0.76,
    metalness: 0.02,
    flatShading: true,
  });
  const trailMat = new THREE.MeshStandardMaterial({
    map: trailTex,
    color: 0xfff4df,
    emissive: 0x63451d,
    emissiveIntensity: 0.18,
    transparent: true,
    opacity: 0.95,
    roughness: 0.84,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    depthWrite: false,
  });
  const rootWoodMat = new THREE.MeshStandardMaterial({
    color: 0x825332,
    emissive: 0x2b1a0e,
    emissiveIntensity: 0.25,
    roughness: 0.90,
    metalness: 0.02,
  });
  const vineMat = new THREE.MeshStandardMaterial({
    color: 0x3da849,
    roughness: 0.74,
    side: THREE.DoubleSide,
  });
  const boulderGeo = createBoulderClusterGeometry();
  const boulderMat = new THREE.MeshStandardMaterial({
    color: 0x7b8880,
    roughness: 0.86,
    metalness: 0.05,
    flatShading: true,
  });

  // Shared reusable templates for Sakura trees, Meadow trees & Mossy Stone Arches:
  // cloning shares compiled geometries & shader materials across all 80+ procedural cliffs!
  const sakuraTemplate = createSakuraTreeGroup(101);
  const meadowTemplate = createMeadowTreeGroup(207);
  const archTemplate = createMossyArchGroup(4.2, 4.6);

  // Shared Sky Draft Updraft Ring geometries & luminous materials
  const draftOuterGeo = new THREE.TorusGeometry(1.0, 0.055, 8, 28);
  const draftInnerGeo = new THREE.TorusGeometry(0.84, 0.028, 6, 24);
  const draftOuterMat = new THREE.MeshStandardMaterial({
    color: 0xffe482,
    emissive: 0xffc63b,
    emissiveIntensity: 0.92,
    roughness: 0.2,
    metalness: 0.45,
  });
  const draftInnerMat = new THREE.MeshBasicMaterial({
    color: 0x7df6ff,
    transparent: true,
    opacity: 0.85,
  });
  const draftVeilGeo = new THREE.CircleGeometry(0.82, 20);
  const draftVeilMat = new THREE.MeshBasicMaterial({
    color: 0x9ef9ff,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Sunlit golden launch-lip rim glow shared material for primary/starter cliff prows
  const launchLipMat = new THREE.MeshBasicMaterial({
    color: 0xffe58a,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Rising ambient sky wind-motes around the player's vertical band (1 lightweight draw call!)
  const moteCount = isSoftwareGl ? 48 : 90;
  const motePositions = new Float32Array(moteCount * 3);
  const moteOffsets = new Float32Array(moteCount * 3);
  const moteRand = seededRandom(9941);
  for (let i = 0; i < moteCount; i += 1) {
    const a = moteRand() * Math.PI * 2;
    const r = 10 + moteRand() * 52;
    const ox = Math.cos(a) * r;
    const oy = (moteRand() - 0.5) * 60;
    const oz = -18 + Math.sin(a) * r;
    moteOffsets[i * 3] = ox;
    moteOffsets[i * 3 + 1] = oy;
    moteOffsets[i * 3 + 2] = oz;
    motePositions[i * 3] = ox;
    motePositions[i * 3 + 1] = oy;
    motePositions[i * 3 + 2] = oz;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xfff5d6,
    size: 0.48,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const skyMotes = new THREE.Points(moteGeo, moteMat);
  skyMotes.frustumCulled = false;
  root.add(skyMotes);

  // Overhead celestial sky vortex portal tilted toward the climber for dramatic framing
  const vortex = createSkyVortexRig();
  vortex.group.position.set(0, 96, -86);
  vortex.group.rotation.x = 0.44;
  root.add(vortex.group);

  const builtCliffIds = new Set<string>();
  const cliffEntries: Array<{ y: number; group: THREE.Group }> = [];
  const orbMap = new Map<string, OrbVisualEntry>();
  const draftRingMap = new Map<string, DraftRingVisualEntry>();
  const bridgeMap = new Map<string, BridgeVisualEntry>();

  const normalGrassColor = new THREE.Color(0x67cc48);
  const icyGrassColor = new THREE.Color(0x7be8ff);
  let slipperyVisualActive = false;

  const createCliffMeshGroup = (cliff: SkyClimbCliff): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(cliff.x, cliff.y, cliff.z);
    g.rotation.order = 'YXZ';
    g.rotation.set(cliff.pitch, cliff.yaw, cliff.roll);

    const seedNum = cliff.tier * 131 + Math.round(cliff.x * 13 + cliff.z * 7);
    const rand = seededRandom(seedNum);
    const { rockGeo, grassGeo } = buildTaperedCliffGeometries(
      cliff.halfWidth,
      cliff.halfLength,
      cliff.rockDepth,
      seedNum,
    );

    const rockMesh = new THREE.Mesh(rockGeo, rockMat);
    rockMesh.castShadow = !isSoftwareGl;
    rockMesh.receiveShadow = true;
    g.add(rockMesh);

    const grassMesh = new THREE.Mesh(grassGeo, grassMat);
    grassMesh.castShadow = !isSoftwareGl;
    grassMesh.receiveShadow = true;
    g.add(grassMesh);

    // Sunlit warm ochre dirt launch trail down the center runway!
    const trailW = Math.min(cliff.halfWidth * 0.85, 9.2);
    const trailL = cliff.halfLength * 1.88;
    const trailMesh = new THREE.Mesh(new THREE.PlaneGeometry(trailW, trailL), trailMat);
    trailMesh.rotation.x = -Math.PI * 0.5;
    trailMesh.position.set(0, 0.035, 0);
    g.add(trailMesh);

    // Sunlit golden launch-lip rim glow on starter/primary cliff prows for instant ramp-tip readability!
    if (cliff.role === 'starter' || cliff.role === 'primary') {
      const lipGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(cliff.halfWidth * 1.55, 1.75),
        launchLipMat,
      );
      lipGlow.rotation.x = -Math.PI * 0.5;
      lipGlow.position.set(0, 0.055, -cliff.halfLength * 0.94);
      g.add(lipGlow);
    }

    // Gnarled hanging roots & vines gripping the cliff flanks (matching the concept artwork!)
    if (cliff.hasRoots) {
      for (const side of [-1, 1]) {
        const rootCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * cliff.halfWidth * 0.72, -0.25, cliff.halfLength * 0.18),
          new THREE.Vector3(side * (cliff.halfWidth * 0.92 + 0.6), -cliff.rockDepth * 0.25, -cliff.halfLength * 0.08),
          new THREE.Vector3(side * cliff.halfWidth * 0.52, -cliff.rockDepth * 0.62, cliff.halfLength * 0.14),
          new THREE.Vector3(side * cliff.halfWidth * 0.18, -cliff.rockDepth * 0.92, -0.4),
        ]);
        const rootMesh = new THREE.Mesh(
          new THREE.TubeGeometry(rootCurve, 10, 0.34, 5, false),
          rootWoodMat,
        );
        g.add(rootMesh);

        // Hanging emerald vine ribbon
        const vineLen = 3.2 + rand() * 3.8;
        const vine = new THREE.Mesh(new THREE.PlaneGeometry(0.48, vineLen), vineMat);
        vine.position.set(
          side * cliff.halfWidth * 0.84,
          -0.6 - vineLen * 0.5,
          -cliff.halfLength * 0.35,
        );
        vine.rotation.y = rand() * Math.PI;
        g.add(vine);
      }
    }

    // Lush Trees, Cherry Blossoms & Stone Temple Ruins perched cleanly on outer cliff flanks (wide-open runway!)
    const edgeX = cliff.halfWidth * 0.88;
    if (cliff.foliageVariant === 'sakura') {
      const sakura = sakuraTemplate.clone();
      sakura.scale.setScalar(0.56 + rand() * 0.22);
      sakura.position.set(-edgeX, -0.05, cliff.halfLength * 0.22);
      sakura.rotation.y = rand() * Math.PI * 2;
      g.add(sakura);

      if (cliff.role !== 'side') {
        const meadow = meadowTemplate.clone();
        meadow.scale.setScalar(0.50 + rand() * 0.20);
        meadow.position.set(edgeX, -0.05, -cliff.halfLength * 0.16);
        meadow.rotation.y = rand() * Math.PI * 2;
        g.add(meadow);
      }
    } else if (cliff.foliageVariant === 'meadow') {
      const t1 = meadowTemplate.clone();
      t1.scale.setScalar(0.56 + rand() * 0.22);
      t1.position.set(edgeX, -0.05, cliff.halfLength * 0.18);
      t1.rotation.y = rand() * Math.PI * 2;
      g.add(t1);

      if (cliff.role !== 'side') {
        const t2 = sakuraTemplate.clone();
        t2.scale.setScalar(0.46 + rand() * 0.18);
        t2.position.set(-edgeX, -0.05, -cliff.halfLength * 0.20);
        t2.rotation.y = rand() * Math.PI * 2;
        g.add(t2);
      }
    } else {
      // Ancient stone ruin arch framing one side + meadow tree on the other!
      const arch = archTemplate.clone();
      arch.scale.setScalar(0.76);
      arch.position.set(edgeX * 0.92, -0.1, cliff.halfLength * 0.08);
      arch.rotation.y = Math.PI * 0.5;
      g.add(arch);

      const tree = meadowTemplate.clone();
      tree.scale.setScalar(0.54);
      tree.position.set(-edgeX, -0.05, cliff.halfLength * 0.15);
      tree.rotation.y = rand() * Math.PI * 2;
      g.add(tree);
    }

    // Grounded rim boulder accents
    const boulder = new THREE.Mesh(boulderGeo, boulderMat);
    boulder.scale.setScalar(0.42 + rand() * 0.25);
    boulder.position.set(
      (rand() > 0.5 ? 1 : -1) * cliff.halfWidth * 0.68,
      -0.12,
      cliff.halfLength * 0.58,
    );
    boulder.rotation.y = rand() * Math.PI * 2;
    g.add(boulder);

    return g;
  };

  const createDraftRingVisual = (ring: SkyClimbDraftRing): DraftRingVisualEntry => {
    const group = new THREE.Group();
    group.position.set(ring.x, ring.y, ring.z);
    group.rotation.y = ring.yaw;
    group.scale.setScalar(ring.radius);

    const outerRing = new THREE.Mesh(draftOuterGeo, draftOuterMat);
    const innerRing = new THREE.Mesh(draftInnerGeo, draftInnerMat);
    const veil = new THREE.Mesh(draftVeilGeo, draftVeilMat);
    group.add(outerRing, innerRing, veil);

    return {
      id: ring.id,
      group,
      innerRing,
      outerRing,
      baseY: ring.y,
      phase: ring.tier * 0.9 + ring.x * 0.07,
    };
  };

  const addGeneratedBatch = (
    cliffs: readonly SkyClimbCliff[],
    orbs: readonly SkyClimbPowerUpOrb[],
    rings: readonly SkyClimbDraftRing[] = [],
  ) => {
    for (let i = 0; i < cliffs.length; i += 1) {
      const c = cliffs[i];
      if (builtCliffIds.has(c.id)) continue;
      builtCliffIds.add(c.id);
      const group = createCliffMeshGroup(c);
      cliffEntries.push({ y: c.y, group });
      cliffsContainer.add(group);
    }
    for (let i = 0; i < orbs.length; i += 1) {
      const o = orbs[i];
      if (orbMap.has(o.id)) continue;
      const entry = createPowerUpOrbVisual(o);
      orbMap.set(o.id, entry);
      orbsContainer.add(entry.group);
    }
    for (let i = 0; i < rings.length; i += 1) {
      const r = rings[i];
      if (draftRingMap.has(r.id)) continue;
      const entry = createDraftRingVisual(r);
      draftRingMap.set(r.id, entry);
      ringsContainer.add(entry.group);
    }
  };

  const addBridge = (bridge: SkyClimbBuiltBridge) => {
    if (bridgeMap.has(bridge.id)) return;
    const c = bridge.cliff;
    const group = new THREE.Group();
    group.position.set(c.x, c.y, c.z);
    group.rotation.order = 'YXZ';
    group.rotation.set(c.pitch, c.yaw, c.roll);

    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x38f29c,
      emissive: 0x1ee68a,
      emissiveIntensity: 0.58,
      roughness: 0.25,
      metalness: 0.2,
      transparent: true,
      opacity: 0.86,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xffe484,
      emissive: 0xffc842,
      emissiveIntensity: 0.72,
      roughness: 0.28,
      metalness: 0.45,
      transparent: true,
      opacity: 0.92,
    });

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(c.halfWidth * 2, 0.36, c.halfLength * 2),
      deckMat,
    );
    deck.position.y = -0.18;
    group.add(deck);

    // Braided golden-emerald sky-root energy side rails
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.46, c.halfLength * 2),
        railMat,
      );
      rail.position.set(side * (c.halfWidth + 0.1), 0.08, 0);
      group.add(rail);
    }

    bridgesContainer.add(group);
    bridgeMap.set(bridge.id, { id: bridge.id, group, deckMat, railMat });
  };

  const syncFromState = (state: SkyClimbState, playerY: number, elapsed: number, dt: number) => {
    // 1. Update Slippery Frost ground look when `slippery` curse is active
    const isSlippery = state.activeEffect?.type === 'slippery';
    if (isSlippery !== slipperyVisualActive) {
      slipperyVisualActive = isSlippery;
      grassMat.color.copy(isSlippery ? icyGrassColor : normalGrassColor);
      grassMat.roughness = isSlippery ? 0.16 : 0.76;
      grassMat.emissive.setHex(isSlippery ? 0x1a6a8a : 0x1b4214);
      grassMat.emissiveIntensity = isSlippery ? 0.34 : 0.16;
    }

    // 1b. Vertical altitude window culling so hundreds of generated tiers stay butter-smooth
    const cullWindow = isSoftwareGl ? 135 : 220;
    for (let i = 0; i < cliffEntries.length; i += 1) {
      const entry = cliffEntries[i];
      entry.group.visible = Math.abs(entry.y - playerY) <= cullWindow;
    }

    // 2. Animate Overhead Celestial Sky Vortex (framed ahead & above climber forever!)
    const targetVortexY = Math.max(96, playerY + 78);
    vortex.group.position.y += (targetVortexY - vortex.group.position.y) * Math.min(1, dt * 1.8);
    vortex.ringA.rotation.y = elapsed * 0.42;
    vortex.ringB.rotation.y = -elapsed * 0.26;
    vortex.ringC.rotation.y = elapsed * 0.16;
    vortex.shardsGroup.rotation.y = elapsed * 0.11;

    // 3. Animate Power-Up & Curse Totem Orbs
    for (let i = 0; i < state.powerUps.length; i += 1) {
      const orb = state.powerUps[i];
      const vis = orbMap.get(orb.id);
      if (!vis) continue;
      const active = orb.respawnTimer <= 0 && Math.abs(orb.y - playerY) <= cullWindow;
      vis.group.visible = active;
      if (!active) continue;
      vis.group.position.y = vis.baseY + Math.sin(elapsed * 2.8 + vis.phase) * 0.36;
      vis.core.rotation.y = elapsed * 1.85 + vis.phase;
      vis.ringA.rotation.x = elapsed * 1.6;
      vis.ringA.rotation.y = elapsed * 2.1;
      vis.ringB.rotation.z = -elapsed * 2.3;
    }

    // 3b. Animate Luminous Sky Draft Updraft Rings
    for (let i = 0; i < state.draftRings.length; i += 1) {
      const ring = state.draftRings[i];
      const vis = draftRingMap.get(ring.id);
      if (!vis) continue;
      const visible = ring.cooldown <= 0 && Math.abs(ring.y - playerY) <= cullWindow;
      vis.group.visible = visible;
      if (!visible) continue;
      vis.group.position.y = vis.baseY + Math.sin(elapsed * 2.2 + vis.phase) * 0.42;
      const pulse = ring.radius * (1 + Math.sin(elapsed * 3.4 + vis.phase) * 0.04);
      vis.group.scale.setScalar(pulse);
      vis.outerRing.rotation.z = elapsed * 0.9 + vis.phase;
      vis.innerRing.rotation.z = -elapsed * 1.85;
    }

    // 3c. Animate Rising Sky Wind-Motes wrapping smoothly around player's altitude band
    const posAttr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < moteCount; i += 1) {
      const idx = i * 3;
      const ox = moteOffsets[idx];
      const oy = moteOffsets[idx + 1];
      const oz = moteOffsets[idx + 2];
      const wrappedY = ((((oy + elapsed * 3.6 - (playerY - 24)) % 60) + 60) % 60) + (playerY - 24);
      arr[idx] = ox + Math.sin(elapsed * 0.9 + i) * 1.4;
      arr[idx + 1] = wrappedY;
      arr[idx + 2] = oz + Math.cos(elapsed * 0.8 + i * 0.7) * 1.4;
    }
    posAttr.needsUpdate = true;

    // 4. Sync Built Sky-Root Bridges (create new ones, pulse expiring ones, remove expired ones)
    const activeBridgeIds = new Set<string>();
    for (let i = 0; i < state.builtBridges.length; i += 1) {
      const b = state.builtBridges[i];
      activeBridgeIds.add(b.id);
      if (!bridgeMap.has(b.id)) {
        addBridge(b);
      }
      const vis = bridgeMap.get(b.id);
      if (vis) {
        const fade = b.remainingTime < 2.0 ? 0.35 + 0.55 * Math.abs(Math.sin(elapsed * 10)) : 0.88;
        vis.deckMat.opacity = fade;
        vis.railMat.opacity = Math.min(1, fade + 0.1);
      }
    }
    for (const [id, entry] of bridgeMap.entries()) {
      if (!activeBridgeIds.has(id)) {
        bridgesContainer.remove(entry.group);
        entry.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh) obj.geometry.dispose();
        });
        entry.deckMat.dispose();
        entry.railMat.dispose();
        bridgeMap.delete(id);
      }
    }
  };

  const setVisible = (visible: boolean) => {
    root.visible = visible;
  };

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
    rockTex.dispose();
    trailTex.dispose();
    rockMat.dispose();
    grassMat.dispose();
    trailMat.dispose();
    rootWoodMat.dispose();
    vineMat.dispose();
    boulderGeo.dispose();
    boulderMat.dispose();
    draftOuterGeo.dispose();
    draftInnerGeo.dispose();
    draftVeilGeo.dispose();
    draftOuterMat.dispose();
    draftInnerMat.dispose();
    draftVeilMat.dispose();
    launchLipMat.dispose();
    moteGeo.dispose();
    moteMat.dispose();
    for (const entry of bridgeMap.values()) {
      entry.deckMat.dispose();
      entry.railMat.dispose();
    }
    bridgeMap.clear();
    orbMap.clear();
    draftRingMap.clear();
    builtCliffIds.clear();
  };

  return {
    root,
    syncFromState,
    addGeneratedBatch,
    addBridge,
    setVisible,
    dispose,
  };
}
