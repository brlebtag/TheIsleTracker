/** Ponto nos números do jogo: [X, Y]. */
export type WorldPair = [x: number, y: number];

/** Cantos de uma imagem. X cresce para baixo e Y cresce para a direita. */
export interface WorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface ReadyZone {
  category: string;
  name: string;
  /** Uma zona pode ter vários pedaços. */
  polygons: WorldPair[][];
}

export interface ReadyPoint {
  category: string;
  at: WorldPair;
  name?: string;
}

/** Imagem por cima do mapa, como a da água. */
export interface ReadyOverlay {
  category: string;
  image: string;
  bounds: WorldBounds;
  /** Amostras de onde a imagem está pintada, para medir a distância. */
  spots: WorldPair[];
  /** Onde pôr os ícones. Vazio para as camadas que não têm. */
  markers: WorldPair[];
}

export interface PlaceName {
  name: string;
  at: WorldPair;
  water?: boolean;
}

/** Imagem de fundo. A primeira da lista é a que abre. */
export interface BaseMap {
  label: string;
  image: string;
  bounds: WorldBounds;
  /** true no mapa desenhado, que tem cores lisas. */
  drawn?: boolean;
}

/** Tudo o que vem pronto com o app. */
export interface MapData {
  bases: BaseMap[];
  zones: ReadyZone[];
  points: ReadyPoint[];
  overlays: ReadyOverlay[];
  names: PlaceName[];
}
