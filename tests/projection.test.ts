import { describe, expect, it } from "vitest";
import calibration from "../data/calibration.json";
import { distance, heading, project } from "../src/core/projection";
import { Trail } from "../src/core/trail";

describe("conversão para o mapa", () => {
  it("aplica todos os números da calibração", () => {
    const point = project(
      { x: 10, y: 100, z: 5 },
      {
        provisional: false,
        xToEast: 1,
        yToEast: 2,
        eastOffset: 3,
        xToNorth: 4,
        yToNorth: 5,
        northOffset: 6,
      },
    );
    expect(point).toEqual({ east: 213, north: 546 });
  });

  it("na calibração do app, 100 unidades são 1 metro e X cresce para o sul", () => {
    const point = project({ x: 58_000, y: -58_000, z: 0 }, calibration);
    expect(point.north).toBeCloseTo(-580);
    expect(point.east).toBeCloseTo(-580);
  });
});

describe("direção e distância", () => {
  const origin = { east: 0, north: 0 };

  it.each([
    ["cima", { east: 0, north: 10 }, 0],
    ["direita", { east: 10, north: 0 }, 90],
    ["baixo", { east: 0, north: -10 }, 180],
    ["esquerda", { east: -10, north: 0 }, 270],
  ])("%s", (_name, to, degrees) => {
    expect(heading(origin, to)).toBeCloseTo(degrees);
  });

  it("mede em linha reta", () => {
    expect(distance(origin, { east: 3, north: 4 })).toBe(5);
  });
});

describe("caminho", () => {
  it("só tem direção depois do segundo ponto", () => {
    const trail = new Trail();
    trail.add({ east: 0, north: 0 });
    expect(trail.headingDegrees).toBeNull();
    trail.add({ east: 10, north: 0 });
    expect(trail.headingDegrees).toBeCloseTo(90);
  });

  it("ignora movimentos menores que 1 metro", () => {
    const trail = new Trail();
    trail.add({ east: 0, north: 0 });
    trail.add({ east: 0.5, north: 0 });
    expect(trail.points).toHaveLength(1);
    expect(trail.headingDegrees).toBeNull();
  });

  it("esquece os pontos mais antigos", () => {
    const trail = new Trail(2);
    for (const east of [0, 10, 20]) trail.add({ east, north: 0 });
    expect(trail.points.map((point) => point.east)).toEqual([10, 20]);
  });

  it("limpa tudo", () => {
    const trail = new Trail();
    trail.add({ east: 0, north: 0 });
    trail.add({ east: 10, north: 0 });
    trail.clear();
    expect(trail.points).toEqual([]);
    expect(trail.headingDegrees).toBeNull();
  });
});
