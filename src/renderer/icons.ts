import { findCategory } from "../core/places";

const SIZE = 64;
const DARK = "#10151a";

const svg = (body: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" fill="#fff">${body}</svg>`,
  )}`;

/** Desenhos feitos para este app. Valem quando o mapa pronto não traz outro. */
const OWN_ICONS: Record<string, string> = {
  fish: svg(`<path d="M4 50C18 26 48 22 70 44L94 26V74L70 56C48 78 18 74 4 50Z"/><circle cx="26" cy="46" r="5" fill="#000"/>`),
  plant: svg(`<path d="M14 88C10 40 40 10 90 10C92 62 64 90 30 80L22 94Z"/>`),
  danger: svg(`<path fill-rule="evenodd" d="M50 8L96 90H4ZM45 36V64H55V36ZM45 70V80H55V70Z"/>`),
  spawn: svg(`<path d="M50 6C72 6 86 42 86 62C86 82 70 94 50 94C30 94 14 82 14 62C14 42 28 6 50 6Z"/>`),
};

const images = new Map<string, HTMLImageElement>();
const badges = new Map<string, string>();

/** Espera o desenho abrir. Funciona também com a janela escondida. */
function open(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Desenho com defeito"));
    image.src = source;
  });
}

/** Abre os desenhos. Um desenho com defeito é ignorado, e o tipo fica só com a cor. */
export async function loadIcons(sources: Record<string, string>): Promise<void> {
  const all = Object.entries({ ...OWN_ICONS, ...sources });
  await Promise.all(
    all.map(async ([category, source]) => {
      try {
        images.set(category, await open(source));
      } catch {
        images.delete(category);
      }
    }),
  );
  badges.clear();
}

function context(size: number): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const found = canvas.getContext("2d");
  if (!found) throw new Error("Não consegui desenhar os ícones");
  return found;
}

/** Pinta o desenho branco com a cor do tipo. */
function tinted(image: HTMLImageElement, color: string, size: number): HTMLCanvasElement {
  const paint = context(size);
  const scale = size / Math.max(image.naturalWidth, image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  paint.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
  paint.globalCompositeOperation = "source-in";
  paint.fillStyle = color;
  paint.fillRect(0, 0, size, size);
  return paint.canvas;
}

/** Círculo escuro com a borda e o desenho na cor do tipo. Os seus têm borda branca. */
export function badge(categoryId: string, mine = false): string {
  const key = `${categoryId}/${mine}`;
  const ready = badges.get(key);
  if (ready) return ready;

  const color = findCategory(categoryId)?.color ?? "#ffffff";
  const image = images.get(categoryId);
  const paint = context(SIZE);
  const border = 6;
  paint.beginPath();
  paint.arc(SIZE / 2, SIZE / 2, (SIZE - border) / 2, 0, 2 * Math.PI);
  paint.fillStyle = image ? DARK : color;
  paint.fill();
  paint.lineWidth = border;
  paint.strokeStyle = mine ? "#ffffff" : image ? color : DARK;
  paint.stroke();
  if (image) {
    const size = 38;
    paint.drawImage(tinted(image, color, size), (SIZE - size) / 2, (SIZE - size) / 2);
  }
  const url = paint.canvas.toDataURL();
  badges.set(key, url);
  return url;
}
