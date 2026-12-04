import { crc32, deflateSync, inflateSync } from "node:zlib";
import type { WorldBounds, WorldPair } from "./mapData";

interface Alpha {
  width: number;
  height: number;
  /** Quanto cada pixel está pintado, de 0 a 255. */
  values: Uint8Array;
}

export interface Rgba {
  width: number;
  height: number;
  /** Quatro números por pixel: vermelho, verde, azul e transparência. */
  pixels: Uint8Array;
}

/** Lê a transparência de um PNG comum (cor e transparência de 8 bits). */
export function readPngAlpha(png: Uint8Array): Alpha {
  const { width, height, pixels } = readPng(png);
  const values = new Uint8Array(width * height);
  for (let i = 0; i < values.length; i += 1) values[i] = pixels[i * 4 + 3]!;
  return { width, height, values };
}

/** Grava um PNG comum (cor e transparência de 8 bits). */
export function writePng({ width, height, pixels }: Rgba): Buffer {
  const rowSize = width * 4;
  const raw = Buffer.alloc((rowSize + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw.set(pixels.subarray(y * rowSize, (y + 1) * rowSize), y * (rowSize + 1) + 1);
  }
  const chunk = (type: string, data: Buffer) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length, 0);
    head.write(type, 4, "latin1");
    const tail = Buffer.alloc(4);
    tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
    return Buffer.concat([head, data, tail]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Lê um PNG comum (cor e transparência de 8 bits). */
export function readPng(png: Uint8Array): Rgba {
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
  const pixels = new Uint8Array(rowSize * height);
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
    pixels.set(row, y * rowSize);
    previous = row;
  }
  return { width, height, pixels };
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
