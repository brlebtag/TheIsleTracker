/**
 * Abre o app de verdade com uma cópia falsa, sem tocar na sua área de transferência.
 * Confere o que aparece na tela e salva uma foto em dist/smoke.png.
 */
import { app, BrowserWindow, screen } from "electron";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { MapData } from "../src/core/mapData";
import type { Minimap, Shortcuts } from "../src/main/minimap";
import { keepWindowsFast, openTracker } from "../src/main/window";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let copied = "texto qualquer que não é coordenada";
const errors: string[] = [];

/** A foto ajuda a olhar, mas não é uma conferência. Com o jogo na frente, ela pode falhar. */
async function photo(window: BrowserWindow, name: string): Promise<void> {
  try {
    const image = await Promise.race([
      window.webContents.capturePage(),
      wait(3000).then(() => Promise.reject(new Error("foto demorou"))),
    ]);
    await writeFile(path.join(__dirname, name), image.toPNG());
  } catch {
    console.log(`pulei: foto ${name}`);
  }
}

/** Atalhos de mentira: o teste aperta sem mexer no teclado. */
const pressed = new Map<string, () => void>();
const shortcuts: Shortcuts = {
  register(keys, action) {
    if (keys === "Control+Alt+PageDown") return false;
    pressed.set(keys, action);
    return true;
  },
  unregister: (keys) => void pressed.delete(keys),
};

function expectEqual(name: string, actual: unknown, expected: unknown): void {
  if (actual === expected) console.log(`ok: ${name}`);
  else errors.push(`${name}: esperado ${String(expected)}, veio ${String(actual)}`);
}

