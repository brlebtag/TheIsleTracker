import { findCategory } from "./places";

/** Tecla de cada tipo na marcação rápida. Zonas ficam de fora, porque precisam de um raio. */
export const QUICK_KEYS: readonly (readonly [key: string, categoryId: string])[] = [
  ["j", "boar"], ["c", "deer"], ["b", "goat"], ["o", "rabbit"], ["g", "chicken"],
  ["t", "turtle"], ["r", "frog"], ["p", "fish"], ["k", "crab"], ["n", "teno"],
  ["x", "other-animal"], ["a", "water"], ["s", "salt"], ["l", "mud"], ["f", "plant"],
  ["d", "danger"], ["e", "structure"], ["i", "spawn"],
];

export function categoryForKey(key: string): string | undefined {
  return QUICK_KEYS.find(([k]) => k === key.toLowerCase())?.[1];
}

/** Só aceita tipos da lista acima. */
export function isQuickCategory(id: unknown): id is string {
  return typeof id === "string" && QUICK_KEYS.some(([, c]) => c === id) && !!findCategory(id);
}
