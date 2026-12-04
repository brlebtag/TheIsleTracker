import { distance, heading, type MapPoint } from "./projection";

/** Abaixo disto o jogador praticamente não andou, e a direção não é confiável. */
const MIN_MOVE_METERS = 1;

/** Guarda o caminho e calcula a direção pelos dois últimos pontos. */
export class Trail {
  readonly points: MapPoint[] = [];
  headingDegrees: number | null = null;

  constructor(private readonly maxPoints = 500) {}

  add(point: MapPoint): void {
    const last = this.points.at(-1);
    if (last) {
      if (distance(last, point) < MIN_MOVE_METERS) return;
      this.headingDegrees = heading(last, point);
    }
    this.points.push(point);
    if (this.points.length > this.maxPoints) this.points.shift();
  }

  clear(): void {
    this.points.length = 0;
    this.headingDegrees = null;
  }
}
