import { GateSpec } from './worldLayout';

export interface JourneyState {
  passedGateIds: number[];
  nextRecommendedGateId: number;
  windStreamsCaught: number;
  completed: boolean;
  elapsedTime: number;
}

export function createInitialJourneyState(gates: GateSpec[]): JourneyState {
  return {
    passedGateIds: [],
    nextRecommendedGateId: gates.length > 0 ? gates[0].id : 1,
    windStreamsCaught: 0,
    completed: false,
    elapsedTime: 0,
  };
}

/**
 * Checks whether the spirit passed through any unvisited gate (freedom of order!).
 * Returns updated JourneyState plus the newly passed gate if any.
 */
export function evaluateGatePassage(
  journey: JourneyState,
  x: number,
  y: number,
  z: number,
  gates: GateSpec[],
): { journey: JourneyState; newlyPassedGate: GateSpec | null } {
  if (journey.completed) {
    return { journey, newlyPassedGate: null };
  }

  for (let i = 0; i < gates.length; i++) {
    const gate = gates[i];
    if (journey.passedGateIds.includes(gate.id)) continue;

    const dx = x - gate.x;
    const dy = y - gate.y;
    const dz = z - gate.z;
    // Generous, relaxing ring trigger radius (radius + 2.2m grace cushion)
    const triggerRadius = gate.radius + 2.2;
    if (dx * dx + dy * dy + dz * dz <= triggerRadius * triggerRadius) {
      const passedGateIds = [...journey.passedGateIds, gate.id];
      const remaining = gates.find((g) => !passedGateIds.includes(g.id));
      const completed = passedGateIds.length >= gates.length;
      return {
        journey: {
          ...journey,
          passedGateIds,
          nextRecommendedGateId: remaining ? remaining.id : gate.id,
          completed,
        },
        newlyPassedGate: gate,
      };
    }
  }

  return { journey, newlyPassedGate: null };
}
