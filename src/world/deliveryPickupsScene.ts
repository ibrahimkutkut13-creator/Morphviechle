import * as THREE from 'three';
import {
  PICKUP_SPECS,
  type ActivePickupModifiers,
  type PickupKind,
  type WorldPickupEntity,
} from '../game/deliveryPickups';

// ---------------------------------------------------------------------------
// Skyline Courier — Task 6 Stylized 3D Pickups & Player Aura Renderer
//  - Renders distinct readable silhouettes for Good, Sky Fuel, Legendary, Bad,
//    and Rare Sunburst Vault pickups across the Autumn Glade.
//  - Renders player-attached 3D Bubble-Wrap Shield Dome, Apex Overdrive Halo,
//    and Low-G Levitation Rings with zero per-frame allocations.
// ---------------------------------------------------------------------------

export interface DeliveryPickupsSceneHandle {
  readonly root: THREE.Group;
  setEntities: (entities: readonly WorldPickupEntity[]) => void;
  setVisible: (visible: boolean) => void;
  update: (
    elapsed: number,
    entities: readonly WorldPickupEntity[],
    playerX: number,
    playerY: number,
    playerZ: number,
    mods: ActivePickupModifiers,
    showSkyFuelHighlight: boolean,
  ) => void;
  dispose: () => void;
}

interface PickupMeshRecord {
  readonly entityId: string;
  readonly kind: PickupKind;
  readonly group: THREE.Group;
  readonly spinNode: THREE.Object3D;
  readonly ringNode: THREE.Object3D | null;
  readonly groundHalo: THREE.Mesh | null;
}

