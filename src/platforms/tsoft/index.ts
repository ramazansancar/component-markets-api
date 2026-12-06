import { foldBrand } from "@/core/brand.js";
import { ProviderSchemaError } from "@/core/errors.js";
import { type ProductPageShape, readProductPage } from "@/providers/details.js";
import { parseItems, schemaWarning } from "@/providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule } from "@/providers/types.js";
import { decodeJsString, PRODUCT_DATA_MARKER, PRODUCT_DATA_PUSH, RawTsoftProduct, TSOFT_UNCOUNTED_STOCK, unpricedInStock } from "./api.js";

export interface TsoftShop {
  meta: ProviderMeta;
  /** Origin of the storefront, e.g. https://www.robotistan.com */
  baseUrl: string;
  /** Spacing between requests to the shop, in ms. Search pages are heavy; default 1500. */
  intervalMs?: number;
  /** Put exact codes, titles and plain capacity variants before the other results. */
  preferExactSearchMatches?: boolean;
  /** Also prefer titles that start with the query phrase in these shop categories. */
  preferTitlePrefixesInCategories?: readonly string[];
  /**
   * false for a shop whose quantity is only an in-stock flag (e-komponent
   * sends 1 for every product): stock is then null and extra.inStock says
   * whether it is available. Default true.
   */
  stockIsCounted?: boolean;
  /**
   * Quantities at or above this are the shop's placeholder for "in stock",
   * not a count. Default TSOFT_UNCOUNTED_STOCK (99999); Görsu uses 9999 and 10000.
   */
  uncountedStockFrom?: number;
}

/** T-Soft writes the lira as "TL". */
const currencyCode = (value: string): string => {
  const upper = value.trim().toUpperCase();
  return upper === "TL" || upper === "YTL" ? "TRY" : upper;
};

const nonEmpty = (value: string | null | undefined): string | null => (value?.trim() ? value.trim() : null);

const searchTitle = (value: string): string =>
  foldBrand(value)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\b(\d+) (gb|tb)\b/g, "$1$2");

const rankSearchProducts = (query: string, products: RawTsoftProduct[], preferredCategories: ReadonlySet<string>): RawTsoftProduct[] => {
  const identifier = foldBrand(query);
  const title = searchTitle(query);
  const prefix = `${title} `;
  const isPhrase = title.includes(" ");
  const priority = (product: RawTsoftProduct): number => {
    if (identifier && (identifier === foldBrand(product.code) || identifier === foldBrand(product.model ?? ""))) return 4;
    if (!title) return 0;
    const name = searchTitle(product.name);
    if (name === title) return 3;
    if (!name.startsWith(prefix)) return 0;
    // A capacity alone identifies a model variant. Cases and kits add other words.
    if (/^\d+(gb|tb)$/.test(name.slice(prefix.length))) return 2;
    if (isPhrase && product.category && preferredCategories.has(product.category)) return 1;
    return 0;
  };

  return products
    .map((product) => ({ product, priority: priority(product) }))
    .sort((a, b) => b.priority - a.priority)
    .map(({ product }) => product);
};

/** Products from a search page, each decoded on its own; one that will not decode is kept as text so the schema reports it. */
export const extractProducts = (provider: string, html: string): unknown[] => {
  if (!PRODUCT_DATA_MARKER.test(html)) {
    throw new ProviderSchemaError(provider, "search page", [
      "window['PRODUCT_DATA']: declaration not found; the storefront no longer embeds product data the way T-Soft did",
    ]);
  }
  return [...html.matchAll(PRODUCT_DATA_PUSH)].map((match) => {
    const text = decodeJsString(match[1]!);
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  });
};

