// Servidor só para este PC: mostra os dois mapas e guarda as suas marcações.
import { createServer } from "node:http";
import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const PORT = 5178;
const MARKS_FILE = path.join(root, "data/correcoes-mapa.json");
const OLD_MARKS_FILE = path.join(here, "marcacoes.json");
const MAX_BODY = 5_000_000;

/** Só estes arquivos podem ser abertos. Nada fora desta lista sai do PC. */
const FILES = {
  "/": [path.join(here, "index.html"), "text/html; charset=utf-8"],
  "/comparar.js": [path.join(here, "comparar.js"), "text/javascript; charset=utf-8"],
  "/comparar.css": [path.join(here, "comparar.css"), "text/css; charset=utf-8"],
  "/leaflet.js": [path.join(root, "node_modules/leaflet/dist/leaflet.js"), "text/javascript"],
  "/leaflet.css": [path.join(root, "node_modules/leaflet/dist/leaflet.css"), "text/css"],
  "/foto.webp": [path.join(root, "data/bosch/evrima-map-gateway-v0.21.7.webp"), "image/webp"],
  "/desenhado.png": [path.join(root, "mapa-desenhado-previa.png"), "image/png"],
};

function isMarkList(value) {
  const text = (v, max) => typeof v === "string" && v.length <= max;
  return (
    Array.isArray(value) &&
    value.length <= 500 &&
    value.every(
      (m) =>
        m && Number.isInteger(m.n) && Number.isFinite(m.x) && Number.isFinite(m.y) &&
        text(m.tipo, 40) && text(m.nota, 300) &&
        (m.pontos === undefined || (Array.isArray(m.pontos) && m.pontos.length <= 3000 &&
          m.pontos.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)))),
    )
  );
}

async function readBody(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > MAX_BODY) throw new Error("grande demais");
  }
  return body;
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  try {
    if (url.pathname === "/marcacoes" && request.method === "GET") {
      const text = await readFile(MARKS_FILE, "utf8")
        .catch(() => readFile(OLD_MARKS_FILE, "utf8"))
        .catch(() => "[]");
      response.writeHead(200, { "content-type": "application/json" }).end(text);
      return;
    }
    if (url.pathname === "/marcacoes" && request.method === "PUT") {
      const marks = JSON.parse(await readBody(request));
      if (!isMarkList(marks)) throw new Error("marcações inválidas");
      await writeFile(`${MARKS_FILE}.novo`, JSON.stringify(marks, null, 2), "utf8");
      await rename(`${MARKS_FILE}.novo`, MARKS_FILE);
      response.writeHead(204).end();
      return;
    }
    const file = FILES[url.pathname];
    if (!file || request.method !== "GET") {
      response.writeHead(404).end("Não encontrado");
      return;
    }
    const [source, type] = file;
    response.writeHead(200, { "content-type": type, "cache-control": "no-store" }).end(await readFile(source));
  } catch (error) {
    response.writeHead(400).end(String(error.message ?? error));
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Comparar mapas: http://localhost:${PORT}`);
});
