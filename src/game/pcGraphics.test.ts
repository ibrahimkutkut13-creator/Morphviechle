import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  HEIGHTMAP_MAX_Y,
  HEIGHTMAP_MIN_Y,
  bakeWorldHeightMapData,
  decodeByteToHeight,
  encodeHeightToByte,
  sampleBiomeVegetationSpots,
} from './pcGraphics';
import { getLevelWorldData } from './worldLayout';

describe('pcGraphics pure helpers', () => {
  it('encodes and decodes bathymetry & peak heights within 0.35m tolerance', () => {
    for (const h of [-20.5, -10.2, 0.0, 4.8, 18.5, 42.0]) {
      const byteVal = encodeHeightToByte(h);
      assert.ok(byteVal >= 0 && byteVal <= 255);
      const decoded = decodeByteToHeight(byteVal);
      assert.ok(Math.abs(decoded - h) < 0.35, `expected ${decoded} ~= ${h}`);
    }
    assert.equal(encodeHeightToByte(HEIGHTMAP_MIN_Y - 10), 0);
    assert.equal(encodeHeightToByte(HEIGHTMAP_MAX_Y + 20), 255);
  });

  it('bakes world heightmap with islands, deep basins, and steeper cliff slopes', () => {
    const world = getLevelWorldData(1);
    const span = Math.max(820, Math.round(world.softRadius * 2.85));
    const baked = bakeWorldHeightMapData(span, 64, world.groundHeightAt);

    assert.equal(baked.data.length, 64 * 64 * 4);

    let minHeight = Infinity;
    let maxHeight = -Infinity;
    let maxSlope = 0;

    for (let i = 0; i < baked.data.length; i += 4) {
      const h = decodeByteToHeight(baked.data[i]);
      const slope = baked.data[i + 2];
      if (h < minHeight) minHeight = h;
      if (h > maxHeight) maxHeight = h;
      if (slope > maxSlope) maxSlope = slope;
    }

    assert.ok(minHeight < -2.2, `expected MyMap lake basin < -2.2m, got ${minHeight}`);
    assert.ok(maxHeight > 25, `expected MyMap alpine ridges > 25m, got ${maxHeight}`);
    assert.ok(maxSlope > 20, `expected non-zero cliff slope encoding, got ${maxSlope}`);
  });

  it('places both island surface tufts and deep-ocean coral/kelp clusters deterministically', () => {
    const world = getLevelWorldData(1);
    const syntheticOceanHeight = (x: number, z: number): number => {
      for (const isl of world.islands) {
        const d = Math.hypot(x - isl.x, z - isl.z);
        if (d < isl.radius) return 6 - (d / isl.radius) * 4;
      }
      return -8.5;
    };
    const spots = sampleBiomeVegetationSpots(
      world.islands,
      syntheticOceanHeight,
      world.softRadius,
      0,
    );
    const landSpots = spots.filter((s) => s.kind === 'land');
    const seabedSpots = spots.filter((s) => s.kind === 'seabed');

    assert.ok(landSpots.length > 20, `expected > 20 land tufts, got ${landSpots.length}`);
    assert.ok(seabedSpots.length > 30, `expected > 30 seabed corals, got ${seabedSpots.length}`);

    for (const l of landSpots) {
      assert.ok(l.y > 0.6, `land tuft must sit above water rim, got ${l.y}`);
    }
    for (const s of seabedSpots) {
      assert.ok(s.y <= -2.4 && s.y >= -19.8, `coral must sit on seabed, got ${s.y}`);
    }
  });
});
