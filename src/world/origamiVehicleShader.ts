import * as THREE from 'three';
import {
  computeKinpakuFleckStrength,
  computeOrigamiCreaseThresholdDeg,
  computeOrigamiPaperColor,
  selectCreaseEdgeStyle,
  shouldApplyOrigamiToMesh,
} from './origamiVehicleLogic';

// ---------------------------------------------------------------------------
// Museum-Grade Handmade Japanese Washi, Kami & Kinpaku Origami Vehicle Shader
//
// Transforms ANY composite Three.js vehicle rig into a tactile, flat-faceted
// hand-folded Japanese paper origami sculpture — AND toggles back to normal PBR
// materials instantaneously and non-destructively!
//
// Features:
//  1. 512x512 Procedural Handmade Washi + Kozo Mulberry Fiber Texture Triad:
//     • Albedo: Sugeta bamboo-screen laid lines + interlocking translucent Kozo fibers
//     • Bump: Cross-laid Japanese Tant embossing + raised bast fibers + pulp tooth
//     • Roughness: Matte fibrous cardstock (0.84-0.96) + burnished silk micro-threads
//  2. Custom MeshStandardMaterial via onBeforeCompile (`fuyukaze_origami_master_v5`):
//     • Zero-stretch triplanar object-space Washi laid-paper & Kozo mulberry fiber relief
//     • True flat-triangle world-space faceted plane lighting with warm sunlit Washi key,
//       luminous sky-periwinkle shadow bounce, warm ground fill & distinct plane separation
//     • Pixel-crisp screen-space folded-edge paper-core bevel highlight (`fwidth(origFlatWorldN)`)
//       so every sharp fold ridge exposes the bright unbleached paper-fiber core!
//     • Authentic hand-folded diagonal crease diagram ridges across broad panels (paired
//       bright highlight + subtle valley shadow seam, like real folded origami sheets!)
//     • Authentic two-tone Japanese Kami paper backing (`!gl_FrontFacing`) showing
//       uncoated warm snow-ivory underside on open winglets, fins, fenders & scarf!
//     • Warm sunlit subsurface paper translucency wrap + backlit velvet rim scatter
//     • Delicate Kyoto Kinpaku pressed gold-leaf micro-flecks catching grazing sunlight
//     • Live Miura-ori accordion pleating & golden crease-wave pulse (`uOrigamiPulse`)
//  3. Crisp Architectural Fold-Crease Edges (THREE.EdgesGeometry LineSegments)
// ---------------------------------------------------------------------------

interface SharedOrigamiTextures {
  readonly paperAlbedoMap: THREE.Texture;
  readonly paperBumpMap: THREE.Texture;
  readonly paperRoughnessMap: THREE.Texture;
  readonly creaseMaterials: Map<string, THREE.LineBasicMaterial>;
}

const ORIGAMI_ORIG_MAT_KEY = '__origamiOriginalMaterial';
const ORIGAMI_MAT_KEY = '__origamiPaperMaterial';
const ORIGAMI_CREASE_KEY = '__origamiCreaseLines';

