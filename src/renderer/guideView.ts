import type L from "leaflet";
import { directionOf } from "../core/direction";
import { makeGuide, type Destination, type Guide } from "../core/guide";
import type { MapPoint } from "../core/projection";
import type { RouteGrid } from "../core/routeGrid";
import { element, formatDistance } from "./dom";
import { RouteLayer } from "./routeLayer";

/** O destino escolhido: calcula o caminho e mostra para onde ir. */
export class GuideView {
  private grid: RouteGrid | null = null;
  private position: MapPoint | null = null;
  private destination: Destination | null = null;
  private readonly route: RouteLayer;

  constructor(map: L.Map) {
    this.route = new RouteLayer(map);
    element("guide-cancel").addEventListener("click", () => this.cancel());
  }

  setGrid(grid: RouteGrid | null): void {
    this.grid = grid;
    this.refresh();
  }

  setPosition(point: MapPoint): void {
    this.position = point;
    this.refresh();
  }

  goTo(label: string, point: MapPoint): void {
    this.destination = { label, point };
    this.refresh();
  }

  private cancel(): void {
    this.destination = null;
    this.refresh();
  }

  private refresh(): void {
    const { destination, position } = this;
    element("guide-box").hidden = destination === null;
    if (!destination) {
      this.publish(null);
      return;
    }
    element("guide-name").textContent = destination.label;
    if (!position) {
      this.publish(null);
      element("guide-text").textContent = "Primeiro copie sua posição no jogo.";
      element("guide-cancel").textContent = "Cancelar caminho";
      return;
    }

    const guide = makeGuide(this.grid, position, destination);
    this.publish(guide);
    element("guide-text").textContent = describe(guide);
    element("guide-cancel").textContent = guide.arrived ? "Pronto" : "Cancelar caminho";
  }

  private publish(guide: Guide | null): void {
    this.route.show(guide);
    window.tracker.shareGuide(guide);
  }
}

function describe(guide: Guide): string {
  if (guide.arrived || guide.degrees === null) return "Você chegou!";
  const { arrow, name } = directionOf(guide.degrees);
  const swim = guide.swimMeters < 10 ? "" : ` Na água: ${formatDistance(guide.swimMeters)}.`;
  const rock = guide.rockMeters < 10 ? "" : ` Em pedra: ${formatDistance(guide.rockMeters)}.`;
  return `${arrow} Siga para ${name}. Faltam ${formatDistance(guide.meters)}.${swim}${rock}`;
}
