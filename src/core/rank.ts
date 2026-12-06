import { foldBrand } from "./brand.js";

export const searchTitle = (value: string): string =>
  foldBrand(value)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\b(\d+) (gb|tb)\b/g, "$1$2");

/** Exact codes and titles outrank plain capacity variants of that title. */
export const exactSearchMatch = (query: string) => {
  const identifier = foldBrand(query);
  const title = searchTitle(query);
  const prefix = `${title} `;
  return (name: string, ...codes: (string | null | undefined)[]): number => {
    if (identifier && codes.some((code) => code && foldBrand(code) === identifier)) return 4;
    if (!title) return 0;
    const normalized = searchTitle(name);
    if (normalized === title) return 3;
    return normalized.startsWith(prefix) && /^\d+(gb|tb)$/.test(normalized.slice(prefix.length)) ? 2 : 0;
  };
};

/** Keep the existing order for equal priorities. */
export const rankByPriority = <T>(items: readonly T[], priorityOf: (item: T) => number): T[] =>
  items
    .map((item) => ({ item, priority: priorityOf(item) }))
    .sort((a, b) => b.priority - a.priority)
    .map(({ item }) => item);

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
