const NAMES = [
  { arrow: "↑", name: "norte" },
  { arrow: "↗", name: "nordeste" },
  { arrow: "→", name: "leste" },
  { arrow: "↘", name: "sudeste" },
  { arrow: "↓", name: "sul" },
  { arrow: "↙", name: "sudoeste" },
  { arrow: "←", name: "oeste" },
  { arrow: "↖", name: "noroeste" },
] as const;

/** Nome e seta da direção. 0 é norte e 90 é leste. */
export function directionOf(degrees: number): { arrow: string; name: string } {
  const turn = ((degrees % 360) + 360) % 360;
  return NAMES[Math.round(turn / 45) % NAMES.length]!;
}
