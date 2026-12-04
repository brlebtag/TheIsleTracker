import { inflateSync } from "node:zlib";
import type { WorldBounds, WorldPair } from "./mapData";

interface Alpha {
  width: number;
  height: number;
  /** Quanto cada pixel está pintado, de 0 a 255. */
  values: Uint8Array;
}

/** Lê a transparência de um PNG comum (cor e transparência de 8 bits). */
export function readPngAlpha(png: Uint8Array): Alpha {
  const file = Buffer.from(png);
  if (file.toString("latin1", 1, 4) !== "PNG") throw new Error("O arquivo não é PNG");
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  if (file[24] !== 8 || file[25] !== 6 || file[28] !== 0) throw new Error("Tipo de PNG não aceito");

  const parts: Buffer[] = [];
  for (let at = 8; at < file.length; ) {
    const size = file.readUInt32BE(at);
    if (file.toString("latin1", at + 4, at + 8) === "IDAT") {
      parts.push(file.subarray(at + 8, at + 8 + size));
    }
    at += size + 12;
  }

  const step = 4;
  const rowSize = width * step;
  const raw = inflateSync(Buffer.concat(parts), { maxOutputLength: (rowSize + 1) * height });
  const values = new Uint8Array(width * height);
  let previous = new Uint8Array(rowSize);
  for (let y = 0; y < height; y += 1) {
    const start = y * (rowSize + 1);
    const filter = raw[start] ?? 0;
    const row = Uint8Array.from(raw.subarray(start + 1, start + 1 + rowSize));
    for (let i = 0; i < rowSize; i += 1) {
      const left = i >= step ? row[i - step]! : 0;
      const up = previous[i]!;
      const corner = i >= step ? previous[i - step]! : 0;
      row[i] = row[i]! + predict(filter, left, up, corner);
    }
    for (let x = 0; x < width; x += 1) values[y * width + x] = row[x * step + 3]!;
    previous = row;
  }
  return { width, height, values };
}

function predict(filter: number, left: number, up: number, corner: number): number {
  if (filter === 0) return 0;
  if (filter === 1) return left;
  if (filter === 2) return up;
  if (filter === 3) return (left + up) >> 1;
  if (filter !== 4) throw new Error("PNG com defeito");
  const guess = left + up - corner;
  const a = Math.abs(guess - left);
  const b = Math.abs(guess - up);
  const c = Math.abs(guess - corner);
  if (a <= b && a <= c) return left;
  return b <= c ? up : corner;
}

/** Divide a imagem em quadrados e devolve o centro dos que têm alguma pintura. */
export function paintedSpots(alpha: Alpha, bounds: WorldBounds, cellPixels: number): WorldPair[] {
  const cells = new Set<number>();
  const columns = Math.ceil(alpha.width / cellPixels);
  alpha.values.forEach((value, index) => {
    if (value < 64) return;
    const column = Math.floor((index % alpha.width) / cellPixels);
    const row = Math.floor(Math.floor(index / alpha.width) / cellPixels);
    cells.add(row * columns + column);
  });
  const xPerPixel = (bounds.maxX - bounds.minX) / alpha.height;
  const yPerPixel = (bounds.maxY - bounds.minY) / alpha.width;
  return [...cells].map((cell): WorldPair => [
    Math.round(bounds.minX + (Math.floor(cell / columns) + 0.5) * cellPixels * xPerPixel),
    Math.round(bounds.minY + ((cell % columns) + 0.5) * cellPixels * yPerPixel),
  ]);
}
