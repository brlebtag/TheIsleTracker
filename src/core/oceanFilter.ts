import type { WorldBounds, WorldPair } from "./mapData";

interface Alpha {
  width: number;
  height: number;
  /** Mais que zero onde é oceano. */
  values: Uint8Array;
}

/**
 * Diz se um ponto está no meio do oceano. Perto da costa (até `margin` pixels) não conta,
 * porque caranguejos e tartarugas ficam na beira e a posição tem um pouco de erro.
 */
export function oceanTest(ocean: Alpha, bounds: WorldBounds, margin = 2): (at: WorldPair) => boolean {
  const { width, height, values } = ocean;
  return ([x, y]) => {
    const column = Math.round(((y - bounds.minY) / (bounds.maxY - bounds.minY)) * width);
    const row = Math.round(((x - bounds.minX) / (bounds.maxX - bounds.minX)) * height);
    for (let dy = -margin; dy <= margin; dy += 1) {
      for (let dx = -margin; dx <= margin; dx += 1) {
        const c = column + dx;
        const r = row + dy;
        // Fora da imagem é oceano.
        if (c < 0 || r < 0 || c >= width || r >= height) continue;
        if (values[r * width + c] === 0) return false;
      }
    }
    return true;
  };
}