/** Confere o minimapa com o mapa de verdade. */
async function checkMinimap(window: BrowserWindow, minimap: Minimap, file: string): Promise<void> {
  const small = minimap.window;
  const page = <T>(code: string) => window.webContents.executeJavaScript(code) as Promise<T>;
  const inside = <T>(code: string) => small.webContents.executeJavaScript(code) as Promise<T>;
  const set = (id: string, value: string, event: string) =>
    page(`(() => { const e = document.getElementById("${id}"); e.value = "${value}"; e.dispatchEvent(new Event("${event}")); })()`);

  expectEqual("com o app aberto, o minimapa começa escondido", small.isVisible(), false);
  expectEqual("escondido, o minimapa não gasta desenho", await inside(`document.querySelectorAll(".badge").length`), 0);
  minimap.change({ withApp: true });
  await wait(600);
  expectEqual("minimapa fica por cima", small.isAlwaysOnTop(), true);
  expectEqual("minimapa não rouba o foco", small.isFocusable(), false);
  expectEqual("minimapa mostra você", await inside(`!!document.querySelector(".player")`), true);
  expectEqual("minimapa mostra a idade", await inside(`document.getElementById("age").textContent`), "agora");
  expectEqual("minimapa abre o mapa desenhado", await inside(`(() => { const i = document.querySelector(".map-image"); return i.src.endsWith("mapa-desenhado.png") && i.naturalWidth === 1950; })()`), true);
  expectEqual(
    "você fica no meio do minimapa",
    await inside(`(() => {
      const me = document.querySelector(".player").getBoundingClientRect();
      const box = document.getElementById("map").getBoundingClientRect();
      const off = Math.hypot(me.x + me.width / 2 - box.x - box.width / 2, me.y + me.height / 2 - box.y - box.height / 2);
      return off < 3;
    })()`),
    true,
  );
  expectEqual("nada no minimapa recebe cliques", await inside(`document.querySelectorAll("#map .leaflet-interactive").length`), 0);

  const patches = () => inside<number>(`document.querySelectorAll(".patch-water").length`);
  expectEqual("minimapa mostra a água", (await patches()) > 0, true);
  await page(`document.querySelector('[data-category="water"]').click()`);
  await wait(300);
  expectEqual("filtro do painel vale no minimapa", await patches(), 0);
  await page(`document.querySelector('[data-category="water"]').click()`);

  const start = Date.now();
  await page(`document.querySelector('[data-category="salt"]').click()`);
  await inside("1");
  await page(`document.querySelector('[data-category="salt"]').click()`);
  await inside("1");
  expectEqual("minimapa responde rápido", Date.now() - start < 1500, true);

  await set("mini-size", "320", "input");
  await set("mini-opacity", "0.5", "input");
  await wait(400);
  // A escala da tela pode arredondar 1 pixel, mas o tamanho não pode crescer a cada ajuste.
  const nearSize = () => Math.abs(small.getBounds().width - 320) <= 1;
  expectEqual("tamanho muda", nearSize(), true);
  for (let i = 0; i < 20; i += 1) minimap.change({});
  await wait(200);
  expectEqual("tamanho não cresce sozinho", nearSize(), true);
  expectEqual("visibilidade muda", await inside(`document.body.style.opacity`), "0.5");
  await set("mini-shape", "square", "change");
  await wait(300);
  expectEqual("formato muda", await inside(`document.body.classList.contains("round")`), false);
  await set("mini-shape", "round", "change");
  await set("mini-opacity", "1", "input");

  minimap.change({ withApp: false });
  const zoomBefore = minimap.state.settings.zoom;
  pressed.get("Control+Alt+PageUp")?.();
  expectEqual("atalho aproxima", minimap.state.settings.zoom, zoomBefore + 0.5);
  await wait(3400);
  expectEqual("depois do ajuste, o minimapa some", small.isVisible(), false);
  pressed.get("Control+Alt+M")?.();
  await wait(500);
  expectEqual("atalho vai para o minimapa", `${window.isMinimized()},${small.isVisible()}`, "true,true");
  pressed.get("Control+Alt+M")?.();
  await wait(500);
  expectEqual("atalho volta para o app", `${window.isMinimized()},${small.isVisible()}`, "false,false");
  await page(`document.getElementById("mini-with-app").click()`);
  await wait(3400);
  expectEqual("dá para deixar os dois abertos", small.isVisible(), true);
  await page(`document.getElementById("mini-with-app").click()`);
  await wait(3400);
  expectEqual("e voltar a um por vez", small.isVisible(), false);
  expectEqual(
    "avisa o atalho ocupado",
    await page(`document.getElementById("shortcut-message").textContent`),
    "Outro programa já usa: Ctrl+Alt+PageDown.",
  );

  for (const display of screen.getAllDisplays()) {
    await page(`document.querySelector('[data-screen="${display.id}"]').click()`);
    await wait(500);
    const on = screen.getDisplayMatching(small.getBounds());
    expectEqual(`minimapa vai para a tela de ${display.size.width}`, on.id, display.id);
    expectEqual("o painel mostra a tela certa", await page(`document.querySelector('[data-screen][aria-pressed="true"]').dataset.screen`), String(display.id));
    expectEqual("o tamanho continua certo", nearSize(), true);
    const { x: left, y: top, width: wide } = small.getBounds();
    const right = display.bounds.x + display.bounds.width;
    expectEqual("fica no canto de cima, à direita", Math.abs(left + wide + 24 - right) <= 2 && Math.abs(top - display.bounds.y - 24) <= 2, true);
  }
  if (screen.getAllDisplays().length > 1) {
    expectEqual(
      "a escolha da tela está à vista no painel",
      await page(`(() => { const b = document.getElementById("mini-screen-row").getBoundingClientRect(); return b.height > 20 && document.getElementById("panel").scrollHeight > 0 && b.top - document.getElementById("panel").getBoundingClientRect().top + document.getElementById("panel").scrollTop < 120; })()`),
      true,
    );
    const before = screen.getDisplayMatching(small.getBounds()).id;
    pressed.get("Control+Alt+N")?.();
    await wait(500);
    expectEqual("atalho muda de tela", screen.getDisplayMatching(small.getBounds()).id !== before, true);
  }
  // Volta para a tela principal.
  await page(`document.querySelector('[data-screen="${screen.getPrimaryDisplay().id}"]').click()`);
  await wait(300);

  await page(`document.getElementById("mini-move").click()`);
  await wait(300);
  expectEqual("dá para mudar de lugar", `${small.isVisible()},${small.isFocusable()}`, "true,true");
  small.setPosition(60, 80);
  small.emit("moved");
  await page(`document.getElementById("mini-move").click()`);
  await wait(300);
  expectEqual("depois de mudar, não rouba o foco", small.isFocusable(), false);
  expectEqual("depois de mudar, fica por cima", small.isAlwaysOnTop(), true);
  const { x, y } = small.getBounds();
  expectEqual("fica no lugar novo", `${x},${y}`, "60,80");
  await wait(300);
  const saved = JSON.parse(await readFile(file, "utf8"));
  expectEqual("ajustes salvos", JSON.stringify([saved.x, saved.y, saved.size, saved.round]), "[60,80,320,true]");
  // A foto só sai com o minimapa na tela.
  minimap.setAppOpen(false);
  await wait(400);
  await photo(small, "smoke-minimapa.png");
  minimap.setAppOpen(true);
}

