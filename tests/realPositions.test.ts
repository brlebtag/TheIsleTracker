import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import calibration from "../data/calibration.json";
import { parseCoordinate } from "../src/core/coordParser";
import { importMap } from "../src/core/mapImport";
import { distanceToPolygon } from "../src/core/places";
import { project } from "../src/core/projection";

const source = "data/bosch/map-tracker-data.js";

/** Coordenadas copiadas do jogo em um lugar conhecido. Só roda se o mapa estiver no PC. */
describe.skipIf(!existsSync(source))("posições conferidas no jogo", () => {
  const zones = () => importMap(readFileSync(source, "utf8")).zones;

  it.each([
    ["santuário de Mudflats", "164,880.625, -326,049.527,  21,803.933", "sanctuary", "Mudflats"],
    ["rio de Mudflats, na zona de migração", "157,794.878, -308,807.261,  20,232.441", "migration", "Mudflats"],
  ])("%s", (_name, text, category, zoneName) => {
    const position = parseCoordinate(text)!.position;
    const zone = zones().find((item) => item.category === category && item.name === zoneName)!;
    const meters = Math.min(
      ...zone.polygons.map((polygon) =>
        distanceToPolygon(
          project(position, calibration),
          polygon.map(([x, y]) => project({ x, y, z: 0 }, calibration)),
        ),
      ),
    );
    expect(meters).toBe(0);
  });
});