function createFallbackTexture(r: number, g: number, b: number, isSrgb: boolean): THREE.DataTexture {
  const data = new Uint8Array([r, g, b, 255]);
  const tex = new THREE.DataTexture(data, 1, 1);
  if (isSrgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createWashiPaperTextures(): {
  paperAlbedoMap: THREE.Texture;
  paperBumpMap: THREE.Texture;
  paperRoughnessMap: THREE.Texture;
} {
  if (typeof document === 'undefined') {
    return {
      paperAlbedoMap: createFallbackTexture(255, 253, 247, true),
      paperBumpMap: createFallbackTexture(128, 128, 128, false),
      paperRoughnessMap: createFallbackTexture(232, 232, 232, false),
    };
  }

  const size = 512;

  // Deterministic PRNG for clean, repeatable handmade Kyoto Washi & Kozo fibers
  let seed = 0x517cc1b7;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // 1. Clean Luminous Handmade Washi Albedo (warm ivory #fffdf8 + crisp Kozo fibers)
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  // 2. Micro-Embossed Japanese Tant Linen & Kozo Fiber Bump Map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  // 3. Fibrous Matte Paper Roughness Map (matte pulp with subtle silk-sheen fibers)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (aCtx && bCtx && rCtx) {
    aCtx.fillStyle = '#fffdf8';
    aCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    rCtx.fillStyle = 'rgb(232,232,232)';
    rCtx.fillRect(0, 0, size, size);

    // Subtle organic handmade deckle paper pulp variation
    for (let i = 0; i < 110; i += 1) {
      const cx = rand() * size;
      const cy = rand() * size;
      const rad = 16 + rand() * 44;
      const warm = rand() > 0.45;
      const g = aCtx.createRadialGradient(cx, cy, 1, cx, cy, rad);
      g.addColorStop(0, warm ? 'rgba(255, 248, 230, 0.14)' : 'rgba(238, 233, 224, 0.11)');
      g.addColorStop(1, 'rgba(255, 253, 248, 0)');
      aCtx.fillStyle = g;
      aCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

      const rb = Math.round(210 + rand() * 36);
      const rg = rCtx.createRadialGradient(cx, cy, 1, cx, cy, rad);
      rg.addColorStop(0, `rgba(${rb},${rb},${rb},0.26)`);
      rg.addColorStop(1, 'rgba(232,232,232,0)');
      rCtx.fillStyle = rg;
      rCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }

    // Traditional Sugeta bamboo-screen laid lines (horizontal laid ribs + periodic vertical chain lines)
    for (let y = 0; y < size; y += 4) {
      const ridge = y % 8 === 0 ? 154 : 104;
      bCtx.fillStyle = `rgba(${ridge},${ridge},${ridge},0.55)`;
      bCtx.fillRect(0, y, size, 1.6);
      if (y % 8 === 0) {
        aCtx.fillStyle = 'rgba(240, 234, 222, 0.22)';
        aCtx.fillRect(0, y, size, 1.1);
      }
    }
    for (let x = 0; x < size; x += 6) {
      const isChain = x % 36 === 0;
      const shade = isChain ? 164 : x % 12 === 0 ? 140 : 116;
      bCtx.fillStyle = `rgba(${shade},${shade},${shade},${isChain ? 0.58 : 0.34})`;
      bCtx.fillRect(x, 0, isChain ? 2.0 : 1.2, size);
      if (isChain) {
        aCtx.fillStyle = 'rgba(232, 224, 210, 0.24)';
        aCtx.fillRect(x, 0, 1.6, size);
      }
    }

    // Fine pressed Tant cardstock micro-tooth
    for (let i = 0; i < 4800; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const bVal = Math.round(104 + rand() * 48);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x, y, 1.8, 1.8);

      if (i % 3 === 0) {
        const rVal = Math.round(205 + rand() * 45);
        rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
        rCtx.fillRect(x, y, 2.0, 2.0);
      }
    }

    // Interlocking long translucent Kozo mulberry bast fibers (wrapped cleanly across edges)
    aCtx.lineCap = 'round';
    bCtx.lineCap = 'round';
    rCtx.lineCap = 'round';
    for (let i = 0; i < 290; i += 1) {
      const x0 = rand() * size;
      const y0 = rand() * size;
      const ang = rand() * Math.PI * 2;
      const len = 18 + rand() * 46;
      const curveBend = (rand() - 0.5) * 0.78;
      const cx = x0 + Math.cos(ang + curveBend) * len * 0.52;
      const cy = y0 + Math.sin(ang + curveBend) * len * 0.52;
      const x1 = x0 + Math.cos(ang) * len;
      const y1 = y0 + Math.sin(ang) * len;

      const isSilkGold = rand() > 0.84;
      const lw = 0.85 + rand() * 1.1;

      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          if (
            x0 + ox < -55 ||
            x0 + ox > size + 55 ||
            y0 + oy < -55 ||
            y0 + oy > size + 55
          ) {
            continue;
          }
          aCtx.strokeStyle = isSilkGold
            ? 'rgba(255, 236, 182, 0.46)'
            : 'rgba(235, 227, 212, 0.34)';
          aCtx.lineWidth = lw;
          aCtx.beginPath();
          aCtx.moveTo(x0 + ox, y0 + oy);
          aCtx.quadraticCurveTo(cx + ox, cy + oy, x1 + ox, y1 + oy);
          aCtx.stroke();

          bCtx.strokeStyle = isSilkGold
            ? 'rgba(220, 220, 220, 0.44)'
            : 'rgba(196, 196, 196, 0.36)';
          bCtx.lineWidth = lw * 1.15;
          bCtx.beginPath();
          bCtx.moveTo(x0 + ox, y0 + oy);
          bCtx.quadraticCurveTo(cx + ox, cy + oy, x1 + ox, y1 + oy);
          bCtx.stroke();

          rCtx.strokeStyle = isSilkGold ? 'rgba(136, 136, 136, 0.62)' : 'rgba(186, 186, 186, 0.48)';
          rCtx.lineWidth = lw * 1.05;
          rCtx.beginPath();
          rCtx.moveTo(x0 + ox, y0 + oy);
          rCtx.quadraticCurveTo(cx + ox, cy + oy, x1 + ox, y1 + oy);
          rCtx.stroke();
        }
      }
    }

    // Crisp diagonal origami fold tension score marks in bump map
    bCtx.strokeStyle = 'rgba(84, 84, 84, 0.28)';
    bCtx.lineWidth = 1.4;
    for (let d = -size; d < size * 2; d += 128) {
      bCtx.beginPath();
      bCtx.moveTo(d, 0);
      bCtx.lineTo(d + size, size);
      bCtx.stroke();
    }
  }

  const paperAlbedoMap = new THREE.CanvasTexture(albedoCanvas);
  paperAlbedoMap.colorSpace = THREE.SRGBColorSpace;
  paperAlbedoMap.wrapS = THREE.RepeatWrapping;
  paperAlbedoMap.wrapT = THREE.RepeatWrapping;
  paperAlbedoMap.repeat.set(2.2, 2.2);
  paperAlbedoMap.anisotropy = 4;
  paperAlbedoMap.needsUpdate = true;

  const paperBumpMap = new THREE.CanvasTexture(bumpCanvas);
  paperBumpMap.wrapS = THREE.RepeatWrapping;
  paperBumpMap.wrapT = THREE.RepeatWrapping;
  paperBumpMap.repeat.set(2.2, 2.2);
  paperBumpMap.anisotropy = 4;
  paperBumpMap.needsUpdate = true;

  const paperRoughnessMap = new THREE.CanvasTexture(roughCanvas);
  paperRoughnessMap.wrapS = THREE.RepeatWrapping;
  paperRoughnessMap.wrapT = THREE.RepeatWrapping;
  paperRoughnessMap.repeat.set(2.2, 2.2);
  paperRoughnessMap.anisotropy = 4;
  paperRoughnessMap.needsUpdate = true;

  return { paperAlbedoMap, paperBumpMap, paperRoughnessMap };
}

