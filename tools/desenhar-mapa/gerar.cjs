// Gera o mapa desenhado a partir da foto do Bosch e das correções feitas à mão.
// Uso: npm run desenhar
// Lê:  data/bosch/evrima-map-gateway-v0.21.7.webp e data/correcoes-mapa.json
// Grava: data/mapa-desenhado.png (o desenho), data/mapa-mar.png (onde é oceano)
// e data/mapa-desenhado.json (os limites do mapa, nos números do jogo).
// A foto do Bosch fica fora do Git; o desenho vai junto com o projeto.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
const FOTO = path.join(root, "data/bosch/evrima-map-gateway-v0.21.7.webp");
const CORRECOES = path.join(root, "data/correcoes-mapa.json");
const ZONAS = path.join(root, "data/bosch/map-tracker-data.js");
const DESENHO = path.join(root, "data/mapa-desenhado.png");
const MAR = path.join(root, "data/mapa-mar.png");
const LIMITES = path.join(root, "data/mapa-desenhado.json");

/** Os limites da foto vêm do arquivo do Bosch, divididos por 1000. */
function limites() {
  const texto = fs.readFileSync(ZONAS, "utf8");
  const { simpleBounds: b } = JSON.parse(texto.slice(texto.indexOf("=") + 1).trim().replace(/;$/, "")).meta;
  return { minX: b.minX * 1000, maxX: b.maxX * 1000, minY: b.minY * 1000, maxY: b.maxY * 1000 };
}

app.disableHardwareAcceleration();
app.setPath("userData", path.join(require("node:os").tmpdir(), "the-isle-tracker-desenhar"));

app.whenReady().then(async () => {
  try {
    if (!fs.existsSync(FOTO)) throw new Error("Falta a foto do mapa em data/bosch.");
    const foto = "data:image/webp;base64," + fs.readFileSync(FOTO).toString("base64");
    const correcoes = fs.existsSync(CORRECOES) ? JSON.parse(fs.readFileSync(CORRECOES, "utf8")) : [];
    const w = new BrowserWindow({ show: false });
    await w.loadURL("data:text/html,<body></body>");
    for (const f of ["regra-rios.js", "regra-mar.js", "desenha.js"]) {
      await w.webContents.executeJavaScript(fs.readFileSync(path.join(__dirname, f), "utf8") + ";1");
    }
    const inicio = Date.now();
    const r = await w.webContents.executeJavaScript(`desenhar(${JSON.stringify(foto)}, ${JSON.stringify(correcoes)})`);
    fs.writeFileSync(DESENHO, Buffer.from(r.png, "base64"));
    fs.writeFileSync(MAR, Buffer.from(r.mar, "base64"));
    fs.writeFileSync(LIMITES, `${JSON.stringify({ bounds: limites() }, null, 2)}\n`);
    const nomes = ["mar", "água doce", "areia", "pedra", "mata", "campo", "ponte", "vulcão", "porto"];
    console.log(`Mapa desenhado em ${Date.now() - inicio} ms, com ${correcoes.length} correções.`);
    console.log(nomes.map((n, i) => `${n} ${r.counts[i]}`).join(", "));
    app.exit(0);
  } catch (erro) {
    console.error("Não consegui desenhar o mapa:", erro.message ?? erro);
    app.exit(1);
  }
});
