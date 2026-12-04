import { describe, expect, it } from "vitest";
import { eraseOcean, oceanTest } from "../src/core/oceanFilter";
import { readPng, writePng } from "../src/core/paintedSpots";

/** Mapa de 10 por 10: as 5 colunas da esquerda são terra; as da direita, oceano. */
const width = 10;
const height = 10;
const values = new Uint8Array(width * height);
for (let r = 0; r < height; r += 1) for (let c = 5; c < width; c += 1) values[r * width + c] = 255;
// X cresce para baixo (linhas) e Y para a direita (colunas), de 0 a 1000.
const bounds = { minX: 0, maxX: 1000, minY: 0, maxY: 1000 };
const inOcean = oceanTest({ width, height, values }, bounds, 2);

describe("pontos no oceano", () => {
  it("ponto no meio do oceano sai", () => {
    expect(inOcean([500, 850])).toBe(true);
  });

  it("ponto em terra fica", () => {
    expect(inOcean([500, 200])).toBe(false);
  });

  it("ponto na água, mas perto da costa, fica", () => {
    expect(inOcean([500, 600])).toBe(false);
  });

  it("ponto fora da imagem conta como oceano", () => {
    expect(inOcean([500, 5000])).toBe(true);
  });
});

describe("eraseOcean", () => {
  it("apaga só a pintura do meio do oceano e o PNG volta igual", () => {
    // Pintura toda roxa, do mesmo tamanho do mapa do oceano.
    const pixels = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i += 1) pixels.set([110, 0, 170, 255], i * 4);
    const image = { width, height, pixels };
    const erased = eraseOcean(image, bounds, inOcean);
    // Pelo centro de cada pixel, as colunas 6 a 9 ficam longe da terra; a 5 fica na beira.
    expect(erased).toBe(40);
    const again = readPng(writePng(image));
    expect(again.width).toBe(width);
    expect(Buffer.from(again.pixels).equals(Buffer.from(pixels))).toBe(true);
    expect(again.pixels[(0 * width + 9) * 4 + 3]).toBe(0);
    expect(again.pixels[(0 * width + 5) * 4 + 3]).toBe(255);
  });
});
