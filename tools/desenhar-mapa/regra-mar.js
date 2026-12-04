// Parte do desenho do mapa (tools/desenhar-mapa). Roda dentro de uma página do Electron.
// Acha o oceano.
// - Azul escuro de verdade (como 12,39,82) e mar.
// - Azul fraco e escuro ligado a ele tambem (canais estreitos), e agua bem escura por ate 3 pixels.
// - Azul claro (como 142,164,195) nunca e mar: sao pieres, ilhotas e pedras na agua.
function acharMar(d, W, H) {
  const STRONG = 1, WEAK = 2, DARK = 3, LIGHT = 4, DARK_REACH = 3;
  const kind = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) {
    const r = d[k * 4], g = d[k * 4 + 1], b = d[k * 4 + 2];
    if (b > 55 && b - r > 40 && b - g > 22 && r < 60 && g < 90) kind[k] = STRONG;
    else if (b >= r + 15 && b >= g + 5 && b < 130 && r < 65) kind[k] = WEAK;
    else if (Math.max(r, g, b) < 60 && b >= g - 11 && b >= r) kind[k] = DARK;
    else if (b > r + 10 && b >= g) kind[k] = LIGHT;
  }
  const sea = new Uint8Array(W * H), darkSteps = new Uint8Array(W * H).fill(255);
  let queue = [];
  for (let k = 0; k < W * H; k++) if (kind[k] === STRONG) { sea[k] = 1; darkSteps[k] = 0; queue.push(k); }
  while (queue.length) {
    const next = [];
    for (const p of queue) {
      const px = p % W, py = (p / W) | 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const nx = px + i, ny = py + j; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx, t = kind[n];
        if (t !== WEAK && t !== DARK) continue;
        const steps = t === DARK ? darkSteps[p] + 1 : 0;
        if (steps > DARK_REACH || steps >= darkSteps[n]) continue;
        darkSteps[n] = steps; sea[n] = 1; next.push(n);
      }
    }
    queue = next;
  }
  return sea;
}
