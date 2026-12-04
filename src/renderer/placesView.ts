import type L from "leaflet";
import type { WorldPosition } from "../core/coordParser";
import type { MapData } from "../core/mapData";
import { CATEGORIES, findCategory, type Place } from "../core/places";
import type { MapPoint } from "../core/projection";
import { create, element, formatDistance } from "./dom";
import { badge, loadIcons } from "./icons";
import { MapLayers, placeLabel } from "./mapLayers";

const HIDDEN_KEY = "filtros-desligados";
const PAINT_KEY = "pintar-agua";
/** Começam desligados para o mapa não abrir cheio demais. */
const HIDDEN_BY_DEFAULT = ["mass-migration", "patrol", "old-migration", "old-sanctuary"];

function readHidden(): Set<string> {
  try {
    const text = localStorage.getItem(HIDDEN_KEY);
    const saved: unknown = text === null ? HIDDEN_BY_DEFAULT : JSON.parse(text);
    if (Array.isArray(saved)) return new Set(saved.filter((id) => typeof id === "string"));
  } catch {
    // Filtro salvo com defeito: usa o padrão.
  }
  return new Set(HIDDEN_BY_DEFAULT);
}

/** O painel: filtros, formulário e lista dos lugares mais perto. */
export class PlacesView {
  private places: Place[] = [];
  private position: WorldPosition | null = null;
  private point: MapPoint | null = null;
  private readonly hidden = readHidden();
  private readonly layers: MapLayers;
  private readonly counts = new Map<string, HTMLElement>();
  private readonly filterIcons = new Map<string, HTMLImageElement>();

  private readonly paint = element<HTMLInputElement>("paint");
  private readonly form = element<HTMLFormElement>("place-form");
  private readonly category = element<HTMLSelectElement>("place-category");
  private readonly name = element<HTMLInputElement>("place-name");
  private readonly radius = element<HTMLInputElement>("place-radius");
  private readonly message = element("place-message");

  constructor(
    map: L.Map,
    private readonly onGo: (label: string, point: MapPoint) => void,
  ) {
    this.layers = new MapLayers(map, {
      interactive: true,
      onRemove: (id) => void this.remove(id),
      onGo,
    });
    this.buildFilters();
    this.buildForm();
    this.paint.checked = localStorage.getItem(PAINT_KEY) === "sim";
    this.paint.addEventListener("change", () => {
      localStorage.setItem(PAINT_KEY, this.paint.checked ? "sim" : "não");
      this.applyFilters();
    });
    this.applyFilters();
    window.tracker.onPlaces((list) => {
      this.places = list;
      this.layers.setPlaces(list);
      this.refreshPanel();
    });
  }

  async load(): Promise<void> {
    await this.showIcons();
    try {
      this.places = await window.tracker.loadPlaces();
    } catch {
      this.message.textContent = "Não consegui ler seus lugares salvos.";
      return;
    }
    this.layers.setPlaces(this.places);
    this.refreshPanel();
    this.updateFormState();
  }

  async setMap(data: MapData): Promise<void> {
    element("paint-row").hidden = false;
    this.layers.setMap(data);
    this.refreshPanel();
  }

  setPosition(position: WorldPosition, point: MapPoint): void {
    this.position = position;
    this.point = point;
    this.updateFormState();
    this.redrawNearest();
  }

  private async showIcons(): Promise<void> {
    await loadIcons();
    for (const [id, image] of this.filterIcons) image.src = badge(id);
  }

  private applyFilters(): void {
    const filters = { hidden: [...this.hidden], paint: this.paint.checked };
    this.layers.setFilters(filters);
    window.tracker.shareFilters(filters);
    this.refreshPanel();
  }

  private refreshPanel(): void {
    for (const [id, count] of this.counts) count.textContent = String(this.layers.count(id));
    this.redrawNearest();
  }

  private buildFilters(): void {
    const root = element("filters");
    for (const group of new Set(CATEGORIES.map((category) => category.group))) {
      const box = create("details");
      box.open = true;
      box.append(create("summary", group));
      for (const category of CATEGORIES.filter((item) => item.group === group)) {
        const label = create("label", "", "filter");
        const input = create("input");
        input.type = "checkbox";
        input.checked = !this.hidden.has(category.id);
        input.dataset.category = category.id;
        input.addEventListener("change", () => this.toggle(category.id, input.checked));
        const dot = category.zone ? create("span", "", "dot") : create("img", "", "filter-icon");
        if (dot instanceof HTMLImageElement) {
          dot.alt = "";
          dot.src = badge(category.id);
          this.filterIcons.set(category.id, dot);
        } else {
          dot.style.background = category.color;
        }
        const count = create("span", "0", "count");
        this.counts.set(category.id, count);
        label.append(input, dot, create("span", category.label), count);
        box.append(label);
      }
      root.append(box);
    }
  }

  private buildForm(): void {
    for (const category of CATEGORIES) {
      if (!category.markable) continue;
      const option = create("option", category.label);
      option.value = category.id;
      this.category.append(option);
    }
    this.category.value = "boar";
    this.category.addEventListener("change", () => this.updateFormState());
    this.form.addEventListener("submit", (event) => {
      event.preventDefault();
      void this.addHere();
    });
    this.updateFormState();
  }

  private updateFormState(): void {
    const isZone = findCategory(this.category.value)?.zone ?? false;
    element("radius-row").hidden = !isZone;
    // Desligado, um raio errado não trava o botão quando o campo está escondido.
    this.radius.disabled = !isZone;
    element<HTMLButtonElement>("place-add").disabled = this.position === null;
  }

  private toggle(id: string, visible: boolean): void {
    if (visible) this.hidden.delete(id);
    else this.hidden.add(id);
    localStorage.setItem(HIDDEN_KEY, JSON.stringify([...this.hidden]));
    this.applyFilters();
  }

  private async addHere(): Promise<void> {
    const category = findCategory(this.category.value);
    if (!this.position || !category) return;
    const place: Place = {
      id: crypto.randomUUID(),
      category: category.id,
      name: this.name.value.trim(),
      x: this.position.x,
      y: this.position.y,
      ...(category.zone ? { radiusMeters: Number(this.radius.value) } : {}),
    };
    if (await this.replace([...this.places, place])) {
      this.name.value = "";
      this.message.textContent = `${placeLabel(place)}: lugar salvo.`;
    }
  }

  private async remove(id: string): Promise<void> {
    if (await this.replace(this.places.filter((place) => place.id !== id))) {
      this.message.textContent = "Lugar apagado.";
    }
  }

  /** Só muda o mapa depois que o arquivo foi salvo. */
  private async replace(next: Place[]): Promise<boolean> {
    try {
      await window.tracker.savePlaces(next);
    } catch {
      this.message.textContent = "Não consegui salvar. Nada mudou.";
      return false;
    }
    this.places = next;
    this.layers.setPlaces(next);
    this.refreshPanel();
    return true;
  }

  private redrawNearest(): void {
    const list = element("nearest");
    list.replaceChildren();
    const nearest = this.point ? this.layers.nearest(this.point) : [];
    element("nearest-box").hidden = nearest.length === 0;
    for (const { label, meters, point } of nearest) {
      const row = create("li");
      const button = create("button", "", "near");
      button.type = "button";
      button.title = "Ir para cá";
      button.disabled = meters === 0;
      button.addEventListener("click", () => this.onGo(label, point));
      button.append(
        create("span", label),
        create("span", meters === 0 ? "aqui" : formatDistance(meters), "meters"),
      );
      row.append(button);
      list.append(row);
    }
  }
}
