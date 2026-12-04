import { expect, it } from "vitest";
import { ageText } from "../src/core/age";

it.each([
  [-500, "agora"],
  [9_999, "agora"],
  [10_000, "há 10 s"],
  [59_000, "há 50 s"],
  [60_000, "há 1 min"],
  [3_599_000, "há 59 min"],
  [7_200_000, "há 2 h"],
])("%i ms vira %s", (milliseconds, text) => {
  expect(ageText(milliseconds)).toBe(text);
});