export const toTsoftOffer = (shop: TsoftShop, raw: RawTsoftProduct, fetchedAt: string): Offer => {
  const currency = currencyCode(raw.currency_target);
  const uncounted = shop.stockIsCounted === false || raw.quantity >= (shop.uncountedStockFrom ?? TSOFT_UNCOUNTED_STOCK);
  return {
    provider: shop.meta.id,
    sku: raw.code,
    // Maker shops rarely give a manufacturer part number; "model" is empty on both shops seen.
    mpn: nonEmpty(raw.model),
    manufacturer: nonEmpty(raw.brand),
    description: nonEmpty(raw.name),
    stock: uncounted ? null : Math.max(0, Math.floor(raw.quantity)),
    moq: null,
    orderMultiple: null,
    packaging: null,
    // Both views come from the shop itself: no rate arithmetic, no rounding drift.
    // Out-of-stock products come without prices.
    priceBreaks:
      raw.sale_price != null && raw.sale_price > 0
        ? [
            {
              quantity: 1,
              unitPrice: raw.sale_price,
              unitPriceExVat: raw.sale_price,
              unitPriceIncVat: raw.total_sale_price ?? null,
              currency,
            },
          ]
        : [],
    vat: { rate: raw.vat, source: "provider" },
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: new URL(raw.url.replace(/^\/*/, "/"), shop.baseUrl).toString(),
    shipping: shop.meta.shipping,
    priceBasis: shop.meta.priceBasis,
    extra: {
      ...(raw.total_base_price != null && raw.total_sale_price != null && raw.total_base_price > raw.total_sale_price
        ? { listPriceWithVat: raw.total_base_price }
        : {}),
      inStock: raw.available ?? raw.quantity > 0,
      ...(uncounted && raw.quantity > 0 ? { stockNote: "the shop lists this as in stock without a count" } : {}),
      category: [raw.category_path?.replace(/\s*>\s*$/, ""), raw.category].filter(Boolean).join(" > ") || null,
      productId: raw.id,
    },
    fetchedAt,
  };
};

/** Where a product page keeps its description: themes have a numbered features tab, or a features block. */
const PRODUCT_PAGE: ProductPageShape = { description: [/^tab-features-\d+$/, "product-fullbody", "product-features"] };

/**
 * A provider for one T-Soft storefront. The shop's provider folder only
 * passes its meta and address:
 *
 *   export const robotistanProvider = createTsoftProvider({ meta, baseUrl: "https://www.robotistan.com" });
 */
export const createTsoftProvider = (shop: TsoftShop): ProviderModule => {
  const withDetails: ProviderMeta = { ...shop.meta, platform: "T-Soft", capabilities: { ...shop.meta.capabilities, details: "yes" } };
  const preferredCategories = new Set(shop.preferTitlePrefixesInCategories);
  return {
    meta: withDetails,
    hostIntervals: { [new URL(shop.baseUrl).host]: shop.intervalMs ?? 1500 },
    create: ({ http, now = () => new Date() }: ProviderContext) => ({
      meta: withDetails,
      getProduct: readProductPage(http, shop.meta, PRODUCT_PAGE, now),
      async search(query, { limit }) {
        const { body } = await http.text(shop.meta.id, `${shop.baseUrl}/arama?${new URLSearchParams({ q: query })}`, {
          headers: { accept: "text/html", "accept-language": "tr" },
        });
        const parsed = parseItems(shop.meta.id, "search result product", RawTsoftProduct, extractProducts(shop.meta.id, body));
        const warnings = [...parsed.warnings];
        // A product in stock the shop has not priced is not for sale; it is left out. When no
        // product in stock on the page has a price, the format changed instead.
        const unpriced = parsed.items.filter(unpricedInStock);
        const inStock = parsed.items.filter((item) => item.quantity > 0);
        if (unpriced.length > 0 && unpriced.length === inStock.length) {
          const issues = (["sale_price", "total_sale_price"] as const)
            .filter((field) => unpriced.some((item) => item[field] == null))
            .map((field) => `[].${field}: expected a price on some product in stock`);
          warnings.push(schemaWarning("provider_schema_changed", shop.meta.id, "search result product", issues, unpriced.length));
        }
        const items = parsed.items.filter((item) => !unpricedInStock(item));
        const ranked =
          shop.preferExactSearchMatches || preferredCategories.size > 0 ? rankSearchProducts(query, items, preferredCategories) : items;
        const fetchedAt = now().toISOString();
        return { offers: ranked.slice(0, limit).map((item) => toTsoftOffer(shop, item, fetchedAt)), warnings };
      },
    }),
  };
};
