import * as THREE from 'three';
import {
  PROC_CELL_SIZE,
  PROC_GRID_SEGMENTS,
  PROC_GRID_STRIDE,
  PROC_PLAYABLE_RADIUS,
  PROC_WORLD_HALF,
  PROC_WORLD_SIZE,
  type BizarreBiomeSpec,
  type ProceduralLandmark,
  type ProceduralMorphMap,
  type ProceduralRamp,
  type ProceduralRoadRibbon,
} from '../game/proceduralMorphMap';
import {
  GLADE_ASSET_CATALOG,
  GLADE_BIRCH_FILES,
  GLADE_BUSH_FILES,
  GLADE_COMMON_TREE_FILES,
  GLADE_FLOWER_FILES,
  GLADE_GRASS_FILES,
  GLADE_MAPLE_FILES,
  GLADE_PINE_FILES,
  GLADE_ROCK_FILES,
  createGladeInstancedAssets,
  type GladeAssetPlan,
  type GladeAssetPlacement,
  type GladeInstancedAssetsController,
} from './gladeAssets';

import type { CircleObstacleCollider } from '../game/deliveryWorldPhysics';

// ---------------------------------------------------------------------------
// Three.js Renderer & Animator for Procedural Bizarre Morph Worlds
// Builds a complete, disposable 3D surreal realm directly from ProceduralMorphMap:
//  - Vertex-colored 96x96 procedural terrain (bit-for-bit matched to physics)
//  - Animated translucent biome water with caustic drift
//  - Terrain-hugging procedural road ribbons with painted center chevrons
//  - Glowing Sky Launch Ramps aimed toward Floating Sky Islands
//  - Composite multi-part Floating Sky Islands, Air Rings & Underwater Arches
//  - 6 Distinct Composite Bizarre Biome Megastructures (animated smoothly)
// ---------------------------------------------------------------------------

export interface ProceduralMorphWorldSceneHandle {
  readonly root: THREE.Group;
  readonly map: ProceduralMorphMap;
  readonly obstacleColliders: readonly CircleObstacleCollider[];
  setVisible: (visible: boolean) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

interface AnimatedPart {
  readonly obj: THREE.Object3D;
  readonly kind: 'spinY' | 'spinZ' | 'bob' | 'orbit';
  readonly baseY: number;
  readonly speed: number;
  readonly amp: number;
  readonly phase: number;
}

function makeTerrainDetailTexture(biome: BizarreBiomeSpec): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Neutral light base so vertex colors stay rich and faithful
    ctx.fillStyle = '#efefef';
    ctx.fillRect(0, 0, 512, 512);

    const rand = createNatureRng(
      biome.id.split('').reduce((acc, ch) => ((acc * 31) ^ ch.charCodeAt(0)) >>> 0, 0x9e3779b9),
    );

