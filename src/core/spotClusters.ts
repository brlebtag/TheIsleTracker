import type { WorldPair } from "./mapData";

/**
 * Escolhe onde pôr ícones: um para cada mancha (lago, poça).
 * Manchas compridas, como rios, ganham um ícone a cada `tile` de distância.
 */
export function clusterSpots(spots: WorldPair[], cell: number, tile: number): WorldPair[] {
  const key = (column: number, row: number) => `${column},${row}`;
  const cells = new Map<string, { column: number; row: number; at: WorldPair }>();
  for (const at of spots) {
    const column = Math.round(at[0] / cell);
    const row = Math.round(at[1] / cell);
    cells.set(key(column, row), { column, row, at });
  }

  const result: WorldPair[] = [];
  const seen = new Set<string>();
  for (const start of cells.keys()) {
    if (seen.has(start)) continue;
    seen.add(start);
    const patch: WorldPair[] = [];
    const queue = [start];
    for (let current = queue.pop(); current !== undefined; current = queue.pop()) {
      const { column, row, at } = cells.get(current)!;
      patch.push(at);
      // Olha até dois quadrados ao lado, para não partir uma mancha por um furo pequeno.
      for (let dx = -2; dx <= 2; dx += 1) {
        for (let dy = -2; dy <= 2; dy += 1) {
          const next = key(column + dx, row + dy);
          if (!cells.has(next) || seen.has(next)) continue;
          seen.add(next);
          queue.push(next);
        }
      }
    }
    result.push(...patchCenters(patch, tile));
  }
  return result;
}

function patchCenters(patch: WorldPair[], tile: number): WorldPair[] {
  const groups = new Map<string, WorldPair[]>();
  for (const at of patch) {
    const id = `${Math.floor(at[0] / tile)},${Math.floor(at[1] / tile)}`;
    groups.set(id, [...(groups.get(id) ?? []), at]);
  }
  // Uma mancha que cabe em um quadrado ganha um ícone só, mesmo se ficar na divisa.
  const size = (axis: 0 | 1) => {
    const values = patch.map((at) => at[axis]);
    return Math.max(...values) - Math.min(...values);
  };
  if (size(0) <= tile && size(1) <= tile) return [middle(patch)];
  const biggest = Math.max(...[...groups.values()].map((group) => group.length));
  return [...groups.values()].filter((group) => group.length >= biggest / 8).map(middle);
}

/** O ponto da mancha mais perto do centro dela. Assim o ícone nunca cai fora. */
function middle(points: WorldPair[]): WorldPair {
  const x = points.reduce((sum, at) => sum + at[0], 0) / points.length;
  const y = points.reduce((sum, at) => sum + at[1], 0) / points.length;
  const far = (at: WorldPair) => Math.hypot(at[0] - x, at[1] - y);
  return points.reduce((best, at) => (far(at) < far(best) ? at : best));
}
