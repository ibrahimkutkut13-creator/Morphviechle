import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Skyline Courier — Stylized 3D Destination Drop-Off Beacon & Guide Chevron
//  • Custom GLSL Helical Rising Energy Pillar (soft Fresnel edges + aurora bands)
//  • 18 Spiraling Rising Luminous Porch Motes inside the drop zone
//  • Dual Expanding Ground Rings + Floating Rotating Crystal & Additive Halo
//  • Glowing Overhead Directional Guide Chevron with Additive Pulse Ring
// Zero per-frame allocations inside `update()`; clean GPU disposal.
// ---------------------------------------------------------------------------

import type { ParkPromptState } from '../game/deliveryWorldPhysics';

export interface DeliveryBeaconHandle {
  readonly root: THREE.Group;
  setActive: (active: boolean) => void;
  setDestination: (worldX: number, worldY: number, worldZ: number, radius: number) => void;
  setParkState: (progress: number, prompt: ParkPromptState) => void;
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    playerYaw: number,
  ) => void;
  dispose: () => void;
}

const BEACON_BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const BEACON_BEAM_FRAG = /* glsl */ `
  uniform vec3 uColorLow;
  uniform vec3 uColorHigh;
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPos);
    // Soft cylindrical center-fade so edges dissolve smoothly without hard vertical seams!
    float facing = pow(abs(dot(N, V)), 1.45);
    float heightFade = pow(max(0.0, 1.0 - vUv.y), 1.65) * smoothstep(0.0, 0.04, vUv.y);
    float helix = 0.65 + 0.35 * sin(vUv.x * 18.84955 + vUv.y * 16.0 - uTime * 3.8);
    float riseBand = 0.78 + 0.22 * sin(vUv.y * 28.0 - uTime * 5.2);
    float alpha = facing * heightFade * helix * riseBand * uOpacity;
    if (alpha < 0.008) discard;

    vec3 col = mix(uColorLow, uColorHigh, clamp(vUv.y * 1.4, 0.0, 1.0));
    col += vec3(1.0, 0.97, 0.88) * smoothstep(0.9, 1.0, helix) * 0.16;
    gl_FragColor = vec4(col, alpha);
  }
`;

const BEACON_MOTE_COUNT = 18;
const _moteDummy = new THREE.Object3D();

