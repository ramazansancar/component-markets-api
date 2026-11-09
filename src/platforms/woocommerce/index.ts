import { foldBrand, isNoBrand } from "../../core/brand.js";
import { ProviderApiError } from "../../core/errors.js";
import { decodeEntities } from "../../core/html.js";
import { firstPdfLink, htmlToText, specsFromText } from "../../core/product-page.js";
import { priceBreak, TR_STANDARD_VAT, UNKNOWN_VAT } from "../../core/vat.js";
import { separateSpecs } from "../../providers/details.js";
import { parseEnvelope, parseItems } from "../../providers/schema.js";
import type { Offer, ProductDetails, ProviderContext, ProviderMeta, ProviderModule, Vat } from "../../providers/types.js";
import { RawProductList, RawWooDetails, RawWooProduct, STORE_API_PATH, WOO_UNCOUNTED_MAXIMUM } from "./api.js";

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
  const brandAttribute = raw.attributes?.find((attribute) => foldBrand(attribute.name) === "marka")?.terms?.[0]?.name;
  const brand = text(raw.brands?.[0]?.name) ?? text(brandAttribute);
  const minimum = raw.add_to_cart.minimum ?? 1;
  const dollars = /\$\s*(\d[\d.]*(?:,\d+)?)\s*\+\s*KDV/.exec(decodeEntities(raw.price_html ?? "").replace(/<[^>]*>/g, " "))?.[1];
  const ownDollars = dollars
    ? { amount: Number(dollars.replace(/\./g, "").replace(",", ".")), currency: "USD", vat: "excluded" as const, listAmount: null }
    : null;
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
    ...(ownDollars ? { otherCurrencyPrices: [ownDollars] } : {}),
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
      // The shop shows whole units, so the real price can be up to half a unit away.
      ...(unit === 0 ? { priceRounded: true } : {}),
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

export const toWooDetails = (shop: WooShop, url: string, raw: RawWooDetails, fetchedAt: string): ProductDetails => {
  const html = raw.description || raw.short_description || "";
  const description = htmlToText(html);
  const attributes = (raw.attributes ?? []).flatMap((attribute) => {
    const value = (attribute.terms ?? [])
      .map((term) => text(term.name))
      .filter(Boolean)
      .join(", ");
    const name = text(attribute.name);
    return name && value ? [{ name, value }] : [];
  });
  const { sku, brand: brandSpec, model, specs } = separateSpecs([...attributes, ...specsFromText(description)]);
  const brand = text(raw.brands?.[0]?.name) ?? brandSpec;
  return {
    provider: shop.meta.id,
    url,
    name: text(raw.name),
    description: description || null,
    specs,
    sku: text(raw.sku) ?? sku,
    mpn: null,
    manufacturer: brand && !isNoBrand(brand) ? brand : null,
    datasheetUrl: firstPdfLink(html, url),
    priceBreaks: [],
    extra: model ? { model } : {},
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
  meta: { ...shop.meta, platform: "WooCommerce", capabilities: { ...shop.meta.capabilities, details: "yes" } },
  hostIntervals: { [new URL(shop.baseUrl).host]: shop.intervalMs ?? 1000 },
  create: ({ http, now = () => new Date() }: ProviderContext) => ({
    meta: { ...shop.meta, platform: "WooCommerce", capabilities: { ...shop.meta.capabilities, details: "yes" } },
    async getProduct(url) {
      // The last part of a product's address is its slug.
      const slug = decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).at(-1) ?? "");
      const params = new URLSearchParams({ slug, ...shop.storeParams });
      const data = await http.json(shop.meta.id, `${shop.baseUrl}${STORE_API_PATH}?${params}`, { headers: { "accept-language": "tr" } });
      const [found] = parseEnvelope(shop.meta.id, "product list", RawProductList, data);
      if (!found) throw new ProviderApiError(shop.meta.id, `No product at ${url}`, 404);
      const raw = parseEnvelope(shop.meta.id, "product", RawWooDetails, found);
      return { product: toWooDetails(shop, url, raw, now().toISOString()), warnings: [] };
    },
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
