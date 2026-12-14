export interface SpineNode {
  x: number;
  y: number;
  z: number;
}

export interface SpineChain {
  nodes: SpineNode[];
  prevNodes: SpineNode[];
  segmentLengths: number[];
}

export function createSpineChain(
  anchorX: number,
  anchorY: number,
  anchorZ: number,
  backDirX: number,
  backDirY: number,
  backDirZ: number,
  segmentLengths: number[],
): SpineChain {
  const len = Math.max(0.001, Math.hypot(backDirX, backDirY, backDirZ));
  const bx = backDirX / len;
  const by = backDirY / len;
  const bz = backDirZ / len;

  const nodes: SpineNode[] = [{ x: anchorX, y: anchorY, z: anchorZ }];
  const prevNodes: SpineNode[] = [{ x: anchorX, y: anchorY, z: anchorZ }];
  let cx = anchorX;
  let cy = anchorY;
  let cz = anchorZ;
  for (let i = 0; i < segmentLengths.length; i++) {
    cx += bx * segmentLengths[i];
    cy += by * segmentLengths[i];
    cz += bz * segmentLengths[i];
    nodes.push({ x: cx, y: cy, z: cz });
    prevNodes.push({ x: cx, y: cy, z: cz });
  }

  return { nodes, prevNodes, segmentLengths: [...segmentLengths] };
}

export function resetSpineChain(
  chain: SpineChain,
  anchorX: number,
  anchorY: number,
  anchorZ: number,
  backDirX: number,
  backDirY: number,
  backDirZ: number,
): void {
  const len = Math.max(0.001, Math.hypot(backDirX, backDirY, backDirZ));
  const bx = backDirX / len;
  const by = backDirY / len;
  const bz = backDirZ / len;

  chain.nodes[0].x = anchorX;
  chain.nodes[0].y = anchorY;
  chain.nodes[0].z = anchorZ;
  chain.prevNodes[0].x = anchorX;
  chain.prevNodes[0].y = anchorY;
  chain.prevNodes[0].z = anchorZ;
  let cx = anchorX;
  let cy = anchorY;
  let cz = anchorZ;
  for (let i = 0; i < chain.segmentLengths.length; i++) {
    cx += bx * chain.segmentLengths[i];
    cy += by * chain.segmentLengths[i];
    cz += bz * chain.segmentLengths[i];
    chain.nodes[i + 1].x = cx;
    chain.nodes[i + 1].y = cy;
    chain.nodes[i + 1].z = cz;
    chain.prevNodes[i + 1].x = cx;
    chain.prevNodes[i + 1].y = cy;
    chain.prevNodes[i + 1].z = cz;
  }
}

/**
 * Steps a world-space distance-constrained spine trail with damped silk-ribbon inertia,
 * travelling dual-axis undulation, and optional spiral swirl so the 7-segment tail
 * flows effortlessly through carves, wing-beats, and corkscrew rolls.
 */
export function stepSpineChain(
  chain: SpineChain,
  anchorX: number,
  anchorY: number,
  anchorZ: number,
  rightX: number,
  rightY: number,
  rightZ: number,
  upX: number,
  upY: number,
  upZ: number,
  wavePhase: number,
  dt: number,
  waveAmpBoost = 0,
  spiralTwist = 0,
): void {
  chain.prevNodes[0].x = chain.nodes[0].x;
  chain.prevNodes[0].y = chain.nodes[0].y;
  chain.prevNodes[0].z = chain.nodes[0].z;
  chain.nodes[0].x = anchorX;
  chain.nodes[0].y = anchorY;
  chain.nodes[0].z = anchorZ;

  const waveScale = Math.min(1, dt * 12);
  const inertia = Math.exp(-8.5 * dt) * 0.42;

  for (let i = 1; i < chain.nodes.length; i++) {
    const prev = chain.nodes[i - 1];
    const cur = chain.nodes[i];
    const prevTime = chain.prevNodes[i];
    const targetLen = chain.segmentLengths[i - 1];

    // Gentle damped momentum carry-over so the tail trails organically like silk
    const velX = (cur.x - prevTime.x) * inertia;
    const velY = (cur.y - prevTime.y) * inertia;
    const velZ = (cur.z - prevTime.z) * inertia;

    prevTime.x = cur.x;
    prevTime.y = cur.y;
    prevTime.z = cur.z;

    cur.x += velX;
    cur.y += velY;
    cur.z += velZ;

    // Travelling silk ribbon undulation + optional wingbeat/spiral helical swirl
    const amp = (0.048 + i * 0.02 + waveAmpBoost * 0.032) * waveScale;
    const phase = wavePhase - i * 0.68;
    const spiralPhase = phase + spiralTwist * i * 0.55;
    const latWave = Math.sin(spiralPhase) * amp + Math.sin(wavePhase * 0.45 - i * 0.35) * amp * 0.25;
    const vertWave = Math.cos(spiralPhase * 0.9) * amp * (0.62 + Math.abs(spiralTwist) * 0.45);

    cur.x += rightX * latWave + upX * vertWave;
    cur.y += rightY * latWave + upY * vertWave;
    cur.z += rightZ * latWave + upZ * vertWave;

    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    const dz = cur.z - prev.z;
    const dist = Math.hypot(dx, dy, dz);

    if (dist > 0.0001) {
      const inv = targetLen / dist;
      cur.x = prev.x + dx * inv;
      cur.y = prev.y + dy * inv;
      cur.z = prev.z + dz * inv;
    } else {
      cur.z = prev.z + targetLen;
    }
  }
}
