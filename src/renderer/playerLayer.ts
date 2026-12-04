import L from "leaflet";
import type { MapPoint } from "../core/projection";
import { Trail } from "../core/trail";
import { playerIcon, toLatLng } from "./mapDrawing";

/** Você no mapa: a seta e o caminho. */
export class PlayerLayer {
  private readonly trail = new Trail();
  private readonly line: L.Polyline;
  private marker: L.Marker | null = null;

  constructor(private readonly map: L.Map) {
    this.line = L.polyline([], { color: "#ffb347", weight: 3, opacity: 0.7, interactive: false });
    this.line.addTo(map);
  }

  get placed(): boolean {
    return this.marker !== null;
  }

  show(point: MapPoint): void {
    this.trail.add(point);
    this.redraw();
    // A seta não recebe cliques, para não cobrir um lugar marcado embaixo dela.
    this.marker ??= L.marker(toLatLng(point), { interactive: false, zIndexOffset: 20000 }).addTo(
      this.map,
    );
    this.marker.setLatLng(toLatLng(point)).setIcon(playerIcon(this.trail.headingDegrees));
  }

  clearTrail(): void {
    this.trail.clear();
    this.redraw();
    this.marker?.setIcon(playerIcon(null));
  }

  private redraw(): void {
    this.line.setLatLngs(this.trail.points.map(toLatLng));
  }
}
