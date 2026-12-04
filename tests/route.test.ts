import { describe, expect, it } from "vitest";
import { directionOf } from "../src/core/direction";
import { makeGuide } from "../src/core/guide";
import { findRoute, pointAhead } from "../src/core/route";
import { DRAWN_PALETTE, FRESH, gridFromDrawn, gridFromPixels, isRockColor, isSeaColor, LAND, markRocks, ROCK, RouteGrid, SEA } from "../src/core/routeGrid";

/** Grade com letras: "." terra, "~" água doce, "#" mar, "^" pedra. Cada letra tem 10 metros. */
function draw(...lines: string[]): RouteGrid {
  const kinds = Uint8Array.from(
    lines.join("").split("").map((letter) => ({ ".": LAND, "~": FRESH, "#": SEA, "^": ROCK })[letter]!),
  );
  const columns = lines[0]!.length;
  return new RouteGrid(columns, lines.length, kinds, {
    west: 0,
    north: 0,
    east: columns * 10,
    south: lines.length * -10,
  });
}

const at = (column: number, row: number) => ({ east: column * 10 + 5, north: row * -10 - 5 });

describe("grade do mapa", () => {
  it("acha o quadradinho certo e volta para o ponto", () => {
    const grid = draw("...", "...");
    expect(grid.cellAt(at(2, 1))).toBe(5);
    expect(grid.center(5)).toEqual(at(2, 1));
    expect(grid.cellAt(at(3, 0))).toBe(-1);
    expect(grid.kindAt(at(-1, 0))).toBe(SEA);
  });

  it("reconhece a cor do mar e não confunde com lagos e terra", () => {
    expect(isSeaColor(11, 38, 81)).toBe(true);
    expect(isSeaColor(13, 37, 81)).toBe(true);
    for (const [r, g, b] of [[83, 104, 106], [68, 92, 86], [91, 116, 114], [128, 141, 73], [228, 220, 202]]) {
      expect(isSeaColor(r!, g!, b!)).toBe(false);
    }
  });

  it("reconhece a cor da pedra e não confunde com areia, mata e lago", () => {
    for (const [r, g, b] of [[140, 135, 121], [170, 163, 147], [172, 165, 145], [183, 173, 150], [155, 156, 135]]) {
      expect(isRockColor(r!, g!, b!)).toBe(true);
    }
    for (const [r, g, b] of [[239, 233, 220], [217, 211, 195], [83, 97, 55], [206, 193, 139], [74, 96, 94], [11, 38, 81]]) {
      expect(isRockColor(r!, g!, b!)).toBe(false);
    }
  });

  it("marca só pedras grandes e longe da praia", () => {
    const grid = draw(...Array.from({ length: 12 }, () => "............"));
    const share = new Float32Array(144);
    // Um bloco cinza de 5 por 5 no meio, e um quadradinho solto no canto.
    for (let row = 4; row < 9; row += 1) for (let column = 4; column < 9; column += 1) share[row * 12 + column] = 1;
    share[0] = 1;
    markRocks(grid, share);
    expect(grid.kinds[6 * 12 + 6]).toBe(ROCK);
    expect(grid.kinds[0]).toBe(LAND);

    const coast = draw(...Array.from({ length: 12 }, () => "#..........."));
    markRocks(coast, new Float32Array(144).fill(1));
    expect(coast.kinds[6 * 12 + 2]).toBe(LAND);
    expect(coast.kinds[6 * 12 + 9]).toBe(ROCK);
  });

  it("lê o mapa desenhado pelas cores exatas", () => {
    const color = (kind: number) => [...DRAWN_PALETTE.find((entry) => entry.kind === kind)!.rgb, 255];
    // Quatro quadradinhos de 2 por 2: mar, água doce, pedra e terra (com 1 pixel de borda escura).
    const row = (a: number, b: number) => [...color(a), ...color(a), ...color(b), ...color(b)];
    const pixels = [...row(SEA, FRESH), ...row(SEA, FRESH), ...row(ROCK, LAND), ...[20, 30, 35, 255], ...color(ROCK), ...color(LAND), ...color(LAND)];
    const grid = gridFromDrawn(pixels, 4, 4, 2, { west: 0, east: 40, south: -40, north: 0 });
    expect([...grid.kinds]).toEqual([SEA, FRESH, ROCK, LAND]);
  });

  it("monta a grade pelas cores", () => {
    const sea = [11, 38, 81, 255];
    const land = [128, 141, 73, 255];
    const pixels = [...sea, ...sea, ...land, ...land, ...sea, ...land, ...land, ...land];
    const grid = gridFromPixels(pixels, 4, 2, 2, { west: 0, east: 40, south: -20, north: 0 });
    expect([...grid.kinds]).toEqual([SEA, LAND]);
    expect(grid.area).toEqual({ west: 0, east: 40, south: -20, north: 0 });
  });

  it("marca água doce sem mexer no mar", () => {
    const grid = draw(".#");
    grid.addFresh([at(0, 0), at(1, 0), at(9, 9)]);
    expect([...grid.kinds]).toEqual([FRESH, SEA]);
  });
});

