import { isNoBrand } from "@/core/brand.js";
import { ProviderSchemaError } from "@/core/errors.js";
import { decodeEntities } from "@/core/html.js";
import { rankByQuery } from "@/core/rank.js";
import { priceBreak, TR_STANDARD_VAT, UNKNOWN_VAT } from "@/core/vat.js";
import { detailsFromPage, type ProductPageShape } from "@/providers/details.js";
import { parseItems } from "@/providers/schema.js";
import type { Offer, ProductDetails, ProviderContext, ProviderMeta, ProviderModule } from "@/providers/types.js";
import { RawWooCard, RawWooVariation } from "./api.js";

/**
 * WooCommerce shops whose Store API says little: Devre Marketi lists six
 * products there and finds nothing for "arduino", while its own search works.
 * This reads the search page, by the classes WooCommerce itself gives product
 * cards, and the product page for the rest.
 */
export interface WooPageShop {
  meta: ProviderMeta;
  /** Origin of the storefront, e.g. https://devremarketi.com */
  baseUrl: string;
  /** Request a consistent display currency from shops with a currency selector. */
  currency?: string;
  /** Spacing between requests to the shop, in ms. Default 1500. */
  intervalMs?: number;
}

const CARD_START = /<(?:div|li)\b[^>]*\bclass="([^"]*\btype-product\b[^"]*)"[^>]*>/g;

/** What a search with no results says instead of cards. */
const NO_RESULTS = "woocommerce-no-products-found";

const PRODUCT_PAGE: ProductPageShape = {
  description: ["woocommerce-Tabs-panel--description"],
  specs: ["woocommerce-product-attributes"],
};

const textOf = (html: string): string =>
  decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

const amountsIn = (html: string): string[] => [...html.matchAll(/<bdi>([\s\S]*?)<\/bdi>/g)].map((match) => textOf(match[1]!));

/** Each card's fields as found; a card missing something is still returned, so the schema can say what changed. */
export const extractWooCards = (provider: string, html: string): unknown[] => {
  const openings = [...html.matchAll(CARD_START)];
  if (openings.length === 0 && !html.includes(NO_RESULTS)) {
    throw new ProviderSchemaError(provider, "search page", [
      "type-product: no product cards, and no message saying nothing was found; the shop's theme has probably changed",
    ]);
  }
  return openings.map((opening, index) => {
    const card = html.slice(opening.index, openings[index + 1]?.index ?? opening.index + 8000);
    const classes = opening[1]!;
    const title = /<h[23][^>]*>\s*<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(card);
    // The price block ends at the first closing div after it.
    const priceBlock = /<span class="price">([\s\S]*?)<\/div>/.exec(card)?.[1] ?? "";
    const before = /<del\b[^>]*>([\s\S]*?)<\/del>/.exec(priceBlock)?.[1];
    return {
      id: /\bpost-(\d+)\b/.exec(classes)?.[1] ?? null,
      name: title ? textOf(title[2]!) : null,
      url: title ? decodeEntities(title[1]!) : null,
      sku: /\bdata-product_sku="([^"]*)"/.exec(card)?.[1] || null,
      prices: amountsIn(before ? priceBlock.replace(/<del\b[^>]*>[\s\S]*?<\/del>/, "") : priceBlock),
      listPrices: before ? amountsIn(before) : [],
      discountPercent: Number(/>-(\d+)%</.exec(card)?.[1] ?? 0) || null,
      inStock: /\binstock\b/.test(classes),
      outOfStock: /\boutofstock\b/.test(classes),
      variable: /\bproduct_type_variable\b/.test(card),
    };
  });
};

