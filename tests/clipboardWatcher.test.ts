import { describe, expect, it, vi } from "vitest";
import { ClipboardWatcher } from "../src/core/clipboardWatcher";

function setup() {
  let text = "";
  const onPosition = vi.fn();
  const watcher = new ClipboardWatcher(async () => text, onPosition);
  return {
    onPosition,
    watcher,
    async copy(next: string) {
      text = next;
      await watcher.check();
    },
  };
}

const A = "-123,456.789, 123,456.789, 12,345.6";
const B = "-100,000.000, 100,000.000, 12,345.6";

describe("leitura da cópia", () => {
  it("avisa uma vez por coordenada", async () => {
    const { copy, onPosition, watcher } = setup();
    await copy(A);
    await watcher.check();
    expect(onPosition).toHaveBeenCalledTimes(1);
    await copy(B);
    expect(onPosition).toHaveBeenCalledTimes(2);
  });

  it("ignora e não guarda outros textos", async () => {
    const { copy, onPosition, watcher } = setup();
    await copy("minha senha secreta");
    expect(onPosition).not.toHaveBeenCalled();
    expect(JSON.stringify(watcher)).not.toContain("secreta");
  });

  it("avisa de novo se a mesma coordenada voltar depois de outro texto", async () => {
    const { copy, onPosition } = setup();
    await copy(A);
    await copy("outro texto");
    await copy(A);
    expect(onPosition).toHaveBeenCalledTimes(2);
  });

  it("lembra o estilo para ler um texto ambíguo", async () => {
    const { copy, onPosition } = setup();
    await copy("-123.456,789, 123.456,789, 12.345,6");
    await copy("-123,456, 234,567, 12,345");
    expect(onPosition).toHaveBeenLastCalledWith({ x: -123.456, y: 234.567, z: 12.345 });
  });

  it("não começa outra leitura antes de acabar a anterior", async () => {
    let finish = (_text: string) => {};
    const readText = vi.fn(() => new Promise<string>((resolve) => (finish = resolve)));
    const watcher = new ClipboardWatcher(readText, vi.fn());
    const first = watcher.check();
    await watcher.check();
    expect(readText).toHaveBeenCalledTimes(1);
    finish("");
    await first;
  });

  it("continua funcionando depois de uma falha", async () => {
    const onPosition = vi.fn();
    const readText = vi.fn(async () => A).mockRejectedValueOnce(new Error("ocupada"));
    const watcher = new ClipboardWatcher(readText, onPosition);
    await watcher.check();
    expect(onPosition).not.toHaveBeenCalled();
    await watcher.check();
    expect(onPosition).toHaveBeenCalledTimes(1);
  });
});
