import * as THREE from 'three';
import { createPlasmaAfterburnerMaterial } from '../game/pcGraphics';

// ---------------------------------------------------------------------------
// Fuyukaze / Skyline Courier — Aqua Manta Hydro-Sub Watercraft Rig
// Dedicated Water & Underwater vehicle (surface hydrofoil + deep swimmer):
//   - Hydrodynamic sculpted manta hull (LatheGeometry + beveled coral racing fins)
//   - Panoramic smoked-aqua bubble cockpit canopy + glowing holo-helm console
//   - Articulated twin swept hydrofoil wings (sweep sleeker when submerged!)
//   - Sculpted dorsal shark-fin stabilizer with luminous cyan beacon strip
//   - Twin rear ducted impeller hydro-jets with spinning turbines & aqua plumes
// 100% procedural, Origami Paper Shader compatible, zero per-frame GC, full GPU disposal.
// ---------------------------------------------------------------------------

export interface WatercraftRig {
  readonly root: THREE.Group;
  readonly spinGroup: THREE.Group;
  readonly bodyGroup: THREE.Group;
  readonly leftFoil: THREE.Group;
  readonly rightFoil: THREE.Group;
  readonly leftImpeller: THREE.Group;
  readonly rightImpeller: THREE.Group;
  readonly jetPlumeMat: THREE.ShaderMaterial;
  readonly leftJetPlume: THREE.Mesh;
  readonly rightJetPlume: THREE.Mesh;
  readonly leftWingTip: THREE.Object3D;
  readonly rightWingTip: THREE.Object3D;
  readonly hullMat: THREE.MeshStandardMaterial;
  readonly accentMat: THREE.MeshStandardMaterial;
  readonly energyTrimMat: THREE.MeshStandardMaterial;
  readonly update: (
    dt: number,
    elapsed: number,
    state: {
      speed: number;
      surgeFactor: number;
      swimFactor: number;
      rollRate: number;
      spiralAngle: number;
    },
  ) => void;
  readonly dispose: () => void;
}

