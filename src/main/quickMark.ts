import { BrowserWindow, type Display } from "electron";
import path from "node:path";
import { isQuickCategory } from "../core/quickMark";

const WIDTH = 460;
const HEIGHT = 420;

interface Options {
  /** Só para testes: a janela fica invisível e não tira o foco do jogo. */
  quiet: boolean;
  /** Hora da última posição lida, ou null. */
  readAt: () => number | null;
  /** Marca o lugar e devolve o nome do tipo marcado. */
  onPick: (categoryId: string) => Promise<string>;
}

/** Janelinha por cima do jogo: uma tecla marca o lugar onde você está. */
export class QuickMark {
  readonly window: BrowserWindow;

  constructor(private readonly options: Options) {
    this.window = new BrowserWindow({
      show: false,
      width: WIDTH,
      height: HEIGHT,
      frame: false,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      backgroundColor: "#10151a",
      title: "Marcação rápida - The Isle Tracker",
      webPreferences: {
        preload: path.join(__dirname, "preload.cjs"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false,
      },
    });
    const contents = this.window.webContents;
    contents.setWindowOpenHandler(() => ({ action: "deny" }));
    contents.on("will-navigate", (event) => event.preventDefault());
    contents.ipc.handle("quick:state", () => ({ readAt: options.readAt() }));
    contents.ipc.handle("quick:pick", (_event, id: unknown) => {
      if (!isQuickCategory(id)) throw new Error("Tipo inválido");
      return options.onPick(id);
    });
    contents.ipc.on("quick:close", () => this.close());
    // Clicou fora (por exemplo, voltou para o jogo): fecha.
    this.window.on("blur", () => this.close());
    if (options.quiet) this.window.setOpacity(0);
  }

  async load(): Promise<void> {
    await this.window.loadFile(path.join(__dirname, "quickmark.html"));
  }

  /** Abre no meio da tela escolhida, com o foco, para as teclas chegarem aqui. */
  open(display: Display): void {
    const { x, y, width, height } = display.workArea;
    this.window.setBounds({
      x: Math.round(x + (width - WIDTH) / 2),
      y: Math.round(y + (height - HEIGHT) / 2),
      width: WIDTH,
      height: HEIGHT,
    });
    this.window.webContents.send("quick:open", { readAt: this.options.readAt() });
    this.window.setAlwaysOnTop(true, "screen-saver");
    if (this.options.quiet) {
      this.window.showInactive();
      return;
    }
    this.window.show();
    this.window.focus();
  }

  close(): void {
    if (!this.window.isDestroyed() && this.window.isVisible()) this.window.hide();
  }

  destroy(): void {
    if (!this.window.isDestroyed()) this.window.destroy();
  }
}
