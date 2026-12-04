import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./mapStyle.css";
import "./style.css";
import calibration from "../../data/calibration.json";
import type { ReadPosition } from "../core/api";
import type { BaseMap, MapData } from "../core/mapData";
import { distance, project, type MapPoint } from "../core/projection";
import { element, formatDistance, formatNumber } from "./dom";
import { GuideView } from "./guideView";
import { drawBase, drawGrid, drawNames, toBounds, toLatLng } from "./mapDrawing";
import { placePopup } from "./mapLayers";
import { startMinimapPanel } from "./minimapPanel";
import { PlacesView } from "./placesView";
import { PlayerLayer } from "./playerLayer";
import { loadRouteGrid } from "./routeGridLoader";

const map = L.map("map", {
  crs: L.CRS.Simple,
  minZoom: -5,
  maxZoom: 3,
  zoomSnap: 0.5,
  attributionControl: false,
}).setView([0, 0], -4.5);

const namesLayer = L.layerGroup().addTo(map);
const player = new PlayerLayer(map);
const guide = new GuideView(map);
const places = new PlacesView(map, (label, point) => guide.goTo(label, point));
const follow = element<HTMLInputElement>("follow");
let previous: MapPoint | null = null;

/** Desenha o fundo e monta a escolha entre os fundos. */
function drawBases(bases: BaseMap[]): L.LatLngBounds | null {
  const [first] = bases;
  if (!first) return null;
  const image = drawBase(map, first);

  const select = element<HTMLSelectElement>("base");
  for (const base of bases) {
    const option = document.createElement("option");
    option.textContent = base.label;
    select.append(option);
  }
  select.addEventListener("change", () => {
    const base = bases[select.selectedIndex];
    if (!base) return;
    image.setUrl(base.image);
    image.setBounds(toBounds(base.bounds));
    image.bringToBack();
  });
  element("base-row").hidden = bases.length < 2;
  return toBounds(first.bounds);
}

async function drawMap(data: MapData): Promise<void> {
  const bounds = drawBases(data.bases);
  if (!bounds) return;
  // Com folga, para dar para arrastar a ilha para longe do painel.
  map.setMaxBounds(bounds.pad(1));
  // Deixa livre o espaço do painel, para ele não cobrir a ilha.
  const panelWidth = element("panel").offsetWidth + 24;
  if (!player.placed) map.fitBounds(bounds, { paddingBottomRight: [panelWidth, 0] });
  drawNames(namesLayer, data.names);
  await places.setMap(data);
  // Sem a leitura do mar, o caminho vira uma linha reta.
  guide.setGrid(await loadRouteGrid(data).catch(() => null));
}

async function loadMap(): Promise<void> {
  let data: MapData | null = null;
  try {
    data = await window.tracker.loadMap();
    if (data) await drawMap(data);
  } catch {
    data = null;
    element("provisional").textContent = "Não consegui abrir o mapa. Mostrando só a grade.";
    element("provisional").hidden = false;
  }
  if (!data) drawGrid(map);
  element("names-row").hidden = data === null;
}

function showPosition({ position, time }: ReadPosition): void {
  const point = project(position, calibration);
  const isFirst = !player.placed;
  player.show(point);
  if (follow.checked) map.setView(toLatLng(point), isFirst ? -2 : map.getZoom());

  element("status").textContent = "Posição lida.";
  element("details").hidden = false;
  element("x").textContent = formatNumber(position.x, 3);
  element("y").textContent = formatNumber(position.y, 3);
  element("z").textContent = formatNumber(position.z, 1);
  element("step").textContent = previous ? formatDistance(distance(previous, point)) : "–";
  element("time").textContent = new Date(time).toLocaleTimeString("pt-BR");
  previous = point;
  places.setPosition(position, point);
  guide.setPosition(point);
}

// Um clique em qualquer lugar do mapa também pode ser o destino.
map.on("click", ({ latlng }) => {
  const go = () => {
    map.closePopup();
    guide.goTo("Ponto no mapa", { east: latlng.lng, north: latlng.lat });
  };
  const buttons = [{ label: "Ir para cá", className: "popup-go", action: go }];
  L.popup().setLatLng(latlng).setContent(placePopup("Ponto no mapa", "", buttons)).openOn(map);
});

element<HTMLInputElement>("names").addEventListener("change", (event) => {
  if ((event.target as HTMLInputElement).checked) namesLayer.addTo(map);
  else namesLayer.remove();
});

element("clear").addEventListener("click", () => {
  player.clearTrail();
  window.tracker.clearTrail();
  previous = null;
  element("step").textContent = "–";
});

element("provisional").hidden = !calibration.provisional;

window.tracker.onPosition(showPosition);
void startMinimapPanel();
// Os seus lugares primeiro, para os desenhos do mapa pronto ficarem por último.
void places.load().then(loadMap);