describe("caminho", () => {
  it("vai reto quando só há terra", () => {
    const route = findRoute(draw("....", "....", "...."), at(0, 0), at(3, 2));
    expect(route.points).toEqual([at(0, 0), at(3, 2)]);
    expect(route.swimMeters).toBe(0);
  });

  it("dá a volta no mar quando a volta é curta", () => {
    const route = findRoute(draw(".....", "..#..", "..#..", "..#.."), at(0, 3), at(4, 3));
    expect(route.swimMeters).toBe(0);
    expect(Math.min(...route.points.map((point) => point.north)) < 0).toBe(true);
    expect(Math.max(...route.points.map((point) => point.north))).toBeCloseTo(-5);
  });

  it("dá a volta na montanha", () => {
    const route = findRoute(draw(".......", "..^^^..", "..^^^..", "..^^^.."), at(0, 2), at(6, 2));
    expect(route.rockMeters).toBe(0);
    expect(route.swimMeters).toBe(0);
  });

  it("passa pela pedra se for o único jeito, e não conta como água", () => {
    const route = findRoute(draw("..^..", "..^.."), at(0, 0), at(4, 0));
    expect(route.rockMeters).toBeGreaterThan(5);
    expect(route.swimMeters).toBe(0);
  });

  it("prefere a ponte de terra no meio do rio", () => {
    const river = draw("...~...", "...~...", ".......", "...~...");
    expect(findRoute(river, at(0, 0), at(6, 0)).swimMeters).toBe(0);
  });

  it("atravessa a água se for o único jeito, e conta os metros", () => {
    const route = findRoute(draw("..#..", "..#.."), at(0, 0), at(4, 0));
    expect(route.meters).toBeCloseTo(40);
    expect(route.swimMeters).toBeGreaterThan(5);
    expect(route.swimMeters).toBeLessThan(15);
  });

  it("começa e termina exatamente nos pontos pedidos", () => {
    const from = { east: 1, north: -1 };
    const to = { east: 48, north: -38 };
    const route = findRoute(draw(".....", "..#..", "..#..", "....."), from, to);
    expect(route.points[0]).toEqual(from);
    expect(route.points.at(-1)).toEqual(to);
  });

  it("sem mapa, ou fora dele, é uma linha reta", () => {
    const from = { east: 0, north: 0 };
    const to = { east: 300, north: 400 };
    expect(findRoute(null, from, to)).toEqual({
      points: [from, to],
      meters: 500,
      swimMeters: 0,
      rockMeters: 0,
    });
    expect(findRoute(draw("..", ".."), from, to).points).toEqual([from, to]);
  });

  it("calcula rápido em um mapa grande", () => {
    const size = 488;
    const kinds = new Uint8Array(size * size);
    for (let row = 1; row < size; row += 1) kinds[row * size + 244] = SEA;
    const grid = new RouteGrid(size, size, kinds, { west: 0, east: 11_120, south: -11_160, north: 0 });
    const start = performance.now();
    const route = findRoute(grid, { east: 100, north: -11_000 }, { east: 11_000, north: -11_000 });
    expect(performance.now() - start).toBeLessThan(2000);
    expect(route.meters).toBeGreaterThan(10_000);
  });
});

describe("guia", () => {
  it("acha o ponto logo à frente", () => {
    const points = [{ east: 0, north: 0 }, { east: 0, north: 50 }, { east: 100, north: 50 }];
    expect(pointAhead(points, 60)).toEqual({ east: 10, north: 50 });
    expect(pointAhead(points, 9999)).toEqual({ east: 100, north: 50 });
  });

  it("diz para onde ir e quanto falta", () => {
    const guide = makeGuide(null, { east: 0, north: 0 }, { label: "Lago", point: { east: 300, north: 0 } });
    expect(guide).toMatchObject({ label: "Lago", meters: 300, degrees: 90, arrived: false });
  });

  it("avisa quando você chegou", () => {
    const guide = makeGuide(null, { east: 0, north: 0 }, { label: "Lago", point: { east: 20, north: 0 } });
    expect(guide).toMatchObject({ arrived: true, degrees: null, points: [] });
  });

  it.each([[0, "norte"], [44, "nordeste"], [90, "leste"], [181, "sul"], [270, "oeste"], [350, "norte"], [-90, "oeste"]])(
    "%i graus é %s",
    (degrees, name) => {
      expect(directionOf(degrees).name).toBe(name);
    },
  );
});
