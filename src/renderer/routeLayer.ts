import L from "leaflet";
import type { Guide } from "../core/guide";
import { toLatLng } from "./mapDrawing";

/** Desenha o caminho e a bandeira do destino. */
export class RouteLayer {
  private readonly layer = L.layerGroup();

  constructor(map: L.Map) {
    this.layer.addTo(map);
  }

  show(guide: Guide | null): void {
    this.layer.clearLayers();
    if (!guide) return;
    const line = guide.points.map(toLatLng);
    const common = { interactive: false, lineJoin: "round" } as const;
    // Uma linha escura por baixo deixa o caminho visível em qualquer fundo.
    L.polyline(line, { ...common, color: "#10151a", weight: 8, opacity: 0.7 }).addTo(this.layer);
    L.polyline(line, { ...common, color: "#ff4fd8", weight: 4, className: "route-line" }).addTo(
      this.layer,
    );
    const icon = L.divIcon({
      className: "route-flag",
      iconSize: [26, 32],
      iconAnchor: [6, 30],
      html: `<svg width="26" height="32" stroke="#10151a" stroke-width="2"><path d="M6 30V3" stroke-width="4"/><path d="M6 3H24L19 9L24 15H6Z" fill="#ff4fd8"/></svg>`,
    });
    L.marker(toLatLng(guide.point), { icon, interactive: false, zIndexOffset: 15000 }).addTo(
      this.layer,
    );
  }
}
