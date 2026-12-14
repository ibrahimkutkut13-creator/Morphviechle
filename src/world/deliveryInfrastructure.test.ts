import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DELIVERY_WORLD_Y_OFFSET,
  findNearestChargeNode,
  findShortestCottagePath,
  getDeliveryAlleys,
  getDeliveryBumps,
  getDeliveryChargeNodes,
  getDeliveryCottageById,
  getDeliveryCottages,
  getDeliveryPowerlines,
  getDeliveryRoads,
  getDeliveryStreetlights,
  getDistanceToDeliveryRoad,
  isPointInDeliveryClearZone,
  sampleGladeMeshSurfaceY,
} from './deliveryInfrastructure';
import { createDeliveryInfrastructure } from './deliveryInfrastructureScene';
import {
  GLADE_WATER_LEVEL,
  getGladeLandmarkAnchors,
  isPointInGladeWater,
} from './gladeBiomes';
import { generateGladePlacements } from './gladeLevel';

test('All 10 delivery cottages span all 5 biomes, sit on dry gentle terrain, avoid landmarks, and include 4 sunlit glass roofs', () => {
  const cottages = getDeliveryCottages();
  assert.equal(cottages.length, 10, 'Expected 10 delivery cottages across the Autumn Glade');

  const biomes = new Set(cottages.map((c) => c.biome));
  assert.equal(biomes.size, 5, `Expected cottages across all 5 biomes, found: ${[...biomes].join(', ')}`);

  const sunlitRoofs = cottages.filter((c) => c.hasSunlitGlassRoof);
  assert.ok(
    sunlitRoofs.length >= 4,
    `Expected at least 4 sunlit glass roof cottages for drone charging, got ${sunlitRoofs.length}`,
  );

  const landmarks = getGladeLandmarkAnchors();

  for (const c of cottages) {
    assert.equal(
      isPointInGladeWater(c.x, c.z, 0.75),
      false,
      `Cottage ${c.id} at (${c.x}, ${c.z}) must sit cleanly on dry land`,
    );
    assert.equal(
      isPointInGladeWater(c.dropZone.x, c.dropZone.z, 0.55),
      false,
      `Cottage ${c.id} drop zone at (${c.dropZone.x.toFixed(1)}, ${c.dropZone.z.toFixed(1)}) must sit on dry land`,
    );
    assert.ok(
      Math.abs(c.worldY - (c.gladeY + DELIVERY_WORLD_Y_OFFSET)) < 1e-6,
      `Cottage ${c.id} worldY must match gladeY + DELIVERY_WORLD_Y_OFFSET`,
    );

    // Check 4 footprint corners for dry land and reasonable slope
    const hw = c.width * 0.5;
    const hd = c.depth * 0.5;
    const cosY = Math.cos(c.yaw);
    const sinY = Math.sin(c.yaw);
    let minH = Infinity;
    let maxH = -Infinity;
    for (const sx of [-hw, hw]) {
      for (const sz of [-hd, hd]) {
        const wx = c.x + sx * cosY + sz * sinY;
        const wz = c.z - sx * sinY + sz * cosY;
        assert.equal(
          isPointInGladeWater(wx, wz, 0.45),
          false,
          `Cottage ${c.id} corner (${wx.toFixed(1)}, ${wz.toFixed(1)}) dips into water`,
        );
        const h = sampleGladeMeshSurfaceY(wx, wz);
        minH = Math.min(minH, h);
        maxH = Math.max(maxH, h);
      }
    }
    const cornerSpread = maxH - minH;
    assert.ok(
      cornerSpread <= 3.2,
      `Cottage ${c.id} slope spread across footprint too steep (${cornerSpread.toFixed(2)}m)`,
    );

    // Must not encroach on any existing Glade landmark
    for (const lm of landmarks) {
      const dist = Math.hypot(c.x - lm.x, c.z - lm.z);
      assert.ok(
        dist >= lm.clearRadius + 6.0,
        `Cottage ${c.id} too close to landmark ${lm.id} (${dist.toFixed(1)}m)`,
      );
    }
  }

  // Cottages must not overlap each other
  for (let i = 0; i < cottages.length; i += 1) {
    for (let j = i + 1; j < cottages.length; j += 1) {
      const a = cottages[i];
      const b = cottages[j];
      const dist = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(
        dist >= a.clearRadius + b.clearRadius + 8.0,
        `Cottages ${a.id} and ${b.id} overlap or sit too close (${dist.toFixed(1)}m)`,
      );
    }
  }
});

test('Delivery roads, tight alleys, and speed bumps stay on dry land and query cleanly', () => {
  const roads = getDeliveryRoads();
  const alleys = getDeliveryAlleys();
  const bumps = getDeliveryBumps();

  assert.ok(roads.length >= 8, `Expected >=8 delivery roads, got ${roads.length}`);
  assert.ok(alleys.length >= 2, `Expected >=2 tight village alleys, got ${alleys.length}`);
  assert.ok(bumps.length >= 8, `Expected >=8 speed bumps/curbs, got ${bumps.length}`);

  for (const road of roads) {
    assert.ok(road.samples.length >= 6, `Road ${road.id} must have smooth resampled geometry`);
    assert.ok(road.length >= 25, `Road ${road.id} length too short (${road.length.toFixed(1)}m)`);
    for (const pt of road.samples) {
      assert.equal(
        isPointInGladeWater(pt.x, pt.z, 0.2),
        false,
        `Road ${road.id} sample (${pt.x.toFixed(1)}, ${pt.z.toFixed(1)}) clips into water`,
      );
    }
  }

  for (const alley of alleys) {
    assert.ok(
      alley.width >= 4.0 && alley.width <= 4.8,
      `Tight alley ${alley.id} width should be 4.0-4.8m for motorcycle squeezes, got ${alley.width}m`,
    );
  }

  for (const bump of bumps) {
    assert.equal(
      isPointInGladeWater(bump.x, bump.z, 0.3),
      false,
      `Bump ${bump.id} must sit on dry land`,
    );
    const roadHit = getDistanceToDeliveryRoad(bump.x, bump.z);
    assert.ok(
      roadHit.dist < 0.75,
      `Bump ${bump.id} should sit centered on its road (dist=${roadHit.dist.toFixed(2)}m)`,
    );
  }

  // Verify road distance query returns ~0 directly on a road sample
  const samplePt = roads[0].samples[Math.floor(roads[0].samples.length / 2)];
  const hit = getDistanceToDeliveryRoad(samplePt.x, samplePt.z);
  assert.ok(hit.dist < 0.1, `Expected near-zero road distance on centerline, got ${hit.dist}`);
  assert.equal(hit.roadId, roads[0].id);
});

