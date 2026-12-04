/** Ajustes do minimapa, guardados no PC. */
export interface MinimapSettings {
  /** Mostrar também enquanto o app está aberto. */
  withApp: boolean;
  /** Código da tela escolhida. null: a tela principal. */
  screen: number | null;
  /** Canto de cima, à esquerda. null: o app escolhe o lugar. */
  x: number | null;
  y: number | null;
  size: number;
  /** De 0,2 (quase invisível) a 1 (sólido). */
  opacity: number;
  zoom: number;
  round: boolean;
}

export const MINIMAP_LIMITS = {
  size: { min: 160, max: 520 },
  opacity: { min: 0.2, max: 1 },
  zoom: { min: -4.5, max: 1 },
} as const;

export const ZOOM_STEP = 0.5;

export const DEFAULT_MINIMAP: MinimapSettings = {
  withApp: false,
  screen: null,
  x: null,
  y: null,
  size: 260,
  opacity: 0.85,
  zoom: -2.5,
  round: true,
};

function within(value: unknown, limits: { min: number; max: number }, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(limits.max, Math.max(limits.min, value));
}

const whole = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? Math.round(value) : null;

/** Aceita qualquer coisa e devolve ajustes válidos. O que estiver errado vira o padrão. */
export function readMinimapSettings(
  value: unknown,
  base: MinimapSettings = DEFAULT_MINIMAP,
): MinimapSettings {
  const given = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const screen = "screen" in given ? whole(given.screen) : base.screen;
  // Ao trocar de tela, o lugar antigo não vale mais.
  const kept = screen === base.screen ? base : { x: null, y: null };
  const x = "x" in given ? whole(given.x) : kept.x;
  const y = "y" in given ? whole(given.y) : kept.y;
  const placed = x !== null && y !== null;
  return {
    withApp: typeof given.withApp === "boolean" ? given.withApp : base.withApp,
    screen,
    x: placed ? x : null,
    y: placed ? y : null,
    size: Math.round(within(given.size, MINIMAP_LIMITS.size, base.size)),
    opacity: within(given.opacity, MINIMAP_LIMITS.opacity, base.opacity),
    zoom: within(given.zoom, MINIMAP_LIMITS.zoom, base.zoom),
    round: typeof given.round === "boolean" ? given.round : base.round,
  };
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Onde pôr o minimapa. Se o lugar salvo não está inteiro em nenhuma tela
 * (por exemplo, você tirou um monitor), vai para o canto de cima, à direita,
 * da tela escolhida.
 */
export function minimapPlace(
  settings: MinimapSettings,
  box: { width: number; height: number },
  screens: Box[],
  chosen: Box,
): { x: number; y: number } {
  const { x, y } = settings;
  if (x !== null && y !== null) {
    const fits = screens.some(
      (screen) =>
        x >= screen.x &&
        y >= screen.y &&
        x + box.width <= screen.x + screen.width &&
        y + box.height <= screen.y + screen.height,
    );
    if (fits) return { x, y };
  }
  return { x: chosen.x + chosen.width - box.width - 24, y: chosen.y + 24 };
}
