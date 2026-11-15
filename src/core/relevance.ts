import type { Offer } from "@/providers/types.js";
import { foldBrand } from "./brand.js";

/**
 * Some shops answer a search that finds nothing with products that have
 * nothing to do with it (their newest, their best sellers, the same few on
 * every query). Those answers are told apart by the shop's whole answer: when
 * not one offer mentions the query, the shop found nothing. A shop where even
 * one offer does is kept whole, since shops also match on what a card does
 * not show (codes, descriptions, synonyms, English names for Turkish words).
 *
 * Measured on 16 searches across 109 shops (2026-11-15): this left out the
 * unrelated answers of a handful of shops and, of the matches, one card.
 */

const wordsOf = (text: string): string[] =>
  foldBrand(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/**
 * The words of a query that name something: words with a letter that are not
 * a number with a unit ("8gb", "5v", "100w"), and numbers of three digits or
 * more ("18650", "2560"). Long words lose two letters, so Turkish endings
 * still match ("sensörü" matches "sensör", "paneli" matches "panel").
 */
export const queryKeywords = (query: string): string[] =>
  wordsOf(query)
    .filter((word) => (/\p{L}/u.test(word) && !/^\d+\p{L}{1,3}$/u.test(word)) || /^\d{3,}$/u.test(word))
    .map((word) => (word.length >= 6 ? word.slice(0, Math.max(4, word.length - 2)) : word));

const pathOf = (url: string): string => {
  try {
    return decodeURIComponent(new URL(url).pathname);
  } catch {
    return "";
  }
};

/**
 * Whether an offer mentions one of the keywords in its name, codes, brand or
 * address (shops often put the part number in the address and not the name).
 * Words of three letters or more may sit inside a longer one ("lm358" in
 * "lm358n"); shorter ones have to stand alone ("pi" is not "pil").
 */
export const mentionsQuery = (keywords: readonly string[], offer: Offer): boolean => {
  if (keywords.length === 0) return true;
  const text = [offer.description, offer.sku, offer.mpn, offer.manufacturer, pathOf(offer.url)].filter(Boolean).join(" ");
  const folded = foldBrand(text);
  const words = wordsOf(text);
  return keywords.some((keyword) => (keyword.length >= 3 ? folded.includes(keyword) : words.includes(keyword)));
};

/** Whether a shop's answer has nothing to do with the query: offers, and not one mentions it. */
export const isUnmatchedAnswer = (keywords: readonly string[], offers: readonly Offer[]): boolean =>
  offers.length > 0 && !offers.some((offer) => mentionsQuery(keywords, offer));
