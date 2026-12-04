import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./mapStyle.css";
import "./minimap.css";
import calibration from "../../data/calibration.json";
import { ageText } from "../core/age";
import type { MinimapState, ReadPosition } from "../core/api";
import { directionOf } from "../core/direction";
import type { Guide } from "../core/guide";
import { project, type MapPoint } from "../core/projection";
import { element, formatDistance } from "./dom";
import { loadIcons } from "./icons";
import { drawBase, drawGrid, toLatLng } from "./mapDrawing";
import { MapLayers } from "./mapLayers";
import { PlayerLayer } from "./playerLayer";
import { RouteLayer } from "./routeLayer";

const AGE_INTERVAL_MS = 5000;

const map = L.map("map", {
  crs: L.CRS.Simple,
  minZoom: -5,
  maxZoom: 3,
  zoomSnap: 0.5,
  attributionControl: false,
  zoomControl: false,
  zoomAnimation: false,
  fadeAnimation: false,
  dragging: false,
  scrollWheelZoom: false,
  doubleClickZoom: false,
  boxZoom: false,
  keyboard: false,
  touchZoom: false,
}).setView([0, 0], -2.5);

const layers = new MapLayers(map, { interactive: false });
const route = new RouteLayer(map);
const player = new PlayerLayer(map);
let center: MapPoint = { east: 0, north: 0 };
let zoom = -2.5;
let readAt: number | null = null;
let moving = false;
let guide: Guide | null = null;

function guideText(): string {
  if (!guide) return "";
  if (guide.arrived || guide.degrees === null) return "Você chegou! · ";
  return `${directionOf(guide.degrees).arrow} ${formatDistance(guide.meters)} · `;
}

function refreshText(): void {
  const waiting = "Tab e Asset Location";
  const age = readAt === null ? waiting : ageText(Date.now() - readAt);
  element("age").textContent = moving ? "Arraste para mudar de lugar" : guideText() + age;
}

function showView(): void {
  map.invalidateSize({ animate: false });
  map.setView(toLatLng(center), zoom, { animate: false });
}

function showState(state: MinimapState): void {
  const { opacity, round } = state.settings;
  layers.setActive(state.visible);
  moving = state.moving;
  zoom = state.settings.zoom;
  document.body.classList.toggle("round", round);
  document.body.classList.toggle("moving", moving);
  // Ao mudar de lugar, fica sólido para você enxergar.
  document.body.style.opacity = String(moving ? 1 : opacity);
  refreshText();
  showView();
}

function showPosition({ position, time }: ReadPosition): void {
  center = project(position, calibration);
  readAt = time;
  player.show(center);
  refreshText();
  showView();
}

async function start(): Promise<void> {
  window.tracker.onMinimap(showState);
  window.tracker.onPosition(showPosition);
  window.tracker.onFilters((filters) => layers.setFilters(filters));
  window.tracker.onPlaces((places) => layers.setPlaces(places));
  window.tracker.onGuide((next) => {
    guide = next;
    route.show(next);
    refreshText();
  });
  window.tracker.onClearTrail(() => player.clearTrail());
  window.addEventListener("resize", showView);
  setInterval(refreshText, AGE_INTERVAL_MS);
  showState(await window.tracker.minimapState());

  const data = await window.tracker.loadMap().catch(() => null);
  const [base] = data?.bases ?? [];
  if (base) drawBase(map, base);
  else drawGrid(map);
  await loadIcons(data?.icons ?? {});
  layers.setPlaces(await window.tracker.loadPlaces().catch(() => []));
  if (data) layers.setMap(data);
}

void start();
