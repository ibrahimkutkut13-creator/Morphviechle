import * as THREE from 'three';
import type { CargoTypeId, CourierVehicleId } from '../game/deliveryMode';
import type { VehiclePosterSpec } from '../game/courierGarage';
import {
  sampleThrowTrajectoryPoints,
  type ThrowAimEvaluation,
} from '../game/deliveryThrowSystem';

// ---------------------------------------------------------------------------
// Skyline Courier — Stylized Courier Aero-Pod Parcel Rig, Per-Vehicle Flush
// Mounts, 3D Parabolic Throw Aim Arc + Flying Thrown Parcel & Porch Drops.
// Zero per-frame allocations inside `update*()` methods; complete GPU disposal.
// ---------------------------------------------------------------------------

const CARGO_ACCENT_HEX: Record<CargoTypeId, number> = {
  standard: 0x2299dd,
  fragile: 0xf0643c,
  thermal: 0xf59e0b,
  heavy: 0x16a374,
  sovereign: 0xfacc15,
};

interface ParcelMountProfile {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly offsetZ: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly scaleZ: number;
  readonly tiltX: number;
  readonly variant: 'tail-wing' | 'deck-flush' | 'backpack' | 'gimbal-claw' | 'belly-pod' | 'satchel';
}

/**
 * Calibrated flush mount coordinates per vehicle geometry so the Courier Aero-Pod
 * integrates naturally into each craft instead of floating awkwardly.
 */
const PARCEL_MOUNT_PROFILES: Record<CourierVehicleId, ParcelMountProfile> = {
  // Roof rack mount sitting cleanly above the Hypercar roofline (y≈1.15) so it is unmistakable from chase cam
  car: {
    offsetX: 0,
    offsetY: 1.42,
    offsetZ: 0.28,
    scaleX: 1.12,
    scaleY: 0.88,
    scaleZ: 1.18,
    tiltX: 0.04,
    variant: 'deck-flush',
  },
  // Sleek low-profile MotoGP tail-cowl Aero-Pod (snapped flush to motorcycle tailMountAnchor!)
  motorcycle: {
    offsetX: 0,
    offsetY: 0.93,
    offsetZ: 0.9,
    scaleX: 0.64,
    scaleY: 0.42,
    scaleZ: 0.72,
    tiltX: -0.11,
    variant: 'tail-wing',
  },
  // Rugged rear roll-cage cargo rack mount on Classic Rally Car
  rally: {
    offsetX: 0,
    offsetY: 0.94,
    offsetZ: 1.02,
    scaleX: 0.84,
    scaleY: 0.62,
    scaleZ: 0.84,
    tiltX: 0.08,
    variant: 'deck-flush',
  },
  // Ergonomic compact vertical courier backpack worn cleanly on the Hoverboard Nomad's back
  hoverboard: {
    offsetX: 0,
    offsetY: 1.14,
    offsetZ: 0.2,
    scaleX: 0.56,
    scaleY: 0.78,
    scaleZ: 0.42,
    tiltX: 0.16,
    variant: 'backpack',
  },
  // Recessed underside carbon gimbal claw cradle snug beneath the Drone fuselage
  drone: {
    offsetX: 0,
    offsetY: -0.34,
    offsetZ: 0.04,
    scaleX: 0.7,
    scaleY: 0.58,
    scaleZ: 0.72,
    tiltX: 0,
    variant: 'gimbal-claw',
  },
  // Streamlined belly courier pod tucked cleanly beneath Classic Prop Plane fuselage
  'classic-plane': {
    offsetX: 0,
    offsetY: -0.44,
    offsetZ: 0.08,
    scaleX: 0.66,
    scaleY: 0.52,
    scaleZ: 0.96,
    tiltX: 0.02,
    variant: 'belly-pod',
  },
  // Streamlined aerodynamic belly drop-pod tucked beneath the Sci-Fi Sky Jet fuselage
  plane: {
    offsetX: 0,
    offsetY: -0.38,
    offsetZ: 0.14,
    scaleX: 0.68,
    scaleY: 0.54,
    scaleZ: 1.05,
    tiltX: 0.02,
    variant: 'belly-pod',
  },
  // Hydrodynamic recessed belly cargo bay flush under the Aqua Hydro-Sub hull
  watercraft: {
    offsetX: 0,
    offsetY: -0.36,
    offsetZ: 0.1,
    scaleX: 0.68,
    scaleY: 0.48,
    scaleZ: 0.94,
    tiltX: 0.02,
    variant: 'belly-pod',
  },
  // Lightweight silk-strapped courier satchel nestled neatly beneath the Spirit Bird sternum
  bird: {
    offsetX: 0,
    offsetY: -0.32,
    offsetZ: 0.08,
    scaleX: 0.54,
    scaleY: 0.48,
    scaleZ: 0.62,
    tiltX: 0.04,
    variant: 'satchel',
  },
};

const posterTexCache = new Map<string, THREE.CanvasTexture>();

