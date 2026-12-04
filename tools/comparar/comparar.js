// Os dois mapas usam a mesma medida: pixels da foto (975 x 977).
const LARGURA = 975;
const ALTURA = 977;
const limites = [[0, 0], [ALTURA, LARGURA]];
const $ = (id) => document.getElementById(id);

const imagens = [];
function criarMapa(id, imagem) {
  const mapa = L.map(id, { crs: L.CRS.Simple, minZoom: -1, maxZoom: 5, zoomSnap: 0.25, attributionControl: false, doubleClickZoom: false });
  imagens.push(L.imageOverlay(imagem, limites).addTo(mapa));
  mapa.fitBounds(limites);
  return mapa;
}

const mapas = [criarMapa("foto", "foto.webp"), criarMapa("desenhado", "desenhado.png")];

// Gera o desenho de novo com as correções salvas e troca a imagem da direita.
$("atualizar").addEventListener("click", async () => {
  const botao = $("atualizar");
  botao.disabled = true;
  $("salvo").textContent = "Desenhando...";
  try {
    const resposta = await fetch("desenhar", { method: "POST" });
    if (!resposta.ok) throw new Error(await resposta.text());
    imagens[1].setUrl(`desenhado.png?v=${Date.now()}`);
    $("salvo").textContent = `Desenho atualizado às ${new Date().toLocaleTimeString("pt-BR")}`;
  } catch (erro) {
    $("salvo").textContent = "Não consegui desenhar: " + String(erro.message ?? erro).slice(0, 120);
  } finally {
    botao.disabled = false;
  }
});

// Quando um mapa anda, o outro vai junto.
let andando = false;
for (const mapa of mapas) {
  mapa.on("move", () => {
    if (andando) return;
    andando = true;
    for (const outro of mapas) if (outro !== mapa) outro.setView(mapa.getCenter(), mapa.getZoom(), { animate: false });
    andando = false;
  });
}

// Mostra no topo que parte da foto está na tela. Assim, qualquer captura de tela diz onde é.
function mostrarVista() {
  const b = mapas[0].getBounds();
  const x0 = Math.round(Math.max(0, b.getWest())), x1 = Math.round(Math.min(LARGURA, b.getEast()));
  const y0 = Math.round(Math.max(0, ALTURA - b.getNorth())), y1 = Math.round(Math.min(ALTURA, ALTURA - b.getSouth()));
  $("vista").textContent = `Vista: x ${x0} a ${x1}, y ${y0} a ${y1}`;
}
mapas[0].on("move", mostrarVista);
mostrarVista();

// Posição em pixels da foto, com uma casa decimal.
const umaCasa = (v) => Math.round(v * 10) / 10;
const paraPixel = (latlng) => [umaCasa(latlng.lng), umaCasa(ALTURA - latlng.lat)];
const paraLatLng = ([x, y]) => [ALTURA - y, x];

let marcas = [];
let ativa = null;
const camadas = mapas.map((mapa) => L.layerGroup().addTo(mapa));

// ---------- Modos: mover, ponto e riscar ----------
let modo = "mover";
function escolherModo(novo) {
  modo = novo;
  for (const botao of document.querySelectorAll("button[data-modo]")) botao.setAttribute("aria-pressed", String(botao.dataset.modo === modo));
  for (const mapa of mapas) {
    if (modo === "riscar") mapa.dragging.disable();
    else mapa.dragging.enable();
    mapa.getContainer().dataset.modo = modo;
  }
}
for (const botao of document.querySelectorAll("button[data-modo]")) botao.addEventListener("click", () => escolherModo(botao.dataset.modo));
// Atalhos: M mover, P ponto, R riscar. Não valem enquanto você escreve.
document.addEventListener("keydown", (evento) => {
  if (evento.target.closest("input, textarea, select")) return;
  const tecla = { m: "mover", p: "ponto", r: "riscar" }[evento.key.toLowerCase()];
  if (tecla) escolherModo(tecla);
  if (evento.key === "Escape" && ativa) fecharForm();
});

async function salvar() {
  const resposta = await fetch("marcacoes", { method: "PUT", body: JSON.stringify(marcas) });
  $("salvo").textContent = resposta.ok ? `Salvo às ${new Date().toLocaleTimeString("pt-BR")}` : "Não consegui salvar!";
}

// Tipos antigos viram o que deve estar ali. Uma anotação "terra" também vale.
const TIPOS_ANTIGOS = {
  "Falta rio ou lago": "Rio ou lago", "Aqui não é rio": "Terra", "Falta oceano": "Oceano",
  "Aqui não é oceano": "Terra", "Pedra errada": "Pedra", "Mata ou campo errado": "Mata",
  "Areia errada": "Areia", "Outro": "Só anotação",
};
// A primeira palavra da anotação, se for um tipo conhecido, decide o tipo.
const PALAVRAS = [
  [/^(rio|riacho|lago|lagoa)\b/, "Rio ou lago"], [/^(oceano|mar)\b/, "Oceano"],
  [/^(terra|campo|ilha)\b/, "Terra"], [/^(areia|praia)\b/, "Areia"],
  [/^(pedra|rocha|montanha)\b/, "Pedra"], [/^(mata|floresta)\b/, "Mata"],
  [/^ponte\b/, "Ponte"], [/^vulc/, "Vulcão"], [/^porto\b/, "Porto"],
];
function tipoPelaNota(nota) {
  const texto = nota.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  return PALAVRAS.find(([regra]) => regra.test(texto))?.[1];
}
function atualizarTipo(marca) {
  return { ...marca, tipo: tipoPelaNota(marca.nota) ?? TIPOS_ANTIGOS[marca.tipo] ?? marca.tipo };
}
// Risco que termina perto de onde começou é uma área.
const fechado = (marca) => {
  const p = marca.pontos;
  return !!p && p.length >= 8 && Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) <= 3;
};

