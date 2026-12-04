import L from "leaflet";
import type { Filters } from "../core/api";
import type { MapData } from "../core/mapData";
import {
  type Category,
  closestOnPolygon,
  distanceToPlace,
  findCategory,
  HIGHLIGHTED_ZONES,
  type Place,
} from "../core/places";
import { distance, type MapPoint } from "../core/projection";
import { create } from "./dom";
import { badge } from "./icons";
import { pairPoint, toBounds, toLatLng } from "./mapDrawing";

const NEAREST_COUNT = 8;

export const placeLabel = (place: Place) =>
  place.name || findCategory(place.category)?.label || "Lugar";
const placePoint = (place: Place) => pairPoint([place.x, place.y]);
const labelOf = (id: string) => findCategory(id)?.label ?? "Lugar";

interface DrawnZone {
  category: string;
  name: string;
  polygons: MapPoint[][];
}

interface DrawnPoint {
  category: string;
  name: string;
  point: MapPoint;
}

interface DrawnOverlay {
  category: string;
  image: string;
  bounds: L.LatLngBounds;
  spots: MapPoint[];
  markers: MapPoint[];
}

interface Options {
  /** Com cliques e nomes ao passar o mouse. O minimapa não tem. */
  interactive: boolean;
  onRemove?: (id: string) => void;
  /** Você escolheu ir para este lugar. */
  onGo?: (label: string, point: MapPoint) => void;
}

export interface NearPlace {
  label: string;
  meters: number;
  point: MapPoint;
}

/** Balão com o nome do lugar e os botões. */
export function placePopup(
  title: string,
  text: string,
  buttons: { label: string; className: string; action: () => void }[],
): HTMLElement {
  const box = create("div");
  box.append(create("strong", title));
  if (text) box.append(create("p", text));
  for (const { label, className, action } of buttons) {
    const button = create("button", label, className);
    button.type = "button";
    button.addEventListener("click", action);
    box.append(button);
  }
  return box;
}

/** Sombra escura por baixo do contorno: a zona em destaque aparece em qualquer fundo. */
const HALO: L.PathOptions = {
  color: "#0b1014",
  weight: 7,
  opacity: 0.55,
  fill: false,
  interactive: false,
  className: "zone-halo",
};

function zoneStyle(category: Category): L.PathOptions {
  if (HIGHLIGHTED_ZONES.has(category.id)) {
    return { color: category.color, weight: 3, opacity: 1, fillOpacity: 0.26 };
  }
  // Tracejada: a migração em massa cai em cima da migração, e as duas continuam visíveis.
  const dash = category.id === "mass-migration" ? { dashArray: "8 6" } : {};
  return { color: category.color, weight: 2, fillOpacity: 0.18, ...dash };
}

function badgeIcon(categoryId: string, className: string, mine = false): L.DivIcon {
  const image = create("img");
  image.src = badge(categoryId, mine);
  image.alt = "";
  return L.divIcon({ className: `badge ${className}`, html: image, iconSize: [0, 0] });
}

/** Desenha zonas, ícones e os seus lugares. Serve para o mapa grande e para o minimapa. */
export class MapLayers {
  private places: Place[] = [];
  private zones: DrawnZone[] = [];
  private points: DrawnPoint[] = [];
  private overlays: DrawnOverlay[] = [];
  private hidden = new Set<string>();
  private paint = false;
  private active = true;
  private stale = false;
  private readonly layer = L.layerGroup();
  /** Nomes das zonas, para caberem na largura de cada uma a cada zoom. */
  private tags: { text: HTMLElement; bounds: L.LatLngBounds }[] = [];
  private readonly map: L.Map;

  constructor(
    map: L.Map,
    private readonly options: Options,
  ) {
    this.map = map;
    this.layer.addTo(map);
    const small = options.interactive ? 0 : 6;
    const resize = () => {
      const zoom = map.getZoom();
      const size = (zoom < -3.5 ? 17 : zoom < -2.5 ? 22 : 30) - small;
      map.getContainer().style.setProperty("--badge", `${size}px`);
      map.getContainer().classList.toggle("far", zoom < -2.5);
    };
    map.on("zoomend", resize);
    map.on("zoomend", () => this.fitTags());
    resize();
  }

