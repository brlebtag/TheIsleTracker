import { distance, heading, type MapPoint } from "./projection";
import { findRoute, pointAhead } from "./route";
import type { RouteGrid } from "./routeGrid";

/** Perto assim, você já chegou. */
const ARRIVED_METERS = 25;
const LOOK_AHEAD_METERS = 60;

export interface Destination {
  label: string;
  point: MapPoint;
}

/** Tudo o que as telas precisam para guiar você. */
export interface Guide extends Destination {
  points: MapPoint[];
  meters: number;
  swimMeters: number;
  rockMeters: number;
  /** Para onde ir agora. null quando você chegou. */
  degrees: number | null;
  arrived: boolean;
}

export function makeGuide(grid: RouteGrid | null, from: MapPoint, to: Destination): Guide {
  if (distance(from, to.point) <= ARRIVED_METERS) {
    return { ...to, points: [], meters: 0, swimMeters: 0, rockMeters: 0, degrees: null, arrived: true };
  }
  const route = findRoute(grid, from, to.point);
  const ahead = pointAhead(route.points, LOOK_AHEAD_METERS) ?? to.point;
  return { ...to, ...route, degrees: heading(from, ahead), arrived: false };
}