/** Confere o caminho com o mapa de verdade. */
async function checkGuide(window: BrowserWindow, minimap: Minimap, copy: (text: string) => void): Promise<void> {
  const page = <T>(code: string) => window.webContents.executeJavaScript(code) as Promise<T>;
  const inside = <T>(code: string) => minimap.window.webContents.executeJavaScript(code) as Promise<T>;
  const text = (id: string) => page<string>(`document.getElementById("${id}").textContent`);
  const hidden = () => page<boolean>(`document.getElementById("guide-box").hidden`);

  expectEqual("sem destino, não há caminho", await hidden(), true);
  // Do rio de Mudflats, na coordenada que veio do jogo.
  copy("157,794.878, -308,807.261,  20,232.441");
  await wait(800);
  await page(`[...document.querySelectorAll(".near")].find((b) => b.textContent.startsWith("Sal")).click()`);
  await wait(800);
  expectEqual("escolhe o destino na lista", await text("guide-name"), "Sal");
  const first = await text("guide-text");
  console.log("guia:", first);
  expectEqual("diz para onde ir e quanto falta", /^. Siga para \w+\. Faltam [\d.,]+ k?m\./.test(first), true);
  expectEqual("desenha o caminho no app", await page(`document.querySelectorAll(".route-line").length`), 1);
  expectEqual("desenha o caminho no minimapa", await inside(`document.querySelectorAll(".route-line").length`), 1);
  expectEqual("minimapa diz quanto falta", /^. [\d.,]+ k?m · /.test(await inside<string>(`document.getElementById("age").textContent`)), true);

  // Clique em um ícone do mapa.
  await page(`document.querySelector(".patch-water").dispatchEvent(new MouseEvent("click", { bubbles: true }))`);
  await wait(400);
  await page(`document.querySelector(".popup-go").click()`);
  await wait(1500);
  expectEqual("escolhe o destino no mapa", await text("guide-name"), "Água");
  console.log("guia:", await text("guide-text"));
  await page(`document.querySelectorAll(".leaflet-control-zoom-out").forEach((b) => { b.click(); b.click(); })`);
  await wait(800);
  await photo(window, "smoke-caminho.png");

  // Chega em outro destino: o próprio lugar em que você está.
  copy("-261,000.500, 76,000.500, 1,234.5");
  await wait(800);
  await page(`[...document.querySelectorAll(".near")].find((b) => b.textContent.startsWith("Água")).click()`);
  await wait(600);
  expectEqual("avisa que chegou", await text("guide-text"), "Você chegou!");
  await page(`document.getElementById("guide-cancel").click()`);
  await wait(300);
  expectEqual("cancelar tira o caminho", await hidden(), true);
  expectEqual("cancelar tira do minimapa", await inside(`document.querySelectorAll(".route-line, .route-flag").length`), 0);
}

