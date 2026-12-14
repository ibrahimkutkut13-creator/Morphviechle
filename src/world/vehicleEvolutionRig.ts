import * as THREE from 'three';
import type { CourierVehicleId } from '../game/deliveryMode';
import type { VehiclePhysicsModifiers } from '../game/courierGarage';
import { getOrCreatePosterTexture } from './deliveryParcelMesh';
import { createPlasmaAfterburnerMaterial } from '../game/pcGraphics';

// ---------------------------------------------------------------------------
// Skyline Courier — Bespoke Per-Vehicle 3D Visual Kit Rig & Garage Pedestal
// Every craft receives authentic, hull-matched 3D kit hardware & decal mounts:
//   - Motorcycle: café/GP front fairing cowl, fork winglets, twin side exhausts, tank number plates
//   - Hypercar: front chin splitter, side skirts, swan-neck GT wing, twin rear diffusers, door + hood livery
//   - Rally Car: tubular bullbar, 4-lamp roof lightbar, mudflaps, expedition spare-wheel rack, rally door plates
//   - Hoverboard: under-deck grav-fins, deck edge glow rails, tail plasma fin, FULL TOP-DECK graphic art
//   - Drone: 4 ducted carbon rotor shrouds, nose camera gimbal turret, twin antennas, top stencil plate
//   - Classic Plane: nose radial cowling ring, wingtip smoke pods, twin tail fins, upper-wing roundels
//   - Sci-Fi Jet: forward nose canards, twin angled dorsal fins, vectoring nozzles, swept wing chevrons
//   - Watercraft: swept side hydrofoil blades, dorsal conning tower fin + periscope, prop ducts, hull pennants
//   - Spirit Bird: sculpted origami feather crown, flowing animated silk wing ribbons, tail fan, dorsal talisman
// Zero per-frame allocations inside `update()`; complete GPU disposal.
// ---------------------------------------------------------------------------

export interface VehicleEvolutionRigHandle {
  readonly root: THREE.Group;
  readonly pedestalRoot: THREE.Group;
  applyModifiers: (
    vehicleId: CourierVehicleId,
    modifiers: VehiclePhysicsModifiers,
  ) => void;
  setVisible: (visible: boolean) => void;
  setPedestalVisible: (visible: boolean, worldX?: number, worldY?: number, worldZ?: number) => void;
  update: (
    dt: number,
    elapsed: number,
    worldX: number,
    worldY: number,
    worldZ: number,
    yaw: number,
    pitch: number,
    roll: number,
    speedNorm: number,
  ) => void;
  dispose: () => void;
}