test('Overhead powerlines, streetlights, and sunlit glass roofs form a grounded inductive charge network', () => {
  const powerlines = getDeliveryPowerlines();
  const streetlights = getDeliveryStreetlights();
  const chargeNodes = getDeliveryChargeNodes();

  assert.ok(powerlines.length >= 3, `Expected >=3 powerline runs, got ${powerlines.length}`);
  assert.ok(streetlights.length >= 16, `Expected >=16 village streetlights, got ${streetlights.length}`);

  for (const run of powerlines) {
    assert.ok(run.poles.length >= 4, `Powerline run ${run.id} should span >=4 poles`);
    for (const p of run.poles) {
      assert.equal(
        isPointInGladeWater(p.x, p.z, 0.35),
        false,
        `Utility pole ${p.id} at (${p.x}, ${p.z}) stands in water`,
      );
      assert.ok(p.height >= 8.5, `Utility pole ${p.id} too low (${p.height}m)`);
    }
  }

  for (const lamp of streetlights) {
    assert.equal(
      isPointInGladeWater(lamp.x, lamp.z, 0.4),
      false,
      `Streetlight ${lamp.id} at (${lamp.x.toFixed(1)}, ${lamp.z.toFixed(1)}) stands in water`,
    );
  }

  const roofNodes = chargeNodes.filter((n) => n.kind === 'sunlit-glass-roof');
  const powerNodes = chargeNodes.filter((n) => n.kind === 'powerline');
  const lampNodes = chargeNodes.filter((n) => n.kind === 'streetlight');
  assert.ok(roofNodes.length >= 4, 'Expected >=4 sunlit glass roof charge nodes');
  assert.ok(powerNodes.length >= 20, 'Expected >=20 powerline pole/span charge nodes');
  assert.ok(lampNodes.length >= 16, 'Expected >=16 streetlight charge nodes');

  // Verify powerline span nodes have safe vertical clearance above terrain
  for (const node of powerNodes) {
    const groundY = sampleGladeMeshSurfaceY(node.x, node.z);
    const clearance = node.gladeY - Math.max(groundY, GLADE_WATER_LEVEL);
    assert.ok(
      clearance >= 6.8,
      `Powerline node ${node.id} clearance above terrain too low (${clearance.toFixed(2)}m)`,
    );
  }

  // Verify nearest charge node lookup detects a drone hovering near a sunlit glass roof
  const bakery = getDeliveryCottageById('bridgeview-conservatory');
  assert.ok(bakery && bakery.hasSunlitGlassRoof);
  const found = findNearestChargeNode(bakery.x, bakery.worldY + 7.5, bakery.z);
  assert.ok(found, 'Drone hovering over Bridgeview Sunroom Bakery should detect inductive charge node');
  assert.equal(found.node.kind, 'sunlit-glass-roof');
});

test('Delivery route graph connects every pair of cottages via shortest path', () => {
  const cottages = getDeliveryCottages();
  for (let i = 0; i < cottages.length; i += 1) {
    for (let j = i + 1; j < cottages.length; j += 1) {
      const res = findShortestCottagePath(cottages[i].id, cottages[j].id);
      assert.ok(res, `Expected connected path from ${cottages[i].id} to ${cottages[j].id}`);
      assert.equal(res.path[0], cottages[i].id);
      assert.equal(res.path[res.path.length - 1], cottages[j].id);
      assert.ok(res.totalDistance > 20);
    }
  }
});

test('Glade foliage generator respects delivery clear zones and 3D scene builds & disposes cleanly', () => {
  const cottages = getDeliveryCottages();
  const plan = generateGladePlacements();

  for (const tree of [...plan.liveTreePlacements, ...plan.deadTreePlacements]) {
    if (tree.isForegroundHeroMaple) continue;
    for (const c of cottages) {
      const dist = Math.hypot(tree.x - c.x, tree.z - c.z);
      assert.ok(
        dist >= c.clearRadius,
        `Tree ${tree.modelId} at (${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}) clips cottage ${c.id} (dist=${dist.toFixed(1)}m < ${c.clearRadius}m)`,
      );
    }
    assert.equal(
      isPointInDeliveryClearZone(tree.x, tree.z, 0),
      false,
      `Tree ${tree.modelId} at (${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}) sits inside a delivery clear zone`,
    );
  }

  const ctrl = createDeliveryInfrastructure();
  assert.equal(ctrl.cottageCount, 10);
  assert.ok(ctrl.roadCount >= 8);
  assert.ok(ctrl.streetlightCount >= 16);
  assert.ok(ctrl.powerlineRunCount >= 3);
  ctrl.update(0.016, 1.5, 0.9);
  ctrl.dispose();
});
