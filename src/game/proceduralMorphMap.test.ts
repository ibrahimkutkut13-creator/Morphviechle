import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIZARRE_BIOMES,
  PROC_WORLD_SIZE,
  generateProceduralMorphMap,
} from './proceduralMorphMap';

test('generateProceduralMorphMap is deterministic for a given seed and unique across seeds', () => {
  const a1 = generateProceduralMorphMap({ seed: 4242, stopCount: 3 });
  const a2 = generateProceduralMorphMap({ seed: 4242, stopCount: 3 });
  const b = generateProceduralMorphMap({ seed: 9191, stopCount: 3 });

  assert.equal(a1.biome.id, a2.biome.id);
  assert.equal(a1.spawnPose.x, a2.spawnPose.x);
  assert.equal(a1.spawnPose.z, a2.spawnPose.z);
  assert.equal(a1.stops.length, 3);
  assert.equal(a1.heightGrid[500], a2.heightGrid[500]);

  // Different seeds must generate genuinely different layouts & interior terrain
  const spawnDelta = Math.hypot(a1.spawnPose.x - b.spawnPose.x, a1.spawnPose.z - b.spawnPose.z);
  assert.ok(spawnDelta > 5, `expected distinct spawn layouts across seeds, got delta=${spawnDelta}`);
  const midIdx = Math.floor(a1.heightGrid.length * 0.5);
  assert.notEqual(a1.heightGrid[midIdx], b.heightGrid[midIdx]);
});

test('every procedural map is expansive (960m) with wide streets, abundant water & lakes, and all 4 morph terrains', () => {
  for (const biome of BIZARRE_BIOMES) {
    const map = generateProceduralMorphMap({
      seed: 1000 + biome.id.length * 73,
      stopCount: 5,
      forceBiomeId: biome.id,
    });

    assert.equal(map.worldSize, PROC_WORLD_SIZE);
    assert.ok(map.worldSize >= 900, `world must be expansive (>= 900m), got ${map.worldSize}`);
    assert.ok(map.playableRadius >= 390, `playableRadius must be expansive, got ${map.playableRadius}`);
    assert.equal(map.stops.length, 5, '5-stop odyssey must generate 5 stops');

    // Must have 3+ wide paved/scenic roads (>= 18m wide, grand boulevard >= 22m), launch ramps, sky islands, and abundant water!
    assert.ok(map.roads.length >= 3, `expected at least 3 roads in ${biome.id}`);
    assert.ok(map.roads[0].width >= 22, `main boulevard must be very wide (>=22m), got ${map.roads[0].width}`);
    for (const r of map.roads) {
      assert.ok(r.width >= 16, `every procedural street should be wide (>=16m), got ${r.width}`);
    }
    assert.ok(map.waterTrench.halfWidth >= 42, `grand river trench should be wide (>=84m total), got halfWidth=${map.waterTrench.halfWidth}`);
    assert.ok(map.waterLakes.length >= 2, `expected at least 2 navigable scenic lagoons/lakes in ${biome.id}`);
    for (const lake of map.waterLakes) {
      const lakeBedY = map.groundHeightAt(lake.x, lake.z, -5);
      assert.ok(lakeBedY < -3.0, `lagoon ${lake.id} must carve deep navigable water (got bedY=${lakeBedY})`);
    }
    assert.ok(map.ramps.length >= 3);
    assert.ok(map.skyIslands.length >= 4);
    assert.ok(map.morphGates.some((g) => g.kind === 'air-ring'));
    assert.ok(map.morphGates.some((g) => g.kind === 'water-arch'));
    assert.ok(map.landmarks.length >= 16);

    // Morph sequence must cover all 4 terrains
    const uniqueDomains = new Set(map.morphSequence);
    assert.ok(uniqueDomains.has('road'), `${biome.id} should include road`);
    assert.ok(uniqueDomains.has('offroad'), `${biome.id} should include offroad`);
    assert.ok(uniqueDomains.has('air'), `${biome.id} should include air`);
    assert.ok(uniqueDomains.has('water'), `${biome.id} should include water`);

    // Spawn must sit dry on a wide paved road
    assert.ok(map.spawnPose.y > map.waterLevel + 0.8, `spawn should be above water in ${biome.id}`);
    const spawnSurf = map.queryRoadSurface(map.spawnPose.x, map.spawnPose.z);
    assert.equal(spawnSurf.onRoad, true, `spawn must start on paved road in ${biome.id}`);

    // Deep underwater trench must actually carve below water level for swimming & watercraft
    const waterStop = map.stops.find((s) => s.terrainDomain === 'water');
    assert.ok(waterStop, `expected water stop in ${biome.id}`);
    const trenchBedY = map.groundHeightAt(waterStop.x, waterStop.z, -5);
    assert.ok(
      trenchBedY < -3.0,
      `water stop trench bed should be deep enough for swimming (got ${trenchBedY})`,
    );

    // Floating sky island must sit high above ground & act as solid deck when refY is high, without snapping low flyers up
    const mainIsland = map.skyIslands[0];
    const deckY = map.groundHeightAt(mainIsland.x, mainIsland.z, mainIsland.y + 4);
    const underY = map.groundHeightAt(mainIsland.x, mainIsland.z, 0);
    assert.ok(deckY >= mainIsland.y - 2, `sky island top deck should be solid when above it`);
    assert.ok(underY < 2, `chasm beneath sky island should not snap low players up (got ${underY})`);

    // Ramp must elevate smoothly from baseY to topY
    const skyRamp = map.ramps[0];
    const rampMid = map.sampleRampAt(skyRamp.x, skyRamp.z);
    assert.equal(rampMid.onRamp, true);
    assert.ok(rampMid.surfaceY > skyRamp.baseY);
  }
});

test('queryRoadSurface cleanly separates paved roads from off-road hills', () => {
  const map = generateProceduralMorphMap({ seed: 7777, stopCount: 3 });
  const roadSurf = map.queryRoadSurface(map.spawnPose.x, map.spawnPose.z);
  assert.equal(roadSurf.onRoad, true);

  const offroadStop = map.stops.find((s) => s.terrainDomain === 'offroad');
  assert.ok(offroadStop);
  const offSurf = map.queryRoadSurface(offroadStop.x, offroadStop.z);
  assert.equal(offSurf.onRoad, false);
  assert.equal(offSurf.surfaceKind, 'offroad');
});
