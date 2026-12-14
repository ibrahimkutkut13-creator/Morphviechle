import {
  getDeliveryCottageById,
  getDeliveryCottages,
  getDeliveryRoads,
} from '../world/deliveryInfrastructure';
import type { DeliveryContract } from './deliveryMode';
import type { WorldPickupEntity } from './deliveryPickups';

// ---------------------------------------------------------------------------
// Skyline Courier — Live 2D Route Minimap Canvas Renderer
// Renders Autumn Glade roads, alleys, cottages, multi-stop route polyline,
// completed/active/upcoming stop markers, Sky Fuel / Legendary markers,
// and live player heading chevron.
// ---------------------------------------------------------------------------

import type { ProceduralMorphMap } from './proceduralMorphMap';

export interface DeliveryMinimapState {
  readonly contract: DeliveryContract;
  readonly currentStopIndex: number;
  readonly playerX: number;
  readonly playerZ: number;
  readonly playerYaw: number;
  readonly elapsed: number;
  readonly pickups?: readonly WorldPickupEntity[];
  readonly highlightSkyFuel?: boolean;
  readonly proceduralMap?: ProceduralMorphMap | null;
}

export function renderDeliveryMinimap(
  canvas: HTMLCanvasElement,
  state: DeliveryMinimapState,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const procMap = state.proceduralMap ?? null;
  const cottages = procMap ? [] : getDeliveryCottages();
  const roads = procMap ? procMap.roads : getDeliveryRoads();
  const stops = state.contract.stops;
  const activeIdx = Math.max(0, Math.min(stops.length - 1, state.currentStopIndex));
  const activeStop = stops[activeIdx];
  const origin = procMap ? null : getDeliveryCottageById(state.contract.originId);

  // Frame player + all remaining stops comfortably with margin
  let minX = state.playerX;
  let maxX = state.playerX;
  let minZ = state.playerZ;
  let maxZ = state.playerZ;

  for (let i = activeIdx; i < stops.length; i += 1) {
    const st = stops[i];
    minX = Math.min(minX, st.x);
    maxX = Math.max(maxX, st.x);
    minZ = Math.min(minZ, st.z);
    maxZ = Math.max(maxZ, st.z);
  }
  if (stops.length === 0 && origin) {
    minX = Math.min(minX, origin.dropZone.x);
    maxX = Math.max(maxX, origin.dropZone.x);
    minZ = Math.min(minZ, origin.dropZone.z);
    maxZ = Math.max(maxZ, origin.dropZone.z);
  }

  const centerX = procMap ? 0 : (minX + maxX) * 0.5;
  const centerZ = procMap ? 0 : (minZ + maxZ) * 0.5;
  const span = procMap
    ? Math.max(360, procMap.playableRadius * 2.05)
    : Math.max(240, maxX - minX + 125, maxZ - minZ + 125);
  const scale = (Math.min(w, h) - 22) / span;

  const toScreenX = (wx: number) => w * 0.5 + (wx - centerX) * scale;
  const toScreenY = (wz: number) => h * 0.5 + (wz - centerZ) * scale;

  ctx.clearRect(0, 0, w, h);

  // Dark translucent obsidian radar backdrop
  ctx.fillStyle = '#0d1622';
  ctx.fillRect(0, 0, w, h);

  // Subtle concentric radar ring + crosshairs
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, 0, Math.PI * 2);
  ctx.moveTo(w * 0.5, 10);
  ctx.lineTo(w * 0.5, h - 10);
  ctx.moveTo(10, h * 0.5);
  ctx.lineTo(w - 10, h * 0.5);
  ctx.stroke();

  // Draw Procedural Deep Underwater Trench (luminous aqua channel) & Floating Sky Islands
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (procMap) {
    const tPts = procMap.waterTrench.waypoints;
    if (tPts.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(toScreenX(tPts[0].x), toScreenY(tPts[0].z));
      for (let i = 1; i < tPts.length; i += 1) {
        ctx.lineTo(toScreenX(tPts[i].x), toScreenY(tPts[i].z));
      }
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.42)';
      ctx.lineWidth = Math.max(6, procMap.waterTrench.halfWidth * 1.55 * scale);
      ctx.stroke();
    }

    // Scenic Navigable Water Lagoons / Lakes (luminous aqua basins)
    for (let i = 0; i < procMap.waterLakes.length; i += 1) {
      const lake = procMap.waterLakes[i];
      ctx.beginPath();
      ctx.arc(toScreenX(lake.x), toScreenY(lake.z), Math.max(6, lake.radius * scale), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.34)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.46)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // Floating Sky Islands (luminous sky-blue discs)
    for (let i = 0; i < procMap.skyIslands.length; i += 1) {
      const isl = procMap.skyIslands[i];
      ctx.beginPath();
      ctx.arc(toScreenX(isl.x), toScreenY(isl.z), Math.max(3.5, isl.radius * scale), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(96, 165, 250, 0.28)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Sky Launch Ramps (gold chevron dots)
    for (let i = 0; i < procMap.ramps.length; i += 1) {
      const rm = procMap.ramps[i];
      ctx.beginPath();
      ctx.arc(toScreenX(rm.x), toScreenY(rm.z), 3.1, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
    }
  }

  // Draw roads, alleys, and shortcuts
  for (let r = 0; r < roads.length; r += 1) {
    const road = roads[r];
    const pts = road.waypoints;
    if (pts.length < 2) continue;

    ctx.beginPath();
    ctx.moveTo(toScreenX(pts[0].x), toScreenY(pts[0].z));
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(toScreenX(pts[i].x), toScreenY(pts[i].z));
    }

    if (road.type === 'cobblestone') {
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.62)';
      ctx.lineWidth = Math.max(3.4, Math.min(7.0, road.width * scale * 1.15));
      ctx.setLineDash([]);
    } else if (road.type === 'tight-alley') {
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.65)';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([3, 3]);
    } else {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.48)';
      ctx.lineWidth = Math.max(2.4, Math.min(5.2, road.width * scale * 1.05));
      ctx.setLineDash([]);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Draw upcoming legs (active stop -> subsequent stops) in bright cyan dashed line
  if (stops.length > activeIdx + 1) {
    ctx.beginPath();
    ctx.moveTo(toScreenX(stops[activeIdx].x), toScreenY(stops[activeIdx].z));
    for (let i = activeIdx + 1; i < stops.length; i += 1) {
      ctx.lineTo(toScreenX(stops[i].x), toScreenY(stops[i].z));
    }
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 2.1;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Draw live active leg (player -> current active stop) in bright gold dashed line
  if (activeStop) {
    ctx.beginPath();
    ctx.moveTo(toScreenX(state.playerX), toScreenY(state.playerZ));
    ctx.lineTo(toScreenX(activeStop.x), toScreenY(activeStop.z));
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.95)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([5, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const stopIdSet = new Set(stops.map((s) => s.cottageId));

  // Draw non-route background cottages (legacy Autumn Glade only)
  for (let i = 0; i < cottages.length; i += 1) {
    const c = cottages[i];
    if (stopIdSet.has(c.id)) continue;
    const sx = toScreenX(c.dropZone.x);
    const sy = toScreenY(c.dropZone.z);
    if (sx < -6 || sx > w + 6 || sy < -6 || sy > h + 6) continue;

    ctx.beginPath();
    ctx.arc(sx, sy, 2.0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.fill();
  }

  // Draw completed & upcoming route stops
  for (let i = 0; i < stops.length; i += 1) {
    if (i === activeIdx) continue;
    const st = stops[i];
    const sx = toScreenX(st.x);
    const sy = toScreenY(st.z);
    if (sx < -8 || sx > w + 8 || sy < -8 || sy > h + 8) continue;

    const isDone = i < activeIdx;
    ctx.beginPath();
    ctx.arc(sx, sy, isDone ? 3.5 : 4.2, 0, Math.PI * 2);
    ctx.fillStyle = isDone ? '#34d399' : '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#0d1622';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  // Draw Sky Fuel Canisters (when flying Plane/Bird) & rare Legendary/Vault blips
  if (state.pickups) {
    for (let i = 0; i < state.pickups.length; i += 1) {
      const p = state.pickups[i];
      if (p.collected) continue;
      const isFuel = p.kind === 'sky_fuel' && state.highlightSkyFuel;
      const isSpecial = p.category === 'legendary' || p.category === 'vault';
      if (!isFuel && !isSpecial) continue;
      const sx = toScreenX(p.x);
      const sy = toScreenY(p.z);
      if (sx < 4 || sx > w - 4 || sy < 4 || sy > h - 4) continue;

      ctx.beginPath();
      ctx.arc(sx, sy, isSpecial ? 3.2 : 2.5, 0, Math.PI * 2);
      ctx.fillStyle = isFuel
        ? '#fb923c'
        : p.kind === 'low_g_thruster'
          ? '#a78bfa'
          : '#facc15';
      ctx.fill();
      if (isSpecial) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.0;
        ctx.stroke();
      }
    }
  }

  // Draw pulsing Active Destination Beacon marker
  if (activeStop) {
    const dx = toScreenX(activeStop.x);
    const dy = toScreenY(activeStop.z);
    const pulse = (state.elapsed * 1.1) % 1;

    ctx.beginPath();
    ctx.arc(dx, dy, 5 + pulse * 9, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(251, 191, 36, ${(1 - pulse) * 0.85})`;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(dx, dy, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Draw live Player heading chevron
  const px = toScreenX(state.playerX);
  const py = toScreenY(state.playerZ);
  const headingAngle = Math.atan2(-Math.cos(state.playerYaw), -Math.sin(state.playerYaw));

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(headingAngle + Math.PI * 0.5);
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5, 5.2);
  ctx.lineTo(0, 2.2);
  ctx.lineTo(-5, 5.2);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#0d1622';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // Crisp subtle north indicator
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.font = '700 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', w * 0.5, 13);
}
