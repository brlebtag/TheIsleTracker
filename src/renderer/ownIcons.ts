/** Desenhos feitos para este app: silhuetas brancas, que o app pinta com a cor de cada tipo. */

const svg = (body: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" fill="#fff" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`,
  )}`;

/** Traço sem preenchimento, para pernas, chifres e galhadas. */
const line = (d: string, width: number) => `<path d="${d}" fill="none" stroke-width="${width}"/>`;

/** Repete o desenho espelhado, para bichos vistos de cima. */
const mirrored = (body: string) => `${body}<g transform="translate(100 0) scale(-1 1)">${body}</g>`;

export const OWN_ICONS: Record<string, string> = {
  boar: svg(
    `<ellipse cx="56" cy="50" rx="30" ry="19" stroke="none"/>` +
      `<path d="M32 38L8 50L10 62L34 66Z" stroke-width="2"/>` +
      `<path d="M31 37L35 22L42 38Z" stroke-width="2"/>` +
      `<path d="M38 32L46 26L52 32L60 27L66 33L74 29L80 36" fill="none" stroke-width="4"/>` +
      line("M37 64V84M49 66V84M66 66V84M78 62V82", 7) +
      line("M86 46C94 44 94 36 88 38", 3) +
      line("M14 60C14 52 20 50 22 54", 3.5),
  ),
  deer: svg(
    `<ellipse cx="58" cy="52" rx="26" ry="13" stroke="none"/>` +
      `<path d="M36 50L27 26L36 23L46 46Z" stroke-width="2"/>` +
      `<path d="M27 22L10 30L12 35L33 31Z" stroke-width="2"/>` +
      `<path d="M34 23L42 14L40 27Z" stroke-width="2"/>` +
      line("M29 22L23 6M25 13L16 9M32 21L39 5M36 12L45 10", 3.5) +
      line("M41 60L39 90M49 62V90M70 62L72 90M78 58L82 90", 5) +
      `<path d="M83 44L90 40L86 50Z" stroke-width="2"/>`,
  ),
  goat: svg(
    `<ellipse cx="58" cy="54" rx="24" ry="14" stroke="none"/>` +
      `<path d="M38 50L29 31L14 34L16 43L29 41L38 60Z" stroke-width="2"/>` +
      `<path d="M17 42L20 56L25 42Z" stroke-width="2"/>` +
      line("M29 31C31 15 46 12 50 26", 5) +
      line("M42 62V90M50 64V90M68 64V90M76 62V90", 5) +
      line("M81 46L89 37", 4),
  ),
  rabbit: svg(
    `<ellipse cx="60" cy="66" rx="26" ry="20" stroke="none"/>` +
      `<circle cx="34" cy="44" r="14" stroke="none"/>` +
      `<ellipse cx="34" cy="17" rx="6" ry="17" transform="rotate(-8 34 17)" stroke="none"/>` +
      `<ellipse cx="46" cy="19" rx="6" ry="17" transform="rotate(24 46 19)" stroke="none"/>` +
      `<circle cx="88" cy="62" r="7" stroke="none"/>` +
      `<ellipse cx="38" cy="84" rx="9" ry="5" stroke="none"/>` +
      `<ellipse cx="64" cy="86" rx="18" ry="5" stroke="none"/>`,
  ),
  chicken: svg(
    `<ellipse cx="56" cy="58" rx="26" ry="19" stroke="none"/>` +
      `<path d="M72 50L92 24L90 58Z" stroke-width="2"/>` +
      `<path d="M26 38L46 48L40 62L24 46Z" stroke-width="2"/>` +
      `<circle cx="31" cy="33" r="11" stroke="none"/>` +
      `<path d="M21 30L10 36L21 39Z" stroke-width="2"/>` +
      `<circle cx="27" cy="21" r="4" stroke="none"/><circle cx="34" cy="20" r="4.5" stroke="none"/>` +
      `<ellipse cx="24" cy="46" rx="3" ry="5" stroke="none"/>` +
      line("M50 74L48 92M62 74L64 92M42 92H54M58 92H70", 4),
  ),
  turtle: svg(
    `<path fill-rule="evenodd" stroke="none" d="M26 52A24 30 0 1 0 74 52A24 30 0 1 0 26 52ZM50 38L62 45V59L50 66L38 59V45Z"/>` +
      `<ellipse cx="50" cy="15" rx="8" ry="10" stroke="none"/>` +
      mirrored(
        `<ellipse cx="25" cy="32" rx="10" ry="6" transform="rotate(-35 25 32)" stroke="none"/>` +
          `<ellipse cx="25" cy="74" rx="10" ry="6" transform="rotate(35 25 74)" stroke="none"/>`,
      ) +
      `<path d="M46 80L50 93L54 80Z" stroke-width="2"/>`,
  ),
  frog: svg(
    `<ellipse cx="50" cy="58" rx="19" ry="23" stroke="none"/>` +
      `<ellipse cx="50" cy="34" rx="18" ry="12" stroke="none"/>` +
      `<circle cx="39" cy="25" r="7" stroke="none"/><circle cx="61" cy="25" r="7" stroke="none"/>` +
      mirrored(line("M36 70L16 72L24 88L12 93", 6) + line("M36 46L22 42L14 32", 5)),
  ),
  crab: svg(
    `<ellipse cx="50" cy="60" rx="24" ry="16" stroke="none"/>` +
      mirrored(
        line("M34 52L24 38", 5) +
          `<path d="M24 40C10 38 8 18 18 13L23 25L29 15C36 22 34 38 24 40Z" stroke-width="2"/>` +
          line("M28 58L12 60L6 68M28 64L14 72L10 82M32 70L22 80L20 90", 4) +
          line("M44 46L42 36", 3) +
          `<circle cx="42" cy="34" r="4" stroke="none"/>`,
      ),
  ),
  teno: svg(
    `<ellipse cx="50" cy="50" rx="24" ry="14" stroke="none"/>` +
      `<path d="M70 44Q90 40 98 58Q86 52 70 58Z" stroke-width="2"/>` +
      `<path d="M30 46Q22 35 14 35L4 39L7 46L16 46Q22 50 30 58Z" stroke-width="2"/>` +
      line("M60 58L63 88M52 60L49 88", 8) +
      line("M36 56L31 76", 5),
  ),
  "other-animal": svg(
    `<ellipse cx="50" cy="66" rx="21" ry="17" stroke="none"/>` +
      `<ellipse cx="26" cy="42" rx="8" ry="10" stroke="none"/>` +
      `<ellipse cx="41" cy="27" rx="8" ry="10" stroke="none"/>` +
      `<ellipse cx="59" cy="27" rx="8" ry="10" stroke="none"/>` +
      `<ellipse cx="74" cy="42" rx="8" ry="10" stroke="none"/>`,
  ),
  water: svg(
    `<path fill-rule="evenodd" stroke="none" d="M50 6C50 6 18 46 18 64A32 32 0 0 0 82 64C82 46 50 6 50 6ZM34 62C32 72 38 80 46 82C40 76 38 70 40 62Z"/>`,
  ),
  mud: svg(
    `<path stroke="none" d="M8 72C8 58 28 58 34 62C42 52 64 52 68 60C78 55 94 62 90 74C88 84 70 86 50 84C30 88 8 86 8 72Z"/>` +
      `<circle cx="34" cy="40" r="7" fill="none" stroke-width="4"/>` +
      `<circle cx="54" cy="28" r="9" fill="none" stroke-width="4"/>` +
      `<circle cx="70" cy="44" r="5" fill="none" stroke-width="4"/>`,
  ),
  salt: svg(
    `<path fill-rule="evenodd" stroke="none" d="M16 50L50 32L84 50L84 74L50 92L16 74ZM50 58L22 47V52L50 66L78 52V47Z"/>` +
      `<path stroke="none" d="M50 6L56 20L50 26L44 20Z"/>` +
      `<path stroke="none" d="M22 18L26 26L22 30L18 26Z"/>` +
      `<path stroke="none" d="M78 16L82 24L78 28L74 24Z"/>`,
  ),
  fish: svg(`<path d="M4 50C18 26 48 22 70 44L94 26V74L70 56C48 78 18 74 4 50Z"/><circle cx="26" cy="46" r="5" fill="#000"/>`),
  plant: svg(`<path d="M14 88C10 40 40 10 90 10C92 62 64 90 30 80L22 94Z"/>`),
  danger: svg(`<path fill-rule="evenodd" d="M50 8L96 90H4ZM45 36V64H55V36ZM45 70V80H55V70Z"/>`),
  spawn: svg(`<path d="M50 6C72 6 86 42 86 62C86 82 70 94 50 94C30 94 14 82 14 62C14 42 28 6 50 6Z"/>`),
  structure: svg(
    `<path fill-rule="evenodd" stroke="none" d="M12 90V44L50 18L88 44V90ZM42 90V66H58V90ZM22 52H34V62H22ZM66 52H78V62H66Z"/>`,
  ),
};