async function checkMap(folder: string): Promise<void> {
  const mapFile = path.join(__dirname, "mapa.json");
  if (!existsSync(mapFile)) {
    console.log("pulei: teste do mapa, porque os arquivos não estão no projeto");
    return;
  }
  let mapCopied = "";
  const { window, minimap } = await openTracker({
    readText: async () => mapCopied,
    mapFile,
    placesFile: path.join(folder, "lugares-mapa.json"),
    minimapFile: path.join(folder, "minimapa-mapa.json"),
    shortcuts,
    quiet: true,
  });
  const page = <T>(code: string) => window.webContents.executeJavaScript(code) as Promise<T>;
  const amount = (selector: string) => page<number>(`document.querySelectorAll("${selector}").length`);
  await wait(800);
  expectEqual("o app abre o mapa desenhado", await page(`(() => { const i = document.querySelector(".map-image"); return i.src.endsWith("mapa-desenhado.png") && i.naturalWidth === 1950; })()`), true);
  expectEqual("em volta da ilha é oceano", await page(`document.getElementById("map").style.background`), "rgb(31, 63, 99)");
  expectEqual(
    "painel não cobre a ilha",
    await page(`document.querySelector(".map-image").getBoundingClientRect().right <= document.getElementById("panel").getBoundingClientRect().left`),
    true,
  );
  expectEqual("nomes aparecem", await amount(".place-name"), (JSON.parse(await readFile(mapFile, "utf8")) as MapData).names.length);
  expectEqual("camadas antigas começam desligadas", await amount(".overlay-old-migration, .overlay-old-sanctuary"), 0);
  expectEqual("imagem das estruturas aparece", await page(`document.querySelector(".overlay-structure").naturalWidth`), 2500);
  const ready = JSON.parse(await readFile(mapFile, "utf8")) as MapData;
  // A quantidade depende dos dados: pontos no meio do oceano saem na montagem do app.
  expectEqual("animais, sal, estruturas e nascimentos aparecem", await amount(".ready-point"), ready.points.length);
  for (const { category, markers } of ready.overlays.filter((item) => item.markers.length > 0)) {
    expectEqual(`ícones de ${category} aparecem`, await amount(`.patch-${category}`), markers.length);
  }
  expectEqual("sem pintura de água no começo", await amount(".overlay-water"), 0);
  await page(`document.getElementById("paint").click()`);
  await wait(400);
  expectEqual("pintura da água liga", await page(`document.querySelector(".overlay-water").naturalWidth`), 2500);
  await page(`document.getElementById("paint").click()`);
  expectEqual(
    "todo ícone tem desenho",
    await page(`[...document.querySelectorAll(".badge img")].every((image) => image.naturalWidth === 64)`),
    true,
  );
  expectEqual("zonas ligadas aparecem", await amount(".ready-zone"), 19);
  // Migração e santuários: todas as zonas ligadas no começo vêm com destaque.
  expectEqual("zonas em destaque têm sombra", await amount(".zone-halo"), 19);
  expectEqual("uma etiqueta por zona em destaque", await amount(".zone-tag"), 19);
  expectEqual("etiqueta diz o tipo e o nome", await page(`[...document.querySelectorAll(".zone-tag > span")].some((t) => t.textContent === "Migração · Delta")`), true);
  for (const id of ["patrol", "mass-migration"]) {
    await page(`document.querySelector('[data-category="${id}"]').click()`);
  }
  expectEqual("todas as zonas aparecem", await amount(".ready-zone"), 44);
  await wait(400);
  for (const id of ["old-migration", "old-sanctuary"]) {
    await page(`document.querySelector('[data-category="${id}"]').click()`);
    await wait(300);
    expectEqual(`camada ${id} liga`, await page(`document.querySelector(".overlay-${id}").naturalWidth`), 2500);
    await page(`document.querySelector('[data-category="${id}"]').click()`);
  }
  const setBase = (index: number) =>
    page(`(() => { const s = document.getElementById("base"); s.selectedIndex = ${index}; s.dispatchEvent(new Event("change")); })()`);
  // Os fundos antigos são opcionais: o teste confere os que existirem.
  const bases = ready.bases.length;
  expectEqual("um botão para cada fundo", await page(`document.getElementById("base").options.length`), bases);
  expectEqual("escolha de fundo só aparece com mais de um", await page(`document.getElementById("base-row").hidden`), bases < 2);
  if (bases > 1) {
    await setBase(bases - 1);
    await wait(900);
    expectEqual("outro fundo abre", await page(`document.querySelector(".map-image").naturalWidth > 0`), true);
    expectEqual("com a foto, o mar em volta segue a cor da foto", await page(`document.getElementById("map").style.background`) !== "rgb(31, 63, 99)", true);
    await setBase(0);
  }
  await wait(400);
  await photo(window, "smoke-mapa.png");
  await page(`document.getElementById("names").click()`);
  expectEqual("dá para esconder os nomes", await amount(".place-name"), 0);
  await page(`document.querySelector('[data-category="water"]').click()`);
  expectEqual("filtro esconde a água", await amount(".patch-water"), 0);
  await page(`document.querySelector('[data-category="water"]').click()`);
  // Perto do lago Dam Lake, que fica em X -261 mil e Y 76 mil.
  mapCopied = "-261,000.500, 76,000.500, 1,234.5";
  await wait(800);
  const nearest = await page<string>(`document.getElementById("nearest").innerText`);
  console.log(nearest.replaceAll("\n", " | "));
  expectEqual("a água está na lista dos mais perto", nearest.includes("Água"), true);
  await wait(500);
  await photo(window, "smoke-perto.png");
  await checkMinimap(window, minimap, path.join(folder, "minimapa-mapa.json"));
  await checkGuide(window, minimap, (text) => {
    mapCopied = text;
  });
  await page(`document.getElementById("panel").scrollTo(0, 0)`);
  await wait(300);
  await photo(window, "smoke-painel.png");

  window.destroy();
  await wait(300);
  expectEqual("fechar o app fecha o minimapa", minimap.window.isDestroyed(), true);
  expectEqual("fechar o app solta os atalhos", pressed.size, 0);
}

