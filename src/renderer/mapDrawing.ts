import L from "leaflet";
import calibration from "../../data/calibration.json";
import type { BaseMap, PlaceName, WorldBounds, WorldPair } from "../core/mapData";
import { project, type MapPoint } from "../core/projection";

/** A grade, usada sem mapa, vai de -8 km a 8 km, com uma linha a cada 1 km. */
const GRID_LIMIT = 8000;
const GRID_STEP = 1000;

export const toLatLng = (point: MapPoint): L.LatLngTuple => [point.north, point.east];

export const pairPoint = ([x, y]: WorldPair): MapPoint => project({ x, y, z: 0 }, calibration);

export function toBounds({ minX, maxX, minY, maxY }: WorldBounds): L.LatLngBounds {
  return L.latLngBounds([toLatLng(pairPoint([minX, minY])), toLatLng(pairPoint([maxX, maxY]))]);
}

export function drawGrid(map: L.Map): void {
  const line = { color: "#2b3b3a", weight: 1, interactive: false };
  for (let at = -GRID_LIMIT; at <= GRID_LIMIT; at += GRID_STEP) {
    L.polyline([[at, -GRID_LIMIT], [at, GRID_LIMIT]], line).addTo(map);
    L.polyline([[-GRID_LIMIT, at], [GRID_LIMIT, at]], line).addTo(map);
    if (at % (GRID_STEP * 2) !== 0) continue;
    const label = L.divIcon({ className: "grid-label", html: `${at / 1000} km`, iconSize: [0, 0] });
    L.marker([at, 0], { icon: label, interactive: false }).addTo(map);
    if (at !== 0) L.marker([0, at], { icon: label, interactive: false }).addTo(map);
  }
}

export function drawBase(map: L.Map, base: BaseMap): L.ImageOverlay {
  const image = L.imageOverlay(base.image, toBounds(base.bounds), { className: "map-image" });
  // Ao trocar de fundo, a cor do mar muda junto.
  image.on("load", () => paintSea(map, image.getElement()));
  image.addTo(map).bringToBack();
  return image;
}

/**
 * Pinta o que fica fora da imagem com a cor do mar do canto dela.
 * Assim o oceano parece não ter fim.
 */
function paintSea(map: L.Map, picture: HTMLImageElement | undefined): void {
  if (!picture) return;
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const paint = canvas.getContext("2d");
  if (!paint) return;
  paint.drawImage(picture, 2, 2, 1, 1, 0, 0, 1, 1);
  try {
    const [red, green, blue] = paint.getImageData(0, 0, 1, 1).data;
    map.getContainer().style.background = `rgb(${red} ${green} ${blue})`;
  } catch {
    // Sem permissão para ler a imagem: fica o fundo de sempre.
  }
}

export function drawNames(layer: L.LayerGroup, names: PlaceName[]): void {
  for (const { name, at, water } of names) {
    const label = document.createElement("span");
    label.textContent = name;
    const className = water ? "place-name water-name" : "place-name";
    const icon = L.divIcon({ className, html: label, iconSize: [0, 0] });
    L.marker(toLatLng(pairPoint(at)), { icon, interactive: false, zIndexOffset: 10000 }).addTo(layer);
  }
}

export function playerIcon(headingDegrees: number | null): L.DivIcon {
  const shape =
    headingDegrees === null
      ? `<circle cx="14" cy="14" r="8" />`
      : `<path d="M14 2 L23 25 L14 20 L5 25 Z" transform="rotate(${headingDegrees} 14 14)" />`;
  return L.divIcon({
    className: "player",
    iconSize: [28, 28],
    html: `<svg width="28" height="28" fill="#ffb347" stroke="#10151a" stroke-width="2">${shape}</svg>`,
  });
}