export function createVehicleEvolutionRig(): VehicleEvolutionRigHandle {
  const root = new THREE.Group();
  root.name = 'courierVehicleEvolutionRig';
  root.visible = false;

  const kitRoot = new THREE.Group();
  root.add(kitRoot);

  const geometries: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  // Shared dynamic materials updated cleanly when kit, paint, or nitro changes
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xf4f8fc,
    roughness: 0.3,
    metalness: 0.45,
  });
  const darkCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x1c2734,
    roughness: 0.46,
    metalness: 0.42,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe6f2,
    roughness: 0.2,
    metalness: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x3b8cc4,
    emissive: 0x226699,
    emissiveIntensity: 0.55,
    roughness: 0.24,
    metalness: 0.35,
  });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff7d6,
    emissive: 0xffd25a,
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const thrusterMat = createPlasmaAfterburnerMaterial(0x7ce6ff, 0xffffff);
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0xf06d9f,
    emissive: 0xf06d9f,
    emissiveIntensity: 0.32,
    roughness: 0.48,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const posterMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.34,
    metalness: 0.1,
    transparent: true,
    opacity: 0.98,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // Tracked animated flames & bird ribbons
  const flameMeshes: THREE.Mesh[] = [];
  const birdRibbons: THREE.Mesh[] = [];

  const flameConeGeo = trackGeo(new THREE.ConeGeometry(0.145, 1.08, 14, 7, true));
  flameConeGeo.rotateX(Math.PI * 0.5);
  flameConeGeo.translate(0, 0, 0.54);

  const posterUnitGeo = trackGeo(new THREE.PlaneGeometry(1, 0.5));

  // =========================================================================
  // 1. MOTORCYCLE BESPOKE KIT (Café/GP Fairing + Fork Winglets + Twin Pipes + Tank Plates)
  // =========================================================================
  const motoGroup = new THREE.Group();
  kitRoot.add(motoGroup);

  const motoAero = new THREE.Group();
  motoGroup.add(motoAero);
  // Sculpted front Café / MotoGP nose fairing cowl
  const motoCowlGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.31, 0.52, 12, 1, false, -Math.PI * 0.48, Math.PI * 0.96));
  const motoCowl = new THREE.Mesh(motoCowlGeo, trimMat);
  motoCowl.position.set(0, 0.88, -0.78);
  motoCowl.rotation.set(0.55, Math.PI, 0);
  motoAero.add(motoCowl);

  // MotoGP fork aero winglets
  const motoWingGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.045, 0.24));
  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(motoWingGeo, accentMat);
    w.position.set(side * 0.34, 0.72, -0.66);
    w.rotation.set(-0.22, side * 0.26, side * -0.18);
    motoAero.add(w);
  }

  // Twin low-slung side shorty exhaust pipes + flames
  const motoExhaust = new THREE.Group();
  motoGroup.add(motoExhaust);
  const motoPipeGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.072, 0.82, 10));
  motoPipeGeo.rotateX(Math.PI * 0.5);
  for (const side of [-1, 1]) {
    const pipe = new THREE.Mesh(motoPipeGeo, chromeMat);
    pipe.position.set(side * 0.27, 0.36, 0.58);
    pipe.rotation.x = 0.14;
    motoExhaust.add(pipe);

    const flame = new THREE.Mesh(flameConeGeo, thrusterMat);
    flame.scale.set(0.45, 0.45, 0.72);
    flame.position.set(side * 0.27, 0.42, 0.98);
    motoExhaust.add(flame);
    flameMeshes.push(flame);
  }

  // Flush bilateral tank/fairing racing number plates!
  const motoPosters = new THREE.Group();
  motoGroup.add(motoPosters);
  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(posterUnitGeo, posterMat);
    plate.scale.set(0.48, 0.48, 1);
    plate.position.set(side * 0.31, 0.76, -0.18);
    plate.rotation.y = side * (Math.PI * 0.5 - 0.12);
    motoPosters.add(plate);
  }

  // =========================================================================
  // 2. HYPERCAR BESPOKE KIT (Front Splitter + Side Skirts + Swan-Neck GT Wing + Door/Hood Decals)
  // =========================================================================
  const carGroup = new THREE.Group();
  kitRoot.add(carGroup);

  const carAero = new THREE.Group();
  carGroup.add(carAero);
  const carSplitterGeo = trackGeo(new THREE.BoxGeometry(2.05, 0.06, 0.52));
  const carSplitter = new THREE.Mesh(carSplitterGeo, darkCarbonMat);
  carSplitter.position.set(0, 0.22, -1.78);
  carAero.add(carSplitter);

  const carSplitterLipGeo = trackGeo(new THREE.BoxGeometry(1.98, 0.035, 0.09));
  const carSplitterLip = new THREE.Mesh(carSplitterLipGeo, accentMat);
  carSplitterLip.position.set(0, 0.23, -2.04);
  carAero.add(carSplitterLip);

  const carSkirtGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.08, 2.2));
  for (const side of [-1, 1]) {
    const sk = new THREE.Mesh(carSkirtGeo, darkCarbonMat);
    sk.position.set(side * 1.04, 0.24, 0.04);
    carAero.add(sk);
  }

  // Swan-neck carbon GT Rear Wing
  const carWing = new THREE.Group();
  carGroup.add(carWing);
  const carWingBladeGeo = trackGeo(new THREE.BoxGeometry(2.08, 0.075, 0.38));
  const carWingBlade = new THREE.Mesh(carWingBladeGeo, trimMat);
  carWingBlade.position.set(0, 1.32, 1.62);
  carWingBlade.rotation.x = 0.14;
  carWing.add(carWingBlade);

  const carWingEndGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.28, 0.46));
  const carWingStrutGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.52, 0.16));
  for (const side of [-1, 1]) {
    const endp = new THREE.Mesh(carWingEndGeo, accentMat);
    endp.position.set(side * 1.04, 1.3, 1.62);
    carWing.add(endp);
    const strut = new THREE.Mesh(carWingStrutGeo, darkCarbonMat);
    strut.position.set(side * 0.52, 1.06, 1.54);
    strut.rotation.x = -0.22;
    carWing.add(strut);
  }

  // Twin rear diffuser exhausts
  const carExhaust = new THREE.Group();
  carGroup.add(carExhaust);
  const nozzleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.26, 12));
  nozzleGeo.rotateX(Math.PI * 0.5);
  for (const side of [-1, 1]) {
    const noz = new THREE.Mesh(nozzleGeo, chromeMat);
    noz.position.set(side * 0.44, 0.42, 1.82);
    carExhaust.add(noz);
    const fl = new THREE.Mesh(flameConeGeo, thrusterMat);
    fl.scale.set(0.72, 0.72, 1.0);
    fl.position.set(side * 0.44, 0.42, 1.92);
    carExhaust.add(fl);
    flameMeshes.push(fl);
  }

  // Door + Hood GT Livery Decals
  const carPosters = new THREE.Group();
  carGroup.add(carPosters);
  for (const side of [-1, 1]) {
    const door = new THREE.Mesh(posterUnitGeo, posterMat);
    door.scale.set(0.95, 0.85, 1);
    door.position.set(side * 1.02, 0.58, 0.02);
    door.rotation.y = side * Math.PI * 0.5;
    carPosters.add(door);
  }
  const hoodPlate = new THREE.Mesh(posterUnitGeo, posterMat);
  hoodPlate.scale.set(0.82, 0.82, 1);
  hoodPlate.position.set(0, 0.84, -1.04);
  hoodPlate.rotation.x = -Math.PI * 0.5 + 0.14;
  carPosters.add(hoodPlate);

  // =========================================================================
  // 3. RALLY CAR BESPOKE KIT (Bullbar + 4-Pod Roof Lightbar + Mudflaps + Spare Roof Rack + Door Plates)
  // =========================================================================
  const rallyGroup = new THREE.Group();
  kitRoot.add(rallyGroup);

  const rallyAero = new THREE.Group();
  rallyGroup.add(rallyAero);
  // Front steel bullbar
  const bullBarGeo = trackGeo(new THREE.BoxGeometry(1.52, 0.08, 0.08));
  const bullUprightGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.42, 0.08));
  const bullTop = new THREE.Mesh(bullBarGeo, darkCarbonMat);
  bullTop.position.set(0, 0.66, -1.78);
  rallyAero.add(bullTop);
  const bullBot = new THREE.Mesh(bullBarGeo, darkCarbonMat);
  bullBot.position.set(0, 0.34, -1.8);
  rallyAero.add(bullBot);
  for (const side of [-1, 1]) {
    const up = new THREE.Mesh(bullUprightGeo, darkCarbonMat);
    up.position.set(side * 0.44, 0.5, -1.79);
    rallyAero.add(up);
  }
  // 4-Pod Roof Rally Lightbar
  const lightBarMountGeo = trackGeo(new THREE.BoxGeometry(1.18, 0.06, 0.14));
  const lightBarMount = new THREE.Mesh(lightBarMountGeo, darkCarbonMat);
  lightBarMount.position.set(0, 1.38, -0.36);
  rallyAero.add(lightBarMount);

  const rallyLampHousingGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.11, 0.14, 10));
  rallyLampHousingGeo.rotateX(Math.PI * 0.5);
  const rallyLensGeo = trackGeo(new THREE.CircleGeometry(0.085, 10));
  for (const lx of [-0.42, -0.14, 0.14, 0.42]) {
    const h = new THREE.Mesh(rallyLampHousingGeo, darkCarbonMat);
    h.position.set(lx, 1.46, -0.4);
    rallyAero.add(h);
    const lens = new THREE.Mesh(rallyLensGeo, lampGlowMat);
    lens.position.set(lx, 1.46, -0.48);
    lens.rotation.y = Math.PI;
    rallyAero.add(lens);
  }
  // Rear rally mudflaps
  const mudflapGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.34, 0.04));
  for (const side of [-1, 1]) {
    const mf = new THREE.Mesh(mudflapGeo, accentMat);
    mf.position.set(side * 0.82, 0.24, 1.56);
    mf.rotation.x = 0.2;
    rallyAero.add(mf);
  }

  // Expedition Roof Rack + Spare Tire (Stage II / higher kits)
  const rallyRack = new THREE.Group();
  rallyGroup.add(rallyRack);
  const rackRailGeo = trackGeo(new THREE.BoxGeometry(1.12, 0.06, 1.24));
  const rackRail = new THREE.Mesh(rackRailGeo, darkCarbonMat);
  rackRail.position.set(0, 1.36, 0.25);
  rallyRack.add(rackRail);
  const spareTireGeo = trackGeo(new THREE.TorusGeometry(0.28, 0.11, 8, 18));
  spareTireGeo.rotateX(Math.PI * 0.5);
  const spareTire = new THREE.Mesh(spareTireGeo, darkCarbonMat);
  spareTire.position.set(0, 1.48, 0.3);
  rallyRack.add(spareTire);
  const spareRimGeo = trackGeo(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 12));
  const spareRim = new THREE.Mesh(spareRimGeo, accentMat);
  spareRim.position.set(0, 1.48, 0.3);
  rallyRack.add(spareRim);

  // Rally exhaust backfire flame
  const rallyExhaust = new THREE.Group();
  rallyGroup.add(rallyExhaust);
  const rPipe = new THREE.Mesh(nozzleGeo, chromeMat);
  rPipe.position.set(0.46, 0.34, 1.72);
  rallyExhaust.add(rPipe);
  const rFlame = new THREE.Mesh(flameConeGeo, thrusterMat);
  rFlame.scale.set(0.65, 0.65, 0.88);
  rFlame.position.set(0.46, 0.34, 1.82);
  rallyExhaust.add(rFlame);
  flameMeshes.push(rFlame);

  // Rally Door Number Plates
  const rallyPosters = new THREE.Group();
  rallyGroup.add(rallyPosters);
  for (const side of [-1, 1]) {
    const dp = new THREE.Mesh(posterUnitGeo, posterMat);
    dp.scale.set(0.84, 0.84, 1);
    dp.position.set(side * 0.96, 0.62, 0.05);
    dp.rotation.y = side * Math.PI * 0.5;
    rallyPosters.add(dp);
  }

  // =========================================================================
  // 4. HOVERBOARD BESPOKE KIT (Under-Deck Grav-Fins + Glow Rails + Tail Plasma + TOP DECK ART!)
  // =========================================================================
  const boardGroup = new THREE.Group();
  kitRoot.add(boardGroup);

  const boardAero = new THREE.Group();
  boardGroup.add(boardAero);
  const gravFinGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.16, 0.72));
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(gravFinGeo, trimMat);
    fin.position.set(side * 0.34, 0.06, 0.24);
    fin.rotation.z = side * 0.42;
    boardAero.add(fin);

    const railGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.045, 1.48));
    const rail = new THREE.Mesh(railGeo, accentMat);
    rail.position.set(side * 0.34, 0.17, 0);
    boardAero.add(rail);
  }

  const boardThruster = new THREE.Group();
  boardGroup.add(boardThruster);
  const tailBladeGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.055, 0.26));
  const tailBlade = new THREE.Mesh(tailBladeGeo, trimMat);
  tailBlade.position.set(0, 0.18, 0.96);
  tailBlade.rotation.x = 0.28;
  boardThruster.add(tailBlade);

  const bFlame = new THREE.Mesh(flameConeGeo, thrusterMat);
  bFlame.scale.set(0.68, 0.42, 0.95);
  bFlame.position.set(0, 0.14, 1.06);
  boardThruster.add(bFlame);
  flameMeshes.push(bFlame);

  // Full-length TOP-DECK Skateboard / Snowboard Art Graphic!
  const boardPosters = new THREE.Group();
  boardGroup.add(boardPosters);
  const topDeckPlate = new THREE.Mesh(posterUnitGeo, posterMat);
  topDeckPlate.scale.set(1.25, 0.95, 1);
  topDeckPlate.rotation.set(-Math.PI * 0.5, 0, Math.PI * 0.5);
  topDeckPlate.position.set(0, 0.24, 0.04);
  boardPosters.add(topDeckPlate);

  // =========================================================================
  // 5. DRONE BESPOKE KIT (4 Ducted Rotor Shrouds + Nose Camera Gimbal + Antennas + Top Stencil)
  // =========================================================================
  const droneGroup = new THREE.Group();
  kitRoot.add(droneGroup);

  const droneAero = new THREE.Group();
  droneGroup.add(droneAero);
  const shroudGeo = trackGeo(new THREE.TorusGeometry(0.42, 0.045, 8, 22));
  shroudGeo.rotateX(Math.PI * 0.5);
  const rotorOffsets: readonly [number, number][] = [
    [-0.74, -0.74],
    [0.74, -0.74],
    [-0.74, 0.74],
    [0.74, 0.74],
  ];
  for (const [rx, rz] of rotorOffsets) {
    const sh = new THREE.Mesh(shroudGeo, trimMat);
    sh.position.set(rx, 0.18, rz);
    droneAero.add(sh);
  }
  // Twin rear telemetry antennas
  const antGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.02, 0.46, 6));
  for (const side of [-1, 1]) {
    const ant = new THREE.Mesh(antGeo, accentMat);
    ant.position.set(side * 0.24, 0.36, 0.46);
    ant.rotation.x = -0.3;
    droneAero.add(ant);
  }

  // Recon Camera Gimbal Turret beneath nose
  const droneGimbal = new THREE.Group();
  droneGroup.add(droneGimbal);
  const gimbalSphereGeo = trackGeo(new THREE.SphereGeometry(0.14, 12, 10));
  const gimbalBody = new THREE.Mesh(gimbalSphereGeo, darkCarbonMat);
  gimbalBody.position.set(0, -0.08, -0.48);
  droneGimbal.add(gimbalBody);
  const gimbalLens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.075, 10)), accentMat);
  gimbalLens.position.set(0, -0.08, -0.625);
  gimbalLens.rotation.y = Math.PI;
  droneGimbal.add(gimbalLens);

  // Top-shell flat UAV stencil decal
  const dronePosters = new THREE.Group();
  droneGroup.add(dronePosters);
  const droneTopPlate = new THREE.Mesh(posterUnitGeo, posterMat);
  droneTopPlate.scale.set(0.68, 0.68, 1);
  droneTopPlate.rotation.x = -Math.PI * 0.5;
  droneTopPlate.position.set(0, 0.32, 0.02);
  dronePosters.add(droneTopPlate);

  // =========================================================================
  // 6. CLASSIC PLANE BESPOKE KIT (Radial Cowling Ring + Wingtip Smoke Pods + Upper-Wing Roundels)
  // =========================================================================
  const biplaneGroup = new THREE.Group();
  kitRoot.add(biplaneGroup);

  const biplaneAero = new THREE.Group();
  biplaneGroup.add(biplaneAero);
  // Polished radial engine cowling ring at nose
  const cowlRingGeo = trackGeo(new THREE.TorusGeometry(0.38, 0.075, 10, 24));
  const cowlRing = new THREE.Mesh(cowlRingGeo, chromeMat);
  cowlRing.position.set(0, 0.04, -1.28);
  biplaneAero.add(cowlRing);

  // Twin wingtip aerobatic smoke canisters + plumes
  const smokePodGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.085, 0.56, 10));
  smokePodGeo.rotateX(Math.PI * 0.5);
  const biplaneSmoke = new THREE.Group();
  biplaneGroup.add(biplaneSmoke);
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(smokePodGeo, accentMat);
    pod.position.set(side * 1.98, 0.08, -0.08);
    biplaneAero.add(pod);

    const smoke = new THREE.Mesh(flameConeGeo, thrusterMat);
    smoke.scale.set(0.58, 0.58, 1.35);
    smoke.position.set(side * 1.98, 0.08, 0.22);
    biplaneSmoke.add(smoke);
    flameMeshes.push(smoke);
  }

  // Upper-Wing Bilateral Vintage Aviation Roundels!
  const biplanePosters = new THREE.Group();
  biplaneGroup.add(biplanePosters);
  for (const side of [-1, 1]) {
    const wingRoundel = new THREE.Mesh(posterUnitGeo, posterMat);
    wingRoundel.scale.set(0.86, 0.86, 1);
    wingRoundel.rotation.x = -Math.PI * 0.5;
    wingRoundel.position.set(side * 1.32, 0.32, -0.14);
    biplanePosters.add(wingRoundel);
  }

  // =========================================================================
  // 7. SCI-FI JET BESPOKE KIT (Swept Canards + Twin Dorsal Fins + Vector Nozzles + Wing Chevrons)
  // =========================================================================
  const jetGroup = new THREE.Group();
  kitRoot.add(jetGroup);

  const jetAero = new THREE.Group();
  jetGroup.add(jetAero);
  const canardGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.04, 0.34));
  const dorsalFinGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.56, 0.72));
  const lanceGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.06, 1.05, 8));
  lanceGeo.rotateX(Math.PI * 0.5);
  for (const side of [-1, 1]) {
    const canard = new THREE.Mesh(canardGeo, trimMat);
    canard.position.set(side * 0.58, 0.06, -0.96);
    canard.rotation.set(0, side * 0.38, side * 0.08);
    jetAero.add(canard);

    const tailFin = new THREE.Mesh(dorsalFinGeo, accentMat);
    tailFin.position.set(side * 0.56, 0.42, 0.92);
    tailFin.rotation.set(-0.28, 0, side * -0.34);
    jetAero.add(tailFin);

    const lance = new THREE.Mesh(lanceGeo, chromeMat);
    lance.position.set(side * 1.72, 0.02, 0.2);
    jetAero.add(lance);
  }

  const jetThruster = new THREE.Group();
  jetGroup.add(jetThruster);
  for (const side of [-1, 1]) {
    const vNoz = new THREE.Mesh(nozzleGeo, darkCarbonMat);
    vNoz.scale.set(1.25, 1.25, 1.35);
    vNoz.position.set(side * 0.36, 0.04, 1.46);
    jetThruster.add(vNoz);

    const jFlame = new THREE.Mesh(flameConeGeo, thrusterMat);
    jFlame.scale.set(0.95, 0.95, 1.4);
    jFlame.position.set(side * 0.36, 0.04, 1.62);
    jetThruster.add(jFlame);
    flameMeshes.push(jFlame);
  }

  // Swept Wing Squadron Markings
  const jetPosters = new THREE.Group();
  jetGroup.add(jetPosters);
  for (const side of [-1, 1]) {
    const wDecal = new THREE.Mesh(posterUnitGeo, posterMat);
    wDecal.scale.set(0.84, 0.84, 1);
    wDecal.rotation.set(-Math.PI * 0.5, 0, side * -0.25);
    wDecal.position.set(side * 1.12, 0.24, 0.24);
    jetPosters.add(wDecal);
  }

  // =========================================================================
  // 8. WATERCRAFT / HYDRO-SUB BESPOKE KIT (Hydrofoils + Conning Fin + Prop Ducts + Hull Pennants)
  // =========================================================================
  const subGroup = new THREE.Group();
  kitRoot.add(subGroup);

  const subAero = new THREE.Group();
  subGroup.add(subAero);
  const foilGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.055, 0.44));
  for (const side of [-1, 1]) {
    const foil = new THREE.Mesh(foilGeo, trimMat);
    foil.position.set(side * 1.06, -0.06, 0.04);
    foil.rotation.set(0, side * 0.26, side * -0.22);
    subAero.add(foil);
  }
  // Dorsal conning tower fin + brass periscope mast
  const conningGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.52, 0.82));
  const conning = new THREE.Mesh(conningGeo, trimMat);
  conning.position.set(0, 0.58, -0.04);
  conning.rotation.x = -0.14;
  subAero.add(conning);

  const scopeGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.038, 0.46, 8));
  const scope = new THREE.Mesh(scopeGeo, chromeMat);
  scope.position.set(0, 0.94, -0.14);
  subAero.add(scope);

  // Twin shrouded hydro turbines
  const subThruster = new THREE.Group();
  subGroup.add(subThruster);
  const propDuctGeo = trackGeo(new THREE.TorusGeometry(0.17, 0.042, 8, 18));
  for (const side of [-1, 1]) {
    const duct = new THREE.Mesh(propDuctGeo, accentMat);
    duct.position.set(side * 0.44, 0.02, 1.38);
    subThruster.add(duct);

    const wake = new THREE.Mesh(flameConeGeo, thrusterMat);
    wake.scale.set(0.68, 0.68, 1.15);
    wake.position.set(side * 0.44, 0.02, 1.44);
    subThruster.add(wake);
    flameMeshes.push(wake);
  }

  // Maritime Hull Flank Pennants
  const subPosters = new THREE.Group();
  subGroup.add(subPosters);
  for (const side of [-1, 1]) {
    const flank = new THREE.Mesh(posterUnitGeo, posterMat);
    flank.scale.set(0.86, 0.72, 1);
    flank.position.set(side * 0.76, 0.14, 0.08);
    flank.rotation.y = side * Math.PI * 0.5;
    subPosters.add(flank);
  }

  // =========================================================================
  // 9. SPIRIT BIRD BESPOKE REGALIA (ZERO mechanical parts! Origami Crest + Silk Ribbons + Tail Fan + Dorsal Seal)
  // =========================================================================
  const birdGroup = new THREE.Group();
  kitRoot.add(birdGroup);

  const birdAero = new THREE.Group();
  birdGroup.add(birdAero);
  // Sculpted 3-feather origami crown crest above head
  const featherCrestGeo = trackGeo(new THREE.ConeGeometry(0.075, 0.46, 4));
  for (let c = -1; c <= 1; c += 1) {
    const plume = new THREE.Mesh(featherCrestGeo, c === 0 ? accentMat : trimMat);
    plume.position.set(c * 0.1, 0.52 - Math.abs(c) * 0.06, -0.56 + Math.abs(c) * 0.08);
    plume.rotation.set(-0.78, 0, c * -0.32);
    birdAero.add(plume);
  }
  // Layered origami tail fan plumes
  const tailFanGeo = trackGeo(new THREE.ConeGeometry(0.12, 0.85, 4));
  tailFanGeo.rotateX(Math.PI * 0.5);
  for (let f = -1; f <= 1; f += 1) {
    const tf = new THREE.Mesh(tailFanGeo, f === 0 ? accentMat : trimMat);
    tf.scale.set(1.2, 0.22, 1.0);
    tf.position.set(f * 0.22, 0.14, 1.05);
    tf.rotation.y = f * 0.24;
    birdAero.add(tf);
  }

  // Flowing animated silk ribbons streaming behind wings!
  const birdRibbonGroup = new THREE.Group();
  birdGroup.add(birdRibbonGroup);
  const silkRibbonGeo = trackGeo(new THREE.PlaneGeometry(0.16, 1.75, 1, 8));
  silkRibbonGeo.rotateX(-Math.PI * 0.5);
  silkRibbonGeo.translate(0, 0, 0.88);
  for (const side of [-1, 1]) {
    const rib = new THREE.Mesh(silkRibbonGeo, ribbonMat);
    rib.position.set(side * 0.92, 0.16, 0.12);
    birdRibbonGroup.add(rib);
    birdRibbons.push(rib);
  }

  // Sacred Dorsal Origami Talisman Seal (flush on upper back)
  const birdPosters = new THREE.Group();
  birdGroup.add(birdPosters);
  const birdSeal = new THREE.Mesh(posterUnitGeo, posterMat);
  birdSeal.scale.set(0.58, 0.58, 1);
  birdSeal.rotation.x = -Math.PI * 0.5;
  birdSeal.position.set(0, 0.34, 0.06);
  birdPosters.add(birdSeal);

  // =========================================================================
  // 10. LIVE 3D GARAGE SHOWCASE TURNTABLE PEDESTAL
  // =========================================================================
  const pedestalRoot = new THREE.Group();
  pedestalRoot.name = 'courierGaragePedestal';
  pedestalRoot.visible = false;

  const baseDiscGeo = trackGeo(new THREE.CylinderGeometry(3.1, 3.35, 0.24, 40));
  const baseDiscMat = new THREE.MeshStandardMaterial({
    color: 0xf4f8fc,
    roughness: 0.36,
    metalness: 0.16,
  });
  const baseDisc = new THREE.Mesh(baseDiscGeo, baseDiscMat);
  baseDisc.position.y = 0.12;
  pedestalRoot.add(baseDisc);

  const underPlinthGeo = trackGeo(new THREE.CylinderGeometry(2.65, 1.35, 0.68, 32));
  const underPlinthMat = new THREE.MeshStandardMaterial({
    color: 0xd5e3ef,
    roughness: 0.48,
    metalness: 0.22,
  });
  const underPlinth = new THREE.Mesh(underPlinthGeo, underPlinthMat);
  underPlinth.position.y = -0.34;
  pedestalRoot.add(underPlinth);

  const pedRingGeo = trackGeo(new THREE.RingGeometry(2.85, 3.12, 48));
  pedRingGeo.rotateX(-Math.PI * 0.5);
  const pedRingMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pedRing = new THREE.Mesh(pedRingGeo, pedRingMat);
  pedRing.position.y = 0.26;
  pedestalRoot.add(pedRing);

  const pedInnerRingGeo = trackGeo(new THREE.RingGeometry(1.9, 2.04, 40));
  pedInnerRingGeo.rotateX(-Math.PI * 0.5);
  const pedInnerRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pedInnerRing = new THREE.Mesh(pedInnerRingGeo, pedInnerRingMat);
  pedInnerRing.position.y = 0.26;
  pedestalRoot.add(pedInnerRing);

  const VEHICLE_GROUPS: Record<CourierVehicleId, THREE.Group> = {
    motorcycle: motoGroup,
    car: carGroup,
    rally: rallyGroup,
    hoverboard: boardGroup,
    drone: droneGroup,
    'classic-plane': biplaneGroup,
    plane: jetGroup,
    watercraft: subGroup,
    bird: birdGroup,
  };

  let activeSpeedTier = 0;
  let hasVisualParts = false;
  let activeVehicleId: CourierVehicleId = 'hoverboard';

  const applyModifiers = (
    vehicleId: CourierVehicleId,
    modifiers: VehiclePhysicsModifiers,
  ): void => {
    activeVehicleId = vehicleId;
    activeSpeedTier = modifiers.speedTier;

    const kit = modifiers.kit;
    const isPrestigeKit = kit.id !== 'glade-stock';
    const isTier2Kit = kit.id === 'cobalt-pulse' || kit.id === 'sunburst-sovereign';
    const customPaintActive = modifiers.paint.id !== 'factory';
    const resolvedTrimHex = customPaintActive ? modifiers.paint.colorNum : kit.trimColorNum;
    const resolvedAccentHex = customPaintActive ? modifiers.paint.trimColorNum : kit.accentColorNum;

    trimMat.color.setHex(resolvedTrimHex);
    accentMat.color.setHex(resolvedAccentHex);
    accentMat.emissive.setHex(resolvedAccentHex);
    accentMat.emissiveIntensity = isPrestigeKit ? 0.82 : 0.45;
    thrusterMat.uniforms.uOuterColor.value.setHex(modifiers.resolvedNitroColorNum);
    ribbonMat.color.setHex(kit.id === 'sunburst-sovereign' ? 0xffc63d : resolvedAccentHex);
    ribbonMat.emissive.setHex(kit.id === 'sunburst-sovereign' ? 0xe69516 : resolvedAccentHex);
    pedRingMat.color.setHex(resolvedAccentHex);

    // Show ONLY the active vehicle's bespoke 3D kit group!
    for (const key of Object.keys(VEHICLE_GROUPS) as CourierVehicleId[]) {
      VEHICLE_GROUPS[key].visible = key === vehicleId;
    }

    const posterTex = getOrCreatePosterTexture(modifiers.poster);
    const showPoster = Boolean(posterTex);
    if (showPoster && posterTex) {
      posterMat.map = posterTex;
      posterMat.needsUpdate = true;
    }

    const showAero = modifiers.aeroTier >= 1 || modifiers.speedTier >= 1 || isPrestigeKit;
    const showUpperTier = modifiers.aeroTier >= 2 || isTier2Kit;
    const showThrust =
      modifiers.speedTier >= 1 || isPrestigeKit || modifiers.customization.nitroId !== 'kit-default';

    // Configure per-vehicle sub-attachments
    motoAero.visible = showAero;
    motoExhaust.visible = showThrust || showAero;
    motoPosters.visible = showPoster;

    carAero.visible = showAero;
    carWing.visible = showUpperTier || isPrestigeKit;
    carExhaust.visible = showThrust;
    carPosters.visible = showPoster;

    rallyAero.visible = showAero;
    rallyRack.visible = showUpperTier || isPrestigeKit;
    rallyExhaust.visible = showThrust;
    rallyPosters.visible = showPoster;

    boardAero.visible = showAero;
    boardThruster.visible = showThrust;
    boardPosters.visible = showPoster;

    droneAero.visible = showAero;
    droneGimbal.visible = showUpperTier || isPrestigeKit;
    dronePosters.visible = showPoster;

    biplaneAero.visible = showAero;
    biplaneSmoke.visible = showThrust;
    biplanePosters.visible = showPoster;

    jetAero.visible = showAero;
    jetThruster.visible = showThrust;
    jetPosters.visible = showPoster;

    subAero.visible = showAero;
    subThruster.visible = showThrust;
    subPosters.visible = showPoster;

    birdAero.visible = showAero;
    birdRibbonGroup.visible = showAero || showThrust;
    birdPosters.visible = showPoster;

    hasVisualParts = showAero || showUpperTier || showThrust || showPoster;
  };

  const setVisible = (visible: boolean): void => {
    root.visible = visible && hasVisualParts;
  };

  const setPedestalVisible = (
    visible: boolean,
    worldX = 0,
    worldY = 0,
    worldZ = 0,
  ): void => {
    pedestalRoot.visible = visible;
    if (visible) {
      pedestalRoot.position.set(worldX, worldY, worldZ);
    }
  };

  const update = (
    dt: number,
    elapsed: number,
    worldX: number,
    worldY: number,
    worldZ: number,
    yaw: number,
    pitch: number,
    roll: number,
    speedNorm: number,
  ): void => {
    if (pedestalRoot.visible) {
      pedRing.rotation.z += dt * 0.45;
      pedInnerRing.rotation.z -= dt * 0.72;
    }

    if (!root.visible) return;

    root.position.set(worldX, worldY, worldZ);
    root.rotation.order = 'YXZ';
    root.rotation.set(pitch, yaw, roll);

    // Pulse volumetric Mach-diamond plasma exhausts smoothly
    const pulse = 0.88 + Math.sin(elapsed * 26) * 0.14;
    const lenScale = (0.62 + activeSpeedTier * 0.16 + speedNorm * 0.78) * pulse;
    for (let i = 0; i < flameMeshes.length; i += 1) {
      flameMeshes[i].scale.z = lenScale;
    }
    thrusterMat.uniforms.uTime.value = elapsed;
    thrusterMat.uniforms.uIntensity.value = Math.min(1.55, 0.62 + speedNorm * 0.68 + activeSpeedTier * 0.1);

    // Gentle wave animation on Spirit Bird trailing silk ribbons
    if (activeVehicleId === 'bird' && birdRibbonGroup.visible) {
      for (let i = 0; i < birdRibbons.length; i += 1) {
        const rib = birdRibbons[i];
        const side = i === 0 ? -1 : 1;
        rib.rotation.x = Math.sin(elapsed * 5.2 + i * 1.4) * 0.16;
        rib.rotation.y = side * (0.12 + Math.cos(elapsed * 3.8 + i) * 0.08);
      }
    }
  };

  const dispose = (): void => {
    for (let i = 0; i < geometries.length; i += 1) {
      geometries[i].dispose();
    }
    trimMat.dispose();
    darkCarbonMat.dispose();
    chromeMat.dispose();
    accentMat.dispose();
    lampGlowMat.dispose();
    thrusterMat.dispose();
    ribbonMat.dispose();
    posterMat.dispose();
    baseDiscMat.dispose();
    underPlinthMat.dispose();
    pedRingMat.dispose();
    pedInnerRingMat.dispose();
  };

  return {
    root,
    pedestalRoot,
    applyModifiers,
    setVisible,
    setPedestalVisible,
    update,
    dispose,
  };
}
