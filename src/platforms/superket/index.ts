import { ProviderSchemaError } from "../../core/errors.js";
import { decodeEntities } from "../../core/html.js";
import { rankByQuery } from "../../core/rank.js";
import { priceBreak, TR_STANDARD_VAT, UNKNOWN_VAT } from "../../core/vat.js";
import { type ProductPageShape, readProductPage } from "../../providers/details.js";
import { parseItems } from "../../providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule } from "../../providers/types.js";
import { CARD_START, PLATFORM_MARK, RawSuperketCard } from "./api.js";

export interface SuperketShop {
  meta: ProviderMeta;
  /** Origin of the storefront, e.g. https://www.akimla.com */
  baseUrl: string;
  /** Spacing between requests to the shop, in ms. Default 1500. */
  intervalMs?: number;
}

/** The first tab of the product page holds the description; its numbered class is on layout columns too, hence the pair. */
const PRODUCT_PAGE: ProductPageShape = { description: ["tab-pane p-g-b-c-0", "product-short-desc"] };

const textOf = (html: string): string =>
  decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

/** Each card's fields as found; a card missing something is still returned, so the schema can say what changed. */
export const extractCards = (provider: string, html: string): unknown[] => {
  const starts = [...html.matchAll(CARD_START)].map((match) => match.index);
  if (starts.length === 0 && !html.includes(PLATFORM_MARK)) {
    throw new ProviderSchemaError(provider, "search page", [
      "card-product: no cards, and this is not a page of the platform's templates; the shop has probably changed",
    ]);
  }
  return starts.map((start, index) => {
    const card = html.slice(start, starts[index + 1] ?? start + 6000);
    const link = /<a\b[^>]*\bhref="(https?:[^"]+)"[^>]*\bclass="c-p-i-link"[^>]*\btitle="([^"]*)"/.exec(card);
    const button = /<a\b[^>]*\bclass="[^"]*\bbtn-cart\b([^"]*)"[^>]*>/.exec(card);
    const sale = /<[a-z]+ class="sale-price[^"]*">([\s\S]*?)<\/[a-z]+>/.exec(card)?.[1];
    const list = /<[a-z]+ class="list-price[^"]*">([\s\S]*?)<\/[a-z]+>/.exec(card)?.[1];
    return {
      id: /\baddCart\((\d+)/.exec(card)?.[1] ?? /\bdata-favourite-product-id="(\d+)"/.exec(card)?.[1] ?? null,
      name: link ? decodeEntities(link[2]!).replace(/\s+/g, " ").trim() : null,
      url: link ? decodeEntities(link[1]!) : null,
      price: sale === undefined ? null : textOf(sale),
      listPrice: list === undefined ? null : textOf(list),
      inStock: button ? !/\bdisabled\b/.test(button[1]!) : null,
    };
  });
};

export const toSuperketOffer = (shop: SuperketShop, card: RawSuperketCard, fetchedAt: string): Offer => {
  const vat = shop.meta.priceBasis.vat === "unknown" ? UNKNOWN_VAT : ({ rate: TR_STANDARD_VAT, source: "standard-rate" } as const);
  return {
    provider: shop.meta.id,
    sku: null,
    mpn: null,
    manufacturer: null,
    description: card.name,
    stock: card.inStock === false ? 0 : null,
    moq: null,
    orderMultiple: null,
    packaging: null,
    priceBreaks: card.price > 0 ? [priceBreak(1, card.price, "TRY", shop.meta.priceBasis, vat)] : [],
    vat,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: card.url,
    shipping: shop.meta.shipping,
    priceBasis: shop.meta.priceBasis,
    extra: {
      ...(card.id ? { productId: card.id } : {}),
      ...(card.inStock === null ? {} : { inStock: card.inStock }),
      ...(card.listPrice && card.listPrice > card.price ? { listPrice: card.listPrice } : {}),
    },
    fetchedAt,
  };
};

/**
 * A provider for one superKET storefront. The shop's provider folder only
 * passes its meta and address:
 *
 *   export const akimlaProvider = createSuperketProvider({ meta, baseUrl: "https://www.akimla.com" });
 */
export const createSuperketProvider = (shop: SuperketShop): ProviderModule => {
  const meta: ProviderMeta = { ...shop.meta, platform: "superKET", capabilities: { ...shop.meta.capabilities, details: "yes" } };
  return {
    meta,
    hostIntervals: { [new URL(shop.baseUrl).host]: shop.intervalMs ?? 1500 },
    create: ({ http, now = () => new Date() }: ProviderContext) => ({
      meta,
      getProduct: readProductPage(http, shop.meta, PRODUCT_PAGE, now),
      async search(query, { limit }) {
        const { body } = await http.text(shop.meta.id, `${shop.baseUrl}/arama?${new URLSearchParams({ k: query })}`, {
          headers: { accept: "text/html", "accept-language": "tr" },
        });
        const { items, warnings } = parseItems(shop.meta.id, "search result card", RawSuperketCard, extractCards(shop.meta.id, body));
        const ranked = rankByQuery(query, items, (card) => ({ text: card.name, available: card.inStock !== false }));
        const fetchedAt = now().toISOString();
        return { offers: ranked.slice(0, limit).map((card) => toSuperketOffer(shop, card, fetchedAt)), warnings };
      },
    }),
  };
};
