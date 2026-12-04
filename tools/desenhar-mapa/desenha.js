// Desenha o mapa com cores lisas a partir da foto. Roda dentro de uma página do Electron (gerar.cjs).
// Recebe a foto como data URL e as correções feitas à mão; devolve o desenho e o mapa do oceano em PNG.
async function desenhar(baseUrl, correcoes = []) {
  const load = (u) => new Promise((r, e) => { const i = new Image(); i.onload = () => r(i); i.onerror = e; i.src = u; });
  const base = await load(baseUrl);
  const W = base.naturalWidth, H = base.naturalHeight;
  const cv = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const b = cv(W, H).getContext("2d", { willReadFrequently: true }); b.drawImage(base, 0, 0);
  const px = b.getImageData(0, 0, W, H).data;
  const river = acharRios(px, W, H);
  const ocean = acharMar(px, W, H);

  const SEA = 0, FRESH = 1, SAND = 2, ROCK = 3, FOREST = 4, GRASS = 5, BRIDGE = 6, VOLCANO = 7, PORT = 8;
  const kind = new Uint8Array(W * H);
  const rocky = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) {
    const r = px[k * 4], g = px[k * 4 + 1], bl = px[k * 4 + 2];
    const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl);
    const sea = ocean[k] === 1;
    const gray = mx - mn < 45 && r >= bl - 4 && r >= g - 8 && mx > 70 && bl > 55;
    if (sea) kind[k] = SEA;
    else if (mx > 200 && mx - mn < 50) kind[k] = SAND;
    else if (gray && mx < 205) { kind[k] = GRASS; rocky[k] = 1; }
    else if (bl > r + 10 && bl >= g) kind[k] = ROCK;
    else if ((r + g + bl) / 3 < 82 && g >= r) kind[k] = FOREST;
    else kind[k] = GRASS;
  }
  // Pedra so onde a mancha cinza e grande (como no caminho).
  const R = 4, I = new Int32Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let run = 0; for (let x = 0; x < W; x++) { run += rocky[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + run; } }
  const share = (x, y) => { const x0 = Math.max(0, x - R), y0 = Math.max(0, y - R), x1 = Math.min(W, x + R + 1), y1 = Math.min(H, y + R + 1); return (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0)); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (kind[k] !== SEA && kind[k] !== FRESH && share(x, y) > 0.5) kind[k] = ROCK; }
  // Tira o "chuvisco": cada pixel vira o tipo mais comum em volta (3 passadas).
  let cur = kind;
  for (let pass = 0; pass < 3; pass++) {
    const next = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (cur[y * W + x] === SEA) { next[y * W + x] = SEA; continue; }
      const count = [0, 0, 0, 0, 0, 0];
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const yy = Math.min(H - 1, Math.max(0, y + j)), xx = Math.min(W - 1, Math.max(0, x + i)); count[cur[yy * W + xx]]++; }
      count[SEA] = 0;
      let best = cur[y * W + x];
      for (let t = 1; t < 6; t++) if (count[t] > count[best]) best = t;
      next[y * W + x] = best;
    }
    cur = next;
  }
  // Os rios entram depois da limpeza, para os finos nao sumirem.
  // Rios engrossam 1 pixel: na foto sao mais largos, e isso fecha falhas pequenas.
  const thick = new Uint8Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const k = y * W + x; if (!river[k]) continue;
    for (const n of [k, k - 1, k + 1, k - W, k + W]) thick[n] = 1;
  }
  for (let k = 0; k < W * H; k++) {
    if (cur[k] === SEA) continue;
    // O proprio rio vale sempre. A borda extra nao cobre pedra, areia nem partes claras.
    const light = Math.max(px[k * 4], px[k * 4 + 1], px[k * 4 + 2]) >= 165;
    if (river[k] || (thick[k] && cur[k] !== ROCK && cur[k] !== SAND && !light)) cur[k] = FRESH;
  }
  // Construcoes no meio da agua (como o anel branco do lago) ficam claras.
  const built = acharRios.construcoes;
  for (let k = 0; k < W * H; k++) if (built && built[k] && cur[k] !== SEA) cur[k] = SAND;
  // Correcoes feitas a mao valem por cima de tudo. Areas grandes primeiro, para as pequenas (ilhas) ficarem por cima.
  const CLASSE = { "Rio ou lago": FRESH, "Oceano": SEA, "Terra": GRASS, "Areia": SAND, "Pedra": ROCK, "Mata": FOREST, "Ponte": BRIDGE, "Vulcão": VOLCANO, "Porto": PORT };
  const fechado = (m) => m.pontos && m.pontos.length >= 8 && Math.hypot(m.pontos[0][0] - m.pontos.at(-1)[0], m.pontos[0][1] - m.pontos.at(-1)[1]) <= 3;
  const tamanho = (m) => { const xs = m.pontos.map((p) => p[0]), ys = m.pontos.map((p) => p[1]); return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)); };
  const areas = correcoes.filter((m) => CLASSE[m.tipo] !== undefined && fechado(m)).sort((a, b) => tamanho(b) - tamanho(a));
  const linhas = correcoes.filter((m) => CLASSE[m.tipo] !== undefined && m.pontos && !fechado(m));
  const pincel = cv(W, H).getContext("2d", { willReadFrequently: true });
  for (const m of [...areas, ...linhas]) {
    pincel.clearRect(0, 0, W, H);
    pincel.fillStyle = pincel.strokeStyle = "#fff";
    pincel.lineWidth = 2; pincel.lineCap = "round"; pincel.lineJoin = "round";
    pincel.beginPath();
    m.pontos.forEach(([x, y], i) => (i ? pincel.lineTo(x, y) : pincel.moveTo(x, y)));
    if (fechado(m)) { pincel.closePath(); pincel.fill(); }
    pincel.stroke();
    const marca = pincel.getImageData(0, 0, W, H).data;
    const classe = CLASSE[m.tipo];
    for (let k = 0; k < W * H; k++) {
      if (marca[k * 4 + 3] <= 100) continue;
      if (classe === PORT && cur[k] === SEA) continue;
      cur[k] = classe;
    }
  }
  // Desenha em tamanho dobrado, com bordas suaves.
  const S = 2, out = cv(W * S, H * S), o = out.getContext("2d");
  const colors = ["#1f3f63", "#4aa3df", "#e3d6a8", "#8f8b80", "#3f6b34", "#86a85a", "#c49a62", "#6b4a3f", "#b9b3a6"];
  const order = [SEA, GRASS, FOREST, SAND, ROCK, VOLCANO, PORT, FRESH, BRIDGE];
  o.fillStyle = colors[SEA]; o.fillRect(0, 0, out.width, out.height);
  for (const [n, t] of order.entries()) {
    if (n === 0) continue;
    const m = cv(W, H), mc = m.getContext("2d"), img = mc.createImageData(W, H);
    for (let k = 0; k < W * H; k++) if (cur[k] === t || (t === GRASS && cur[k] !== SEA)) img.data[k * 4 + 3] = 255;
    // So os canais estreitos precisam de reforco: o mar aberto ja e o fundo.
    mc.putImageData(img, 0, 0);
    const big = cv(W * S, H * S), bc = big.getContext("2d", { willReadFrequently: true });
    bc.imageSmoothingEnabled = true; bc.imageSmoothingQuality = "low"; bc.drawImage(m, 0, 0, W * S, H * S);
    const d = bc.getImageData(0, 0, big.width, big.height);
    const [cr, cg, cb] = colors[t].match(/\w\w/g).map((v) => parseInt(v, 16));
    for (let k = 0; k < d.data.length; k += 4) { const al = d.data[k + 3]; const cut = 120; const v = Math.max(0, Math.min(255, (al - cut) * 6)); d.data[k] = cr; d.data[k + 1] = cg; d.data[k + 2] = cb; d.data[k + 3] = v; }
    bc.filter = "none"; bc.putImageData(d, 0, 0); o.drawImage(big, 0, 0);
  }
  // Linha da costa.
  const land = cv(W * S, H * S), lc = land.getContext("2d", { willReadFrequently: true });
  const lm = cv(W, H), lmc = lm.getContext("2d"), li = lmc.createImageData(W, H);
  for (let k = 0; k < W * H; k++) if (cur[k] !== SEA) li.data[k * 4 + 3] = 255;
  lmc.putImageData(li, 0, 0); lc.imageSmoothingEnabled = true; lc.imageSmoothingQuality = "low"; lc.drawImage(lm, 0, 0, W * S, H * S);
  const ld = lc.getImageData(0, 0, land.width, land.height), edge = o.getImageData(0, 0, out.width, out.height);
  for (let k = 0; k < ld.data.length; k += 4) { const al = ld.data[k + 3]; if (al > 70 && al < 140) { edge.data[k] = 20; edge.data[k + 1] = 30; edge.data[k + 2] = 35; } }
  o.putImageData(edge, 0, 0);
  const counts = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (const t of cur) counts[t]++;
  // Mapa do oceano: branco onde é oceano, transparente no resto. O app usa para tirar pontos do mar.
  const mar = cv(W, H), mc = mar.getContext("2d"), mi = mc.createImageData(W, H);
  for (let k = 0; k < W * H; k++) if (cur[k] === SEA) { mi.data[k * 4] = mi.data[k * 4 + 1] = mi.data[k * 4 + 2] = mi.data[k * 4 + 3] = 255; }
  mc.putImageData(mi, 0, 0);
  return { png: out.toDataURL("image/png").split(",")[1], mar: mar.toDataURL("image/png").split(",")[1], counts: counts.map((c) => (c / (W * H) * 100).toFixed(1) + "%") };
}
