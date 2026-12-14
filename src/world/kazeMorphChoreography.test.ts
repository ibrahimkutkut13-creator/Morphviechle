import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KAZE_DURATION_SEC,
  KAZE_SWAP_APEX,
  computeKazeCameraChoreography,
  computeKazePhaseEnvelopes,
  computeKazeVehicleScale,
  resolveKazeMorphPalette,
} from './kazeMorphChoreography';
import { createKazeMorphVfx } from './kazeMorphVfx';

test('resolveKazeMorphPalette gives distinct natural terrain wind tints and golden petals on PERFECT', () => {
  const road = resolveKazeMorphPalette('clean', 'road');
  const air = resolveKazeMorphPalette('clean', 'air');
  const water = resolveKazeMorphPalette('clean', 'water');
  const perfect = resolveKazeMorphPalette('perfect', 'offroad');

  assert.notEqual(road.windPrimary, air.windPrimary);
  assert.notEqual(air.windPrimary, water.windPrimary);
  assert.equal(perfect.petalSecondary, 0xffe08a);
  assert.ok(perfect.scaleMult > road.scaleMult);
});

test('computeKazePhaseEnvelopes peaks silky wind cocoon across KAZE_SWAP_APEX and expands gust ring strictly post-apex', () => {
  const pre = computeKazePhaseEnvelopes(0.18);
  const apex = computeKazePhaseEnvelopes(KAZE_SWAP_APEX);
  const post = computeKazePhaseEnvelopes(0.56);
  const done = computeKazePhaseEnvelopes(1);

  assert.ok(apex.cocoonOpacity > 0.85, 'wind-vapor cocoon should veil the vehicle swap smoothly at apex');
  assert.equal(pre.gustRingProgress, 0, 'gust ring must not expand before swap apex');
  assert.ok(post.gustRingProgress > 0.25 && post.gustRingAlpha > 0.1, 'gust ring should expand post-apex');
  assert.ok(apex.petals > 0.8 && post.petals > 0.8, 'sakura petals should stay rich across gather and release');
  assert.equal(done.cocoonOpacity, 0);
  assert.equal(done.petals, 0);
});

test('computeKazeVehicleScale tapers smoothly into wind cocoon and settles gently without cartoonish bounce', () => {
  const pre = computeKazeVehicleScale(KAZE_SWAP_APEX - 0.01);
  assert.ok(pre.scaleX < 0.25 && pre.scaleZ > pre.scaleX, 'outgoing vehicle should elongate slightly along airflow as it tapers');

  let maxScale = 1;
  for (let p = KAZE_SWAP_APEX + 0.02; p < 1; p += 0.02) {
    const s = computeKazeVehicleScale(p);
    maxScale = Math.max(maxScale, s.scaleX, s.scaleY, s.scaleZ);
  }
  assert.ok(maxScale > 1.0 && maxScale < 1.12, 'incoming vehicle should settle with a subtle natural aerodynamic ease-out');
  assert.deepEqual(computeKazeVehicleScale(1), { scaleX: 1, scaleY: 1, scaleZ: 1 });
});

test('computeKazeCameraChoreography breathes FOV gently inward before apex and widens smoothly after reveal', () => {
  const pre = computeKazeCameraChoreography(0.22, 'perfect');
  const post = computeKazeCameraChoreography(KAZE_SWAP_APEX + 0.12, 'perfect');
  const end = computeKazeCameraChoreography(1, 'perfect');

  assert.ok(pre.fovOffsetDeg < -1.0, 'pre-apex should pull FOV gently inward');
  assert.ok(post.fovOffsetDeg > 2.5, 'post-apex should widen FOV smoothly');
  assert.equal(end.fovOffsetDeg, 0);
});

test('createKazeMorphVfx runs full trigger, update, poseAtProgress, reset, and dispose lifecycle cleanly', () => {
  const vfx = createKazeMorphVfx();
  assert.equal(vfx.isActive(), false);
  assert.equal(vfx.root.visible, false);

  vfx.trigger(10, 2, -5, 0.4, 'perfect', 'air');
  assert.equal(vfx.isActive(), true);
  assert.equal(vfx.root.visible, true);

  vfx.update(0.05, 10, 2, -6, 0.4);
  assert.ok(vfx.getProgress() > 0 && vfx.getProgress() < 1);

  vfx.poseAtProgress(KAZE_SWAP_APEX, 10, 2, -6, 0.4, 'perfect', 'road');
  assert.equal(vfx.isActive(), true);
  assert.ok(Math.abs(vfx.getProgress() - KAZE_SWAP_APEX) < 1e-4);

  vfx.update(KAZE_DURATION_SEC + 0.2, 10, 2, -8, 0.4);
  assert.equal(vfx.isActive(), true); // dt clamped per step
  vfx.reset();
  assert.equal(vfx.isActive(), false);
  assert.equal(vfx.root.visible, false);

  vfx.dispose();
});
