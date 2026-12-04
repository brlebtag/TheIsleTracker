import { distance, type MapPoint } from "./projection";

/** Cada tipo de lugar é um filtro no painel. Zonas são círculos; o resto são pontos. */
export const CATEGORIES = [
  { id: "migration", group: "Zonas", label: "Migração", color: "#ffd23f", zone: true, markable: true },
  { id: "mass-migration", group: "Zonas", label: "Migração em massa", color: "#c9a6ff", zone: true, markable: true },
  { id: "patrol", group: "Zonas", label: "Patrulha", color: "#ff8f8f", zone: true, markable: true },
  { id: "sanctuary", group: "Zonas", label: "Santuário", color: "#7dff4f", zone: true, markable: true },
  { id: "boar", group: "Animais", label: "Javali", color: "#c98a5a", zone: false, markable: true },
  { id: "deer", group: "Animais", label: "Cervo", color: "#e0b070", zone: false, markable: true },
  { id: "goat", group: "Animais", label: "Cabra", color: "#e8e0d0", zone: false, markable: true },
  { id: "rabbit", group: "Animais", label: "Coelho", color: "#cfc3b8", zone: false, markable: true },
  { id: "chicken", group: "Animais", label: "Galinha", color: "#ffd76a", zone: false, markable: true },
  { id: "turtle", group: "Animais", label: "Tartaruga", color: "#79b77a", zone: false, markable: true },
  { id: "frog", group: "Animais", label: "Sapo", color: "#8fd14f", zone: false, markable: true },
  { id: "fish", group: "Animais", label: "Peixe", color: "#6fa8ff", zone: false, markable: true },
  { id: "crab", group: "Animais", label: "Caranguejo", color: "#ff7a59", zone: false, markable: true },
  { id: "teno", group: "Animais", label: "Tenonto", color: "#5fd0b0", zone: false, markable: true },
  { id: "other-animal", group: "Animais", label: "Outro animal", color: "#d0a0ff", zone: false, markable: true },
  { id: "plant", group: "Outros", label: "Planta", color: "#4fbf6b", zone: false, markable: true },
  { id: "water", group: "Outros", label: "Água", color: "#3fa9f5", zone: false, markable: true },
  { id: "mud", group: "Outros", label: "Lama", color: "#9a6b43", zone: false, markable: true },
  { id: "salt", group: "Outros", label: "Sal", color: "#ffffff", zone: false, markable: true },
  { id: "danger", group: "Outros", label: "Perigo", color: "#ff4d4d", zone: false, markable: true },
  { id: "structure", group: "Outros", label: "Estrutura", color: "#b0b8c0", zone: false, markable: true },
  { id: "spawn", group: "Outros", label: "Nascimento", color: "#ff9de2", zone: false, markable: true },
  // Imagens do islemaps.com, de um mapa mais antigo. Só para comparar.
  { id: "old-migration", group: "Mapa antigo", label: "Migração antiga", color: "#4f7f99", zone: true, markable: false },
  { id: "old-sanctuary", group: "Mapa antigo", label: "Santuário antigo", color: "#7f9970", zone: true, markable: false },
] as const;

/** Zonas que aparecem com destaque: contorno grosso, sombra escura e etiqueta. */
export const HIGHLIGHTED_ZONES: ReadonlySet<string> = new Set(["migration", "sanctuary"]);

export type Category = (typeof CATEGORIES)[number];
export type CategoryId = Category["id"];

export interface Place {
  id: string;
  category: CategoryId;
  name: string;
  /** Posição nos números do jogo. Continua certa quando a calibração mudar. */
  x: number;
  y: number;
  /** Só para zonas. */
  radiusMeters?: number;
}

export const MAX_NAME_LENGTH = 60;
export const MIN_RADIUS_METERS = 10;
export const MAX_RADIUS_METERS = 3000;

const byId = new Map<string, Category>(CATEGORIES.map((category) => [category.id, category]));

export function findCategory(id: string): Category | undefined {
  return byId.get(id);
}

export function isPlace(value: unknown): value is Place {
  if (typeof value !== "object" || value === null) return false;
  const place = value as Record<string, unknown>;
  const category = typeof place.category === "string" ? byId.get(place.category) : undefined;
  if (!category?.markable) return false;
  if (typeof place.id !== "string" || place.id === "") return false;
  if (typeof place.name !== "string" || place.name.length > MAX_NAME_LENGTH) return false;
  if (!Number.isFinite(place.x) || !Number.isFinite(place.y)) return false;
  if (!category.zone) return place.radiusMeters === undefined;
  const radius = place.radiusMeters;
  return typeof radius === "number" && radius >= MIN_RADIUS_METERS && radius <= MAX_RADIUS_METERS;
}

export function isPlaceList(value: unknown): value is Place[] {
  return Array.isArray(value) && value.every(isPlace);
}

function closestOnSegment(p: MapPoint, a: MapPoint, b: MapPoint): MapPoint {
  const dx = b.east - a.east;
  const dy = b.north - a.north;
  const length = dx * dx + dy * dy;
  const along = length === 0 ? 0 : ((p.east - a.east) * dx + (p.north - a.north) * dy) / length;
  const t = Math.min(1, Math.max(0, along));
  return { east: a.east + t * dx, north: a.north + t * dy };
}

/** O ponto do polígono mais perto de você. Dentro dele, é onde você está. */
export function closestOnPolygon(from: MapPoint, polygon: MapPoint[]): MapPoint {
  let inside = false;
  let nearest = polygon[0] ?? from;
  polygon.forEach((a, index) => {
    const b = polygon[(index + 1) % polygon.length] ?? a;
    const crosses = a.north > from.north !== b.north > from.north;
    if (crosses) {
      const at = a.east + ((from.north - a.north) / (b.north - a.north)) * (b.east - a.east);
      if (from.east < at) inside = !inside;
    }
    const point = closestOnSegment(from, a, b);
    if (distance(from, point) < distance(from, nearest)) nearest = point;
  });
  return inside ? from : nearest;
}

/** Distância até a borda de um polígono. Dentro dele, é zero. */
export function distanceToPolygon(from: MapPoint, polygon: MapPoint[]): number {
  return distance(from, closestOnPolygon(from, polygon));
}

/** Distância até o lugar. Dentro de uma zona, é zero. */
export function distanceToPlace(from: MapPoint, at: MapPoint, radiusMeters = 0): number {
  return Math.max(0, distance(from, at) - radiusMeters);
}