function extractMaterialMeta(mat: THREE.Material): {
  r: number;
  g: number;
  b: number;
  saturation: number;
  emissiveHex: number;
  emissiveIntensity: number;
  side: THREE.Side;
  transparent: boolean;
  opacity: number;
  depthWrite: boolean;
  isAdditive: boolean;
  hasVertexColors: boolean;
  hasCustomTextureMap: boolean;
} {
  const std = mat as THREE.MeshStandardMaterial;
  const col = std.color instanceof THREE.Color ? std.color : new THREE.Color(0xf8f6f0);
  const maxC = Math.max(col.r, col.g, col.b);
  const minC = Math.min(col.r, col.g, col.b);
  const saturation = maxC > 0.001 ? (maxC - minC) / maxC : 0;
  const emissive = std.emissive instanceof THREE.Color ? std.emissive.getHex() : 0x000000;
  const emissiveIntensity =
    typeof std.emissiveIntensity === 'number' ? std.emissiveIntensity : 0;
  const hasCustomTextureMap = Boolean(std.map && std.transparent && std.opacity < 0.99);

  return {
    r: col.r,
    g: col.g,
    b: col.b,
    saturation,
    emissiveHex: emissive,
    emissiveIntensity,
    side: mat.side,
    transparent: Boolean(mat.transparent),
    opacity: typeof mat.opacity === 'number' ? mat.opacity : 1,
    depthWrite: mat.depthWrite !== false,
    isAdditive: mat.blending === THREE.AdditiveBlending,
    hasVertexColors: Boolean(mat.vertexColors),
    hasCustomTextureMap,
  };
}

export interface OrigamiVehicleStyleController {
  applyToRoot: (root: THREE.Object3D, enabled: boolean) => void;
  refreshColorsOnRoot: (root: THREE.Object3D) => void;
  setMorphPulse: (pulse01: number) => void;
  disposeOnRoot: (root: THREE.Object3D) => void;
  dispose: () => void;
}

