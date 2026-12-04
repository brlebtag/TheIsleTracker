import { app, BrowserWindow, type WebContents } from "electron";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Filters, ReadPosition } from "../core/api";
import { ClipboardWatcher } from "../core/clipboardWatcher";
import { findCategory, type Place } from "../core/places";
import type { MapData } from "../core/mapData";
import { Minimap, type Shortcuts } from "./minimap";
import { MinimapFile } from "./minimapFile";
import { PlacesFile } from "./placesFile";
import { QuickMark } from "./quickMark";

const CHECK_INTERVAL_MS = 250;

/**
 * O Windows deixa lentas as janelas escondidas e minimizadas. Aqui as duas precisam
 * continuar rápidas: o app minimizado calcula o caminho durante o jogo.
 * Chame antes de o Electron ficar pronto.
 */
export function keepWindowsFast(): void {
  app.commandLine.appendSwitch("disable-renderer-backgrounding");
  app.commandLine.appendSwitch("disable-backgrounding-occluded-windows");
}

export interface TrackerOptions {
  readText: () => Promise<string>;
  mapFile: string;
  placesFile: string;
  minimapFile: string;
  shortcuts: Shortcuts;
  /** Só para testes: as janelas ficam invisíveis e não tiram o jogo da frente. */
  quiet?: boolean;
}

export interface Tracker {
  window: BrowserWindow;
  minimap: Minimap;
  quickMark: QuickMark;
}

async function loadMap(file: string): Promise<MapData | null> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as MapData;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** A imagem vai como texto, porque a tela não pode ler as cores de um arquivo do PC. */
async function loadMapPicture(file: string): Promise<string | null> {
  const image = (await loadMap(file))?.bases[0]?.image;
  if (!image) return null;
  const bytes = await readFile(path.join(path.dirname(file), path.basename(image)));
  const type = image.endsWith(".png") ? "image/png" : "image/webp";
  return `data:${type};base64,${bytes.toString("base64")}`;
}

function isFilters(value: unknown): value is Filters {
  if (typeof value !== "object" || value === null) return false;
  const { hidden, paint } = value as Record<string, unknown>;
  const isText = (id: unknown) => typeof id === "string";
  return Array.isArray(hidden) && hidden.every(isText) && typeof paint === "boolean";
}

function lockNavigation(contents: WebContents): void {
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
  contents.on("will-navigate", (event) => event.preventDefault());
}

/** Abre o mapa e o minimapa, e começa a olhar o texto copiado. */
export async function openTracker(options: TrackerOptions): Promise<Tracker> {
  const quiet = options.quiet ?? false;
  const window = new BrowserWindow({
    show: !quiet,
    width: 1100,
    height: 800,
    minWidth: 480,
    minHeight: 400,
    backgroundColor: "#10151a",
    title: "The Isle Tracker",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // O mapa precisa continuar atualizando enquanto o jogo está na frente.
      backgroundThrottling: false,
    },
  });
  if (quiet) {
    window.setOpacity(0);
    window.setIgnoreMouseEvents(true);
    window.showInactive();
  }

  const places = new PlacesFile(options.placesFile);
  let filters: Filters = { hidden: [], paint: false };
  let lastRead: ReadPosition | null = null;

  const send = (target: BrowserWindow, channel: string, value?: unknown) => {
    if (!target.isDestroyed()) target.webContents.send(channel, value);
  };

  // Só um fica aberto por vez: ou o app, ou o minimapa.
  const showApp = () => {
    if (quiet) {
      window.showInactive();
      return;
    }
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
  };
  const toggle = () => {
    if (window.isMinimized()) showApp();
    else window.minimize();
  };

  // Marcação rápida: guarda o lugar da última posição lida e avisa as duas janelas.
  const quickMark = new QuickMark({
    quiet,
    readAt: () => lastRead?.time ?? null,
    onPick: async (categoryId) => {
      const read = lastRead;
      if (!read) throw new Error("Ainda não há posição");
      const place: Place = { id: randomUUID(), category: categoryId as Place["category"], name: "", x: read.position.x, y: read.position.y };
      const list = [...(await places.load()), place];
      await places.save(list);
      send(window, "places", list);
      if (minimapWindow) send(minimapWindow, "places", list);
      return findCategory(categoryId)?.label ?? "Lugar";
    },
  });

  let minimapWindow: BrowserWindow | null = null;
  const minimap = await Minimap.open({
    file: new MinimapFile(options.minimapFile),
    shortcuts: options.shortcuts,
    quiet,
    onToggle: toggle,
    onQuickMark: () => quickMark.open(minimap.chosenDisplay()),
    onState: (state) => {
      send(window, "minimap", state);
      if (minimapWindow) send(minimapWindow, "minimap", state);
    },
  });
  const small = minimap.window;
  minimapWindow = small;
  window.on("minimize", () => minimap.setAppOpen(false));
  window.on("restore", () => minimap.setAppOpen(true));

  for (const contents of [window.webContents, small.webContents]) {
    lockNavigation(contents);
    contents.ipc.handle("map:load", () => loadMap(options.mapFile));
    contents.ipc.handle("places:load", () => places.load());
    contents.ipc.handle("minimap:state", () => minimap.state);
  }

  // Só a janela grande pode mudar alguma coisa.
  const { ipc } = window.webContents;
  ipc.handle("places:save", async (_event, list: unknown) => {
    await places.save(list);
    send(small, "places", list);
  });
  ipc.on("filters", (_event, value: unknown) => {
    if (!isFilters(value)) return;
    filters = value;
    send(small, "filters", filters);
  });
  ipc.handle("map:picture", () => loadMapPicture(options.mapFile));
  ipc.on("guide", (_event, guide: unknown) => send(small, "guide", guide));
  ipc.on("trail:clear", () => send(small, "trail:clear"));
  ipc.on("minimap:change", (_event, change: unknown) => minimap.changeFromPanel(change));
  ipc.on("minimap:move", (_event, moving: unknown) => minimap.setMoving(moving === true));

  await window.loadFile(path.join(__dirname, "index.html"));
  await small.loadFile(path.join(__dirname, "minimap.html"));
  await quickMark.load();
  send(small, "filters", filters);

  const watcher = new ClipboardWatcher(options.readText, (position) => {
    const read: ReadPosition = { position, time: Date.now() };
    lastRead = read;
    send(window, "position", read);
    send(small, "position", read);
  });
  const timer = setInterval(() => void watcher.check(), CHECK_INTERVAL_MS);
  window.on("closed", () => {
    clearInterval(timer);
    minimap.close();
    quickMark.destroy();
  });

  return { window, minimap, quickMark };
}