async function run(folder: string): Promise<void> {
  const placesFile = path.join(folder, "lugares.json");
  const { window, minimap, quickMark } = await openTracker({
    readText: async () => copied,
    mapFile: path.join(folder, "nao-existe.json"),
    placesFile,
    minimapFile: path.join(folder, "minimapa.json"),
    shortcuts,
    quiet: true,
  });
  window.webContents.on("console-message", (event) => {
    if (event.level === "error") errors.push(`erro na tela: ${event.message}`);
  });
  const page = <T>(code: string) => window.webContents.executeJavaScript(code) as Promise<T>;
  const text = (id: string) => page<string>(`document.getElementById("${id}").textContent`);

  await wait(600);
  expectEqual("sem mapa, mostra a grade", await page(`document.querySelectorAll(".grid-label").length > 0`), true);
  expectEqual("texto comum não vira posição", await page(`document.getElementById("details").hidden`), true);

  copied = "-123,456.789, 123,456.789, 12,345.6";
  await wait(600);
  expectEqual("X na tela", await text("x"), "-123.456,789");
  expectEqual("altura na tela", await text("z"), "12.345,6");
  expectEqual("um ponto não tem direção", await page(`!!document.querySelector(".player circle")`), true);

  copied = "-123,456.789, 133,456.789, 12,345.6";
  await wait(600);
  expectEqual("passo de 100 m", await text("step"), "100 m");
  expectEqual(
    "seta para a direita",
    await page(`document.querySelector(".player path")?.getAttribute("transform")`),
    "rotate(90 14 14)",
  );

  for (const x of ["-113,456.789", "-100,456.789"]) {
    copied = `${x}, 140,456.789, 12,345.6`;
    await wait(600);
  }
  const mark = async (category: string, name: string) => {
    await page(`(() => {
      const select = document.getElementById("place-category");
      select.value = "${category}";
      select.dispatchEvent(new Event("change"));
      document.getElementById("place-name").value = "${name}";
      document.getElementById("place-form").requestSubmit();
    })()`);
    await wait(400);
  };
  const count = (id: string) =>
    page<string>(`document.querySelector('[data-category="${id}"]').parentElement.querySelector(".count").textContent`);
  const shapes = () => page<number>(`document.querySelectorAll("#map path.leaflet-interactive, #map .my-place").length`);

  await mark("boar", "<b>Javali</b>");
  await mark("migration", "");
  copied = "-95,456.789, 150,456.789, 12,345.6";
  await wait(600);
  await mark("water", "Lago");
  expectEqual("conta o javali", await count("boar"), "1");
  expectEqual("desenha três lugares", await shapes(), 3);
  expectEqual("mais perto primeiro", await text("nearest"), "MigraçãoaquiLagoaqui<b>Javali</b>112 m");
  expectEqual("nome não vira código da página", await page(`!!document.querySelector("#nearest b")`), false);
  minimap.change({ withApp: true });
  await wait(400);
  expectEqual(
    "minimapa mostra o lugar marcado",
    await minimap.window.webContents.executeJavaScript(`document.querySelectorAll(".my-place").length`),
    2,
  );
  expectEqual("sem mapa, o minimapa mostra a grade", await minimap.window.webContents.executeJavaScript(`document.querySelectorAll(".grid-label").length > 0`), true);
  expectEqual("salva no arquivo", JSON.parse(await readFile(placesFile, "utf8")).length, 3);

  await page(`document.querySelector('[data-category="boar"]').click()`);
  expectEqual("filtro esconde o javali", await shapes(), 2);
  await page(`document.querySelector('[data-category="boar"]').click()`);
  await wait(400);
  expectEqual("ícone do lugar aparece", await page(`document.querySelector(".my-place img").naturalWidth`), 64);

  await photo(window, "smoke.png");

  await page(`document.getElementById("panel").scrollTo(0, 9999)`);
  await wait(200);
  await photo(window, "smoke-filtros.png");

  await window.webContents.reload();
  await wait(1000);
  expectEqual("lugares voltam ao reabrir", await count("water"), "1");

  copied = "-95,456.789, 150,456.789, 12,345.7";
  await wait(600);
  await page(`document.getElementById("clear").click()`);
  await page(`document.querySelector("#map path.leaflet-interactive").dispatchEvent(new MouseEvent("click", { bubbles: true }))`);
  await wait(400);
  await page(`document.querySelector(".popup-remove").click()`);
  await wait(400);
  expectEqual("apagar tira a zona do mapa", await count("migration"), "0");
  expectEqual("apagar tira a zona do arquivo", JSON.parse(await readFile(placesFile, "utf8")).length, 2);
  expectEqual("limpar apaga o caminho", await text("step"), "–");

  // Marcação rápida: o atalho abre a janelinha, e a tecla J marca um javali onde você está.
  const quick = quickMark.window;
  const boarsBefore = Number(await count("boar"));
  const savedBefore = JSON.parse(await readFile(placesFile, "utf8")).length;
  pressed.get("Control+Alt+A")?.();
  await wait(400);
  expectEqual("atalho abre a marcação rápida", quick.isVisible(), true);
  await photo(quick, "smoke-marcacao.png");
  expectEqual(
    "marcação rápida mostra há quanto tempo leu a posição",
    /^Posição lida /.test(await quick.webContents.executeJavaScript(`document.getElementById("quando").textContent`)),
    true,
  );
  await quick.webContents.executeJavaScript(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "j" }))`);
  await wait(500);
  expectEqual(
    "tecla J marca um javali",
    await quick.webContents.executeJavaScript(`document.getElementById("aviso").textContent`),
    "Javali marcado!",
  );
  const saved = JSON.parse(await readFile(placesFile, "utf8"));
  expectEqual("marca vai para o arquivo", saved.length, savedBefore + 1);
  expectEqual("marca é um javali", saved.at(-1).category, "boar");
  expectEqual("o painel conta o javali novo", Number(await count("boar")), boarsBefore + 1);
  expectEqual(
    "o minimapa mostra a marca nova",
    await minimap.window.webContents.executeJavaScript(`document.querySelectorAll(".my-place").length`),
    saved.filter((place: { radiusMeters?: number }) => place.radiusMeters === undefined).length,
  );
  await wait(800);
  expectEqual("a janelinha fecha sozinha", quick.isVisible(), false);
  pressed.get("Control+Alt+A")?.();
  await wait(300);
  await quick.webContents.executeJavaScript(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))`);
  await wait(300);
  expectEqual("Esc fecha sem marcar", `${quick.isVisible()},${JSON.parse(await readFile(placesFile, "utf8")).length}`, `false,${savedBefore + 1}`);
}

// Sem a placa de vídeo, a foto da tela funciona em qualquer PC.
keepWindowsFast();
app.disableHardwareAcceleration();
app.on("window-all-closed", () => {});
// Pasta de dados só do teste, para não mexer nos seus filtros salvos.
app.setPath("userData", path.join(__dirname, "smoke-dados"));

void app.whenReady().then(async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "isle-smoke-"));
  const timeout = setTimeout(() => {
    console.error("falhou: demorou demais");
    app.exit(1);
  }, 180_000);
  try {
    await run(folder);
    for (const open of BrowserWindow.getAllWindows()) open.destroy();
    await checkMap(folder);
  } catch (error) {
    errors.push(String(error));
  }
  clearTimeout(timeout);
  await rm(folder, { recursive: true, force: true });
  for (const error of errors) console.error(`falhou: ${error}`);
  console.log(errors.length === 0 ? "teste do app: passou" : "teste do app: falhou");
  app.exit(errors.length === 0 ? 0 : 1);
});
