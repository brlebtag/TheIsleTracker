import { distance, type MapPoint } from "./projection";
import { FRESH, LAND, ROCK, SEA, type RouteGrid } from "./routeGrid";

/** Quanto cada tipo de chão "pesa". Um metro de mar vale por oito de terra. */
const WEIGHT: Record<number, number> = { [LAND]: 1, [FRESH]: 3, [SEA]: 8, [ROCK]: 8 };

export interface Route {
  points: MapPoint[];
  meters: number;
  /** Quantos metros são dentro d'água. */
  swimMeters: number;
  /** Quantos metros são por cima de pedra. */
  rockMeters: number;
}

/** Fila que sempre entrega o menor valor primeiro. */
class Queue {
  private readonly cells: number[] = [];
  private readonly costs: number[] = [];

  get size(): number {
    return this.cells.length;
  }

  push(cell: number, cost: number): void {
    let at = this.cells.length;
    this.cells.push(cell);
    this.costs.push(cost);
    while (at > 0) {
      const parent = (at - 1) >> 1;
      if (this.costs[parent]! <= this.costs[at]!) break;
      this.swap(at, parent);
      at = parent;
    }
  }

  pop(): number {
    const first = this.cells[0]!;
    const lastCell = this.cells.pop()!;
    const lastCost = this.costs.pop()!;
    if (this.cells.length > 0) {
      this.cells[0] = lastCell;
      this.costs[0] = lastCost;
      let at = 0;
      for (;;) {
        const left = at * 2 + 1;
        const right = left + 1;
        let small = at;
        if (left < this.cells.length && this.costs[left]! < this.costs[small]!) small = left;
        if (right < this.cells.length && this.costs[right]! < this.costs[small]!) small = right;
        if (small === at) break;
        this.swap(at, small);
        at = small;
      }
    }
    return first;
  }

  private swap(a: number, b: number): void {
    [this.cells[a], this.cells[b]] = [this.cells[b]!, this.cells[a]!];
    [this.costs[a], this.costs[b]] = [this.costs[b]!, this.costs[a]!];
  }
}

const NEIGHBORS = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ dx, dy })))
  .filter(({ dx, dy }) => dx !== 0 || dy !== 0);

/** Procura o caminho mais leve entre dois quadradinhos (método A*). */
function search(grid: RouteGrid, start: number, goal: number): number[] {
  const { columns, rows, kinds, cellWidth, cellHeight } = grid;
  const best = new Float64Array(columns * rows).fill(Number.POSITIVE_INFINITY);
  const from = new Int32Array(columns * rows).fill(-1);
  const done = new Uint8Array(columns * rows);
  const goalPoint = grid.center(goal);
  const queue = new Queue();
  best[start] = 0;
  queue.push(start, 0);

  while (queue.size > 0) {
    const cell = queue.pop();
    if (cell === goal) break;
    if (done[cell]) continue;
    done[cell] = 1;
    const column = cell % columns;
    const row = Math.floor(cell / columns);
    for (const { dx, dy } of NEIGHBORS) {
      const nextColumn = column + dx;
      const nextRow = row + dy;
      if (nextColumn < 0 || nextRow < 0 || nextColumn >= columns || nextRow >= rows) continue;
      const next = nextRow * columns + nextColumn;
      if (done[next]) continue;
      const step = Math.hypot(dx * cellWidth, dy * cellHeight);
      const weight = (WEIGHT[kinds[cell]!]! + WEIGHT[kinds[next]!]!) / 2;
      const cost = best[cell]! + step * weight;
      if (cost >= best[next]!) continue;
      best[next] = cost;
      from[next] = cell;
      queue.push(next, cost + distance(grid.center(next), goalPoint));
    }
  }

  const path = [goal];
  while (path[0] !== start) path.unshift(from[path[0]!]!);
  return path;
}

/** Anda pela linha em passos curtos e soma o peso e os metros de água. */
function measure(grid: RouteGrid | null, a: MapPoint, b: MapPoint) {
  const meters = distance(a, b);
  if (!grid) return { meters, swimMeters: 0, rockMeters: 0, cost: meters };
  const steps = Math.max(1, Math.ceil(meters / 8));
  let swimMeters = 0;
  let rockMeters = 0;
  let cost = 0;
  for (let i = 0; i < steps; i += 1) {
    const t = (i + 0.5) / steps;
    const kind = grid.kindAt({
      east: a.east + t * (b.east - a.east),
      north: a.north + t * (b.north - a.north),
    });
    cost += (meters / steps) * WEIGHT[kind]!;
    if (kind === ROCK) rockMeters += meters / steps;
    else if (kind !== LAND) swimMeters += meters / steps;
  }
  return { meters, swimMeters, rockMeters, cost };
}

/** Corta curvas sem necessidade, desde que o atalho não piore o caminho. */
function straighten(grid: RouteGrid, points: MapPoint[]): MapPoint[] {
  const costs = [0];
  for (let i = 1; i < points.length; i += 1) {
    costs.push(costs[i - 1]! + measure(grid, points[i - 1]!, points[i]!).cost);
  }
  const result = [points[0]!];
  let at = 0;
  while (at < points.length - 1) {
    let next = at + 1;
    let jump = 2;
    // Tenta pulos cada vez maiores e para quando o atalho deixa de valer.
    while (at + jump < points.length) {
      const direct = measure(grid, points[at]!, points[at + jump]!).cost;
      if (direct > costs[at + jump]! - costs[at]! + 1) break;
      next = at + jump;
      jump += Math.max(1, jump >> 2);
    }
    const toEnd = measure(grid, points[at]!, points.at(-1)!).cost;
    if (toEnd <= costs.at(-1)! - costs[at]! + 1) next = points.length - 1;
    result.push(points[next]!);
    at = next;
  }
  return result;
}

/** Caminho de um ponto a outro. Sem mapa, ou fora dele, é uma linha reta. */
export function findRoute(grid: RouteGrid | null, from: MapPoint, to: MapPoint): Route {
  let points = [from, to];
  if (grid) {
    const start = grid.cellAt(from);
    const goal = grid.cellAt(to);
    if (start >= 0 && goal >= 0 && start !== goal) {
      const middle = search(grid, start, goal).slice(1, -1);
      points = straighten(grid, [from, ...middle.map((cell) => grid.center(cell)), to]);
    }
  }
  let meters = 0;
  let swimMeters = 0;
  let rockMeters = 0;
  for (let i = 1; i < points.length; i += 1) {
    const part = measure(grid, points[i - 1]!, points[i]!);
    meters += part.meters;
    swimMeters += part.swimMeters;
    rockMeters += part.rockMeters;
  }
  return { points, meters, swimMeters, rockMeters };
}

/** O ponto do caminho que fica uns metros à frente. Serve para dizer para onde ir agora. */
export function pointAhead(points: MapPoint[], meters: number): MapPoint | null {
  let left = meters;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const size = distance(a, b);
    if (size >= left && size > 0) {
      const t = left / size;
      return { east: a.east + t * (b.east - a.east), north: a.north + t * (b.north - a.north) };
    }
    left -= size;
  }
  return points.at(-1) ?? null;
}
