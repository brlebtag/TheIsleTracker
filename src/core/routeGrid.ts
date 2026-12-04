import type { MapPoint } from "./projection";

export const LAND = 0;
export const FRESH = 1;
export const SEA = 2;
export const ROCK = 3;

/** Área do mapa, em metros. */
export interface Area {
  west: number;
  east: number;
  south: number;
  north: number;
}

/** O mapa dividido em quadradinhos: terra, água doce, mar ou pedra. */
export class RouteGrid {
  constructor(
    readonly columns: number,
    readonly rows: number,
    /** Linha por linha, de cima (norte) para baixo (sul). */
    readonly kinds: Uint8Array,
    readonly area: Area,
  ) {
    if (kinds.length !== columns * rows) throw new Error("Grade com tamanho errado");
  }

  get cellWidth(): number {
    return (this.area.east - this.area.west) / this.columns;
  }

  get cellHeight(): number {
    return (this.area.north - this.area.south) / this.rows;
  }

  /** Número do quadradinho, ou -1 se o ponto está fora do mapa. */
  cellAt(point: MapPoint): number {
    const column = Math.floor((point.east - this.area.west) / this.cellWidth);
    const row = Math.floor((this.area.north - point.north) / this.cellHeight);
    if (column < 0 || row < 0 || column >= this.columns || row >= this.rows) return -1;
    return row * this.columns + column;
  }

  center(cell: number): MapPoint {
    const column = cell % this.columns;
    const row = Math.floor(cell / this.columns);
    return {
      east: this.area.west + (column + 0.5) * this.cellWidth,
      north: this.area.north - (row + 0.5) * this.cellHeight,
    };
  }

  kindAt(point: MapPoint): number {
    const cell = this.cellAt(point);
    return cell < 0 ? SEA : this.kinds[cell]!;
  }

  /** Marca água doce. Não muda o que já é mar. */
  addFresh(points: MapPoint[]): void {
    for (const point of points) {
      const cell = this.cellAt(point);
      if (cell >= 0 && this.kinds[cell] === LAND) this.kinds[cell] = FRESH;
    }
  }
}

/** O azul escuro do mar no mapa. Lagos e rios doces são mais verdes ou cinzas. */
export function isSeaColor(red: number, green: number, blue: number): boolean {
  return blue > 55 && blue - red > 40 && blue - green > 22;
}

/** Cinza de pedra: pouca cor, nem escuro como a mata nem claro como a areia. */
export function isRockColor(red: number, green: number, blue: number): boolean {
  const most = Math.max(red, green, blue);
  const least = Math.min(red, green, blue);
  const gray = most - least < 45 && red >= blue - 4 && red >= green - 8;
  return gray && most > 70 && most < 205 && blue > 55 && !isSeaColor(red, green, blue);
}

/** Uma pedra precisa ser grande: olha também os vizinhos, até esta distância em quadradinhos. */
const ROCK_REACH = 2;
const ROCK_SHARE = 0.55;
/** Folga em volta da pedra, em quadradinhos, para o caminho não raspar nela. */
const ROCK_MARGIN = 2;
/** Perto do mar, cinza claro costuma ser praia. */
const BEACH_REACH = 4;

/** Marca como pedra as manchas cinzas longe da praia. `share` vai de 0 a 1 por quadradinho. */
export function markRocks(grid: RouteGrid, share: Float32Array): void {
  const { columns, rows, kinds } = grid;
  const around = (cell: number, reach: number, visit: (near: number) => void) => {
    const column = cell % columns;
    const row = Math.floor(cell / columns);
    for (let y = Math.max(0, row - reach); y <= Math.min(rows - 1, row + reach); y += 1) {
      for (let x = Math.max(0, column - reach); x <= Math.min(columns - 1, column + reach); x += 1) {
        visit(y * columns + x);
      }
    }
  };
  const rocks: number[] = [];
  for (let cell = 0; cell < kinds.length; cell += 1) {
    if (kinds[cell] !== LAND) continue;
    let sum = 0;
    let count = 0;
    around(cell, ROCK_REACH, (near) => {
      sum += share[near]!;
      count += 1;
    });
    if (sum / count < ROCK_SHARE) continue;
    let beach = false;
    around(cell, BEACH_REACH, (near) => {
      if (kinds[near] === SEA) beach = true;
    });
    if (!beach) rocks.push(cell);
  }
  for (const cell of rocks) {
    around(cell, ROCK_MARGIN, (near) => {
      if (kinds[near] === LAND) kinds[near] = ROCK;
    });
  }
}

