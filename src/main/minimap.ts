import { BrowserWindow, screen, type Display } from "electron";
import path from "node:path";
import type { MinimapState } from "../core/api";
import {
  minimapPlace,
  readMinimapSettings,
  ZOOM_STEP,
  type MinimapSettings,
} from "../core/minimapSettings";
import type { MinimapFile } from "./minimapFile";

/** Espaço embaixo do mapa, para o texto com a idade da posição. */
const FOOTER = 28;
/** Ao mexer nos ajustes, o minimapa aparece por este tempo. */
const PREVIEW_MS = 3000;

/** Os atalhos funcionam com o jogo na frente. */
export interface Shortcuts {
  /** Devolve false se outro programa já usa o atalho. */
  register(keys: string, action: () => void): boolean;
  unregister(keys: string): void;
}

interface Options {
  file: MinimapFile;
  shortcuts: Shortcuts;
  /** Só para testes: a janela fica invisível. */
  quiet: boolean;
  /** Troca entre o app e o minimapa. */
  onToggle: () => void;
  /** Abre a marcação rápida. */
  onQuickMark: () => void;
  onState: (state: MinimapState) => void;
}

/**
 * Janela pequena por cima do jogo. É uma janela comum do Windows:
 * não entra no jogo, não lê a memória dele e não envia teclas.
 */
export class Minimap {
  private moving = false;
  private appOpen = true;
  private preview: NodeJS.Timeout | null = null;
  private busyShortcuts: string[] = [];

  private constructor(
    readonly window: BrowserWindow,
    private settings: MinimapSettings,
    private readonly options: Options,
  ) {}

  static async open(options: Options): Promise<Minimap> {
    const window = new BrowserWindow({
      show: false,
      frame: false,
      transparent: true,
      hasShadow: false,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      focusable: false,
      alwaysOnTop: true,
      title: "Minimapa - The Isle Tracker",
      webPreferences: {
        preload: path.join(__dirname, "preload.cjs"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false,
      },
    });
    const minimap = new Minimap(window, await options.file.load(), options);
    if (options.quiet) window.setOpacity(0);
    window.on("moved", () => minimap.rememberPlace());
    // Ligar, tirar ou mudar um monitor.
    const refresh = () => minimap.apply();
    screen.on("display-added", refresh);
    screen.on("display-removed", refresh);
    screen.on("display-metrics-changed", refresh);
    window.on("closed", () => {
      screen.off("display-added", refresh);
      screen.off("display-removed", refresh);
      screen.off("display-metrics-changed", refresh);
    });
    minimap.registerShortcuts();
    minimap.apply();
    return minimap;
  }

  get state(): MinimapState {
    const main = screen.getPrimaryDisplay().id;
    const screens = screen.getAllDisplays().map((display, index) => {
      const note = display.id === main ? " (principal)" : "";
      return { id: display.id, label: `Tela ${index + 1}${note}` };
    });
    return {
      settings: this.settings,
      visible: this.shouldShow(),
      moving: this.moving,
      busyShortcuts: this.busyShortcuts,
      screens,
      screen: this.chosenDisplay().id,
    };
  }

  change(change: unknown): void {
    this.settings = readMinimapSettings(change, this.settings);
    this.apply();
    void this.options.file.save(this.settings);
  }

  /** Mudança feita no painel: mostra o minimapa um pouco, para você ver o resultado. */
  changeFromPanel(change: unknown): void {
    if (this.preview) clearTimeout(this.preview);
    this.preview = setTimeout(() => {
      this.preview = null;
      this.apply();
    }, PREVIEW_MS);
    this.change(change);
  }

  setMoving(moving: boolean): void {
    this.moving = moving;
    this.apply();
  }

  /** Com o app aberto, o minimapa some. Com o app minimizado, ele aparece. */
  setAppOpen(open: boolean): void {
    this.appOpen = open;
    if (!open) this.moving = false;
    this.apply();
  }

  close(): void {
    if (this.preview) clearTimeout(this.preview);
    for (const { keys } of this.shortcutList()) this.options.shortcuts.unregister(keys);
    if (!this.window.isDestroyed()) this.window.destroy();
  }

  private shortcutList(): { keys: string; action: () => void }[] {
    const zoom = (step: number) => this.change({ zoom: this.settings.zoom + step });
    return [
      { keys: "Control+Alt+M", action: this.options.onToggle },
      { keys: "Control+Alt+N", action: () => this.nextScreen() },
      { keys: "Control+Alt+A", action: this.options.onQuickMark },
      { keys: "Control+Alt+PageUp", action: () => zoom(ZOOM_STEP) },
      { keys: "Control+Alt+PageDown", action: () => zoom(-ZOOM_STEP) },
    ];
  }

  private nextScreen(): void {
    const ids = screen.getAllDisplays().map(({ id }) => id);
    const next = ids[(ids.indexOf(this.chosenDisplay().id) + 1) % ids.length];
    if (next !== undefined) this.changeFromPanel({ screen: next });
  }

  private registerShortcuts(): void {
    this.busyShortcuts = this.shortcutList()
      .filter(({ keys, action }) => !this.options.shortcuts.register(keys, action))
      .map(({ keys }) => keys);
  }

  private shouldShow(): boolean {
    return !this.appOpen || this.moving || this.settings.withApp || this.preview !== null;
  }

  private rememberPlace(): void {
    if (!this.moving) return;
    const bounds = this.window.getBounds();
    // Se você arrastou para a outra tela, ela passa a ser a escolhida.
    this.change({ x: bounds.x, y: bounds.y, screen: screen.getDisplayMatching(bounds).id });
  }

  /** A tela escolhida ou, se ela não está ligada, a principal. */
  chosenDisplay(): Display {
    const found = screen.getAllDisplays().find(({ id }) => id === this.settings.screen);
    return found ?? screen.getPrimaryDisplay();
  }

  private apply(): void {
    const { window, settings, moving } = this;
    if (window.isDestroyed()) return;
    const box = { width: settings.size, height: settings.size + FOOTER };
    const screens = screen.getAllDisplays().map((display) => display.bounds);
    const place = minimapPlace(settings, box, screens, this.chosenDisplay().bounds);
    // Enquanto você arrasta, quem manda no lugar é o mouse.
    const now = window.getBounds();
    const bounds = { ...box, ...(moving && window.isVisible() ? { x: now.x, y: now.y } : place) };
    window.setBounds(bounds);
    // Telas com escalas diferentes: ao trocar de tela, o Windows pode mudar o tamanho.
    // A segunda vez acerta.
    window.setBounds(bounds);

    // Fora do modo de mudar de lugar, os cliques atravessam e chegam ao jogo.
    window.setIgnoreMouseEvents(!moving || this.options.quiet);
    window.setFocusable(moving);
    window.setAlwaysOnTop(true, "screen-saver");
    if (this.shouldShow()) window.showInactive();
    else window.hide();

    this.options.onState(this.state);
  }
}
