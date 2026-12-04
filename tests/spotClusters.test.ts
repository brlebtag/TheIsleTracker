import { describe, expect, it } from "vitest";
import type { WorldPair } from "../src/core/mapData";
import { clusterSpots } from "../src/core/spotClusters";

const line = (count: number, x = 0): WorldPair[] =>
  Array.from({ length: count }, (_unused, i): WorldPair => [x, i * 10]);

describe("lugar dos ícones de água e lama", () => {
  it("põe um ícone no meio de cada mancha", () => {
    expect(clusterSpots([...line(3), ...line(3, 500)], 10, 100)).toEqual([[0, 10], [500, 10]]);
  });

  it("não parte uma mancha que tem um furo pequeno", () => {
    expect(clusterSpots([[0, 0], [0, 20], [0, 40]], 10, 100)).toHaveLength(1);
  });

  it("põe um ícone só quando a mancha pequena fica na divisa", () => {
    expect(clusterSpots([[0, 80], [0, 90], [0, 100], [0, 110]], 10, 100)).toHaveLength(1);
  });

  it("espalha ícones por um rio comprido", () => {
    const river = line(40);
    const icons = clusterSpots(river, 10, 100);
    expect(icons).toHaveLength(4);
    for (const icon of icons) expect(river).toContainEqual(icon);
  });

  it("não põe ícone onde não há nada", () => {
    expect(clusterSpots([], 10, 100)).toEqual([]);
  });
});
