import { describe, expect, it } from "vitest";
import { DEFAULT_MINIMAP, minimapPlace, readMinimapSettings } from "../src/core/minimapSettings";

describe("ajustes do minimapa", () => {
  it.each([["nada", null], ["texto", "oi"], ["vazio", {}], ["tipos errados", { size: "grande", round: 1 }]])(
    "usa o padrão: %s",
    (_name, value) => {
      expect(readMinimapSettings(value)).toEqual(DEFAULT_MINIMAP);
    },
  );

  it("segura os números dentro dos limites", () => {
    const wild = readMinimapSettings({ size: 9999, opacity: -3, zoom: 50 });
    expect(wild).toMatchObject({ size: 520, opacity: 0.2, zoom: 1 });
    expect(readMinimapSettings({ opacity: Number.NaN }).opacity).toBe(DEFAULT_MINIMAP.opacity);
  });

  it("muda só o que foi pedido", () => {
    const base = { ...DEFAULT_MINIMAP, x: 10, y: 20, size: 300 };
    expect(readMinimapSettings({ opacity: 0.5 }, base)).toEqual({ ...base, opacity: 0.5 });
  });

  it("esquece o lugar antigo ao trocar de tela", () => {
    const base = { ...DEFAULT_MINIMAP, screen: 1, x: 10, y: 20 };
    expect(readMinimapSettings({ screen: 2 }, base)).toMatchObject({ screen: 2, x: null, y: null });
    expect(readMinimapSettings({ screen: 1 }, base)).toMatchObject({ screen: 1, x: 10, y: 20 });
    expect(readMinimapSettings({ screen: 2, x: 3, y: 4 }, base)).toMatchObject({ screen: 2, x: 3, y: 4 });
  });

  it("não aceita meia posição", () => {
    expect(readMinimapSettings({ x: 10 })).toMatchObject({ x: null, y: null });
  });
});

describe("lugar do minimapa", () => {
  const main = { x: 0, y: 0, width: 1707, height: 1067 };
  const second = { x: 1707, y: 0, width: 2560, height: 1440 };
  const box = { width: 260, height: 288 };
  const at = (x: number | null, y: number | null, screens = [main, second]) =>
    minimapPlace({ ...DEFAULT_MINIMAP, x, y }, box, screens, main);

  it("começa no canto de cima, à direita", () => {
    expect(at(null, null)).toEqual({ x: 1423, y: 24 });
  });

  it("respeita o lugar salvo, em qualquer tela", () => {
    expect(at(100, 200)).toEqual({ x: 100, y: 200 });
    expect(at(3000, 900)).toEqual({ x: 3000, y: 900 });
  });

  it("volta para a tela principal se o monitor sumiu", () => {
    expect(at(3000, 900, [main])).toEqual({ x: 1423, y: 24 });
  });

  it("vai para o canto da tela escolhida", () => {
    expect(minimapPlace(DEFAULT_MINIMAP, box, [main, second], second)).toEqual({ x: 3983, y: 24 });
  });

  it("volta se uma parte ficar para fora", () => {
    expect(at(-20, 100)).toEqual({ x: 1423, y: 24 });
  });
});
