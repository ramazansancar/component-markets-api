import { foldBrand } from "./brand.js";

/**
 * Orders a shop's results by how much of the query their text mentions, then
 * by whether they can be bought, then in the shop's own order. Shops list
 * results their own way (alphabetically, by category, with matches found only
 * in the description first), so the part a caller asked for may not lead.
 */
export const rankByQuery = <T>(query: string, items: readonly T[], read: (item: T) => { text: string; available: boolean }): T[] => {
  const words = foldBrand(query)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  return items
    .map((item, index) => {
      const { text, available } = read(item);
      const folded = foldBrand(text);
      return { item, index, available, score: words.filter((word) => folded.includes(word)).length };
    })
    .sort((a, b) => b.score - a.score || Number(b.available) - Number(a.available) || a.index - b.index)
    .map(({ item }) => item);
};
