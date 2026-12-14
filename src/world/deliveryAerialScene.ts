import * as THREE from 'three';
import {
  getAerialObstacles,
  type AerialObstacleSpec,
  type DroneChargeAnchor,
} from '../game/deliveryAerialPhysics';

// ---------------------------------------------------------------------------
// Skyline Courier — Task 5 3D Aerial Scene Layer
//  1. Altitude-tiered obstacles (only shown during Aerial Delivery runs):
//     - Low Band: Vermilion & cedar Timber Sky-Arches with fluttering banner flags
//     - Mid Band: Striped Lantern Hot-Air Balloons gently bobbing
//     - High Band: Spinning Cobalt-Amber Storm Buoys marking the altitude ceiling
//  2. Drone Inductive Wireless Electric Arc:
//     - Real-time animated crackling dual-strand 3D lightning bolt + glowing
//       source/receiver spark orbs snapping between powerlines/streetlights/glass
//       rooftops and the Drone chassis.
//  Zero per-frame heap allocations inside `update()`; complete GPU `dispose()`.
// ---------------------------------------------------------------------------

interface AnimatedObstacleEntry {
  readonly spec: AerialObstacleSpec;
  readonly group: THREE.Group;
  readonly spinner?: THREE.Object3D;
}

export interface DeliveryAerialSceneHandle {
  readonly root: THREE.Group;
  setObstaclesVisible: (visible: boolean) => void;
  updateObstacles: (elapsed: number) => void;
  updateDroneArc: (
    active: boolean,
    anchor: DroneChargeAnchor | null,
    droneX: number,
    droneY: number,
    droneZ: number,
    elapsed: number,
  ) => void;
  isArcVisible: () => boolean;
  dispose: () => void;
}

const ARC_SEGMENTS = 14;

