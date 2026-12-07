import { isNoBrand } from "@/core/brand.js";
import { ProviderSchemaError } from "@/core/errors.js";
import { decodeEntities } from "@/core/html.js";
import { rankByQuery } from "@/core/rank.js";
import { priceBreak, TR_STANDARD_VAT } from "@/core/vat.js";
import { type ProductPageShape, readProductPage } from "@/providers/details.js";
import { parseItems } from "@/providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule, Vat } from "@/providers/types.js";
import { CARD_START, RawSolarMerkeziCard, SEARCH_MARK } from "./api.js";

export const meta: ProviderMeta = {
  id: "solarmerkezi",
  name: "Solar Merkezi",
  homepage: "https://solarmerkezi.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://solarmerkezi.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Every price on the cards says "KDV Dahil".
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes", details: "yes" },
  docs: "docs/providers/solarmerkezi.md",
  contract: { query: "mppt" },
};

const BASE_URL = "https://solarmerkezi.com";
const VAT: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };

const PRODUCT_PAGE: ProductPageShape = { description: ["aciklama"] };

const textOf = (html: string): string =>
  decodeEntities(html.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

/** "7.733 ,18 TL" as the card splits it, back into "7.733,18". */
const amountText = (html: string): string =>
  textOf(html)
    .replace(/\s*TL$/, "")
    .replace(/\s*,\s*/, ",");

/** Each card once (the page draws every card twice), as found. */
export const extractCards = (html: string): unknown[] => {
  const starts = [...html.matchAll(CARD_START)].map((match) => match.index);
  if (starts.length === 0 && !html.includes(SEARCH_MARK)) {
    throw new ProviderSchemaError(meta.id, "search page", [
      "article: no product cards, and no search form; the shop's pages have probably changed",
    ]);
  }
  const seen = new Set<string>();
  const cards: unknown[] = [];
  for (const start of starts) {
    const end = html.indexOf("</article>", start);
    const card = html.slice(start, end < 0 ? start + 6000 : end);
    const title = /<h3\b[^>]*>\s*<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(card);
    const path = title ? decodeEntities(title[1]!) : null;
    if (path && seen.has(path)) continue;
    if (path) seen.add(path);
    const prices = [...card.matchAll(/<span class="tabular([^"]*)">([\s\S]*?<\/span>)<\/span>/g)];
    const current = prices.find((match) => !match[1]!.includes("line-through"));
    const before = prices.find((match) => match[1]!.includes("line-through"));
    cards.push({
      path,
      name: title ? textOf(title[2]!) : null,
      brand: /\btext-brand-700\b[^"]*">([^<]*)</.exec(card)?.[1]?.trim() || null,
      model: /Model: <span[^>]*>([^<]*)</.exec(card)?.[1]?.trim() || null,
      price: current ? amountText(current[2]!) : null,
      listPrice: before ? amountText(before[2]!) : null,
      vatLabel: /uppercase tracking-wide text-muted">([^<]*)</.exec(card)?.[1]?.trim() ?? null,
      priceOnRequest: /Fiyat için arayınız|Fiyat Sor/.test(card),
      stockBadge: /<i class="[^"]*rounded-full[^"]*" aria-hidden="true"><\/i>([^<]*)<\/span>/.exec(card)?.[1]?.trim() || null,
    });
  }
  return cards;
};

export const toSolarMerkeziOffer = (card: RawSolarMerkeziCard, fetchedAt: string): Offer => {
  const inStock = card.stockBadge === null ? null : /^stokta$/i.test(card.stockBadge);
  return {
    provider: meta.id,
    sku: card.model,
    // The card's model is the maker's part number; the product page says so as well (schema.org mpn).
    mpn: card.model,
    manufacturer: card.brand && !isNoBrand(card.brand) ? card.brand : null,
    description: card.name,
    stock: inStock === false ? 0 : null,
    moq: null,
    orderMultiple: null,
    packaging: null,
    priceBreaks: card.price !== null && card.price > 0 ? [priceBreak(1, card.price, "TRY", meta.priceBasis, VAT)] : [],
    vat: VAT,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: new URL(card.path, BASE_URL).toString(),
    shipping: meta.shipping,
    priceBasis: meta.priceBasis,
    extra: {
      ...(inStock === null ? {} : { inStock }),
      ...(card.stockBadge && inStock === false ? { stockText: card.stockBadge } : {}),
      ...(card.priceOnRequest ? { priceOnRequest: true } : {}),
      ...(card.listPrice !== null && card.price !== null && card.listPrice > card.price ? { listPrice: card.listPrice } : {}),
    },
    fetchedAt,
  };
};

/** Solar Merkezi, read from its search page; product details from the product page. */
export const solarmerkeziProvider: ProviderModule = {
  meta,
  hostIntervals: { "solarmerkezi.com": 1500 },
  create: ({ http, now = () => new Date() }: ProviderContext) => ({
    meta,
    getProduct: readProductPage(http, meta, PRODUCT_PAGE, now),
    async search(query, { limit }) {
      const { body } = await http.text(meta.id, `${BASE_URL}/arama?${new URLSearchParams({ q: query })}`, {
        headers: { accept: "text/html", "accept-language": "tr" },
      });
      const { items, warnings } = parseItems(meta.id, "search result card", RawSolarMerkeziCard, extractCards(body));
      const ranked = rankByQuery(query, items, (card) => ({
        text: `${card.name} ${card.model ?? ""}`,
        available: card.price !== null && card.stockBadge !== null && /^stokta$/i.test(card.stockBadge),
      }));
      const fetchedAt = now().toISOString();
      return { offers: ranked.slice(0, limit).map((card) => toSolarMerkeziOffer(card, fetchedAt)), warnings };
    },
  }),
};
