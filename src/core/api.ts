import type { WorldPosition } from "./coordParser";
import type { Guide } from "./guide";
import type { MapData } from "./mapData";
import type { MinimapSettings } from "./minimapSettings";
import type { Place } from "./places";

/** O que está ligado no painel. O minimapa mostra o mesmo. */
export interface Filters {
  hidden: string[];
  paint: boolean;
}

export interface ScreenChoice {
  id: number;
  label: string;
}

export interface MinimapState {
  /** As telas ligadas agora, e a que o minimapa usa. */
  screens: ScreenChoice[];
  screen: number;
  settings: MinimapSettings;
  /** true quando o minimapa está na tela. */
  visible: boolean;
  /** true enquanto você arrasta o minimapa para outro lugar. */
  moving: boolean;
  /** Atalhos que outro programa já usa. */
  busyShortcuts: string[];
}

export interface ReadPosition {
  position: WorldPosition;
  /** Hora da leitura, em milissegundos. */
  time: number;
}

/** O que as janelas podem pedir ao app. */
export interface TrackerApi {
  onPosition(callback: (read: ReadPosition) => void): void;
  /** null quando o app foi montado sem o mapa. */
  loadMap(): Promise<MapData | null>;
  /** A imagem do mapa atual, para ler as cores. */
  loadMapPicture(): Promise<string | null>;
  loadPlaces(): Promise<Place[]>;
  savePlaces(places: Place[]): Promise<void>;
  onPlaces(callback: (places: Place[]) => void): void;
  shareFilters(filters: Filters): void;
  onFilters(callback: (filters: Filters) => void): void;
  shareGuide(guide: Guide | null): void;
  onGuide(callback: (guide: Guide | null) => void): void;
  clearTrail(): void;
  onClearTrail(callback: () => void): void;
  quickState(): Promise<{ readAt: number | null }>;
  /** Marca o lugar da última posição. Devolve o nome do tipo. */
  pickQuick(categoryId: string): Promise<string>;
  closeQuick(): void;
  onQuickOpen(callback: (state: { readAt: number | null }) => void): void;
  minimapState(): Promise<MinimapState>;
  changeMinimap(change: Partial<MinimapSettings>): void;
  moveMinimap(moving: boolean): void;
  onMinimap(callback: (state: MinimapState) => void): void;
}
