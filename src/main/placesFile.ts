import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { isPlaceList, type Place } from "../core/places";

/** Guarda em um arquivo do PC os lugares que você marcou. */
export class PlacesFile {
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly file: string) {}

  async load(): Promise<Place[]> {
    let text: string;
    try {
      text = await readFile(this.file, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
    try {
      const value: unknown = JSON.parse(text);
      if (isPlaceList(value)) return value;
    } catch {
      // Cai no mesmo caminho do arquivo com conteúdo errado.
    }
    // Não apaga: guarda o arquivo com defeito ao lado, para dar para recuperar.
    await rename(this.file, `${this.file}.defeito-${Date.now()}`);
    return [];
  }

  /** Salva um pedido por vez. O arquivo antigo só some quando o novo está completo. */
  save(places: unknown): Promise<void> {
    if (!isPlaceList(places)) return Promise.reject(new Error("Lista de lugares inválida"));
    const text = JSON.stringify(places, null, 2);
    const next = this.queue.then(async () => {
      await mkdir(path.dirname(this.file), { recursive: true });
      await writeFile(`${this.file}.novo`, text, "utf8");
      await rename(`${this.file}.novo`, this.file);
    });
    this.queue = next.catch(() => {});
    return next;
  }
}
