import { MAX_TEXT_LENGTH, parseCoordinate, type DecimalStyle, type WorldPosition } from "./coordParser";

/**
 * Olha o texto copiado e avisa quando aparece uma coordenada nova.
 * Guarda só a última coordenada lida. Qualquer outro texto é esquecido na hora.
 */
export class ClipboardWatcher {
  private lastCoordinateText: string | null = null;
  private lastStyle: DecimalStyle | null = null;
  private busy = false;

  constructor(
    private readonly readText: () => Promise<string>,
    private readonly onPosition: (position: WorldPosition) => void,
  ) {}

  /** Se a leitura anterior ainda não acabou, não faz nada. */
  async check(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      this.handle(await this.readText());
    } catch {
      // Outro programa pode estar usando a área de cópia. Tenta na próxima vez.
    } finally {
      this.busy = false;
    }
  }

  private handle(text: string): void {
    if (text === this.lastCoordinateText) return;
    this.lastCoordinateText = null;
    if (text.length > MAX_TEXT_LENGTH) return;

    const parsed = parseCoordinate(text, this.lastStyle);
    if (!parsed) return;
    this.lastCoordinateText = text;
    this.lastStyle = parsed.style ?? this.lastStyle;
    this.onPosition(parsed.position);
  }
}
