import { ProviderSchemaError } from "../../core/errors.js";
import { decodeEntities } from "../../core/html.js";
import { rankByQuery } from "../../core/rank.js";
import { priceBreak, TR_STANDARD_VAT, UNKNOWN_VAT } from "../../core/vat.js";
import { type ProductPageShape, readProductPage } from "../../providers/details.js";
import { parseItems } from "../../providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule } from "../../providers/types.js";
import { CARD_START, PLATFORM_MARK, RawSofttrCard } from "./api.js";

export interface SofttrShop {
  meta: ProviderMeta;
  /** Origin of the storefront, e.g. https://www.jetsolar.com.tr */
  baseUrl: string;
  /** Spacing between requests to the shop, in ms. Default 1500. */
  intervalMs?: number;
}

/** The product page's description block. */
const PRODUCT_PAGE: ProductPageShape = { description: ["tab-content"] };

const textOf = (html: string): string =>
  decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

/** Each card's fields as found; a card missing something is still returned, so the schema can say what changed. */
export const extractCards = (provider: string, html: string): unknown[] => {
  const starts = [...html.matchAll(CARD_START)].map((match) => match.index);
  if (starts.length === 0 && !html.includes(PLATFORM_MARK)) {
    throw new ProviderSchemaError(provider, "search page", [
      "urun-list: no product cards, and not a page of this platform; the shop has probably changed",
    ]);
  }
  return starts.map((start, index) => {
    const card = html.slice(start, starts[index + 1] ?? start + 5000);
    const title = /<a href="([^"]+)" class="[^"]*\burun-title\b[^"]*">([\s\S]*?)<\/a>/.exec(card);
    // The title is cut to fit the card; the picture's alt text is the full name.
    const alt = /<img\b[^>]*\balt="([^"]+)"/.exec(card)?.[1];
    const price = /<div class="[^"]*\burun-fiyat\b[^"]*">([\s\S]*?)<\/div>/.exec(card)?.[1];
    return {
      id: /\bHemenAL\((\d+)/.exec(card)?.[1] ?? null,
      name: alt ? decodeEntities(alt).trim() : title ? textOf(title[2]!) : null,
      path: title ? decodeEntities(title[1]!) : null,
      price: price && textOf(price) ? textOf(price) : null,
      hasCartButton: /\bHemenAL\(/.test(card),
      badge: /<div class="[^"]*\bucretsiz-kargo\b[^"]*">([^<]*)</.exec(card)?.[1]?.trim() || null,
    };
  });
};

export const toSofttrOffer = (shop: SofttrShop, card: RawSofttrCard, fetchedAt: string): Offer => {
  const vat = shop.meta.priceBasis.vat === "unknown" ? UNKNOWN_VAT : ({ rate: TR_STANDARD_VAT, source: "standard-rate" } as const);
  return {
    provider: shop.meta.id,
    sku: null,
    mpn: null,
    manufacturer: null,
    description: card.name,
    stock: null,
    moq: null,
    orderMultiple: null,
    packaging: null,
    priceBreaks: card.price !== null && card.price > 0 ? [priceBreak(1, card.price, "TRY", shop.meta.priceBasis, vat)] : [],
    vat,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    // Card links are relative to a deeper folder ("../../slug"); they resolve to the site's root.
    url: new URL(card.path.replace(/^(\.\.\/)+/, "/"), shop.baseUrl).toString(),
    shipping: shop.meta.shipping,
    priceBasis: shop.meta.priceBasis,
    extra: {
      ...(card.id ? { productId: card.id } : {}),
      ...(card.price === null ? { priceOnRequest: true } : { inStock: card.hasCartButton }),
      ...(card.badge ? { badge: card.badge } : {}),
    },
    fetchedAt,
  };
};

/**
 * A provider for one softtr storefront:
 *
 *   export const jetsolarProvider = createSofttrProvider({ meta, baseUrl: "https://www.jetsolar.com.tr" });
 */
export const createSofttrProvider = (shop: SofttrShop): ProviderModule => {
  const meta: ProviderMeta = { ...shop.meta, platform: "softtr", capabilities: { ...shop.meta.capabilities, details: "yes" } };
  return {
    meta,
    hostIntervals: { [new URL(shop.baseUrl).host]: shop.intervalMs ?? 1500 },
    create: ({ http, now = () => new Date() }: ProviderContext) => ({
      meta,
      getProduct: readProductPage(http, shop.meta, PRODUCT_PAGE, now),
      async search(query, { limit }) {
        const params = new URLSearchParams({ pagename: "search", q: query });
        const { body } = await http.text(shop.meta.id, `${shop.baseUrl}/index.php?${params}`, {
          headers: { accept: "text/html", "accept-language": "tr" },
        });
        const { items, warnings } = parseItems(shop.meta.id, "search result card", RawSofttrCard, extractCards(shop.meta.id, body));
        const ranked = rankByQuery(query, items, (card) => ({ text: card.name, available: card.price !== null }));
        const fetchedAt = now().toISOString();
        return { offers: ranked.slice(0, limit).map((card) => toSofttrOffer(shop, card, fetchedAt)), warnings };
      },
    }),
  };
};
