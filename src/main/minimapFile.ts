import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_MINIMAP, readMinimapSettings, type MinimapSettings } from "../core/minimapSettings";

/** Guarda os ajustes do minimapa. Se o arquivo tiver defeito, usa o padrão. */
export class MinimapFile {
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly file: string) {}

  async load(): Promise<MinimapSettings> {
    try {
      return readMinimapSettings(JSON.parse(await readFile(this.file, "utf8")));
    } catch {
      return { ...DEFAULT_MINIMAP };
    }
  }

  save(settings: MinimapSettings): Promise<void> {
    const text = JSON.stringify(settings, null, 2);
    const next = this.queue.then(async () => {
      await mkdir(path.dirname(this.file), { recursive: true });
      await writeFile(`${this.file}.novo`, text, "utf8");
      await rename(`${this.file}.novo`, this.file);
    });
    // Se não der para salvar, o minimapa continua funcionando.
    this.queue = next.catch(() => {});
    return this.queue;
  }
}