    if (biome.isNatureBiome) {
      // Painterly meadow brush strokes & soft clover flecks
      for (let i = 0; i < 1200; i += 1) {
        const x = rand() * 512;
        const y = rand() * 512;
        const len = 8 + rand() * 18;
        const ang = -0.35 + rand() * 0.7;
        ctx.strokeStyle = rand() > 0.45 ? 'rgba(255,255,255,0.14)' : 'rgba(24,42,22,0.09)';
        ctx.lineWidth = 1.4 + rand() * 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
      }
      for (let i = 0; i < 240; i += 1) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,252,240,0.16)' : 'rgba(38,54,32,0.08)';
        ctx.beginPath();
        ctx.arc(rand() * 512, rand() * 512, 2 + rand() * 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (biome.id === 'crystal-dunes') {
      // Wind-carved seamless sand ripples + subtle crystal sparkles
      for (let y = 0; y < 512; y += 14) {
        ctx.strokeStyle = 'rgba(130,90,45,0.11)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        for (let x = 0; x <= 512; x += 16) {
          const wave = Math.sin((x / 512) * Math.PI * 4 + y * 0.04) * 5;
          if (x === 0) ctx.moveTo(x, y + wave);
          else ctx.lineTo(x, y + wave);
        }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,252,240,0.18)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let x = 0; x <= 512; x += 16) {
          const wave = Math.sin((x / 512) * Math.PI * 4 + y * 0.04) * 5 + 3;
          if (x === 0) ctx.moveTo(x, y + wave);
          else ctx.lineTo(x, y + wave);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 320; i += 1) {
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(rand() * 512, rand() * 512, 2.5, 2.5);
      }
    } else if (biome.id === 'clockwork-origami') {
      // Fine washi paper fiber + diagonal crease facet lines
      ctx.strokeStyle = 'rgba(70,60,48,0.08)';
      ctx.lineWidth = 1.5;
      for (let i = -512; i < 1024; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 512, 512);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(i, 512);
        ctx.lineTo(i + 512, 0);
        ctx.stroke();
      }
      for (let i = 0; i < 900; i += 1) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(60,50,40,0.06)';
        ctx.fillRect(rand() * 512, rand() * 512, 10 + rand() * 14, 1.5);
      }
    } else if (biome.id === 'porcelain-vaults') {
      // Glazed porcelain ceramic craze lines + delicate golden kintsugi flecks
      ctx.strokeStyle = 'rgba(205,160,65,0.16)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 42; i += 1) {
        let x = rand() * 512;
        let y = rand() * 512;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let s = 0; s < 5; s += 1) {
          x += (rand() - 0.5) * 68;
          y += (rand() - 0.5) * 68;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 500; i += 1) {
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(rand() * 512, rand() * 512, 5, 5);
      }
    } else if (biome.id === 'checkerboard-reef') {
      // Subtle geometric reef tiles + porous limestone dots
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      for (let y = 0; y < 512; y += 64) {
        for (let x = 0; x < 512; x += 64) {
          if (((x + y) / 64) % 2 === 0) ctx.fillRect(x, y, 64, 64);
        }
      }
      for (let i = 0; i < 650; i += 1) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(20,40,60,0.08)';
        ctx.beginPath();
        ctx.arc(rand() * 512, rand() * 512, 1.8 + rand() * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Basalt / mycelium organic grain & glowing spore speckles
      for (let i = 0; i < 950; i += 1) {
        ctx.fillStyle = rand() > 0.48 ? 'rgba(255,255,255,0.12)' : 'rgba(12,18,32,0.12)';
        ctx.beginPath();
        ctx.arc(rand() * 512, rand() * 512, 2 + rand() * 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(40, 40);
  return tex;
}

function makeRoadCanvasTexture(roadHex: number, stripeHex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const base = new THREE.Color(roadHex);
    const darker = base.clone().multiplyScalar(0.82);
    const lighter = base.clone().lerp(new THREE.Color(0xffffff), 0.14);
    const stripe = new THREE.Color(stripeHex);

    // Subtle transverse crown shading (brighter center, recessed gutter edges)
    const roadGrad = ctx.createLinearGradient(0, 0, 512, 0);
    roadGrad.addColorStop(0, `#${darker.getHexString()}`);
    roadGrad.addColorStop(0.14, `#${base.getHexString()}`);
    roadGrad.addColorStop(0.5, `#${lighter.getHexString()}`);
    roadGrad.addColorStop(0.86, `#${base.getHexString()}`);
    roadGrad.addColorStop(1, `#${darker.getHexString()}`);
    ctx.fillStyle = roadGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Crafted masonry cobblestone / flagstone courses with mortar shading
    const rowH = 32;
    const colW = 64;
    for (let row = 0; row < 512 / rowH; row += 1) {
      const y = row * rowH;
      const offset = row % 2 === 0 ? 0 : colW * 0.5;
      for (let x = -colW; x < 512 + colW; x += colW) {
        const shade = ((row * 7 + Math.round(x / colW) * 13) % 5) * 0.025;
        ctx.fillStyle = shade > 0.05 ? `rgba(255,255,255,${shade.toFixed(3)})` : `rgba(18,22,28,${(0.06 - shade).toFixed(3)})`;
        ctx.fillRect(x + offset + 3, y + 3, colW - 6, rowH - 6);
        ctx.strokeStyle = 'rgba(20,24,30,0.14)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + offset + 2, y + 2, colW - 4, rowH - 4);
      }
    }

    // Subtle dual worn wheel-track polish
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(128, 0, 68, 512);
    ctx.fillRect(316, 0, 68, 512);

    // Recessed gutter channels & crisp shoulder edge trim
    ctx.fillStyle = 'rgba(15,20,28,0.28)';
    ctx.fillRect(0, 0, 18, 512);
    ctx.fillRect(494, 0, 18, 512);

    ctx.fillStyle = `#${stripe.getHexString()}`;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(24, 0, 12, 512);
    ctx.fillRect(476, 0, 12, 512);

    // Crisp painted center dashes with subtle edge outline
    ctx.globalAlpha = 0.94;
    for (const yDash of [36, 206, 376]) {
      ctx.fillStyle = 'rgba(15,20,28,0.22)';
      ctx.fillRect(243, yDash - 2, 26, 108);
      ctx.fillStyle = `#${stripe.getHexString()}`;
      ctx.fillRect(246, yDash, 20, 104);
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeRampChevronTexture(accentNum: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#18202c';
    ctx.fillRect(0, 0, 256, 512);

    // Metallic deck ribbing
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = 0; y < 512; y += 16) {
      ctx.fillRect(16, y, 224, 4);
    }

    const accent = new THREE.Color(accentNum);
    ctx.strokeStyle = `#${accent.getHexString()}`;
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let y = 64; y < 512; y += 104) {
      ctx.beginPath();
      ctx.moveTo(44, y + 42);
      ctx.lineTo(128, y - 22);
      ctx.lineTo(212, y + 42);
      ctx.stroke();
    }
    ctx.fillStyle = '#f4be37';
    ctx.fillRect(10, 0, 12, 512);
    ctx.fillRect(234, 0, 12, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeWaterCausticTexture(shallowHex: number, deepHex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const deep = new THREE.Color(deepHex);
    const shallow = new THREE.Color(shallowHex);
    const mid = deep.clone().lerp(shallow, 0.55);
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, `#${shallow.getHexString()}`);
    grad.addColorStop(0.48, `#${deep.getHexString()}`);
    grad.addColorStop(0.76, `#${mid.getHexString()}`);
    grad.addColorStop(1, `#${shallow.getHexString()}`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Seamless undulating Ghibli-style wave ribbons & soft sunlit caustic mesh
    for (let row = 0; row < 16; row += 1) {
      const baseY = (row / 16) * 512;
      ctx.strokeStyle = row % 2 === 0 ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = row % 2 === 0 ? 3.2 : 5.0;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 16) {
        const y =
          baseY +
          Math.sin((x / 512) * Math.PI * 4 + row * 1.1) * 11 +
          Math.cos((x / 512) * Math.PI * 2 - row * 0.6) * 6;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Soft elongated sunlight glints
    for (let i = 0; i < 65; i += 1) {
      const gx = (i * 97) % 512;
      const gy = (i * 151) % 512;
      const w = 16 + (i % 5) * 10;
      ctx.fillStyle = 'rgba(255, 255, 245, 0.14)';
      ctx.beginPath();
      ctx.ellipse(gx, gy, w, 2.4, (i % 3 - 1) * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(26, 26);
  return tex;
}

function makeWaterShimmerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    for (let row = 0; row < 10; row += 1) {
      const y0 = (row / 10) * 256;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 16) {
        const y = y0 + Math.sin((x / 256) * Math.PI * 4 + row * 1.3) * 8;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 36; i += 1) {
      const sx = (i * 71) % 256;
      const sy = (i * 113) % 256;
      ctx.fillStyle = 'rgba(255, 253, 240, 0.34)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 9 + (i % 4) * 5, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 34);
  return tex;
}

function makeCheckerTexture(accentNum: number, secondaryNum: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cA = `#${new THREE.Color(accentNum).getHexString()}`;
    const cB = '#f8fafc';
    const cC = `#${new THREE.Color(secondaryNum).getHexString()}`;
    const tile = 32;
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 4; x += 1) {
        ctx.fillStyle = (x + y) % 2 === 0 ? cB : (x === 0 ? cC : cA);
        ctx.fillRect(x * tile, y * tile, tile, tile);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildTerrainMesh(
  map: ProceduralMorphMap,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  textures: THREE.Texture[],
  maxAniso: number,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(
    PROC_WORLD_SIZE,
    PROC_WORLD_SIZE,
    PROC_GRID_SEGMENTS,
    PROC_GRID_SEGMENTS,
  );
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const vertCount = posAttr.count;
  const colors = new Float32Array(vertCount * 3);

  const cDeep = new THREE.Color(map.biome.waterDeepHex);
  const cShoreWet = new THREE.Color(map.biome.groundLowHex).multiplyScalar(0.76);
  const cShoreSand = new THREE.Color(map.biome.groundLowHex).lerp(new THREE.Color(0xefe2c2), 0.32);
  const cLow = new THREE.Color(map.biome.groundLowHex);
  const cMid = new THREE.Color(map.biome.groundMidHex);
  const cHigh = new THREE.Color(map.biome.groundHighHex);
  const cRidgeSun = cHigh.clone().lerp(new THREE.Color(0xfff7df), 0.18);
  const cCliff = new THREE.Color(map.biome.cliffHex);
  const tmp = new THREE.Color();

  for (let iz = 0; iz <= PROC_GRID_SEGMENTS; iz += 1) {
    const row = iz * PROC_GRID_STRIDE;
    for (let ix = 0; ix <= PROC_GRID_SEGMENTS; ix += 1) {
      const idx = row + ix;
      const y = map.heightGrid[idx];
      posAttr.setY(idx, y);
    }
  }
  geo.computeVertexNormals();

  const normAttr = geo.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < vertCount; i += 1) {
    const y = posAttr.getY(i);
    const ny = normAttr.getY(i);
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    // Multi-frequency painterly variation so wide hills never look flat
    const tintWave =
      Math.sin(x * 0.042) * Math.cos(z * 0.042) * 0.045 +
      Math.sin((x + z) * 0.017) * 0.025;

    if (y < -1.4) {
      const t = Math.max(0, Math.min(1, (y + 9.0) / 7.6));
      tmp.copy(cDeep).lerp(cShoreWet, t * 0.62);
    } else if (y < 0.65) {
      // Wet coastline collar transitioning into warm sandy/pebble beach
      const t = Math.max(0, Math.min(1, (y + 1.4) / 2.05));
      tmp.copy(cShoreWet).lerp(cShoreSand, t);
    } else if (y < 3.0) {
      const t = Math.max(0, Math.min(1, (y - 0.65) / 2.35));
      tmp.copy(cShoreSand).lerp(cMid, t);
    } else if (y < 10.5) {
      const t = Math.max(0, Math.min(1, (y - 3.0) / 7.5));
      tmp.copy(cMid).lerp(cHigh, t);
    } else {
      const t = Math.max(0, Math.min(1, (y - 10.5) / 8.0));
      tmp.copy(cHigh).lerp(cRidgeSun, t);
    }

    // Steep slopes blend into contrasting cliff rock color
    if (ny < 0.85) {
      const slopeMix = Math.max(0, Math.min(1, (0.85 - ny) / 0.32));
      tmp.lerp(cCliff, slopeMix * 0.88);
    }

    colors[i * 3] = Math.max(0, Math.min(1, tmp.r + tintWave));
    colors[i * 3 + 1] = Math.max(0, Math.min(1, tmp.g + tintWave));
    colors[i * 3 + 2] = Math.max(0, Math.min(1, tmp.b + tintWave * 0.85));
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const detailTex = makeTerrainDetailTexture(map.biome);
  detailTex.anisotropy = maxAniso;
  textures.push(detailTex);

  const faceted = map.biome.ridgeStyle === 'origami' || map.biome.ridgeStyle === 'spires';
  const mat = new THREE.MeshStandardMaterial({
    map: detailTex,
    vertexColors: true,
    roughness: faceted ? 0.68 : 0.84,
    metalness: faceted ? 0.14 : 0.04,
    flatShading: faceted,
  });

  geometries.push(geo);
  materials.push(mat);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'procTerrainMesh';
  return mesh;
}

function buildRoadRibbonMesh(
  road: ProceduralRoadRibbon,
  map: ProceduralMorphMap,
  roadMat: THREE.Material,
  curbMat: THREE.Material,
  geometries: THREE.BufferGeometry[],
): THREE.Group | null {
  const pts = road.waypoints;
  if (pts.length < 2) return null;

  const group = new THREE.Group();
  group.name = road.id;

  const halfW = road.width * 0.5;
  const curbW = 0.48;
  const curbH = 0.15;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const curbPos: number[] = [];
  const curbIdx: number[] = [];
  let accumLen = 0;

  // 3-vertex-wide cross-section (Left, Center, Right) conforms closely to rolling terrain
  // so wide streets never float above the center ground height where car wheels drive!
  const ROAD_DECK_LIFT = 0.16;

  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    if (i > 0) {
      accumLen += Math.hypot(p.x - prev.x, p.z - prev.z);
    }
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const tLen = Math.hypot(tx, tz) || 1;
    const rx = -tz / tLen;
    const rz = tx / tLen;

    const lx = p.x - rx * halfW;
    const lz = p.z - rz * halfW;
    const rrx = p.x + rx * halfW;
    const rrz = p.z + rz * halfW;

    const cy = map.groundHeightAt(p.x, p.z) + ROAD_DECK_LIFT;
    const ly = map.groundHeightAt(lx, lz) + ROAD_DECK_LIFT;
    const ry = map.groundHeightAt(rrx, rrz) + ROAD_DECK_LIFT;

    positions.push(lx, ly, lz, p.x, cy, p.z, rrx, ry, rrz);
    const v = accumLen / 12;
    uvs.push(0, v, 0.5, v, 1, v);

    if (i > 0) {
      const b0 = (i - 1) * 3;
      const b1 = i * 3;
      // Left lane half + Right lane half
      indices.push(b0, b0 + 1, b1, b0 + 1, b1 + 1, b1);
      indices.push(b0 + 1, b0 + 2, b1 + 1, b0 + 2, b1 + 2, b1 + 1);
    }

    // Left & right low-profile beveled 3D curbs (smooth drive-over lip)
    const lOutX = lx - rx * curbW;
    const lOutZ = lz - rz * curbW;
    const rOutX = rrx + rx * curbW;
    const rOutZ = rrz + rz * curbW;
    curbPos.push(
      lx, ly + curbH, lz,
      lOutX, ly + curbH * 0.65, lOutZ,
      lOutX, ly - 0.45, lOutZ,
      rrx, ry + curbH, rrz,
      rOutX, ry + curbH * 0.65, rOutZ,
      rOutX, ry - 0.45, rOutZ,
    );
    if (i > 0) {
      const b0 = (i - 1) * 6;
      const b1 = i * 6;
      curbIdx.push(b0, b1, b0 + 1, b0 + 1, b1, b1 + 1);
      curbIdx.push(b0 + 1, b1 + 1, b0 + 2, b0 + 2, b1 + 1, b1 + 2);
      curbIdx.push(b0 + 3, b0 + 4, b1 + 3, b0 + 4, b1 + 4, b1 + 3);
      curbIdx.push(b0 + 4, b0 + 5, b1 + 4, b0 + 5, b1 + 5, b1 + 4);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geometries.push(geo);

  if (roadMat instanceof THREE.Material) {
    roadMat.polygonOffset = true;
    roadMat.polygonOffsetFactor = -1.5;
    roadMat.polygonOffsetUnits = -1.5;
  }

  const mesh = new THREE.Mesh(geo, roadMat);
  mesh.receiveShadow = true;
  group.add(mesh);

  const curbGeo = new THREE.BufferGeometry();
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
  curbGeo.setIndex(curbIdx);
  curbGeo.computeVertexNormals();
  geometries.push(curbGeo);

  const curbMesh = new THREE.Mesh(curbGeo, curbMat);
  curbMesh.castShadow = true;
  curbMesh.receiveShadow = true;
  group.add(curbMesh);

  return group;
}

/**
 * Places stylized roadside lantern posts along every procedural avenue using InstancedMesh
 * (2 draw calls total: posts + warm glowing lantern bulbs) for unmistakable handcrafted route polish.
 */
function buildRoadsideLanterns(
  map: ProceduralMorphMap,
  postMat: THREE.Material,
  glowMat: THREE.Material,
  geometries: THREE.BufferGeometry[],
): THREE.Group | null {
  const spots: { x: number; y: number; z: number; yaw: number }[] = [];
  const spacing = 30;

  for (let r = 0; r < map.roads.length; r += 1) {
    const road = map.roads[r];
    const pts = road.waypoints;
    if (pts.length < 3) continue;
    const halfW = road.width * 0.5;
    let distAcc = 12;

    for (let i = 1; i < pts.length - 1; i += 1) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const next = pts[i + 1];
      const seg = Math.hypot(curr.x - prev.x, curr.z - prev.z);
      distAcc += seg;
      if (distAcc < spacing) continue;
      distAcc = 0;

      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const tLen = Math.hypot(tx, tz) || 1;
      const rx = -tz / tLen;
      const rz = tx / tLen;
      const yaw = Math.atan2(tx, tz);

      for (const side of [-1, 1]) {
        const lx = curr.x + rx * side * (halfW + 1.55);
        const lz = curr.z + rz * side * (halfW + 1.55);
        const ly = map.groundHeightAt(lx, lz, 2);
        if (ly < map.waterLevel + 0.45) continue;

        // Keep stops & spawn clean
        if (Math.hypot(lx - map.spawnPose.x, lz - map.spawnPose.z) < 12) continue;
        let blocked = false;
        for (let s = 0; s < map.stops.length; s += 1) {
          if (Math.hypot(lx - map.stops[s].x, lz - map.stops[s].z) < map.stops[s].radius + 5.5) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;
        spots.push({ x: lx, y: ly, z: lz, yaw });
      }
    }
  }

  if (spots.length === 0) return null;

  const group = new THREE.Group();
  group.name = 'procRoadsideLanterns';

  const postGeo = new THREE.CylinderGeometry(0.11, 0.18, 3.6, 6);
  const capGeo = new THREE.ConeGeometry(0.46, 0.38, 6);
  const bulbGeo = new THREE.OctahedronGeometry(0.28, 0);
  geometries.push(postGeo, capGeo, bulbGeo);

  const postInst = new THREE.InstancedMesh(postGeo, postMat, spots.length);
  const capInst = new THREE.InstancedMesh(capGeo, postMat, spots.length);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, glowMat, spots.length);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < spots.length; i += 1) {
    const sp = spots[i];
    dummy.position.set(sp.x, sp.y + 1.75, sp.z);
    dummy.rotation.set(0, sp.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sp.x, sp.y + 3.92, sp.z);
    dummy.updateMatrix();
    capInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sp.x, sp.y + 3.52, sp.z);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);
  }
  postInst.instanceMatrix.needsUpdate = true;
  capInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  postInst.castShadow = true;
  group.add(postInst, capInst, bulbInst);
  return group;
}

/**
 * Instanced shoreline foam / shallow-water accents tracing island coasts (y near waterLevel).
 */
function buildShorelineAccents(
  map: ProceduralMorphMap,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): THREE.InstancedMesh | null {
  const rand = createNatureRng(map.seed ^ 0x3c91a4d7);
  const pts: { x: number; z: number; scale: number; rotY: number }[] = [];

  for (let i = 0; i < 1800 && pts.length < 190; i += 1) {
    const r = Math.sqrt(rand()) * (PROC_PLAYABLE_RADIUS - 10);
    const a = rand() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = map.groundHeightAt(x, z, 2);
    if (y > map.waterLevel - 0.65 && y < map.waterLevel + 0.16) {
      pts.push({ x, z, scale: 1.6 + rand() * 3.4, rotY: rand() * Math.PI * 2 });
    }
  }
  if (pts.length === 0) return null;

  const ringGeo = new THREE.RingGeometry(0.45, 0.95, 10);
  ringGeo.rotateX(-Math.PI / 2);
  const foamMat = new THREE.MeshBasicMaterial({
    color: map.biome.isNatureBiome ? 0xf8fcff : map.biome.secondaryNum,
    transparent: true,
    opacity: map.biome.isNatureBiome ? 0.34 : 0.28,
    depthWrite: false,
  });
  geometries.push(ringGeo);
  materials.push(foamMat);

  const inst = new THREE.InstancedMesh(ringGeo, foamMat, pts.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    dummy.position.set(p.x, map.waterLevel + 0.08, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.set(p.scale, 1, p.scale * 0.72);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.name = 'procShorelineFoam';
  return inst;
}

/**
 * Instanced ground scatter props for the 6 non-nature bizarre biomes so every surreal realm
 * feels richly populated, layered, and tactile across its hills, plateaus, and floating islands.
 */
function buildBizarreBiomeScatter(
  map: ProceduralMorphMap,
  shared: {
    accentMat: THREE.Material;
    secondaryMat: THREE.Material;
    stoneMat: THREE.Material;
    goldMat: THREE.Material;
    glowAccentMat: THREE.Material;
    glowSecMat: THREE.Material;
    checkerMat: THREE.Material;
  },
  geometries: THREE.BufferGeometry[],
  obstacleColliders: CircleObstacleCollider[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = `procBizarreScatter_${map.biome.id}`;
  const rand = createNatureRng(map.seed ^ 0x72b4e819);

  const isClear = (x: number, z: number, pad: number): boolean => {
    const surf = map.queryRoadSurface(x, z);
    if (surf.onRoad || surf.distFromCenter < Math.max(surf.halfWidth, 4.5) + pad) return false;
    if (Math.hypot(x - map.spawnPose.x, z - map.spawnPose.z) < 14 + pad) return false;
    for (let i = 0; i < map.stops.length; i += 1) {
      if (Math.hypot(x - map.stops[i].x, z - map.stops[i].z) < map.stops[i].radius + 7 + pad) return false;
    }
    for (let i = 0; i < map.ramps.length; i += 1) {
      if (Math.hypot(x - map.ramps[i].x, z - map.ramps[i].z) < map.ramps[i].length * 0.65 + pad) return false;
    }
    return true;
  };

  interface ScatterSpot {
    x: number;
    y: number;
    z: number;
    scale: number;
    rotY: number;
    tiltX: number;
    tiltZ: number;
  }

  const heroSpots: ScatterSpot[] = [];
  const accentSpots: ScatterSpot[] = [];
  const pebbleSpots: ScatterSpot[] = [];

  // Sample hero props (115), glowing mid-accents (130), and ground rocks/shards (160)
  for (let a = 0; a < 1400 && heroSpots.length < 115; a += 1) {
    const r = Math.sqrt(rand()) * (PROC_PLAYABLE_RADIUS - 18);
    const ang = rand() * Math.PI * 2;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const y = map.groundHeightAt(x, z, 2);
    if (y < map.waterLevel + 0.85 || !isClear(x, z, 4.2)) continue;
    heroSpots.push({
      x,
      y,
      z,
      scale: 0.78 + rand() * 0.82,
      rotY: rand() * Math.PI * 2,
      tiltX: (rand() - 0.5) * 0.24,
      tiltZ: (rand() - 0.5) * 0.24,
    });
  }

  // Crown Floating Sky Islands with 3 hero biome props each so sky islands feel detailed
  for (let i = 0; i < map.skyIslands.length; i += 1) {
    const isl = map.skyIslands[i];
    for (let k = 0; k < 3; k += 1) {
      const ang = (k / 3) * Math.PI * 2 + i * 0.7;
      const dist = isl.radius * 0.62;
      heroSpots.push({
        x: isl.x + Math.cos(ang) * dist,
        y: isl.y + 0.35,
        z: isl.z + Math.sin(ang) * dist,
        scale: 0.7 + rand() * 0.3,
        rotY: rand() * Math.PI * 2,
        tiltX: (rand() - 0.5) * 0.16,
        tiltZ: (rand() - 0.5) * 0.16,
      });
    }
  }

  for (let a = 0; a < 1200 && accentSpots.length < 130; a += 1) {
    const r = Math.sqrt(rand()) * (PROC_PLAYABLE_RADIUS - 16);
    const ang = rand() * Math.PI * 2;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const y = map.groundHeightAt(x, z, 2);
    if (y < map.waterLevel + 0.65 || !isClear(x, z, 2.2)) continue;
    accentSpots.push({
      x,
      y,
      z,
      scale: 0.65 + rand() * 0.7,
      rotY: rand() * Math.PI * 2,
      tiltX: (rand() - 0.5) * 0.28,
      tiltZ: (rand() - 0.5) * 0.28,
    });
  }

  for (let a = 0; a < 1100 && pebbleSpots.length < 160; a += 1) {
    const r = Math.sqrt(rand()) * (PROC_PLAYABLE_RADIUS - 14);
    const ang = rand() * Math.PI * 2;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const y = map.groundHeightAt(x, z, 2);
    if (y < map.waterLevel + 0.2 || !isClear(x, z, 1.4)) continue;
    pebbleSpots.push({
      x,
      y,
      z,
      scale: 0.55 + rand() * 0.95,
      rotY: rand() * Math.PI * 2,
      tiltX: (rand() - 0.5) * 0.35,
      tiltZ: (rand() - 0.5) * 0.35,
    });
  }

  const dummy = new THREE.Object3D();
  const id = map.biome.id;

  // Choose biome-tailored hero & accent geometry silhouettes!
  let heroBaseGeo: THREE.BufferGeometry;
  let heroCrownGeo: THREE.BufferGeometry;
  let heroBaseMat: THREE.Material = shared.stoneMat;
  let heroCrownMat: THREE.Material = shared.accentMat;
  let heroCrownY = 3.2;

  if (id === 'crystal-dunes') {
    heroBaseGeo = new THREE.CylinderGeometry(0.32, 1.15, 5.4, 5);
    heroCrownGeo = new THREE.OctahedronGeometry(0.95, 0);
    heroBaseMat = shared.accentMat;
    heroCrownMat = shared.glowSecMat;
    heroCrownY = 5.2;
  } else if (id === 'neon-mycelium') {
    heroBaseGeo = new THREE.CylinderGeometry(0.42, 0.72, 3.8, 7);
    heroCrownGeo = new THREE.SphereGeometry(2.15, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55);
    heroBaseMat = shared.stoneMat;
    heroCrownMat = shared.glowAccentMat;
    heroCrownY = 3.4;
  } else if (id === 'clockwork-origami') {
    heroBaseGeo = new THREE.CylinderGeometry(0.65, 0.95, 3.0, 6);
    heroCrownGeo = new THREE.TorusGeometry(1.55, 0.28, 6, 12);
    heroBaseMat = shared.stoneMat;
    heroCrownMat = shared.goldMat;
    heroCrownY = 3.9;
  } else if (id === 'porcelain-vaults') {
    heroBaseGeo = new THREE.CylinderGeometry(0.92, 0.68, 2.8, 10);
    heroCrownGeo = new THREE.TorusGeometry(0.88, 0.14, 6, 14);
    heroBaseMat = shared.accentMat;
    heroCrownMat = shared.goldMat;
    heroCrownY = 2.85;
  } else if (id === 'checkerboard-reef') {
    heroBaseGeo = new THREE.BoxGeometry(1.8, 3.6, 1.8);
    heroCrownGeo = new THREE.DodecahedronGeometry(1.15, 0);
    heroBaseMat = shared.checkerMat;
    heroCrownMat = shared.glowSecMat;
    heroCrownY = 4.2;
  } else {
    // inverted-spires
    heroBaseGeo = new THREE.ConeGeometry(1.45, 5.0, 4);
    heroBaseGeo.rotateX(Math.PI);
    heroCrownGeo = new THREE.OctahedronGeometry(0.82, 0);
    heroBaseMat = shared.accentMat;
    heroCrownMat = shared.glowSecMat;
    heroCrownY = 6.2;
  }

  const accentGeo =
    id === 'neon-mycelium'
      ? new THREE.SphereGeometry(0.75, 8, 6)
      : id === 'clockwork-origami'
        ? new THREE.OctahedronGeometry(0.9, 0)
        : new THREE.ConeGeometry(0.68, 2.4, 5);
  const pebbleGeo = new THREE.DodecahedronGeometry(0.85, 0);
  geometries.push(heroBaseGeo, heroCrownGeo, accentGeo, pebbleGeo);

  if (heroSpots.length > 0) {
    const baseInst = new THREE.InstancedMesh(heroBaseGeo, heroBaseMat, heroSpots.length);
    const crownInst = new THREE.InstancedMesh(heroCrownGeo, heroCrownMat, heroSpots.length);
    for (let i = 0; i < heroSpots.length; i += 1) {
      const s = heroSpots[i];
      const baseLift = id === 'inverted-spires' ? 3.3 * s.scale : 1.7 * s.scale;
      dummy.position.set(s.x, s.y + baseLift, s.z);
      dummy.rotation.set(s.tiltX, s.rotY, s.tiltZ);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      baseInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(s.x, s.y + heroCrownY * s.scale, s.z);
      if (id === 'porcelain-vaults') {
        dummy.rotation.set(Math.PI / 2, 0, s.rotY);
      } else {
        dummy.rotation.set(s.tiltX, s.rotY, s.tiltZ);
      }
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);

      obstacleColliders.push({
        kind: 'rock',
        id: `proc_bizarre_prop_${i}`,
        label: 'Biome Monolith',
        x: s.x,
        z: s.z,
        radius: 1.05 * s.scale,
        minHeightY: s.y - 0.5,
        maxHeightY: s.y + (heroCrownY + 1.2) * s.scale,
      });
    }
    baseInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    baseInst.castShadow = true;
    crownInst.castShadow = true;
    group.add(baseInst, crownInst);
  }

  if (accentSpots.length > 0) {
    const accentInst = new THREE.InstancedMesh(
      accentGeo,
      id === 'porcelain-vaults' ? shared.goldMat : shared.glowSecMat,
      accentSpots.length,
    );
    for (let i = 0; i < accentSpots.length; i += 1) {
      const s = accentSpots[i];
      dummy.position.set(s.x, s.y + 0.85 * s.scale, s.z);
      dummy.rotation.set(s.tiltX, s.rotY, s.tiltZ);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      accentInst.setMatrixAt(i, dummy.matrix);
    }
    accentInst.instanceMatrix.needsUpdate = true;
    group.add(accentInst);
  }

  if (pebbleSpots.length > 0) {
    const pebbleInst = new THREE.InstancedMesh(pebbleGeo, shared.stoneMat, pebbleSpots.length);
    for (let i = 0; i < pebbleSpots.length; i += 1) {
      const s = pebbleSpots[i];
      dummy.position.set(s.x, s.y + 0.25 * s.scale, s.z);
      dummy.rotation.set(s.tiltX, s.rotY, s.tiltZ);
      dummy.scale.set(s.scale * 1.15, s.scale * 0.65, s.scale);
      dummy.updateMatrix();
      pebbleInst.setMatrixAt(i, dummy.matrix);
    }
    pebbleInst.instanceMatrix.needsUpdate = true;
    pebbleInst.receiveShadow = true;
    group.add(pebbleInst);
  }

  return group;
}

/**
 * Distant atmospheric mountain/mesa silhouette ring wrapping the horizon so the world
 * never terminates in a sharp empty ocean cutoff.
 */
function buildHorizonRing(
  map: ProceduralMorphMap,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): THREE.Mesh {
  const segs = 72;
  const innerR = PROC_WORLD_HALF + 25;
  const outerR = PROC_WORLD_HALF + 145;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const rand = createNatureRng(map.seed ^ 0x4129b7c3);
  const cBase = new THREE.Color(map.biome.waterDeepHex).lerp(new THREE.Color(map.biome.cliffHex), 0.45);
  const cPeak = new THREE.Color(map.biome.groundHighHex).lerp(new THREE.Color(0xfff5e4), 0.35);
  const tmp = new THREE.Color();

  for (let i = 0; i <= segs; i += 1) {
    const a = (i / segs) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const peakH =
      36 +
      Math.sin(a * 5 + map.seed * 0.1) * 20 +
      Math.cos(a * 11 - map.seed * 0.05) * 14 +
      (rand() - 0.5) * 10;

    // 3 rings: inner foot (y=-6), crest peak (y=peakH), outer foot (y=-8)
    positions.push(cos * innerR, -6, sin * innerR);
    colors.push(cBase.r, cBase.g, cBase.b);

    const midR = (innerR + outerR) * 0.5;
    positions.push(cos * midR, Math.max(16, peakH), sin * midR);
    tmp.copy(cBase).lerp(cPeak, 0.72);
    colors.push(tmp.r, tmp.g, tmp.b);

    positions.push(cos * outerR, -8, sin * outerR);
    colors.push(cBase.r, cBase.g, cBase.b);

    if (i > 0) {
      const b0 = (i - 1) * 3;
      const b1 = i * 3;
      indices.push(b0, b1, b0 + 1, b0 + 1, b1, b1 + 1);
      indices.push(b0 + 1, b1 + 1, b0 + 2, b0 + 2, b1 + 1, b1 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
    flatShading: true,
    side: THREE.DoubleSide,
  });

  geometries.push(geo);
  materials.push(mat);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'procHorizonMountains';
  return mesh;
}

/**
 * Stylized sunlit overhead cloud bank (single InstancedMesh draw call) gently drifting across the sky.
 */
function buildStylizedClouds(
  map: ProceduralMorphMap,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): THREE.Group {
  const rand = createNatureRng(map.seed ^ 0x61a3f211);
  const cloudCount = 24;
  const puffsPerCloud = 4;
  const totalPuffs = cloudCount * puffsPerCloud;

  const puffGeo = new THREE.IcosahedronGeometry(1, 1);
  const cloudColor = map.biome.id === 'neon-mycelium'
    ? 0xd8b4fe
    : map.biome.id === 'inverted-spires'
      ? 0xe0e7ff
      : 0xfffaf0;
  const cloudMat = new THREE.MeshStandardMaterial({
    color: cloudColor,
    emissive: new THREE.Color(cloudColor),
    emissiveIntensity: 0.24,
    roughness: 0.92,
    metalness: 0,
    transparent: true,
    opacity: 0.86,
  });
  geometries.push(puffGeo);
  materials.push(cloudMat);

  const inst = new THREE.InstancedMesh(puffGeo, cloudMat, totalPuffs);
  const dummy = new THREE.Object3D();
  let idx = 0;

  for (let c = 0; c < cloudCount; c += 1) {
    const r = 90 + rand() * (PROC_WORLD_HALF + 40);
    const a = (c / cloudCount) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    const cy = 84 + rand() * 44;
    const baseS = 10 + rand() * 14;

    for (let p = 0; p < puffsPerCloud; p += 1) {
      const ox = (p - 1.5) * baseS * 0.72 + (rand() - 0.5) * 4;
      const oy = (p === 1 || p === 2 ? 2.4 : -0.6) + (rand() - 0.5) * 2;
      const oz = (rand() - 0.5) * baseS * 0.55;
      const sx = baseS * (p === 1 || p === 2 ? 1.05 : 0.75);
      const sy = baseS * (p === 1 || p === 2 ? 0.44 : 0.34);
      const sz = baseS * 0.72;
      dummy.position.set(cx + ox, cy + oy, cz + oz);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      idx += 1;
    }
  }
  inst.instanceMatrix.needsUpdate = true;

  const group = new THREE.Group();
  group.name = 'procStylizedClouds';
  group.add(inst);
  return group;
}

function buildSkyLaunchRampGroup(
  ramp: ProceduralRamp,
  biome: BizarreBiomeSpec,
  rampMat: THREE.Material,
  sideMat: THREE.Material,
  glowMat: THREE.Material,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(ramp.x, 0, ramp.z);
  group.rotation.y = ramp.yaw;

  const segs = 12;
  const hw = ramp.width * 0.5;
  const hl = ramp.length * 0.5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs;
    // Local -Z is forward (since yaw maps local -Z to world (-sin(yaw), -cos(yaw)))
    const z = hl - t * ramp.length;
    const y = ramp.baseY + (ramp.topY - ramp.baseY) * Math.pow(t, 1.25) + 0.08;
    positions.push(-hw, y, z, hw, y, z);
    uvs.push(0, t * 2.4, 1, t * 2.4);
    if (i > 0) {
      const b = (i - 1) * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }

  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  deckGeo.setIndex(indices);
  deckGeo.computeVertexNormals();
  geometries.push(deckGeo);

  const deckMesh = new THREE.Mesh(deckGeo, rampMat);
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // Sculpted support wedge struts underneath the ramp so it never looks paper-thin
  const supportH = Math.max(1.5, ramp.topY - ramp.baseY + 2.5);
  const pillarGeo = new THREE.BoxGeometry(1.1, supportH, 1.4);
  geometries.push(pillarGeo);
  for (const sx of [-hw + 0.65, hw - 0.65]) {
    const pillar = new THREE.Mesh(pillarGeo, sideMat);
    pillar.position.set(sx, ramp.topY - supportH * 0.5, -hl + 1.2);
    pillar.castShadow = true;
    group.add(pillar);

    // Tall glowing beacon spire at the launch lip so the player spots ramps from 180m away!
    const beaconGeo = new THREE.CylinderGeometry(0.18, 0.36, 4.6, 6);
    geometries.push(beaconGeo);
    const beacon = new THREE.Mesh(beaconGeo, glowMat);
    beacon.position.set(sx, ramp.topY + 2.3, -hl + 0.6);
    group.add(beacon);
  }

  // Twin side curb rails
  const railGeo = new THREE.BoxGeometry(0.45, 0.55, ramp.length);
  geometries.push(railGeo);
  const pitch = Math.atan2(ramp.topY - ramp.baseY, ramp.length);
  const midY = (ramp.baseY + ramp.topY) * 0.5 + 0.25;
  for (const sx of [-hw - 0.15, hw + 0.15]) {
    const rail = new THREE.Mesh(railGeo, sideMat);
    rail.position.set(sx, midY, 0);
    rail.rotation.x = pitch;
    group.add(rail);
  }

  void biome;
  return group;
}

function buildBizarreLandmark(
  lm: ProceduralLandmark,
  biome: BizarreBiomeSpec,
  shared: {
    checkerMat: THREE.Material;
    accentMat: THREE.Material;
    secondaryMat: THREE.Material;
    stoneMat: THREE.Material;
    goldMat: THREE.Material;
    glowAccentMat: THREE.Material;
    glowSecMat: THREE.Material;
  },
  geometries: THREE.BufferGeometry[],
  animated: AnimatedPart[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(lm.x, lm.y, lm.z);
  g.rotation.y = lm.yaw;
  g.scale.setScalar(lm.scale);

  if (biome.id === 'clockwork-origami') {
    // Composite Giant Brass Clockwork Gear + Pedestal + Floating Origami Crane!
    const pedGeo = new THREE.CylinderGeometry(2.6, 3.8, 7.5, 8);
    geometries.push(pedGeo);
    const ped = new THREE.Mesh(pedGeo, shared.stoneMat);
    ped.position.y = 3.5;
    ped.castShadow = true;
    g.add(ped);

    const gearPivot = new THREE.Group();
    gearPivot.position.y = 13.5 + lm.variant * 2.2;
    const rimGeo = new THREE.TorusGeometry(6.2, 0.72, 8, 20);
    const hubGeo = new THREE.CylinderGeometry(1.6, 1.6, 1.2, 10);
    const spokeGeo = new THREE.BoxGeometry(11.6, 0.65, 0.55);
    const toothGeo = new THREE.BoxGeometry(1.1, 1.5, 0.9);
    geometries.push(rimGeo, hubGeo, spokeGeo, toothGeo);

    gearPivot.add(new THREE.Mesh(rimGeo, shared.goldMat));
    const hub = new THREE.Mesh(hubGeo, shared.accentMat);
    hub.rotation.x = Math.PI / 2;
    gearPivot.add(hub);
    for (let s = 0; s < 3; s += 1) {
      const spoke = new THREE.Mesh(spokeGeo, shared.goldMat);
      spoke.rotation.z = (s * Math.PI) / 3;
      gearPivot.add(spoke);
    }
    for (let t = 0; t < 12; t += 1) {
      const ang = (t / 12) * Math.PI * 2;
      const tooth = new THREE.Mesh(toothGeo, shared.goldMat);
      tooth.position.set(Math.cos(ang) * 7.0, Math.sin(ang) * 7.0, 0);
      tooth.rotation.z = ang - Math.PI / 2;
      gearPivot.add(tooth);
    }
    g.add(gearPivot);
    animated.push({
      obj: gearPivot,
      kind: 'spinZ',
      baseY: gearPivot.position.y,
      speed: (lm.variant % 2 === 0 ? 0.55 : -0.45),
      amp: 0,
      phase: lm.yaw,
    });

    // Floating folded Origami Wing Diamond crowning the clockwork tower
    const wingGeo = new THREE.OctahedronGeometry(2.6, 0);
    wingGeo.scale(1.9, 0.48, 0.85);
    geometries.push(wingGeo);
    const crane = new THREE.Mesh(wingGeo, shared.glowSecMat);
    crane.position.y = 22.5 + lm.variant * 2.0;
    g.add(crane);
    animated.push({
      obj: crane,
      kind: 'bob',
      baseY: crane.position.y,
      speed: 1.4,
      amp: 1.2,
      phase: lm.yaw,
    });
  } else if (biome.id === 'inverted-spires') {
    // Composite Colossal Upside-Down Floating Crystal Pyramid + Counter-Rotating Rings!
    const plinthGeo = new THREE.CylinderGeometry(3.2, 4.4, 2.2, 6);
    geometries.push(plinthGeo);
    const plinth = new THREE.Mesh(plinthGeo, shared.stoneMat);
    plinth.position.y = 1.0;
    g.add(plinth);

    const spirePivot = new THREE.Group();
    spirePivot.position.y = 16.0 + lm.variant * 3.0;
    // Point-down inverted pyramid!
    const pyrGeo = new THREE.ConeGeometry(5.6, 14.5, 4);
    pyrGeo.rotateX(Math.PI);
    const capGeo = new THREE.CylinderGeometry(5.8, 4.2, 1.4, 4);
    const coreGeo = new THREE.OctahedronGeometry(2.0, 0);
    geometries.push(pyrGeo, capGeo, coreGeo);

    const pyr = new THREE.Mesh(pyrGeo, shared.accentMat);
    pyr.castShadow = true;
    spirePivot.add(pyr);

    const cap = new THREE.Mesh(capGeo, shared.stoneMat);
    cap.position.y = 7.6;
    spirePivot.add(cap);

    const core = new THREE.Mesh(coreGeo, shared.glowSecMat);
    core.position.y = -8.6;
    spirePivot.add(core);
    g.add(spirePivot);
    animated.push({
      obj: spirePivot,
      kind: 'bob',
      baseY: spirePivot.position.y,
      speed: 1.05,
      amp: 1.5,
      phase: lm.yaw,
    });

    const haloGeo = new THREE.TorusGeometry(7.2, 0.34, 8, 24);
    geometries.push(haloGeo);
    const halo = new THREE.Mesh(haloGeo, shared.glowSecMat);
    halo.position.y = spirePivot.position.y - 1.5;
    halo.rotation.x = Math.PI * 0.42;
    g.add(halo);
    animated.push({
      obj: halo,
      kind: 'spinY',
      baseY: halo.position.y,
      speed: 0.72,
      amp: 0,
      phase: lm.yaw,
    });
  } else if (biome.id === 'neon-mycelium') {
    // Composite Colossal Bioluminescent Giant Mushroom Tree!
    const stalkGeo = new THREE.CylinderGeometry(1.4, 2.7, 13.5, 10);
    const capGeo = new THREE.SphereGeometry(7.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const gillGeo = new THREE.CylinderGeometry(6.8, 1.8, 1.2, 12);
    const spotGeo = new THREE.SphereGeometry(1.15, 8, 6);
    geometries.push(stalkGeo, capGeo, gillGeo, spotGeo);

    const stalk = new THREE.Mesh(stalkGeo, shared.stoneMat);
    stalk.position.y = 6.5;
    stalk.rotation.z = (lm.variant - 1) * 0.1;
    stalk.castShadow = true;
    g.add(stalk);

    const capGroup = new THREE.Group();
    capGroup.position.set(Math.sin(stalk.rotation.z) * -2.2, 13.0, 0);
    const cap = new THREE.Mesh(capGeo, lm.variant === 1 ? shared.secondaryMat : shared.accentMat);
    cap.scale.set(1, 0.62, 1);
    cap.castShadow = true;
    capGroup.add(cap);

    const gills = new THREE.Mesh(gillGeo, shared.glowAccentMat);
    gills.position.y = -0.35;
    capGroup.add(gills);

    for (let s = 0; s < 5; s += 1) {
      const a = (s / 5) * Math.PI * 2;
      const spot = new THREE.Mesh(spotGeo, shared.glowSecMat);
      spot.position.set(Math.cos(a) * 4.2, 2.1, Math.sin(a) * 4.2);
      spot.scale.set(1, 0.5, 1);
      capGroup.add(spot);
    }
    g.add(capGroup);
    animated.push({
      obj: capGroup,
      kind: 'bob',
      baseY: capGroup.position.y,
      speed: 1.2,
      amp: 0.45,
      phase: lm.yaw,
    });
  } else if (biome.id === 'checkerboard-reef') {
    // Composite Gravity-Bent Floating Checkerboard Cube + Coral Plinth + Sweeping Ribbon Arch!
    const baseGeo = new THREE.CylinderGeometry(3.4, 4.8, 4.2, 8);
    const cubeGeo = new THREE.BoxGeometry(7.2, 7.2, 7.2);
    const archGeo = new THREE.TorusGeometry(9.2, 0.65, 8, 24, Math.PI);
    geometries.push(baseGeo, cubeGeo, archGeo);

    const base = new THREE.Mesh(baseGeo, shared.stoneMat);
    base.position.y = 2.0;
    g.add(base);

    const cube = new THREE.Mesh(cubeGeo, shared.checkerMat);
    cube.position.y = 14.5 + lm.variant * 2.5;
    cube.rotation.set(0.62, lm.yaw, 0.48);
    cube.castShadow = true;
    g.add(cube);
    animated.push({
      obj: cube,
      kind: 'spinY',
      baseY: cube.position.y,
      speed: 0.42,
      amp: 0,
      phase: lm.yaw,
    });

    const arch = new THREE.Mesh(archGeo, shared.glowSecMat);
    arch.position.y = 4.2;
    g.add(arch);
  } else if (biome.id === 'porcelain-vaults') {
    // Composite Colossal Kintsugi Porcelain Torii Arch + Glowing Gold Ring!
    const pillarGeo = new THREE.CylinderGeometry(1.15, 1.55, 14.5, 10);
    const lintelGeo = new THREE.BoxGeometry(15.2, 1.6, 2.4);
    const goldVeinGeo = new THREE.BoxGeometry(15.6, 0.42, 2.65);
    const ringGeo = new THREE.TorusGeometry(4.4, 0.45, 8, 24);
    geometries.push(pillarGeo, lintelGeo, goldVeinGeo, ringGeo);

    for (const sx of [-5.2, 5.2]) {
      const p = new THREE.Mesh(pillarGeo, shared.stoneMat);
      p.position.set(sx, 7.2, 0);
      p.castShadow = true;
      g.add(p);
    }
    const lintel = new THREE.Mesh(lintelGeo, shared.accentMat);
    lintel.position.y = 14.2;
    lintel.castShadow = true;
    g.add(lintel);

    const vein = new THREE.Mesh(goldVeinGeo, shared.glowSecMat);
    vein.position.y = 14.2;
    g.add(vein);

    const ring = new THREE.Mesh(ringGeo, shared.goldMat);
    ring.position.y = 20.8;
    g.add(ring);
    animated.push({
      obj: ring,
      kind: 'spinY',
      baseY: ring.position.y,
      speed: 0.65,
      amp: 0,
      phase: lm.yaw,
    });
  } else if (biome.isNatureBiome) {
    // Nature Procedural Realm: Warm Japanese Vermilion Timber Torii Shrine Gate + Hanging Lantern!
    const timberMat = shared.accentMat;
    const darkRoofMat = shared.stoneMat;
    const pillarGeo = new THREE.CylinderGeometry(0.62, 0.78, 10.6, 10);
    const baseStoneGeo = new THREE.CylinderGeometry(1.05, 1.32, 1.35, 8);
    const topBeamGeo = new THREE.BoxGeometry(11.4, 0.92, 1.18);
    const roofCapGeo = new THREE.BoxGeometry(12.2, 0.45, 1.55);
    const subBeamGeo = new THREE.BoxGeometry(9.6, 0.56, 0.72);
    const strutGeo = new THREE.BoxGeometry(0.55, 1.7, 0.55);
    const lanternGeo = new THREE.CylinderGeometry(0.46, 0.36, 1.25, 8);
    geometries.push(
      pillarGeo,
      baseStoneGeo,
      topBeamGeo,
      roofCapGeo,
      subBeamGeo,
      strutGeo,
      lanternGeo,
    );

    for (const sx of [-3.55, 3.55]) {
      const foot = new THREE.Mesh(baseStoneGeo, darkRoofMat);
      foot.position.set(sx, 0.65, 0);
      foot.castShadow = true;
      g.add(foot);

      const post = new THREE.Mesh(pillarGeo, timberMat);
      post.position.set(sx, 5.4, 0);
      post.castShadow = true;
      g.add(post);
    }

    const topBeam = new THREE.Mesh(topBeamGeo, timberMat);
    topBeam.position.y = 10.35;
    topBeam.castShadow = true;
    g.add(topBeam);

    const roofCap = new THREE.Mesh(roofCapGeo, darkRoofMat);
    roofCap.position.y = 10.95;
    g.add(roofCap);

    const subBeam = new THREE.Mesh(subBeamGeo, timberMat);
    subBeam.position.y = 8.45;
    g.add(subBeam);

    const strut = new THREE.Mesh(strutGeo, darkRoofMat);
    strut.position.y = 9.4;
    g.add(strut);

    const lantern = new THREE.Mesh(lanternGeo, shared.goldMat);
    lantern.position.y = 7.45;
    g.add(lantern);
    animated.push({
      obj: lantern,
      kind: 'bob',
      baseY: lantern.position.y,
      speed: 1.5,
      amp: 0.16,
      phase: lm.yaw,
    });
  } else {
    // crystal-dunes: Composite Giant Quartz Tuning-Fork Obelisk + Levitating Sun-Disc!
    const baseGeo = new THREE.CylinderGeometry(3.4, 5.2, 3.8, 6);
    const prongGeo = new THREE.CylinderGeometry(0.65, 1.5, 16.5, 6);
    const discGeo = new THREE.OctahedronGeometry(3.0, 0);
    discGeo.scale(1, 1, 0.35);
    const haloGeo = new THREE.TorusGeometry(4.8, 0.28, 8, 22);
    geometries.push(baseGeo, prongGeo, discGeo, haloGeo);

    const base = new THREE.Mesh(baseGeo, shared.stoneMat);
    base.position.y = 1.9;
    g.add(base);

    for (const sx of [-3.1, 3.1]) {
      const prong = new THREE.Mesh(prongGeo, shared.accentMat);
      prong.position.set(sx, 11.4, 0);
      prong.rotation.z = sx < 0 ? 0.09 : -0.09;
      prong.castShadow = true;
      g.add(prong);
    }

    const disc = new THREE.Mesh(discGeo, shared.glowSecMat);
    disc.position.y = 15.2;
    g.add(disc);
    animated.push({
      obj: disc,
      kind: 'spinY',
      baseY: disc.position.y,
      speed: 1.15,
      amp: 0,
      phase: lm.yaw,
    });

    const halo = new THREE.Mesh(haloGeo, shared.goldMat);
    halo.position.y = 15.2;
    g.add(halo);
    animated.push({
      obj: halo,
      kind: 'spinZ',
      baseY: halo.position.y,
      speed: -0.58,
      amp: 0,
      phase: lm.yaw,
    });
  }

  return g;
}

function createNatureRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a deterministic GladeAssetPlan using the existing Stylized AA nature catalog
 * (Maple, Birch, CommonTree, Pine, Sakura, Bushes, Tall Grass, Wildflowers & Mossy Rocks)
 * grounded accurately on a procedural Nature Morph Map while keeping roads, ramps, spawn & stops clear.
 */
function buildProceduralNatureAssetPlan(map: ProceduralMorphMap): GladeAssetPlan {
  const rand = createNatureRng(map.seed ^ 0x51a7e3f1);
  const isSakuraBiome = map.biome.id === 'sakura-river-highlands';

  const specByFilename = new Map<string, (typeof GLADE_ASSET_CATALOG)[number]>();
  for (const s of GLADE_ASSET_CATALOG) {
    specByFilename.set(s.filename, s);
  }
  const getId = (filename: string): string => specByFilename.get(filename)?.id ?? filename.replace('.glb', '');
  const getSink = (filename: string): number => specByFilename.get(filename)?.sinkDepth ?? 0.12;

  const placementsByModel: Record<string, GladeAssetPlacement[]> = {};
  const liveTreePlacements: GladeAssetPlacement[] = [];
  const bushPlacements: GladeAssetPlacement[] = [];
  const grassPlacements: GladeAssetPlacement[] = [];
  const flowerPlacements: GladeAssetPlacement[] = [];
  const rockPlacements: GladeAssetPlacement[] = [];
  let totalInstances = 0;

  const pushPlacement = (
    bucket: GladeAssetPlacement[],
    p: GladeAssetPlacement,
  ): void => {
    bucket.push(p);
    let list = placementsByModel[p.modelId];
    if (!list) {
      list = [];
      placementsByModel[p.modelId] = list;
    }
    list.push(p);
    totalInstances += 1;
  };

  const isClearForPlacement = (x: number, z: number, minPad: number): boolean => {
    // Keep paved road ribbons + shoulder clear
    const surf = map.queryRoadSurface(x, z);
    if (surf.onRoad || surf.distFromCenter < Math.max(surf.halfWidth, 4.5) + minPad) return false;
    // Keep spawn safe
    if (Math.hypot(x - map.spawnPose.x, z - map.spawnPose.z) < 14 + minPad) return false;
    // Keep delivery drop-off stops clear
    for (let i = 0; i < map.stops.length; i += 1) {
      const st = map.stops[i];
      if (Math.hypot(x - st.x, z - st.z) < st.radius + 7 + minPad) return false;
    }
    // Keep Sky Launch Ramps clear
    for (let i = 0; i < map.ramps.length; i += 1) {
      const r = map.ramps[i];
      if (Math.hypot(x - r.x, z - r.z) < r.length * 0.65 + minPad) return false;
    }
    return true;
  };

  const treeFiles = isSakuraBiome
    ? [...GLADE_MAPLE_FILES, ...GLADE_BIRCH_FILES, ...GLADE_COMMON_TREE_FILES, ...GLADE_PINE_FILES]
    : [...GLADE_MAPLE_FILES, ...GLADE_BIRCH_FILES, ...GLADE_PINE_FILES, ...GLADE_COMMON_TREE_FILES];

  // 1. Lush Forests & Groves across dry procedural hills (185 trees across expanded 960m realm)
  let treesPlaced = 0;
  for (let attempt = 0; attempt < 1600 && treesPlaced < 185; attempt += 1) {
    const r = Math.sqrt(rand()) * (PROC_PLAYABLE_RADIUS - 18);
    const a = rand() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = map.groundHeightAt(x, z, 2);
    if (y < map.waterLevel + 0.95) continue;
    if (!isClearForPlacement(x, z, 4.8)) continue;

    // Gentle slope check so trees stand naturally on hills
    const yDx = map.groundHeightAt(x + 2.2, z, y + 2);
    const yDz = map.groundHeightAt(x, z + 2.2, y + 2);
    const slope = Math.hypot(yDx - y, yDz - y) / 2.2;
    if (slope > 0.72) continue;

    const file = treeFiles[Math.floor(rand() * treeFiles.length) % treeFiles.length];
    const isMaple = (GLADE_MAPLE_FILES as readonly string[]).includes(file);
    const isBirch = (GLADE_BIRCH_FILES as readonly string[]).includes(file);
    const isPine = (GLADE_PINE_FILES as readonly string[]).includes(file);
    const isCommon = (GLADE_COMMON_TREE_FILES as readonly string[]).includes(file);
    const isSakura = isSakuraBiome && (isMaple || (isCommon && rand() < 0.65));
    const isHeroMaple = !isSakuraBiome && isMaple && rand() < 0.45;
    const scale = 0.85 + rand() * 0.55;
    const treeCategory = isSakura
      ? 'sakura'
      : isMaple
        ? 'maple'
        : isBirch
          ? 'birch'
          : isPine
            ? 'pine'
            : 'commonTree';

    pushPlacement(liveTreePlacements, {
      modelId: getId(file),
      category: treeCategory,
      x,
      y: y - getSink(file) * scale,
      z,
      rotY: rand() * Math.PI * 2,
      tiltX: (rand() - 0.5) * 0.06,
      tiltZ: (rand() - 0.5) * 0.06,
      scale,
      tintIndex: Math.floor(rand() * 12),
      isForegroundHeroMaple: isHeroMaple,
      isSakura,
    });
    treesPlaced += 1;
  }

  // 2. Crown Floating Sky Islands with Studio Ghibli-style trees & wildflowers!
  for (let i = 0; i < map.skyIslands.length; i += 1) {
    const isl = map.skyIslands[i];
    const islandTreeCount = 3;
    for (let t = 0; t < islandTreeCount; t += 1) {
      const ang = (t / islandTreeCount) * Math.PI * 2 + i * 0.9;
      const dist = isl.radius * (0.58 + rand() * 0.22);
      const tx = isl.x + Math.cos(ang) * dist;
      const tz = isl.z + Math.sin(ang) * dist;
      const file = isSakuraBiome
        ? GLADE_MAPLE_FILES[t % GLADE_MAPLE_FILES.length]
        : GLADE_BIRCH_FILES[t % GLADE_BIRCH_FILES.length];
      pushPlacement(liveTreePlacements, {
        modelId: getId(file),
        category: isSakuraBiome ? 'sakura' : 'birch',
        x: tx,
        y: isl.y + 0.35,
        z: tz,
        rotY: rand() * Math.PI * 2,
        tiltX: 0,
        tiltZ: 0,
        scale: 0.72 + rand() * 0.28,
        tintIndex: t + i,
        isForegroundHeroMaple: !isSakuraBiome && t === 0,
        isSakura: isSakuraBiome,
      });
    }
  }

  // 3. Bushes (95)
  let bushesPlaced = 0;
  for (let attempt = 0; attempt < 760 && bushesPlaced < 95; attempt += 1) {
    const r = Math.sqrt(rand()) * (PROC_PLAYABLE_RADIUS - 18);
    const a = rand() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = map.groundHeightAt(x, z, 2);
    if (y < map.waterLevel + 0.7) continue;
    if (!isClearForPlacement(x, z, 2.8)) continue;
    const file = GLADE_BUSH_FILES[Math.floor(rand() * GLADE_BUSH_FILES.length) % GLADE_BUSH_FILES.length];
    const scale = 0.8 + rand() * 0.55;
    pushPlacement(bushPlacements, {
      modelId: getId(file),
      category: 'bush',
      x,
      y: y - getSink(file) * scale,
      z,
      rotY: rand() * Math.PI * 2,
      tiltX: 0,
      tiltZ: 0,
      scale,
      tintIndex: Math.floor(rand() * 12),
    });
    bushesPlaced += 1;
  }

  // 4. Tall Grass Tufts (280)
  let grassPlaced = 0;
  for (let attempt = 0; attempt < 1500 && grassPlaced < 280; attempt += 1) {
    const r = Math.sqrt(rand()) * (PROC_PLAYABLE_RADIUS - 18);
    const a = rand() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = map.groundHeightAt(x, z, 2);
    if (y < map.waterLevel + 0.65) continue;
    if (!isClearForPlacement(x, z, 1.4)) continue;
    const file = GLADE_GRASS_FILES[Math.floor(rand() * GLADE_GRASS_FILES.length) % GLADE_GRASS_FILES.length];
    const scale = 0.85 + rand() * 0.55;
    pushPlacement(grassPlacements, {
      modelId: getId(file),
      category: 'grass',
      x,
      y: y - getSink(file) * scale,
      z,
      rotY: rand() * Math.PI * 2,
      tiltX: 0,
      tiltZ: 0,
      scale,
      tintIndex: Math.floor(rand() * 12),
    });
    grassPlaced += 1;
  }

  // 5. Wildflower Clumps (140)
  let flowersPlaced = 0;
  for (let attempt = 0; attempt < 850 && flowersPlaced < 140; attempt += 1) {
    const r = Math.sqrt(rand()) * (PROC_PLAYABLE_RADIUS - 18);
    const a = rand() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = map.groundHeightAt(x, z, 2);
    if (y < map.waterLevel + 0.75) continue;
    if (!isClearForPlacement(x, z, 1.5)) continue;
    const file = GLADE_FLOWER_FILES[Math.floor(rand() * GLADE_FLOWER_FILES.length) % GLADE_FLOWER_FILES.length];
    const scale = 0.9 + rand() * 0.55;
    pushPlacement(flowerPlacements, {
      modelId: getId(file),
      category: 'flower',
      x,
      y: y - getSink(file) * scale,
      z,
      rotY: rand() * Math.PI * 2,
      tiltX: 0,
      tiltZ: 0,
      scale,
      tintIndex: Math.floor(rand() * 12),
    });
    flowersPlaced += 1;
  }

  // 6. Mossy River & Hill Boulders (64)
  let rocksPlaced = 0;
  for (let attempt = 0; attempt < 620 && rocksPlaced < 64; attempt += 1) {
    const r = Math.sqrt(rand()) * (PROC_PLAYABLE_RADIUS - 18);
    const a = rand() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = map.groundHeightAt(x, z, 2);
    if (y < map.waterLevel - 0.5) continue;
    if (!isClearForPlacement(x, z, 3.8)) continue;
    const file = GLADE_ROCK_FILES[Math.floor(rand() * GLADE_ROCK_FILES.length) % GLADE_ROCK_FILES.length];
    const scale = 0.75 + rand() * 0.75;
    pushPlacement(rockPlacements, {
      modelId: getId(file),
      category: 'rock',
      x,
      y: y - getSink(file) * scale,
      z,
      rotY: rand() * Math.PI * 2,
      tiltX: (rand() - 0.5) * 0.14,
      tiltZ: (rand() - 0.5) * 0.14,
      scale,
      tintIndex: Math.floor(rand() * 12),
    });
    rocksPlaced += 1;
  }

  return {
    placementsByModel,
    liveTreePlacements,
    deadTreePlacements: [],
    bushPlacements,
    plantPlacements: [],
    grassPlacements,
    flowerPlacements,
    petalPlacements: [],
    mushroomPlacements: [],
    rockPlacements,
    pathStonePlacements: [],
    totalInstances,
  };
}

export function createProceduralMorphWorldScene(
  map: ProceduralMorphMap,
  renderer: THREE.WebGLRenderer,
): ProceduralMorphWorldSceneHandle {
  const root = new THREE.Group();
  root.name = `proceduralMorphWorld_${map.biome.id}_${map.seed}`;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const animated: AnimatedPart[] = [];

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() ?? 4);

  // 1. Procedural Vertex-Colored & Textured Terrain Mesh
  const terrainMesh = buildTerrainMesh(map, geometries, materials, textures, maxAniso);
  root.add(terrainMesh);

  // 2. Stylized Multi-Layer Animated Ocean & Shoreline Foam
  const waterTex = makeWaterCausticTexture(map.biome.waterShallowHex, map.biome.waterDeepHex);
  waterTex.anisotropy = maxAniso;
  const shimmerTex = makeWaterShimmerTexture();
  shimmerTex.anisotropy = maxAniso;
  textures.push(waterTex, shimmerTex);

  const waterGeo = new THREE.PlaneGeometry(PROC_WORLD_SIZE * 2.4, PROC_WORLD_SIZE * 2.4, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.2,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });
  const shimmerMat = new THREE.MeshBasicMaterial({
    map: shimmerTex,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  geometries.push(waterGeo);
  materials.push(waterMat, shimmerMat);

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = map.waterLevel;
  waterMesh.name = 'procWaterPlane';
  root.add(waterMesh);

  const waterShimmerMesh = new THREE.Mesh(waterGeo, shimmerMat);
  waterShimmerMesh.position.y = map.waterLevel + 0.06;
  waterShimmerMesh.name = 'procWaterShimmer';
  root.add(waterShimmerMesh);

  const shorelineFoam = buildShorelineAccents(map, geometries, materials);
  if (shorelineFoam) root.add(shorelineFoam);

  // 3. Procedural Paved Road Ribbons with Raised 3D Stone Curbs
  const roadTex = makeRoadCanvasTexture(map.biome.roadHex, map.biome.roadStripeHex);
  roadTex.anisotropy = maxAniso;
  textures.push(roadTex);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.08,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(map.biome.roadHex).lerp(new THREE.Color(map.biome.cliffHex), 0.45),
    roughness: 0.85,
    metalness: 0.06,
  });
  materials.push(roadMat, curbMat);

  for (let i = 0; i < map.roads.length; i += 1) {
    const roadGroup = buildRoadRibbonMesh(map.roads[i], map, roadMat, curbMat, geometries);
    if (roadGroup) root.add(roadGroup);
  }

  // Shared composite landmark materials (varied roughness/metalness per threejs skill!)
  const checkerTex = makeCheckerTexture(map.biome.accentNum, map.biome.secondaryNum);
  checkerTex.anisotropy = maxAniso;
  textures.push(checkerTex);

  const rampTex = makeRampChevronTexture(map.biome.accentNum);
  rampTex.anisotropy = maxAniso;
  textures.push(rampTex);

  const rampDeckMat = new THREE.MeshStandardMaterial({
    map: rampTex,
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.22,
    emissive: new THREE.Color(map.biome.accentNum),
    emissiveIntensity: 0.22,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: map.biome.cliffHex,
    roughness: 0.88,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: map.biome.accentNum,
    roughness: 0.34,
    metalness: 0.28,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: map.biome.secondaryNum,
    roughness: 0.38,
    metalness: 0.24,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c542,
    roughness: 0.22,
    metalness: 0.78,
  });
  const glowAccentMat = new THREE.MeshStandardMaterial({
    color: map.biome.accentNum,
    emissive: new THREE.Color(map.biome.accentNum),
    emissiveIntensity: 0.82,
    roughness: 0.22,
    metalness: 0.15,
  });
  const glowSecMat = new THREE.MeshStandardMaterial({
    color: map.biome.secondaryNum,
    emissive: new THREE.Color(map.biome.secondaryNum),
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.15,
  });
  const checkerMat = new THREE.MeshStandardMaterial({
    map: checkerTex,
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0.18,
  });
  const islandTopMat = new THREE.MeshStandardMaterial({
    color: map.biome.groundHighHex,
    roughness: 0.76,
    metalness: 0.06,
  });
  materials.push(
    rampDeckMat,
    stoneMat,
    accentMat,
    secondaryMat,
    goldMat,
    glowAccentMat,
    glowSecMat,
    checkerMat,
    islandTopMat,
  );

  // 4. Sky Launch Ramps
  for (let i = 0; i < map.ramps.length; i += 1) {
    root.add(
      buildSkyLaunchRampGroup(
        map.ramps[i],
        map.biome,
        rampDeckMat,
        stoneMat,
        glowAccentMat,
        geometries,
      ),
    );
  }

  // 5. Composite Multi-Part Floating Sky Islands
  const satRockGeo = new THREE.DodecahedronGeometry(1.6, 0);
  geometries.push(satRockGeo);

  for (let i = 0; i < map.skyIslands.length; i += 1) {
    const isl = map.skyIslands[i];
    const islGroup = new THREE.Group();
    islGroup.position.set(isl.x, isl.y, isl.z);

    // Tapered faceted rock underside
    const underGeo = new THREE.CylinderGeometry(isl.radius * 0.94, isl.radius * 0.14, isl.thickness, 9);
    const capGeo = new THREE.CylinderGeometry(isl.radius, isl.radius * 0.96, 1.5, 11);
    const rimGeo = new THREE.TorusGeometry(isl.radius * 0.98, 0.36, 8, 26);
    geometries.push(underGeo, capGeo, rimGeo);

    const under = new THREE.Mesh(underGeo, stoneMat);
    under.position.y = -isl.thickness * 0.5 - 0.5;
    under.castShadow = true;
    islGroup.add(under);

    const cap = new THREE.Mesh(capGeo, islandTopMat);
    cap.position.y = -0.25;
    cap.receiveShadow = true;
    islGroup.add(cap);

    const rim = new THREE.Mesh(rimGeo, glowSecMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.22;
    islGroup.add(rim);

    // Orbiting miniature rocks around floating island for unmistakable sky-island silhouette
    const orbitPivot = new THREE.Group();
    for (let s = 0; s < 3; s += 1) {
      const a = (s / 3) * Math.PI * 2;
      const sat = new THREE.Mesh(satRockGeo, stoneMat);
      sat.position.set(Math.cos(a) * (isl.radius + 3.8), -2.2 - s * 1.1, Math.sin(a) * (isl.radius + 3.8));
      sat.scale.setScalar(0.8 + s * 0.25);
      orbitPivot.add(sat);
    }
    islGroup.add(orbitPivot);
    animated.push({
      obj: orbitPivot,
      kind: 'spinY',
      baseY: 0,
      speed: 0.35 + i * 0.1,
      amp: 0,
      phase: i * 1.3,
    });

    root.add(islGroup);
  }

  // 6. Glowing Air Morph Rings & Submerged Underwater Trench Arch Gates
  for (let i = 0; i < map.morphGates.length; i += 1) {
    const gate = map.morphGates[i];
    const gg = new THREE.Group();
    gg.position.set(gate.x, gate.y, gate.z);
    gg.rotation.y = gate.yaw;

    if (gate.kind === 'air-ring') {
      const outerGeo = new THREE.TorusGeometry(gate.radius, 0.42, 8, 24);
      const innerGeo = new THREE.TorusGeometry(gate.radius * 0.82, 0.16, 6, 20);
      geometries.push(outerGeo, innerGeo);
      const outer = new THREE.Mesh(outerGeo, glowSecMat);
      const inner = new THREE.Mesh(innerGeo, goldMat);
      gg.add(outer, inner);
      animated.push({
        obj: outer,
        kind: 'spinZ',
        baseY: 0,
        speed: 0.85,
        amp: 0,
        phase: i,
      });
    } else {
      // Underwater Trench Arch Portal rising from bed through shallow glowing water
      const archGeo = new THREE.TorusGeometry(gate.radius, 0.65, 8, 20, Math.PI);
      const colGeo = new THREE.CylinderGeometry(0.68, 1.05, 8.2, 8);
      geometries.push(archGeo, colGeo);

      const arch = new THREE.Mesh(archGeo, glowSecMat);
      arch.position.y = -0.2;
      gg.add(arch);

      for (const sx of [-gate.radius, gate.radius]) {
        const col = new THREE.Mesh(colGeo, stoneMat);
        col.position.set(sx, -4.1, 0);
        gg.add(col);
      }
    }
    root.add(gg);
  }

  // 7. Composite Bizarre Surreal Biome Megastructures
  const sharedMats = {
    checkerMat,
    accentMat,
    secondaryMat,
    stoneMat,
    goldMat,
    glowAccentMat,
    glowSecMat,
  };
  for (let i = 0; i < map.landmarks.length; i += 1) {
    root.add(buildBizarreLandmark(map.landmarks[i], map.biome, sharedMats, geometries, animated));
  }

  // 7b. Stylized Roadside Lantern Promenade lining every avenue
  const warmLanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: new THREE.Color(map.biome.isNatureBiome ? 0xffbe55 : map.biome.secondaryNum),
    emissiveIntensity: 0.95,
    roughness: 0.25,
    metalness: 0.1,
  });
  materials.push(warmLanternMat);
  const roadsideLanterns = buildRoadsideLanterns(map, stoneMat, warmLanternMat, geometries);
  if (roadsideLanterns) root.add(roadsideLanterns);

  // 8. Unmistakable Express Courier Delivery Bays at every Stop (Overhead Gantry Sign,
  //    Painted Parking Pad, Stacked Shipping Crates & Postal Drop Mailbox)
  const bayPadTex = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#2b323d';
      ctx.fillRect(0, 0, 512, 512);
      // Hazard stripe border around outer rim
      ctx.save();
      ctx.beginPath();
      ctx.arc(256, 256, 246, 0, Math.PI * 2);
      ctx.arc(256, 256, 206, 0, Math.PI * 2, true);
      ctx.clip();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = '#181c24';
      ctx.lineWidth = 22;
      for (let s = -512; s < 1024; s += 44) {
        ctx.beginPath();
        ctx.moveTo(s, 0);
        ctx.lineTo(s + 512, 512);
        ctx.stroke();
      }
      ctx.restore();
      // Inner painted bay circle + crisp corner parking brackets
      ctx.strokeStyle = '#fffdf7';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(256, 256, 194, 0, Math.PI * 2);
      ctx.stroke();
      // Parcel box icon in center
      ctx.fillStyle = '#d8a463';
      ctx.fillRect(202, 162, 108, 92);
      ctx.fillStyle = '#f4be37';
      ctx.fillRect(244, 162, 24, 92);
      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(212, 174, 24, 18);
      // Bold DELIVERY BAY lettering
      ctx.fillStyle = '#fffdf8';
      ctx.font = '900 44px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DELIVERY', 256, 316);
      ctx.fillStyle = '#f4be37';
      ctx.font = '900 32px system-ui, -apple-system, sans-serif';
      ctx.fillText('PARK BAY', 256, 358);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    textures.push(tex);
    return tex;
  })();

  const baySignTex = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#171c24';
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = '#f4be37';
      ctx.fillRect(0, 0, 512, 14);
      ctx.fillRect(0, 114, 512, 14);
      // Left parcel emblem
      ctx.fillStyle = '#d8a463';
      ctx.fillRect(28, 30, 68, 68);
      ctx.fillStyle = '#f4be37';
      ctx.fillRect(54, 30, 16, 68);
      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(36, 38, 14, 12);
      // Crisp signage copy
      ctx.fillStyle = '#fffdf8';
      ctx.font = '900 42px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('EXPRESS DROP', 114, 70);
      ctx.fillStyle = '#38e8b0';
      ctx.font = '800 22px system-ui, -apple-system, sans-serif';
      ctx.fillText('PARK IN BAY TO DELIVER', 116, 100);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    textures.push(tex);
    return tex;
  })();

  const bayPadMat = new THREE.MeshStandardMaterial({
    map: bayPadTex,
    roughness: 0.72,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const baySignMat = new THREE.MeshStandardMaterial({
    map: baySignTex,
    emissive: 0x3a2b0d,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.12,
  });
  const kraftCrateMat = new THREE.MeshStandardMaterial({
    color: 0xc99352,
    roughness: 0.84,
    metalness: 0.02,
  });
  const crateTapeMat = new THREE.MeshStandardMaterial({
    color: 0xf4be37,
    roughness: 0.48,
    metalness: 0.06,
  });
  const mailboxRedMat = new THREE.MeshStandardMaterial({
    color: 0xd93829,
    roughness: 0.36,
    metalness: 0.18,
  });
  const shippingLabelMat = new THREE.MeshStandardMaterial({
    color: 0xfffdf8,
    roughness: 0.6,
    metalness: 0.02,
  });
  materials.push(bayPadMat, baySignMat, kraftCrateMat, crateTapeMat, mailboxRedMat, shippingLabelMat);

  const daisGeo = new THREE.CylinderGeometry(5.5, 6.0, 0.24, 20);
  const padTopGeo = new THREE.CircleGeometry(5.35, 28);
  padTopGeo.rotateX(-Math.PI * 0.5);
  const padRingGeo = new THREE.TorusGeometry(5.35, 0.18, 8, 32);
  const padFootGeo = new THREE.CylinderGeometry(0.42, 0.52, 0.55, 8);
  const padPostGeo = new THREE.CylinderGeometry(0.22, 0.28, 5.4, 8);
  const padLanternGeo = new THREE.SphereGeometry(0.32, 10, 8);
  const gantryBeamGeo = new THREE.BoxGeometry(9.6, 0.46, 0.46);
  const gantrySignGeo = new THREE.BoxGeometry(6.8, 1.65, 0.26);
  const crateLargeGeo = new THREE.BoxGeometry(1.15, 0.92, 1.05);
  const crateSmallGeo = new THREE.BoxGeometry(0.76, 0.64, 0.72);
  const crateTapeGeo = new THREE.BoxGeometry(1.18, 0.14, 0.24);
  const crateLabelGeo = new THREE.BoxGeometry(0.32, 0.22, 0.04);
  const postboxBodyGeo = new THREE.BoxGeometry(0.72, 1.25, 0.62);
  const postboxTopGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.72, 12);
  postboxTopGeo.rotateZ(Math.PI * 0.5);
  const crestBoxGeo = new THREE.BoxGeometry(1.18, 0.96, 1.18);
  const crestTapeGeo = new THREE.BoxGeometry(1.22, 1.0, 0.24);
  geometries.push(
    daisGeo,
    padTopGeo,
    padRingGeo,
    padFootGeo,
    padPostGeo,
    padLanternGeo,
    gantryBeamGeo,
    gantrySignGeo,
    crateLargeGeo,
    crateSmallGeo,
    crateTapeGeo,
    crateLabelGeo,
    postboxBodyGeo,
    postboxTopGeo,
    crestBoxGeo,
    crestTapeGeo,
  );
  for (let i = 0; i < map.stops.length; i += 1) {
    const st = map.stops[i];
    const sg = new THREE.Group();
    sg.position.set(st.x, st.y, st.z);

    // Flush low-profile drive-on concrete loading bay pad
    const dais = new THREE.Mesh(daisGeo, stoneMat);
    dais.position.y = 0.08;
    dais.receiveShadow = true;
    sg.add(dais);

    const padTop = new THREE.Mesh(padTopGeo, bayPadMat);
    padTop.position.y = 0.22;
    padTop.receiveShadow = true;
    sg.add(padTop);

    const ring = new THREE.Mesh(padRingGeo, st.terrainDomain === 'water' ? glowSecMat : goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.24;
    sg.add(ring);

    // Twin wide-span overhead EXPRESS DROP gantry columns (kept well outside drive-in radius!)
    for (const side of [-1, 1]) {
      const px = side * 4.75;
      const foot = new THREE.Mesh(padFootGeo, stoneMat);
      foot.position.set(px, 0.28, -3.4);
      sg.add(foot);

      const post = new THREE.Mesh(padPostGeo, accentMat);
      post.position.set(px, 2.85, -3.4);
      post.castShadow = true;
      sg.add(post);

      const lamp = new THREE.Mesh(padLanternGeo, warmLanternMat);
      lamp.position.set(px, 5.75, -3.4);
      sg.add(lamp);
    }

    const gantryBeam = new THREE.Mesh(gantryBeamGeo, stoneMat);
    gantryBeam.position.set(0, 5.45, -3.4);
    gantryBeam.castShadow = true;
    sg.add(gantryBeam);

    const signBoard = new THREE.Mesh(gantrySignGeo, baySignMat);
    signBoard.position.set(0, 5.45, -3.15);
    sg.add(signBoard);
    const signBoardBack = new THREE.Mesh(gantrySignGeo, baySignMat);
    signBoardBack.position.set(0, 5.45, -3.65);
    signBoardBack.rotation.y = Math.PI;
    sg.add(signBoardBack);

    // Stacked kraft shipping parcels + red Express Postbox beside the bay
    const crate1 = new THREE.Mesh(crateLargeGeo, kraftCrateMat);
    crate1.position.set(-5.65, 0.48, -1.65);
    crate1.rotation.y = 0.22;
    crate1.castShadow = true;
    sg.add(crate1);

    const tape1 = new THREE.Mesh(crateTapeGeo, crateTapeMat);
    tape1.position.set(-5.65, 0.92, -1.65);
    tape1.rotation.y = 0.22;
    sg.add(tape1);

    const lbl1 = new THREE.Mesh(crateLabelGeo, shippingLabelMat);
    lbl1.position.set(-5.32, 0.62, -1.16);
    lbl1.rotation.y = 0.22;
    sg.add(lbl1);

    const crate2 = new THREE.Mesh(crateSmallGeo, kraftCrateMat);
    crate2.position.set(-5.55, 1.24, -1.72);
    crate2.rotation.y = -0.35;
    crate2.castShadow = true;
    sg.add(crate2);

    const postbox = new THREE.Mesh(postboxBodyGeo, mailboxRedMat);
    postbox.position.set(5.65, 0.65, -1.55);
    postbox.castShadow = true;
    sg.add(postbox);
    const postboxTop = new THREE.Mesh(postboxTopGeo, mailboxRedMat);
    postboxTop.position.set(5.65, 1.28, -1.55);
    sg.add(postboxTop);
    const postboxSlot = new THREE.Mesh(crateLabelGeo, shippingLabelMat);
    postboxSlot.position.set(5.65, 0.95, -1.23);
    sg.add(postboxSlot);

    // Rotating 3D Express Parcel Box crest above the gantry
    const crestGroup = new THREE.Group();
    crestGroup.position.set(0, 7.25, -3.4);
    const crestBox = new THREE.Mesh(crestBoxGeo, kraftCrateMat);
    const crestTapeA = new THREE.Mesh(crestTapeGeo, st.terrainDomain === 'water' ? glowSecMat : crateTapeMat);
    const crestTapeB = new THREE.Mesh(crestTapeGeo, st.terrainDomain === 'water' ? glowSecMat : crateTapeMat);
    crestTapeB.rotation.y = Math.PI * 0.5;
    crestGroup.add(crestBox, crestTapeA, crestTapeB);
    sg.add(crestGroup);
    animated.push({
      obj: crestGroup,
      kind: 'spinY',
      baseY: crestGroup.position.y,
      speed: 1.35,
      amp: 0,
      phase: i * 0.9,
    });

    root.add(sg);
  }

  // 9. Stylized AA Nature Foliage OR Rich Instanced Bizarre Biome Ground Scatter
  const obstacleColliders: CircleObstacleCollider[] = [];
  let natureAssets: GladeInstancedAssetsController | null = null;
  if (map.biome.isNatureBiome) {
    const naturePlan = buildProceduralNatureAssetPlan(map);
    natureAssets = createGladeInstancedAssets(root, naturePlan, {
      sunDirection: new THREE.Vector3(0.55, 0.76, 0.34).normalize(),
      alphaToCoverage: true,
    });
    for (let i = 0; i < naturePlan.liveTreePlacements.length; i += 1) {
      const t = naturePlan.liveTreePlacements[i];
      obstacleColliders.push({
        kind: 'tree',
        id: `proc_tree_${i}`,
        label: 'Tree Trunk',
        x: t.x,
        z: t.z,
        radius: Math.max(0.38, Math.min(1.12, 0.42 * t.scale)),
        minHeightY: t.y - 0.5,
        maxHeightY: t.y + 9.2 * t.scale,
      });
    }
    for (let i = 0; i < naturePlan.rockPlacements.length; i += 1) {
      const r = naturePlan.rockPlacements[i];
      obstacleColliders.push({
        kind: 'rock',
        id: `proc_rock_${i}`,
        label: 'Boulder',
        x: r.x,
        z: r.z,
        radius: Math.max(0.62, Math.min(2.35, 0.96 * r.scale)),
        minHeightY: r.y - 0.5,
        maxHeightY: r.y + 2.1 * r.scale,
      });
    }
  } else {
    root.add(buildBizarreBiomeScatter(map, sharedMats, geometries, obstacleColliders));
  }

  // 10. Distant Atmospheric Horizon Mountain Ring + Drifting Stylized Overhead Clouds
  root.add(buildHorizonRing(map, geometries, materials));
  const cloudsGroup = buildStylizedClouds(map, geometries, materials);
  root.add(cloudsGroup);
  animated.push({
    obj: cloudsGroup,
    kind: 'spinY',
    baseY: 0,
    speed: 0.0085,
    amp: 0,
    phase: 0,
  });

  // Solid Floating Sky Island rock undersides & decks (minHeightY lets ground vehicles drive freely underneath!)
  for (let i = 0; i < map.skyIslands.length; i += 1) {
    const isl = map.skyIslands[i];
    obstacleColliders.push({
      kind: 'rock',
      id: `proc_sky_island_${i}`,
      label: 'Floating Island',
      x: isl.x,
      z: isl.z,
      radius: isl.radius * 0.9,
      minHeightY: isl.y - isl.thickness - 0.5,
      maxHeightY: isl.y + 0.35,
    });
  }

  // Accurate per-biome Landmark Colliders (Torii gates use TWO pillars so you can drive/fly THROUGH the arch!)
  for (let i = 0; i < map.landmarks.length; i += 1) {
    const lm = map.landmarks[i];
    const cosY = Math.cos(lm.yaw);
    const sinY = Math.sin(lm.yaw);
    const toWorldXZ = (lx: number, lz: number): [number, number] => [
      lm.x + lx * cosY + lz * sinY,
      lm.z - lx * sinY + lz * cosY,
    ];

    if (map.biome.isNatureBiome) {
      // Vermilion Timber Torii Shrine Gate: left & right pillars at ±3.55*scale + overhead lintel beam
      for (const side of [-1, 1]) {
        const [px, pz] = toWorldXZ(side * 3.55 * lm.scale, 0);
        obstacleColliders.push({
          kind: 'rock',
          id: `proc_torii_pillar_${i}_${side}`,
          label: 'Torii Pillar',
          x: px,
          z: pz,
          radius: 0.95 * lm.scale,
          minHeightY: lm.y - 0.6,
          maxHeightY: lm.y + 10.6 * lm.scale,
        });
      }
      // Overhead crossbeams (aerial vehicles hit the lintel; ground craft pass cleanly underneath!)
      for (const bx of [-2.4, 0, 2.4]) {
        const [px, pz] = toWorldXZ(bx * lm.scale, 0);
        obstacleColliders.push({
          kind: 'rock',
          id: `proc_torii_beam_${i}_${bx}`,
          label: 'Torii Beam',
          x: px,
          z: pz,
          radius: 1.05 * lm.scale,
          minHeightY: lm.y + 8.1 * lm.scale,
          maxHeightY: lm.y + 11.4 * lm.scale,
        });
      }
    } else if (map.biome.id === 'porcelain-vaults') {
      // Colossal Kintsugi Torii Arch: left & right pillars at ±5.2*scale + elevated lintel at y=13.4..15.4
      for (const side of [-1, 1]) {
        const [px, pz] = toWorldXZ(side * 5.2 * lm.scale, 0);
        obstacleColliders.push({
          kind: 'rock',
          id: `proc_kintsugi_pillar_${i}_${side}`,
          label: 'Porcelain Pillar',
          x: px,
          z: pz,
          radius: 1.45 * lm.scale,
          minHeightY: lm.y - 0.6,
          maxHeightY: lm.y + 14.8 * lm.scale,
        });
      }
      for (const bx of [-3.2, 0, 3.2]) {
        const [px, pz] = toWorldXZ(bx * lm.scale, 0);
        obstacleColliders.push({
          kind: 'rock',
          id: `proc_kintsugi_lintel_${i}_${bx}`,
          label: 'Porcelain Arch',
          x: px,
          z: pz,
          radius: 1.4 * lm.scale,
          minHeightY: lm.y + 13.3 * lm.scale,
          maxHeightY: lm.y + 15.6 * lm.scale,
        });
      }
    } else if (map.biome.id === 'neon-mycelium') {
      // Giant Bioluminescent Mushroom: solid trunk stalk + elevated canopy dome (drive cleanly under cap!)
      obstacleColliders.push({
        kind: 'tree',
        id: `proc_mush_stalk_${i}`,
        label: 'Mushroom Stalk',
        x: lm.x,
        z: lm.z,
        radius: 2.25 * lm.scale,
        minHeightY: lm.y - 0.6,
        maxHeightY: lm.y + 13.2 * lm.scale,
      });
      obstacleColliders.push({
        kind: 'tree',
        id: `proc_mush_cap_${i}`,
        label: 'Mushroom Cap',
        x: lm.x,
        z: lm.z,
        radius: 6.4 * lm.scale,
        minHeightY: lm.y + 11.8 * lm.scale,
        maxHeightY: lm.y + 17.5 * lm.scale,
      });
    } else if (map.biome.id === 'checkerboard-reef') {
      // Coral Plinth base + elevated floating checkerboard cube
      obstacleColliders.push({
        kind: 'rock',
        id: `proc_reef_base_${i}`,
        label: 'Coral Plinth',
        x: lm.x,
        z: lm.z,
        radius: 4.1 * lm.scale,
        minHeightY: lm.y - 0.6,
        maxHeightY: lm.y + 4.3 * lm.scale,
      });
      const cubeY = lm.y + (14.5 + lm.variant * 2.5) * lm.scale;
      obstacleColliders.push({
        kind: 'rock',
        id: `proc_reef_cube_${i}`,
        label: 'Floating Monolith',
        x: lm.x,
        z: lm.z,
        radius: 4.2 * lm.scale,
        minHeightY: cubeY - 3.8 * lm.scale,
        maxHeightY: cubeY + 3.8 * lm.scale,
      });
    } else if (map.biome.id === 'crystal-dunes') {
      // Quartz Tuning-Fork Obelisk: wide hexagonal base + twin elevated prongs
      obstacleColliders.push({
        kind: 'rock',
        id: `proc_obelisk_base_${i}`,
        label: 'Quartz Base',
        x: lm.x,
        z: lm.z,
        radius: 4.2 * lm.scale,
        minHeightY: lm.y - 0.6,
        maxHeightY: lm.y + 3.9 * lm.scale,
      });
      for (const side of [-1, 1]) {
        const [px, pz] = toWorldXZ(side * 3.1 * lm.scale, 0);
        obstacleColliders.push({
          kind: 'rock',
          id: `proc_obelisk_prong_${i}_${side}`,
          label: 'Crystal Prong',
          x: px,
          z: pz,
          radius: 1.15 * lm.scale,
          minHeightY: lm.y + 3.4 * lm.scale,
          maxHeightY: lm.y + 19.6 * lm.scale,
        });
      }
    } else {
      // Floating / Spire monoliths: accurate cylindrical core
      obstacleColliders.push({
        kind: 'rock',
        id: `proc_landmark_${i}`,
        label: 'Monolith',
        x: lm.x,
        z: lm.z,
        radius: Math.max(1.5, Math.min(3.8, 2.1 * lm.scale)),
        minHeightY: lm.y - 0.6,
        maxHeightY: lm.y + 15.5 * lm.scale,
      });
    }
  }
  for (let i = 0; i < map.morphGates.length; i += 1) {
    const gate = map.morphGates[i];
    if (gate.kind === 'water-arch') {
      const cosY = Math.cos(gate.yaw);
      const sinY = Math.sin(gate.yaw);
      for (const side of [-1, 1]) {
        const px = gate.x + cosY * (side * gate.radius);
        const pz = gate.z - sinY * (side * gate.radius);
        obstacleColliders.push({
          kind: 'rock',
          id: `proc_arch_${i}_${side}`,
          label: 'Arch Pillar',
          x: px,
          z: pz,
          radius: 0.88,
          minHeightY: gate.y - 8.4,
          maxHeightY: gate.y + 1.2,
        });
      }
    }
  }
  for (let i = 0; i < map.stops.length; i += 1) {
    const st = map.stops[i];
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
      obstacleColliders.push({
        kind: 'rock',
        id: `proc_post_${i}_${k}`,
        label: 'Pavilion Pillar',
        x: st.x + Math.cos(a) * 5.2,
        z: st.z + Math.sin(a) * 5.2,
        radius: 0.38,
        minHeightY: st.y - 0.4,
        maxHeightY: st.y + 5.1,
      });
    }
  }

  let disposed = false;

  return {
    root,
    map,
    obstacleColliders,
    setVisible: (visible: boolean) => {
      root.visible = visible;
    },
    update: (dt: number, elapsed: number) => {
      if (disposed || !root.visible) return;
      waterTex.offset.x = (elapsed * 0.018) % 1;
      waterTex.offset.y = (elapsed * 0.012) % 1;
      shimmerTex.offset.x = (-elapsed * 0.014) % 1;
      shimmerTex.offset.y = (elapsed * 0.019) % 1;
      natureAssets?.updateWind(elapsed, 1.0);

      for (let i = 0; i < animated.length; i += 1) {
        const a = animated[i];
        if (a.kind === 'spinY') {
          a.obj.rotation.y += dt * a.speed;
        } else if (a.kind === 'spinZ') {
          a.obj.rotation.z += dt * a.speed;
        } else if (a.kind === 'bob') {
          a.obj.position.y = a.baseY + Math.sin(elapsed * a.speed + a.phase) * a.amp;
        }
      }
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      natureAssets?.dispose();
      natureAssets = null;
      for (let i = 0; i < geometries.length; i += 1) geometries[i].dispose();
      for (let i = 0; i < materials.length; i += 1) materials[i].dispose();
      for (let i = 0; i < textures.length; i += 1) textures[i].dispose();
      root.clear();
    },
  };
}

// Keep unused imports referenced cleanly if needed
void PROC_CELL_SIZE;
void PROC_WORLD_HALF;