export function createDeliveryPickupsScene(): DeliveryPickupsSceneHandle {
  const root = new THREE.Group();
  root.name = 'deliveryPickupsSceneRoot';
  root.visible = false;

  const worldGroup = new THREE.Group();
  worldGroup.name = 'deliveryPickupsWorldGroup';
  root.add(worldGroup);

  // Shared reusable geometries (disposed cleanly on teardown)
  const sharedGeos: THREE.BufferGeometry[] = [];
  const sharedMats: THREE.Material[] = [];

  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    sharedGeos.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    sharedMats.push(m);
    return m;
  };

  // Geometries per pickup archetype
  const octGeo = regGeo(new THREE.OctahedronGeometry(0.68, 0));
  const sphereGeo = regGeo(new THREE.SphereGeometry(0.68, 16, 14));
  const torusRingGeo = regGeo(new THREE.TorusGeometry(0.95, 0.085, 8, 24));
  const largeRingGeo = regGeo(new THREE.TorusGeometry(1.48, 0.11, 10, 28));
  const coinGeo = regGeo(new THREE.CylinderGeometry(0.54, 0.54, 0.16, 18));
  coinGeo.rotateX(Math.PI * 0.5);
  const fuelDrumGeo = regGeo(new THREE.CylinderGeometry(0.56, 0.62, 1.32, 14));
  const fuelCapGeo = regGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.26, 10));
  const fuelRingGeo = regGeo(new THREE.TorusGeometry(1.38, 0.12, 8, 26));
  const badSpikeGeo = regGeo(new THREE.IcosahedronGeometry(0.72, 0));
  const beaconShaftGeo = regGeo(new THREE.CylinderGeometry(0.22, 0.55, 11.5, 10, 1, true));
  const vaultChestGeo = regGeo(new THREE.BoxGeometry(1.5, 1.0, 1.1));
  const vaultLidGeo = regGeo(new THREE.BoxGeometry(1.58, 0.26, 1.18));
  const vaultStarGeo = regGeo(new THREE.OctahedronGeometry(0.52, 0));
  const groundHaloGeo = regGeo(new THREE.RingGeometry(0.68, 1.08, 22));
  groundHaloGeo.rotateX(-Math.PI * 0.5);

  // Shared stylized materials
  const whiteCoreMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
    }),
  );
  const darkMetalMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2c3a,
      roughness: 0.42,
      metalness: 0.62,
    }),
  );
  const brassMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4b938,
      emissive: 0x99650a,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      metalness: 0.68,
    }),
  );
  const woodChestMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c4a26,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );

  // Per-kind emissive accent materials cached once
  const kindMats = new Map<PickupKind, THREE.MeshStandardMaterial>();
  const kindRingMats = new Map<PickupKind, THREE.MeshBasicMaterial>();
  (Object.keys(PICKUP_SPECS) as PickupKind[]).forEach((k) => {
    const spec = PICKUP_SPECS[k];
    const isBad = spec.category === 'bad';
    kindMats.set(
      k,
      regMat(
        new THREE.MeshStandardMaterial({
          color: spec.colorNum,
          emissive: spec.colorNum,
          emissiveIntensity: spec.category === 'legendary' ? 1.15 : isBad ? 0.68 : 0.78,
          roughness: spec.kind === 'bubble_wrap' ? 0.14 : 0.26,
          metalness: spec.kind === 'cash_tip' || spec.kind === 'sky_fuel' ? 0.55 : 0.22,
          transparent: spec.kind === 'bubble_wrap',
          opacity: spec.kind === 'bubble_wrap' ? 0.78 : 1.0,
        }),
      ),
    );
    kindRingMats.set(
      k,
      regMat(
        new THREE.MeshBasicMaterial({
          color: spec.colorNum,
          transparent: true,
          opacity: spec.category === 'legendary' ? 0.85 : isBad ? 0.72 : 0.66,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
  });

  const legendaryShaftMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const lowGShaftMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xb18cff,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );

  // -------------------------------------------------------------------------
  // Player-Attached 3D Active Effect Auras (Bubble-Wrap Dome, Apex Halo, Low-G Ring)
  // -------------------------------------------------------------------------
  const playerAuraRoot = new THREE.Group();
  playerAuraRoot.name = 'deliveryPickupPlayerAura';
  root.add(playerAuraRoot);

  // 1. Bubble-Wrap Shield Dome (Custom GLSL Fresnel Iridescent Cushion Shader)
  // Crystal-clear center so vehicle + delivery box stay crisp, luminous soap-bubble rim
  const bubbleDomeGeo = regGeo(new THREE.SphereGeometry(2.38, 32, 22));
  const bubbleDomeMat = regMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorCore: { value: new THREE.Color(0x20d9a3) },
        uColorRim: { value: new THREE.Color(0x9fffe8) },
        uColorIridescent: { value: new THREE.Color(0x74d4ff) },
      },
      vertexShader: `
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalDir = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorCore;
        uniform vec3 uColorRim;
        uniform vec3 uColorIridescent;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;
        void main() {
          float ndotv = abs(dot(normalize(vNormalDir), normalize(vViewDir)));
          float fresnel = pow(1.0 - ndotv, 2.15);
          // Subtle bubble-wrap dimple shimmer band traveling over the dome
          float dimple = 0.5 + 0.5 * sin(vLocalPos.x * 5.2 + uTime * 2.4) * cos(vLocalPos.y * 5.2 - uTime * 1.9) * sin(vLocalPos.z * 5.2 + uTime * 1.6);
          float shimmer = smoothstep(0.55, 0.96, dimple) * 0.34;
          float iridMix = 0.5 + 0.5 * sin(vLocalPos.y * 2.6 + uTime * 3.0 + fresnel * 3.5);
          vec3 rimCol = mix(uColorRim, uColorIridescent, iridMix * 0.52);
          vec3 col = mix(uColorCore, rimCol, clamp(fresnel * 1.15 + shimmer, 0.0, 1.0));
          float alpha = clamp(0.055 + fresnel * 0.64 + shimmer * fresnel * 0.25, 0.04, 0.82);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.NormalBlending,
    }),
  );
  const bubbleDomeMesh = new THREE.Mesh(bubbleDomeGeo, bubbleDomeMat);
  bubbleDomeMesh.position.y = 0.85;
  bubbleDomeMesh.visible = false;
  playerAuraRoot.add(bubbleDomeMesh);

  const bubbleRingGeo = regGeo(new THREE.TorusGeometry(2.38, 0.065, 8, 36));
  bubbleRingGeo.rotateX(Math.PI * 0.5);
  const bubbleRingMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0x7affea,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const bubbleRingMesh = new THREE.Mesh(bubbleRingGeo, bubbleRingMat);
  bubbleRingMesh.position.y = 0.85;
  bubbleRingMesh.visible = false;
  playerAuraRoot.add(bubbleRingMesh);

  // 2. Apex Overdrive Golden Invincible Fresnel Shell + Dual Energy Rings
  const apexShellGeo = regGeo(new THREE.SphereGeometry(2.54, 28, 20));
  const apexShellMat = regMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorGold: { value: new THREE.Color(0xffcf33) },
        uColorFlame: { value: new THREE.Color(0xff8c1a) },
      },
      vertexShader: `
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalDir = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorGold;
        uniform vec3 uColorFlame;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;
        void main() {
          float ndotv = abs(dot(normalize(vNormalDir), normalize(vViewDir)));
          float fresnel = pow(1.0 - ndotv, 2.35);
          float band = 0.5 + 0.5 * sin(vLocalPos.y * 4.5 - uTime * 9.0);
          vec3 col = mix(uColorFlame, uColorGold, clamp(fresnel + band * 0.35, 0.0, 1.0));
          float alpha = clamp(fresnel * (0.42 + band * 0.18), 0.0, 0.56);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      side: THREE.FrontSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const apexShellMesh = new THREE.Mesh(apexShellGeo, apexShellMat);
  apexShellMesh.position.y = 0.9;
  apexShellMesh.visible = false;
  playerAuraRoot.add(apexShellMesh);

  const apexRingGeo = regGeo(new THREE.TorusGeometry(2.58, 0.048, 10, 42));
  const apexRingMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xffd23f,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const apexRingA = new THREE.Mesh(apexRingGeo, apexRingMat);
  apexRingA.position.y = 0.9;
  apexRingA.visible = false;
  playerAuraRoot.add(apexRingA);

  const apexRingB = new THREE.Mesh(apexRingGeo, apexRingMat);
  apexRingB.position.y = 0.9;
  apexRingB.visible = false;
  playerAuraRoot.add(apexRingB);

  // 3. Low-G Thruster Floating Violet Anti-Gravity Ring
  const lowGRingGeo = regGeo(new THREE.TorusGeometry(2.15, 0.09, 8, 32));
  lowGRingGeo.rotateX(Math.PI * 0.5);
  const lowGRingMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xb18cff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const lowGRingMesh = new THREE.Mesh(lowGRingGeo, lowGRingMat);
  lowGRingMesh.position.y = 0.15;
  lowGRingMesh.visible = false;
  playerAuraRoot.add(lowGRingMesh);

  // 4. Magnet Pulse Inward Ring
  const magnetRingGeo = regGeo(new THREE.TorusGeometry(2.6, 0.07, 8, 32));
  magnetRingGeo.rotateX(Math.PI * 0.5);
  const magnetRingMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xff5a8a,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  const magnetRingMesh = new THREE.Mesh(magnetRingGeo, magnetRingMat);
  magnetRingMesh.position.y = 0.65;
  magnetRingMesh.visible = false;
  playerAuraRoot.add(magnetRingMesh);

  let records: PickupMeshRecord[] = [];
  const recordById = new Map<string, PickupMeshRecord>();

  const buildMeshForEntity = (e: WorldPickupEntity): PickupMeshRecord => {
    const group = new THREE.Group();
    group.position.set(e.x, e.y, e.z);
    const spinNode = new THREE.Group();
    group.add(spinNode);

    const mat = kindMats.get(e.kind)!;
    const ringMat = kindRingMats.get(e.kind)!;
    let ringNode: THREE.Object3D | null = null;

    if (e.kind === 'sky_fuel') {
      // Unmistakable floating golden-amber Aviation Fuel Canister inside a rotating aero ring
      const drum = new THREE.Mesh(fuelDrumGeo, mat);
      spinNode.add(drum);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.22, 14), darkMetalMat);
      sharedGeos.push(band.geometry);
      spinNode.add(band);
      const cap = new THREE.Mesh(fuelCapGeo, brassMat);
      cap.position.y = 0.74;
      spinNode.add(cap);
      const ring = new THREE.Mesh(fuelRingGeo, ringMat);
      group.add(ring);
      ringNode = ring;
    } else if (e.kind === 'cash_tip') {
      const coin = new THREE.Mesh(coinGeo, mat);
      spinNode.add(coin);
      const inner = new THREE.Mesh(octGeo, whiteCoreMat);
      inner.scale.setScalar(0.32);
      spinNode.add(inner);
    } else if (e.kind === 'bubble_wrap') {
      const bubble = new THREE.Mesh(sphereGeo, mat);
      bubble.scale.setScalar(1.18);
      spinNode.add(bubble);
      const core = new THREE.Mesh(octGeo, whiteCoreMat);
      core.scale.setScalar(0.45);
      spinNode.add(core);
      const ring = new THREE.Mesh(torusRingGeo, ringMat);
      ring.rotation.x = Math.PI * 0.5;
      group.add(ring);
      ringNode = ring;
    } else if (e.kind === 'apex_overdrive' || e.kind === 'low_g_thruster') {
      // Rare Legendary: large prismatic crystal + dual rings + skyward beacon shaft
      const crystal = new THREE.Mesh(octGeo, mat);
      crystal.scale.set(1.25, 1.85, 1.25);
      spinNode.add(crystal);
      const ringA = new THREE.Mesh(largeRingGeo, ringMat);
      const ringB = new THREE.Mesh(largeRingGeo, whiteCoreMat);
      ringB.rotation.x = Math.PI * 0.5;
      ringB.scale.setScalar(0.84);
      const ringCluster = new THREE.Group();
      ringCluster.add(ringA, ringB);
      group.add(ringCluster);
      ringNode = ringCluster;

      const shaft = new THREE.Mesh(
        beaconShaftGeo,
        e.kind === 'apex_overdrive' ? legendaryShaftMat : lowGShaftMat,
      );
      shaft.position.y = 5.4;
      group.add(shaft);
    } else if (e.kind === 'sunburst_vault') {
      // Hidden Off-Route Sunburst Vault Chest + Floating Gold Star Seal
      const base = new THREE.Mesh(vaultChestGeo, woodChestMat);
      base.position.y = -0.35;
      group.add(base);
      const lid = new THREE.Mesh(vaultLidGeo, brassMat);
      lid.position.y = 0.24;
      group.add(lid);
      const star = new THREE.Mesh(vaultStarGeo, mat);
      star.position.y = 1.25;
      star.scale.set(1.1, 1.45, 1.1);
      spinNode.add(star);
      const ring = new THREE.Mesh(largeRingGeo, ringMat);
      ring.position.y = 1.25;
      ring.rotation.x = Math.PI * 0.5;
      group.add(ring);
      ringNode = ring;
      const shaft = new THREE.Mesh(beaconShaftGeo, legendaryShaftMat);
      shaft.position.y = 5.5;
      group.add(shaft);
    } else if (PICKUP_SPECS[e.kind].category === 'bad') {
      // Cautionary spiky hazard orb with dark core & warning ring
      const spike = new THREE.Mesh(badSpikeGeo, mat);
      spinNode.add(spike);
      const core = new THREE.Mesh(sphereGeo, darkMetalMat);
      core.scale.setScalar(0.76);
      spinNode.add(core);
      const ring = new THREE.Mesh(torusRingGeo, ringMat);
      ring.rotation.x = Math.PI * 0.5;
      group.add(ring);
      ringNode = ring;
    } else {
      // Nitro Cell & Magnet Pulse
      const core = new THREE.Mesh(octGeo, mat);
      core.scale.set(0.95, 1.3, 0.95);
      spinNode.add(core);
      const ring = new THREE.Mesh(torusRingGeo, ringMat);
      group.add(ring);
      ringNode = ring;
    }

    let groundHalo: THREE.Mesh | null = null;
    if (!e.isAerial) {
      groundHalo = new THREE.Mesh(groundHaloGeo, ringMat);
      groundHalo.position.y = -0.88;
      group.add(groundHalo);
    }

    worldGroup.add(group);
    return {
      entityId: e.id,
      kind: e.kind,
      group,
      spinNode,
      ringNode,
      groundHalo,
    };
  };

  const clearWorldMeshes = () => {
    while (worldGroup.children.length > 0) {
      worldGroup.remove(worldGroup.children[0]);
    }
    records = [];
    recordById.clear();
  };

  const setEntities = (entities: readonly WorldPickupEntity[]) => {
    clearWorldMeshes();
    for (let i = 0; i < entities.length; i += 1) {
      const rec = buildMeshForEntity(entities[i]);
      records.push(rec);
      recordById.set(rec.entityId, rec);
    }
  };

  const setVisible = (visible: boolean) => {
    root.visible = visible;
  };

  const update = (
    elapsed: number,
    entities: readonly WorldPickupEntity[],
    playerX: number,
    playerY: number,
    playerZ: number,
    mods: ActivePickupModifiers,
    showSkyFuelHighlight: boolean,
  ) => {
    if (!root.visible) return;

    for (let i = 0; i < entities.length; i += 1) {
      const e = entities[i];
      const rec = recordById.get(e.id);
      if (!rec) continue;
      rec.group.visible = !e.collected;
      if (e.collected) continue;

      const dx = e.x - playerX;
      const dz = e.z - playerZ;
      const horizDistSq = dx * dx + dz * dz;
      const nearFactor = horizDistSq < 324 ? Math.max(0, 1 - Math.sqrt(horizDistSq) / 18) : 0;

      const bob = Math.sin(elapsed * 2.8 + e.phase) * (e.isAerial ? 0.45 : 0.24);
      rec.group.position.set(e.x, e.y + bob, e.z);
      const spinRate = (e.category === 'legendary' ? 2.6 : 2.0) + nearFactor * 2.8;
      rec.spinNode.rotation.y = elapsed * spinRate + e.phase;
      rec.spinNode.rotation.x = Math.sin(elapsed * 2.1 + e.phase) * (0.12 + nearFactor * 0.14);

      const anticipationScale = 1 + nearFactor * (0.18 + Math.sin(elapsed * 12 + e.phase) * 0.05);

      if (rec.groundHalo) {
        rec.groundHalo.position.y = -0.88 - bob;
        const haloScale = 0.85 + Math.sin(elapsed * 3.8 + e.phase) * 0.14 + nearFactor * 0.32;
        rec.groundHalo.scale.setScalar(haloScale);
        rec.groundHalo.rotation.y = elapsed * 1.4 + e.phase;
      }

      if (rec.ringNode) {
        if (e.kind === 'sky_fuel') {
          rec.ringNode.rotation.y = -elapsed * 1.8 + e.phase;
          rec.ringNode.rotation.x = Math.sin(elapsed * 1.6 + e.phase) * 0.28;
          const fuelScale =
            (showSkyFuelHighlight ? 1.24 + Math.sin(elapsed * 4.5) * 0.08 : 0.94) *
            anticipationScale;
          rec.group.scale.setScalar(fuelScale);
        } else if (e.category === 'legendary') {
          rec.ringNode.rotation.y = -elapsed * 2.3;
          rec.ringNode.rotation.z = elapsed * 1.5;
          rec.group.scale.setScalar(anticipationScale);
        } else {
          rec.ringNode.rotation.z = elapsed * (2.0 + nearFactor * 2.4) + e.phase;
          rec.group.scale.setScalar(anticipationScale);
        }
      } else {
        rec.group.scale.setScalar(anticipationScale);
      }
    }

    // Update player-attached 3D active auras
    playerAuraRoot.position.set(playerX, playerY, playerZ);

    bubbleDomeMesh.visible = mods.bubbleWrapActive;
    bubbleRingMesh.visible = mods.bubbleWrapActive;
    if (mods.bubbleWrapActive) {
      bubbleDomeMat.uniforms.uTime.value = elapsed;
      const pulse = 1.0 + Math.sin(elapsed * 4.8) * 0.035;
      bubbleDomeMesh.scale.setScalar(pulse);
      bubbleDomeMesh.rotation.y = elapsed * 0.42;
      bubbleRingMesh.rotation.z = elapsed * 1.8;
    }

    apexShellMesh.visible = mods.apexActive;
    apexRingA.visible = mods.apexActive;
    apexRingB.visible = mods.apexActive;
    if (mods.apexActive) {
      apexShellMat.uniforms.uTime.value = elapsed;
      const apexPulse = 1.0 + Math.sin(elapsed * 7.5) * 0.04;
      apexShellMesh.scale.setScalar(apexPulse);
      apexRingA.rotation.x = elapsed * 3.8;
      apexRingA.rotation.y = elapsed * 2.4;
      apexRingB.rotation.x = -elapsed * 2.9;
      apexRingB.rotation.z = elapsed * 3.4;
    }

    lowGRingMesh.visible = mods.lowGActive;
    if (mods.lowGActive) {
      const floatPulse = 1.0 + Math.sin(elapsed * (mods.lowGWarning ? 14 : 5)) * 0.08;
      lowGRingMesh.scale.setScalar(floatPulse);
      lowGRingMesh.position.y = 0.25 + Math.sin(elapsed * 3.6) * 0.16;
      lowGRingMat.opacity = mods.lowGWarning ? 0.38 + Math.abs(Math.sin(elapsed * 14)) * 0.55 : 0.78;
    }

    magnetRingMesh.visible = mods.magnetActive;
    if (mods.magnetActive) {
      const phase = 1 - ((elapsed * 1.65) % 1);
      magnetRingMesh.scale.setScalar(0.55 + phase * 1.25);
      magnetRingMat.opacity = (1 - phase) * 0.62;
    }
  };

  const dispose = () => {
    clearWorldMeshes();
    sharedGeos.forEach((g) => g.dispose());
    sharedMats.forEach((m) => m.dispose());
  };

  return {
    root,
    setEntities,
    setVisible,
    update,
    dispose,
  };
}
