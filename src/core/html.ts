/** Next.js pages expose the data used to render the page in this script. */
export const nextDataOf = (html: string): unknown => {
  const match = /<script\b[^>]*\bid="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!match) return null;
  try {
    return JSON.parse(match[1]!) as unknown;
  } catch {
    return match[1];
  }
};

/** Named entities shops actually send in product names; anything else numeric is handled below. */
const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  laquo: "«",
  raquo: "»",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  deg: "°",
  micro: "µ",
  plusmn: "±",
  times: "×",
  reg: "®",
  trade: "™",
  copy: "©",
  ouml: "ö",
  Ouml: "Ö",
  uuml: "ü",
  Uuml: "Ü",
  ccedil: "ç",
  Ccedil: "Ç",
  scedil: "ş",
  Scedil: "Ş",
  gbreve: "ğ",
  Gbreve: "Ğ",
  inodot: "ı",
  Idot: "İ",
  acirc: "â",
  Acirc: "Â",
  icirc: "î",
  ucirc: "û",
  ohm: "Ω",
  Omega: "Ω",
  mu: "μ",
};

/**
 * Decodes the HTML character references in a text field, as WordPress sends
 * product names ("Arduino Nano &#8211; USB", "T&#038;R"). Unknown names are
 * left as they are.
 */
export const decodeEntities = (text: string): string =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (match, ref: string) => {
    if (ref[0] === "#") {
      const code = ref[1] === "x" || ref[1] === "X" ? Number.parseInt(ref.slice(2), 16) : Number.parseInt(ref.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return NAMED[ref] ?? NAMED[ref.toLowerCase()] ?? match;
  });
