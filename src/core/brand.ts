/**
 * Brand names shops use for "no brand", for an origin or for an assortment,
 * instead of a manufacturer: "Diğer" (IdeaSoft shops), "Made In China"
 * (Entegreci), "İTHAL" (Karaköy Depo), "MUHTELİF" (Anka Online).
 * Written folded (see foldBrand).
 */
const NOT_A_MANUFACTURER = new Set([
  "diger",
  "other",
  "markasiz",
  "genel",
  "oem",
  "made in china",
  "china",
  "cin",
  "yerli uretim",
  "ithal",
  "muhtelif",
]);

/** Lower case without Turkish diacritics: "Made In China" and "MADE IN CHINA" both become "made in china", "Diğer" becomes "diger". */
export const foldBrand = (name: string): string =>
  name.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu, "").replace(/ı/g, "i").replace(/\s+/g, " ").trim();

/** Whether a shop's brand field names no manufacturer. */
export const isNoBrand = (name: string): boolean => NOT_A_MANUFACTURER.has(foldBrand(name));
