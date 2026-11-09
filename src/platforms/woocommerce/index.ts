import { isNoBrand } from "../../core/brand.js";
import { decodeEntities } from "../../core/html.js";
import { priceBreak, TR_STANDARD_VAT, UNKNOWN_VAT } from "../../core/vat.js";
import { parseEnvelope, parseItems } from "../../providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule, Vat } from "../../providers/types.js";
import { RawProductList, RawWooProduct, STORE_API_PATH, WOO_UNCOUNTED_MAXIMUM } from "./api.js";

export interface WooShop {
  meta: ProviderMeta;
  /** Origin of the storefront, e.g. https://www.entegreci.com */
  baseUrl: string;
  /** Spacing between requests to the shop, in ms. Default 1000. */
  intervalMs?: number;
  /**
   * Added to every Store API request, for a plugin that changes what it answers.
   * WooCommerce Multi Currency answers in whole dollars unless asked for TL.
   */
  storeParams?: Record<string, string>;
}

/** Most products asked for in one search. */
const MAX_PER_PAGE = 50;

/** The Store API gives prices as the shop displays them, without the VAT rate. */
const VAT: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };

const text = (value: string | null | undefined): string | null => {
  const decoded = value == null ? "" : decodeEntities(value).replace(/\s+/g, " ").trim();
  return decoded ? decoded : null;
};

const amount = (minor: string, unit: number): number => Number(minor) / 10 ** unit;

export const toWooOffer = (shop: WooShop, raw: RawWooProduct, fetchedAt: string): Offer => {
  const { prices } = raw;
  const unit = prices.currency_minor_unit;
  const price = amount(prices.price, unit);
  const regular = prices.regular_price == null ? null : amount(prices.regular_price, unit);
  const maximum = raw.add_to_cart.maximum ?? null;
  const counted = maximum != null && maximum < WOO_UNCOUNTED_MAXIMUM && raw.sold_individually !== true;
  const stock = !raw.is_in_stock ? 0 : counted ? maximum : null;
  const brand = text(raw.brands?.[0]?.name);
  const minimum = raw.add_to_cart.minimum ?? 1;
  const multiple = raw.add_to_cart.multiple_of ?? 1;
  // Without knowing the basis, no rate would make the other view right.
  const vat = shop.meta.priceBasis.vat === "unknown" ? UNKNOWN_VAT : VAT;
  return {
    provider: shop.meta.id,
    sku: text(raw.sku),
    mpn: null,
    manufacturer: brand && !isNoBrand(brand) ? brand : null,
    description: text(raw.name),
    stock,
    moq: minimum > 1 ? minimum : null,
    orderMultiple: multiple > 1 ? multiple : null,
    packaging: null,
    // A price of 0 is how a shop hides the price; a variable product starts at its lowest variation.
    priceBreaks: price > 0 && raw.is_purchasable !== false ? [priceBreak(1, price, prices.currency_code, shop.meta.priceBasis, vat)] : [],
    vat,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: raw.permalink,
    shipping: shop.meta.shipping,
    priceBasis: shop.meta.priceBasis,
    extra: {
      ...(regular != null && regular > price ? { listPrice: regular } : {}),
      ...(prices.price_range
        ? { priceRange: { min: amount(prices.price_range.min_amount, unit), max: amount(prices.price_range.max_amount, unit) } }
        : {}),
      inStock: raw.is_in_stock,
      ...(raw.is_in_stock && !counted ? { stockNote: "the shop lists this as in stock without a count" } : {}),
      ...(brand && isNoBrand(brand) ? { brand } : {}),
      category: text(raw.categories?.[0]?.name),
      productType: raw.type,
      productId: raw.id,
    },
    fetchedAt,
  };
};

/**
 * A provider for one WooCommerce shop with the Store API. The shop's provider
 * folder only passes its meta and address:
 *
 *   export const entegreciProvider = createWooProvider({ meta, baseUrl: "https://www.entegreci.com" });
 */
export const createWooProvider = (shop: WooShop): ProviderModule => ({
  meta: { ...shop.meta, platform: "WooCommerce" },
  hostIntervals: { [new URL(shop.baseUrl).host]: shop.intervalMs ?? 1000 },
  create: ({ http, now = () => new Date() }: ProviderContext) => ({
    meta: { ...shop.meta, platform: "WooCommerce" },
    async search(query, { limit }) {
      const params = new URLSearchParams({ search: query, per_page: String(Math.min(limit, MAX_PER_PAGE)), ...shop.storeParams });
      const data = await http.json(shop.meta.id, `${shop.baseUrl}${STORE_API_PATH}?${params}`, { headers: { "accept-language": "tr" } });
      const list = parseEnvelope(shop.meta.id, "product list", RawProductList, data);
      const { items, warnings } = parseItems(shop.meta.id, "product", RawWooProduct, list);
      const fetchedAt = now().toISOString();
      return { offers: items.slice(0, limit).map((item) => toWooOffer(shop, item, fetchedAt)), warnings };
    },
  }),
});
