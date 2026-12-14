import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Fuyukaze / Skyline Courier — Hero Classic Airmail Propeller Plane
// Sculpted vintage studio-anime monoplane (warm cream, vermilion & brass livery):
//   - Tapered LatheGeometry teardrop fuselage + multi-ring radial cowling with
//     7 sculpted radial engine cylinder heads, dark cooling grille & twin chrome exhaust stacks
//   - Tapered sculpted 3-blade laminated wood propeller + chrome spinner + blur disc
//   - High-mounted cambered airfoil wing with express airmail roundels, V-struts,
//     jury struts, pitot probe, nav pods & articulated ailerons
//   - Framed multi-pane greenhouse cockpit canopy + instrument coaming + aviator pilot
//     with brass goggles & articulated fluttering scarf
//   - Streamlined teardrop landing gear spats with protruding rubber tires + tailwheel
//   - Dorsal radio mast + ventral airmail cargo hatch
// 100% procedural, Origami Paper Shader compatible, zero per-frame GC, full GPU disposal.
// ---------------------------------------------------------------------------

export interface ClassicPlaneRig {
  readonly root: THREE.Group;
  readonly spinGroup: THREE.Group;
  readonly bodyGroup: THREE.Group;
  readonly propGroup: THREE.Group;
  readonly propBlurDisc: THREE.Mesh;
  readonly propBlurMat: THREE.MeshBasicMaterial;
  readonly leftAileron: THREE.Mesh;
  readonly rightAileron: THREE.Mesh;
  readonly rudder: THREE.Mesh;
  readonly elevator: THREE.Mesh;
  readonly scarfTail: THREE.Mesh;
  readonly leftWingTip: THREE.Object3D;
  readonly rightWingTip: THREE.Object3D;
  readonly hullMat: THREE.MeshStandardMaterial;
  readonly accentMat: THREE.MeshStandardMaterial;
  readonly trimGlowMat: THREE.MeshStandardMaterial;
  readonly update: (
    dt: number,
    elapsed: number,
    state: {
      speed: number;
      surgeFactor: number;
      rollRate: number;
      yawRate: number;
      pitchRate: number;
      spiralAngle: number;
    },
  ) => void;
  readonly dispose: () => void;
}

