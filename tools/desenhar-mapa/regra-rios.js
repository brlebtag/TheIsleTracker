// Parte do desenho do mapa (tools/desenhar-mapa). Roda dentro de uma página do Electron.
// Acha rios e lagos pela cor. Devolve 1 onde ha agua doce.
function acharRios(d, W, H) {
  const isSea = (k) => { const r = d[k*4], g = d[k*4+1], b = d[k*4+2]; return b > 55 && b - r > 40 && b - g > 22; };
  const strong = new Uint8Array(W * H), weak = new Uint8Array(W * H), nearSea = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) {
    if (isSea(k)) continue;
    const r = d[k*4], g = d[k*4+1], b = d[k*4+2];
    const bright = Math.max(r, g, b) >= 165;
    if (bright) continue;
    if (b >= r + 8 && g - b < 40 && g >= r + 12 && b > 40) strong[k] = 1;
    else if (g - r >= 5 && g - b <= 22 && b >= r - 12 && b > 55) weak[k] = 1;
  }
  // Perto do oceano (3 pixels), a cor verde-azulada costuma ser agua rasa do mar.
  const R = 3;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!isSea(y * W + x)) continue;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const nx = x + i, ny = y + j; if (nx >= 0 && ny >= 0 && nx < W && ny < H) nearSea[ny * W + nx] = 1; }
  }
  for (let k = 0; k < W * H; k++) if (nearSea[k]) { strong[k] = 0; weak[k] = 0; }
  const coast = new Uint8Array(W * H), C = 9;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!isSea(y * W + x)) continue;
    for (let j = -C; j <= C; j += 3) for (let i = -C; i <= C; i += 3) { const nx = x + i, ny = y + j; if (nx >= 0 && ny >= 0 && nx < W && ny < H) coast[ny * W + nx] = 1; }
  }
  // Manchas fortes com pelo menos 12 pixels viram semente; a cor fraca so conta se encostar nelas.
  const out = new Uint8Array(W * H), seen = new Uint8Array(W * H);
  const flood = (start, ok) => { const part = [start], stack = [start]; seen[start] = 1;
    while (stack.length) { const p = stack.pop(), px = p % W, py = (p / W) | 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const nx = px + i, ny = py + j; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const n = ny * W + nx; if (!seen[n] && ok(n)) { seen[n] = 1; stack.push(n); part.push(n); } } }
    return part; };
  for (let k = 0; k < W * H; k++) {
    if (!strong[k] || seen[k]) continue;
    const part = flood(k, (n) => strong[n] === 1);
    if (part.length >= 12) for (const p of part) out[p] = 2;
  }
  seen.fill(0);
  for (let k = 0; k < W * H; k++) {
    if (out[k] !== 2 || seen[k]) continue;
    const part = flood(k, (n) => out[n] === 2 || weak[n] === 1 || strong[n] === 1);
    // Mancha quase toda colada no oceano e agua rasa do mar, nao rio.
    const onCoast = part.filter((p) => coast[p]).length / part.length;
    for (const p of part) out[p] = onCoast > 0.4 ? 0 : 1;
  }
  // Fecha buracos pequenos: cresce 2 pixels e depois encolhe 2.
  const grow = (src, keep) => { const dst = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let any = 0, all = 1;
      for (let j = -2; j <= 2 && (keep ? all : !any); j++) for (let i = -2; i <= 2; i++) { const nx = Math.min(W - 1, Math.max(0, x + i)), ny = Math.min(H - 1, Math.max(0, y + j)); const v = src[ny * W + nx]; if (v) any = 1; else all = 0; }
      dst[y * W + x] = keep ? all : any; }
    return dst; };
  const closed = grow(grow(out, false), true);
  const isBright = (k) => Math.max(d[k * 4], d[k * 4 + 1], d[k * 4 + 2]) >= 165;
  for (let k = 0; k < W * H; k++) if (out[k] || (closed[k] && !isSea(k) && !isBright(k))) out[k] = 1;
  // Agua quase cercada de claro (8 ou mais dos 24 vizinhos) esta dentro de uma construcao: vira terra.
  const structure = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x; if (!out[k]) continue;
    let bright = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const nx = x + i, ny = y + j; if (nx >= 0 && ny >= 0 && nx < W && ny < H && isBright(ny * W + nx)) bright++; }
    if (bright >= 8) structure[k] = 1;
  }
  for (let k = 0; k < W * H; k++) if (structure[k]) out[k] = 0;
  acharRios.construcoes = structure;
  return out;
}