export function getOrCreatePosterTexture(poster: VehiclePosterSpec): THREE.CanvasTexture | null {
  if (poster.id === 'none' || typeof document === 'undefined') return null;
  const cacheKey = `${poster.id}:${poster.style ?? 'banner'}`;
  const cached = posterTexCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const style = poster.style ?? 'banner';
  const label = poster.badgeText || poster.name.toUpperCase();

  ctx.fillStyle = poster.bgHex;
  ctx.fillRect(0, 0, 256, 128);

  if (style === 'number-plate') {
    // Motorsport / Rally / MotoGP racing number shield with checkered side column
    ctx.fillStyle = poster.accentHex;
    ctx.fillRect(0, 0, 256, 22);
    ctx.fillRect(0, 106, 256, 22);
    // Checkered racing edge on right
    for (let r = 0; r < 6; r += 1) {
      for (let c = 0; c < 2; c += 1) {
        if ((r + c) % 2 === 0) {
          ctx.fillStyle = poster.inkHex;
          ctx.fillRect(216 + c * 16, 24 + r * 13.5, 16, 13.5);
        }
      }
    }
    ctx.strokeStyle = poster.accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 246, 118);

    ctx.fillStyle = poster.inkHex;
    ctx.font = '900 54px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 112, 66);
    ctx.textAlign = 'start';
  } else if (style === 'gt-livery') {
    // Sleek angled twin GT stripes & racing sponsor emblem
    ctx.fillStyle = poster.accentHex;
    ctx.beginPath();
    ctx.moveTo(0, 104);
    ctx.lineTo(156, 0);
    ctx.lineTo(190, 0);
    ctx.lineTo(34, 128);
    ctx.lineTo(0, 128);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(46, 128);
    ctx.lineTo(202, 0);
    ctx.lineTo(216, 0);
    ctx.lineTo(60, 128);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = poster.accentHex;
    ctx.lineWidth = 5;
    ctx.strokeRect(6, 6, 244, 116);

    ctx.fillStyle = poster.inkHex;
    ctx.font = 'italic 900 34px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 238, 60);
    ctx.fillStyle = poster.accentHex;
    ctx.font = '800 13px system-ui, -apple-system, sans-serif';
    ctx.fillText('SKYLINE GT', 238, 92);
    ctx.textAlign = 'start';
  } else if (style === 'deck-art') {
    // Bold full-bleed skateboard / snowboard deck graphic (rising sun + layered waves!)
    ctx.fillStyle = poster.accentHex;
    ctx.beginPath();
    ctx.arc(128, 52, 42, 0, Math.PI * 2);
    ctx.fill();

    // Sunburst rays
    ctx.save();
    ctx.strokeStyle = poster.accentHex;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 5;
    for (let r = 0; r < 10; r += 1) {
      const ang = (r / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(ang) * 46, 52 + Math.sin(ang) * 46);
      ctx.lineTo(128 + Math.cos(ang) * 126, 52 + Math.sin(ang) * 126);
      ctx.stroke();
    }
    ctx.restore();

    // Stylized surf wave / mountain horizon silhouettes
    ctx.fillStyle = poster.bgHex;
    ctx.beginPath();
    ctx.moveTo(0, 96);
    ctx.quadraticCurveTo(64, 58, 128, 86);
    ctx.quadraticCurveTo(192, 112, 256, 72);
    ctx.lineTo(256, 128);
    ctx.lineTo(0, 128);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = poster.inkHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 240, 112);

    ctx.fillStyle = poster.inkHex;
    ctx.font = '900 30px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 98);
    ctx.textAlign = 'start';
  } else if (style === 'stencil') {
    // Technical UAV industrial stencil with hazard stripes & barcode ticks
    ctx.fillStyle = poster.accentHex;
    for (let x = -16; x < 272; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 12, 0);
      ctx.lineTo(x - 4, 20);
      ctx.lineTo(x - 16, 20);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = poster.accentHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 26, 236, 92);

    // Barcode strip
    ctx.fillStyle = poster.inkHex;
    const widths = [3, 6, 2, 5, 3, 2, 7, 3, 4, 2, 6];
    let bx = 24;
    for (let i = 0; i < widths.length; i += 1) {
      ctx.fillRect(bx, 90, widths[i], 18);
      bx += widths[i] + 4;
    }

    ctx.fillStyle = poster.inkHex;
    ctx.font = '900 34px ui-monospace, SFMono-Regular, monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 24, 58);
    ctx.fillStyle = poster.accentHex;
    ctx.font = '700 13px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText('AUTO-CARGO UNIT', 112, 99);
  } else if (style === 'roundel') {
    // Classic aviation concentric wing roundel + winged horizontal bar flashes
    ctx.fillStyle = poster.accentHex;
    ctx.fillRect(14, 52, 228, 24);
    ctx.fillStyle = poster.inkHex;
    ctx.fillRect(14, 59, 228, 10);

    // Concentric roundel rings centered at (128, 64)
    ctx.fillStyle = poster.inkHex;
    ctx.beginPath();
    ctx.arc(128, 64, 48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = poster.accentHex;
    ctx.beginPath();
    ctx.arc(128, 64, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = poster.bgHex;
    ctx.beginPath();
    ctx.arc(128, 64, 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = poster.inkHex;
    ctx.font = '900 16px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 65);
    ctx.textAlign = 'start';
  } else if (style === 'squadron') {
    // Sci-Fi Jet swept interceptor chevron markings
    ctx.fillStyle = poster.accentHex;
    for (let c = 0; c < 3; c += 1) {
      const ox = 22 + c * 28;
      ctx.beginPath();
      ctx.moveTo(ox, 20);
      ctx.lineTo(ox + 16, 20);
      ctx.lineTo(ox + 38, 64);
      ctx.lineTo(ox + 16, 108);
      ctx.lineTo(ox, 108);
      ctx.lineTo(ox + 22, 64);
      ctx.closePath();
      ctx.globalAlpha = c === 2 ? 1 : 0.45 + c * 0.2;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = poster.accentHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 244, 116);

    ctx.fillStyle = poster.inkHex;
    ctx.font = '900 30px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 238, 56);
    ctx.fillStyle = poster.accentHex;
    ctx.font = '700 12px ui-monospace, monospace';
    ctx.fillText('AERO SQUADRON', 238, 86);
    ctx.textAlign = 'start';
  } else if (style === 'nautical') {
    // Maritime waterline draft stripes + 4-point compass rose emblem
    ctx.fillStyle = poster.accentHex;
    ctx.fillRect(0, 96, 256, 12);
    ctx.globalAlpha = 0.4;
    ctx.fillRect(0, 112, 256, 8);
    ctx.globalAlpha = 1;

    // Compass rose on left
    ctx.save();
    ctx.translate(54, 52);
    ctx.strokeStyle = poster.accentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = poster.inkHex;
    for (let p = 0; p < 4; p += 1) {
      ctx.rotate(Math.PI * 0.5);
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(6, -6);
      ctx.lineTo(0, 0);
      ctx.lineTo(-6, -6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = poster.inkHex;
    ctx.font = '900 30px system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 98, 48);
    ctx.fillStyle = poster.accentHex;
    ctx.font = '700 13px system-ui, -apple-system, sans-serif';
    ctx.fillText('HYDRO FLEET', 100, 76);
  } else if (style === 'talisman') {
    // Sacred Japanese Washi talisman & origami diamond crane seal
    ctx.strokeStyle = poster.accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 112);
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 224, 96);

    // Origami diamond crest
    ctx.fillStyle = poster.accentHex;
    ctx.beginPath();
    ctx.moveTo(56, 28);
    ctx.lineTo(86, 64);
    ctx.lineTo(56, 100);
    ctx.lineTo(26, 64);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = poster.bgHex;
    ctx.beginPath();
    ctx.moveTo(56, 42);
    ctx.lineTo(74, 64);
    ctx.lineTo(56, 70);
    ctx.lineTo(38, 64);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = poster.inkHex;
    ctx.font = '900 32px Georgia, serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 102, 54);
    ctx.fillStyle = poster.accentHex;
    ctx.font = '700 13px Georgia, serif';
    ctx.fillText('SPIRIT SEAL', 104, 84);
  } else {
    // Legacy courier banner fallback
    ctx.fillStyle = poster.accentHex;
    ctx.beginPath();
    ctx.moveTo(0, 96);
    ctx.lineTo(256, 20);
    ctx.lineTo(256, 52);
    ctx.lineTo(0, 128);
    ctx.closePath();
    ctx.globalAlpha = 0.28;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = poster.accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 112);

    ctx.fillStyle = poster.accentHex;
    ctx.beginPath();
    ctx.arc(46, 64, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = poster.bgHex;
    ctx.beginPath();
    ctx.moveTo(46, 48);
    ctx.lineTo(58, 66);
    ctx.lineTo(46, 61);
    ctx.lineTo(34, 66);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = poster.inkHex;
    ctx.font = '900 32px system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 80, 56);

    ctx.fillStyle = poster.accentHex;
    ctx.font = '700 14px system-ui, -apple-system, sans-serif';
    ctx.fillText('SKYLINE COURIER', 82, 88);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  posterTexCache.set(cacheKey, tex);
  return tex;
}

function createAeroPodBadgeTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#182636';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 56);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText('SKYLINE', 14, 28);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.fillText('AERO COURIER', 14, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a sleek beveled Courier Aero-Pod geometry (contoured hard-shell courier case,
 * NOT a flat boxy cardboard cube!).
 */
function createAeroPodShellGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // Contoured side-profile: tapered aerodynamic nose (+X -> -Z) and clean flat rear latch
  s.moveTo(0.28, -0.14);
  s.quadraticCurveTo(0.32, 0.04, 0.16, 0.15);
  s.lineTo(-0.22, 0.16);
  s.quadraticCurveTo(-0.29, 0.13, -0.29, 0.02);
  s.lineTo(-0.26, -0.14);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.44,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.035,
    bevelThickness: 0.035,
    curveSegments: 12,
  });
  geo.translate(0, 0, -0.22);
  geo.rotateY(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

interface AeroPodGeometries {
  shellGeo: THREE.BufferGeometry;
  lidGeo: THREE.BoxGeometry;
  strapGeo: THREE.BoxGeometry;
  glowStripGeo: THREE.BoxGeometry;
  latchGeo: THREE.BoxGeometry;
  badgeGeo: THREE.PlaneGeometry;
}

interface AeroPodMaterials {
  shellMat: THREE.MeshPhysicalMaterial;
  carbonMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  metalMat: THREE.MeshStandardMaterial;
  badgeMat: THREE.MeshStandardMaterial;
}

function buildCourierAeroPodMesh(
  geos: AeroPodGeometries,
  mats: AeroPodMaterials,
  overrideAccentMat?: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  const accent = overrideAccentMat ?? mats.accentMat;

  const shell = new THREE.Mesh(geos.shellGeo, mats.shellMat);
  shell.castShadow = true;
  shell.receiveShadow = true;
  g.add(shell);

  // Dark carbon top hatch cover
  const lid = new THREE.Mesh(geos.lidGeo, mats.carbonMat);
  lid.position.set(0, 0.175, 0.03);
  g.add(lid);

  // Twin taut reinforced courier harness straps
  const strapL = new THREE.Mesh(geos.strapGeo, mats.carbonMat);
  strapL.position.set(-0.15, 0.015, 0.0);
  g.add(strapL);
  const strapR = new THREE.Mesh(geos.strapGeo, mats.carbonMat);
  strapR.position.set(0.15, 0.015, 0.0);
  g.add(strapR);

  // Glowing cargo-type telemetry light strip wrapping top/rear edge
  const stripTop = new THREE.Mesh(geos.glowStripGeo, accent);
  stripTop.position.set(0, 0.196, 0.03);
  g.add(stripTop);

  const stripRear = new THREE.Mesh(geos.glowStripGeo, accent);
  stripRear.scale.set(0.84, 1.1, 0.45);
  stripRear.position.set(0, 0.04, 0.305);
  g.add(stripRear);

  // Brushed aluminum compression latches
  const latchL = new THREE.Mesh(geos.latchGeo, mats.metalMat);
  latchL.position.set(-0.15, 0.05, 0.295);
  g.add(latchL);
  const latchR = new THREE.Mesh(geos.latchGeo, mats.metalMat);
  latchR.position.set(0.15, 0.05, 0.295);
  g.add(latchR);

  // Express courier badge plate on top lid
  const badge = new THREE.Mesh(geos.badgeGeo, mats.badgeMat);
  badge.rotation.x = -Math.PI * 0.5;
  badge.position.set(0, 0.198, -0.02);
  g.add(badge);

  return g;
}

interface DroppedParcelInstance {
  mesh: THREE.Group;
  baseY: number;
  age: number;
}

export interface DeliveryParcelHandle {
  readonly vehicleParcelRoot: THREE.Group;
  readonly droppedRoot: THREE.Group;
  readonly throwEffectsRoot: THREE.Group;
  configureForVehicle: (vehicleId: CourierVehicleId, cargoType?: CargoTypeId) => void;
  setVisible: (visible: boolean) => void;
  updateVehicleParcel: (
    elapsed: number,
    worldX: number,
    worldY: number,
    worldZ: number,
    yaw: number,
    pitch: number,
    roll: number,
    conditionPct: number,
    overrideAnchor?: THREE.Object3D | null,
  ) => void;
  updateThrowAimArc: (
    aim: ThrowAimEvaluation | null,
    elapsed: number,
    visible: boolean,
  ) => void;
  updateThrownParcel: (
    active: boolean,
    x: number,
    y: number,
    z: number,
    spinAngle: number,
    cargoType: CargoTypeId,
  ) => void;
  spawnDroppedParcel: (worldX: number, worldY: number, worldZ: number, cargoType: CargoTypeId) => void;
  clearDroppedParcels: () => void;
  updateDroppedParcels: (dt: number) => void;
  dispose: () => void;
}

const ARC_BEAD_COUNT = 19;
const _tmpAnchorPos = new THREE.Vector3();
const _tmpAnchorQuat = new THREE.Quaternion();
const _tmpDummy = new THREE.Object3D();

export function createDeliveryParcelSystem(): DeliveryParcelHandle {
  const vehicleParcelRoot = new THREE.Group();
  vehicleParcelRoot.name = 'courierVehicleParcelRoot';
  vehicleParcelRoot.visible = false;

  const parcelPivot = new THREE.Group();
  vehicleParcelRoot.add(parcelPivot);

  const droppedRoot = new THREE.Group();
  droppedRoot.name = 'courierDroppedParcelsRoot';

  const throwEffectsRoot = new THREE.Group();
  throwEffectsRoot.name = 'courierThrowEffectsRoot';

  const geos: AeroPodGeometries = {
    shellGeo: createAeroPodShellGeometry(),
    lidGeo: new THREE.BoxGeometry(0.42, 0.04, 0.48),
    strapGeo: new THREE.BoxGeometry(0.055, 0.34, 0.56),
    glowStripGeo: new THREE.BoxGeometry(0.38, 0.022, 0.055),
    latchGeo: new THREE.BoxGeometry(0.06, 0.09, 0.03),
    badgeGeo: new THREE.PlaneGeometry(0.24, 0.12),
  };

  const badgeTex = createAeroPodBadgeTexture();

  const mats: AeroPodMaterials = {
    shellMat: new THREE.MeshPhysicalMaterial({
      color: 0xd99e56,
      roughness: 0.62,
      metalness: 0.04,
      clearcoat: 0.15,
      clearcoatRoughness: 0.35,
    }),
    carbonMat: new THREE.MeshStandardMaterial({
      color: 0x1b2636,
      roughness: 0.42,
      metalness: 0.55,
    }),
    accentMat: new THREE.MeshStandardMaterial({
      color: CARGO_ACCENT_HEX.standard,
      emissive: CARGO_ACCENT_HEX.standard,
      emissiveIntensity: 1.25,
      roughness: 0.2,
      metalness: 0.15,
    }),
    metalMat: new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.22,
      metalness: 0.86,
    }),
    badgeMat: new THREE.MeshStandardMaterial({
      map: badgeTex,
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.1,
    }),
  };

  const mainParcel = buildCourierAeroPodMesh(geos, mats);
  parcelPivot.add(mainParcel);

  // --- Vehicle-Specific Attachment Hardware (zero floating boxes!) ---
  // 1. Motorcycle Twin Gull-Wing Tail Aero Flaps
  const tailWingGroup = new THREE.Group();
  const tailWingGeo = new THREE.BoxGeometry(0.18, 0.032, 0.42);
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(tailWingGeo, mats.carbonMat);
    fin.position.set(side * 0.31, 0.04, 0.04);
    fin.rotation.z = side * 0.38;
    fin.rotation.y = side * -0.14;
    tailWingGroup.add(fin);
  }
  parcelPivot.add(tailWingGroup);

  // 2. Drone Underside Gimbal Claw Arms
  const clawGroup = new THREE.Group();
  const clawArmGeo = new THREE.BoxGeometry(0.055, 0.28, 0.16);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(clawArmGeo, mats.carbonMat);
    arm.position.set(side * 0.25, 0.18, 0);
    arm.rotation.z = side * 0.22;
    clawGroup.add(arm);
  }
  parcelPivot.add(clawGroup);

  // 3. Hoverboard Backpack Shoulder Straps
  const backpackStrapGroup = new THREE.Group();
  const bpStrapGeo = new THREE.TorusGeometry(0.17, 0.025, 6, 14, Math.PI * 1.1);
  for (const side of [-1, 1]) {
    const st = new THREE.Mesh(bpStrapGeo, mats.carbonMat);
    st.rotation.y = Math.PI * 0.5;
    st.position.set(side * 0.16, 0.02, -0.2);
    backpackStrapGroup.add(st);
  }
  parcelPivot.add(backpackStrapGroup);

  // --- 3D Stylized Parabolic Throw Aim Arc + Locking Reticle + Comet-Trail Flying Parcel ---
  const arcBeadGeo = new THREE.OctahedronGeometry(0.24, 0);
  arcBeadGeo.scale(0.68, 0.68, 1.85);
  const arcBeadMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const arcBeads = new THREE.InstancedMesh(arcBeadGeo, arcBeadMat, ARC_BEAD_COUNT);
  arcBeads.frustumCulled = false;
  arcBeads.visible = false;
  throwEffectsRoot.add(arcBeads);

  // Continuous translucent glowing guide curve linking all trajectory points
  const arcLinePositions = new Float32Array(ARC_BEAD_COUNT * 3);
  const arcLineGeo = new THREE.BufferGeometry();
  arcLineGeo.setAttribute('position', new THREE.BufferAttribute(arcLinePositions, 3));
  const arcLineMat = new THREE.LineBasicMaterial({
    color: 0x6ee7b7,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const arcLine = new THREE.Line(arcLineGeo, arcLineMat);
  arcLine.frustumCulled = false;
  arcLine.visible = false;
  throwEffectsRoot.add(arcLine);

  const reticleOuterGeo = new THREE.RingGeometry(2.1, 2.55, 32);
  reticleOuterGeo.rotateX(-Math.PI * 0.5);
  const reticleInnerGeo = new THREE.RingGeometry(0.55, 0.85, 24);
  reticleInnerGeo.rotateX(-Math.PI * 0.5);
  const reticleMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const reticleBracketGeo = new THREE.BoxGeometry(0.75, 0.08, 0.16);
  const reticleBracketMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const throwReticleGroup = new THREE.Group();
  throwReticleGroup.visible = false;
  throwReticleGroup.add(new THREE.Mesh(reticleOuterGeo, reticleMat));
  throwReticleGroup.add(new THREE.Mesh(reticleInnerGeo, reticleMat));

  // 4 animated corner target-lock chevrons that snap inward when Aim Locks!
  const reticleCorners: THREE.Group[] = [];
  for (let c = 0; c < 4; c += 1) {
    const cg = new THREE.Group();
    const angle = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
    cg.rotation.y = angle;
    const armA = new THREE.Mesh(reticleBracketGeo, reticleBracketMat);
    armA.position.set(0, 0.05, 0);
    const armB = new THREE.Mesh(reticleBracketGeo, reticleBracketMat);
    armB.rotation.y = Math.PI * 0.5;
    armB.position.set(0.32, 0.05, 0.32);
    cg.add(armA, armB);
    throwReticleGroup.add(cg);
    reticleCorners.push(cg);
  }
  throwEffectsRoot.add(throwReticleGroup);

  // Flying thrown parcel unit + twin spinning glowing halos + 16-segment comet ribbon tail!
  const thrownParcelAccentMat = mats.accentMat.clone();
  const thrownParcelGroup = buildCourierAeroPodMesh(geos, mats, thrownParcelAccentMat);
  thrownParcelGroup.scale.setScalar(1.24);
  thrownParcelGroup.visible = false;

  const throwHaloGeo = new THREE.RingGeometry(0.42, 0.58, 22);
  const throwHaloMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const throwHalo = new THREE.Mesh(throwHaloGeo, throwHaloMat);
  const throwHaloB = new THREE.Mesh(throwHaloGeo, throwHaloMat);
  throwHaloB.rotation.x = Math.PI * 0.5;
  throwHaloB.scale.setScalar(1.2);
  thrownParcelGroup.add(throwHalo, throwHaloB);
  throwEffectsRoot.add(thrownParcelGroup);

  // 16-segment additive comet ribbon trail following the thrown parcel in flight
  const COMET_SEGS = 16;
  const cometPosArr = new Float32Array(COMET_SEGS * 2 * 3);
  const cometIdx: number[] = [];
  for (let i = 0; i < COMET_SEGS - 1; i += 1) {
    const a = i * 2;
    cometIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const cometGeo = new THREE.BufferGeometry();
  cometGeo.setAttribute('position', new THREE.BufferAttribute(cometPosArr, 3));
  cometGeo.setIndex(cometIdx);
  const cometMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cometMesh = new THREE.Mesh(cometGeo, cometMat);
  cometMesh.frustumCulled = false;
  cometMesh.visible = false;
  throwEffectsRoot.add(cometMesh);
  const cometHistX = new Float32Array(COMET_SEGS);
  const cometHistY = new Float32Array(COMET_SEGS);
  const cometHistZ = new Float32Array(COMET_SEGS);
  let cometInitialized = false;

  let activeVehicle: CourierVehicleId = 'car';
  let vehiclePodVisible = false;
  let throwParcelInFlight = false;
  const dropped: DroppedParcelInstance[] = [];

  const configureForVehicle = (
    vehicleId: CourierVehicleId,
    cargoType: CargoTypeId = 'standard',
  ): void => {
    activeVehicle = vehicleId;
    const p = PARCEL_MOUNT_PROFILES[vehicleId] ?? PARCEL_MOUNT_PROFILES.car;
    parcelPivot.position.set(p.offsetX, p.offsetY, p.offsetZ);
    parcelPivot.scale.set(p.scaleX, p.scaleY, p.scaleZ);
    parcelPivot.rotation.set(p.tiltX, 0, 0);

    tailWingGroup.visible = p.variant === 'tail-wing';
    clawGroup.visible = p.variant === 'gimbal-claw' || p.variant === 'satchel';
    backpackStrapGroup.visible = p.variant === 'backpack';

    const hex = CARGO_ACCENT_HEX[cargoType] ?? CARGO_ACCENT_HEX.standard;
    mats.accentMat.color.setHex(hex);
    mats.accentMat.emissive.setHex(hex);
  };

  const setVisible = (visible: boolean): void => {
    vehiclePodVisible = visible;
    vehicleParcelRoot.visible = visible && !throwParcelInFlight;
  };

  const updateVehicleParcel = (
    elapsed: number,
    worldX: number,
    worldY: number,
    worldZ: number,
    yaw: number,
    pitch: number,
    roll: number,
    conditionPct: number,
    overrideAnchor?: THREE.Object3D | null,
  ): void => {
    vehicleParcelRoot.visible = vehiclePodVisible && !throwParcelInFlight;
    if (!vehicleParcelRoot.visible) return;

    if (overrideAnchor) {
      // Exact world-matrix lock onto vehicle tail anchor (tracks lean AND wheelie pivot with zero drift!)
      overrideAnchor.updateWorldMatrix(true, false);
      overrideAnchor.getWorldPosition(_tmpAnchorPos);
      overrideAnchor.getWorldQuaternion(_tmpAnchorQuat);
      vehicleParcelRoot.position.copy(_tmpAnchorPos);
      vehicleParcelRoot.quaternion.copy(_tmpAnchorQuat);
      // Offset already baked into the anchor — sit flush on pad (+0.11m up)
      parcelPivot.position.set(0, 0.11, 0);
      parcelPivot.rotation.set(0, 0, 0);
    } else {
      const p = PARCEL_MOUNT_PROFILES[activeVehicle] ?? PARCEL_MOUNT_PROFILES.car;
      parcelPivot.position.set(p.offsetX, p.offsetY, p.offsetZ);
      parcelPivot.rotation.set(p.tiltX, 0, 0);
      vehicleParcelRoot.position.set(worldX, worldY, worldZ);
      vehicleParcelRoot.rotation.order = 'YXZ';
      vehicleParcelRoot.rotation.set(pitch, yaw, roll);
    }

    // Subtle aerial airflow sway or damaged rattle
    const isAir =
      activeVehicle === 'drone' ||
      activeVehicle === 'classic-plane' ||
      activeVehicle === 'plane' ||
      activeVehicle === 'watercraft' ||
      activeVehicle === 'bird';
    const sway = isAir ? Math.sin(elapsed * 4.2) * 0.045 : 0;
    const wornJitter = conditionPct < 45 ? Math.sin(elapsed * 16) * 0.02 : 0;
    mainParcel.rotation.z = sway + wornJitter;
  };

  const updateThrowAimArc = (
    aim: ThrowAimEvaluation | null,
    elapsed: number,
    visible: boolean,
  ): void => {
    if (!visible || !aim || !aim.inRange) {
      arcBeads.visible = false;
      arcLine.visible = false;
      throwReticleGroup.visible = false;
      return;
    }

    const pts = sampleThrowTrajectoryPoints(aim, ARC_BEAD_COUNT - 1);
    const colorHex = aim.locked ? 0x10b981 : 0xf59e0b;
    const lineHex = aim.locked ? 0x6ee7b7 : 0xfde68a;
    arcBeadMat.color.setHex(colorHex);
    arcLineMat.color.setHex(lineHex);
    reticleMat.color.setHex(colorHex);
    reticleBracketMat.color.setHex(aim.locked ? 0xffffff : 0xfef08a);

    // Animated marching pulse along the tangent-aligned glowing diamond chevrons!
    const phase = (elapsed * 3.8) % 1;
    for (let i = 0; i < ARC_BEAD_COUNT; i += 1) {
      const pt = pts[Math.min(i, pts.length - 1)];
      const nextPt = pts[Math.min(i + 1, pts.length - 1)];
      const prevPt = pts[Math.max(0, i - 1)];

      arcLinePositions[i * 3] = pt.x;
      arcLinePositions[i * 3 + 1] = pt.y;
      arcLinePositions[i * 3 + 2] = pt.z;

      const norm = i / (ARC_BEAD_COUNT - 1);
      const wave = 0.72 + 0.56 * Math.max(0, Math.sin((norm - phase) * Math.PI * 4));
      const taper = 0.58 + Math.sin(norm * Math.PI) * 0.65;
      _tmpDummy.position.set(pt.x, pt.y, pt.z);
      _tmpDummy.lookAt(
        i < ARC_BEAD_COUNT - 1 ? nextPt.x : pt.x + (pt.x - prevPt.x),
        i < ARC_BEAD_COUNT - 1 ? nextPt.y : pt.y + (pt.y - prevPt.y),
        i < ARC_BEAD_COUNT - 1 ? nextPt.z : pt.z + (pt.z - prevPt.z),
      );
      _tmpDummy.scale.setScalar(wave * taper);
      _tmpDummy.updateMatrix();
      arcBeads.setMatrixAt(i, _tmpDummy.matrix);
    }
    arcBeads.instanceMatrix.needsUpdate = true;
    arcBeads.visible = true;
    (arcLineGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    arcLine.visible = true;

    throwReticleGroup.position.set(aim.targetX, aim.targetY + 0.09, aim.targetZ);
    const pulse = 1 + Math.sin(elapsed * 7.2) * 0.08;
    throwReticleGroup.scale.setScalar(pulse);
    throwReticleGroup.rotation.y = elapsed * (aim.locked ? 2.4 : 1.3);

    // Snap corner brackets tightly inward when Aim is Locked!
    const cornerRad = aim.locked ? 2.18 + Math.sin(elapsed * 10) * 0.1 : 2.85;
    for (let c = 0; c < reticleCorners.length; c += 1) {
      const ang = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
      reticleCorners[c].position.set(Math.cos(ang) * cornerRad, 0, Math.sin(ang) * cornerRad);
    }
    throwReticleGroup.visible = true;
  };

  const updateThrownParcel = (
    active: boolean,
    x: number,
    y: number,
    z: number,
    spinAngle: number,
    cargoType: CargoTypeId,
  ): void => {
    throwParcelInFlight = active;
    thrownParcelGroup.visible = active;
    vehicleParcelRoot.visible = vehiclePodVisible && !active;
    if (!active) {
      cometMesh.visible = false;
      cometInitialized = false;
      return;
    }

    const hex = CARGO_ACCENT_HEX[cargoType] ?? CARGO_ACCENT_HEX.standard;
    thrownParcelAccentMat.color.setHex(hex);
    thrownParcelAccentMat.emissive.setHex(hex);
    throwHaloMat.color.setHex(hex);
    cometMat.color.setHex(hex);

    thrownParcelGroup.position.set(x, y, z);
    thrownParcelGroup.rotation.set(spinAngle * 0.9, spinAngle * 1.15, spinAngle * 0.5);
    throwHalo.rotation.z = -spinAngle * 2.2;
    throwHaloB.rotation.z = spinAngle * 1.8;

    // Update glowing comet ribbon tail behind the flying parcel!
    if (!cometInitialized) {
      for (let i = 0; i < COMET_SEGS; i += 1) {
        cometHistX[i] = x;
        cometHistY[i] = y;
        cometHistZ[i] = z;
      }
      cometInitialized = true;
    } else {
      for (let i = COMET_SEGS - 1; i > 0; i -= 1) {
        cometHistX[i] = cometHistX[i - 1];
        cometHistY[i] = cometHistY[i - 1];
        cometHistZ[i] = cometHistZ[i - 1];
      }
      cometHistX[0] = x;
      cometHistY[0] = y;
      cometHistZ[0] = z;
    }
    for (let i = 0; i < COMET_SEGS; i += 1) {
      const t = i / (COMET_SEGS - 1);
      const halfW = 0.28 * (1 - t);
      const idx = i * 6;
      cometPosArr[idx] = cometHistX[i];
      cometPosArr[idx + 1] = cometHistY[i] + halfW;
      cometPosArr[idx + 2] = cometHistZ[i];
      cometPosArr[idx + 3] = cometHistX[i];
      cometPosArr[idx + 4] = cometHistY[i] - halfW;
      cometPosArr[idx + 5] = cometHistZ[i];
    }
    (cometGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    cometMesh.visible = true;
  };

  const spawnDroppedParcel = (
    worldX: number,
    worldY: number,
    worldZ: number,
    cargoType: CargoTypeId,
  ): void => {
    const dropAccentMat = mats.accentMat.clone();
    const hex = CARGO_ACCENT_HEX[cargoType] ?? CARGO_ACCENT_HEX.standard;
    dropAccentMat.color.setHex(hex);
    dropAccentMat.emissive.setHex(hex);

    const mesh = buildCourierAeroPodMesh(geos, mats, dropAccentMat);
    mesh.scale.setScalar(1.25);
    mesh.position.set(worldX, worldY + 1.6, worldZ);
    mesh.rotation.y = (dropped.length * 1.1) % (Math.PI * 2);
    mesh.userData.dropAccentMat = dropAccentMat;
    droppedRoot.add(mesh);
    dropped.push({ mesh, baseY: worldY + 0.24, age: 0 });
  };

  const clearDroppedParcels = (): void => {
    for (let i = 0; i < dropped.length; i += 1) {
      const m = dropped[i].mesh;
      const mat = m.userData.dropAccentMat as THREE.Material | undefined;
      mat?.dispose();
      droppedRoot.remove(m);
    }
    dropped.length = 0;
  };

  const updateDroppedParcels = (dt: number): void => {
    for (let i = 0; i < dropped.length; i += 1) {
      const item = dropped[i];
      item.age += dt;
      if (item.age < 0.72) {
        const t = item.age / 0.72;
        const bounce = Math.abs(Math.sin(t * Math.PI * 2.2)) * (1 - t) * 1.35;
        item.mesh.position.y = item.baseY + bounce;
        item.mesh.rotation.y += dt * 4.4 * (1 - t);
      } else {
        item.mesh.position.y = item.baseY;
      }
    }
  };

  const dispose = (): void => {
    clearDroppedParcels();
    geos.shellGeo.dispose();
    geos.lidGeo.dispose();
    geos.strapGeo.dispose();
    geos.glowStripGeo.dispose();
    geos.latchGeo.dispose();
    geos.badgeGeo.dispose();
    tailWingGeo.dispose();
    clawArmGeo.dispose();
    bpStrapGeo.dispose();
    arcBeadGeo.dispose();
    arcBeadMat.dispose();
    arcLineGeo.dispose();
    arcLineMat.dispose();
    reticleOuterGeo.dispose();
    reticleInnerGeo.dispose();
    reticleMat.dispose();
    reticleBracketGeo.dispose();
    reticleBracketMat.dispose();
    throwHaloGeo.dispose();
    throwHaloMat.dispose();
    cometGeo.dispose();
    cometMat.dispose();
    thrownParcelAccentMat.dispose();
    mats.shellMat.dispose();
    mats.carbonMat.dispose();
    mats.accentMat.dispose();
    mats.metalMat.dispose();
    mats.badgeMat.dispose();
    badgeTex?.dispose();
  };

  return {
    vehicleParcelRoot,
    droppedRoot,
    throwEffectsRoot,
    configureForVehicle,
    setVisible,
    updateVehicleParcel,
    updateThrowAimArc,
    updateThrownParcel,
    spawnDroppedParcel,
    clearDroppedParcels,
    updateDroppedParcels,
    dispose,
  };
}
