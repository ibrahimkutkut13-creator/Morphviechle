import * as THREE from 'three';
import type { DeliveryTrafficCar } from '../game/deliveryWorldPhysics';

// ---------------------------------------------------------------------------
// Skyline Courier — Stylized 3D Ambient Village Traffic Scene
// Renders moving sedans & bakery/tea courier vans cruising along the widened
// cobblestone road network with headlights, roof parcels, and spinning wheels.
// Zero per-frame allocations inside `sync()`; complete GPU disposal.
// ---------------------------------------------------------------------------

interface TrafficMeshEntry {
  readonly id: string;
  readonly group: THREE.Group;
  readonly bodyNode: THREE.Group;
  readonly wheels: THREE.Mesh[];
  readonly bodyMat: THREE.MeshStandardMaterial;
  readonly phase: number;
}

export interface DeliveryTrafficSceneHandle {
  readonly root: THREE.Group;
  setVisible: (visible: boolean) => void;
  sync: (
    cars: readonly DeliveryTrafficCar[],
    groundHeightAt: (x: number, z: number) => number,
    elapsed?: number,
  ) => void;
  dispose: () => void;
}

export function createDeliveryTrafficScene(
  initialCars: readonly DeliveryTrafficCar[],
): DeliveryTrafficSceneHandle {
  const root = new THREE.Group();
  root.name = 'deliveryTrafficRoot';
  root.visible = false;

  // Shared geometries across all ambient traffic cars
  const sedanBodyGeo = new THREE.BoxGeometry(1.72, 0.62, 3.2);
  const sedanCabinGeo = new THREE.BoxGeometry(1.48, 0.56, 1.56);
  const vanBodyGeo = new THREE.BoxGeometry(1.82, 1.08, 3.45);
  const vanHoodGeo = new THREE.BoxGeometry(1.68, 0.54, 0.78);
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12);
  wheelGeo.rotateZ(Math.PI * 0.5);
  const hubcapGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.26, 10);
  hubcapGeo.rotateZ(Math.PI * 0.5);
  const lampGeo = new THREE.BoxGeometry(0.28, 0.16, 0.08);
  const windshieldGeo = new THREE.BoxGeometry(1.44, 0.42, 0.08);
  const parcelGeo = new THREE.BoxGeometry(0.62, 0.36, 0.62);
  const shadowGeo = new THREE.CircleGeometry(1.95, 18);
  shadowGeo.rotateX(-Math.PI * 0.5);
  shadowGeo.scale(0.68, 1, 1.15);
  const beamGeo = new THREE.ConeGeometry(0.72, 3.4, 10, 1, true);
  beamGeo.rotateX(Math.PI * 0.5);
  beamGeo.translate(0, 0, -1.7);

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x263442,
    roughness: 0.72,
    metalness: 0.15,
  });
  const hubcapMat = new THREE.MeshStandardMaterial({
    color: 0xdbe6f2,
    roughness: 0.26,
    metalness: 0.72,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x89c4e1,
    roughness: 0.18,
    metalness: 0.35,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff7d4,
    emissive: 0xffe082,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff1b8,
    transparent: true,
    opacity: 0.13,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xe64545,
    emissive: 0xd93030,
    emissiveIntensity: 0.95,
    roughness: 0.3,
  });
  const cargoBoxMat = new THREE.MeshStandardMaterial({
    color: 0xd9a66c,
    roughness: 0.78,
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x162433,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });

  const entries = new Map<string, TrafficMeshEntry>();

  for (let i = 0; i < initialCars.length; i += 1) {
    const car = initialCars[i];
    const g = new THREE.Group();
    const bodyNode = new THREE.Group();
    g.add(bodyNode);

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.04;
    g.add(shadow);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: car.colorHex,
      roughness: 0.28,
      metalness: 0.2,
    });

    if (car.style === 'van') {
      const vanBody = new THREE.Mesh(vanBodyGeo, bodyMat);
      vanBody.position.set(0, 0.88, 0.12);
      vanBody.castShadow = true;
      bodyNode.add(vanBody);

      const hood = new THREE.Mesh(vanHoodGeo, bodyMat);
      hood.position.set(0, 0.6, -1.62);
      bodyNode.add(hood);

      const wind = new THREE.Mesh(windshieldGeo, glassMat);
      wind.position.set(0, 1.06, -1.58);
      bodyNode.add(wind);

      const box = new THREE.Mesh(parcelGeo, cargoBoxMat);
      box.position.set(0, 1.6, 0.32);
      bodyNode.add(box);
    } else {
      const chassis = new THREE.Mesh(sedanBodyGeo, bodyMat);
      chassis.position.set(0, 0.62, 0);
      chassis.castShadow = true;
      bodyNode.add(chassis);

      const cabin = new THREE.Mesh(sedanCabinGeo, bodyMat);
      cabin.position.set(0, 1.14, 0.14);
      cabin.castShadow = true;
      bodyNode.add(cabin);

      const wind = new THREE.Mesh(windshieldGeo, glassMat);
      wind.position.set(0, 1.12, -0.62);
      wind.rotation.x = -0.25;
      bodyNode.add(wind);
    }

    // Headlights + soft warm volumetric beam cones & Taillights
    const fl = new THREE.Mesh(lampGeo, headlightMat);
    fl.position.set(-0.56, 0.64, -1.62);
    bodyNode.add(fl);
    const fr = new THREE.Mesh(lampGeo, headlightMat);
    fr.position.set(0.56, 0.64, -1.62);
    bodyNode.add(fr);

    const beamL = new THREE.Mesh(beamGeo, beamMat);
    beamL.position.set(-0.56, 0.56, -1.66);
    beamL.rotation.x = -0.08;
    bodyNode.add(beamL);
    const beamR = new THREE.Mesh(beamGeo, beamMat);
    beamR.position.set(0.56, 0.56, -1.66);
    beamR.rotation.x = -0.08;
    bodyNode.add(beamR);

    const rl = new THREE.Mesh(lampGeo, tailMat);
    rl.position.set(-0.56, 0.66, 1.64);
    bodyNode.add(rl);
    const rr = new THREE.Mesh(lampGeo, tailMat);
    rr.position.set(0.56, 0.66, 1.64);
    bodyNode.add(rr);

    // 4 spinning wheels with metallic alloy hubcaps
    const wheels: THREE.Mesh[] = [];
    const wheelOffsets: ReadonlyArray<readonly [number, number, number]> = [
      [-0.88, 0.32, -1.04],
      [0.88, 0.32, -1.04],
      [-0.88, 0.32, 1.06],
      [0.88, 0.32, 1.06],
    ];
    for (const [wx, wy, wz] of wheelOffsets) {
      const w = new THREE.Mesh(wheelGeo, darkTrimMat);
      w.position.set(wx, wy, wz);
      const hub = new THREE.Mesh(hubcapGeo, hubcapMat);
      w.add(hub);
      g.add(w);
      wheels.push(w);
    }

    root.add(g);
    entries.set(car.id, { id: car.id, group: g, bodyNode, wheels, bodyMat, phase: i * 1.37 });
  }

  const setVisible = (visible: boolean): void => {
    root.visible = visible;
  };

  const sync = (
    cars: readonly DeliveryTrafficCar[],
    groundHeightAt: (x: number, z: number) => number,
    elapsed = 0,
  ): void => {
    if (!root.visible) return;
    for (let i = 0; i < cars.length; i += 1) {
      const car = cars[i];
      const entry = entries.get(car.id);
      if (!entry) continue;

      const yC = groundHeightAt(car.x, car.z);
      const fx = -Math.sin(car.yaw);
      const fz = -Math.cos(car.yaw);
      const yFwd = groundHeightAt(car.x + fx * 1.4, car.z + fz * 1.4);
      const yBack = groundHeightAt(car.x - fx * 1.4, car.z - fz * 1.4);
      const pitch = Math.atan2(yFwd - yBack, 2.8);

      entry.group.position.set(car.x, yC + 0.04, car.z);
      entry.group.rotation.order = 'YXZ';
      entry.group.rotation.set(pitch, car.yaw, 0);

      // Lively subtle cobblestone suspension bob & gentle chassis sway
      entry.bodyNode.position.y = Math.sin(elapsed * 9.5 + entry.phase) * 0.028;
      entry.bodyNode.rotation.z = Math.cos(elapsed * 4.8 + entry.phase) * 0.016;

      for (let w = 0; w < entry.wheels.length; w += 1) {
        entry.wheels[w].rotation.x = -car.wheelAngle;
      }
    }
  };

  const dispose = (): void => {
    sedanBodyGeo.dispose();
    sedanCabinGeo.dispose();
    vanBodyGeo.dispose();
    vanHoodGeo.dispose();
    wheelGeo.dispose();
    hubcapGeo.dispose();
    lampGeo.dispose();
    windshieldGeo.dispose();
    parcelGeo.dispose();
    shadowGeo.dispose();
    beamGeo.dispose();
    darkTrimMat.dispose();
    hubcapMat.dispose();
    glassMat.dispose();
    headlightMat.dispose();
    beamMat.dispose();
    tailMat.dispose();
    cargoBoxMat.dispose();
    shadowMat.dispose();
    entries.forEach((e) => e.bodyMat.dispose());
    entries.clear();
  };

  return { root, setVisible, sync, dispose };
}