export function createDeliveryBeaconScene(): DeliveryBeaconHandle {
  const root = new THREE.Group();
  root.name = 'deliveryBeaconRoot';
  root.visible = false;

  // 1. Destination Drop-Off Group
  const destGroup = new THREE.Group();
  root.add(destGroup);

  // Tall glowing stylized GLSL energy column visible across the Autumn Glade
  const beamHeight = 86;
  const outerBeamGeo = new THREE.CylinderGeometry(2.6, 4.6, beamHeight, 24, 1, true);
  outerBeamGeo.translate(0, beamHeight * 0.5, 0);
  const outerBeamMat = new THREE.ShaderMaterial({
    uniforms: {
      uColorLow: { value: new THREE.Color(0xfbbf24) },
      uColorHigh: { value: new THREE.Color(0x38d9c4) },
      uTime: { value: 0 },
      uOpacity: { value: 0.34 },
    },
    vertexShader: BEACON_BEAM_VERT,
    fragmentShader: BEACON_BEAM_FRAG,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outerBeam = new THREE.Mesh(outerBeamGeo, outerBeamMat);
  destGroup.add(outerBeam);

  const innerBeamGeo = new THREE.CylinderGeometry(0.9, 1.75, beamHeight * 0.88, 18, 1, true);
  innerBeamGeo.translate(0, beamHeight * 0.44, 0);
  const innerBeamMat = new THREE.ShaderMaterial({
    uniforms: {
      uColorLow: { value: new THREE.Color(0xffe680) },
      uColorHigh: { value: new THREE.Color(0x67e8f9) },
      uTime: { value: 0 },
      uOpacity: { value: 0.36 },
    },
    vertexShader: BEACON_BEAM_VERT,
    fragmentShader: BEACON_BEAM_FRAG,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const innerBeam = new THREE.Mesh(innerBeamGeo, innerBeamMat);
  destGroup.add(innerBeam);

  // 18 Rising Luminous Spiraling Motes around the drop-off porch pad!
  const moteGeo = new THREE.OctahedronGeometry(0.24, 0);
  const moteMat = new THREE.MeshBasicMaterial({
    color: 0xffe88c,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.InstancedMesh(moteGeo, moteMat, BEACON_MOTE_COUNT);
  motes.frustumCulled = false;
  destGroup.add(motes);

  // Ground drop-zone target ring
  const groundRingGeo = new THREE.RingGeometry(0.84, 1.0, 40);
  groundRingGeo.rotateX(-Math.PI * 0.5);
  const groundRingMat = new THREE.MeshBasicMaterial({
    color: 0xffcb4d,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const groundRing = new THREE.Mesh(groundRingGeo, groundRingMat);
  groundRing.position.y = 0.22;
  destGroup.add(groundRing);

  // Inner luminous landing disc
  const padDiscGeo = new THREE.CircleGeometry(0.84, 36);
  padDiscGeo.rotateX(-Math.PI * 0.5);
  const padDiscMat = new THREE.MeshBasicMaterial({
    color: 0x4ae8d0,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const padDisc = new THREE.Mesh(padDiscGeo, padDiscMat);
  padDisc.position.y = 0.16;
  destGroup.add(padDisc);

  // Expanding pulse ring
  const pulseRingGeo = new THREE.RingGeometry(0.92, 1.04, 40);
  pulseRingGeo.rotateX(-Math.PI * 0.5);
  const pulseRingMat = new THREE.MeshBasicMaterial({
    color: 0xfff0b3,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pulseRing = new THREE.Mesh(pulseRingGeo, pulseRingMat);
  pulseRing.position.y = 0.28;
  destGroup.add(pulseRing);

  // Park-to-Deliver inner progress disc that expands smoothly as player slows & parks
  const parkFillGeo = new THREE.CircleGeometry(0.84, 36);
  parkFillGeo.rotateX(-Math.PI * 0.5);
  const parkFillMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const parkFillDisc = new THREE.Mesh(parkFillGeo, parkFillMat);
  parkFillDisc.position.y = 0.24;
  parkFillDisc.visible = false;
  destGroup.add(parkFillDisc);

  // High-contrast Parking Bay Corner Brackets around the drop pad (turns emerald while parking!)
  const bracketArmGeo = new THREE.BoxGeometry(0.32, 0.08, 0.06);
  const bracketMat = new THREE.MeshBasicMaterial({
    color: 0xffd24c,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const cornerBracketsGroup = new THREE.Group();
  cornerBracketsGroup.position.y = 0.27;
  for (let c = 0; c < 4; c += 1) {
    const corner = new THREE.Group();
    const angle = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
    corner.position.set(Math.cos(angle) * 0.86, 0, Math.sin(angle) * 0.86);
    corner.rotation.y = -angle - Math.PI * 0.25;
    const armA = new THREE.Mesh(bracketArmGeo, bracketMat);
    armA.position.set(-0.14, 0, 0);
    const armB = new THREE.Mesh(bracketArmGeo, bracketMat);
    armB.rotation.y = Math.PI * 0.5;
    armB.position.set(0, 0, -0.14);
    corner.add(armA, armB);
    cornerBracketsGroup.add(corner);
  }
  destGroup.add(cornerBracketsGroup);

  // Rotating 3D Express Courier Parcel Box floating above the drop bay + downward delivery arrow!
  const markerGroup = new THREE.Group();
  markerGroup.position.y = 7.6;
  destGroup.add(markerGroup);

  const parcelBoxGroup = new THREE.Group();
  const parcelCrateGeo = new THREE.BoxGeometry(2.15, 1.72, 1.95);
  const parcelCrateMat = new THREE.MeshStandardMaterial({
    color: 0xd99e56,
    emissive: 0x6b3f0e,
    emissiveIntensity: 0.42,
    roughness: 0.58,
    metalness: 0.08,
  });
  const parcelCrate = new THREE.Mesh(parcelCrateGeo, parcelCrateMat);
  parcelBoxGroup.add(parcelCrate);

  const parcelTapeGeoA = new THREE.BoxGeometry(2.22, 1.78, 0.36);
  const parcelTapeGeoB = new THREE.BoxGeometry(0.36, 1.78, 2.02);
  const parcelTapeMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.72,
    roughness: 0.28,
    metalness: 0.14,
  });
  parcelBoxGroup.add(
    new THREE.Mesh(parcelTapeGeoA, parcelTapeMat),
    new THREE.Mesh(parcelTapeGeoB, parcelTapeMat),
  );

  // Crisp white shipping labels on front & back of the floating parcel
  const parcelLabelGeo = new THREE.BoxGeometry(0.62, 0.44, 0.06);
  const parcelLabelMat = new THREE.MeshBasicMaterial({ color: 0xfffdf8 });
  const lblFront = new THREE.Mesh(parcelLabelGeo, parcelLabelMat);
  lblFront.position.set(0.42, 0.24, 0.99);
  const lblBack = new THREE.Mesh(parcelLabelGeo, parcelLabelMat);
  lblBack.position.set(-0.42, 0.24, -0.99);
  parcelBoxGroup.add(lblFront, lblBack);
  markerGroup.add(parcelBoxGroup);

  // Bold downward-pointing drop arrow beneath the parcel box
  const dropArrowConeGeo = new THREE.ConeGeometry(0.74, 1.35, 4);
  dropArrowConeGeo.rotateX(Math.PI);
  const dropArrowMat = new THREE.MeshStandardMaterial({
    color: 0x35e69b,
    emissive: 0x10b981,
    emissiveIntensity: 0.95,
    roughness: 0.24,
    metalness: 0.12,
  });
  const dropArrowCone = new THREE.Mesh(dropArrowConeGeo, dropArrowMat);
  dropArrowCone.position.y = -2.15;
  markerGroup.add(dropArrowCone);

  const haloGeo = new THREE.TorusGeometry(2.35, 0.11, 10, 32);
  haloGeo.rotateX(Math.PI * 0.5);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0x62f2de,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  markerGroup.add(halo);

  const haloOuter = new THREE.Mesh(haloGeo, haloMat);
  haloOuter.scale.setScalar(1.28);
  markerGroup.add(haloOuter);

  // 2. Overhead Directional Guide Chevron floating smoothly ahead/above the player
  const arrowGroup = new THREE.Group();
  root.add(arrowGroup);

  const chevronShape = new THREE.Shape();
  chevronShape.moveTo(0, 1.35);
  chevronShape.lineTo(0.95, -0.75);
  chevronShape.lineTo(0, -0.22);
  chevronShape.lineTo(-0.95, -0.75);
  chevronShape.closePath();

  const arrowGeo = new THREE.ExtrudeGeometry(chevronShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  arrowGeo.center();
  arrowGeo.rotateX(-Math.PI * 0.5);

  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xffc63a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.22,
    metalness: 0.16,
    transparent: true,
    opacity: 0.96,
  });
  const arrowMesh = new THREE.Mesh(arrowGeo, arrowMat);
  arrowGroup.add(arrowMesh);

  const arrowRimGeo = new THREE.RingGeometry(1.12, 1.38, 24);
  arrowRimGeo.rotateX(-Math.PI * 0.5);
  const arrowRimMat = new THREE.MeshBasicMaterial({
    color: 0x173147,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const arrowRim = new THREE.Mesh(arrowRimGeo, arrowRimMat);
  arrowRim.position.y = -0.2;
  arrowGroup.add(arrowRim);

  const arrowGlowGeo = new THREE.RingGeometry(1.38, 1.68, 24);
  arrowGlowGeo.rotateX(-Math.PI * 0.5);
  const arrowGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffd147,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const arrowGlow = new THREE.Mesh(arrowGlowGeo, arrowGlowMat);
  arrowGlow.position.y = -0.18;
  arrowGroup.add(arrowGlow);

  let active = false;
  let destX = 0;
  let destY = 0;
  let destZ = 0;
  let destRadius = 8;

  const setActive = (next: boolean): void => {
    active = next;
    root.visible = next;
  };

  const setDestination = (
    worldX: number,
    worldY: number,
    worldZ: number,
    radius: number,
  ): void => {
    destX = worldX;
    destY = worldY;
    destZ = worldZ;
    destRadius = Math.max(5.5, radius);

    destGroup.position.set(destX, destY, destZ);
    groundRing.scale.setScalar(destRadius);
    padDisc.scale.setScalar(destRadius);
    pulseRing.scale.setScalar(destRadius);
    cornerBracketsGroup.scale.set(destRadius, 1, destRadius);
    parkFillDisc.visible = false;
    parkFillDisc.scale.setScalar(0.01);
  };

  const setParkState = (progress: number, prompt: ParkPromptState): void => {
    const clamped = Math.max(0, Math.min(1, progress));
    if (prompt === 'slow-down') {
      groundRingMat.color.setHex(0xff7b33);
      padDiscMat.color.setHex(0xff8b3d);
      bracketMat.color.setHex(0xff8b3d);
      padDiscMat.opacity = 0.34;
    } else if (prompt === 'parking' || prompt === 'delivered') {
      groundRingMat.color.setHex(0x2ce69b);
      padDiscMat.color.setHex(0x2ce69b);
      bracketMat.color.setHex(0x2ce69b);
      padDiscMat.opacity = 0.32;
    } else {
      groundRingMat.color.setHex(0xffcb4d);
      padDiscMat.color.setHex(0x4ae8d0);
      bracketMat.color.setHex(0xffd24c);
      padDiscMat.opacity = 0.24;
    }

    if (clamped > 0.02) {
      parkFillDisc.visible = true;
      parkFillDisc.scale.setScalar(destRadius * (0.14 + clamped * 0.86));
      parkFillMat.opacity = 0.36 + clamped * 0.32;
    } else {
      parkFillDisc.visible = false;
    }
  };

  const update = (
    dt: number,
    elapsed: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    playerYaw: number,
  ): void => {
    if (!active) return;

    const dx = destX - playerX;
    const dz = destZ - playerZ;
    const horizDist = Math.hypot(dx, dz);
    const nearFactor = Math.max(0.38, Math.min(1, (horizDist - 6) / 22));

    // Animate GLSL helical sky column & counter-spinning inner beam (softens smoothly up close!)
    outerBeamMat.uniforms.uTime.value = elapsed;
    innerBeamMat.uniforms.uTime.value = elapsed * 1.35;
    outerBeamMat.uniforms.uOpacity.value = 0.42 * nearFactor;
    innerBeamMat.uniforms.uOpacity.value = 0.44 * nearFactor;
    outerBeam.rotation.y += dt * 0.35;
    innerBeam.rotation.y -= dt * 0.52;

    // Update 18 spiraling rising glowing motes inside the drop zone!
    for (let i = 0; i < BEACON_MOTE_COUNT; i += 1) {
      const phase = ((elapsed * 0.36 + i / BEACON_MOTE_COUNT) % 1);
      const angle = elapsed * 1.15 + i * 2.39996;
      const rad = destRadius * (0.42 + (1 - phase) * 0.56);
      const h = 0.4 + phase * 16.0;
      const sc = Math.sin(phase * Math.PI) * (0.75 + (i % 3) * 0.28);
      _moteDummy.position.set(Math.cos(angle) * rad, h, Math.sin(angle) * rad);
      _moteDummy.rotation.set(elapsed * 2 + i, elapsed * 2.4, 0);
      _moteDummy.scale.setScalar(Math.max(0.01, sc));
      _moteDummy.updateMatrix();
      motes.setMatrixAt(i, _moteDummy.matrix);
    }
    motes.instanceMatrix.needsUpdate = true;

    const pulsePhase = (elapsed * 0.75) % 1;
    const pulseScale = destRadius * (0.95 + pulsePhase * 0.65);
    pulseRing.scale.setScalar(pulseScale);
    pulseRingMat.opacity = (1 - pulsePhase) * 0.76;

    markerGroup.position.y = 7.6 + Math.sin(elapsed * 2.6) * 0.65;
    parcelBoxGroup.rotation.y += dt * 1.45;
    parcelBoxGroup.rotation.z = Math.sin(elapsed * 2.1) * 0.08;
    dropArrowCone.position.y = -2.15 + Math.sin(elapsed * 5.2) * 0.32;
    dropArrowCone.rotation.y += dt * 2.2;
    halo.rotation.z += dt * 1.5;
    halo.rotation.x = Math.PI * 0.5 + Math.sin(elapsed * 1.9) * 0.24;
    haloOuter.rotation.z -= dt * 1.1;
    haloOuter.rotation.y += dt * 1.3;

    // Position directional guide chevron comfortably above & ahead of player
    if (horizDist < destRadius + 10) {
      arrowGroup.visible = false;
    } else {
      arrowGroup.visible = true;
      const fwdX = -Math.sin(playerYaw);
      const fwdZ = -Math.cos(playerYaw);
      arrowGroup.position.set(
        playerX + fwdX * 7.8,
        playerY + 3.65 + Math.sin(elapsed * 3.2) * 0.16,
        playerZ + fwdZ * 7.8,
      );
      arrowGroup.scale.setScalar(0.58);
      const targetYaw = Math.atan2(-dx, -dz);
      arrowGroup.rotation.set(0, targetYaw, 0);
      arrowMesh.rotation.x = 0.36;
      arrowRim.rotation.x = 0.36;
      arrowGlow.rotation.x = 0.36;
      arrowMat.opacity = Math.min(0.95, Math.max(0.32, (horizDist - destRadius) / 28));
      arrowRim.rotation.z = elapsed * 1.6;
      arrowGlow.scale.setScalar(1 + Math.sin(elapsed * 5.2) * 0.12);
    }
  };

  const dispose = (): void => {
    outerBeamGeo.dispose();
    outerBeamMat.dispose();
    innerBeamGeo.dispose();
    innerBeamMat.dispose();
    moteGeo.dispose();
    moteMat.dispose();
    groundRingGeo.dispose();
    groundRingMat.dispose();
    padDiscGeo.dispose();
    padDiscMat.dispose();
    pulseRingGeo.dispose();
    pulseRingMat.dispose();
    parkFillGeo.dispose();
    parkFillMat.dispose();
    bracketArmGeo.dispose();
    bracketMat.dispose();
    parcelCrateGeo.dispose();
    parcelCrateMat.dispose();
    parcelTapeGeoA.dispose();
    parcelTapeGeoB.dispose();
    parcelTapeMat.dispose();
    parcelLabelGeo.dispose();
    parcelLabelMat.dispose();
    dropArrowConeGeo.dispose();
    dropArrowMat.dispose();
    haloGeo.dispose();
    haloMat.dispose();
    arrowGeo.dispose();
    arrowMat.dispose();
    arrowRimGeo.dispose();
    arrowRimMat.dispose();
    arrowGlowGeo.dispose();
    arrowGlowMat.dispose();
  };

  return {
    root,
    setActive,
    setDestination,
    setParkState,
    update,
    dispose,
  };
}