  setMap(data: MapData): void {
    this.zones = data.zones.map(({ category, name, polygons }) => ({
      category,
      name,
      polygons: polygons.map((polygon) => polygon.map(pairPoint)),
    }));
    this.points = data.points.map(({ category, at, name = "" }) => ({
      category,
      name,
      point: pairPoint(at),
    }));
    this.overlays = data.overlays.map(({ category, image, bounds, spots, markers }) => ({
      category,
      image,
      bounds: toBounds(bounds),
      spots: spots.map(pairPoint),
      markers: markers.map(pairPoint),
    }));
    this.redraw();
  }

  setPlaces(places: Place[]): void {
    this.places = places;
    this.redraw();
  }

  setFilters({ hidden, paint }: Filters): void {
    this.hidden = new Set(hidden);
    this.paint = paint;
    this.redraw();
  }

  /** Parado, só guarda as mudanças. Ao voltar, desenha tudo de uma vez. */
  setActive(active: boolean): void {
    this.active = active;
    if (active && this.stale) this.redraw();
  }

  redraw(): void {
    this.stale = !this.active;
    if (!this.active) return;
    this.layer.clearLayers();
    this.tags = [];
    for (const overlay of this.shown(this.overlays)) this.drawOverlay(overlay);
    for (const zone of this.shown(this.zones)) this.drawZone(zone);
    for (const point of this.shown(this.points)) this.drawPoint(point);
    for (const place of this.shown(this.places)) this.drawPlace(place);
  }

  /** Quantos itens há de cada tipo, mesmo os escondidos. */
  count(id: string): number {
    const patches = this.overlays.find((overlay) => overlay.category === id)?.markers.length ?? 0;
    const all = [...this.places, ...this.zones, ...this.points];
    return patches + all.filter((item) => item.category === id).length;
  }

  /** O lugar mais perto de cada tipo que está ligado. */
  nearest(from: MapPoint): NearPlace[] {
    const best = new Map<string, NearPlace>();
    const offer = (id: string, label: string, point: MapPoint, meters = distance(from, point)) => {
      const current = best.get(id);
      if (!current || meters < current.meters) best.set(id, { label, meters, point });
    };

    for (const place of this.shown(this.places)) {
      const point = placePoint(place);
      const meters = distanceToPlace(from, point, place.radiusMeters);
      offer(place.category, placeLabel(place), point, meters);
    }
    for (const zone of this.shown(this.zones)) {
      for (const polygon of zone.polygons) {
        const label = `${labelOf(zone.category)}: ${zone.name}`;
        offer(zone.category, label, closestOnPolygon(from, polygon));
      }
    }
    for (const { category, name, point } of this.shown(this.points)) {
      const label = name ? `${labelOf(category)}: ${name}` : labelOf(category);
      offer(category, label, point);
    }
    for (const { category, spots } of this.shown(this.overlays)) {
      // O mapa antigo serve só para comparar.
      if (!findCategory(category)?.markable) continue;
      for (const spot of spots) offer(category, labelOf(category), spot);
    }
    return [...best.values()].sort((a, b) => a.meters - b.meters).slice(0, NEAREST_COUNT);
  }

  private shown<T extends { category: string }>(items: T[]): T[] {
    return items.filter((item) => !this.hidden.has(item.category));
  }

  private tip<T extends L.Layer>(shape: T, text: string, sticky = false): T {
    if (this.options.interactive) shape.bindTooltip(create("span", text), { sticky });
    return shape;
  }

  private drawOverlay({ category, image, bounds, markers }: DrawnOverlay): void {
    // Com ícones, a pintura só aparece se você pedir.
    if (markers.length === 0 || this.paint) {
      const className = `ready-overlay overlay-${category}`;
      L.imageOverlay(image, bounds, { className }).addTo(this.layer);
    }
    for (const point of markers) {
      const marker = L.marker(toLatLng(point), {
        icon: badgeIcon(category, `patch-${category}`),
        interactive: this.options.interactive,
      });
      this.goable(this.tip(marker, labelOf(category)), labelOf(category), "", point);
      marker.addTo(this.layer);
    }
  }