export function createDeliveryAerialScene(): DeliveryAerialSceneHandle {
  const root = new THREE.Group();
  root.name = 'DeliveryAerialScene';

  const obstaclesGroup = new THREE.Group();
  obstaclesGroup.visible = false;
  root.add(obstaclesGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared materials
  const cedarMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x6b442a }));
  const vermilionMat = trackMat(new THREE.MeshLambertMaterial({ color: 0xd14933 }));
  const goldMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xffd15c }),
  );
  const balloonBodyAMat = trackMat(new THREE.MeshLambertMaterial({ color: 0xe86c4a }));
  const balloonBodyBMat = trackMat(new THREE.MeshLambertMaterial({ color: 0xf7e7c4 }));
  const basketMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x7c5432 }));
  const buoyCoreMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x203b57 }));
  const buoyRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffb32c,
      transparent: true,
      opacity: 0.85,
    }),
  );
  const buoyBeaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x3bf0ff }));

  // Shared geometries
  const archPostGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.42, 11.5, 7));
  const archBeamGeo = trackGeo(new THREE.BoxGeometry(10.8, 0.85, 0.95));
  const archCapGeo = trackGeo(new THREE.BoxGeometry(11.8, 0.45, 1.35));
  const pennantGeo = trackGeo(new THREE.BoxGeometry(0.9, 1.25, 0.14));

  const balloonSphereGeo = trackGeo(new THREE.SphereGeometry(4.1, 14, 10));
  const balloonBandGeo = trackGeo(new THREE.TorusGeometry(4.06, 0.24, 6, 18));
  const basketGeo = trackGeo(new THREE.BoxGeometry(1.8, 1.4, 1.8));
  const ropeGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 5));

  const buoyCoreGeo = trackGeo(new THREE.OctahedronGeometry(2.3, 0));
  const buoyRingGeo = trackGeo(new THREE.TorusGeometry(4.4, 0.26, 7, 22));
  const buoyAntennaGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 4.4, 6));

  const entries: AnimatedObstacleEntry[] = [];
  const specs = getAerialObstacles();

  for (let i = 0; i < specs.length; i += 1) {
    const spec = specs[i];
    const g = new THREE.Group();
    g.position.set(spec.x, spec.y, spec.z);
    g.rotation.y = spec.yaw;

    if (spec.kind === 'sky-arch') {
      // Twin cedar pillars reaching down toward ground + vermilion torii-inspired lintel beam
      const leftPost = new THREE.Mesh(archPostGeo, cedarMat);
      leftPost.position.set(-4.8, -5.2, 0);
      g.add(leftPost);

      const rightPost = new THREE.Mesh(archPostGeo, cedarMat);
      rightPost.position.set(4.8, -5.2, 0);
      g.add(rightPost);

      const beam = new THREE.Mesh(archBeamGeo, vermilionMat);
      beam.position.set(0, 0, 0);
      g.add(beam);

      const topCap = new THREE.Mesh(archCapGeo, cedarMat);
      topCap.position.set(0, 0.72, 0);
      g.add(topCap);

      // 3 golden warning pennants hung just below crossbeam
      for (let p = -1; p <= 1; p += 1) {
        const flag = new THREE.Mesh(pennantGeo, goldMat);
        flag.position.set(p * 2.5, -0.95, 0);
        g.add(flag);
      }

      entries.push({ spec, group: g });
    } else if (spec.kind === 'lantern-balloon') {
      const envelope = new THREE.Mesh(
        balloonSphereGeo,
        i % 2 === 0 ? balloonBodyAMat : balloonBodyBMat,
      );
      envelope.scale.set(1, 1.18, 1);
      g.add(envelope);

      const equator = new THREE.Mesh(balloonBandGeo, goldMat);
      equator.rotation.x = Math.PI * 0.5;
      g.add(equator);

      const basket = new THREE.Mesh(basketGeo, basketMat);
      basket.position.set(0, -6.4, 0);
      g.add(basket);

      for (const sx of [-0.75, 0.75]) {
        const rope = new THREE.Mesh(ropeGeo, cedarMat);
        rope.position.set(sx, -4.8, 0);
        g.add(rope);
      }

      entries.push({ spec, group: g });
    } else {
      // High-Band Storm Buoy with spinning golden-cyan warning rings
      const core = new THREE.Mesh(buoyCoreGeo, buoyCoreMat);
      g.add(core);

      const antenna = new THREE.Mesh(buoyAntennaGeo, buoyBeaconMat);
      g.add(antenna);

      const ringPivot = new THREE.Group();
      const ringA = new THREE.Mesh(buoyRingGeo, buoyRingMat);
      ringA.rotation.x = Math.PI * 0.5;
      ringPivot.add(ringA);

      const ringB = new THREE.Mesh(buoyRingGeo, buoyBeaconMat);
      ringB.rotation.y = Math.PI * 0.5;
      ringB.scale.setScalar(0.84);
      ringPivot.add(ringB);
      g.add(ringPivot);

      entries.push({ spec, group: g, spinner: ringPivot });
    }

    obstaclesGroup.add(g);
  }

  // -------------------------------------------------------------------------
  // Drone Inductive Wireless Electric Arc (3-Strand Crackling Plasma + Rings)
  // -------------------------------------------------------------------------
  const arcGroup = new THREE.Group();
  arcGroup.visible = false;
  root.add(arcGroup);

  const mainPositions = new Float32Array((ARC_SEGMENTS + 1) * 3);
  const subPositions = new Float32Array((ARC_SEGMENTS + 1) * 3);
  const tertiaryPositions = new Float32Array((ARC_SEGMENTS + 1) * 3);

  const mainArcGeo = trackGeo(new THREE.BufferGeometry());
  mainArcGeo.setAttribute('position', new THREE.BufferAttribute(mainPositions, 3));
  const subArcGeo = trackGeo(new THREE.BufferGeometry());
  subArcGeo.setAttribute('position', new THREE.BufferAttribute(subPositions, 3));
  const tertiaryArcGeo = trackGeo(new THREE.BufferGeometry());
  tertiaryArcGeo.setAttribute('position', new THREE.BufferAttribute(tertiaryPositions, 3));

  const mainArcMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
    }),
  );
  const subArcMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x26e8ff,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const tertiaryArcMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x7c8cff,
      transparent: true,
      opacity: 0.72,
    }),
  );

  const mainArcLine = new THREE.Line(mainArcGeo, mainArcMat);
  mainArcLine.frustumCulled = false;
  arcGroup.add(mainArcLine);

  const subArcLine = new THREE.Line(subArcGeo, subArcMat);
  subArcLine.frustumCulled = false;
  arcGroup.add(subArcLine);

  const tertiaryArcLine = new THREE.Line(tertiaryArcGeo, tertiaryArcMat);
  tertiaryArcLine.frustumCulled = false;
  arcGroup.add(tertiaryArcLine);

  const sparkGeo = trackGeo(new THREE.SphereGeometry(0.48, 10, 8));
  const sparkMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x74faff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const sourceSpark = new THREE.Mesh(sparkGeo, sparkMat);
  const droneSpark = new THREE.Mesh(sparkGeo, sparkMat);
  arcGroup.add(sourceSpark);
  arcGroup.add(droneSpark);

  // Two pulsing induction rings gliding from the power source straight into the Drone
  const midRingGeo = trackGeo(new THREE.TorusGeometry(0.68, 0.08, 8, 22));
  const midRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x3ef3ff,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const arcMidRingA = new THREE.Mesh(midRingGeo, midRingMat);
  const arcMidRingB = new THREE.Mesh(midRingGeo, midRingMat);
  arcGroup.add(arcMidRingA);
  arcGroup.add(arcMidRingB);
  const tmpRingLookTarget = new THREE.Vector3();

  const setObstaclesVisible = (visible: boolean): void => {
    obstaclesGroup.visible = visible;
  };

  const updateObstacles = (elapsed: number): void => {
    if (!obstaclesGroup.visible) return;
    for (let i = 0; i < entries.length; i += 1) {
      const e = entries[i];
      if (e.spec.kind === 'lantern-balloon') {
        e.group.position.y = e.spec.y + Math.sin(elapsed * 0.95 + e.spec.phase) * 1.35;
        e.group.rotation.y = e.spec.yaw + elapsed * 0.14;
      } else if (e.spec.kind === 'storm-buoy') {
        e.group.position.y = e.spec.y + Math.cos(elapsed * 1.45 + e.spec.phase) * 0.85;
        if (e.spinner) {
          e.spinner.rotation.y = elapsed * 1.85 + e.spec.phase;
          e.spinner.rotation.z = Math.sin(elapsed * 2.1 + e.spec.phase) * 0.35;
        }
      }
    }
  };

  const updateDroneArc = (
    active: boolean,
    anchor: DroneChargeAnchor | null,
    droneX: number,
    droneY: number,
    droneZ: number,
    elapsed: number,
  ): void => {
    if (!active || !anchor) {
      arcGroup.visible = false;
      return;
    }

    arcGroup.visible = true;
    const ax = anchor.x;
    const ay = anchor.y;
    const az = anchor.z;

    const dx = droneX - ax;
    const dy = droneY - ay;
    const dz = droneZ - az;
    const dist = Math.max(0.5, Math.hypot(dx, dy, dz));
    const jitterAmp = Math.min(1.15, 0.22 + dist * 0.055);

    // Deterministic high-frequency lightning crackle step (~24Hz snap)
    const snapSeed = Math.floor(elapsed * 24);

    for (let i = 0; i <= ARC_SEGMENTS; i += 1) {
      const t = i / ARC_SEGMENTS;
      const env = Math.sin(t * Math.PI); // pinned cleanly at both endpoints!
      const bx = ax + dx * t;
      const by = ay + dy * t;
      const bz = az + dz * t;

      const n1 = Math.sin(snapSeed * 12.7 + i * 3.17);
      const n2 = Math.cos(snapSeed * 19.3 + i * 4.41);
      const n3 = Math.sin(snapSeed * 8.9 + i * 5.73);

      const idx = i * 3;
      mainPositions[idx] = bx + n1 * jitterAmp * env;
      mainPositions[idx + 1] = by + n2 * jitterAmp * 0.85 * env;
      mainPositions[idx + 2] = bz + n3 * jitterAmp * env;

      subPositions[idx] = bx - n2 * jitterAmp * 1.25 * env;
      subPositions[idx + 1] = by + n3 * jitterAmp * 1.05 * env;
      subPositions[idx + 2] = bz + n1 * jitterAmp * 1.25 * env;

      tertiaryPositions[idx] = bx + n3 * jitterAmp * 1.55 * env;
      tertiaryPositions[idx + 1] = by - n1 * jitterAmp * 1.15 * env;
      tertiaryPositions[idx + 2] = bz - n2 * jitterAmp * 1.55 * env;
    }

    (mainArcGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (subArcGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (tertiaryArcGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    const sparkPulse = 0.84 + Math.sin(elapsed * 28) * 0.34;
    sourceSpark.position.set(ax, ay, az);
    sourceSpark.scale.setScalar(sparkPulse * 1.22);
    droneSpark.position.set(droneX, droneY, droneZ);
    droneSpark.scale.setScalar(sparkPulse * 0.92);

    // Glide two magnetic induction rings from anchor -> drone
    tmpRingLookTarget.set(droneX, droneY, droneZ);
    const phaseA = (elapsed * 1.85) % 1;
    const phaseB = (elapsed * 1.85 + 0.5) % 1;
    arcMidRingA.position.set(ax + dx * phaseA, ay + dy * phaseA, az + dz * phaseA);
    arcMidRingA.lookAt(tmpRingLookTarget);
    arcMidRingA.scale.setScalar(0.65 + Math.sin(phaseA * Math.PI) * 0.68);
    arcMidRingB.position.set(ax + dx * phaseB, ay + dy * phaseB, az + dz * phaseB);
    arcMidRingB.lookAt(tmpRingLookTarget);
    arcMidRingB.scale.setScalar(0.65 + Math.sin(phaseB * Math.PI) * 0.68);
  };

  const isArcVisible = (): boolean => arcGroup.visible;

  const dispose = (): void => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    root.clear();
  };

  return {
    root,
    setObstaclesVisible,
    updateObstacles,
    updateDroneArc,
    isArcVisible,
    dispose,
  };
}
