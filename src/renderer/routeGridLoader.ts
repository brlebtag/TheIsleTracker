import type { MapData } from "../core/mapData";
import { gridFromDrawn, gridFromPixels, type RouteGrid } from "../core/routeGrid";
import { pairPoint } from "./mapDrawing";

/** Quadradinhos de uns 23 metros: 2 pixels da foto, ou 4 do desenho (que tem o dobro do tamanho). */
const PHOTO_CELL_PIXELS = 2;
const DRAWN_CELL_PIXELS = 4;

/** Lê as cores do mapa para saber onde há mar, rios, lagos e pedras. */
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
  const area = {
    west: Math.min(a.east, b.east),
    east: Math.max(a.east, b.east),
    south: Math.min(a.north, b.north),
    north: Math.max(a.north, b.north),
  };
  // O desenho já tem os rios e as correções feitas à mão.
  if (base.drawn) return gridFromDrawn(pixels, canvas.width, canvas.height, DRAWN_CELL_PIXELS, area);

  const grid = gridFromPixels(pixels, canvas.width, canvas.height, PHOTO_CELL_PIXELS, area);
  for (const overlay of data.overlays) {
    if (overlay.category === "water") grid.addFresh(overlay.spots.map(pairPoint));
  }
  return grid;
}
