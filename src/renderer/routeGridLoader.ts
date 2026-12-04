import type { MapData } from "../core/mapData";
import { gridFromPixels, type RouteGrid } from "../core/routeGrid";
import { pairPoint } from "./mapDrawing";

/** 2 pixels da imagem são uns 23 metros. */
const CELL_PIXELS = 2;

/** Lê as cores do mapa para saber onde há mar, e junta os rios e lagos. */
export async function loadRouteGrid(data: MapData): Promise<RouteGrid | null> {
  const [base] = data.bases;
  const source = await window.tracker.loadMapPicture();
  if (!base || !source) return null;

  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = source;
  });
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const paint = canvas.getContext("2d", { willReadFrequently: true });
  if (!paint) return null;
  paint.drawImage(image, 0, 0);
  const pixels = paint.getImageData(0, 0, canvas.width, canvas.height).data;

  const { minX, maxX, minY, maxY } = base.bounds;
  const a = pairPoint([minX, minY]);
  const b = pairPoint([maxX, maxY]);
  const grid = gridFromPixels(pixels, canvas.width, canvas.height, CELL_PIXELS, {
    west: Math.min(a.east, b.east),
    east: Math.max(a.east, b.east),
    south: Math.min(a.north, b.north),
    north: Math.max(a.north, b.north),
  });
  for (const overlay of data.overlays) {
    if (overlay.category === "water") grid.addFresh(overlay.spots.map(pairPoint));
  }
  return grid;
}