export function createClassicPlaneRig(): ClassicPlaneRig {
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

  // Materials (rich lacquer, brushed aluminum, warm brass, carved walnut & framed glass)
  const hullMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbf3e0, // Warm vintage parchment-cream lacquer
      roughness: 0.3,
      metalness: 0.14,
    }),
  );

  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd93829, // Iconic vermilion airmail red
      roughness: 0.26,
      metalness: 0.22,
    }),
  );

  const navyTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d2b3c, // Deep aviator navy stripe & instrument trim
      roughness: 0.38,
      metalness: 0.28,
    }),
  );

  const metalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbe3ee, // Brushed aircraft aluminum
      roughness: 0.2,
      metalness: 0.88,
    }),
  );

  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x222c38,
      roughness: 0.42,
      metalness: 0.68,
    }),
  );

  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x15181e,
      roughness: 0.85,
      metalness: 0.06,
    }),
  );

  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c4322,
      roughness: 0.36,
      metalness: 0.12,
    }),
  );

  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6b445,
      roughness: 0.26,
      metalness: 0.78,
    }),
  );

  const leatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c341d,
      roughness: 0.68,
      metalness: 0.06,
    }),
  );

  const canopyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x8be2ff,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.22,
      roughness: 0.06,
      metalness: 0.18,
      transparent: true,
      opacity: 0.64,
      clearcoat: 1.0,
    }),
  );

  const trimGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.35,
      roughness: 0.18,
      metalness: 0.1,
    }),
  );

  const scarfMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.68,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );

  // 1. Sculpted Teardrop Vintage Fuselage (LatheGeometry along -Z nose to +Z tail)
  const fuselagePts = [
    new THREE.Vector2(0.01, -2.08),
    new THREE.Vector2(0.28, -1.98),
    new THREE.Vector2(0.39, -1.52),
    new THREE.Vector2(0.44, -0.84),
    new THREE.Vector2(0.43, -0.1),
    new THREE.Vector2(0.36, 0.65),
    new THREE.Vector2(0.25, 1.38),
    new THREE.Vector2(0.14, 2.02),
    new THREE.Vector2(0.02, 2.28),
  ];
  const fuselageGeo = trackGeo(new THREE.LatheGeometry(fuselagePts, 22));
  fuselageGeo.rotateX(Math.PI * 0.5);
  fuselageGeo.scale(0.96, 1.08, 1.0);
  fuselageGeo.computeVertexNormals();
  const fuselage = new THREE.Mesh(fuselageGeo, hullMat);
  fuselage.castShadow = true;
  bodyGroup.add(fuselage);

  // Sculpted Radial Engine Cowling + Cooling Ring + 7 Radial Cylinder Heads + Twin Swept Exhausts
  const cowlGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.43, 0.62, 22));
  cowlGeo.rotateX(Math.PI * 0.5);
  const cowl = new THREE.Mesh(cowlGeo, accentMat);
  cowl.position.set(0, 0, -1.68);
  cowl.castShadow = true;
  bodyGroup.add(cowl);

  // Brushed aluminum cowling lip & cooling flap band
  const cowlBandGeo = trackGeo(new THREE.CylinderGeometry(0.436, 0.436, 0.09, 22));
  cowlBandGeo.rotateX(Math.PI * 0.5);
  const cowlBand = new THREE.Mesh(cowlBandGeo, metalMat);
  cowlBand.position.set(0, 0, -1.39);
  bodyGroup.add(cowlBand);

  const intakeRingGeo = trackGeo(new THREE.TorusGeometry(0.33, 0.052, 12, 22));
  const intakeRing = new THREE.Mesh(intakeRingGeo, metalMat);
  intakeRing.position.set(0, 0, -1.98);
  bodyGroup.add(intakeRing);

  const engineBackingGeo = trackGeo(new THREE.CircleGeometry(0.32, 18));
  engineBackingGeo.rotateY(Math.PI);
  const engineBacking = new THREE.Mesh(engineBackingGeo, darkMetalMat);
  engineBacking.position.set(0, 0, -1.95);
  bodyGroup.add(engineBacking);

  // 7 Radial engine cylinder heads poking subtly inside the open front cowling!
  const cylGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.048, 0.24, 8));
  const cylHeadGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 8));
  for (let r = 0; r < 7; r += 1) {
    const ang = (r / 7) * Math.PI * 2;
    const cylGroup = new THREE.Group();
    cylGroup.position.set(0, 0, -1.94);
    cylGroup.rotation.z = ang;
    const cyl = new THREE.Mesh(cylGeo, darkMetalMat);
    cyl.position.y = 0.16;
    const head = new THREE.Mesh(cylHeadGeo, metalMat);
    head.position.y = 0.26;
    cylGroup.add(cyl, head);
    bodyGroup.add(cylGroup);
  }

  // Twin swept chrome exhaust manifolds + ventral oil cooler scoop
  const exhaustPipeGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.038, 0.68, 10));
  exhaustPipeGeo.rotateX(Math.PI * 0.5);
  for (const side of [-1, 1]) {
    const pipe = new THREE.Mesh(exhaustPipeGeo, metalMat);
    pipe.position.set(side * 0.39, -0.16, -1.24);
    pipe.rotation.y = side * 0.12;
    pipe.rotation.x = 0.05;
    bodyGroup.add(pipe);

    const tip = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.035, 0.01, 6, 10)), darkMetalMat);
    tip.position.set(side * 0.43, -0.18, -0.9);
    bodyGroup.add(tip);
  }

  const scoopGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.12, 0.52));
  const ventScoop = new THREE.Mesh(scoopGeo, navyTrimMat);
  ventScoop.position.set(0, -0.44, -1.36);
  bodyGroup.add(ventScoop);

  // Two-tone vintage airmail fuselage cheat-line (vermilion + brass pinstripe) + belly cargo bay hatch
  const stripeGeo = trackGeo(new THREE.BoxGeometry(0.87, 0.11, 2.86));
  const sideStripe = new THREE.Mesh(stripeGeo, accentMat);
  sideStripe.position.set(0, 0.02, 0.18);
  bodyGroup.add(sideStripe);

  const goldPinGeo = trackGeo(new THREE.BoxGeometry(0.89, 0.028, 2.88));
  const goldPin = new THREE.Mesh(goldPinGeo, brassMat);
  goldPin.position.set(0, 0.085, 0.18);
  bodyGroup.add(goldPin);

  const bellyHatchGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.08, 0.92));
  const bellyHatch = new THREE.Mesh(bellyHatchGeo, navyTrimMat);
  bellyHatch.position.set(0, -0.44, -0.18);
  bodyGroup.add(bellyHatch);

  // Dorsal streamlined radio mast behind cockpit
  const mastGeo = trackGeo(new THREE.BoxGeometry(0.028, 0.42, 0.09));
  const radioMast = new THREE.Mesh(mastGeo, metalMat);
  radioMast.position.set(0, 0.54, 0.54);
  radioMast.rotation.x = -0.18;
  bodyGroup.add(radioMast);

  // 2. Tapered Sculpted 3-Blade Laminated Propeller + Chrome Spinner + Motion-Blur Disc
  const propGroup = new THREE.Group();
  propGroup.position.set(0, 0, -2.06);
  bodyGroup.add(propGroup);

  const spinnerGeo = trackGeo(new THREE.ConeGeometry(0.155, 0.38, 16));
  spinnerGeo.rotateX(-Math.PI * 0.5);
  const spinner = new THREE.Mesh(spinnerGeo, metalMat);
  spinner.position.set(0, 0, -0.12);
  propGroup.add(spinner);

  const spinnerCollar = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.155, 0.022, 8, 16)),
    accentMat,
  );
  spinnerCollar.position.set(0, 0, 0.05);
  propGroup.add(spinnerCollar);

  // Tapered airfoil blade silhouette via ExtrudeGeometry
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.032, 0.06);
  bladeShape.quadraticCurveTo(-0.085, 0.42, -0.058, 0.84);
  bladeShape.quadraticCurveTo(0.0, 0.91, 0.052, 0.84);
  bladeShape.quadraticCurveTo(0.072, 0.42, 0.032, 0.06);
  bladeShape.closePath();
  const bladeGeo = trackGeo(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
  );
  bladeGeo.translate(0, 0, -0.01);

  const bladeTipGeo = trackGeo(new THREE.BoxGeometry(0.115, 0.11, 0.032));
  for (let i = 0; i < 3; i += 1) {
    const bladePivot = new THREE.Group();
    bladePivot.rotation.z = (i / 3) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo, woodMat);
    blade.rotation.y = 0.28;
    bladePivot.add(blade);

    const tip = new THREE.Mesh(bladeTipGeo, trimGlowMat);
    tip.position.set(0, 0.82, 0);
    tip.rotation.y = 0.28;
    bladePivot.add(tip);
    propGroup.add(bladePivot);
  }

  const propBlurMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfff3d6,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const propBlurDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.92, 28)), propBlurMat);
  propBlurDisc.position.set(0, 0, -0.02);
  propGroup.add(propBlurDisc);

  // 3. Sculpted High-Wing Airfoil Main Wing + Airmail Roundels + V-Struts + Jury Struts + Nav Pods
  const wingShape = new THREE.Shape();
  wingShape.moveTo(-2.95, 0.18);
  wingShape.quadraticCurveTo(-3.2, 0.0, -2.84, -0.36);
  wingShape.lineTo(-0.58, -0.56);
  wingShape.lineTo(0.58, -0.56);
  wingShape.lineTo(2.84, -0.36);
  wingShape.quadraticCurveTo(3.2, 0.0, 2.95, 0.18);
  wingShape.lineTo(0.68, 0.39);
  wingShape.lineTo(-0.68, 0.39);
  wingShape.closePath();

  const mainWingGeo = trackGeo(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.036,
      bevelSize: 0.038,
      bevelSegments: 3,
    }),
  );
  mainWingGeo.rotateX(Math.PI * 0.5);
  mainWingGeo.computeVertexNormals();
  const mainWing = new THREE.Mesh(mainWingGeo, accentMat);
  mainWing.position.set(0, 0.6, -0.44);
  mainWing.castShadow = true;
  bodyGroup.add(mainWing);

  // Center wing-root aerodynamic fairing saddle
  const rootFairingGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.22, 0.96));
  const rootFairing = new THREE.Mesh(rootFairingGeo, hullMat);
  rootFairing.position.set(0, 0.52, -0.42);
  bodyGroup.add(rootFairing);

  // Express Airmail Wing Roundels (concentric cream, navy & brass discs) + bold stripe bands
  const roundelOuterGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.198, 20));
  const roundelMidGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.206, 18));
  const roundelCoreGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.214, 14));
  const wingStripeGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.194, 0.82));
  for (const side of [-1, 1]) {
    const rOuter = new THREE.Mesh(roundelOuterGeo, hullMat);
    rOuter.position.set(side * 2.18, 0.54, -0.36);
    const rMid = new THREE.Mesh(roundelMidGeo, navyTrimMat);
    rMid.position.set(side * 2.18, 0.54, -0.36);
    const rCore = new THREE.Mesh(roundelCoreGeo, brassMat);
    rCore.position.set(side * 2.18, 0.54, -0.36);
    bodyGroup.add(rOuter, rMid, rCore);

    const ws = new THREE.Mesh(wingStripeGeo, hullMat);
    ws.position.set(side * 1.18, 0.54, -0.38);
    bodyGroup.add(ws);
  }

  // Sculpted wingtip nav fairing pods & ribbon anchors
  const navPodGeo = trackGeo(new THREE.CapsuleGeometry(0.055, 0.26, 6, 10));
  navPodGeo.rotateX(Math.PI * 0.5);
  const navLampGeo = trackGeo(new THREE.SphereGeometry(0.06, 10, 10));
  const leftNavMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff5a5a,
      emissive: 0xff3b3b,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    }),
  );
  const rightNavMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    }),
  );
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(navPodGeo, metalMat);
    pod.position.set(side * 3.04, 0.54, -0.32);
    bodyGroup.add(pod);
  }
  const leftNav = new THREE.Mesh(navLampGeo, leftNavMat);
  leftNav.position.set(-3.06, 0.54, -0.46);
  bodyGroup.add(leftNav);
  const rightNav = new THREE.Mesh(navLampGeo, rightNavMat);
  rightNav.position.set(3.06, 0.54, -0.46);
  bodyGroup.add(rightNav);

  // Brass pitot tube under left wing
  const pitotGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.016, 0.42, 6));
  pitotGeo.rotateX(Math.PI * 0.5);
  const pitot = new THREE.Mesh(pitotGeo, brassMat);
  pitot.position.set(-1.55, 0.44, -0.88);
  bodyGroup.add(pitot);

  const leftWingTip = new THREE.Object3D();
  leftWingTip.position.set(-3.12, 0.54, -0.18);
  bodyGroup.add(leftWingTip);
  const rightWingTip = new THREE.Object3D();
  rightWingTip.position.set(3.12, 0.54, -0.18);
  bodyGroup.add(rightWingTip);

  // Twin Diagonal V-Struts + Vertical Jury Struts bracing the high wing to the fuselage
  const strutGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 1.62, 8));
  const juryStrutGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 6));
  for (const side of [-1, 1]) {
    const fwdStrut = new THREE.Mesh(strutGeo, metalMat);
    fwdStrut.position.set(side * 1.06, 0.16, -0.56);
    fwdStrut.rotation.z = side * -1.04;
    bodyGroup.add(fwdStrut);

    const aftStrut = new THREE.Mesh(strutGeo, metalMat);
    aftStrut.position.set(side * 1.06, 0.16, -0.18);
    aftStrut.rotation.z = side * -1.04;
    bodyGroup.add(aftStrut);

    const jury = new THREE.Mesh(juryStrutGeo, darkMetalMat);
    jury.position.set(side * 1.12, 0.38, -0.37);
    bodyGroup.add(jury);
  }

  // Articulated Ailerons
  const aileronGeo = trackGeo(new THREE.BoxGeometry(1.04, 0.048, 0.2));
  const leftAileron = new THREE.Mesh(aileronGeo, hullMat);
  leftAileron.position.set(-1.86, 0.54, 0.08);
  bodyGroup.add(leftAileron);

  const rightAileron = new THREE.Mesh(aileronGeo, hullMat);
  rightAileron.position.set(1.86, 0.54, 0.08);
  bodyGroup.add(rightAileron);

  // 4. Multi-Pane Framed Greenhouse Canopy + Instrument Coaming + Pilot with Brass Goggles & Scarf
  const canopyGeo = trackGeo(new THREE.SphereGeometry(0.37, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56));
  canopyGeo.scale(0.88, 0.94, 1.82);
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(0, 0.25, -0.5);
  bodyGroup.add(canopy);

  // Crisp canopy windscreen bow & dorsal roll-hoop frame mullions
  const frameArchGeo = trackGeo(new THREE.TorusGeometry(0.33, 0.022, 8, 18, Math.PI));
  const frameFront = new THREE.Mesh(frameArchGeo, navyTrimMat);
  frameFront.position.set(0, 0.26, -0.82);
  frameFront.rotation.x = 0.28;
  bodyGroup.add(frameFront);

  const frameMid = new THREE.Mesh(frameArchGeo, navyTrimMat);
  frameMid.position.set(0, 0.26, -0.38);
  bodyGroup.add(frameMid);

  const frameSpine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.028, 0.92)), navyTrimMat);
  frameSpine.position.set(0, 0.57, -0.45);
  bodyGroup.add(frameSpine);

  // Aviator pilot helmet, leather collar & brass-rimmed goggles
  const helmetGeo = trackGeo(new THREE.SphereGeometry(0.155, 12, 10));
  const helmet = new THREE.Mesh(helmetGeo, leatherMat);
  helmet.position.set(0, 0.37, -0.52);
  bodyGroup.add(helmet);

  const goggleGeo = trackGeo(new THREE.TorusGeometry(0.044, 0.012, 6, 12));
  for (const side of [-1, 1]) {
    const goggle = new THREE.Mesh(goggleGeo, brassMat);
    goggle.position.set(side * 0.052, 0.41, -0.66);
    bodyGroup.add(goggle);
  }

  const scarfGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.032, 0.66));
  scarfGeo.translate(0, 0, 0.33);
  const scarfTail = new THREE.Mesh(scarfGeo, scarfMat);
  scarfTail.position.set(0.06, 0.34, -0.36);
  bodyGroup.add(scarfTail);

  // 5. Classic Empennage (Tapered Horizontal Tailplane, Elevator, Vertical Fin & Rudder)
  const tailShape = new THREE.Shape();
  tailShape.moveTo(-0.96, 0.06);
  tailShape.quadraticCurveTo(-1.02, -0.1, -0.86, -0.26);
  tailShape.lineTo(0.86, -0.26);
  tailShape.quadraticCurveTo(1.02, -0.1, 0.96, 0.06);
  tailShape.lineTo(0.32, 0.28);
  tailShape.lineTo(-0.32, 0.28);
  tailShape.closePath();
  const tailWingGeo = trackGeo(
    new THREE.ExtrudeGeometry(tailShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 2,
    }),
  );
  tailWingGeo.rotateX(Math.PI * 0.5);
  const tailWing = new THREE.Mesh(tailWingGeo, hullMat);
  tailWing.position.set(0, 0.14, 1.84);
  tailWing.castShadow = true;
  bodyGroup.add(tailWing);

  const elevatorGeo = trackGeo(new THREE.BoxGeometry(1.74, 0.046, 0.19));
  const elevator = new THREE.Mesh(elevatorGeo, accentMat);
  elevator.position.set(0, 0.12, 2.14);
  bodyGroup.add(elevator);

  const vFinShape = new THREE.Shape();
  vFinShape.moveTo(0.0, 0.0);
  vFinShape.lineTo(0.76, 0.0);
  vFinShape.lineTo(0.88, 0.82);
  vFinShape.quadraticCurveTo(0.56, 0.96, 0.28, 0.82);
  vFinShape.closePath();
  const vFinGeo = trackGeo(
    new THREE.ExtrudeGeometry(vFinShape, {
      depth: 0.064,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 2,
    }),
  );
  vFinGeo.translate(0, 0, -0.032);
  vFinGeo.rotateY(-Math.PI * 0.5);
  vFinGeo.computeVertexNormals();
  const vFin = new THREE.Mesh(vFinGeo, accentMat);
  vFin.position.set(0, 0.1, 1.38);
  vFin.castShadow = true;
  bodyGroup.add(vFin);

  const rudderGeo = trackGeo(new THREE.BoxGeometry(0.052, 0.74, 0.26));
  const rudder = new THREE.Mesh(rudderGeo, hullMat);
  rudder.position.set(0, 0.48, 2.3);
  bodyGroup.add(rudder);

  // 6. Streamlined Teardrop Wheel Spats with Visible Rubber Tires + Tailwheel
  const gearLegGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.024, 0.52, 8));
  const wheelSpatGeo = trackGeo(new THREE.SphereGeometry(0.17, 12, 10));
  wheelSpatGeo.scale(0.52, 0.76, 1.85);
  const wheelTireGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.085, 14));
  wheelTireGeo.rotateZ(Math.PI * 0.5);
  const spatStripeGeo = trackGeo(new THREE.BoxGeometry(0.19, 0.032, 0.48));
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(gearLegGeo, metalMat);
    leg.position.set(side * 0.46, -0.4, -0.7);
    leg.rotation.z = side * 0.36;
    bodyGroup.add(leg);

    const spat = new THREE.Mesh(wheelSpatGeo, accentMat);
    spat.position.set(side * 0.58, -0.62, -0.7);
    spat.castShadow = true;
    bodyGroup.add(spat);

    const spatStripe = new THREE.Mesh(spatStripeGeo, hullMat);
    spatStripe.position.set(side * 0.58, -0.61, -0.7);
    bodyGroup.add(spatStripe);

    const tire = new THREE.Mesh(wheelTireGeo, tireMat);
    tire.position.set(side * 0.58, -0.71, -0.7);
    bodyGroup.add(tire);
  }

  // Tailwheel strut + rubber wheel
  const tailStrut = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.014, 0.22, 6)), darkMetalMat);
  tailStrut.position.set(0, -0.1, 1.98);
  tailStrut.rotation.x = 0.35;
  bodyGroup.add(tailStrut);
  const tailWheel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.045, 10)), tireMat);
  tailWheel.rotation.z = Math.PI * 0.5;
  tailWheel.position.set(0, -0.2, 2.02);
  bodyGroup.add(tailWheel);

  const update: ClassicPlaneRig['update'] = (dt, elapsed, state) => {
    const propRpm = 24 + Math.max(0, state.speed) * 1.15 + state.surgeFactor * 16;
    propGroup.rotation.z += propRpm * dt;
    propBlurMat.opacity = 0.16 + Math.min(0.28, (state.speed / 36) * 0.2 + state.surgeFactor * 0.12);

    spinGroup.rotation.z = state.spiralAngle;
    const targetAil = Math.max(-0.45, Math.min(0.45, state.rollRate * 0.25));
    leftAileron.rotation.x = targetAil;
    rightAileron.rotation.x = -targetAil;
    rudder.rotation.y = Math.max(-0.4, Math.min(0.4, state.yawRate * 0.28));
    elevator.rotation.x = Math.max(-0.4, Math.min(0.4, -state.pitchRate * 0.32));

    scarfTail.rotation.y = Math.sin(elapsed * 14 + state.speed * 0.3) * 0.24;
    scarfTail.rotation.x = 0.08 + Math.cos(elapsed * 11) * 0.08;
  };

  const dispose = (): void => {
    for (let i = 0; i < disposablesGeo.length; i += 1) disposablesGeo[i].dispose();
    for (let i = 0; i < disposablesMat.length; i += 1) disposablesMat[i].dispose();
  };

  return {
    root,
    spinGroup,
    bodyGroup,
    propGroup,
    propBlurDisc,
    propBlurMat,
    leftAileron,
    rightAileron,
    rudder,
    elevator,
    scarfTail,
    leftWingTip,
    rightWingTip,
    hullMat,
    accentMat,
    trimGlowMat,
    update,
    dispose,
  };
}
