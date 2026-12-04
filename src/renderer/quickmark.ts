import "./quickmark.css";
import { ageText } from "../core/age";
import { findCategory } from "../core/places";
import { categoryForKey, QUICK_KEYS } from "../core/quickMark";
import { create, element } from "./dom";
import { badge, loadIcons } from "./icons";

/** Posição lida há mais que isso pode não ser o lugar onde você está. */
const OLD_MS = 60_000;
const CLOSE_AFTER_MS = 900;

let readAt: number | null = null;
let busy = false;
const buttons: HTMLButtonElement[] = [];

function showState(): void {
  const quando = element("quando");
  const aviso = element("aviso");
  aviso.textContent = "";
  aviso.className = "";
  if (readAt === null) {
    quando.textContent = "Ainda não há posição. No jogo: Tab e Asset Location.";
    quando.className = "velha";
  } else {
    const age = Date.now() - readAt;
    const old = age > OLD_MS;
    quando.textContent = `Posição lida ${ageText(age)}.${old ? " Copie de novo para marcar o lugar exato." : ""}`;
    quando.className = old ? "velha" : "";
  }
  for (const button of buttons) button.disabled = readAt === null;
}

async function pick(categoryId: string): Promise<void> {
  if (busy || readAt === null) return;
  busy = true;
  const aviso = element("aviso");
  try {
    const label = await window.tracker.pickQuick(categoryId);
    aviso.textContent = `${label} marcado!`;
    setTimeout(() => window.tracker.closeQuick(), CLOSE_AFTER_MS);
  } catch {
    aviso.textContent = "Não consegui salvar. Tente de novo.";
    aviso.className = "erro";
  } finally {
    setTimeout(() => (busy = false), CLOSE_AFTER_MS);
  }
}

async function start(): Promise<void> {
  await loadIcons();
  const list = element("opcoes");
  for (const [key, id] of QUICK_KEYS) {
    const category = findCategory(id);
    if (!category) continue;
    const button = create("button");
    button.type = "button";
    const icon = create("img");
    icon.src = badge(id);
    icon.alt = "";
    button.append(create("kbd", key), icon, create("span", category.label));
    button.addEventListener("click", () => void pick(id));
    buttons.push(button);
    const item = create("li");
    item.append(button);
    list.append(item);
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      window.tracker.closeQuick();
      return;
    }
    const id = categoryForKey(event.key);
    if (id) {
      event.preventDefault();
      void pick(id);
    }
  });
  window.tracker.onQuickOpen((state) => {
    readAt = state.readAt;
    busy = false;
    showState();
  });
  readAt = (await window.tracker.quickState()).readAt;
  showState();
}

void start();