export const toWooCardOffer = (shop: WooPageShop, card: RawWooCard, fetchedAt: string): Offer => {
  const [lowest, highest] = card.prices;
  const vat = shop.meta.priceBasis.vat === "unknown" ? UNKNOWN_VAT : ({ rate: TR_STANDARD_VAT, source: "standard-rate" } as const);
  const list = card.listPrices[0];
  return {
    provider: shop.meta.id,
    sku: card.sku,
    mpn: null,
    manufacturer: null,
    description: card.name,
    // The card says whether it is in stock, not how many: get_product gives the count.
    stock: card.outOfStock ? 0 : null,
    moq: null,
    orderMultiple: null,
    packaging: null,
    priceBreaks: lowest ? [priceBreak(1, lowest.amount, lowest.currency, shop.meta.priceBasis, vat)] : [],
    vat,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: card.url,
    shipping: shop.meta.shipping,
    priceBasis: shop.meta.priceBasis,
    extra: {
      productId: card.id,
      inStock: !card.outOfStock,
      ...(highest ? { priceRange: { min: lowest!.amount, max: highest.amount } } : {}),
      ...(list && lowest && list.amount > lowest.amount ? { listPrice: list.amount } : {}),
      ...(card.discountPercent ? { discountPercent: card.discountPercent } : {}),
      ...(card.variable ? { hasVariations: true } : {}),
    },
    fetchedAt,
  };
};

/** The product form's variations: price and stock per option, which is where a variable product says them. */
const variationsIn = (provider: string, html: string) => {
  const attribute = /\bdata-product_variations="([^"]*)"/.exec(html)?.[1];
  if (!attribute) return { items: [], warnings: [] };
  let data: unknown;
  try {
    data = JSON.parse(decodeEntities(attribute));
  } catch {
    data = null;
  }
  return parseItems(provider, "product variation", RawWooVariation, Array.isArray(data) ? data : []);
};

export const withVariations = (product: ProductDetails, variations: readonly RawWooVariation[]): ProductDetails =>
  variations.length === 0
    ? product
    : {
        ...product,
        extra: {
          ...product.extra,
          variations: variations.map((variation) => {
            const count = variation.max_qty;
            return {
              options: Object.values(variation.attributes ?? {}),
              sku: variation.sku || null,
              price: variation.display_price,
              ...(variation.display_regular_price > variation.display_price ? { listPrice: variation.display_regular_price } : {}),
              inStock: variation.is_in_stock,
              // An order limit, which the shop's page words as "20 adet stokta".
              stock: variation.is_in_stock ? (typeof count === "number" ? count : null) : 0,
            };
          }),
        },
      };

/**
 * A provider for one WooCommerce shop read through its pages:
 *
 *   export const devremarketiProvider = createWooPageProvider({ meta, baseUrl: "https://devremarketi.com" });
 */
export const createWooPageProvider = (shop: WooPageShop): ProviderModule => {
  const meta: ProviderMeta = { ...shop.meta, platform: "WooCommerce", capabilities: { ...shop.meta.capabilities, details: "yes" } };
  return {
    meta,
    hostIntervals: { [new URL(shop.baseUrl).host]: shop.intervalMs ?? 1500 },
    create: ({ http, now = () => new Date() }: ProviderContext) => ({
      meta,
      async getProduct(url) {
        const pageUrl = new URL(url);
        if (shop.currency) pageUrl.searchParams.set("currency", shop.currency);
        const { body } = await http.text(shop.meta.id, pageUrl.href, { headers: { accept: "text/html", "accept-language": "tr" } });
        const page = detailsFromPage(shop.meta, url, body, PRODUCT_PAGE, now().toISOString());
        const { items, warnings } = variationsIn(shop.meta.id, body);
        const brand = page.manufacturer;
        return { product: withVariations({ ...page, manufacturer: brand && !isNoBrand(brand) ? brand : null }, items), warnings };
      },
      async search(query, { limit }) {
        const params = new URLSearchParams({ s: query, post_type: "product" });
        if (shop.currency) params.set("currency", shop.currency);
        const { body } = await http.text(shop.meta.id, `${shop.baseUrl}/?${params}`, {
          headers: { accept: "text/html", "accept-language": "tr" },
        });
        const { items, warnings } = parseItems(shop.meta.id, "search result card", RawWooCard, extractWooCards(shop.meta.id, body));
        const ranked = rankByQuery(query, items, (card) => ({ text: `${card.name} ${card.sku ?? ""}`, available: !card.outOfStock }));
        const fetchedAt = now().toISOString();
        return { offers: ranked.slice(0, limit).map((card) => toWooCardOffer(shop, card, fetchedAt)), warnings };
      },
    }),
  };
};
