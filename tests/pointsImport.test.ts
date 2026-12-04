import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { paintedSpots, readPngAlpha } from "../src/core/paintedSpots";
import { findCategory } from "../src/core/places";
import { importPoints } from "../src/core/pointsImport";

const source = (points: unknown[]) =>
  JSON.stringify({
    imageBounds: { south: -616, west: -560, north: 618, east: 674 },
    points,
    water: [{ name: "Dam Lake", lat: 261, lng: 76 }],
    structures: [],
    spawns: [],
  });

describe("pontos do islemaps.com", () => {
  it("troca o sinal do norte e multiplica por 1000", () => {
    const data = importPoints(source([{ type: "Boar", lat: 390.427, lng: -147.898 }]));
    expect(data.points).toEqual([{ category: "boar", at: [-390_427, -147_898] }]);
    expect(data.names).toEqual([{ name: "Dam Lake", at: [-261_000, 76_000], water: true }]);
    expect(data.imageBounds).toEqual({
      minX: -618_000,
      maxX: 616_000,
      minY: -560_000,
      maxY: 674_000,
    });
  });

  it("guarda o nome das estruturas e dos nascimentos", () => {
    const data = JSON.parse(source([])) as Record<string, unknown>;
    data.structures = [{ name: "North Dome", lat: 188, lng: -109 }];
    data.spawns = [{ name: "East Swamp", lat: 135, lng: 471 }];
    expect(importPoints(JSON.stringify(data)).points).toEqual([
      { category: "structure", at: [-188_000, -109_000], name: "North Dome" },
      { category: "spawn", at: [-135_000, 471_000], name: "East Swamp" },
    ]);
  });

  it("usa só tipos que existem no app", () => {
    const types = ["Boar", "Bunny", "Chicken", "Crab", "Deer", "Frog", "Goat", "Salt", "Teno", "Turtle"];
    const { points } = importPoints(source(types.map((type) => ({ type, lat: 1, lng: 1 }))));
    for (const point of points) expect(findCategory(point.category)).toBeDefined();
  });

  it("recusa tipo desconhecido", () => {
    expect(() => importPoints(source([{ type: "Dragon", lat: 1, lng: 1 }]))).toThrow("Dragon");
  });
});

/** Monta um PNG pequeno. Cada linha escolhe o próprio filtro. */
function png(rows: { filter: number; alpha: number[] }[]): Buffer {
  const width = rows[0]!.alpha.length;
  const pixels = rows.map((row) => row.alpha.flatMap((a) => [10, 20, 30, a]));
  const paeth = (a: number, b: number, c: number) => {
    const p = a + b - c;
    const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  const raw = Buffer.from(
    rows.flatMap(({ filter }, y) => [
      filter,
      ...pixels[y]!.map((value, i) => {
        const left = i >= 4 ? pixels[y]![i - 4]! : 0;
        const up = y > 0 ? pixels[y - 1]![i]! : 0;
        const corner = y > 0 && i >= 4 ? pixels[y - 1]![i - 4]! : 0;
        const guess = [0, left, up, (left + up) >> 1, paeth(left, up, corner)][filter]!;
        return (value - guess) & 255;
      }),
    ]),
  );
  const chunk = (type: string, data: Buffer) => {
    const size = Buffer.alloc(4);
    size.writeUInt32BE(data.length);
    return Buffer.concat([size, Buffer.from(type, "latin1"), data, Buffer.alloc(4)]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(rows.length, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

describe("leitura da imagem da água", () => {
  const alpha = [0, 255, 90, 7];

  it("entende os cinco filtros do PNG", () => {
    const image = readPngAlpha(png([0, 1, 2, 3, 4].map((filter) => ({ filter, alpha }))));
    expect([image.width, image.height]).toEqual([4, 5]);
    expect([...image.values]).toEqual([...alpha, ...alpha, ...alpha, ...alpha, ...alpha]);
  });

  it("recusa o que não é PNG", () => {
    expect(() => readPngAlpha(Buffer.from("isto não é uma imagem"))).toThrow("PNG");
  });

  it("acha os quadrados pintados na posição certa", () => {
    const blank = [0, 0, 0, 0];
    const image = readPngAlpha(
      png([blank, blank, [0, 0, 0, 255], blank].map((row) => ({ filter: 0, alpha: row }))),
    );
    const bounds = { minX: 0, maxX: 400, minY: -200, maxY: 200 };
    // O quadrado pintado é o de baixo, à direita.
    expect(paintedSpots(image, bounds, 2)).toEqual([[300, 100]]);
  });
});