export function createWatercraftRig(): WatercraftRig {
  const disposablesGeo: THREE.BufferGeometry[] = [];
  const disposablesMat: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposablesGeo.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposablesMat.push(m);
    return m;
  };

  const root = new THREE.Group();
  const spinGroup = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(spinGroup);
  spinGroup.add(bodyGroup);

  // Materials (high-contrast pearl marine hull + coral hydro-trim + deep ocean carbon)
  const hullMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeefbff, // Crisp pearl sea-foam white hull
      roughness: 0.24,
      metalness: 0.28,
    }),
  );

  const marineTealMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0d7a82, // Deep marine teal lower hull & pods
      roughness: 0.34,
      metalness: 0.42,
    }),
  );

  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff6b35, // Vibrant maritime coral-orange accent stripes & fin tips
      roughness: 0.28,
      metalness: 0.2,
    }),
  );

  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x162432,
      roughness: 0.45,
      metalness: 0.65,
    }),
  );

  const canopyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x14b8a6,
      emissive: 0x064e3b,
      emissiveIntensity: 0.28,
      roughness: 0.06,
      metalness: 0.22,
      transparent: true,
      opacity: 0.74,
      clearcoat: 1.0,
    }),
  );

  const energyTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5efce8,
      emissive: 0x14f1d9,
      emissiveIntensity: 1.8,
      roughness: 0.14,
      metalness: 0.1,
    }),
  );

  // 1. Hydrodynamic Sculpted Teardrop Manta Hull (-Z bow to +Z stern)
  const hullPts = [
    new THREE.Vector2(0.01, -2.28),
    new THREE.Vector2(0.18, -2.05),
    new THREE.Vector2(0.42, -1.48),
    new THREE.Vector2(0.56, -0.74),
    new THREE.Vector2(0.6, 0.05),
    new THREE.Vector2(0.54, 0.85),
    new THREE.Vector2(0.42, 1.52),
    new THREE.Vector2(0.24, 1.92),
    new THREE.Vector2(0.02, 2.04),
  ];
  const mainHullGeo = trackGeo(new THREE.LatheGeometry(hullPts, 20));
  mainHullGeo.rotateX(Math.PI * 0.5);
  mainHullGeo.scale(1.38, 0.62, 1.0);
  mainHullGeo.computeVertexNormals();
  const mainHull = new THREE.Mesh(mainHullGeo, hullMat);
  mainHull.castShadow = true;
  bodyGroup.add(mainHull);

  // Deep marine-teal hydrodynamic lower keel & planing chine
  const keelGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.26, 2.9));
  const keel = new THREE.Mesh(keelGeo, marineTealMat);
  keel.position.set(0, -0.22, 0.05);
  bodyGroup.add(keel);

  // Coral-orange bow racing chevrons & glowing aqua bow headlamp
  const bowStripeGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.09, 1.45));
  for (const side of [-1, 1]) {
    const stripe = new THREE.Mesh(bowStripeGeo, accentMat);
    stripe.position.set(side * 0.42, 0.2, -0.82);
    stripe.rotation.y = side * 0.24;
    bodyGroup.add(stripe);
  }

  const headlampGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.075, 0.14));
  const headlamp = new THREE.Mesh(headlampGeo, energyTrimMat);
  headlamp.position.set(0, 0.06, -2.14);
  bodyGroup.add(headlamp);

  // 2. Panoramic Bubble Cockpit Canopy + Interior Helm Console
  const canopyGeo = trackGeo(new THREE.SphereGeometry(0.54, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.52));
  canopyGeo.scale(0.95, 0.78, 1.85);
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(0, 0.24, -0.32);
  bodyGroup.add(canopy);

  const helmDashGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.1, 0.14));
  const helmDash = new THREE.Mesh(helmDashGeo, energyTrimMat);
  helmDash.position.set(0, 0.34, -0.86);
  bodyGroup.add(helmDash);

  const pilotSeatGeo = trackGeo(new THREE.SphereGeometry(0.19, 10, 10));
  const pilotHelmet = new THREE.Mesh(pilotSeatGeo, accentMat);
  pilotHelmet.position.set(0, 0.44, -0.28);
  bodyGroup.add(pilotHelmet);

  // 3. Sculpted Dorsal Shark-Fin Stabilizer + Glowing Spine Beacon
  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(0.0, 0.0);
  dorsalShape.lineTo(1.22, 0.0);
  dorsalShape.lineTo(1.48, 0.74);
  dorsalShape.quadraticCurveTo(0.96, 0.86, 0.42, 0.48);
  dorsalShape.closePath();
  const dorsalGeo = trackGeo(
    new THREE.ExtrudeGeometry(dorsalShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    }),
  );
  dorsalGeo.translate(0, 0, -0.04);
  dorsalGeo.rotateY(-Math.PI * 0.5);
  dorsalGeo.computeVertexNormals();
  const dorsalFin = new THREE.Mesh(dorsalGeo, marineTealMat);
  dorsalFin.position.set(0, 0.24, 0.42);
  dorsalFin.castShadow = true;
  bodyGroup.add(dorsalFin);

  const finLightGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.58, 0.065));
  const finLight = new THREE.Mesh(finLightGeo, energyTrimMat);
  finLight.position.set(0, 0.62, 1.78);
  finLight.rotation.x = -0.32;
  bodyGroup.add(finLight);

  // 4. Articulated Twin Swept Hydrofoil Manta Wings (sweep sleeker underwater!)
  const foilShape = new THREE.Shape();
  foilShape.moveTo(0, 0.42);
  foilShape.lineTo(1.55, -0.26);
  foilShape.quadraticCurveTo(1.74, -0.44, 1.48, -0.62);
  foilShape.lineTo(0.18, -0.44);
  foilShape.closePath();
  const foilGeo = trackGeo(
    new THREE.ExtrudeGeometry(foilShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.024,
      bevelSegments: 2,
    }),
  );
  foilGeo.rotateX(Math.PI * 0.5);
  foilGeo.computeVertexNormals();

  const leftFoil = new THREE.Group();
  leftFoil.position.set(-0.56, -0.04, 0.02);
  const leftFoilMesh = new THREE.Mesh(foilGeo, marineTealMat);
  leftFoilMesh.scale.x = -1;
  leftFoilMesh.castShadow = true;
  leftFoil.add(leftFoilMesh);
  const leftTipGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.09, 0.36)), energyTrimMat);
  leftTipGlow.position.set(-1.52, -0.02, 0.42);
  leftFoil.add(leftTipGlow);
  bodyGroup.add(leftFoil);

  const rightFoil = new THREE.Group();
  rightFoil.position.set(0.56, -0.04, 0.02);
  const rightFoilMesh = new THREE.Mesh(foilGeo, marineTealMat);
  rightFoilMesh.castShadow = true;
  rightFoil.add(rightFoilMesh);
  const rightTipGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.09, 0.36)), energyTrimMat);
  rightTipGlow.position.set(1.52, -0.02, 0.42);
  rightFoil.add(rightTipGlow);
  bodyGroup.add(rightFoil);

  const leftWingTip = new THREE.Object3D();
  leftWingTip.position.set(-2.12, -0.04, 0.45);
  bodyGroup.add(leftWingTip);
  const rightWingTip = new THREE.Object3D();
  rightWingTip.position.set(2.12, -0.04, 0.45);
  bodyGroup.add(rightWingTip);

  // 5. Twin Rear Ducted Impeller Hydro-Jets + Spinning Turbines + Turquoise Jet Cones
  const shroudGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.21, 0.62, 16, 1, true));
  shroudGeo.rotateX(Math.PI * 0.5);
  const nozzleRingGeo = trackGeo(new THREE.TorusGeometry(0.22, 0.032, 8, 16));
  const impellerBladeGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.055, 0.03));

  const jetPlumeMat = trackMat(
    createPlasmaAfterburnerMaterial(0x38e8ff, 0xf2ffff),
  );
  const jetPlumeGeo = trackGeo(new THREE.ConeGeometry(0.18, 1.48, 16, 7, true));
  jetPlumeGeo.rotateX(Math.PI * 0.5);
  jetPlumeGeo.translate(0, 0, 0.74);

  const buildPod = (side: -1 | 1): { impeller: THREE.Group; plume: THREE.Mesh } => {
    const pod = new THREE.Group();
    pod.position.set(side * 0.52, -0.04, 1.48);

    const shroud = new THREE.Mesh(shroudGeo, carbonMat);
    pod.add(shroud);

    const ring = new THREE.Mesh(nozzleRingGeo, energyTrimMat);
    ring.position.set(0, 0, 0.3);
    pod.add(ring);

    const impeller = new THREE.Group();
    impeller.position.set(0, 0, 0.08);
    for (let i = 0; i < 3; i += 1) {
      const b = new THREE.Mesh(impellerBladeGeo, accentMat);
      b.rotation.z = (i / 3) * Math.PI;
      impeller.add(b);
    }
    pod.add(impeller);

    const plume = new THREE.Mesh(jetPlumeGeo, jetPlumeMat);
    plume.position.set(0, 0, 0.28);
    pod.add(plume);

    bodyGroup.add(pod);
    return { impeller, plume };
  };

  const leftPod = buildPod(-1);
  const rightPod = buildPod(1);

  const update: WatercraftRig['update'] = (dt, elapsed, state) => {
    const spinRate = 14 + Math.max(0, state.speed) * 0.85 + state.surgeFactor * 14;
    leftPod.impeller.rotation.z += spinRate * dt;
    rightPod.impeller.rotation.z -= spinRate * dt;

    // Hydrofoils sweep sleeker & angle subtly when submerged underwater vs skimming surface
    const sweep = state.swimFactor * 0.28 + state.surgeFactor * 0.14;
    const dihedral = -0.08 + state.swimFactor * 0.14;
    leftFoil.rotation.set(0, -sweep, -dihedral);
    rightFoil.rotation.set(0, sweep, dihedral);

    spinGroup.rotation.z = state.spiralAngle;

    const jetScale =
      0.62 +
      Math.min(1.22, state.speed / 23) +
      state.surgeFactor * 0.78 +
      Math.sin(elapsed * 26) * 0.08;
    leftPod.plume.scale.set(1, 1, jetScale);
    rightPod.plume.scale.set(1, 1, jetScale);
    jetPlumeMat.uniforms.uTime.value = elapsed;
    jetPlumeMat.uniforms.uIntensity.value =
      0.48 + Math.min(1.15, (state.speed / 26) * 0.58 + state.surgeFactor * 0.65);
  };

  const dispose = (): void => {
    for (let i = 0; i < disposablesGeo.length; i += 1) disposablesGeo[i].dispose();
    for (let i = 0; i < disposablesMat.length; i += 1) disposablesMat[i].dispose();
  };

  return {
    root,
    spinGroup,
    bodyGroup,
    leftFoil,
    rightFoil,
    leftImpeller: leftPod.impeller,
    rightImpeller: rightPod.impeller,
    jetPlumeMat,
    leftJetPlume: leftPod.plume,
    rightJetPlume: rightPod.plume,
    leftWingTip,
    rightWingTip,
    hullMat,
    accentMat,
    energyTrimMat,
    update,
    dispose,
  };
}
