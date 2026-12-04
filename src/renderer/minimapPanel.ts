import type { MinimapState } from "../core/api";
import { ZOOM_STEP, type MinimapSettings } from "../core/minimapSettings";
import { create, element } from "./dom";

/** A parte do painel que ajusta o minimapa. */
export async function startMinimapPanel(): Promise<void> {
  const withApp = element<HTMLInputElement>("mini-with-app");
  const size = element<HTMLInputElement>("mini-size");
  const opacity = element<HTMLInputElement>("mini-opacity");
  const shape = element<HTMLSelectElement>("mini-shape");
  const screens = element("mini-screens");
  const move = element("mini-move");
  const message = element("shortcut-message");
  let state: MinimapState = await window.tracker.minimapState();

  const show = (next: MinimapState) => {
    state = next;
    withApp.checked = next.settings.withApp;
    size.value = String(next.settings.size);
    opacity.value = String(next.settings.opacity);
    shape.value = next.settings.round ? "round" : "square";
    element("mini-screen-row").hidden = next.screens.length < 2;
    screens.replaceChildren(
      ...next.screens.map(({ id, label }) => {
        const button = create("button", label);
        button.type = "button";
        button.dataset.screen = String(id);
        button.setAttribute("aria-pressed", String(id === next.screen));
        button.addEventListener("click", () => change({ screen: id }));
        return button;
      }),
    );
    move.textContent = next.moving ? "Pronto" : "Mudar de lugar";
    message.hidden = next.busyShortcuts.length === 0;
    const keys = next.busyShortcuts.map((item) => item.replace("Control", "Ctrl")).join(", ");
    message.textContent = `Outro programa já usa: ${keys}.`;
  };
  const change = (next: Partial<MinimapSettings>) => window.tracker.changeMinimap(next);
  const zoom = (step: number) => change({ zoom: state.settings.zoom + step });

  withApp.addEventListener("change", () => change({ withApp: withApp.checked }));
  size.addEventListener("input", () => change({ size: Number(size.value) }));
  opacity.addEventListener("input", () => change({ opacity: Number(opacity.value) }));
  shape.addEventListener("change", () => change({ round: shape.value === "round" }));
  element("mini-in").addEventListener("click", () => zoom(ZOOM_STEP));
  element("mini-out").addEventListener("click", () => zoom(-ZOOM_STEP));
  move.addEventListener("click", () => window.tracker.moveMinimap(!state.moving));

  window.tracker.onMinimap(show);
  show(state);
}
