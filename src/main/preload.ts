import { contextBridge, ipcRenderer } from "electron";
import type { TrackerApi } from "../core/api";

/** Repassa só o conteúdo da mensagem, sem dar acesso ao resto do sistema. */
const listen =
  (channel: string) =>
  <T>(callback: (value: T) => void) => {
    ipcRenderer.on(channel, (_event, value: T) => callback(value));
  };

const api: TrackerApi = {
  onPosition: listen("position"),
  loadMap: () => ipcRenderer.invoke("map:load"),
  loadMapPicture: () => ipcRenderer.invoke("map:picture"),
  loadPlaces: () => ipcRenderer.invoke("places:load"),
  savePlaces: (places) => ipcRenderer.invoke("places:save", places),
  onPlaces: listen("places"),
  shareFilters: (filters) => ipcRenderer.send("filters", filters),
  onFilters: listen("filters"),
  shareGuide: (guide) => ipcRenderer.send("guide", guide),
  onGuide: listen("guide"),
  clearTrail: () => ipcRenderer.send("trail:clear"),
  onClearTrail: listen("trail:clear"),
  quickState: () => ipcRenderer.invoke("quick:state"),
  pickQuick: (categoryId) => ipcRenderer.invoke("quick:pick", categoryId),
  closeQuick: () => ipcRenderer.send("quick:close"),
  onQuickOpen: listen("quick:open"),
  minimapState: () => ipcRenderer.invoke("minimap:state"),
  changeMinimap: (change) => ipcRenderer.send("minimap:change", change),
  moveMinimap: (moving) => ipcRenderer.send("minimap:move", moving),
  onMinimap: listen("minimap"),
};

contextBridge.exposeInMainWorld("tracker", api);
