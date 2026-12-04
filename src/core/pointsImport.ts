import type { PlaceName, ReadyPoint, WorldBounds, WorldPair } from "./mapData";

/** O site guarda as posições divididas por 1000, com o norte positivo. */
const UNITS = 1000;

const CATEGORY_BY_TYPE: Record<string, string> = {
  Boar: "boar",
  Bunny: "rabbit",
  Chicken: "chicken",
  Crab: "crab",
  Deer: "deer",
  Frog: "frog",
  Goat: "goat",
  Salt: "salt",
  Teno: "teno",
  Turtle: "turtle",
};

interface Spot {
  lat: number;
  lng: number;
}

interface Source {
  imageBounds: { south: number; west: number; north: number; east: number };
  points: (Spot & { type: string })[];
  water: (Spot & { name: string })[];
  structures: (Spot & { name: string })[];
  spawns: (Spot & { name: string })[];
}

/** No jogo, X cresce para o sul. Por isso o sinal de "lat" troca. */
function toWorld({ lat, lng }: Spot): WorldPair {
  return [Math.round(-lat * UNITS), Math.round(lng * UNITS)];
}

/** Transforma os dados do islemaps.com no formato deste app. */
export function importPoints(text: string): {
  points: ReadyPoint[];
  names: PlaceName[];
  imageBounds: WorldBounds;
} {
  const source = JSON.parse(text) as Source;
  const points = source.points.map((point): ReadyPoint => {
    const category = CATEGORY_BY_TYPE[point.type];
    if (!category) throw new Error(`Tipo de ponto desconhecido: ${point.type}`);
    return { category, at: toWorld(point) };
  });
  const named = (category: string, items: (Spot & { name: string })[]) =>
    items.map((item): ReadyPoint => ({ category, at: toWorld(item), name: item.name }));
  points.push(...named("structure", source.structures), ...named("spawn", source.spawns));
  const names = source.water.map((item): PlaceName => ({
    name: item.name,
    at: toWorld(item),
    water: true,
  }));
  const { south, west, north, east } = source.imageBounds;
  const [minX, minY] = toWorld({ lat: north, lng: west });
  const [maxX, maxY] = toWorld({ lat: south, lng: east });
  return { points, names, imageBounds: { minX, maxX, minY, maxY } };
}
