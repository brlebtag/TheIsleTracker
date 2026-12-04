import { build } from "esbuild";
import { existsSync } from "node:fs";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { importMap } from "../src/core/mapImport.ts";
import { paintedSpots, readPngAlpha } from "../src/core/paintedSpots.ts";
import { importPoints } from "../src/core/pointsImport.ts";
import { clusterSpots } from "../src/core/spotClusters.ts";

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });

const common = { bundle: true, logLevel: "info", sourcemap: true };

await build({
  ...common,
  entryPoints: { main: "src/main/main.ts", preload: "src/main/preload.ts", smoke: "tests/smoke.ts" },
  outdir: "dist",
  outExtension: { ".js": ".cjs" },
  platform: "node",
  format: "cjs",
  external: ["electron"],
});

await build({
  ...common,
  entryPoints: { app: "src/renderer/app.ts", minimap: "src/renderer/minimap.ts" },
  outdir: "dist",
  platform: "browser",
  format: "iife",
  loader: { ".png": "dataurl" },
});

await cp("src/renderer/index.html", "dist/index.html");
await cp("src/renderer/minimap.html", "dist/minimap.html");

// Os dados prontos são opcionais. Sem o mapa, o app mostra só a grade.
const mapImage = "data/bosch/evrima-map-gateway-v0.21.7.webp";
const mapSource = "data/bosch/map-tracker-data.js";
const pointsSource = "data/islemaps/pontos.json";
/** 5 pixels da imagem da água são uns 25 metros. */
const CELL_PIXELS = 5;
/** Em rios e pântanos, um ícone a cada 600 metros, mais ou menos. */
const ICON_TILE = 60_000;
/** Só a água e a lama viram ícones. As outras imagens continuam pintadas. */
const WITH_MARKERS = ["water", "mud"];
const ICON_FILES = {
  boar: "boarIcon", deer: "deerIcon", goat: "goatIcon", rabbit: "bunnyIcon",
  chicken: "chickenIcon", turtle: "turtleIcon", frog: "frogIcon", crab: "crabIcon",
  teno: "tenoIcon", "other-animal": "animalIcon", water: "waterDropletIcon",
  mud: "mudIcon", salt: "saltIcon", structure: "structureIcon",
};

if (existsSync(mapImage) && existsSync(mapSource)) {
  const { bounds: mapBounds, zones, names } = importMap(await readFile(mapSource, "utf8"));
  const map = {
    bases: [{ label: "Atual", image: "mapa.webp", bounds: mapBounds }],
    zones,
    points: [],
    overlays: [],
    names,
    icons: {},
  };
  await cp(mapImage, "dist/mapa.webp");

  if (existsSync(pointsSource)) {
    const ready = importPoints(await readFile(pointsSource, "utf8"));
    map.points = ready.points;
    map.names.push(...ready.names);
    const bounds = ready.imageBounds;
    for (const [label, image] of [["Antigo", "fundo-claro.png"], ["Antigo, à noite", "fundo-noturno.png"]]) {
      const file = `data/islemaps/${image}`;
      if (!existsSync(file)) continue;
      map.bases.push({ label, image, bounds });
      await cp(file, `dist/${image}`);
    }
    for (const [category, name] of Object.entries(ICON_FILES)) {
      const file = `data/islemaps/icones/${name}.png`;
      if (!existsSync(file)) continue;
      map.icons[category] = `data:image/png;base64,${(await readFile(file)).toString("base64")}`;
    }
    const overlays = [
      ["old-migration", "migracao.png"],
      ["old-sanctuary", "santuarios.png"],
      ["water", "agua.png"],
      ["mud", "lama.png"],
      ["structure", "estruturas.png"],
    ];
    for (const [category, image] of overlays) {
      const file = `data/islemaps/${image}`;
      if (!existsSync(file)) continue;
      const alpha = readPngAlpha(await readFile(file));
      const spots = paintedSpots(alpha, bounds, CELL_PIXELS);
      const cell = ((bounds.maxX - bounds.minX) / alpha.height) * CELL_PIXELS;
      const markers = WITH_MARKERS.includes(category) ? clusterSpots(spots, cell, ICON_TILE) : [];
      map.overlays.push({ category, image, bounds, spots, markers });
      await cp(file, `dist/${image}`);
    }
  }

  await writeFile("dist/mapa.json", JSON.stringify(map));
  const painted = map.overlays.map((item) => `${item.category} ${item.spots.length} (${item.markers.length} ícones)`).join(", ");
  console.log(
    `Mapa: ${map.zones.length} zonas, ${map.points.length} pontos, ${map.names.length} nomes, amostras: ${painted || "nenhuma"}`,
  );
} else {
  console.log("Mapa: arquivos não encontrados, o app vai mostrar só a grade");
}
