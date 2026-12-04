import { describe, expect, it } from "vitest";
import { importMap } from "../src/core/mapImport";
import { findCategory } from "../src/core/places";

const source = (layers: unknown[]) =>
  `window.DATA = ${JSON.stringify({
    meta: {
      width: 100,
      height: 100,
      simpleBounds: { minX: -600, maxX: 400, minY: -500, maxY: 500 },
    },
    overlays: { layers },
  })};`;

const read = (layers: unknown[]) => importMap(source(layers));

describe("conversão do mapa do Bosch", () => {
  it("multiplica os limites por 1000", () => {
    expect(read([]).bounds).toEqual({ minX: -600_000, maxX: 400_000, minY: -500_000, maxY: 500_000 });
  });

  it("lê polígono", () => {
    const [zone] = read([
      { id: "migration_zones", items: [{ label: "A", simple_points: [[0, 0], [1, 2], [3, 4]] }] },
    ]).zones;
    expect(zone).toEqual({
      category: "migration",
      name: "A",
      polygons: [[[0, 0], [1000, 2000], [3000, 4000]]],
    });
  });

  it("lê elipse girada", () => {
    const [zone] = read([
      { id: "sanctuaries", items: [{ simple_center: [10, 20], rx: 5, ry: 2, rotation: 90 }] },
    ]).zones;
    expect(zone?.polygons[0]).toHaveLength(36);
    expect(zone?.polygons[0]?.[0]).toEqual([10_000, 25_000]);
  });

  it("separa os pedaços de uma zona em linhas", () => {
    const [zone] = read([
      {
        id: "patrol_zones",
        items: [
          {
            simple_lines: [
              "0,0,M,", "0,1,", "1,1,", "0,0,",
              "5,5,R=2",
              "9,9,M,#5", "9,8,", "8,8,",
              "3,3,M",
            ],
          },
        ],
      },
    ]).zones;
    expect(zone?.polygons.map((polygon) => polygon.length)).toEqual([4, 36, 3]);
  });

  it("converte os nomes de pixels para o jogo", () => {
    expect(read([{ id: "names", items: [{ label: "Porto", x: 25, y: 10 }] }]).names).toEqual([
      { name: "Porto", at: [-500_000, -250_000] },
    ]);
  });

  it("usa só tipos que existem no app", () => {
    const items = [{ simple_points: [[0, 0], [1, 2], [3, 4]] }];
    const ids = ["migration_zones", "mass_migrations", "patrol_zones", "sanctuaries"];
    for (const zone of read(ids.map((id) => ({ id, items }))).zones) {
      expect(findCategory(zone.category)?.zone).toBe(true);
    }
  });

  it.each([
    ["sem dados", "oi"],
    ["código no lugar de dados", "window.DATA = alert(1);"],
    ["linha desconhecida", source([{ id: "patrol_zones", items: [{ simple_lines: ["a,b"] }] }])],
    ["zona sem formato", source([{ id: "patrol_zones", items: [{ label: "X" }] }])],
  ])("recusa: %s", (_name, text) => {
    expect(() => importMap(text)).toThrow();
  });
});
