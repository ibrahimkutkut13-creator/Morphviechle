import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GRAPHICS_QUALITY_ORDER,
  GRAPHICS_QUALITY_PRESETS,
  getGraphicsQualityPreset,
  isGraphicsQualityId,
  resolveInitialGraphicsQuality,
} from './graphicsQuality';

test('graphics quality tiers progress monotonically from Low -> Medium -> Ultra Epic with fast Low/Medium optimization', () => {
  assert.deepEqual(GRAPHICS_QUALITY_ORDER, ['low', 'medium', 'ultra']);
  const low = getGraphicsQualityPreset('low');
  const med = getGraphicsQualityPreset('medium');
  const ultra = getGraphicsQualityPreset('ultra');

  // Low & Medium bypass heavy multi-pass post-FX and throttle shadow auto-updates for maximum smoothness
  assert.equal(low.castShadows, false);
  assert.equal(low.usePostProcessing, false);
  assert.equal(low.shadowAutoUpdate, false);

  assert.equal(med.castShadows, true);
  assert.equal(med.usePostProcessing, false);
  assert.equal(med.shadowAutoUpdate, false);
  assert.equal(med.shadowMapSize, 512);

  assert.equal(ultra.castShadows, true);
  assert.equal(ultra.usePostProcessing, true);
  assert.equal(ultra.shadowAutoUpdate, true);

  assert.ok(low.maxPixelRatio < med.maxPixelRatio && med.maxPixelRatio < ultra.maxPixelRatio);
  assert.ok(low.shadowMapSize < med.shadowMapSize && med.shadowMapSize < ultra.shadowMapSize);
  assert.ok(low.foliageDensity < med.foliageDensity && med.foliageDensity < ultra.foliageDensity);
  assert.ok(low.cameraFar < med.cameraFar && med.cameraFar < ultra.cameraFar);
  assert.ok(low.minimapHz < med.minimapHz && med.minimapHz < ultra.minimapHz);
  assert.ok(low.sunbeamIntensityScale < med.sunbeamIntensityScale && med.sunbeamIntensityScale < ultra.sunbeamIntensityScale);
  assert.ok(low.waterDetailScale < med.waterDetailScale && med.waterDetailScale < ultra.waterDetailScale);
  assert.equal(GRAPHICS_QUALITY_PRESETS.ultra.label, 'Ultra Epic');
});

test('resolveInitialGraphicsQuality prefers URL override, then stored value, then optimized medium default', () => {
  assert.equal(resolveInitialGraphicsQuality('', null), 'medium');
  assert.equal(resolveInitialGraphicsQuality('', 'invalid-tier'), 'medium');
  assert.equal(resolveInitialGraphicsQuality('', 'low'), 'low');
  assert.equal(resolveInitialGraphicsQuality('', 'ultra'), 'ultra');
  assert.equal(resolveInitialGraphicsQuality('?graphics=ultra', 'low'), 'ultra');
  assert.equal(resolveInitialGraphicsQuality('?graphics=ultra-epic', 'medium'), 'ultra');
  assert.equal(resolveInitialGraphicsQuality('?graphics=low', 'ultra'), 'low');
  assert.equal(isGraphicsQualityId('medium'), true);
  assert.equal(isGraphicsQualityId('high'), false);
});
