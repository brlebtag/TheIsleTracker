import type { PlaceName, ReadyZone, WorldBounds, WorldPair } from "./mapData";

/** O arquivo do Bosch guarda as posições divididas por 1000. */
const UNITS = 1000;
const ELLIPSE_POINTS = 36;

const CATEGORY_BY_LAYER: Record<string, string> = {
  migration_zones: "migration",
  mass_migrations: "mass-migration",
  patrol_zones: "patrol",
  sanctuaries: "sanctuary",
};

interface SourceItem {
  label?: string;
  shape?: string;
  x?: number;
  y?: number;
  simple_points?: WorldPair[];
  simple_center?: WorldPair;
  simple_lines?: string[];
  rx?: number;
  ry?: number;
  rotation?: number;
}

interface Source {
  meta: {
    width: number;
    height: number;
    simpleBounds: { minX: number; maxX: number; minY: number; maxY: number };
  };
  overlays: { layers: { id: string; items: SourceItem[] }[] };
}

/** Lê o arquivo como dados. Não executa o código dele. */
function readSource(text: string): Source {
  const start = text.indexOf("=");
  if (start < 0) throw new Error("Arquivo de mapa em formato desconhecido");
  return JSON.parse(text.slice(start + 1).trim().replace(/;$/, "")) as Source;
}

function ellipse(center: WorldPair, rx: number, ry: number, degrees: number): WorldPair[] {
  const turn = (degrees * Math.PI) / 180;
  return Array.from({ length: ELLIPSE_POINTS }, (_unused, step): WorldPair => {
    const angle = (2 * Math.PI * step) / ELLIPSE_POINTS;
    const a = rx * Math.cos(angle);
    const b = ry * Math.sin(angle);
    return [
      center[0] + a * Math.cos(turn) - b * Math.sin(turn),
      center[1] + a * Math.sin(turn) + b * Math.cos(turn),
    ];
  });
}

const NUMBER = String.raw`-?\d+(?:\.\d+)?`;
const LINE = new RegExp(`^(${NUMBER}),(${NUMBER}),(.*)$`);
const RADIUS = new RegExp(`R=(${NUMBER})(?:/(${NUMBER}))?(?:/(${NUMBER}))?`);

/** Cada linha é um ponto. "R=" é uma elipse inteira e "M" começa outro pedaço. */
function pathPolygons(lines: string[]): WorldPair[][] {
  const polygons: WorldPair[][] = [];
  let current: WorldPair[] = [];
  const finish = () => {
    if (current.length >= 3) polygons.push(current);
    current = [];
  };
  for (const line of lines) {
    const match = LINE.exec(line.trim());
    if (!match) throw new Error(`Linha de zona desconhecida: ${line}`);
    const at: WorldPair = [Number(match[1]), Number(match[2])];
    const rest = match[3] ?? "";
    const radius = RADIUS.exec(rest);
    if (radius) {
      finish();
      const rx = Number(radius[1]);
      polygons.push(ellipse(at, rx, Number(radius[2] ?? rx), Number(radius[3] ?? 0)));
      continue;
    }
    if (rest.includes("M")) finish();
    current.push(at);
  }
  finish();
  return polygons;
}

function itemPolygons(item: SourceItem): WorldPair[][] {
  if (item.simple_lines) return pathPolygons(item.simple_lines);
  if (item.simple_points) return [item.simple_points];
  if (item.simple_center && item.rx !== undefined && item.ry !== undefined) {
    return [ellipse(item.simple_center, item.rx, item.ry, item.rotation ?? 0)];
  }
  throw new Error(`Zona sem formato: ${item.label ?? "sem nome"}`);
}

const toWorld = ([x, y]: WorldPair): WorldPair => [Math.round(x * UNITS), Math.round(y * UNITS)];

/** Transforma o arquivo do Bosch Island no formato deste app. */
export function importMap(text: string): {
  bounds: WorldBounds;
  zones: ReadyZone[];
  names: PlaceName[];
} {
  const { meta, overlays } = readSource(text);
  const { minX, maxX, minY, maxY } = meta.simpleBounds;
  const zones: ReadyZone[] = [];
  const names: PlaceName[] = [];

  for (const layer of overlays.layers) {
    const category = CATEGORY_BY_LAYER[layer.id];
    for (const item of layer.items) {
      const name = item.label ?? "";
      if (category) {
        zones.push({ category, name, polygons: itemPolygons(item).map((p) => p.map(toWorld)) });
      } else if (layer.id === "names" && item.x !== undefined && item.y !== undefined) {
        // Os nomes vêm em pixels da imagem: horizontal é Y e vertical é X.
        const x = minX + (item.y / meta.height) * (maxX - minX);
        const y = minY + (item.x / meta.width) * (maxY - minY);
        names.push({ name, at: toWorld([x, y]) });
      }
    }
  }

  const [x0, y0] = toWorld([minX, minY]);
  const [x1, y1] = toWorld([maxX, maxY]);
  return { bounds: { minX: x0, maxX: x1, minY: y0, maxY: y1 }, zones, names };
}
