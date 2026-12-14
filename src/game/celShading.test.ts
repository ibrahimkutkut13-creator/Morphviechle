import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CEL_AZURE_PALETTE,
  CEL_GLACIAL_PALETTE,
  CEL_MEADOW_PALETTE,
  CEL_TOON_STEPS,
  createCelGradientTexture,
  getCelPalette,
  getNextGameMode,
  getNextShadingStyle,
  isCelShadedMode,
  isCelShadedStyle,
  parseGameModeAndStyle,
  parseGameModeParam,
  parseShadingStyleParam,
} from './celShading';

test('getNextGameMode cycles cleanly across all 5 core game modes', () => {
  assert.equal(getNextGameMode('delivery'), 'journey');
  assert.equal(getNextGameMode('journey'), 'freedrift');
  assert.equal(getNextGameMode('freedrift'), 'inkroad');
  assert.equal(getNextGameMode('inkroad'), 'skyclimb');
  assert.equal(getNextGameMode('skyclimb'), 'delivery');
});

test('ShadingStyle helpers decouple Soft PBR and Anime Cel cleanly with legacy ?mode=celanime fallback', () => {
  assert.equal(getNextShadingStyle('standard'), 'celanime');
  assert.equal(getNextShadingStyle('celanime'), 'standard');
  assert.equal(isCelShadedStyle('celanime'), true);
  assert.equal(isCelShadedStyle('standard'), false);
  assert.equal(isCelShadedMode('celanime'), true);

  assert.equal(parseGameModeParam('delivery'), 'delivery');
  assert.equal(parseGameModeParam('courier'), 'delivery');
  assert.equal(parseGameModeParam('skyclimb'), 'skyclimb');
  assert.equal(parseGameModeParam('inkroad'), 'inkroad');
  assert.equal(parseGameModeParam('freedrift'), 'freedrift');
  assert.equal(parseGameModeParam('journey'), 'journey');
  assert.equal(parseGameModeParam('celanime'), 'journey');
  assert.equal(parseGameModeParam(null), 'delivery');

  assert.equal(parseShadingStyleParam('celanime'), 'celanime');
  assert.equal(parseShadingStyleParam('cel'), 'celanime');
  assert.equal(parseShadingStyleParam(null, 'celanime'), 'celanime');
  assert.equal(parseShadingStyleParam('standard'), 'standard');

  assert.deepEqual(parseGameModeAndStyle('inkroad', 'celanime'), {
    mode: 'inkroad',
    shadingStyle: 'celanime',
  });
  assert.deepEqual(parseGameModeAndStyle('celanime', null), {
    mode: 'journey',
    shadingStyle: 'celanime',
  });
});

test('getCelPalette returns crisp distinct palettes for Glacial Sakura, Emerald Meadow, and Azure Horizon', () => {
  assert.equal(getCelPalette(false), CEL_GLACIAL_PALETTE);
  assert.equal(getCelPalette(true), CEL_MEADOW_PALETTE);
  assert.equal(getCelPalette('glacial-sakura'), CEL_GLACIAL_PALETTE);
  assert.equal(getCelPalette('emerald-meadow'), CEL_MEADOW_PALETTE);
  assert.equal(getCelPalette('azure-horizon'), CEL_AZURE_PALETTE);

  assert.notEqual(CEL_GLACIAL_PALETTE.midTerrainColor, CEL_MEADOW_PALETTE.midTerrainColor);
  assert.notEqual(CEL_AZURE_PALETTE.highTerrainColor, CEL_MEADOW_PALETTE.highTerrainColor);
  assert.ok(CEL_GLACIAL_PALETTE.foliageColors.length >= 3);
  assert.ok(CEL_MEADOW_PALETTE.foliageColors.length >= 3);
  assert.ok(CEL_AZURE_PALETTE.foliageColors.length >= 3);
});

test('createCelGradientTexture produces a crisp nearest-neighbor stepped toon ramp', () => {
  const tex = createCelGradientTexture();
  assert.equal(tex.image.width, CEL_TOON_STEPS.length);
  assert.equal(tex.image.height, 1);
  assert.equal(tex.generateMipmaps, false);
  const bytes = Array.from(tex.image.data as Uint8Array);
  assert.deepEqual(bytes, [...CEL_TOON_STEPS]);
  tex.dispose();
});
