import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CATEGORIES, distanceToPlace, distanceToPolygon, isPlace, type Place } from "../src/core/places";
import { PlacesFile } from "../src/main/placesFile";

const boar: Place = { id: "1", category: "boar", name: "Javali do rio", x: -1000, y: 2000 };
const zone: Place = { id: "2", category: "migration", name: "", x: 0, y: 0, radiusMeters: 300 };

describe("tipos de lugar", () => {
  it("não repete nenhum código", () => {
    const ids = CATEGORIES.map((category) => category.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("conferência de um lugar", () => {
  it("aceita ponto e zona", () => {
    expect(isPlace(boar)).toBe(true);
    expect(isPlace(zone)).toBe(true);
  });

  it.each([
    ["nada", null],
    ["tipo que não existe", { ...boar, category: "dragon" }],
    ["tipo que não dá para marcar", { ...zone, category: "old-migration" }],
    ["sem código", { ...boar, id: "" }],
    ["posição inválida", { ...boar, x: Number.NaN }],
    ["posição em texto", { ...boar, y: "10" }],
    ["nome comprido demais", { ...boar, name: "a".repeat(61) }],
    ["ponto com raio", { ...boar, radiusMeters: 100 }],
    ["zona sem raio", { ...zone, radiusMeters: undefined }],
    ["zona com raio negativo", { ...zone, radiusMeters: -5 }],
    ["zona grande demais", { ...zone, radiusMeters: 99_999 }],
  ])("recusa: %s", (_name, value) => {
    expect(isPlace(value)).toBe(false);
  });
});

describe("distância", () => {
  const me = { east: 0, north: 0 };

  it("até um ponto", () => {
    expect(distanceToPlace(me, { east: 300, north: 400 })).toBe(500);
  });

  it("até a borda da zona, e zero dentro dela", () => {
    expect(distanceToPlace(me, { east: 300, north: 400 }, 200)).toBe(300);
    expect(distanceToPlace(me, { east: 30, north: 40 }, 200)).toBe(0);
  });
});

describe("distância até um polígono", () => {
  // Formato de "L", para conferir também o canto que fica de fora.
  const shape = [[0, 0], [100, 0], [100, 40], [40, 40], [40, 100], [0, 100]].map(
    ([east = 0, north = 0]) => ({ east, north }),
  );

  it.each([
    ["dentro", 20, 20, 0],
    ["dentro da perna de cima", 20, 80, 0],
    ["no canto de fora do L", 70, 70, 30],
    ["à direita", 130, 20, 30],
    ["na diagonal", 130, -40, 50],
  ])("%s", (_name, east, north, meters) => {
    expect(distanceToPolygon({ east, north }, shape)).toBeCloseTo(meters);
  });
});

describe("arquivo de lugares", () => {
  let folder: string;
  let file: string;

  beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), "isle-tracker-"));
    file = path.join(folder, "dados", "lugares.json");
  });
  afterEach(() => rm(folder, { recursive: true, force: true }));

  it("começa vazio", async () => {
    expect(await new PlacesFile(file).load()).toEqual([]);
  });

  it("salva e lê de volta", async () => {
    await new PlacesFile(file).save([boar, zone]);
    expect(await new PlacesFile(file).load()).toEqual([boar, zone]);
  });

  it("fica com o último pedido quando vários chegam juntos", async () => {
    const places = new PlacesFile(file);
    await Promise.all([places.save([boar]), places.save([boar, zone]), places.save([zone])]);
    expect(await places.load()).toEqual([zone]);
  });

  it("recusa lista inválida sem mexer no arquivo", async () => {
    const places = new PlacesFile(file);
    await places.save([boar]);
    await expect(places.save([{ ...boar, x: "oi" }])).rejects.toThrow("inválida");
    expect(await places.load()).toEqual([boar]);
  });

  it("guarda o arquivo com defeito em vez de apagar", async () => {
    const places = new PlacesFile(file);
    await places.save([boar]);
    await writeFile(file, "{ quebrado", "utf8");
    expect(await places.load()).toEqual([]);
    const [kept] = await readdir(path.dirname(file));
    expect(kept).toContain("defeito");
    expect(await readFile(path.join(path.dirname(file), kept!), "utf8")).toBe("{ quebrado");
  });
});
