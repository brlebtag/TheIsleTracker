import { describe, expect, it } from "vitest";
import { findCategory } from "../src/core/places";
import { categoryForKey, isQuickCategory, QUICK_KEYS } from "../src/core/quickMark";

describe("marcação rápida", () => {
  it("cada tecla e cada tipo aparecem uma vez só", () => {
    expect(new Set(QUICK_KEYS.map(([key]) => key)).size).toBe(QUICK_KEYS.length);
    expect(new Set(QUICK_KEYS.map(([, id]) => id)).size).toBe(QUICK_KEYS.length);
  });

  it("só usa tipos que dá para marcar e que não são zonas", () => {
    for (const [, id] of QUICK_KEYS) {
      const category = findCategory(id);
      expect(category?.markable).toBe(true);
      expect(category?.zone).toBe(false);
    }
  });

  it("acha o tipo pela tecla, com maiúscula ou minúscula", () => {
    expect(categoryForKey("j")).toBe("boar");
    expect(categoryForKey("J")).toBe("boar");
    expect(categoryForKey("A")).toBe("water");
    expect(categoryForKey("1")).toBeUndefined();
  });

  it("recusa tipos de fora da lista", () => {
    expect(isQuickCategory("boar")).toBe(true);
    expect(isQuickCategory("migration")).toBe(false);
    expect(isQuickCategory(42)).toBe(false);
  });
});
