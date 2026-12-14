import * as THREE from 'three';
import {
  type DeliveryCottageSpec,
  type DeliveryRoadSpec,
  getDeliveryBumps,
  getDeliveryCottages,
  getDeliveryPowerlines,
  getDeliveryRoads,
  getDeliveryStreetlights,
  sampleGladeMeshSurfaceY,
} from './deliveryInfrastructure';
import { createStylizedAAStoneMaterial } from './stylizedAAShader';

// ---------------------------------------------------------------------------
// Skyline Courier — 3D Stylized Anime Delivery Infrastructure Builder
// Mounts inside `createGladeLevel` (`group`) in Glade-local coordinates.
// ---------------------------------------------------------------------------

export interface DeliveryInfrastructureController {
  readonly group: THREE.Group;
  readonly cottageCount: number;
  readonly roadCount: number;
  readonly streetlightCount: number;
  readonly powerlineRunCount: number;
  update: (dt: number, elapsed: number, lanternGlow: number) => void;
  dispose: () => void;
}

// ---------------------------------------------------------------------------
// Procedural Hand-Painted Stylized Road Textures (zero external network fetches)
// ---------------------------------------------------------------------------

function createCobblestoneTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Warm sun-baked limestone mortar bed
  ctx.fillStyle = '#c8bfa8';
  ctx.fillRect(0, 0, 256, 256);

  const stonePalette = ['#dfd6c3', '#d3c9b5', '#c9beaa', '#e6decb', '#bdb3a0', '#d8ccb4'];
  const rows = 8;
  const rowH = 256 / rows;

  // Deterministic pseudo-random for crisp repeatable tiles
  let seed = 4129;
  const nextRand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let r = 0; r < rows; r += 1) {
    const cols = 6;
    const colW = 256 / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c += 1) {
      const x = c * colW + offset + 2.5;
      const y = r * rowH + 2.5;
      const w = colW - 5;
      const h = rowH - 5;
      const col = stonePalette[Math.floor(nextRand() * stonePalette.length)];
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.fill();

      // Subtle sunlit top highlight on each cobble
      ctx.fillStyle = 'rgba(255, 252, 240, 0.24)';
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, w - 4, h * 0.36, 3);
      ctx.fill();

      // Soft bottom shadow bevel
      ctx.fillStyle = 'rgba(92, 84, 72, 0.16)';
      ctx.fillRect(x + 3, y + h - 4, w - 6, 3);
    }
  }

  // Subtle side curb stone bands along left and right edges (U = 0..0.11 and 0.89..1.0)
  ctx.fillStyle = '#b4ab97';
  ctx.fillRect(0, 0, 24, 256);
  ctx.fillRect(232, 0, 24, 256);
  ctx.fillStyle = '#ebe4d2';
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(2, y + 2, 18, 28);
    ctx.fillRect(236, y + 2, 18, 28);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createDirtShortcutTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Warm creamy ochre earth matching Fuyukaze trails
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0.0, '#b5a278');
  grad.addColorStop(0.16, '#d9c498');
  grad.addColorStop(0.32, '#c8b184');
  grad.addColorStop(0.5, '#dfcca0');
  grad.addColorStop(0.68, '#c8b184');
  grad.addColorStop(0.84, '#d9c498');
  grad.addColorStop(1.0, '#b5a278');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  let seed = 8821;
  const nextRand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 190; i += 1) {
    const x = nextRand() * 256;
    const y = nextRand() * 256;
    const r = 1.2 + nextRand() * 3.4;
    ctx.fillStyle = nextRand() > 0.5 ? 'rgba(248, 240, 218, 0.35)' : 'rgba(132, 108, 72, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createSunlitGlassTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Bright Studio Ghibli sunlit conservatory sky-cyan glass gradient
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0.0, '#c8f8ff');
  grad.addColorStop(0.45, '#7de0f5');
  grad.addColorStop(1.0, '#4bbbd9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Crisp anime diagonal sunlit sheen bands
  ctx.fillStyle = 'rgba(255, 255, 245, 0.42)';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(86, 0);
  ctx.lineTo(0, 128);
  ctx.lineTo(0, 62);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 253, 232, 0.32)';
  ctx.beginPath();
  ctx.moveTo(148, 0);
  ctx.lineTo(196, 0);
  ctx.lineTo(44, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  // Warm sunlit bronze/gold conservatory muntin grid
  ctx.strokeStyle = '#d9b56c';
  ctx.lineWidth = 6;
  for (let x = 0; x <= 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  ctx.lineWidth = 4;
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// Terrain-Hugging Road Ribbon Geometry Builder (with Skirt Edges)
// ---------------------------------------------------------------------------

function buildRoadRibbonGeometry(road: DeliveryRoadSpec): THREE.BufferGeometry {
  const pts = road.samples;
  const count = pts.length;
  const halfW = road.width * 0.5;
  const skirtOut = 0.65;
  const skirtDrop = -0.26;
  const crownLift = road.type === 'dirt-shortcut' ? 0.13 : 0.18;
  const edgeLift = road.type === 'dirt-shortcut' ? 0.09 : 0.13;

  // 5 cross-section vertices per sample:
  // 0: left skirt, 1: left edge, 2: center crown, 3: right edge, 4: right skirt
  const cols = 5;
  const positions = new Float32Array(count * cols * 3);
  const uvs = new Float32Array(count * cols * 2);
  const indices: number[] = [];

  let accumDist = 0;
  const vTileLength = road.type === 'dirt-shortcut' ? 7.5 : 4.8;

  for (let i = 0; i < count; i += 1) {
    const curr = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(count - 1, i + 1)];
    if (i > 0) {
      accumDist += Math.hypot(curr.x - prev.x, curr.z - prev.z);
    }

    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const tLen = Math.hypot(tx, tz) || 1;
    // Right perpendicular vector
    const rx = -tz / tLen;
    const rz = tx / tLen;

    const offsets = [
      -(halfW + skirtOut),
      -halfW,
      0,
      halfW,
      halfW + skirtOut,
    ];
    const lifts = [skirtDrop, edgeLift, crownLift, edgeLift, skirtDrop];
    const uCoords = [0.0, 0.08, 0.5, 0.92, 1.0];
    const vCoord = accumDist / vTileLength;

    for (let c = 0; c < cols; c += 1) {
      const wx = curr.x + rx * offsets[c];
      const wz = curr.z + rz * offsets[c];
      const wy = sampleGladeMeshSurfaceY(wx, wz) + lifts[c];

      const vIdx = i * cols + c;
      positions[vIdx * 3 + 0] = wx;
      positions[vIdx * 3 + 1] = wy;
      positions[vIdx * 3 + 2] = wz;
      uvs[vIdx * 2 + 0] = uCoords[c];
      uvs[vIdx * 2 + 1] = vCoord;
    }

    if (i < count - 1) {
      const rowA = i * cols;
      const rowB = (i + 1) * cols;
      for (let c = 0; c < cols - 1; c += 1) {
        const a = rowA + c;
        const b = rowA + c + 1;
        const d = rowB + c;
        const e = rowB + c + 1;
        // Counter-clockwise upward-facing (+Y) winding order
        indices.push(a, b, d);
        indices.push(b, e, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// Main 3D Scene Builder
// ---------------------------------------------------------------------------

export function createDeliveryInfrastructure(): DeliveryInfrastructureController {
  const group = new THREE.Group();
  group.name = 'autumnGlade_deliveryInfrastructure';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // --- Shared Stylized Anime Architectural Materials ---
  const cobbleTex = createCobblestoneTexture();
  if (cobbleTex) textures.push(cobbleTex);
  const dirtTex = createDirtShortcutTexture();
  if (dirtTex) textures.push(dirtTex);
  const sunlitGlassTex = createSunlitGlassTexture();
  if (sunlitGlassTex) textures.push(sunlitGlassTex);

  const cobbleRoadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#faf4e6',
      map: cobbleTex,
      roughness: 0.86,
      metalness: 0.02,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      fog: true,
    }),
  );

  const dirtRoadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f2e0bc',
      map: dirtTex,
      roughness: 0.92,
      metalness: 0.0,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      fog: true,
    }),
  );

  const plasterCreamMat = trackMat(
    createStylizedAAStoneMaterial({
      color: '#f7efe0',
      vertexColors: false,
      shadowColor: '#8d9cb5',
      rimColor: '#ffffff',
      rimStrength: 0.22,
      flatShading: true,
      name: 'delivery_plasterCream',
    }),
  );

  const plasterWarmMat = trackMat(
    createStylizedAAStoneMaterial({
      color: '#f5e2c4',
      vertexColors: false,
      shadowColor: '#9c8c80',
      rimColor: '#fff8e8',
      rimStrength: 0.22,
      flatShading: true,
      name: 'delivery_plasterWarm',
    }),
  );

  const stonePlinthMat = trackMat(
    createStylizedAAStoneMaterial({
      color: '#b7c2c9',
      vertexColors: false,
      shadowColor: '#4a6b8a',
      rimColor: '#e8f5ff',
      rimStrength: 0.18,
      flatShading: true,
      name: 'delivery_stonePlinth',
    }),
  );

  const woodTimberMat = trackMat(
    createStylizedAAStoneMaterial({
      color: '#734a30',
      vertexColors: false,
      shadowColor: '#422826',
      rimColor: '#f5dec2',
      rimStrength: 0.16,
      flatShading: true,
      name: 'delivery_woodTimber',
    }),
  );

  const woodWarmMat = trackMat(
    createStylizedAAStoneMaterial({
      color: '#b87d4b',
      vertexColors: false,
      shadowColor: '#6b4238',
      rimColor: '#fff0cc',
      rimStrength: 0.2,
      flatShading: true,
      name: 'delivery_woodWarm',
    }),
  );

  const roofVermilionMat = trackMat(
    createStylizedAAStoneMaterial({
      color: '#d94d3f',
      vertexColors: false,
      shadowColor: '#7d222e',
      rimColor: '#ffd2c2',
      rimStrength: 0.26,
      flatShading: true,
      name: 'delivery_roofVermilion',
    }),
  );

  const roofTealMat = trackMat(
    createStylizedAAStoneMaterial({
      color: '#325f75',
      vertexColors: false,
      shadowColor: '#1e384f',
      rimColor: '#b5ecff',
      rimStrength: 0.24,
      flatShading: true,
      name: 'delivery_roofTeal',
    }),
  );

  const roofThatchMat = trackMat(
    createStylizedAAStoneMaterial({
      color: '#d9a857',
      vertexColors: false,
      shadowColor: '#8c6137',
      rimColor: '#fff2cc',
      rimStrength: 0.22,
      flatShading: true,
      name: 'delivery_roofThatch',
    }),
  );

  // Sunlit Conservatory Glass Roof material (gleaming painted azure sky-glass + solar gold mullions)
  const glassRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d8fbff',
      map: sunlitGlassTex,
      emissive: new THREE.Color('#34b8d6'),
      emissiveIntensity: 0.38,
      roughness: 0.24,
      metalness: 0.08,
      fog: true,
    }),
  );

  const flowerFoliageMat = trackMat(
    createStylizedAAStoneMaterial({
      color: '#6ec255',
      vertexColors: false,
      shadowColor: '#3d7d52',
      rimColor: '#e6ffba',
      rimStrength: 0.2,
      flatShading: true,
      name: 'delivery_flowerFoliage',
    }),
  );

  const flowerBloomMat = trackMat(
    createStylizedAAStoneMaterial({
      color: '#ff9070',
      vertexColors: false,
      shadowColor: '#b54c54',
      rimColor: '#fff2d9',
      rimStrength: 0.24,
      flatShading: true,
      name: 'delivery_flowerBloom',
    }),
  );

  const metalDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2f3d4c',
      roughness: 0.42,
      metalness: 0.72,
      fog: true,
    }),
  );

  const speedBumpMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e8b648',
      roughness: 0.62,
      metalness: 0.08,
      fog: true,
    }),
  );

  const speedBumpStripeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#363b42',
      roughness: 0.75,
      metalness: 0.05,
      fog: true,
    }),
  );

  // Emissive glow materials animated cleanly in `update()` (zero allocations)
  const windowGlowBase = new THREE.Color('#ffda82');
  const windowGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: windowGlowBase.clone().multiplyScalar(1.05),
      fog: true,
    }),
  );

  const lampGlowBase = new THREE.Color('#ffe08a');
  const lampGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: lampGlowBase.clone().multiplyScalar(1.2),
      fog: true,
    }),
  );

  const energyPulseBase = new THREE.Color('#7cf6ff');
  const energyPulseMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: energyPulseBase.clone().multiplyScalar(1.25),
      fog: true,
    }),
  );

  const powerCableMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2c3d4a',
      emissive: new THREE.Color('#30c6e0'),
      emissiveIntensity: 0.45,
      roughness: 0.38,
      metalness: 0.65,
      fog: true,
    }),
  );

  // -------------------------------------------------------------------------
  // 1. Stylized Terrain-Hugging Roads & Tight Village Alleys
  // -------------------------------------------------------------------------
  const roads = getDeliveryRoads();
  const roadGroup = new THREE.Group();
  roadGroup.name = 'delivery_roads';
  group.add(roadGroup);

  // Alley decorative props (fence posts, side stone walls, wooden crates, overhead string lanterns)
  const fencePostGeo = trackGeo(new THREE.BoxGeometry(0.18, 1.35, 0.18));
  const fenceRailGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.12, 3.0));
  const alleyWallGeo = trackGeo(new THREE.BoxGeometry(0.42, 1.15, 2.8));
  const crateGeo = trackGeo(new THREE.BoxGeometry(0.85, 0.85, 0.85));
  const lanternBulbGeo = trackGeo(new THREE.SphereGeometry(0.24, 8, 6));
  const crossPoleGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 4.9, 6));
  const crossBeamGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 5.4, 6));

  for (const road of roads) {
    const ribbonGeo = trackGeo(buildRoadRibbonGeometry(road));
    const mat = road.type === 'dirt-shortcut' ? dirtRoadMat : cobbleRoadMat;
    const mesh = new THREE.Mesh(ribbonGeo, mat);
    mesh.name = `road_${road.id}`;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    roadGroup.add(mesh);

    // Frame tight village alleys with cozy stone walls, timber fences, crate stacks & overhead string lanterns
    if (road.type === 'tight-alley') {
      const alleyGroup = new THREE.Group();
      alleyGroup.name = `alley_dressing_${road.id}`;
      roadGroup.add(alleyGroup);

      const pts = road.samples;
      const wallOffset = road.width * 0.5 + 0.68;

      for (let i = 1; i < pts.length - 1; i += 2) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const next = pts[i + 1];
        const tx = next.x - prev.x;
        const tz = next.z - prev.z;
        const tLen = Math.hypot(tx, tz) || 1;
        const rx = -tz / tLen;
        const rz = tx / tLen;
        const segYaw = Math.atan2(tx, tz);

        for (const side of [-1, 1] as const) {
          const wx = curr.x + rx * wallOffset * side;
          const wz = curr.z + rz * wallOffset * side;
          const wy = sampleGladeMeshSurfaceY(wx, wz);

          if (i % 4 === 1) {
            // Low cobblestone village garden wall + timber top cap
            const wall = new THREE.Mesh(alleyWallGeo, stonePlinthMat);
            wall.position.set(wx, wy + 0.42, wz);
            wall.rotation.y = segYaw;
            wall.castShadow = true;
            wall.receiveShadow = true;
            alleyGroup.add(wall);

            // Cozy wooden parcel crate tucked beside the wall
            if ((i + (side > 0 ? 1 : 0)) % 3 === 0) {
              const crate = new THREE.Mesh(crateGeo, woodWarmMat);
              crate.position.set(
                wx + rx * side * 0.55,
                wy + 0.36,
                wz + rz * side * 0.55,
              );
              crate.rotation.y = segYaw + 0.25 * side;
              crate.castShadow = true;
              crate.receiveShadow = true;
              alleyGroup.add(crate);
            }
          } else {
            // Warm timber fence section
            const post = new THREE.Mesh(fencePostGeo, woodTimberMat);
            post.position.set(wx, wy + 0.56, wz);
            post.castShadow = true;
            alleyGroup.add(post);

            const rail = new THREE.Mesh(fenceRailGeo, woodWarmMat);
            rail.position.set(wx, wy + 0.88, wz);
            rail.rotation.y = segYaw;
            alleyGroup.add(rail);
          }
        }

        // Overhead timber lantern arch every ~14m along the alley
        if (i % 5 === 1) {
          const archX = curr.x;
          const archZ = curr.z;
          const lx = archX - rx * (wallOffset + 0.15);
          const lz = archZ - rz * (wallOffset + 0.15);
          const rxPos = archX + rx * (wallOffset + 0.15);
          const rzPos = archZ + rz * (wallOffset + 0.15);
          const ly = sampleGladeMeshSurfaceY(lx, lz);
          const ry = sampleGladeMeshSurfaceY(rxPos, rzPos);
          const topY = Math.max(ly, ry) + 4.45;

          const leftPost = new THREE.Mesh(crossPoleGeo, woodTimberMat);
          leftPost.position.set(lx, ly + 2.25, lz);
          leftPost.castShadow = true;
          alleyGroup.add(leftPost);

          const rightPost = new THREE.Mesh(crossPoleGeo, woodTimberMat);
          rightPost.position.set(rxPos, ry + 2.25, rzPos);
          rightPost.castShadow = true;
          alleyGroup.add(rightPost);

          const beam = new THREE.Mesh(crossBeamGeo, woodTimberMat);
          beam.position.set(archX, topY, archZ);
          beam.rotation.order = 'YXZ';
          beam.rotation.y = segYaw;
          beam.rotation.z = Math.PI * 0.5;
          alleyGroup.add(beam);

          // 3 warm hanging paper lanterns across the alley arch
          for (const frac of [-0.32, 0, 0.32]) {
            const lantern = new THREE.Mesh(lanternBulbGeo, lampGlowMat);
            lantern.position.set(
              archX + rx * frac * (road.width * 0.9),
              topY - 0.38 - (1 - Math.abs(frac)) * 0.14,
              archZ + rz * frac * (road.width * 0.9),
            );
            alleyGroup.add(lantern);
          }
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // 2. 10 Composite Stylized Delivery Cottages (4 with Sunlit Glass Roofs!)
  // -------------------------------------------------------------------------
  const cottages = getDeliveryCottages();
  const cottageGroup = new THREE.Group();
  cottageGroup.name = 'delivery_cottages';
  group.add(cottageGroup);

  const dropPadRingGeo = trackGeo(new THREE.RingGeometry(2.5, 3.05, 24));
  dropPadRingGeo.rotateX(-Math.PI * 0.5);
  const dropPadFillGeo = trackGeo(new THREE.CircleGeometry(2.5, 24));
  dropPadFillGeo.rotateX(-Math.PI * 0.5);

  const buildCottage = (spec: DeliveryCottageSpec): THREE.Group => {
    const cg = new THREE.Group();
    cg.name = `cottage_${spec.id}`;

    // Sample terrain across the 4 corners so the stone foundation plinth ALWAYS
    // embeds cleanly into hillsides with zero downhill gap!
    const hw = spec.width * 0.5;
    const hd = spec.depth * 0.5;
    const cosY = Math.cos(spec.yaw);
    const sinY = Math.sin(spec.yaw);
    const toWorldXZ = (lx: number, lz: number): [number, number] => [
      spec.x + lx * cosY + lz * sinY,
      spec.z - lx * sinY + lz * cosY,
    ];

    let minCornerY = spec.gladeY;
    let maxCornerY = spec.gladeY;
    for (const sx of [-hw, hw]) {
      for (const sz of [-hd, hd]) {
        const [wx, wz] = toWorldXZ(sx, sz);
        const h = sampleGladeMeshSurfaceY(wx, wz);
        if (h < minCornerY) minCornerY = h;
        if (h > maxCornerY) maxCornerY = h;
      }
    }

    // Floor level sits slightly above the highest corner so the ground floor never sinks
    const floorBaseY = Math.max(spec.gladeY + 0.18, maxCornerY + 0.08);
    const plinthBottomY = minCornerY - 1.6;
    const plinthHeight = Math.max(1.8, floorBaseY - plinthBottomY);

    cg.position.set(spec.x, floorBaseY, spec.z);
    cg.rotation.y = spec.yaw;

    // 1) Grounded Stone Foundation Plinth
    const plinthGeo = trackGeo(new THREE.BoxGeometry(spec.width + 0.65, plinthHeight, spec.depth + 0.65));
    const plinth = new THREE.Mesh(plinthGeo, stonePlinthMat);
    plinth.position.y = -plinthHeight * 0.5;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    cg.add(plinth);

    // 2) Main Stucco Walls
    const wallHeight = spec.stories === 2 ? 5.6 : 3.45;
    const wallMat = spec.stories === 2 ? plasterCreamMat : plasterWarmMat;
    const wallsGeo = trackGeo(new THREE.BoxGeometry(spec.width, wallHeight, spec.depth));
    const walls = new THREE.Mesh(wallsGeo, wallMat);
    walls.position.y = wallHeight * 0.5;
    walls.castShadow = true;
    walls.receiveShadow = true;
    cg.add(walls);

    // 3) Timber Corner Posts & Belt Beam (classic Miyazaki half-timbered silhouette)
    const cornerPostGeo = trackGeo(new THREE.BoxGeometry(0.28, wallHeight + 0.08, 0.28));
    for (const sx of [-hw, hw]) {
      for (const sz of [-hd, hd]) {
        const post = new THREE.Mesh(cornerPostGeo, woodTimberMat);
        post.position.set(sx, wallHeight * 0.5, sz);
        post.castShadow = true;
        cg.add(post);
      }
    }
    if (spec.stories === 2) {
      const beltGeo = trackGeo(new THREE.BoxGeometry(spec.width + 0.24, 0.24, spec.depth + 0.24));
      const belt = new THREE.Mesh(beltGeo, woodTimberMat);
      belt.position.y = 3.05;
      cg.add(belt);
    }

    // 4) Front Timber Porch Deck, Doorway & Colored Awning (+Z face)
    const porchW = spec.width * 0.58;
    const porchD = 2.0;
    const porchDeckGeo = trackGeo(new THREE.BoxGeometry(porchW, 0.26, porchD));
    const porchDeck = new THREE.Mesh(porchDeckGeo, woodWarmMat);
    porchDeck.position.set(0, 0.06, hd + porchD * 0.5 - 0.05);
    porchDeck.receiveShadow = true;
    cg.add(porchDeck);

    // Porch support posts
    const porchPostGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 2.6, 6));
    for (const sx of [-porchW * 0.44, porchW * 0.44]) {
      const pPost = new THREE.Mesh(porchPostGeo, woodTimberMat);
      pPost.position.set(sx, 1.35, hd + porchD - 0.22);
      pPost.castShadow = true;
      cg.add(pPost);
    }

    // Accent-colored courier porch awning
    const awningMat = trackMat(
      createStylizedAAStoneMaterial({
        color: spec.accentColor,
        vertexColors: false,
        shadowColor: '#4c3e52',
        rimColor: '#fff6e8',
        rimStrength: 0.22,
        flatShading: true,
        name: `delivery_awning_${spec.id}`,
      }),
    );
    const awningGeo = trackGeo(new THREE.BoxGeometry(porchW + 0.4, 0.18, porchD + 0.45));
    const awning = new THREE.Mesh(awningGeo, awningMat);
    awning.position.set(0, 2.74, hd + porchD * 0.5);
    awning.rotation.x = 0.26;
    awning.castShadow = true;
    cg.add(awning);

    // Front Door + Jamb
    const doorGeo = trackGeo(new THREE.BoxGeometry(1.38, 2.24, 0.14));
    const door = new THREE.Mesh(doorGeo, woodTimberMat);
    door.position.set(0, 1.16, hd + 0.04);
    cg.add(door);

    const doorFrameGeo = trackGeo(new THREE.BoxGeometry(1.64, 2.42, 0.08));
    const doorFrame = new THREE.Mesh(doorFrameGeo, woodWarmMat);
    doorFrame.position.set(0, 1.21, hd + 0.01);
    cg.add(doorFrame);

    // Porch Hanging Welcome Lantern
    const porchLamp = new THREE.Mesh(lanternBulbGeo, lampGlowMat);
    porchLamp.position.set(0, 2.38, hd + porchD - 0.35);
    cg.add(porchLamp);

    // 5) Glowing Shuttered Windows + Cozy Flower Boxes on Front, Left & Right walls
    const winGeo = trackGeo(new THREE.BoxGeometry(1.05, 1.1, 0.1));
    const winFrameGeo = trackGeo(new THREE.BoxGeometry(1.28, 1.3, 0.07));
    const flowerBoxGeo = trackGeo(new THREE.BoxGeometry(1.26, 0.26, 0.32));
    const flowerTuftGeo = trackGeo(new THREE.BoxGeometry(1.14, 0.2, 0.24));
    const bloomDotGeo = trackGeo(new THREE.SphereGeometry(0.11, 6, 5));

    const addWindow = (wx: number, wy: number, wz: number, rotY: number, withFlowerBox = false) => {
      const frame = new THREE.Mesh(winFrameGeo, woodTimberMat);
      frame.position.set(wx, wy, wz);
      frame.rotation.y = rotY;
      cg.add(frame);

      const pane = new THREE.Mesh(winGeo, windowGlowMat);
      pane.position.set(
        wx + Math.sin(rotY) * 0.04,
        wy,
        wz + Math.cos(rotY) * 0.04,
      );
      pane.rotation.y = rotY;
      cg.add(pane);

      if (withFlowerBox) {
        const outX = Math.sin(rotY) * 0.18;
        const outZ = Math.cos(rotY) * 0.18;
        const box = new THREE.Mesh(flowerBoxGeo, woodWarmMat);
        box.position.set(wx + outX, wy - 0.72, wz + outZ);
        box.rotation.y = rotY;
        cg.add(box);

        const tuft = new THREE.Mesh(flowerTuftGeo, flowerFoliageMat);
        tuft.position.set(wx + outX, wy - 0.56, wz + outZ);
        tuft.rotation.y = rotY;
        cg.add(tuft);

        for (const ox of [-0.34, 0, 0.34]) {
          const bloom = new THREE.Mesh(bloomDotGeo, flowerBloomMat);
          bloom.position.set(
            wx + outX + Math.cos(rotY) * ox,
            wy - 0.44,
            wz + outZ - Math.sin(rotY) * ox,
          );
          cg.add(bloom);
        }
      }
    };

    // Front ground-floor windows flanking door (with flower boxes!)
    addWindow(-hw * 0.62, 1.72, hd + 0.02, 0, true);
    addWindow(hw * 0.62, 1.72, hd + 0.02, 0, true);
    // Side windows
    addWindow(hw + 0.02, 1.72, 0, Math.PI * 0.5, true);
    addWindow(-hw - 0.02, 1.72, 0, -Math.PI * 0.5, true);
    if (spec.stories === 2) {
      addWindow(-hw * 0.48, 4.25, hd + 0.02, 0);
      addWindow(hw * 0.48, 4.25, hd + 0.02, 0);
      addWindow(hw + 0.02, 4.25, 0, Math.PI * 0.5);
      addWindow(-hw - 0.02, 4.25, 0, -Math.PI * 0.5);
    }

    // 6) Roof Assembly — Standard Pitched Gable OR Sunlit Conservatory Glass Roof
    const roofRise = spec.hasSunlitGlassRoof ? 2.55 : 2.85;
    const roofOverhangX = spec.width + 1.4;
    const roofSlopeHalfZ = spec.depth * 0.5 + 0.85;
    const slopeLen = Math.hypot(roofSlopeHalfZ, roofRise);
    const slopeAngle = Math.atan2(roofRise, roofSlopeHalfZ);

    // Gable triangular end walls
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-hd, 0);
    gableShape.lineTo(hd, 0);
    gableShape.lineTo(0, roofRise);
    gableShape.closePath();
    const gableGeo = trackGeo(
      new THREE.ExtrudeGeometry(gableShape, {
        depth: spec.width - 0.08,
        bevelEnabled: false,
      }),
    );
    gableGeo.rotateY(Math.PI * 0.5);
    gableGeo.translate(-(spec.width - 0.08) * 0.5, wallHeight, 0);
    const gableMesh = new THREE.Mesh(gableGeo, wallMat);
    gableMesh.castShadow = true;
    cg.add(gableMesh);

    if (spec.hasSunlitGlassRoof) {
      // Sunlit Conservatory Glass Roof (Drone wireless charging anchor!)
      const glassPanelGeo = trackGeo(new THREE.BoxGeometry(roofOverhangX - 0.1, 0.2, slopeLen));
      for (const side of [-1, 1] as const) {
        const panel = new THREE.Mesh(glassPanelGeo, glassRoofMat);
        panel.position.set(
          0,
          wallHeight + roofRise * 0.5,
          side * (roofSlopeHalfZ * 0.5),
        );
        panel.rotation.x = side * slopeAngle;
        panel.castShadow = true;
        cg.add(panel);
      }

      // Warm timber conservatory mullions & crisp eaves fascia framing the sunlit glass
      const mullionGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.28, slopeLen + 0.14));
      const mullionXs = [-roofOverhangX * 0.48, -roofOverhangX * 0.16, roofOverhangX * 0.16, roofOverhangX * 0.48];
      for (const mx of mullionXs) {
        for (const side of [-1, 1] as const) {
          const mul = new THREE.Mesh(mullionGeo, woodTimberMat);
          mul.position.set(
            mx,
            wallHeight + roofRise * 0.5 + 0.04,
            side * (roofSlopeHalfZ * 0.5),
          );
          mul.rotation.x = side * slopeAngle;
          cg.add(mul);
        }
      }

      // Luminous Solar Collector Ridge Bar along the roof peak (visual cue for Drone charging!)
      const ridgeBarGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.24, roofOverhangX + 0.2, 8));
      ridgeBarGeo.rotateZ(Math.PI * 0.5);
      const ridgeBar = new THREE.Mesh(ridgeBarGeo, energyPulseMat);
      ridgeBar.position.set(0, wallHeight + roofRise + 0.16, 0);
      cg.add(ridgeBar);
    } else {
      const roofMat =
        spec.roofStyle === 'vermilion'
          ? roofVermilionMat
          : spec.roofStyle === 'thatch'
            ? roofThatchMat
            : roofTealMat;
      const slopeGeo = trackGeo(new THREE.BoxGeometry(roofOverhangX, 0.28, slopeLen));
      for (const side of [-1, 1] as const) {
        const slope = new THREE.Mesh(slopeGeo, roofMat);
        slope.position.set(
          0,
          wallHeight + roofRise * 0.5,
          side * (roofSlopeHalfZ * 0.5),
        );
        slope.rotation.x = side * slopeAngle;
        slope.castShadow = true;
        slope.receiveShadow = true;
        cg.add(slope);
      }

      // Ridge timber cap
      const ridgeGeo = trackGeo(new THREE.BoxGeometry(roofOverhangX + 0.24, 0.34, 0.34));
      const ridge = new THREE.Mesh(ridgeGeo, woodTimberMat);
      ridge.position.set(0, wallHeight + roofRise + 0.12, 0);
      cg.add(ridge);

      // Cozy stone chimney
      const chimneyGeo = trackGeo(new THREE.BoxGeometry(1.05, 2.3, 1.05));
      const chimney = new THREE.Mesh(chimneyGeo, stonePlinthMat);
      chimney.position.set(hw * 0.52, wallHeight + roofRise * 0.72, -hd * 0.35);
      chimney.castShadow = true;
      cg.add(chimney);
    }

    // 7) Courtyard Drop-Off Apron & Courier Post Sign (placed in world-grounded coords)
    const dropGroup = new THREE.Group();
    const dropY = spec.dropZone.gladeY;
    dropGroup.position.set(spec.dropZone.x, dropY + 0.08, spec.dropZone.z);

    const apronFill = new THREE.Mesh(dropPadFillGeo, cobbleRoadMat);
    apronFill.receiveShadow = true;
    dropGroup.add(apronFill);

    const apronRing = new THREE.Mesh(dropPadRingGeo, awningMat);
    apronRing.position.y = 0.02;
    dropGroup.add(apronRing);

    // Wooden parcel postbox standing beside the drop pad
    const postOffsetAngle = spec.yaw + Math.PI * 0.5;
    const postX = Math.sin(postOffsetAngle) * 3.35;
    const postZ = Math.cos(postOffsetAngle) * 3.35;
    const postStandGeo = trackGeo(new THREE.BoxGeometry(0.22, 1.55, 0.22));
    const postStand = new THREE.Mesh(postStandGeo, woodTimberMat);
    postStand.position.set(postX, 0.72, postZ);
    postStand.castShadow = true;
    dropGroup.add(postStand);

    const mailBoxGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.52, 0.44));
    const mailBox = new THREE.Mesh(mailBoxGeo, awningMat);
    mailBox.position.set(postX, 1.52, postZ);
    mailBox.rotation.y = spec.yaw;
    mailBox.castShadow = true;
    dropGroup.add(mailBox);

    cottageGroup.add(dropGroup);
    return cg;
  };

  for (const spec of cottages) {
    cottageGroup.add(buildCottage(spec));
  }

  // -------------------------------------------------------------------------
  // 3. 3D Cobblestone Speed Bumps & Village Curbs
  // -------------------------------------------------------------------------
  const bumps = getDeliveryBumps();
  const bumpGroup = new THREE.Group();
  bumpGroup.name = 'delivery_speedBumps';
  group.add(bumpGroup);

  for (const b of bumps) {
    const bg = new THREE.Group();
    bg.position.set(b.x, b.gladeY + 0.07, b.z);
    bg.rotation.y = b.yaw;

    // Rounded half-cylinder hump spanning across the road (local X = width, Z = travel dir)
    const humpGeo = trackGeo(
      new THREE.CylinderGeometry(b.length * 0.5, b.length * 0.5, b.width, 10, 1, false, 0, Math.PI),
    );
    humpGeo.rotateZ(Math.PI * 0.5);
    humpGeo.scale(1, b.height / (b.length * 0.5), 1);

    const hump = new THREE.Mesh(humpGeo, speedBumpMat);
    hump.receiveShadow = true;
    hump.castShadow = true;
    bg.add(hump);

    // 3 dark contrast stripes along the hump so it reads cleanly at speed
    const stripeGeo = trackGeo(new THREE.BoxGeometry(0.45, b.height * 0.92, b.length * 0.78));
    for (const sx of [-b.width * 0.28, 0, b.width * 0.28]) {
      const stripe = new THREE.Mesh(stripeGeo, speedBumpStripeMat);
      stripe.position.set(sx, b.height * 0.42, 0);
      bg.add(stripe);
    }

    bumpGroup.add(bg);
  }

  // -------------------------------------------------------------------------
  // 4. Glowing Village Streetlights (Composite 5-Part Lamp Posts)
  // -------------------------------------------------------------------------
  const streetlights = getDeliveryStreetlights();
  const lampGroup = new THREE.Group();
  lampGroup.name = 'delivery_streetlights';
  group.add(lampGroup);

  const lampPlinthGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.34, 0.55, 6));
  const lampPoleGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.13, 4.65, 6));
  const lampArmGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.1, 1.05));
  const lampHeadGeo = trackGeo(new THREE.ConeGeometry(0.38, 0.32, 6));
  const lampCoreGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.14, 0.42, 6));

  for (const lamp of streetlights) {
    const lg = new THREE.Group();
    lg.position.set(lamp.x, lamp.gladeY, lamp.z);
    lg.rotation.y = lamp.yaw;

    const plinth = new THREE.Mesh(lampPlinthGeo, stonePlinthMat);
    plinth.position.y = 0.12;
    plinth.castShadow = true;
    lg.add(plinth);

    const pole = new THREE.Mesh(lampPoleGeo, metalDarkMat);
    pole.position.y = 2.35;
    pole.castShadow = true;
    lg.add(pole);

    // Bracket arm projecting forward (+Z = toward the road centerline)
    const arm = new THREE.Mesh(lampArmGeo, metalDarkMat);
    arm.position.set(0, 4.55, 0.45);
    lg.add(arm);

    const hood = new THREE.Mesh(lampHeadGeo, metalDarkMat);
    hood.position.set(0, 4.46, 0.88);
    lg.add(hood);

    const bulb = new THREE.Mesh(lampCoreGeo, lampGlowMat);
    bulb.position.set(0, 4.18, 0.88);
    lg.add(bulb);

    lampGroup.add(lg);
  }

  // -------------------------------------------------------------------------
  // 5. Overhead Utility Poles & Energized Catenary Powerline Spans
  // -------------------------------------------------------------------------
  const powerlines = getDeliveryPowerlines();
  const powerGroup = new THREE.Group();
  powerGroup.name = 'delivery_powerlines';
  group.add(powerGroup);

  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.24, 11.4, 8));
  const crossArmGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.18, 0.2));
  const braceGeo = trackGeo(new THREE.BoxGeometry(0.08, 1.35, 0.08));
  const insulatorGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 0.34, 6));

  for (const run of powerlines) {
    const runGroup = new THREE.Group();
    runGroup.name = `powerline_${run.id}`;
    powerGroup.add(runGroup);

    const poleAnchorSets: Array<readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [];

    for (const p of run.poles) {
      const pg = new THREE.Group();
      pg.position.set(p.x, p.gladeY, p.z);
      pg.rotation.y = p.yaw;

      // Grounded utility timber pole extending -1.2m below terrain
      const poleMesh = new THREE.Mesh(poleGeo, woodTimberMat);
      poleMesh.position.y = p.height - 5.7 + 0.5;
      poleMesh.castShadow = true;
      pg.add(poleMesh);

      // Steel cross-arm at pole height
      const crossArm = new THREE.Mesh(crossArmGeo, metalDarkMat);
      crossArm.position.y = p.height - 0.15;
      pg.add(crossArm);

      // Diagonal V-braces supporting cross-arm
      for (const side of [-1, 1] as const) {
        const brace = new THREE.Mesh(braceGeo, metalDarkMat);
        brace.position.set(side * 0.56, p.height - 0.65, 0);
        brace.rotation.z = side * 0.62;
        pg.add(brace);
      }

      // 3 glowing ceramic insulators carrying the energized lines
      const cableOffsets = [-1.35, 0, 1.35] as const;
      const cosY = Math.cos(p.yaw);
      const sinY = Math.sin(p.yaw);
      const anchors: THREE.Vector3[] = [];

      for (const ox of cableOffsets) {
        const ins = new THREE.Mesh(insulatorGeo, energyPulseMat);
        ins.position.set(ox, p.height + 0.1, 0);
        pg.add(ins);

        // World/glade anchor point for catenary cable attachment
        const ax = p.x + ox * cosY;
        const az = p.z - ox * sinY;
        const ay = p.gladeY + p.height + 0.24;
        anchors.push(new THREE.Vector3(ax, ay, az));
      }

      poleAnchorSets.push([anchors[0], anchors[1], anchors[2]]);
      runGroup.add(pg);
    }

    // Build smooth sagging catenary cables between consecutive poles
    for (let i = 0; i < poleAnchorSets.length - 1; i += 1) {
      const setA = poleAnchorSets[i];
      const setB = poleAnchorSets[i + 1];
      for (let c = 0; c < 3; c += 1) {
        const a = setA[c];
        const b = setB[c];
        const mid = new THREE.Vector3(
          (a.x + b.x) * 0.5,
          (a.y + b.y) * 0.5 - run.sag,
          (a.z + b.z) * 0.5,
        );
        const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
        const radius = c === 1 ? 0.055 : 0.04;
        const cableGeo = trackGeo(new THREE.TubeGeometry(curve, 12, radius, 5, false));
        const cableMesh = new THREE.Mesh(cableGeo, powerCableMat);
        runGroup.add(cableMesh);
      }
    }
  }

  // Mark any instanced meshes cleanly if added in future
  group.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) {
      obj.userData.isInfrastructure = true;
    }
  });

  // -------------------------------------------------------------------------
  // Per-Frame Update (Zero Allocations: lantern glow + inductive energy pulse)
  // -------------------------------------------------------------------------
  const update = (_dt: number, elapsed: number, lanternGlow: number): void => {
    const glowScale = 0.82 + lanternGlow * 0.78;
    lampGlowMat.color.copy(lampGlowBase).multiplyScalar(glowScale);
    windowGlowMat.color.copy(windowGlowBase).multiplyScalar(0.75 + lanternGlow * 0.65);

    const pulse = 0.92 + Math.sin(elapsed * 2.8) * 0.18;
    energyPulseMat.color.copy(energyPulseBase).multiplyScalar(1.05 * pulse);
    powerCableMat.emissiveIntensity = 0.32 + Math.sin(elapsed * 2.4) * 0.16;
    glassRoofMat.emissiveIntensity = 0.28 + Math.sin(elapsed * 1.6) * 0.1;
  };

  const dispose = (): void => {
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (const t of textures) t.dispose();
    group.clear();
  };

  return {
    group,
    cottageCount: cottages.length,
    roadCount: roads.length,
    streetlightCount: streetlights.length,
    powerlineRunCount: powerlines.length,
    update,
    dispose,
  };
}
