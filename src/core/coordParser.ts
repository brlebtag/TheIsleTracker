/** Posição no mundo do jogo, nos números que o jogo mostra. */
export interface WorldPosition {
  x: number;
  y: number;
  z: number;
}

/** "dot": 1,234.5 (inglês). "comma": 1.234,5 (português). */
export type DecimalStyle = "dot" | "comma";

export interface ParsedCoordinate {
  position: WorldPosition;
  /** null quando o texto não deixa claro qual sinal é o decimal. */
  style: DecimalStyle | null;
}

/** Textos maiores que isto nunca são coordenadas. */
export const MAX_TEXT_LENGTH = 200;

/** Nenhum ponto do mapa passa deste valor. Corrige leituras absurdas. */
const MAX_ABSOLUTE_VALUE = 2_000_000;

const NUMBER = String.raw`[-−]?\d+(?:[.,]\d+)*`;

/** Três números separados por vírgula ou ponto e vírgula, seguidos de espaço. */
const SPACED = new RegExp(`^(${NUMBER})[,;]\\s+(${NUMBER})[,;]\\s+(${NUMBER})$`);

/** Formato antigo: Lat: 1 Long: 2 Alt: 3. */
const LABELED = new RegExp(
  `^Lat:\\s*(${NUMBER})[,;]?\\s+Long:\\s*(${NUMBER})[,;]?\\s+Alt:\\s*(${NUMBER})$`,
  "i",
);

/** Sem espaços. Só dá para separar quando cada número tem a parte decimal. */
const DOT_NUMBER = String.raw`[-−]?\d{1,3}(?:,\d{3})*\.\d+`;
const COMMA_NUMBER = String.raw`[-−]?\d{1,3}(?:\.\d{3})*,\d+`;
const TIGHT_DOT = new RegExp(`^(${DOT_NUMBER}),(${DOT_NUMBER}),(${DOT_NUMBER})$`);
const TIGHT_COMMA = new RegExp(`^(${COMMA_NUMBER})[,;](${COMMA_NUMBER})[,;](${COMMA_NUMBER})$`);

/** Estilo que um número sozinho prova, ou null se ele servir para os dois. */
function styleOf(token: string): DecimalStyle | null {
  const dots = token.split(".").length - 1;
  const commas = token.split(",").length - 1;
  if (dots > 0 && commas > 0) {
    return token.lastIndexOf(".") > token.lastIndexOf(",") ? "dot" : "comma";
  }
  if (dots > 1) return "comma";
  if (commas > 1) return "dot";
  if (dots + commas === 0) return null;

  const separator = dots === 1 ? "." : ",";
  const [whole = "", tail = ""] = token.replace(/^[-−]/, "").split(separator);
  const couldBeThousands = tail.length === 3 && whole.length <= 3 && !/^0/.test(whole);
  if (couldBeThousands) return null;
  return separator === "." ? "dot" : "comma";
}

function toNumber(token: string, style: DecimalStyle): number | null {
  const thousands = style === "dot" ? "," : ".";
  const decimal = style === "dot" ? "." : ",";
  const unsigned = token.replace(/^[-−]/, "");
  const parts = unsigned.split(decimal);
  if (parts.length > 2) return null;
  const [whole = "", fraction] = parts;
  if (fraction?.includes(thousands)) return null;
  if (whole.includes(thousands) && !new RegExp(`^\\d{1,3}(\\${thousands}\\d{3})+$`).test(whole)) {
    return null;
  }
  const value = Number(whole.replaceAll(thousands, "") + (fraction ? `.${fraction}` : ""));
  if (!Number.isFinite(value)) return null;
  return /^[-−]/.test(token) && value !== 0 ? -value : value;
}

function readTokens(tokens: string[], style: DecimalStyle): WorldPosition | null {
  const values = tokens.map((token) => toNumber(token, style));
  const [x, y, z] = values;
  if (x == null || y == null || z == null) return null;
  if ([x, y, z].some((value) => Math.abs(value) > MAX_ABSOLUTE_VALUE)) return null;
  if (x === 0 && y === 0 && z === 0) return null;
  return { x, y, z };
}

/** Sem pista nenhuma, lê como milhar: um ponto real costuma ter milhares de unidades. */
function guessStyle(tokens: string[]): DecimalStyle {
  return tokens.some((token) => token.includes(",")) ? "dot" : "comma";
}

/**
 * Lê uma coordenada copiada do jogo. Devolve null se o texto não for uma.
 * `lastStyle` é o estilo já visto neste PC; ajuda quando o texto é ambíguo.
 */
export function parseCoordinate(
  text: string,
  lastStyle: DecimalStyle | null = null,
): ParsedCoordinate | null {
  if (text.length > MAX_TEXT_LENGTH) return null;
  const clean = text
    .trim()
    .replace(/^\((.*)\)$/, "$1")
    .trim();
  const match =
    SPACED.exec(clean) ?? LABELED.exec(clean) ?? TIGHT_DOT.exec(clean) ?? TIGHT_COMMA.exec(clean);
  if (!match) return null;

  const tokens = match.slice(1, 4);
  // "1, 2, 3" é uma lista qualquer: X ou Y precisa ter milhar ou decimal.
  if (!tokens.slice(0, 2).some((token) => /[.,]/.test(token))) return null;

  const found = new Set(tokens.map(styleOf).filter((style) => style !== null));
  if (found.size > 1) return null;
  const [style = null] = found;

  const position = readTokens(tokens, style ?? lastStyle ?? guessStyle(tokens));
  return position ? { position, style } : null;
}