const proximoNumero = () => marcas.reduce((maior, m) => Math.max(maior, m.n), 0) + 1;
const titulo = (marca) => `${marca.n}. ${marca.tipo}${marca.nota ? ": " + marca.nota : ""}`;

function desenhar() {
  for (const camada of camadas) camada.clearLayers();
  for (const marca of marcas) {
    const escolhida = marca === ativa;
    mapas.forEach((mapa, i) => {
      if (marca.pontos) {
        const opcoes = { color: escolhida ? "#ffffff" : "#ff7a3d", weight: 3, opacity: 0.95, lineCap: "round", lineJoin: "round" };
        const forma = fechado(marca)
          ? L.polygon(marca.pontos.map(paraLatLng), { ...opcoes, fillOpacity: 0.15 })
          : L.polyline(marca.pontos.map(paraLatLng), opcoes);
        forma
          .bindTooltip(titulo(marca), { sticky: true })
          .on("click", () => escolher(marca))
          .addTo(camadas[i]);
      }
      const icone = L.divIcon({ className: "", html: `<div class="marca${escolhida ? " ativa" : ""}">${marca.n}</div>`, iconSize: [0, 0] });
      L.marker(paraLatLng([marca.x, marca.y]), { icon: icone }).bindTooltip(titulo(marca)).on("click", () => escolher(marca)).addTo(camadas[i]);
    });
  }
  const lista = $("lista");
  lista.replaceChildren();
  for (const marca of marcas) {
    const item = document.createElement("li");
    item.className = marca === ativa ? "ativa" : "";
    const nome = document.createElement("strong");
    nome.textContent = `${marca.n}. ${fechado(marca) ? "Área" : marca.pontos ? "Linha" : "Ponto"}: ${marca.tipo}`;
    const nota = document.createElement("small");
    nota.textContent = marca.nota || "Sem anotação";
    item.append(nome, nota);
    item.addEventListener("click", () => {
      escolher(marca);
      mapas[0].setView(paraLatLng([marca.x, marca.y]), Math.max(mapas[0].getZoom(), 2));
    });
    lista.append(item);
  }
  $("vazio").hidden = marcas.length > 0;
}

function escolher(marca) {
  ativa = marca;
  $("form").hidden = false;
  $("form-n").textContent = marca.n;
  $("tipo").value = marca.tipo;
  $("nota").value = marca.nota;
  $("nota").focus();
  desenhar();
}

function fecharForm() {
  ativa = null;
  $("form").hidden = true;
  desenhar();
}

function nova(marca) {
  marcas.push(marca);
  escolher(marca);
  void salvar();
}

// ---------- Ponto ----------
for (const mapa of mapas) {
  mapa.on("click", (evento) => {
    if (modo !== "ponto") return;
    const [x, y] = paraPixel(evento.latlng);
    nova({ n: proximoNumero(), x, y, tipo: $("tipo-novo").value, nota: "" });
  });
}

// ---------- Riscar ----------
let risco = null;
mapas.forEach((mapa, i) => {
  mapa.on("mousedown", (evento) => {
    if (modo !== "riscar" || evento.originalEvent.button !== 0) return;
    evento.originalEvent.preventDefault();
    risco = { mapa, pontos: [paraPixel(evento.latlng)], linha: L.polyline([evento.latlng], { color: "#ff7a3d", weight: 4, lineCap: "round" }).addTo(camadas[i]) };
  });
  mapa.on("mousemove", (evento) => {
    if (!risco || risco.mapa !== mapa) return;
    const ponto = paraPixel(evento.latlng);
    const [ax, ay] = risco.pontos.at(-1);
    if (Math.hypot(ponto[0] - ax, ponto[1] - ay) < 0.3) return;
    risco.pontos.push(ponto);
    risco.linha.addLatLng(evento.latlng);
  });
});

function terminarRisco() {
  if (!risco) return;
  const { pontos } = risco;
  risco = null;
  if (pontos.length < 2) { desenhar(); return; }
  const [x, y] = pontos[0];
  nova({ n: proximoNumero(), x, y, tipo: $("tipo-novo").value, nota: "", pontos: pontos.slice(0, 3000) });
}
document.addEventListener("mouseup", terminarRisco);
for (const mapa of mapas) mapa.getContainer().addEventListener("mouseleave", terminarRisco);

// ---------- Formulário ----------
$("form").addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (!ativa) return;
  ativa.nota = $("nota").value.trim();
  ativa.tipo = tipoPelaNota(ativa.nota) ?? $("tipo").value;
  fecharForm();
  void salvar();
});

$("apagar").addEventListener("click", () => {
  marcas = marcas.filter((m) => m !== ativa);
  fecharForm();
  void salvar();
});

// Enter salva; Shift+Enter quebra a linha.
$("nota").addEventListener("keydown", (evento) => {
  if (evento.key === "Enter" && !evento.shiftKey) {
    evento.preventDefault();
    $("form").requestSubmit();
  }
});

fetch("marcacoes").then((r) => r.json()).then((lidas) => {
  marcas = lidas.map(atualizarTipo);
  desenhar();
  if (JSON.stringify(marcas) !== JSON.stringify(lidas)) void salvar();
});
escolherModo("mover");
