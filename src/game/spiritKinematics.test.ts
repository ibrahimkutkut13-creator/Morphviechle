import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpineChain, resetSpineChain, stepSpineChain } from './spiritKinematics';

const TEST_LENGTHS = [0.56, 0.52, 0.48, 0.44, 0.4, 0.36, 0.34];

test('createSpineChain initializes nodes along backDir with exact segment lengths', () => {
  const chain = createSpineChain(0, 10, 0, 0, 0, 1, TEST_LENGTHS);
  assert.equal(chain.nodes.length, TEST_LENGTHS.length + 1);

  for (let i = 0; i < TEST_LENGTHS.length; i++) {
    const a = chain.nodes[i];
    const b = chain.nodes[i + 1];
    const dist = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    assert.ok(
      Math.abs(dist - TEST_LENGTHS[i]) < 1e-6,
      `segment ${i} length mismatch: expected ${TEST_LENGTHS[i]}, got ${dist}`,
    );
  }
});

test('stepSpineChain preserves segment lengths during a sharp 90-degree carve and curves smoothly', () => {
  const chain = createSpineChain(0, 12, 0, 0, 0, 1, TEST_LENGTHS);

  // Move anchor forward (-Z) then curve smoothly 90 degrees toward +X
  let ax = 0;
  let ay = 12;
  let az = 0;
  for (let step = 0; step < 30; step++) {
    const t = step / 30;
    const angle = t * (Math.PI * 0.5);
    ax += Math.sin(angle) * 0.35;
    az -= Math.cos(angle) * 0.35;
    const rightX = Math.cos(angle);
    const rightZ = Math.sin(angle);

    stepSpineChain(chain, ax, ay, az, rightX, 0, rightZ, 0, 1, 0, step * 0.15, 1 / 60);
  }

  // Every segment must maintain exact Euclidean length
  for (let i = 0; i < TEST_LENGTHS.length; i++) {
    const a = chain.nodes[i];
    const b = chain.nodes[i + 1];
    const dist = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    assert.ok(
      Math.abs(dist - TEST_LENGTHS[i]) < 1e-5,
      `segment ${i} stretched/compressed after carve: expected ${TEST_LENGTHS[i]}, got ${dist}`,
    );
    assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.z));
  }

  // Tail tip should trail behind the curved path rather than snapping rigidly inline with +X
  const tip = chain.nodes[chain.nodes.length - 1];
  assert.ok(tip.x < ax - 0.5, `tail tip should trail along arc behind anchor, got tip.x=${tip.x}, ax=${ax}`);
});

test('resetSpineChain cleanly realigns nodes after teleport', () => {
  const chain = createSpineChain(0, 10, 0, 0, 0, 1, TEST_LENGTHS);
  resetSpineChain(chain, 100, 25, -80, 1, 0, 0);

  assert.equal(chain.nodes[0].x, 100);
  assert.equal(chain.nodes[0].y, 25);
  assert.equal(chain.nodes[0].z, -80);
  const totalLen = TEST_LENGTHS.reduce((s, v) => s + v, 0);
  const tip = chain.nodes[chain.nodes.length - 1];
  assert.ok(Math.abs(tip.x - (100 + totalLen)) < 1e-5);
});

test('stepSpineChain maintains exact segment lengths under waveAmpBoost and spiralTwist', () => {
  const chain = createSpineChain(0, 15, 0, 0, 0, 1, TEST_LENGTHS);
  for (let step = 0; step < 40; step++) {
    stepSpineChain(chain, 0, 15, -step * 0.4, 1, 0, 0, 0, 1, 0, step * 0.22, 1 / 60, 1.0, 1.4);
  }
  for (let i = 0; i < TEST_LENGTHS.length; i++) {
    const a = chain.nodes[i];
    const b = chain.nodes[i + 1];
    const dist = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    assert.ok(Math.abs(dist - TEST_LENGTHS[i]) < 1e-5);
  }
});