  private drawZone(zone: DrawnZone): void {
    const category = findCategory(zone.category);
    if (!category) return;
    const rings = zone.polygons.map((polygon) => [polygon.map(toLatLng)]);
    const highlighted = HIGHLIGHTED_ZONES.has(category.id);
    if (highlighted) L.polygon(rings, HALO).addTo(this.layer);
    const shape = L.polygon(rings, {
      ...zoneStyle(category),
      className: "ready-zone",
      interactive: this.options.interactive,
      bubblingMouseEvents: false,
    });
    const label = `${category.label}: ${zone.name}`;
    // Em uma zona, o destino é o lugar exato em que você clicou.
    this.goable(this.tip(shape, label, true), label, "", null);
    shape.addTo(this.layer);
    // No minimapa, a etiqueta cobriria demais. Lá basta o contorno.
    if (highlighted && this.options.interactive) this.drawTag(category, zone, shape);
  }

  /**
   * O nome fica no meio da zona, meio transparente, por cima da área.
   * De longe, só o nome aparece; a cor diz o tipo.
   */
  private drawTag(category: Category, zone: DrawnZone, shape: L.Polygon): void {
    const tag = create("span");
    tag.append(create("span", `${category.label} · `, "tag-kind"), zone.name);
    tag.style.setProperty("--tag", category.color);
    L.marker(shape.getCenter(), {
      icon: L.divIcon({ className: `zone-tag tag-${category.id}`, html: tag, iconSize: [0, 0] }),
      interactive: false,
      keyboard: false,
      // Os ícones ficam por cima do nome.
      zIndexOffset: -1000,
    }).addTo(this.layer);
    this.tags.push({ text: tag, bounds: shape.getBounds() });
    this.fitTags();
  }

  /**
   * O nome quebra em linhas para caber dentro da zona, no zoom de agora.
   * Se mesmo assim não couber, some até você aproximar.
   */
  private fitTags(): void {
    for (const { text, bounds } of this.tags) {
      const corner = this.map.project(bounds.getNorthEast());
      const other = this.map.project(bounds.getSouthWest());
      const width = (corner.x - other.x) * 0.7;
      const height = (other.y - corner.y) * 0.7;
      text.style.visibility = "";
      text.style.maxWidth = `${Math.round(width)}px`;
      const fits = text.scrollWidth <= width && text.offsetHeight <= height;
      text.style.visibility = fits ? "" : "hidden";
    }
  }

  private drawPoint({ category, name, point }: DrawnPoint): void {
    const marker = L.marker(toLatLng(point), {
      icon: badgeIcon(category, "ready-point"),
      interactive: this.options.interactive,
    });
    const label = labelOf(category);
    const title = name ? `${label}: ${name}` : label;
    this.goable(this.tip(marker, title), title, "", point);
    marker.addTo(this.layer);
  }

  private drawPlace(place: Place): void {
    const category = findCategory(place.category);
    if (!category) return;
    const at = toLatLng(placePoint(place));
    const interactive = this.options.interactive;
    if (place.radiusMeters !== undefined && HIGHLIGHTED_ZONES.has(category.id)) {
      L.circle(at, { ...HALO, radius: place.radiusMeters }).addTo(this.layer);
    }
    const shape =
      place.radiusMeters === undefined
        ? L.marker(at, {
            icon: badgeIcon(category.id, "my-place", true),
            zIndexOffset: 5000,
            interactive,
          })
        : L.circle(at, {
            ...zoneStyle(category),
            radius: place.radiusMeters,
            className: "my-zone",
            interactive,
            bubblingMouseEvents: false,
          });
    const label = placeLabel(place);
    this.goable(this.tip(shape, label), label, category.label, placePoint(place), place.id);
    shape.addTo(this.layer);
  }

  /** Um clique abre o balão com "Ir para cá". Nos seus lugares, também dá para apagar. */
  private goable(
    shape: L.Layer,
    title: string,
    text: string,
    point: MapPoint | null,
    removeId?: string,
  ): void {
    const { onGo, onRemove } = this.options;
    if (!onGo) return;
    shape.on("click", (event: L.LeafletMouseEvent) => {
      const target = point ?? { east: event.latlng.lng, north: event.latlng.lat };
      const close = () => this.map.closePopup();
      const go = () => {
        close();
        onGo(title, target);
      };
      const buttons = [{ label: "Ir para cá", className: "popup-go", action: go }];
      if (removeId !== undefined && onRemove) {
        const remove = () => {
          close();
          onRemove(removeId);
        };
        buttons.push({ label: "Apagar", className: "popup-remove", action: remove });
      }
      L.popup()
        .setLatLng(toLatLng(target))
        .setContent(placePopup(title, text, buttons))
        .openOn(this.map);
    });
  }
}
