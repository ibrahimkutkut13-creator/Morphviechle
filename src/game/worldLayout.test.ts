import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AZURE_ISLANDS,
  GATES,
  ISLANDS,
  LEVELS,
  SPAWN_POSE,
  WATER_LEVEL,
  getDefaultLevelForMap,
  getLevelWorldData,
  getWorldMapData,
  groundHeightAt,
} from './worldLayout';
import { GLADE_LAKES, getGladeLandmarkById } from '../world/gladeBiomes';

test('spawn pose has clear airspace above MyMap Crimson Trail and water facing Gate 1', () => {
  const floor = Math.max(WATER_LEVEL, groundHeightAt(SPAWN_POSE.x, SPAWN_POSE.z));
  assert.ok(SPAWN_POSE.y > floor + 6, `spawn y=${SPAWN_POSE.y} should be well above floor=${floor}`);
  const gate1 = GATES[0];
  assert.ok(gate1.z < SPAWN_POSE.z, 'Gate 1 must be directly ahead of spawn');
});

test('all base wind gates clear underlying MyMap terrain and water comfortably', () => {
  for (const gate of GATES) {
    const floor = Math.max(WATER_LEVEL, groundHeightAt(gate.x, gate.z));
    assert.ok(
      gate.y >= floor + 3.0,
      `Gate ${gate.id} (${gate.name}) at y=${gate.y} must clear floor=${floor}`,
    );
  }
});

test('MyMap Autumn Glade landmarks rise above water while scenic lakes carve below water level', () => {
  const ruins = getGladeLandmarkById('moonstone-ruins');
  const windmill = getGladeLandmarkById('windmill');
  assert.ok(
    groundHeightAt(ruins.x, ruins.z) > WATER_LEVEL + 10,
    'Moonstone Ruins hilltop should sit above +10m',
  );
  assert.ok(
    groundHeightAt(windmill.x, windmill.z) > WATER_LEVEL + 5,
    'Golden Windmill crest should sit above +5m',
  );
  const emeraldLake = GLADE_LAKES[1];
  const lakeDepth = groundHeightAt(emeraldLake.x, emeraldLake.z);
  assert.ok(
    lakeDepth < WATER_LEVEL - 2.0,
    `Emerald Lake basin should sit below water level, got ${lakeDepth}`,
  );
});

test('all 3 sanctuary maps share valid MyMap Autumn Glade terrain and level structures', () => {
  const azure = getWorldMapData('azure-horizon');
  assert.equal(azure.theme.isHorizonSanctuary, true);
  assert.equal(azure.gates.length, 12);
  assert.ok(azure.softRadius >= 550);
  assert.ok(AZURE_ISLANDS.length >= 12);
  const ruins = getGladeLandmarkById('moonstone-ruins');
  assert.ok(azure.groundHeightAt(ruins.x, ruins.z) > WATER_LEVEL + 10);

  const meadow = getWorldMapData('emerald-meadow');
  assert.equal(meadow.theme.isMeadowNature, true);
  assert.equal(meadow.gates.length, 10);
});

test('all 10 levels progress in difficulty, scale, gate count, and maintain safe clearances on MyMap', () => {
  assert.equal(LEVELS.length, 10);

  for (let i = 0; i < LEVELS.length; i++) {
    const spec = LEVELS[i];
    assert.equal(spec.levelNumber, i + 1);
    const data = getLevelWorldData(spec.levelNumber);
    assert.equal(data.gates.length, spec.gateCount);
    assert.equal(data.softRadius, spec.softRadius);
    assert.equal(data.ceilingHeight, spec.ceilingHeight);

    if (i > 0) {
      assert.ok(
        spec.gateCount >= LEVELS[i - 1].gateCount,
        `Level ${spec.levelNumber} gateCount should not shrink below previous level`,
      );
      assert.ok(
        spec.gateRadius <= LEVELS[i - 1].gateRadius,
        `Level ${spec.levelNumber} gateRadius should tighten or hold`,
      );
    }

    const spawnFloor = Math.max(WATER_LEVEL, data.groundHeightAt(data.spawnPose.x, data.spawnPose.z));
    assert.ok(data.spawnPose.y > spawnFloor + 6, `Lv ${spec.levelNumber} spawn must clear terrain`);

    let underwaterGateCount = 0;
    for (const gate of data.gates) {
      const ground = data.groundHeightAt(gate.x, gate.z);
      if (gate.isUnderwater) {
        underwaterGateCount++;
        assert.ok(
          gate.y <= WATER_LEVEL - 1.0 && gate.y >= ground + 1.0,
          `Lv ${spec.levelNumber} Underwater Gate ${gate.id} (${gate.name}) at y=${gate.y} must stay submerged above ground=${ground}`,
        );
      } else {
        const floor = Math.max(WATER_LEVEL, ground);
        assert.ok(
          gate.y >= floor + 3.0,
          `Lv ${spec.levelNumber} Gate ${gate.id} (${gate.name}) at y=${gate.y} must clear floor=${floor}`,
        );
      }
    }
    if ([4, 6, 8, 10].includes(spec.levelNumber)) {
      assert.ok(
        underwaterGateCount >= 1,
        `Lv ${spec.levelNumber} should require at least 1 underwater Sanctuary Gate`,
      );
    }

    let underwaterCount = 0;
    for (const ring of data.breezeRings) {
      const ground = data.groundHeightAt(ring.x, ring.z);
      if (ring.isUnderwater) {
        underwaterCount++;
        assert.ok(
          ring.y <= WATER_LEVEL - 1.0 && ring.y >= ground + 1.0,
          `Lv ${spec.levelNumber} Underwater BreezeRing ${ring.id} at y=${ring.y} must stay submerged above ground=${ground}`,
        );
      } else {
        const floor = Math.max(WATER_LEVEL, ground);
        assert.ok(
          ring.y >= floor + 2.0,
          `Lv ${spec.levelNumber} BreezeRing ${ring.id} at y=${ring.y} must clear floor=${floor}`,
        );
      }
    }
    assert.ok(
      underwaterCount >= 3,
      `Lv ${spec.levelNumber} should place at least 3 underwater dive rings, got ${underwaterCount}`,
    );

    for (const draft of data.lagoonDrafts) {
      const ground = data.groundHeightAt(draft.x, draft.z);
      assert.ok(
        ground <= WATER_LEVEL + 0.5,
        `Lv ${spec.levelNumber} LagoonDraft ${draft.id} should sit over open water, got ground=${ground}`,
      );
    }
  }

  assert.ok(LEVELS[9].softRadius >= LEVELS[0].softRadius * 2.5);
  assert.equal(getDefaultLevelForMap('glacial-sakura'), 1);
  assert.equal(getDefaultLevelForMap('emerald-meadow'), 3);
  assert.equal(getDefaultLevelForMap('azure-horizon'), 5);
});
