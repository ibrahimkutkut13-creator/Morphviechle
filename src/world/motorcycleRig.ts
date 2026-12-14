import * as THREE from 'three';
import type { VehiclePhysicsModifiers } from '../game/courierGarage';
import { getOrCreatePosterTexture } from './deliveryParcelMesh';
import { createPlasmaAfterburnerMaterial, createPlasmaShockRingMaterial } from '../game/pcGraphics';

// ---------------------------------------------------------------------------
// Skyline Courier — Masterpiece MotoGP / Cyber-Anime Aero Superbike 3D Rig
// Features:
// - Contoured LatheGeometry radial superbike tires (200-section rear, 120 front)
//   with procedural tread bump map, deep concave forged rims, 10-spoke split-Y
//   Marchesini-style alloy spokes, floating drilled brake rotors w/ anodized gold
//   spiders & bobbins, radial Brembo monoblock calipers, rear sprocket & chain
// - Braced gull-wing cast-aluminum swingarm, carbon hugger & true 7-turn helical
//   TubeGeometry coil-over mono-shock with Öhlins piggyback nitrogen reservoir
// - Sculpted V4 engine block with cam covers, finned cylinders, anodized dry-clutch
//   basket, front radiator + curved oil cooler & welded triangulated trellis frame
// - Curved TubeGeometry swept titanium exhaust headers into twin upswept MotoGP
//   slash-cut carbon-tip megaphone cannons with weld bands & heat-blued nozzles
// - Compound sculpted MotoGP bodywork: recessed ram-air intake nose, twin projector
//   headlights & angry brow DRLs, bi-plane carbon winglets w/ endplates, shark-gill
//   layered fairings, anatomical fuel tank w/ carbon spine, CNC cap & knee pads,
//   stepped Alcantara racing seat, and iconic cantilevered hollow-tunnel split-aero
//   tail cowling w/ 4-strake carbon diffuser & twin-C crimson LED taillight
// - CNC billet triple-clamp, steering damper, USD forks w/ preload adjusters,
//   clip-ons w/ levers, lever guards, brake reservoir & CanvasTexture Holo-TFT dash
// - Articulated forward-tucked anime courier rider w/ beveled MotoGP speed-hump,
//   multi-panel aero helmet & swept spoilers, armored limbs/boots & tapered silk scarf
// - Exact `tailMountAnchor` Object3D so the Courier Aero-Pod locks flush through
//   leans AND full rear-axle wheelies. Zero per-frame allocations; full GPU disposal.
// ---------------------------------------------------------------------------

export interface MotorcycleUpdateParams {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  steerAngle: number;
  wheelAngle: number;
  wheeliePitch: number;
  speed: number;
  boostTimer: number;
  brakeIntensity: number;
  elapsed: number;
  dt: number;
  /** Vertical spring suspension offset in meters (negative = compressed). */
  suspOffset?: number;
  /** Longitudinal accel squat (+) or brake nose-dive (-) in radians. */
  squatPitch?: number;
  /** High-speed aerodynamic rider tuck blend [0..1]. */
  tuckFactor?: number;
  /** Active Clean-Streak Flow Tier [0..4] for wheel rim & exhaust resonance. */
  flowTier?: number;
  /** Continuous wheelie balance gauge [0..1] for expressive weight-shift animation. */
  wheelieBalance?: number;
  /** Wheelie danger-zone proximity [0..1] driving rider balance struggle & foot kick-out. */
  wheelieRisk?: number;
  /** Live multi-harmonic imbalance sway [-1..+1] driving handlebar twitch & torso fighting. */
  wheelieWobble?: number;
  /** 0 normally; 0..1 progress across the dramatic loop-out fall, tumble-slide & scramble-up recovery. */
  wheelieWipeoutProgress?: number;
}

export interface CourierMotorcycleRigHandle {
  readonly root: THREE.Group;
  /** World-tracked tail cowling mount point so the Courier Aero-Pod sits flush through leans & wheelies. */
  readonly tailMountAnchor: THREE.Object3D;
  applyCustomization: (mods: VehiclePhysicsModifiers) => void;
  setVisible: (visible: boolean) => void;
  update: (params: MotorcycleUpdateParams) => void;
  dispose: () => void;
}

function extrudeProfileSide(
  shape: THREE.Shape,
  width: number,
  bevelSize = 0.02,
  bevelThickness = 0.02,
  bevelSegments = 2,
  curveSegments = 12,
): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelSegments,
    steps: 1,
    bevelSize,
    bevelThickness,
    curveSegments,
  });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(Math.PI * 0.5); // shape +X maps to -Z (forward), shape +Y maps to +Y (up)
  geo.computeVertexNormals();
  return geo;
}

function createRadialSuperbikeTireGeo(
  outerRadius: number,
  rimRadius: number,
  halfWidth: number,
  radialSegments = 26,
): THREE.BufferGeometry {
  // Sculpted MotoGP radial tire cross-section revolved around Y, then rotated onto X-axle
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rimRadius, -halfWidth * 0.72),
    new THREE.Vector2(rimRadius + (outerRadius - rimRadius) * 0.34, -halfWidth * 0.94),
    new THREE.Vector2(rimRadius + (outerRadius - rimRadius) * 0.68, -halfWidth),
    new THREE.Vector2(rimRadius + (outerRadius - rimRadius) * 0.90, -halfWidth * 0.78),
    new THREE.Vector2(outerRadius * 0.992, -halfWidth * 0.38),
    new THREE.Vector2(outerRadius, 0),
    new THREE.Vector2(outerRadius * 0.992, halfWidth * 0.38),
    new THREE.Vector2(rimRadius + (outerRadius - rimRadius) * 0.90, halfWidth * 0.78),
    new THREE.Vector2(rimRadius + (outerRadius - rimRadius) * 0.68, halfWidth),
    new THREE.Vector2(rimRadius + (outerRadius - rimRadius) * 0.34, halfWidth * 0.94),
    new THREE.Vector2(rimRadius, halfWidth * 0.72),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.rotateZ(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function createConcaveRimBarrelGeo(
  rimRadius: number,
  halfWidth: number,
  radialSegments = 24,
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rimRadius + 0.008, -halfWidth * 0.80),
    new THREE.Vector2(rimRadius - 0.012, -halfWidth * 0.74),
    new THREE.Vector2(rimRadius - 0.024, -halfWidth * 0.34),
    new THREE.Vector2(rimRadius - 0.018, 0),
    new THREE.Vector2(rimRadius - 0.024, halfWidth * 0.34),
    new THREE.Vector2(rimRadius - 0.012, halfWidth * 0.74),
    new THREE.Vector2(rimRadius + 0.008, halfWidth * 0.80),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.rotateZ(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function createHelicalSpringGeo(
  radius: number,
  length: number,
  turns: number,
  wireRadius: number,
): THREE.BufferGeometry {
  const samples = turns * 10;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const angle = t * turns * Math.PI * 2;
    pts.push(
      new THREE.Vector3(
        Math.cos(angle) * radius,
        (t - 0.5) * length,
        Math.sin(angle) * radius,
      ),
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, samples, wireRadius, 6, false);
}

function createCarbonTwillMaps(): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (!bCtx || !rCtx) return null;

  bCtx.fillStyle = '#686868';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#606060';
  rCtx.fillRect(0, 0, size, size);

  // Classic 2x2 diagonal twill carbon weave pattern
  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const phase = ((x / cell) + (y / cell)) % 4;
      const isWarp = phase < 2;
      bCtx.fillStyle = isWarp ? '#b8b8b8' : '#4a4a4a';
      bCtx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      rCtx.fillStyle = isWarp ? '#4c4c4c' : '#8e8e8e';
      rCtx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
    }
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(5, 5);
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(5, 5);
  roughnessMap.needsUpdate = true;

  return { bumpMap, roughnessMap };
}

function createTireTreadBumpMap(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#929292';
  ctx.fillRect(0, 0, size, size);

  // Directional MotoGP sport chevron rain sipes flanking slick center band
  ctx.strokeStyle = '#282828';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let y = -size; y < size * 2; y += 32) {
    ctx.beginPath();
    ctx.moveTo(size * 0.44, y);
    ctx.lineTo(size * 0.14, y + 20);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(size * 0.56, y + 14);
    ctx.lineTo(size * 0.86, y + 34);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  tex.needsUpdate = true;
  return tex;
}

function createTftCockpitDisplayTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#071521';
  ctx.fillRect(0, 0, 256, 128);

  // Sweeping MotoGP RPM tachometer bar
  for (let i = 0; i < 18; i += 1) {
    const t = i / 17;
    const x = 16 + i * 12.5;
    const h = 14 + t * 22;
    ctx.fillStyle = t > 0.78 ? '#ff3b52' : t > 0.56 ? '#fbbf24' : '#38f8ff';
    ctx.fillRect(x, 42 - h, 8.5, h);
  }

  // Telemetry grid & lean-angle bar
  ctx.strokeStyle = 'rgba(56, 248, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 8, 236, 112);

  ctx.fillStyle = '#e0fbff';
  ctx.font = 'bold 42px monospace';
  ctx.fillText('248', 22, 94);

  ctx.fillStyle = '#38f8ff';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('KM/H', 24, 110);

  // Gear indicator box
  ctx.fillStyle = 'rgba(56, 248, 255, 0.16)';
  ctx.fillRect(172, 54, 60, 56);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 40px monospace';
  ctx.fillText('6', 190, 96);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createCourierMotorcycleRig(
  shadowTex?: THREE.CanvasTexture,
): CourierMotorcycleRigHandle {
  const disposables: { dispose: () => void }[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };

  const carbonMaps = createCarbonTwillMaps();
  if (carbonMaps) {
    trackTex(carbonMaps.bumpMap);
    trackTex(carbonMaps.roughnessMap);
  }
  const tireTreadMap = createTireTreadBumpMap();
  if (tireTreadMap) trackTex(tireTreadMap);
  const tftDisplayTex = createTftCockpitDisplayTexture();
  if (tftDisplayTex) trackTex(tftDisplayTex);

  const root = new THREE.Group();
  root.name = 'courierMotorcycleRoot';
  root.visible = false;

  // Ground contact shadow
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(1.52, 2.9));
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex ?? null,
      color: 0x121f2e,
      transparent: true,
      opacity: shadowTex ? 0.58 : 0.34,
      depthWrite: false,
    }),
  );
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.name = 'motorcycleContactShadow';
  shadowDisc.userData.isShadowDisc = true;
  shadowDisc.position.y = 0.035;
  root.add(shadowDisc);

  // Corner banking pivot
  const leanPivot = new THREE.Group();
  root.add(leanPivot);

  // Rear-axle wheelie pivot at z = +0.82, y = 0.35 so front lifts smoothly on wheelies
  const wheeliePivot = new THREE.Group();
  wheeliePivot.position.set(0, 0.35, 0.82);
  leanPivot.add(wheeliePivot);

  const bodyFrame = new THREE.Group();
  bodyFrame.position.set(0, -0.35, -0.82);
  wheeliePivot.add(bodyFrame);

  // --- Studio MotoGP / Anime Superbike PBR Material Palette (varied roughness >= 0.25!) ---
  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe03a32,
      roughness: 0.18,
      metalness: 0.32,
      clearcoat: 0.94,
      clearcoatRoughness: 0.09,
    }),
  );
  const accentPaintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4f8fc,
      roughness: 0.22,
      metalness: 0.16,
      clearcoat: 0.82,
      clearcoatRoughness: 0.13,
    }),
  );
  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161d28,
      bumpMap: carbonMaps?.bumpMap ?? null,
      bumpScale: 0.008,
      roughnessMap: carbonMaps?.roughnessMap ?? null,
      roughness: 0.44,
      metalness: 0.42,
    }),
  );
  const engineMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c3746,
      roughness: 0.42,
      metalness: 0.78,
    }),
  );
  const bronzeClutchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa47b43,
      roughness: 0.3,
      metalness: 0.84,
    }),
  );
  const trellisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb8302c,
      roughness: 0.28,
      metalness: 0.72,
    }),
  );
  const goldForkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6b446,
      roughness: 0.18,
      metalness: 0.88,
    }),
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdce6f2,
      roughness: 0.14,
      metalness: 0.94,
    }),
  );
  const titaniumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x91a4b8,
      roughness: 0.26,
      metalness: 0.86,
    }),
  );
  const forgedRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x222a36,
      roughness: 0.28,
      metalness: 0.82,
    }),
  );
  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.28,
      metalness: 0.48,
    }),
  );
  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161b22,
      bumpMap: tireTreadMap,
      bumpScale: 0.012,
      roughness: 0.88,
      metalness: 0.05,
    }),
  );
  const seatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e222a,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );
  const windscreenMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1a2b,
      roughness: 0.06,
      metalness: 0.2,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.76,
    }),
  );
  const drlMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4fbff,
      emissive: 0x99f6ff,
      emissiveIntensity: 2.35,
      roughness: 0.12,
    }),
  );
  const rimGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x26e8ff,
      emissive: 0x26e8ff,
      emissiveIntensity: 1.65,
      roughness: 0.2,
    }),
  );
  const tftDashMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tftDisplayTex,
      emissive: 0x22d3ee,
      emissiveMap: tftDisplayTex,
      emissiveIntensity: 1.35,
      roughness: 0.16,
    }),
  );
  const tailLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff2a3c,
      emissive: 0xe61c2e,
      emissiveIntensity: 1.05,
      roughness: 0.18,
    }),
  );
  const heatBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c7ce6,
      emissive: 0x1e3a8a,
      emissiveIntensity: 0.32,
      roughness: 0.2,
      metalness: 0.9,
    }),
  );
  const heatGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc99c5e,
      roughness: 0.24,
      metalness: 0.88,
    }),
  );
  const nitroMat = trackMat(createPlasmaAfterburnerMaterial(0x26e8ff, 0xffffff));
  const nitroCoreMat = trackMat(createPlasmaAfterburnerMaterial(0xffffff, 0xfff8e6));
  const riderSuitMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e334a,
      roughness: 0.56,
      metalness: 0.12,
    }),
  );
  const riderArmorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xedf4fb,
      roughness: 0.26,
      metalness: 0.26,
    }),
  );
  const scarfMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf5b02e,
      roughness: 0.62,
      metalness: 0.03,
      side: THREE.DoubleSide,
    }),
  );
  const visorMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x081726,
      emissive: 0x0b4c6e,
      emissiveIntensity: 0.35,
      roughness: 0.06,
      metalness: 0.88,
      clearcoat: 1.0,
    }),
  );
  const posterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.12,
      transparent: true,
      opacity: 0.96,
    }),
  );

  // =========================================================================
  // 1. FORGED MARCHESINI-STYLE SPLIT-Y WHEELS, RADIAL TIRES & FLOATING BRAKES
  // =========================================================================
  const rearTireGeo = trackGeo(createRadialSuperbikeTireGeo(0.368, 0.226, 0.132, 26));
  const frontTireGeo = trackGeo(createRadialSuperbikeTireGeo(0.358, 0.224, 0.094, 24));
  const rearRimGeo = trackGeo(createConcaveRimBarrelGeo(0.228, 0.122, 24));
  const frontRimGeo = trackGeo(createConcaveRimBarrelGeo(0.226, 0.088, 22));
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.165, 14));
  hubGeo.rotateZ(Math.PI * 0.5);
  const axleNutGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.195, 6));
  axleNutGeo.rotateZ(Math.PI * 0.5);
  const ySpokeGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.175, 0.017));
  const rotorOuterRingGeo = trackGeo(new THREE.RingGeometry(0.118, 0.174, 24));
  rotorOuterRingGeo.rotateY(Math.PI * 0.5);
  const rotorSpiderGeo = trackGeo(new THREE.CylinderGeometry(0.118, 0.118, 0.013, 10));
  rotorSpiderGeo.rotateZ(Math.PI * 0.5);
  const rotorBobbinGeo = trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.018, 6));
  rotorBobbinGeo.rotateZ(Math.PI * 0.5);
  const rimStripeGeo = trackGeo(new THREE.TorusGeometry(0.224, 0.0095, 8, 28));
  rimStripeGeo.rotateY(Math.PI * 0.5);
  const sprocketRingGeo = trackGeo(new THREE.CylinderGeometry(0.142, 0.142, 0.012, 22));
  sprocketRingGeo.rotateZ(Math.PI * 0.5);
  const sprocketInnerGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.016, 10));
  sprocketInnerGeo.rotateZ(Math.PI * 0.5);

  const buildFloatingBrakeDisc = (scaleFactor: number): THREE.Group => {
    const dg = new THREE.Group();
    const friction = new THREE.Mesh(rotorOuterRingGeo, chromeMat);
    friction.material = chromeMat;
    // Give outer disc clean two-sided thickness via subtle twin plates
    const frictionL = friction;
    frictionL.position.x = -0.005;
    frictionL.userData.origamiSkipCreases = true;
    dg.add(frictionL);
    const frictionR = new THREE.Mesh(rotorOuterRingGeo, chromeMat);
    frictionR.rotation.y = Math.PI;
    frictionR.position.x = 0.005;
    frictionR.userData.origamiSkipCreases = true;
    dg.add(frictionR);

    const spider = new THREE.Mesh(rotorSpiderGeo, goldForkMat);
    spider.userData.origamiSkipCreases = true;
    dg.add(spider);

    for (let i = 0; i < 6; i += 1) {
      const ang = (i / 6) * Math.PI * 2;
      const bobbin = new THREE.Mesh(rotorBobbinGeo, titaniumMat);
      bobbin.position.set(0, Math.cos(ang) * 0.118, Math.sin(ang) * 0.118);
      bobbin.userData.origamiSkipCreases = true;
      dg.add(bobbin);
    }
    dg.scale.set(1, scaleFactor, scaleFactor);
    return dg;
  };

  const buildSuperbikeWheel = (isRear: boolean): THREE.Group => {
    const wg = new THREE.Group();

    const tire = new THREE.Mesh(isRear ? rearTireGeo : frontTireGeo, tireMat);
    tire.name = isRear ? 'rearRadialTire' : 'frontRadialTire';
    tire.castShadow = true;
    wg.add(tire);

    const barrel = new THREE.Mesh(isRear ? rearRimGeo : frontRimGeo, forgedRimMat);
    barrel.name = isRear ? 'rearRimBarrel' : 'frontRimBarrel';
    wg.add(barrel);

    const hub = new THREE.Mesh(hubGeo, titaniumMat);
    if (isRear) hub.scale.set(1.18, 1, 1);
    hub.userData.origamiSkipCreases = true;
    wg.add(hub);

    const axleNut = new THREE.Mesh(axleNutGeo, goldForkMat);
    if (isRear) axleNut.scale.set(1.15, 1, 1);
    axleNut.userData.origamiSkipCreases = true;
    wg.add(axleNut);

    // 10-Spoke Forged Split-Y Marchesini-Style Alloy Pattern (5 angled V-pairs!)
    for (let i = 0; i < 5; i += 1) {
      const baseAngle = (i / 5) * Math.PI * 2;
      for (const forkSign of [-1, 1]) {
        const spoke = new THREE.Mesh(ySpokeGeo, forgedRimMat);
        const angle = baseAngle + forkSign * 0.19;
        spoke.position.set(
          forkSign * (isRear ? 0.012 : 0.008),
          Math.cos(angle) * 0.132,
          Math.sin(angle) * 0.132,
        );
        spoke.rotation.x = -(baseAngle + forkSign * 0.34);
        spoke.userData.origamiSkipCreases = true;
        wg.add(spoke);
      }
    }

    // Twin neon rim accent rings (customizable tint with Nitro!)
    const rimOffset = isRear ? 0.088 : 0.064;
    const ringL = new THREE.Mesh(rimStripeGeo, rimGlowMat);
    ringL.position.x = -rimOffset;
    ringL.userData.origamiSkipCreases = true;
    wg.add(ringL);
    const ringR = new THREE.Mesh(rimStripeGeo, rimGlowMat);
    ringR.position.x = rimOffset;
    ringR.userData.origamiSkipCreases = true;
    wg.add(ringR);

    if (!isRear) {
      const discL = buildFloatingBrakeDisc(1.0);
      discL.position.x = -0.072;
      wg.add(discL);
      const discR = buildFloatingBrakeDisc(1.0);
      discR.position.x = 0.072;
      wg.add(discR);
    } else {
      const discRear = buildFloatingBrakeDisc(0.76);
      discRear.position.x = 0.104;
      wg.add(discRear);

      // Rear anodized gold driven sprocket + inner carrier
      const sprocket = new THREE.Mesh(sprocketRingGeo, goldForkMat);
      sprocket.position.x = -0.106;
      sprocket.userData.origamiSkipCreases = true;
      wg.add(sprocket);
      const sprocketHub = new THREE.Mesh(sprocketInnerGeo, carbonMat);
      sprocketHub.position.x = -0.108;
      sprocketHub.userData.origamiSkipCreases = true;
      wg.add(sprocketHub);
    }
    return wg;
  };

  // Rear wheel (raised slightly so 0.368m tire bottom rests cleanly on road deck)
  const rearWheel = buildSuperbikeWheel(true);
  rearWheel.position.set(0, 0.375, 0.82);
  bodyFrame.add(rearWheel);

  // =========================================================================
  // 2. GULL-WING BRACED SWINGARM, DRIVE CHAIN, HUGGER & HELICAL MONO-SHOCK
  // =========================================================================
  const swingarmShape = new THREE.Shape();
  swingarmShape.moveTo(-0.14, 0.44); // Front pivot boss (z = +0.14)
  swingarmShape.quadraticCurveTo(-0.46, 0.52, -0.84, 0.38); // Sculpted gull-wing upper arch
  swingarmShape.lineTo(-0.86, 0.31); // Rear axle adjuster block
  swingarmShape.quadraticCurveTo(-0.50, 0.35, -0.14, 0.34); // Underslung lower beam
  swingarmShape.closePath();

  const swingarmGeo = trackGeo(extrudeProfileSide(swingarmShape, 0.068, 0.012, 0.012, 2, 10));
  const swingarmLeft = new THREE.Mesh(swingarmGeo, titaniumMat);
  swingarmLeft.position.set(-0.168, 0, 0);
  swingarmLeft.castShadow = true;
  bodyFrame.add(swingarmLeft);

  const swingarmRight = new THREE.Mesh(swingarmGeo, titaniumMat);
  swingarmRight.position.set(0.168, 0, 0);
  swingarmRight.scale.set(0.78, 0.94, 0.96);
  swingarmRight.castShadow = true;
  bodyFrame.add(swingarmRight);

  // Carbon swingarm stiffening brace & recessed lightening pocket inlay
  const swingPocketGeo = trackGeo(new THREE.BoxGeometry(0.082, 0.048, 0.34));
  const swingPocket = new THREE.Mesh(swingPocketGeo, carbonMat);
  swingPocket.position.set(-0.168, 0.41, 0.48);
  swingPocket.rotation.x = -0.14;
  bodyFrame.add(swingPocket);

  // Tensioned upper & lower drive-chain runs + curved carbon upper chain guard
  const chainRunGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.022, 0.72));
  const upperChain = new THREE.Mesh(chainRunGeo, heatGoldMat);
  upperChain.position.set(-0.106, 0.48, 0.48);
  upperChain.rotation.x = -0.05;
  upperChain.userData.origamiSkipCreases = true;
  bodyFrame.add(upperChain);

  const lowerChain = new THREE.Mesh(chainRunGeo, heatGoldMat);
  lowerChain.position.set(-0.106, 0.24, 0.48);
  lowerChain.rotation.x = 0.08;
  lowerChain.userData.origamiSkipCreases = true;
  bodyFrame.add(lowerChain);

  const chainGuardShape = new THREE.Shape();
  chainGuardShape.moveTo(-0.24, 0.50);
  chainGuardShape.quadraticCurveTo(-0.56, 0.55, -0.84, 0.52);
  chainGuardShape.lineTo(-0.80, 0.47);
  chainGuardShape.quadraticCurveTo(-0.54, 0.50, -0.26, 0.46);
  chainGuardShape.closePath();
  const chainGuardGeo = trackGeo(extrudeProfileSide(chainGuardShape, 0.042, 0.006, 0.006, 1, 8));
  const chainGuard = new THREE.Mesh(chainGuardGeo, carbonMat);
  chainGuard.position.set(-0.115, 0.015, 0);
  bodyFrame.add(chainGuard);

  // Rear radial-mount Brembo caliper + sculpted carbon tire hugger
  const rearCaliperGeo = trackGeo(new THREE.BoxGeometry(0.056, 0.084, 0.092));
  const rearCaliper = new THREE.Mesh(rearCaliperGeo, caliperMat);
  rearCaliper.position.set(0.112, 0.445, 0.755);
  rearCaliper.rotation.x = 0.28;
  bodyFrame.add(rearCaliper);

  const rearHuggerGeo = trackGeo(
    new THREE.CylinderGeometry(0.392, 0.392, 0.275, 16, 1, true, -0.48, 1.38),
  );
  rearHuggerGeo.rotateZ(Math.PI * 0.5);
  const rearHugger = new THREE.Mesh(rearHuggerGeo, carbonMat);
  rearHugger.position.set(0, 0.365, 0.82);
  bodyFrame.add(rearHugger);

  // True 7-Turn Helical Coil-Over Mono-Shock + Chrome Piston + Öhlins Gold Piggyback Reservoir!
  const shockGroup = new THREE.Group();
  shockGroup.position.set(0, 0.555, 0.415);
  shockGroup.rotation.x = 0.56;
  bodyFrame.add(shockGroup);

  const shockPistonGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8));
  const shockPiston = new THREE.Mesh(shockPistonGeo, chromeMat);
  shockPiston.userData.origamiSkipCreases = true;
  shockGroup.add(shockPiston);

  const shockSpringGeo = trackGeo(createHelicalSpringGeo(0.042, 0.25, 7, 0.0095));
  const shockSpring = new THREE.Mesh(shockSpringGeo, caliperMat);
  shockSpring.userData.origamiSkipCreases = true;
  shockGroup.add(shockSpring);

  const shockCollarGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.024, 10));
  for (const cy of [-0.135, 0.135]) {
    const collar = new THREE.Mesh(shockCollarGeo, goldForkMat);
    collar.position.y = cy;
    collar.userData.origamiSkipCreases = true;
    shockGroup.add(collar);
  }
  const reservoirGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.13, 10));
  const reservoir = new THREE.Mesh(reservoirGeo, goldForkMat);
  reservoir.position.set(0.056, 0.075, -0.025);
  reservoir.rotation.z = -0.25;
  reservoir.userData.origamiSkipCreases = true;
  shockGroup.add(reservoir);

  // =========================================================================
  // 3. EXPOSED V4 ENGINE, RADIATOR PACKAGE & WELDED TRELLIS FRAME
  // =========================================================================
  const engineCoreGeo = trackGeo(new THREE.BoxGeometry(0.31, 0.32, 0.54));
  const engineCore = new THREE.Mesh(engineCoreGeo, engineMetalMat);
  engineCore.position.set(0, 0.43, -0.03);
  engineCore.castShadow = true;
  bodyFrame.add(engineCore);

  // V4 Front & Rear Angled Cylinder Banks with Machined Cam Covers
  const cylBankGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.18, 0.20));
  const frontBank = new THREE.Mesh(cylBankGeo, engineMetalMat);
  frontBank.position.set(0, 0.55, -0.18);
  frontBank.rotation.x = 0.46;
  bodyFrame.add(frontBank);

  const rearBank = new THREE.Mesh(cylBankGeo, engineMetalMat);
  rearBank.position.set(0, 0.56, 0.08);
  rearBank.rotation.x = -0.38;
  bodyFrame.add(rearBank);

  // Horizontal brushed-aluminum cylinder cooling fins on engine flanks
  const finGeo = trackGeo(new THREE.BoxGeometry(0.37, 0.019, 0.42));
  for (let i = 0; i < 4; i += 1) {
    const fin = new THREE.Mesh(finGeo, titaniumMat);
    fin.position.set(0, 0.375 + i * 0.052, -0.04);
    fin.userData.origamiSkipCreases = true;
    bodyFrame.add(fin);
  }

  // Sculpted Bronze/Gold Dry-Clutch Basket + Pressure Plate Ring
  const clutchCoverGeo = trackGeo(new THREE.CylinderGeometry(0.114, 0.114, 0.395, 16));
  clutchCoverGeo.rotateZ(Math.PI * 0.5);
  const clutchCover = new THREE.Mesh(clutchCoverGeo, bronzeClutchMat);
  clutchCover.position.set(0, 0.355, 0.06);
  bodyFrame.add(clutchCover);

  const clutchRingGeo = trackGeo(new THREE.TorusGeometry(0.082, 0.013, 8, 16));
  clutchRingGeo.rotateY(Math.PI * 0.5);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(clutchRingGeo, goldForkMat);
    ring.position.set(side * 0.20, 0.355, 0.06);
    ring.userData.origamiSkipCreases = true;
    bodyFrame.add(ring);
  }

  // Angled Aluminum Radiator Core + Lower Oil Cooler behind front wheel
  const radiatorGeo = trackGeo(new THREE.BoxGeometry(0.33, 0.24, 0.055));
  const radiator = new THREE.Mesh(radiatorGeo, titaniumMat);
  radiator.position.set(0, 0.58, -0.44);
  radiator.rotation.x = 0.42;
  bodyFrame.add(radiator);

  const oilCoolerGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.10, 0.048));
  const oilCooler = new THREE.Mesh(oilCoolerGeo, carbonMat);
  oilCooler.position.set(0, 0.37, -0.41);
  oilCooler.rotation.x = 0.28;
  bodyFrame.add(oilCooler);

  // Triangulated Multi-Tube Welded Trellis Frame flanking engine & waist
  const trellisTubeGeo = trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.74, 8));
  const trellisDiagGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.25, 6));
  for (const side of [-1, 1]) {
    const upperTube = new THREE.Mesh(trellisTubeGeo, trellisMat);
    upperTube.position.set(side * 0.198, 0.695, -0.05);
    upperTube.rotation.x = 1.24;
    bodyFrame.add(upperTube);

    const lowerTube = new THREE.Mesh(trellisTubeGeo, trellisMat);
    lowerTube.position.set(side * 0.198, 0.565, -0.02);
    lowerTube.rotation.x = 1.66;
    bodyFrame.add(lowerTube);

    const crossA = new THREE.Mesh(trellisDiagGeo, trellisMat);
    crossA.position.set(side * 0.198, 0.635, -0.14);
    crossA.rotation.x = -0.42;
    bodyFrame.add(crossA);

    const crossB = new THREE.Mesh(trellisDiagGeo, trellisMat);
    crossB.position.set(side * 0.198, 0.625, 0.08);
    crossB.rotation.x = 0.40;
    bodyFrame.add(crossB);
  }

  // Machined CNC Rear-Set Footpegs, Brake/Shift Toe Levers & Carbon Heel Guards
  const rearSetBracketGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.13, 0.14));
  const footpegGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.10, 8));
  footpegGeo.rotateZ(Math.PI * 0.5);
  const heelGuardGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.095, 0.11));
  for (const side of [-1, 1]) {
    const bracket = new THREE.Mesh(rearSetBracketGeo, titaniumMat);
    bracket.position.set(side * 0.195, 0.425, 0.27);
    bracket.rotation.x = -0.22;
    bodyFrame.add(bracket);

    const peg = new THREE.Mesh(footpegGeo, chromeMat);
    peg.position.set(side * 0.245, 0.405, 0.29);
    peg.userData.origamiSkipCreases = true;
    bodyFrame.add(peg);

    const heel = new THREE.Mesh(heelGuardGeo, carbonMat);
    heel.position.set(side * 0.212, 0.475, 0.30);
    heel.rotation.set(0.18, 0, side * -0.14);
    bodyFrame.add(heel);
  }

  // =========================================================================
  // 4. COMPOUND SCULPTED MOTOGP AERO BODYWORK (FRONT + HOLLOW-TUNNEL TAIL!)
  // =========================================================================
  // 4A. Layered Aggressive Hawk-Beak Nose Fairing + Recessed Ram-Air Duct
  const noseProfile = new THREE.Shape();
  noseProfile.moveTo(1.22, 0.78); // Razor aero beak tip (-Z = -1.22)
  noseProfile.quadraticCurveTo(0.92, 1.01, 0.54, 1.05); // Sculpted brow sweep
  noseProfile.lineTo(0.45, 0.78); // Fork-crown clearance edge
  noseProfile.quadraticCurveTo(0.76, 0.72, 1.15, 0.69); // Lower splitter chin
  noseProfile.closePath();

  const noseFairingGeo = trackGeo(extrudeProfileSide(noseProfile, 0.35, 0.036, 0.036, 3, 14));
  const noseFairing = new THREE.Mesh(noseFairingGeo, paintMat);
  noseFairing.name = 'bikeNoseFairing';
  noseFairing.castShadow = true;
  bodyFrame.add(noseFairing);

  // Recessed central carbon ram-air mouth + vertical aero splitter vane
  const ramIntakeHousingGeo = trackGeo(new THREE.BoxGeometry(0.165, 0.088, 0.14));
  const ramIntake = new THREE.Mesh(ramIntakeHousingGeo, carbonMat);
  ramIntake.position.set(0, 0.735, -1.165);
  ramIntake.rotation.x = 0.08;
  bodyFrame.add(ramIntake);

  const ramVaneGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.075, 0.15));
  const ramVane = new THREE.Mesh(ramVaneGeo, paintMat);
  ramVane.position.set(0, 0.735, -1.175);
  bodyFrame.add(ramVane);

  // Twin Recessed Projector Headlight Lenses + Swept Angry Brow DRL Blades
  const projectorGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.038, 0.06, 12));
  projectorGeo.rotateX(Math.PI * 0.5);
  const drlBrowGeo = trackGeo(new THREE.BoxGeometry(0.165, 0.026, 0.145));
  for (const side of [-1, 1]) {
    const projector = new THREE.Mesh(projectorGeo, drlMat);
    projector.position.set(side * 0.125, 0.752, -1.155);
    projector.rotation.y = side * -0.22;
    bodyFrame.add(projector);

    const drl = new THREE.Mesh(drlBrowGeo, drlMat);
    drl.position.set(side * 0.142, 0.798, -1.148);
    drl.rotation.set(0.08, side * -0.32, side * 0.34);
    bodyFrame.add(drl);
  }

  // 4B. Sculpted Double-Bubble Smoked Windscreen + Ceramic Edge Trim
  const screenShape = new THREE.Shape();
  screenShape.moveTo(1.10, 0.85);
  screenShape.quadraticCurveTo(0.86, 1.18, 0.54, 1.17);
  screenShape.lineTo(0.56, 0.99);
  screenShape.lineTo(1.04, 0.81);
  screenShape.closePath();
  const screenGeo = trackGeo(extrudeProfileSide(screenShape, 0.28, 0.026, 0.026, 2, 12));
  const windscreen = new THREE.Mesh(screenGeo, windscreenMat);
  bodyFrame.add(windscreen);

  const screenTrimShape = new THREE.Shape();
  screenTrimShape.moveTo(1.11, 0.86);
  screenTrimShape.quadraticCurveTo(0.95, 1.01, 0.72, 1.07);
  screenTrimShape.lineTo(0.73, 1.02);
  screenTrimShape.quadraticCurveTo(0.94, 0.96, 1.08, 0.83);
  screenTrimShape.closePath();
  const screenTrimGeo = trackGeo(extrudeProfileSide(screenTrimShape, 0.315, 0.008, 0.008, 1, 10));
  const screenTrim = new THREE.Mesh(screenTrimGeo, carbonMat);
  bodyFrame.add(screenTrim);

  // 4C. Bi-Plane MotoGP Carbon Downforce Winglets with Angled Endplates
  const wingletProfile = new THREE.Shape();
  wingletProfile.moveTo(0.14, 0.015);
  wingletProfile.quadraticCurveTo(0.02, 0.036, -0.14, 0.005);
  wingletProfile.lineTo(-0.14, -0.01);
  wingletProfile.quadraticCurveTo(0.02, 0.006, 0.14, -0.005);
  wingletProfile.closePath();
  const mainWingletGeo = trackGeo(extrudeProfileSide(wingletProfile, 0.21, 0.006, 0.006, 1, 8));
  const upperFlapGeo = trackGeo(new THREE.BoxGeometry(0.17, 0.014, 0.12));
  const endplateGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.088, 0.24));

  for (const side of [-1, 1]) {
    const wingGroup = new THREE.Group();
    wingGroup.position.set(side * 0.255, 0.805, -0.82);
    wingGroup.rotation.set(0.11, side * 0.25, side * -0.14);
    bodyFrame.add(wingGroup);

    const mainWing = new THREE.Mesh(mainWingletGeo, carbonMat);
    mainWing.castShadow = true;
    wingGroup.add(mainWing);

    const upperFlap = new THREE.Mesh(upperFlapGeo, paintMat);
    upperFlap.position.set(side * -0.01, 0.038, -0.02);
    upperFlap.rotation.x = 0.14;
    wingGroup.add(upperFlap);

    const endplate = new THREE.Mesh(endplateGeo, carbonMat);
    endplate.position.set(side * 0.105, 0.018, 0.0);
    endplate.rotation.z = side * -0.12;
    wingGroup.add(endplate);
  }

  // 4D. Layered Shark-Gill Upper Side Fairings + Overlapping Contrast Stripe + Heat Louvers
  const flankProfile = new THREE.Shape();
  flankProfile.moveTo(0.72, 0.93);
  flankProfile.quadraticCurveTo(0.38, 0.91, 0.02, 0.80);
  flankProfile.lineTo(-0.12, 0.66);
  flankProfile.quadraticCurveTo(0.18, 0.58, 0.45, 0.46);
  flankProfile.quadraticCurveTo(0.62, 0.62, 0.72, 0.93);
  flankProfile.closePath();

  const flankGeo = trackGeo(extrudeProfileSide(flankProfile, 0.39, 0.026, 0.026, 2, 12));
  const flankFairing = new THREE.Mesh(flankGeo, paintMat);
  flankFairing.name = 'bikeFlankFairing';
  flankFairing.castShadow = true;
  bodyFrame.add(flankFairing);

  // Overlapping sculpted shark-gill heat extraction louver vanes
  const gillLouverGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.12, 0.026));
  for (const side of [-1, 1]) {
    for (let g = 0; g < 3; g += 1) {
      const gill = new THREE.Mesh(gillLouverGeo, carbonMat);
      gill.position.set(side * 0.214, 0.69 - g * 0.032, -0.18 + g * 0.072);
      gill.rotation.set(0.32, side * 0.22, side * -0.08);
      bodyFrame.add(gill);
    }
  }

  // Sweeping high-contrast racing stripe blade nose-to-gill
  const stripeShape = new THREE.Shape();
  stripeShape.moveTo(1.09, 0.81);
  stripeShape.quadraticCurveTo(0.65, 0.92, 0.12, 0.81);
  stripeShape.lineTo(0.04, 0.735);
  stripeShape.quadraticCurveTo(0.56, 0.82, 1.01, 0.75);
  stripeShape.closePath();
  const stripeGeo = trackGeo(extrudeProfileSide(stripeShape, 0.422, 0.01, 0.01, 2, 10));
  const stripeMesh = new THREE.Mesh(stripeGeo, accentPaintMat);
  bodyFrame.add(stripeMesh);

  // Low Ground-Effect Carbon Chin Belly Pan with Front Aero Lip
  const bellyShape = new THREE.Shape();
  bellyShape.moveTo(0.54, 0.35);
  bellyShape.lineTo(-0.36, 0.34);
  bellyShape.lineTo(-0.29, 0.205);
  bellyShape.lineTo(0.46, 0.215);
  bellyShape.closePath();
  const bellyGeo = trackGeo(extrudeProfileSide(bellyShape, 0.35, 0.022, 0.022, 2, 10));
  const bellyPan = new THREE.Mesh(bellyGeo, carbonMat);
  bellyPan.castShadow = true;
  bodyFrame.add(bellyPan);

  // 4E. Anatomical Sculpted Racing Fuel Tank + Carbon Center Spine + CNC Fuel Cap + Knee Pads
  const tankShape = new THREE.Shape();
  tankShape.moveTo(0.56, 0.99);
  tankShape.quadraticCurveTo(0.28, 1.13, -0.01, 1.01);
  tankShape.quadraticCurveTo(-0.21, 0.88, -0.29, 0.79);
  tankShape.lineTo(0.49, 0.78);
  tankShape.closePath();
  const tankGeo = trackGeo(extrudeProfileSide(tankShape, 0.36, 0.052, 0.052, 3, 14));
  const tankMesh = new THREE.Mesh(tankGeo, paintMat);
  tankMesh.name = 'bikeFuelTank';
  tankMesh.castShadow = true;
  bodyFrame.add(tankMesh);

  // Sculpted carbon tank center spine & machined CNC billet fuel filler cap
  const tankSpineShape = new THREE.Shape();
  tankSpineShape.moveTo(0.51, 1.02);
  tankSpineShape.quadraticCurveTo(0.26, 1.155, -0.02, 1.03);
  tankSpineShape.lineTo(-0.04, 0.99);
  tankSpineShape.quadraticCurveTo(0.26, 1.10, 0.48, 0.98);
  tankSpineShape.closePath();
  const tankSpineGeo = trackGeo(extrudeProfileSide(tankSpineShape, 0.11, 0.012, 0.012, 2, 10));
  const tankSpine = new THREE.Mesh(tankSpineGeo, carbonMat);
  bodyFrame.add(tankSpine);

  const fuelCapRingGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.056, 0.018, 12));
  const fuelCapRing = new THREE.Mesh(fuelCapRingGeo, titaniumMat);
  fuelCapRing.position.set(0, 1.095, -0.26);
  fuelCapRing.rotation.x = -0.14;
  fuelCapRing.userData.origamiSkipCreases = true;
  bodyFrame.add(fuelCapRing);

  const fuelCapCoreGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.022, 10));
  const fuelCapCore = new THREE.Mesh(fuelCapCoreGeo, goldForkMat);
  fuelCapCore.position.set(0, 1.098, -0.26);
  fuelCapCore.rotation.x = -0.14;
  fuelCapCore.userData.origamiSkipCreases = true;
  bodyFrame.add(fuelCapCore);

  // Textured rubber knee-grip pads on tank flanks
  const kneePadTankGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.13, 0.25));
  for (const side of [-1, 1]) {
    const kPad = new THREE.Mesh(kneePadTankGeo, seatMat);
    kPad.position.set(side * 0.222, 0.915, -0.07);
    kPad.rotation.set(0.32, side * 0.08, side * -0.16);
    bodyFrame.add(kPad);
  }

  // 4F. Stepped Contoured Alcantara Racing Seat + Sculpted Lumbar Bolster
  const seatShape = new THREE.Shape();
  seatShape.moveTo(-0.02, 0.83); // Front nose tucked against tank
  seatShape.quadraticCurveTo(-0.26, 0.78, -0.52, 0.84); // Scooped saddle pocket
  seatShape.lineTo(-0.58, 0.90); // Raised lumbar hip bolster
  seatShape.lineTo(-0.54, 0.76);
  seatShape.lineTo(-0.02, 0.74);
  seatShape.closePath();
  const seatGeo = trackGeo(extrudeProfileSide(seatShape, 0.30, 0.024, 0.024, 2, 10));
  const seatMesh = new THREE.Mesh(seatGeo, seatMat);
  bodyFrame.add(seatMesh);

  // 4G. ICONIC HOLLOW-TUNNEL CANTILEVERED SPLIT-AERO TAIL COWLING (Ducati V4R / R1M!)
  // Sleek central tail spine (leaves open negative-space aero channels on left & right!)
  const tailSpineShape = new THREE.Shape();
  tailSpineShape.moveTo(-0.44, 0.81);
  tailSpineShape.quadraticCurveTo(-0.80, 0.905, -1.27, 0.96);
  tailSpineShape.lineTo(-1.30, 0.86);
  tailSpineShape.quadraticCurveTo(-0.86, 0.76, -0.46, 0.69);
  tailSpineShape.closePath();
  const tailSpineGeo = trackGeo(extrudeProfileSide(tailSpineShape, 0.165, 0.024, 0.024, 2, 12));
  const tailCowl = new THREE.Mesh(tailSpineGeo, paintMat);
  tailCowl.name = 'bikeTailSpine';
  tailCowl.castShadow = true;
  bodyFrame.add(tailCowl);

  // Twin Sculpted Outer Hollow-Tunnel Aero Tail Pods (curved Panigale/R1M bridge arches!)
  const tailPodShape = new THREE.Shape();
  tailPodShape.moveTo(-0.54, 0.80); // Front shoulder behind rider hips
  tailPodShape.quadraticCurveTo(-0.90, 0.92, -1.26, 0.96); // High outer aero arch
  tailPodShape.lineTo(-1.29, 0.88);
  tailPodShape.quadraticCurveTo(-0.92, 0.82, -0.60, 0.73); // Open hollow aero tunnel underside!
  tailPodShape.closePath();
  const tailPodGeo = trackGeo(extrudeProfileSide(tailPodShape, 0.062, 0.014, 0.014, 2, 12));
  const tailPodTrimGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.036, 0.56));
  const rearWingletGeo = trackGeo(extrudeProfileSide(wingletProfile, 0.16, 0.005, 0.005, 1, 8));

  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(tailPodGeo, paintMat);
    pod.position.set(side * 0.175, 0.005, 0);
    pod.rotation.set(0, side * -0.10, side * 0.14);
    pod.castShadow = true;
    bodyFrame.add(pod);

    const podAccent = new THREE.Mesh(tailPodTrimGeo, accentPaintMat);
    podAccent.position.set(side * 0.215, 0.865, 0.92);
    podAccent.rotation.set(0.18, side * -0.10, side * 0.14);
    bodyFrame.add(podAccent);

    // Swept carbon rear downforce mini-wings on tail flanks
    const rearWing = new THREE.Mesh(rearWingletGeo, carbonMat);
    rearWing.position.set(side * 0.228, 0.915, 1.07);
    rearWing.rotation.set(0.16, side * -0.24, side * 0.20);
    bodyFrame.add(rearWing);
  }

  // Multi-Strake Sculpted Carbon Under-Tail Aero Diffuser (focal rear chase-cam detail!)
  const diffuserBaseGeo = trackGeo(new THREE.BoxGeometry(0.25, 0.034, 0.46));
  const diffuser = new THREE.Mesh(diffuserBaseGeo, carbonMat);
  diffuser.position.set(0, 0.765, 1.03);
  diffuser.rotation.x = 0.22;
  bodyFrame.add(diffuser);

  const diffuserStrakeGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.056, 0.36));
  for (const sx of [-0.095, -0.032, 0.032, 0.095]) {
    const strake = new THREE.Mesh(diffuserStrakeGeo, carbonMat);
    strake.position.set(sx, 0.742, 1.06);
    strake.rotation.x = 0.22;
    bodyFrame.add(strake);
  }

  // Integrated flush carbon Courier Pod saddle pad on the tail cowling
  const tailPadGeo = trackGeo(new THREE.BoxGeometry(0.30, 0.032, 0.42));
  const tailPad = new THREE.Mesh(tailPadGeo, carbonMat);
  tailPad.position.set(0, 0.905, 0.88);
  tailPad.rotation.x = -0.11;
  bodyFrame.add(tailPad);

  // Exact tail anchor for the Courier Aero-Pod (inherits leanPivot + wheeliePivot automatically!)
  const tailMountAnchor = new THREE.Object3D();
  tailMountAnchor.position.set(0, 0.93, 0.88);
  tailMountAnchor.rotation.x = -0.11;
  bodyFrame.add(tailMountAnchor);

  // Dramatic Twin-C / Wing-Blade Crimson LED Superbike Taillight in Recessed Carbon Bezel
  const tailHousingGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.094, 0.058));
  const tailHousing = new THREE.Mesh(tailHousingGeo, carbonMat);
  tailHousing.position.set(0, 0.885, 1.248);
  tailHousing.rotation.x = 0.08;
  bodyFrame.add(tailHousing);

  const tailBladeGeo = trackGeo(new THREE.BoxGeometry(0.165, 0.026, 0.048));
  const tailHookGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.068, 0.046));
  for (const side of [-1, 1]) {
    const upperBlade = new THREE.Mesh(tailBladeGeo, tailLightMat);
    upperBlade.position.set(side * 0.114, 0.904, 1.278);
    upperBlade.rotation.set(0.08, side * -0.22, side * 0.18);
    bodyFrame.add(upperBlade);

    const outerHook = new THREE.Mesh(tailHookGeo, tailLightMat);
    outerHook.position.set(side * 0.182, 0.880, 1.262);
    outerHook.rotation.set(0.08, side * -0.24, side * -0.22);
    bodyFrame.add(outerHook);

    const lowerBlade = new THREE.Mesh(tailBladeGeo, tailLightMat);
    lowerBlade.scale.set(0.76, 0.78, 0.95);
    lowerBlade.position.set(side * 0.102, 0.858, 1.280);
    lowerBlade.rotation.set(0.08, side * -0.20, side * -0.14);
    bodyFrame.add(lowerBlade);
  }
  const tailCenterGeo = trackGeo(new THREE.BoxGeometry(0.064, 0.032, 0.044));
  const tailCenter = new THREE.Mesh(tailCenterGeo, tailLightMat);
  tailCenter.position.set(0, 0.878, 1.288);
  bodyFrame.add(tailCenter);

  // Bilateral Side Poster / Livery Plates (flush on the sculpted shark-gill upper fairings; excluded from origami override!)
  const posterPlateGeo = trackGeo(new THREE.PlaneGeometry(0.34, 0.145));
  const leftPoster = new THREE.Mesh(posterPlateGeo, posterMat);
  leftPoster.name = 'leftLiveryPoster';
  leftPoster.position.set(-0.218, 0.745, -0.35);
  leftPoster.rotation.y = -Math.PI * 0.5;
  leftPoster.visible = false;
  bodyFrame.add(leftPoster);

  const rightPoster = new THREE.Mesh(posterPlateGeo, posterMat);
  rightPoster.name = 'rightLiveryPoster';
  rightPoster.position.set(0.218, 0.745, -0.35);
  rightPoster.rotation.y = Math.PI * 0.5;
  rightPoster.visible = false;
  bodyFrame.add(rightPoster);

  // =========================================================================
  // 5. SWEPT TITANIUM EXHAUST HEADERS & TWIN SLASH-CUT MOTOGP MEGAPHONES
  // =========================================================================
  for (const side of [-1, 1]) {
    const headerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.125, 0.50, -0.26),
      new THREE.Vector3(side * 0.175, 0.34, -0.33),
      new THREE.Vector3(side * 0.165, 0.255, -0.12),
      new THREE.Vector3(side * 0.178, 0.275, 0.24),
      new THREE.Vector3(side * 0.205, 0.405, 0.45),
    ]);
    const headerTubeGeo = trackGeo(new THREE.TubeGeometry(headerCurve, 18, 0.027, 8, false));
    const headerMesh = new THREE.Mesh(headerTubeGeo, heatGoldMat);
    headerMesh.userData.origamiSkipCreases = true;
    bodyFrame.add(headerMesh);
  }

  const exhaustCanGeo = trackGeo(new THREE.CylinderGeometry(0.046, 0.074, 0.56, 8));
  exhaustCanGeo.rotateX(Math.PI * 0.5);
  const exhaustBandGeo = trackGeo(new THREE.TorusGeometry(0.062, 0.008, 6, 12));
  const exhaustEndCapGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.072, 0.13, 8));
  exhaustEndCapGeo.rotateX(Math.PI * 0.5);
  const exhaustInnerNozzleGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.036, 0.11, 10, 1, true));
  exhaustInnerNozzleGeo.rotateX(Math.PI * 0.5);
  const exhaustShieldGeo = trackGeo(new THREE.BoxGeometry(0.028, 0.098, 0.36));

  const flameGeo = trackGeo(new THREE.ConeGeometry(0.118, 1.18, 16, 8, true));
  flameGeo.rotateX(Math.PI * 0.5);
  flameGeo.translate(0, 0, 0.59);
  const innerFlameGeo = trackGeo(new THREE.ConeGeometry(0.056, 0.68, 12, 5, true));
  innerFlameGeo.rotateX(Math.PI * 0.5);
  innerFlameGeo.translate(0, 0, 0.34);
  const exhaustRingGeo = trackGeo(new THREE.TorusGeometry(0.118, 0.022, 10, 24));
  const exhaustRingMat = trackMat(createPlasmaShockRingMaterial(0x3ef7dc));

  const leftFlame = new THREE.Mesh(flameGeo, nitroMat);
  leftFlame.name = 'leftExhaustFlame';
  const rightFlame = new THREE.Mesh(flameGeo, nitroMat);
  rightFlame.name = 'rightExhaustFlame';
  const leftInnerFlame = new THREE.Mesh(innerFlameGeo, nitroCoreMat);
  leftInnerFlame.name = 'leftInnerFlame';
  const rightInnerFlame = new THREE.Mesh(innerFlameGeo, nitroCoreMat);
  rightInnerFlame.name = 'rightInnerFlame';
  const leftExRing = new THREE.Mesh(exhaustRingGeo, exhaustRingMat);
  leftExRing.name = 'leftExhaustRing';
  const rightExRing = new THREE.Mesh(exhaustRingGeo, exhaustRingMat);
  rightExRing.name = 'rightExhaustRing';

  for (const side of [-1, 1]) {
    const exGroup = new THREE.Group();
    exGroup.position.set(side * 0.225, 0.54, 0.72);
    exGroup.rotation.x = 0.36; // Aggressive MotoGP upsweep framing the wide rear tire!
    exGroup.rotation.y = side * 0.09;
    bodyFrame.add(exGroup);

    const can = new THREE.Mesh(exhaustCanGeo, titaniumMat);
    can.scale.set(0.84, 1.16, 1.0);
    can.castShadow = true;
    exGroup.add(can);

    // Titanium TIG-weld clamp collars
    for (const bz of [-0.21, 0.21]) {
      const band = new THREE.Mesh(exhaustBandGeo, heatBlueMat);
      band.position.z = bz;
      band.scale.set(0.86, 1.15, 1.0);
      band.userData.origamiSkipCreases = true;
      exGroup.add(band);
    }

    const shield = new THREE.Mesh(exhaustShieldGeo, carbonMat);
    shield.position.set(side * 0.052, 0.012, -0.05);
    shield.rotation.z = side * -0.14;
    exGroup.add(shield);

    // Sculpted carbon slash-cut endcap + heat-blued dual-wall titanium outlet
    const endCap = new THREE.Mesh(exhaustEndCapGeo, carbonMat);
    endCap.scale.set(0.84, 1.16, 1.0);
    endCap.position.z = 0.31;
    exGroup.add(endCap);

    const nozzle = new THREE.Mesh(exhaustInnerNozzleGeo, heatBlueMat);
    nozzle.position.z = 0.355;
    nozzle.userData.origamiSkipCreases = true;
    exGroup.add(nozzle);

    const flame = side < 0 ? leftFlame : rightFlame;
    flame.position.set(0, 0, 0.38);
    exGroup.add(flame);

    const innerFlame = side < 0 ? leftInnerFlame : rightInnerFlame;
    innerFlame.position.set(0, 0, 0.37);
    exGroup.add(innerFlame);

    const exRing = side < 0 ? leftExRing : rightExRing;
    exRing.position.set(0, 0, 0.52);
    exRing.visible = false;
    exGroup.add(exRing);
  }

  // =========================================================================
  // 6. CNC FRONT STEERING, USD FORKS, RADIAL CALIPERS, CLIP-ONS & HOLO-TFT
  // =========================================================================
  const frontSteerPivot = new THREE.Group();
  frontSteerPivot.position.set(0, 0.88, -0.64);
  bodyFrame.add(frontSteerPivot);

  const frontForkLowerGroup = new THREE.Group();
  frontSteerPivot.add(frontForkLowerGroup);

  const upperForkGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.032, 0.50, 12));
  const forkCapGeo = trackGeo(new THREE.CylinderGeometry(0.038, 0.038, 0.022, 8));
  const forkSealGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.032, 10));
  const lowerForkGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.024, 0.44, 12));
  const forkFootGeo = trackGeo(new THREE.BoxGeometry(0.052, 0.088, 0.088));
  const caliperGeo = trackGeo(new THREE.BoxGeometry(0.048, 0.098, 0.082));
  const caliperPistonGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.054, 8));
  caliperPistonGeo.rotateZ(Math.PI * 0.5);

  for (const side of [-1, 1]) {
    const uFork = new THREE.Mesh(upperForkGeo, goldForkMat);
    uFork.position.set(side * 0.126, -0.14, -0.10);
    uFork.rotation.x = 0.40;
    frontSteerPivot.add(uFork);

    // Anodized preload adjuster cap at fork top + black dust seal at bottom of outer tube
    const topCap = new THREE.Mesh(forkCapGeo, caliperMat);
    topCap.position.set(side * 0.126, 0.095, -0.005);
    topCap.rotation.x = 0.40;
    topCap.userData.origamiSkipCreases = true;
    frontSteerPivot.add(topCap);

    const dustSeal = new THREE.Mesh(forkSealGeo, carbonMat);
    dustSeal.position.set(side * 0.126, -0.355, -0.19);
    dustSeal.rotation.x = 0.40;
    dustSeal.userData.origamiSkipCreases = true;
    frontSteerPivot.add(dustSeal);

    const lFork = new THREE.Mesh(lowerForkGeo, chromeMat);
    lFork.position.set(side * 0.126, -0.44, -0.23);
    lFork.rotation.x = 0.40;
    frontForkLowerGroup.add(lFork);

    // Sculpted cast radial fork foot + Brembo monoblock dual-piston caliper
    const forkFoot = new THREE.Mesh(forkFootGeo, titaniumMat);
    forkFoot.position.set(side * 0.122, -0.53, -0.27);
    frontForkLowerGroup.add(forkFoot);

    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(side * 0.096, -0.52, -0.185);
    caliper.rotation.x = -0.24;
    frontForkLowerGroup.add(caliper);

    for (const py of [-0.022, 0.022]) {
      const piston = new THREE.Mesh(caliperPistonGeo, titaniumMat);
      piston.position.set(side * 0.096, -0.52 + py, -0.185);
      piston.userData.origamiSkipCreases = true;
      frontForkLowerGroup.add(piston);
    }
  }

  // CNC Machined Billet Gull-Wing Triple-Tree Clamp + Gold Hydraulic Steering Damper
  const tripleGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.032, 0.115));
  const tripleClamp = new THREE.Mesh(tripleGeo, titaniumMat);
  tripleClamp.position.set(0, 0.09, -0.02);
  frontSteerPivot.add(tripleClamp);

  const stemNutGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.042, 6));
  const stemNut = new THREE.Mesh(stemNutGeo, goldForkMat);
  stemNut.position.set(0, 0.105, -0.02);
  stemNut.userData.origamiSkipCreases = true;
  frontSteerPivot.add(stemNut);

  const damperGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 8));
  damperGeo.rotateZ(Math.PI * 0.5);
  const steeringDamper = new THREE.Mesh(damperGeo, goldForkMat);
  steeringDamper.position.set(0, 0.115, 0.045);
  steeringDamper.userData.origamiSkipCreases = true;
  frontSteerPivot.add(steeringDamper);

  // Canvas-Textured Holo-TFT Cockpit Instrument Pod
  const dashFrameGeo = trackGeo(new THREE.BoxGeometry(0.20, 0.102, 0.028));
  const dashFrame = new THREE.Mesh(dashFrameGeo, carbonMat);
  dashFrame.position.set(0, 0.158, -0.10);
  dashFrame.rotation.x = -0.58;
  frontSteerPivot.add(dashFrame);

  const dashScreenGeo = trackGeo(new THREE.PlaneGeometry(0.174, 0.078));
  const dashScreen = new THREE.Mesh(dashScreenGeo, tftDashMat);
  dashScreen.name = 'tftCockpitScreen';
  dashScreen.position.set(0, 0.160, -0.084);
  dashScreen.rotation.x = -0.58;
  dashScreen.userData.origamiSkipCreases = true;
  frontSteerPivot.add(dashScreen);

  // Race Clip-Ons + Grips + Brake/Clutch Levers + MotoGP Bar-End Lever Guards + Brake Reservoir
  const clipOnGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8));
  clipOnGeo.rotateZ(Math.PI * 0.5);
  const gripGeo = trackGeo(new THREE.CylinderGeometry(0.023, 0.023, 0.145, 10));
  gripGeo.rotateZ(Math.PI * 0.5);
  const leverGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.013, 0.022));
  const leverGuardGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.018, 0.105));

  for (const side of [-1, 1]) {
    const clipGroup = new THREE.Group();
    clipGroup.position.set(side * 0.25, 0.072, 0.042);
    clipGroup.rotation.set(0, side * -0.24, side * -0.12);
    frontSteerPivot.add(clipGroup);

    const clip = new THREE.Mesh(clipOnGeo, titaniumMat);
    clipGroup.add(clip);

    const grip = new THREE.Mesh(gripGeo, seatMat);
    grip.position.x = side * 0.085;
    grip.userData.origamiSkipCreases = true;
    clipGroup.add(grip);

    const lever = new THREE.Mesh(leverGeo, chromeMat);
    lever.position.set(side * 0.075, -0.008, -0.044);
    lever.rotation.y = side * 0.18;
    lever.userData.origamiSkipCreases = true;
    clipGroup.add(lever);

    const guard = new THREE.Mesh(leverGuardGeo, carbonMat);
    guard.position.set(side * 0.172, 0.0, -0.042);
    guard.userData.origamiSkipCreases = true;
    clipGroup.add(guard);
  }

  // Front master cylinder brake fluid reservoir cup (right bar)
  const brakeCupGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.02, 0.038, 10));
  const brakeCup = new THREE.Mesh(brakeCupGeo, accentPaintMat);
  brakeCup.position.set(0.195, 0.125, -0.015);
  brakeCup.userData.origamiSkipCreases = true;
  frontSteerPivot.add(brakeCup);

  const frontWheel = buildSuperbikeWheel(false);
  frontWheel.position.set(0, -0.505, -0.28);
  frontForkLowerGroup.add(frontWheel);

  // Sculpted aerodynamic front fender + carbon fork-leg aero guards
  const frontFenderGeo = trackGeo(
    new THREE.CylinderGeometry(0.365, 0.365, 0.205, 16, 1, true, -0.88, 1.58),
  );
  frontFenderGeo.rotateZ(Math.PI * 0.5);
  const frontFender = new THREE.Mesh(frontFenderGeo, paintMat);
  frontFender.position.set(0, -0.505, -0.28);
  frontForkLowerGroup.add(frontFender);

  // Soft Volumetric Headlight Beam Cone + Dynamic Crimson Brake-Light Bloom Halo
  const headlightConeGeo = trackGeo(new THREE.ConeGeometry(0.86, 4.4, 14, 1, true));
  headlightConeGeo.rotateX(Math.PI * 0.5);
  headlightConeGeo.translate(0, 0, -2.2);
  const headlightConeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfff8dc,
      transparent: true,
      opacity: 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const headlightCone = new THREE.Mesh(headlightConeGeo, headlightConeMat);
  headlightCone.name = 'headlightBeamCone';
  headlightCone.position.set(0, 0.84, -0.96);
  headlightCone.rotation.x = -0.14;
  bodyFrame.add(headlightCone);

  const createSoftRadialGlowTex = (): THREE.CanvasTexture | null => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 220, 224, 1)');
    grad.addColorStop(0.32, 'rgba(255, 58, 82, 0.82)');
    grad.addColorStop(0.7, 'rgba(255, 24, 52, 0.25)');
    grad.addColorStop(1, 'rgba(255, 16, 40, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(canvas);
    disposables.push(tex);
    return tex;
  };
  const brakeBloomTex = createSoftRadialGlowTex();
  const brakeBloomGeo = trackGeo(new THREE.PlaneGeometry(0.68, 0.34));
  const brakeBloomMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff2d44,
      map: brakeBloomTex,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const brakeBloom = new THREE.Mesh(brakeBloomGeo, brakeBloomMat);
  brakeBloom.name = 'brakeLightGlowHalo';
  brakeBloom.userData.isGlow = true;
  brakeBloom.position.set(0, 0.88, 1.30);
  bodyFrame.add(brakeBloom);

  // =========================================================================
  // 7. ARTICULATED FORWARD-TUCKED ANIME CYBER-COURIER RIDER
  // =========================================================================
  const riderGroup = new THREE.Group();
  riderGroup.position.set(0, 0.84, 0.24);
  bodyFrame.add(riderGroup);

  // Tapered athletic leather racing jacket torso
  const torsoGeo = trackGeo(new THREE.CylinderGeometry(0.188, 0.132, 0.50, 12));
  const torso = new THREE.Mesh(torsoGeo, riderSuitMat);
  torso.position.set(0, 0.28, -0.14);
  torso.rotation.x = -0.68;
  torso.scale.set(1.16, 1.0, 0.76);
  torso.castShadow = true;
  riderGroup.add(torso);

  // Sculpted Contoured MotoGP Aerodynamic Speed-Hump (flows smoothly from helmet to spine!)
  const humpShape = new THREE.Shape();
  humpShape.moveTo(0.18, 0.0);
  humpShape.quadraticCurveTo(0.08, 0.078, -0.04, 0.068);
  humpShape.quadraticCurveTo(-0.14, 0.045, -0.20, 0.0);
  humpShape.closePath();
  const spineHumpGeo = trackGeo(extrudeProfileSide(humpShape, 0.125, 0.018, 0.018, 2, 10));
  const spineHump = new THREE.Mesh(spineHumpGeo, riderArmorMat);
  spineHump.position.set(0, 0.345, -0.065);
  spineHump.rotation.x = 0.86;
  spineHump.castShadow = true;
  riderGroup.add(spineHump);

  // Recessed glowing cyan/accent spine telemetry strip
  const spineGlowGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.23, 0.022));
  const spineGlow = new THREE.Mesh(spineGlowGeo, rimGlowMat);
  spineGlow.position.set(0, 0.375, -0.005);
  spineGlow.rotation.x = -0.78;
  riderGroup.add(spineGlow);

  const beltGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.062, 0.145));
  const beltPlate = new THREE.Mesh(beltGeo, carbonMat);
  beltPlate.position.set(0, 0.10, 0.02);
  beltPlate.rotation.x = -0.42;
  riderGroup.add(beltPlate);

  // Sculpted Multi-Panel Full-Face Aero Helmet + Iridescent Visor + Swept Vortex Spoilers
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.54, -0.34);
  riderGroup.add(headPivot);

  const helmetGeo = trackGeo(new THREE.SphereGeometry(0.182, 18, 14));
  helmetGeo.scale(0.92, 0.96, 1.21);
  const helmet = new THREE.Mesh(helmetGeo, paintMat);
  helmet.name = 'riderAeroHelmet';
  helmet.castShadow = true;
  headPivot.add(helmet);

  // Sculpted Chin-Bar Aero Guard & Intake Vent
  const chinGuardGeo = trackGeo(new THREE.BoxGeometry(0.165, 0.068, 0.125));
  const chinGuard = new THREE.Mesh(chinGuardGeo, carbonMat);
  chinGuard.position.set(0, -0.072, -0.155);
  chinGuard.rotation.x = 0.18;
  headPivot.add(chinGuard);

  const helmetStripeGeo = trackGeo(new THREE.BoxGeometry(0.052, 0.028, 0.34));
  const helmetStripe = new THREE.Mesh(helmetStripeGeo, accentPaintMat);
  helmetStripe.position.set(0, 0.168, 0.02);
  helmetStripe.rotation.x = 0.14;
  headPivot.add(helmetStripe);

  // Swept Airfoil Rear Helmet Vortex Spoilers + Contoured Wing Bridge
  const spoilerShape = new THREE.Shape();
  spoilerShape.moveTo(0.08, 0.01);
  spoilerShape.quadraticCurveTo(0.0, 0.055, -0.14, 0.048);
  spoilerShape.lineTo(-0.16, 0.015);
  spoilerShape.quadraticCurveTo(-0.04, 0.012, 0.07, -0.01);
  spoilerShape.closePath();
  const helmetSpoilerGeo = trackGeo(extrudeProfileSide(spoilerShape, 0.024, 0.006, 0.006, 1, 8));
  for (const side of [-1, 1]) {
    const hFin = new THREE.Mesh(helmetSpoilerGeo, carbonMat);
    hFin.position.set(side * 0.074, 0.092, 0.155);
    hFin.rotation.set(0.18, side * -0.12, side * 0.18);
    headPivot.add(hFin);
  }
  const helmetWingBridgeGeo = trackGeo(new THREE.BoxGeometry(0.172, 0.02, 0.088));
  const helmetBridge = new THREE.Mesh(helmetWingBridgeGeo, accentPaintMat);
  helmetBridge.position.set(0, 0.122, 0.215);
  helmetBridge.rotation.x = 0.24;
  headPivot.add(helmetBridge);

  const visorGeo = trackGeo(
    new THREE.SphereGeometry(0.174, 16, 10, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.34, Math.PI * 0.3),
  );
  visorGeo.scale(0.95, 0.95, 1.19);
  visorGeo.rotateY(Math.PI);
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 0.01, -0.026);
  headPivot.add(visor);

  // Articulated Arms + Sculpted Beveled Shoulder Pauldrons, Elbow Cups & Gauntlet Gloves
  const upperArmGeo = trackGeo(new THREE.CapsuleGeometry(0.055, 0.22, 6, 10));
  const forearmGeo = trackGeo(new THREE.CapsuleGeometry(0.046, 0.22, 6, 10));
  const pauldronShape = new THREE.Shape();
  pauldronShape.moveTo(0.09, 0.0);
  pauldronShape.quadraticCurveTo(0.02, 0.068, -0.08, 0.042);
  pauldronShape.lineTo(-0.09, -0.01);
  pauldronShape.lineTo(0.08, -0.018);
  pauldronShape.closePath();
  const pauldronGeo = trackGeo(extrudeProfileSide(pauldronShape, 0.112, 0.014, 0.014, 2, 8));
  const elbowCupGeo = trackGeo(new THREE.SphereGeometry(0.052, 8, 8));
  const gloveGeo = trackGeo(new THREE.BoxGeometry(0.068, 0.056, 0.095));
  const armPivots: THREE.Group[] = [];

  for (const side of [-1, 1]) {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.215, 0.39, -0.21);
    riderGroup.add(armPivot);
    armPivots.push(armPivot);

    const pauldron = new THREE.Mesh(pauldronGeo, riderArmorMat);
    pauldron.rotation.set(-0.36, side * 0.20, side * -0.34);
    pauldron.castShadow = true;
    armPivot.add(pauldron);

    const upperArm = new THREE.Mesh(upperArmGeo, riderSuitMat);
    upperArm.position.set(side * 0.04, -0.13, -0.13);
    upperArm.rotation.set(0.72, side * -0.18, side * 0.26);
    armPivot.add(upperArm);

    const elbowCup = new THREE.Mesh(elbowCupGeo, riderArmorMat);
    elbowCup.position.set(side * 0.065, -0.22, -0.21);
    elbowCup.scale.set(0.88, 1.0, 1.15);
    armPivot.add(elbowCup);

    const forearm = new THREE.Mesh(forearmGeo, carbonMat);
    forearm.position.set(side * 0.07, -0.24, -0.33);
    forearm.rotation.set(1.22, side * 0.14, side * -0.15);
    armPivot.add(forearm);

    const glove = new THREE.Mesh(gloveGeo, riderArmorMat);
    glove.position.set(side * 0.072, -0.27, -0.445);
    glove.rotation.set(0.18, side * -0.14, 0);
    armPivot.add(glove);
  }

  // Articulated Bent Legs + Contoured Knee Sliders + Multi-Piece Racing Boots
  const thighGeo = trackGeo(new THREE.CapsuleGeometry(0.072, 0.28, 6, 10));
  const shinGeo = trackGeo(new THREE.CapsuleGeometry(0.056, 0.28, 6, 10));
  const bootShape = new THREE.Shape();
  bootShape.moveTo(0.125, -0.02); // Racing toe slider
  bootShape.quadraticCurveTo(0.06, 0.045, -0.03, 0.058); // Instep arch
  bootShape.lineTo(-0.105, 0.055); // Armored heel collar
  bootShape.lineTo(-0.105, -0.042); // Sole heel
  bootShape.lineTo(0.115, -0.045); // Flat grip sole
  bootShape.closePath();
  const bootGeo = trackGeo(extrudeProfileSide(bootShape, 0.088, 0.012, 0.012, 2, 8));
  const kneeSliderGeo = trackGeo(new THREE.SphereGeometry(0.056, 10, 8));
  const legPivots: THREE.Group[] = [];

  for (const side of [-1, 1]) {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.16, 0.0, -0.06);
    riderGroup.add(legPivot);
    legPivots.push(legPivot);

    const thigh = new THREE.Mesh(thighGeo, riderSuitMat);
    thigh.position.set(side * 0.02, -0.02, -0.06);
    thigh.rotation.set(1.12, side * -0.16, side * 0.18);
    legPivot.add(thigh);

    const kneePad = new THREE.Mesh(kneeSliderGeo, riderArmorMat);
    kneePad.position.set(side * 0.075, -0.12, -0.205);
    kneePad.scale.set(0.76, 1.15, 1.12);
    kneePad.rotation.set(0.28, side * 0.24, 0);
    legPivot.add(kneePad);

    const shin = new THREE.Mesh(shinGeo, carbonMat);
    shin.position.set(side * 0.05, -0.28, -0.08);
    shin.rotation.set(-0.56, 0, side * -0.08);
    legPivot.add(shin);

    const boot = new THREE.Mesh(bootGeo, riderArmorMat);
    boot.position.set(side * 0.042, -0.425, 0.042);
    boot.rotation.x = 0.22;
    legPivot.add(boot);
  }

  // 3-Segment Sculpted Tapered Silk Anime Courier Scarf + Accent Neck Collar
  const collarGeo = trackGeo(new THREE.TorusGeometry(0.115, 0.032, 8, 18));
  collarGeo.rotateX(Math.PI * 0.42);
  const collar = new THREE.Mesh(collarGeo, scarfMat);
  collar.position.set(0, 0.47, -0.27);
  riderGroup.add(collar);

  const createScarfRibbonGeo = (wFront: number, wBack: number, length: number, notched: boolean) => {
    const sh = new THREE.Shape();
    sh.moveTo(-wFront * 0.5, 0);
    sh.lineTo(wFront * 0.5, 0);
    sh.lineTo(wBack * 0.5, length);
    if (notched) {
      sh.lineTo(0, length - 0.065);
    }
    sh.lineTo(-wBack * 0.5, length);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: 0.012,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.005,
      bevelThickness: 0.005,
    });
    g.rotateX(Math.PI * 0.5);
    g.computeVertexNormals();
    return trackGeo(g);
  };

  const scarfSegGeo1 = createScarfRibbonGeo(0.145, 0.125, 0.295, false);
  const scarfSegGeo2 = createScarfRibbonGeo(0.125, 0.098, 0.305, false);
  const scarfSegGeo3 = createScarfRibbonGeo(0.098, 0.068, 0.325, true);

  const scarfSeg1 = new THREE.Group();
  scarfSeg1.position.set(0.035, 0.495, -0.175);
  riderGroup.add(scarfSeg1);
  scarfSeg1.add(new THREE.Mesh(scarfSegGeo1, scarfMat));

  const scarfSeg2 = new THREE.Group();
  scarfSeg2.position.set(0, 0, 0.28);
  scarfSeg1.add(scarfSeg2);
  scarfSeg2.add(new THREE.Mesh(scarfSegGeo2, scarfMat));

  const scarfSeg3 = new THREE.Group();
  scarfSeg3.position.set(0, 0, 0.29);
  scarfSeg2.add(scarfSeg3);
  scarfSeg3.add(new THREE.Mesh(scarfSegGeo3, scarfMat));

  // =========================================================================
  // 8. CUSTOMIZATION, KINEMATICS & CLEAN GPU DISPOSAL
  // =========================================================================
  const applyCustomization = (mods: VehiclePhysicsModifiers): void => {
    const bodyHex = mods.paint.id === 'factory' ? 0xe03a32 : mods.paint.colorNum;
    paintMat.color.setHex(bodyHex);
    trellisMat.color.setHex(bodyHex);
    carbonMat.color.setHex(
      mods.paint.id === 'factory' ? 0x161d28 : mods.paint.trimColorNum,
    );
    nitroMat.uniforms.uOuterColor.value.setHex(mods.resolvedNitroColorNum);
    exhaustRingMat.uniforms.uColor.value.setHex(mods.resolvedNitroColorNum);
    rimGlowMat.color.setHex(mods.resolvedNitroColorNum);
    rimGlowMat.emissive.setHex(mods.resolvedNitroColorNum);
    scarfMat.color.setHex(mods.kit.accentColorNum);

    const posterTex = getOrCreatePosterTexture(mods.poster);
    if (posterTex) {
      posterMat.map = posterTex;
      posterMat.needsUpdate = true;
      leftPoster.visible = true;
      rightPoster.visible = true;
    } else {
      posterMat.map = null;
      leftPoster.visible = false;
      rightPoster.visible = false;
    }
  };

  const setVisible = (visible: boolean): void => {
    root.visible = visible;
  };

  let smoothLean = 0;
  let scarfPhase = 0;
  // AAA Wheelie Mechanical & Stunt Kinematics State (zero allocations!)
  let smoothWheeliePitch = 0;
  let smoothWheelieBal = 0;
  let prevWheelieBal = 0;
  let forkTravel = 0;
  let forkTravelVel = 0;
  let rearSquat = 0;
  let touchdownRecoil = 0;
  let frontWheelAngle = 0;
  let frontWheelAngVel = 0;
  let smoothBarTwitch = 0;
  let smoothRiderYawPeek = 0;

  const update = (p: MotorcycleUpdateParams): void => {
    if (!root.visible) return;

    const dtClamped = Math.min(0.05, Math.max(0.001, p.dt));
    root.position.set(p.x, p.y, p.z);
    root.rotation.order = 'YXZ';
    root.rotation.set(p.pitch, p.yaw, p.roll);

    const suspOffset = p.suspOffset ?? 0;
    const squatPitch = p.squatPitch ?? 0;
    const tuckFactor = p.tuckFactor ?? 0;
    const flowTier = p.flowTier ?? 0;
    const wheelieBal = p.wheelieBalance ?? 0;
    const wheelieRisk = p.wheelieRisk ?? 0;
    const wheelieWobble = p.wheelieWobble ?? 0;
    const wipeProg = p.wheelieWipeoutProgress ?? 0;
    const spd = Math.abs(p.speed);

    const speedLeanFactor = Math.min(1, spd / 13);
    const targetLean = -p.steerAngle * 0.54 * speedLeanFactor;
    smoothLean += (targetLean - smoothLean) * (1 - Math.exp(-6.2 * dtClamped));

    smoothWheeliePitch += (p.wheeliePitch - smoothWheeliePitch) * (1 - Math.exp(-15.0 * dtClamped));
    smoothWheelieBal += (wheelieBal - smoothWheelieBal) * (1 - Math.exp(-13.5 * dtClamped));

    const wheelieRisingRate = Math.max(0, (wheelieBal - prevWheelieBal) / dtClamped);
    const frontLifted = smoothWheeliePitch > 0.08 && wipeProg <= 0.001;

    if (prevWheelieBal > 0.22 && wheelieBal <= 0.09 && wipeProg <= 0.001) {
      const slamIntensity = Math.min(1.0, prevWheelieBal * 1.15);
      forkTravelVel -= 1.45 * slamIntensity;
      touchdownRecoil = Math.min(1.0, touchdownRecoil + 0.85 * slamIntensity);
    }
    prevWheelieBal = wheelieBal;

    const targetForkTravel = frontLifted
      ? Math.min(0.105, 0.03 + smoothWheelieBal * 0.085)
      : -p.brakeIntensity * 0.068 + suspOffset * 0.65;
    const forkSpringK = frontLifted ? 68 : 135;
    const forkDampC = frontLifted ? 11.5 : 14.5;
    forkTravelVel += ((targetForkTravel - forkTravel) * forkSpringK - forkTravelVel * forkDampC) * dtClamped;
    forkTravel = Math.max(-0.125, Math.min(0.12, forkTravel + forkTravelVel * dtClamped));
    const rakeSin = 0.3894;
    const rakeCos = 0.9211;
    frontForkLowerGroup.position.set(0, -forkTravel * rakeCos, -forkTravel * rakeSin);

    const targetRearSquat =
      wipeProg > 0.001
        ? 0
        : Math.min(1, smoothWheelieBal * 0.62 + wheelieRisingRate * 0.16 + (p.boostTimer > 0 ? 0.28 : 0));
    rearSquat += (targetRearSquat - rearSquat) * (1 - Math.exp(-11.0 * dtClamped));
    shockSpring.scale.y = 1 - rearSquat * 0.18;

    touchdownRecoil *= Math.exp(-7.2 * dtClamped);

    const roadAngVel = p.speed / 0.36;
    if (frontLifted) {
      frontWheelAngVel *= Math.exp(-1.55 * dtClamped);
    } else {
      frontWheelAngVel += (roadAngVel - frontWheelAngVel) * (1 - Math.exp(-26.0 * dtClamped));
    }
    frontWheelAngle += frontWheelAngVel * dtClamped;

    if (wipeProg > 0.001) {
      let bikeFlipPitch = 0;
      let bikeSideRoll = 0;
      let bikeDropY = 0;
      let riderThrowZ = 0;
      let riderThrowY = 0;
      let riderThrowX = 0;
      let riderTumblePitch = 0;
      let riderTumbleRoll = 0;
      let limbFlail = 0;

      if (wipeProg < 0.28) {
        const u = wipeProg / 0.28;
        const ease = 1 - Math.pow(1 - u, 2);
        bikeFlipPitch = 0.86 + Math.sin(u * Math.PI * 0.85) * 0.62;
        bikeSideRoll = ease * 1.05;
        bikeDropY = -ease * 0.24;
        riderThrowZ = ease * 0.72;
        riderThrowY = Math.sin(u * Math.PI) * 0.28 - ease * 0.36;
        riderThrowX = ease * 0.24;
        riderTumblePitch = ease * 1.45;
        riderTumbleRoll = ease * 0.75;
        limbFlail = ease;
      } else if (wipeProg < 0.72) {
        const u = (wipeProg - 0.28) / 0.44;
        const scrape = Math.sin(u * Math.PI * 4) * 0.06 * (1 - u);
        bikeFlipPitch = (1 - u) * 0.52;
        bikeSideRoll = 1.12 + scrape;
        bikeDropY = -0.30;
        riderThrowZ = 0.72 + Math.sin(u * Math.PI * 0.7) * 0.26;
        riderThrowY = -0.44;
        riderThrowX = 0.28 + u * 0.14;
        riderTumblePitch = 1.45 - u * 0.35;
        riderTumbleRoll = 0.92 + Math.sin(u * Math.PI * 3) * 0.14;
        limbFlail = 1 - u * 0.4;
      } else {
        const u = (wipeProg - 0.72) / 0.28;
        const smooth = u * u * (3 - 2 * u);
        bikeFlipPitch = 0;
        bikeSideRoll = 1.12 * (1 - smooth);
        bikeDropY = -0.30 * (1 - smooth);
        riderThrowZ = 0.82 * (1 - smooth);
        riderThrowY = -0.44 * (1 - smooth) + Math.sin(u * Math.PI) * 0.22;
        riderThrowX = 0.40 * (1 - smooth);
        riderTumblePitch = 1.10 * (1 - smooth);
        riderTumbleRoll = 0.92 * (1 - smooth);
        limbFlail = 0.6 * (1 - smooth);
      }

      leanPivot.rotation.z = bikeSideRoll;
      leanPivot.position.y = suspOffset + bikeDropY;
      wheeliePivot.position.y = 0.35;
      wheeliePivot.rotation.x = bikeFlipPitch;
      frontSteerPivot.rotation.y = 0.48 * (1 - Math.max(0, (wipeProg - 0.72) / 0.28));
      frontWheel.rotation.x = -frontWheelAngle;
      rearWheel.rotation.x = -p.wheelAngle;

      riderGroup.position.set(riderThrowX, 0.84 + riderThrowY, 0.24 + riderThrowZ);
      riderGroup.rotation.set(riderTumblePitch, 0, riderTumbleRoll);
      headPivot.position.set(0, 0.54, -0.34);
      headPivot.rotation.set(-0.35 * limbFlail, 0.25 * limbFlail, 0);

      for (let i = 0; i < armPivots.length; i++) {
        const side = i === 0 ? -1 : 1;
        armPivots[i].rotation.set(
          -1.1 * limbFlail + Math.sin(p.elapsed * 14 + i * 2) * 0.28 * limbFlail,
          0,
          side * 0.85 * limbFlail,
        );
      }
      for (let i = 0; i < legPivots.length; i++) {
        const side = i === 0 ? -1 : 1;
        legPivots[i].rotation.set(0.55 * limbFlail, 0, side * 0.65 * limbFlail);
      }
    } else {
      const sweetSpotActive = smoothWheelieBal >= 0.42 && smoothWheelieBal <= 0.76;
      const torqueTremor =
        smoothWheelieBal > 0.25
          ? Math.sin(p.elapsed * 54) * (0.004 + wheelieRisk * 0.011)
          : 0;
      const imbalanceSway = wheelieWobble * (0.20 + wheelieRisk * 0.18);

      leanPivot.rotation.z = smoothLean + imbalanceSway + torqueTremor;
      leanPivot.position.y = suspOffset - rearSquat * 0.042;
      wheeliePivot.position.y = 0.35 - rearSquat * 0.022;
      const touchdownPitchDip = Math.min(0, forkTravel) * 0.55;
      wheeliePivot.rotation.x = smoothWheeliePitch + squatPitch + touchdownPitchDip + torqueTremor * 0.6;

      const targetBarTwitch = wheelieWobble * (0.30 + wheelieRisk * 0.28);
      smoothBarTwitch += (targetBarTwitch - smoothBarTwitch) * (1 - Math.exp(-16.0 * dtClamped));
      frontSteerPivot.rotation.y = -p.steerAngle * 0.42 + smoothBarTwitch;
      frontWheel.rotation.x = -frontWheelAngle;
      rearWheel.rotation.x = -p.wheelAngle;

      const stuntStand = Math.min(1, smoothWheelieBal * 1.25);
      const riderCounterRoll = -wheelieWobble * (0.28 + wheelieRisk * 0.36);
      const riderPullBack = stuntStand * 0.17 - touchdownRecoil * 0.06;
      const riderRiseY = stuntStand * 0.075 - tuckFactor * 0.085 - touchdownRecoil * 0.055;
      const riderShiftX = -smoothLean * 0.16 - wheelieWobble * (0.085 + wheelieRisk * 0.09);

      riderGroup.position.set(riderShiftX, 0.84 + riderRiseY, 0.24 - tuckFactor * 0.06 + riderPullBack);
      riderGroup.rotation.set(
        -smoothWheeliePitch * 0.66 - tuckFactor * 0.22 - touchdownRecoil * 0.18 + wheelieRisk * 0.12,
        wheelieWobble * 0.08,
        smoothLean * 0.46 + riderCounterRoll,
      );

      const targetPeekSide =
        smoothWheelieBal > 0.34
          ? (Math.abs(p.steerAngle) > 0.08 ? Math.sign(-p.steerAngle) : 1) *
            Math.min(1, (smoothWheelieBal - 0.34) * 2.2) *
            0.075
          : 0;
      smoothRiderYawPeek += (targetPeekSide - smoothRiderYawPeek) * (1 - Math.exp(-7.5 * dtClamped));
      headPivot.position.set(smoothRiderYawPeek, 0.54 + stuntStand * 0.02, -0.34 + stuntStand * 0.03);
      headPivot.rotation.set(
        tuckFactor * 0.24 - smoothWheeliePitch * 0.26 + touchdownRecoil * 0.16,
        -p.steerAngle * 0.32 + wheelieWobble * 0.22 - smoothRiderYawPeek * 1.4,
        -smoothLean * 0.52 - riderCounterRoll * 0.72,
      );

      for (let i = 0; i < armPivots.length; i++) {
        const side = i === 0 ? -1 : 1;
        const reachForward = smoothWheeliePitch * 0.44 - touchdownRecoil * 0.22;
        const barPull = side * smoothBarTwitch * 0.42;
        const elbowFlare = side * (stuntStand * 0.11 + wheelieRisk * 0.16 + touchdownRecoil * 0.18);
        armPivots[i].rotation.set(
          reachForward + barPull,
          side * stuntStand * 0.06,
          elbowFlare,
        );
      }

      for (let i = 0; i < legPivots.length; i++) {
        const side = i === 0 ? -1 : 1;
        const tankClamp = sweetSpotActive ? -side * 0.08 : 0;
        const kickSide = wheelieWobble * side > 0 ? Math.abs(wheelieWobble) : 0;
        const dangerDab =
          smoothWheelieBal > 0.42
            ? Math.max(0, wheelieRisk - 0.18) * 0.65 + kickSide * (0.28 + wheelieRisk * 0.55)
            : 0;
        legPivots[i].rotation.set(
          stuntStand * 0.12 + dangerDab * 0.42 - touchdownRecoil * 0.14,
          0,
          tankClamp + side * dangerDab * 0.68,
        );
      }
    }

    const shadowScale = Math.max(0.68, 1 - Math.max(0, wheeliePivot.rotation.x) * 0.34 - suspOffset * 0.7);
    shadowDisc.scale.set(shadowScale, 1, Math.max(0.55, 1 - Math.max(0, wheeliePivot.rotation.x) * 0.48));
    shadowDisc.position.z = Math.max(0, wheeliePivot.rotation.x) * 0.46;

    const freq = 4.2 + Math.min(8.0, spd * 0.24);
    scarfPhase += dtClamped * freq;
    const amp = 0.06 + Math.min(0.24, spd * 0.0095);
    const steerWhip = p.steerAngle * 0.24 * speedLeanFactor;
    const wheelieTrailPitch = Math.min(0.55, smoothWheeliePitch * 0.52);
    scarfSeg1.rotation.y = Math.sin(scarfPhase) * amp + steerWhip;
    scarfSeg1.rotation.x = 0.18 + tuckFactor * 0.12 + wheelieTrailPitch + Math.cos(scarfPhase * 0.82) * amp * 0.32;
    scarfSeg2.rotation.y = Math.sin(scarfPhase - 1.05) * amp * 1.24 + steerWhip * 0.78;
    scarfSeg2.rotation.x = Math.cos(scarfPhase * 0.86 - 0.9) * amp * 0.42;
    scarfSeg3.rotation.y = Math.sin(scarfPhase - 2.15) * amp * 1.45 + steerWhip * 0.48;
    scarfSeg3.rotation.x = Math.cos(scarfPhase * 0.86 - 1.8) * amp * 0.5;

    const isBraking = p.brakeIntensity > 0.15;
    const dangerPulse = wheelieRisk > 0.25 ? (0.5 + 0.5 * Math.sin(p.elapsed * 22)) * wheelieRisk : 0;
    tailLightMat.emissiveIntensity = isBraking ? 3.2 : 1.05 + dangerPulse * 2.4 + smoothWheelieBal * 0.45;
    brakeBloomMat.opacity = isBraking
      ? 0.52 + p.brakeIntensity * 0.28
      : 0.16 + dangerPulse * 0.52 + smoothWheelieBal * 0.12;
    brakeBloom.scale.setScalar(isBraking ? 1.28 : 0.78 + dangerPulse * 0.58);
    headlightConeMat.opacity = 0.045 + Math.min(0.055, spd * 0.002) + smoothWheelieBal * 0.035;

    const boostActive = p.boostTimer > 0;
    const speedNorm = Math.min(1, spd / 28);
    const wheelieGlowBoost = smoothWheelieBal > 0.35 ? 0.65 + smoothWheelieBal * 0.75 : 0;
    rimGlowMat.emissiveIntensity =
      1.15 + speedNorm * 0.85 + flowTier * 0.28 + (boostActive ? 0.95 : 0) + wheelieGlowBoost;

    const showFlame = boostActive || smoothWheeliePitch > 0.08 || speedNorm > 0.08 || flowTier >= 1;
    leftFlame.visible = showFlame;
    rightFlame.visible = showFlame;
    leftInnerFlame.visible = showFlame;
    rightInnerFlame.visible = showFlame;
    const showRings = boostActive || smoothWheeliePitch > 0.10 || speedNorm > 0.42 || flowTier >= 2;
    leftExRing.visible = showRings;
    rightExRing.visible = showRings;
    nitroMat.uniforms.uTime.value = p.elapsed;
    nitroCoreMat.uniforms.uTime.value = p.elapsed * 1.18;
    exhaustRingMat.uniforms.uTime.value = p.elapsed;
    if (showFlame) {
      const flicker = 0.88 + Math.sin(p.elapsed * 42) * 0.14 + Math.cos(p.elapsed * 27) * 0.07;
      const len =
        (boostActive
          ? 2.05
          : smoothWheeliePitch > 0.08
            ? 1.28 + smoothWheelieBal * 0.68
            : 0.42 + speedNorm * 0.78 + flowTier * 0.16) * flicker;
      const width = boostActive ? 1.38 : 0.86 + speedNorm * 0.24 + smoothWheelieBal * 0.34 + flowTier * 0.08;
      leftFlame.scale.set(width, width, len);
      rightFlame.scale.set(width, width, len);
      leftInnerFlame.scale.set(width * 0.96, width * 0.96, len * 0.92);
      rightInnerFlame.scale.set(width * 0.96, width * 0.96, len * 0.92);
      const intensity = boostActive
        ? 1.72
        : Math.min(1.52, 0.55 + speedNorm * 0.55 + smoothWheelieBal * 0.52 + flowTier * 0.16);
      nitroMat.uniforms.uIntensity.value = intensity;
      nitroCoreMat.uniforms.uIntensity.value = intensity * 0.92;
    } else {
      nitroMat.uniforms.uIntensity.value = 0;
      nitroCoreMat.uniforms.uIntensity.value = 0;
    }
    if (showRings) {
      const ringPhase = (p.elapsed * (boostActive ? 9.4 : 6.6 + smoothWheelieBal * 2.4)) % 1;
      const ringZ = 0.44 + ringPhase * (boostActive ? 1.05 : 0.62 + smoothWheelieBal * 0.28);
      const ringScale = 0.70 + ringPhase * (boostActive ? 1.32 : 0.82 + smoothWheelieBal * 0.34);
      leftExRing.position.z = ringZ;
      rightExRing.position.z = ringZ;
      leftExRing.scale.setScalar(ringScale);
      rightExRing.scale.setScalar(ringScale);
      exhaustRingMat.uniforms.uOpacity.value =
        (1 - ringPhase) * (1 - ringPhase * 0.45) * (boostActive ? 0.95 : 0.62 + smoothWheelieBal * 0.28);
    } else {
      exhaustRingMat.uniforms.uOpacity.value = 0;
    }
  };

  const dispose = (): void => {
    for (let i = 0; i < disposables.length; i += 1) {
      disposables[i].dispose();
    }
  };

  return {
    root,
    tailMountAnchor,
    applyCustomization,
    setVisible,
    update,
    dispose,
  };
}
