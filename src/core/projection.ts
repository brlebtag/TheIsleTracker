import type { WorldPosition } from "./coordParser";

/** Ponto no mapa, em metros. `east` cresce para a direita e `north` para cima. */
export interface MapPoint {
  east: number;
  north: number;
}

/**
 * Regra que leva do jogo ao mapa:
 *   east  = xToEast  * x + yToEast  * y + eastOffset
 *   north = xToNorth * x + yToNorth * y + northOffset
 */
export interface Calibration {
  /** true enquanto os números forem um palpite, sem conferir no jogo. */
  provisional: boolean;
  xToEast: number;
  yToEast: number;
  eastOffset: number;
  xToNorth: number;
  yToNorth: number;
  northOffset: number;
}

export function project(position: WorldPosition, c: Calibration): MapPoint {
  return {
    east: c.xToEast * position.x + c.yToEast * position.y + c.eastOffset,
    north: c.xToNorth * position.x + c.yToNorth * position.y + c.northOffset,
  };
}

export function distance(from: MapPoint, to: MapPoint): number {
  return Math.hypot(to.east - from.east, to.north - from.north);
}

/** Direção em graus: 0 é para cima no mapa, 90 é para a direita. */
export function heading(from: MapPoint, to: MapPoint): number {
  const degrees = (Math.atan2(to.east - from.east, to.north - from.north) * 180) / Math.PI;
  return (degrees + 360) % 360;
}