export function createOrigamiVehicleStyleController(): OrigamiVehicleStyleController {
  let shared: SharedOrigamiTextures | null = null;
  const morphPulseUniform = { value: 0 };

  const getShared = (): SharedOrigamiTextures => {
    if (!shared) {
      const { paperAlbedoMap, paperBumpMap, paperRoughnessMap } = createWashiPaperTextures();
      shared = {
        paperAlbedoMap,
        paperBumpMap,
        paperRoughnessMap,
        creaseMaterials: new Map(),
      };
    }
    return shared;
  };

  const getCreaseMaterial = (colorHex: number, opacity: number): THREE.LineBasicMaterial => {
    const s = getShared();
    const key = `${colorHex.toString(16)}_${opacity.toFixed(2)}`;
    const cached = s.creaseMaterials.get(key);
    if (cached) return cached;
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    s.creaseMaterials.set(key, mat);
    return mat;
  };

  const createOrigamiPaperMaterial = (sourceMat: THREE.Material): {
    material: THREE.MeshStandardMaterial;
    paperLuminance: number;
  } => {
    const meta = extractMaterialMeta(sourceMat);
    const paperRgb = computeOrigamiPaperColor(meta.r, meta.g, meta.b);
    const kinpakuStrength = computeKinpakuFleckStrength(paperRgb.luminance, meta.saturation);
    const s = getShared();

    const keepEmissive = meta.emissiveIntensity > 0.25 && meta.emissiveHex !== 0x000000;
    const kinpakuUniform = { value: keepEmissive ? 0.0 : kinpakuStrength };

    const origamiMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(paperRgb.r, paperRgb.g, paperRgb.b),
      map: s.paperAlbedoMap,
      bumpMap: s.paperBumpMap,
      bumpScale: 0.032,
      roughnessMap: s.paperRoughnessMap,
      roughness: 0.93,
      metalness: 0.0,
      envMapIntensity: 0.14,
      flatShading: true,
      side: THREE.DoubleSide,
      transparent: meta.transparent,
      opacity: meta.opacity,
      depthWrite: meta.depthWrite,
      vertexColors: meta.hasVertexColors,
      emissive: keepEmissive ? new THREE.Color(meta.emissiveHex) : new THREE.Color(0x000000),
      emissiveIntensity: keepEmissive ? Math.min(1.5, meta.emissiveIntensity * 0.95) : 0,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    origamiMat.userData.__kinpakuUniform = kinpakuUniform;

    origamiMat.customProgramCacheKey = () => 'fuyukaze_origami_master_v5';
    origamiMat.onBeforeCompile = (shader) => {
      shader.uniforms.uOrigamiPulse = morphPulseUniform;
      shader.uniforms.uKinpakuStrength = kinpakuUniform;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uOrigamiPulse;
          varying vec3 vOrigamiLocalPos;
          varying vec3 vOrigamiWorldPos;
          varying float vOrigamiCreaseRidge;
          `,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vOrigamiLocalPos = position;
          vOrigamiCreaseRidge = 0.0;
          if (uOrigamiPulse > 0.005) {
            // Physical origami accordion pleating along diagonal Miura-ori crease planes!
            float fold = clamp(uOrigamiPulse, 0.0, 1.0);
            float diagA = abs(fract((transformed.x + transformed.z) * 1.15 + 0.5) - 0.5) * 2.0;
            float diagB = abs(fract((transformed.x - transformed.z) * 1.15 + 0.5) - 0.5) * 2.0;
            float pleat = (diagA - 0.5) * 0.65 + (diagB - 0.5) * 0.35;
            vOrigamiCreaseRidge = smoothstep(0.76, 1.0, max(diagA, diagB));
            float wingSign = transformed.x >= 0.0 ? 1.0 : -1.0;
            float flapAngle = fold * 1.05;
            float cF = cos(flapAngle);
            float sF = sin(flapAngle);
            float rx = abs(transformed.x);
            float ry = transformed.y;
            transformed.x = wingSign * (rx * cF - ry * sF * 0.28);
            transformed.y = ry * (1.0 - fold * 0.14) + rx * sF * 0.42 + pleat * fold * 0.24;
            transformed.z *= (1.0 - fold * 0.22);
          }
          vOrigamiWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          `,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uOrigamiPulse;
          uniform float uKinpakuStrength;
          varying vec3 vOrigamiLocalPos;
          varying vec3 vOrigamiWorldPos;
          varying float vOrigamiCreaseRidge;

          float origamiHash31(vec3 p) {
            vec3 q = fract(p * 0.1031);
            q += dot(q, q.yzx + 33.33);
            return fract((q.x + q.y) * q.z);
          }

          float origamiFacetHash(vec3 n) {
            return origamiHash31(floor(n * 11.0 + 5.5));
          }

          // Zero-stretch object-space triplanar handmade Washi laid-paper & Kozo bast fibers
          vec2 origamiWashiTriplanar(vec3 p, vec3 n) {
            vec3 w = abs(n);
            w = w / max(w.x + w.y + w.z, 1e-4);

            // Tactile Japanese Sugeta bamboo-screen laid ribs across all 3 planes
            float laidXY = sin(p.y * 82.0) * 0.52 + sin(p.x * 26.0) * 0.34;
            float laidYZ = sin(p.y * 82.0) * 0.52 + sin(p.z * 26.0) * 0.34;
            float laidXZ = sin(p.z * 82.0) * 0.52 + sin(p.x * 26.0) * 0.34;
            float laid = laidXY * w.z + laidYZ * w.x + laidXZ * w.y;

            // Long organic interlocking Kozo mulberry bast threads
            float kozoA = sin((p.x * 13.0 + p.y * 19.0 - p.z * 11.0) + sin(p.z * 7.5 + p.x * 4.0) * 1.6);
            float kozoB = sin((p.z * 16.0 - p.x * 12.0 + p.y * 9.5) + sin(p.x * 6.5 - p.y * 5.0) * 1.4);
            float kozo = smoothstep(0.68, 0.97, max(kozoA, kozoB));

            // Soft deckle pulp cloud mottling so broad wings/hoods feel genuinely handmade
            float pulp = sin(p.x * 4.8 + sin(p.z * 3.7)) * cos(p.y * 5.2 + p.z * 4.1);

            return vec2(laid * 0.042 + pulp * 0.028, kozo);
          }

          // Delicate Kyoto Kinpaku pressed gold-leaf micro-flecks embedded in handmade paper
          float origamiKinpakuFleck(vec3 p) {
            vec3 cell = floor(p * 22.0);
            vec3 f = fract(p * 22.0) - 0.5;
            float h = origamiHash31(cell);
            if (h < 0.928) return 0.0;
            vec2 off = vec2(origamiHash31(cell + 7.1) - 0.5, origamiHash31(cell + 19.3) - 0.5) * 0.44;
            float d = length(f.xy - off) + abs(f.z) * 0.62;
            return smoothstep(0.26, 0.09, d);
          }
          `,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // 1. True flat-triangle world-space & object-space facet normals
          vec3 origWorldCross = cross(dFdx(vOrigamiWorldPos), dFdy(vOrigamiWorldPos));
          float origWorldLen = length(origWorldCross);
          vec3 origFlatWorldN = origWorldLen > 1e-5 ? (origWorldCross / origWorldLen) : vec3(0.0, 1.0, 0.0);
          if (!gl_FrontFacing) origFlatWorldN = -origFlatWorldN;

          vec3 origLocalCross = cross(dFdx(vOrigamiLocalPos), dFdy(vOrigamiLocalPos));
          float origLocalLen = length(origLocalCross);
          vec3 origFlatLocalN = origLocalLen > 1e-5 ? (origLocalCross / origLocalLen) : vec3(0.0, 1.0, 0.0);

          // 2. Authentic two-tone Japanese Kami paper reverse side:
          // Backfaces of open winglets, fins, fenders & scarf show crisp uncoated warm snow-ivory backing!
          if (!gl_FrontFacing) {
            vec3 snowKamiBacking = vec3(0.98, 0.955, 0.90);
            diffuseColor.rgb = mix(snowKamiBacking, diffuseColor.rgb, 0.14);
          }

          // 3. Zero-stretch triplanar Washi laid-paper relief + luminous ivory Kozo mulberry threads
          vec2 washi = origamiWashiTriplanar(vOrigamiLocalPos, origFlatLocalN);
          diffuseColor.rgb *= (1.0 + washi.x);
          vec3 kozoIvory = vec3(0.99, 0.965, 0.90);
          diffuseColor.rgb = mix(diffuseColor.rgb, kozoIvory, washi.y * 0.115);

          // 4. Museum Japanese paper-craft directional facet lighting:
          // Warm sunlit Washi cream key + luminous sky-periwinkle shadow bounce + warm ground fill
          vec3 origKeyDir = normalize(vec3(0.52, 0.74, 0.42));
          float facetKey = dot(origFlatWorldN, origKeyDir) * 0.5 + 0.5;
          float groundBounce = clamp(-origFlatWorldN.y * 0.5 + 0.5, 0.0, 1.0);
          float facetStep = origamiFacetHash(origFlatWorldN);
          float cleanFoldVar = 0.885 + facetStep * 0.22;

          vec3 studioPaperTint = mix(vec3(0.83, 0.89, 1.07), vec3(1.16, 1.12, 1.02), facetKey);
          studioPaperTint += vec3(0.055, 0.038, 0.016) * groundBounce * (1.0 - facetKey);
          diffuseColor.rgb *= studioPaperTint * cleanFoldVar;

          // 5. Pixel-crisp screen-space folded-edge paper-core bevel highlight!
          // Bent thick cardstock exposes its unbleached ivory fiber core along sharp mountain ridges
          float foldEdgeDelta = length(fwidth(origFlatWorldN));
          float mountainBevel = smoothstep(0.18, 0.78, foldEdgeDelta);
          vec3 paperCoreIvory = vec3(1.0, 0.975, 0.92);
          diffuseColor.rgb = mix(diffuseColor.rgb, paperCoreIvory, mountainBevel * 0.48);

          // 6. Authentic hand-creased origami fold lines across broad wing/body panels
          // (crisp paired bright mountain ridge + whisper-soft valley crease shadow!)
          float foldPhaseA = fract((vOrigamiLocalPos.x + vOrigamiLocalPos.z) * 1.15 + 0.5);
          float foldPhaseB = fract((vOrigamiLocalPos.x - vOrigamiLocalPos.z) * 1.15 + 0.5);
          float ridgeA = smoothstep(0.962, 0.996, abs(foldPhaseA - 0.5) * 2.0);
          float valleyA = smoothstep(0.93, 0.965, abs(foldPhaseA - 0.5) * 2.0) * (1.0 - ridgeA);
          float ridgeB = smoothstep(0.968, 0.998, abs(foldPhaseB - 0.5) * 2.0);
          float panelFoldRidge = max(ridgeA, ridgeB * 0.75);
          diffuseColor.rgb *= (1.0 - valleyA * (0.095 + uOrigamiPulse * 0.16));
          diffuseColor.rgb = mix(diffuseColor.rgb, paperCoreIvory, panelFoldRidge * (0.14 + uOrigamiPulse * 0.42));

          // 7. During active morph fold, illuminate accordion mountain ridges in warm gold-ivory
          if (uOrigamiPulse > 0.01) {
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.99, 0.93, 0.76), vOrigamiCreaseRidge * uOrigamiPulse * 0.48);
          }
          `,
        )
        .replace(
          '#include <dithering_fragment>',
          `
          // Velvety backlit Washi subsurface paper translucency + Kinpaku pressed gold-leaf glint!
          vec3 origViewDir = normalize(vViewPosition);
          vec3 origCross = cross(dFdx(vViewPosition), dFdy(vViewPosition));
          float origCrossLen = length(origCross);
          vec3 origFacetN = origCrossLen > 1e-5 ? (origCross / origCrossLen) : vec3(0.0, 1.0, 0.0);
          if (!gl_FrontFacing) origFacetN = -origFacetN;

          float grazing = clamp(1.0 - abs(dot(origFacetN, origViewDir)), 0.0, 1.0);
          float paperRim = pow(grazing, 2.15);

          // Warm sunlit paper-lantern subsurface edge scatter
          vec3 rimColor = mix(vec3(1.0, 0.978, 0.90), vec3(0.98, 0.83, 0.44), uOrigamiPulse);
          gl_FragColor.rgb += rimColor * paperRim * (0.24 + uOrigamiPulse * 0.28);

          // Delicate pressed Kinpaku gold-leaf micro-flecks catching grazing sunlight
          if (uKinpakuStrength > 0.02) {
            float fleck = origamiKinpakuFleck(vOrigamiLocalPos);
            float fleckGlint = fleck * (0.28 + 0.72 * pow(grazing, 1.2)) * uKinpakuStrength;
            gl_FragColor.rgb += vec3(1.0, 0.85, 0.42) * fleckGlint * (0.58 + uOrigamiPulse * 0.55);
          }
          #include <dithering_fragment>
          `,
        );
    };

    return { material: origamiMat, paperLuminance: paperRgb.luminance };
  };

  const applyToMesh = (mesh: THREE.Mesh, enabled: boolean): void => {
    const existingOriginal = mesh.userData[ORIGAMI_ORIG_MAT_KEY] as
      | THREE.Material
      | THREE.Material[]
      | undefined;

    if (!enabled) {
      if (existingOriginal) {
        mesh.material = existingOriginal;
      }
      const crease = mesh.userData[ORIGAMI_CREASE_KEY] as THREE.LineSegments | undefined;
      if (crease) {
        crease.visible = false;
      }
      return;
    }

    // Already converted & cached: re-enable instantaneously
    const cachedOrigami = mesh.userData[ORIGAMI_MAT_KEY] as
      | THREE.Material
      | THREE.Material[]
      | undefined;
    if (cachedOrigami) {
      mesh.material = cachedOrigami;
      const crease = mesh.userData[ORIGAMI_CREASE_KEY] as THREE.LineSegments | undefined;
      if (crease) {
        crease.visible = true;
      }
      return;
    }

    const baseMat = mesh.material;
    if (!baseMat) return;
    const primaryMat = Array.isArray(baseMat) ? baseMat[0] : baseMat;
    if (!primaryMat) return;

    const meta = extractMaterialMeta(primaryMat);
    if (meta.hasCustomTextureMap) return;

    const shouldApply = shouldApplyOrigamiToMesh({
      name: mesh.name || '',
      isCelOutline: Boolean(mesh.userData.isCelOutline),
      isOrigamiCrease: Boolean(mesh.userData.isOrigamiCrease),
      isAdditiveBlending: meta.isAdditive,
      transparent: meta.transparent,
      opacity: meta.opacity,
      depthWrite: meta.depthWrite,
      isShadowOrGlow: Boolean(mesh.userData.isShadowDisc || mesh.userData.isGlow),
    });
    if (!shouldApply) return;

    // Cache exact original material(s) so returning to normal is 100% lossless
    mesh.userData[ORIGAMI_ORIG_MAT_KEY] = baseMat;

    let avgLum = 0.5;
    if (Array.isArray(baseMat)) {
      let lumSum = 0;
      const converted = baseMat.map((m) => {
        const res = createOrigamiPaperMaterial(m);
        lumSum += res.paperLuminance;
        return res.material;
      });
      avgLum = converted.length > 0 ? lumSum / converted.length : 0.5;
      mesh.userData[ORIGAMI_MAT_KEY] = converted;
      mesh.material = converted;
    } else {
      const res = createOrigamiPaperMaterial(baseMat);
      avgLum = res.paperLuminance;
      mesh.userData[ORIGAMI_MAT_KEY] = res.material;
      mesh.material = res.material;
    }

    // Attach crisp architectural fold-crease edges (skip tiny fasteners & overly dense micro-meshes)
    const geo = mesh.geometry;
    const posAttr = geo?.attributes?.position;
    if (
      !mesh.userData.origamiSkipCreases &&
      geo &&
      posAttr &&
      posAttr.count >= 4 &&
      posAttr.count <= 9500
    ) {
      const thresholdDeg = computeOrigamiCreaseThresholdDeg(posAttr.count);
      const edgesGeo = new THREE.EdgesGeometry(geo, thresholdDeg);
      if (edgesGeo.attributes.position && edgesGeo.attributes.position.count > 0) {
        const edgeStyle = selectCreaseEdgeStyle(avgLum);
        const lineMat = getCreaseMaterial(edgeStyle.colorHex, edgeStyle.opacity);
        const creaseLines = new THREE.LineSegments(edgesGeo, lineMat);
        creaseLines.name = `${mesh.name || 'part'}_origamiCrease`;
        creaseLines.userData.isOrigamiCrease = true;
        creaseLines.raycast = () => {};
        creaseLines.renderOrder = 1;
        mesh.add(creaseLines);
        mesh.userData[ORIGAMI_CREASE_KEY] = creaseLines;
      } else {
        edgesGeo.dispose();
      }
    }
  };

  const applyToRoot = (root: THREE.Object3D, enabled: boolean): void => {
    const meshes: THREE.Mesh[] = [];
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !obj.userData.isOrigamiCrease) {
        meshes.push(obj);
      }
    });
    for (let i = 0; i < meshes.length; i += 1) {
      applyToMesh(meshes[i], enabled);
    }
  };

  const disposeOnRoot = (root: THREE.Object3D): void => {
    const meshes: THREE.Mesh[] = [];
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        meshes.push(obj);
      }
    });
    for (let i = 0; i < meshes.length; i += 1) {
      const mesh = meshes[i];
      const orig = mesh.userData[ORIGAMI_ORIG_MAT_KEY] as
        | THREE.Material
        | THREE.Material[]
        | undefined;
      if (orig) {
        mesh.material = orig;
        delete mesh.userData[ORIGAMI_ORIG_MAT_KEY];
      }
      const cachedOrigami = mesh.userData[ORIGAMI_MAT_KEY] as
        | THREE.Material
        | THREE.Material[]
        | undefined;
      if (cachedOrigami) {
        if (Array.isArray(cachedOrigami)) {
          cachedOrigami.forEach((m) => m.dispose());
        } else {
          cachedOrigami.dispose();
        }
        delete mesh.userData[ORIGAMI_MAT_KEY];
      }
      const crease = mesh.userData[ORIGAMI_CREASE_KEY] as THREE.LineSegments | undefined;
      if (crease) {
        mesh.remove(crease);
        crease.geometry.dispose();
        delete mesh.userData[ORIGAMI_CREASE_KEY];
      }
    }
  };

  const syncMaterialColor = (
    sourceMat: THREE.Material,
    origamiMat: THREE.MeshStandardMaterial,
  ): number => {
    const meta = extractMaterialMeta(sourceMat);
    const paperRgb = computeOrigamiPaperColor(meta.r, meta.g, meta.b);
    origamiMat.color.setRGB(paperRgb.r, paperRgb.g, paperRgb.b);
    const keepEmissive = meta.emissiveIntensity > 0.25 && meta.emissiveHex !== 0x000000;
    origamiMat.emissive.setHex(keepEmissive ? meta.emissiveHex : 0x000000);
    origamiMat.emissiveIntensity = keepEmissive ? Math.min(1.5, meta.emissiveIntensity * 0.95) : 0;
    const kinpakuUniform = origamiMat.userData.__kinpakuUniform as { value: number } | undefined;
    if (kinpakuUniform) {
      kinpakuUniform.value = keepEmissive
        ? 0.0
        : computeKinpakuFleckStrength(paperRgb.luminance, meta.saturation);
    }
    return paperRgb.luminance;
  };

  const refreshColorsOnRoot = (root: THREE.Object3D): void => {
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || obj.userData.isOrigamiCrease) return;
      const orig = obj.userData[ORIGAMI_ORIG_MAT_KEY] as
        | THREE.Material
        | THREE.Material[]
        | undefined;
      const cached = obj.userData[ORIGAMI_MAT_KEY] as
        | THREE.MeshStandardMaterial
        | THREE.MeshStandardMaterial[]
        | undefined;
      if (!orig || !cached) return;

      let avgLum = 0.5;
      if (Array.isArray(orig) && Array.isArray(cached)) {
        let sum = 0;
        const count = Math.min(orig.length, cached.length);
        for (let i = 0; i < count; i += 1) {
          sum += syncMaterialColor(orig[i], cached[i]);
        }
        avgLum = count > 0 ? sum / count : 0.5;
      } else if (!Array.isArray(orig) && !Array.isArray(cached)) {
        avgLum = syncMaterialColor(orig, cached);
      }

      const crease = obj.userData[ORIGAMI_CREASE_KEY] as THREE.LineSegments | undefined;
      if (crease) {
        const edgeStyle = selectCreaseEdgeStyle(avgLum);
        crease.material = getCreaseMaterial(edgeStyle.colorHex, edgeStyle.opacity);
      }
    });
  };

  const setMorphPulse = (pulse01: number): void => {
    morphPulseUniform.value = Math.max(0, Math.min(1, pulse01));
  };

  const dispose = (): void => {
    if (!shared) return;
    shared.paperAlbedoMap.dispose();
    shared.paperBumpMap.dispose();
    shared.paperRoughnessMap.dispose();
    shared.creaseMaterials.forEach((m) => m.dispose());
    shared.creaseMaterials.clear();
    shared = null;
  };

  return {
    applyToRoot,
    refreshColorsOnRoot,
    setMorphPulse,
    disposeOnRoot,
    dispose,
  };
}
