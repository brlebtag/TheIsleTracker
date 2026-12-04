import { app, clipboard, globalShortcut } from "electron";
import path from "node:path";
import { keepWindowsFast, openTracker, type Tracker } from "./window";

keepWindowsFast();

let tracker: Tracker | null = null;

// Uma cópia só do app: duas brigariam pelos atalhos e pelos arquivos.
if (app.requestSingleInstanceLock()) {
  app.on("second-instance", () => {
    if (!tracker || tracker.window.isDestroyed()) return;
    if (tracker.window.isMinimized()) tracker.window.restore();
    tracker.window.focus();
  });
  app.on("window-all-closed", () => app.quit());
  void app.whenReady().then(async () => {
    const data = app.getPath("userData");
    tracker = await openTracker({
      readText: () => clipboard.readText(),
      mapFile: path.join(__dirname, "mapa.json"),
      placesFile: path.join(data, "lugares.json"),
      minimapFile: path.join(data, "minimapa.json"),
      shortcuts: {
        register: (keys, action) => globalShortcut.register(keys, action),
        unregister: (keys) => globalShortcut.unregister(keys),
      },
    });
  });
} else {
  app.quit();
}