/** Monta a grade a partir das cores da imagem. Um quadradinho é mar se a maior parte dele for. */
export function gridFromPixels(
  pixels: ArrayLike<number>,
  width: number,
  height: number,
  cellPixels: number,
  area: Area,
): RouteGrid {
  const columns = Math.ceil(width / cellPixels);
  const rows = Math.ceil(height / cellPixels);
  const sea = new Uint16Array(columns * rows);
  const rock = new Uint16Array(columns * rows);
  const total = new Uint16Array(columns * rows);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const cell = Math.floor(y / cellPixels) * columns + Math.floor(x / cellPixels);
      const at = (y * width + x) * 4;
      total[cell]! += 1;
      const [red, green, blue] = [pixels[at]!, pixels[at + 1]!, pixels[at + 2]!];
      if (isSeaColor(red, green, blue)) sea[cell]! += 1;
      else if (isRockColor(red, green, blue)) rock[cell]! += 1;
    }
  }
  const kinds = new Uint8Array(columns * rows);
  for (let cell = 0; cell < kinds.length; cell += 1) {
    if (sea[cell]! * 2 >= total[cell]!) kinds[cell] = SEA;
  }
  // A última coluna e a última linha podem passar um pouco da imagem.
  const perPixelX = (area.east - area.west) / width;
  const perPixelY = (area.north - area.south) / height;
  const grid = new RouteGrid(columns, rows, kinds, {
    west: area.west,
    north: area.north,
    east: area.west + columns * cellPixels * perPixelX,
    south: area.north - rows * cellPixels * perPixelY,
  });
  markRocks(grid, Float32Array.from(rock, (amount, cell) => amount / total[cell]!));
  return grid;
}

/** Cores do mapa desenhado (tools/desenhar-mapa) e o tipo de chão de cada uma. */
export const DRAWN_PALETTE: readonly { rgb: readonly [number, number, number]; kind: number }[] = [
  { rgb: [31, 63, 99], kind: SEA },
  { rgb: [74, 163, 223], kind: FRESH },
  { rgb: [227, 214, 168], kind: LAND },
  { rgb: [143, 139, 128], kind: ROCK },
  { rgb: [63, 107, 52], kind: LAND },
  { rgb: [134, 168, 90], kind: LAND },
  { rgb: [196, 154, 98], kind: LAND },
  { rgb: [107, 74, 63], kind: ROCK },
  { rgb: [185, 179, 166], kind: LAND },
];

function nearestKind(red: number, green: number, blue: number): number {
  let best = LAND;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const { rgb, kind } of DRAWN_PALETTE) {
    const distance = (red - rgb[0]) ** 2 + (green - rgb[1]) ** 2 + (blue - rgb[2]) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = kind;
    }
  }
  return best;
}

/** Monta a grade a partir do mapa desenhado: cada quadradinho fica com o tipo mais comum nele. */
export function gridFromDrawn(
  pixels: ArrayLike<number>,
  width: number,
  height: number,
  cellPixels: number,
  area: Area,
): RouteGrid {
  const columns = Math.ceil(width / cellPixels);
  const rows = Math.ceil(height / cellPixels);
  const votes = new Uint16Array(columns * rows * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const cell = Math.floor(y / cellPixels) * columns + Math.floor(x / cellPixels);
      const at = (y * width + x) * 4;
      votes[cell * 4 + nearestKind(pixels[at]!, pixels[at + 1]!, pixels[at + 2]!)]! += 1;
    }
  }
  const kinds = new Uint8Array(columns * rows);
  for (let cell = 0; cell < kinds.length; cell += 1) {
    let best = LAND;
    for (const kind of [SEA, FRESH, ROCK]) if (votes[cell * 4 + kind]! > votes[cell * 4 + best]!) best = kind;
    kinds[cell] = best;
  }
  const perPixelX = (area.east - area.west) / width;
  const perPixelY = (area.north - area.south) / height;
  return new RouteGrid(columns, rows, kinds, {
    west: area.west,
    north: area.north,
    east: area.west + columns * cellPixels * perPixelX,
    south: area.north - rows * cellPixels * perPixelY,
  });
}
