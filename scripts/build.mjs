import { build } from "esbuild";
import { existsSync } from "node:fs";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { importMap } from "../src/core/mapImport.ts";
import { paintedSpots, readPng, readPngAlpha, writePng } from "../src/core/paintedSpots.ts";
import { importPoints } from "../src/core/pointsImport.ts";
import { eraseOcean, oceanTest } from "../src/core/oceanFilter.ts";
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
  entryPoints: {
    app: "src/renderer/app.ts",
    minimap: "src/renderer/minimap.ts",
    quickmark: "src/renderer/quickmark.ts",
  },
  outdir: "dist",
  platform: "browser",
  format: "iife",
  loader: { ".png": "dataurl" },
});

await cp("src/renderer/index.html", "dist/index.html");
await cp("src/renderer/minimap.html", "dist/minimap.html");
await cp("src/renderer/quickmark.html", "dist/quickmark.html");

// O mapa desenhado vai junto com o projeto. A foto e os dados prontos são opcionais.
// Sem nenhum deles, o app mostra só a grade.
const drawnImage = "data/mapa-desenhado.png";
const drawnInfo = "data/mapa-desenhado.json";
const oceanFile = "data/mapa-mar.png";
const mapImage = "data/bosch/evrima-map-gateway-v0.21.7.webp";
const mapSource = "data/bosch/map-tracker-data.js";
const pointsSource = "data/islemaps/pontos.json";
/** 5 pixels da imagem da água são uns 25 metros. */
const CELL_PIXELS = 5;
/** Em rios e pântanos, um ícone a cada 600 metros, mais ou menos. */
const ICON_TILE = 60_000;
/** Só a água e a lama viram ícones. As outras imagens continuam pintadas. */
const WITH_MARKERS = ["water", "mud"];

const hasDrawn = existsSync(drawnImage) && existsSync(drawnInfo);
const hasBosch = existsSync(mapImage) && existsSync(mapSource);

if (hasDrawn || hasBosch) {
  const bosch = hasBosch ? importMap(await readFile(mapSource, "utf8")) : null;
  const mapBounds = hasDrawn ? JSON.parse(await readFile(drawnInfo, "utf8")).bounds : bosch.bounds;
  const map = { bases: [], zones: bosch?.zones ?? [], points: [], overlays: [], names: bosch?.names ?? [] };
  if (hasDrawn) {
    map.bases.push({ label: "Desenhado", image: "mapa-desenhado.png", bounds: mapBounds, drawn: true });
    await cp(drawnImage, "dist/mapa-desenhado.png");
  }
  if (hasBosch) {
    map.bases.push({ label: "Foto (Bosch)", image: "mapa.webp", bounds: bosch.bounds });
    await cp(mapImage, "dist/mapa.webp");
  }

  // O mapa do oceano sai de npm run desenhar. Sem ele, nada é tirado do mar.
  const inOcean = existsSync(oceanFile) ? oceanTest(readPngAlpha(await readFile(oceanFile)), mapBounds) : null;
  /** Pinturas do islemaps que vêm de um mapa antigo e podem cair no mar de hoje. */
  const CLEAN_OCEAN = ["water", "mud", "structure"];

  if (existsSync(pointsSource)) {
    const ready = importPoints(await readFile(pointsSource, "utf8"));
    map.points = ready.points;
    // Os nomes de lagos do islemaps que caem no oceano eram de ilhas que não existem mais.
    // Os nomes do Bosch ficam: "Port", "East Coast" e "Delta Bay" marcam o mar de propósito.
    const lakes = inOcean ? ready.names.filter(({ at }) => !inOcean(at)) : ready.names;
    if (lakes.length < ready.names.length) {
      console.log(`Oceano: tirei ${ready.names.length - lakes.length} nomes de lagos que caíam no mar`);
    }
    map.names.push(...lakes);
    const bounds = ready.imageBounds;
    for (const [label, image] of [["Antigo", "fundo-claro.png"], ["Antigo, à noite", "fundo-noturno.png"]]) {
      const file = `data/islemaps/${image}`;
      if (!existsSync(file)) continue;
      map.bases.push({ label, image, bounds });
      await cp(file, `dist/${image}`);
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
      if (inOcean && CLEAN_OCEAN.includes(category)) {
        // Apaga a pintura que cai no meio do oceano e grava a imagem limpa.
        const picture = readPng(await readFile(file));
        const erased = eraseOcean(picture, bounds, inOcean);
        console.log(`Oceano: apaguei ${erased} pixels de ${image}`);
        await writeFile(`dist/${image}`, writePng(picture));
      } else {
        await cp(file, `dist/${image}`);
      }
      const alpha = readPngAlpha(await readFile(`dist/${image}`));
      const spots = paintedSpots(alpha, bounds, CELL_PIXELS);
      const cell = ((bounds.maxX - bounds.minX) / alpha.height) * CELL_PIXELS;
      const markers = WITH_MARKERS.includes(category) ? clusterSpots(spots, cell, ICON_TILE) : [];
      map.overlays.push({ category, image, bounds, spots, markers });
    }
  }

  // Tira os pontos prontos que caem no meio do oceano.
  if (inOcean) {
    const before = map.points.length + map.overlays.reduce((n, o) => n + o.markers.length, 0);
    map.points = map.points.filter(({ at }) => !inOcean(at));
    for (const overlay of map.overlays) {
      overlay.markers = overlay.markers.filter((at) => !inOcean(at));
      overlay.spots = overlay.spots.filter((at) => !inOcean(at));
    }
    const after = map.points.length + map.overlays.reduce((n, o) => n + o.markers.length, 0);
    console.log(`Oceano: tirei ${before - after} pontos e ícones que caíam no mar`);
  } else {
    console.log("Oceano: sem data/mapa-mar.png; rode npm run desenhar para tirar os pontos do mar");
  }

  await writeFile("dist/mapa.json", JSON.stringify(map));
  const painted = map.overlays.map((item) => `${item.category} ${item.spots.length} (${item.markers.length} ícones)`).join(", ");
  console.log(
    `Mapa: ${map.zones.length} zonas, ${map.points.length} pontos, ${map.names.length} nomes, amostras: ${painted || "nenhuma"}`,
  );
} else {
  console.log("Mapa: arquivos não encontrados, o app vai mostrar só a grade");
}
