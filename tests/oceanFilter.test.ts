import { describe, expect, it } from "vitest";
import { oceanTest } from "../src/core/oceanFilter";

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
