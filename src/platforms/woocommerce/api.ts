import { z } from "zod";

/**
 * What WooCommerce shops send.
 *
 * WooCommerce (https://woocommerce.com) ships the Store API, the public,
 * read-only JSON API its own block themes use for product lists:
 * `GET /wp-json/wc/store/v1/products?search=<query>&per_page=<n>`. No key,
 * no session. Documented at
 * https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/products/
 * (checked 2026-11-08): the endpoint, `search`, and prices as strings next to
 * `currency_minor_unit`. `per_page` and `add_to_cart.minimum/maximum/multiple_of`
 * are not in that page; what is said about them below was seen on Entegreci and
 * Robotik Devre the same day.
 */

export const STORE_API_PATH = "/wp-json/wc/store/v1/products";

/** The product list: anything else at the top level is a format change. */
export const RawProductList = z.array(z.unknown());

/** An amount in the currency's minor unit, as a string of digits: "35654" with minor unit 2 is 356.54. */
const minorAmount = z.string().regex(/^\d+$/, "expected an amount in minor units, digits only");

export const RawWooProduct = z.looseObject({
  /** What the page shows; Watel Otomasyon adds a dollar price here ("$33,59 + KDV"). */
  price_html: z.string().nullish(),
  /** Some shops state the brand here ("Marka") and not in brands. */
  attributes: z.array(z.looseObject({ name: z.string(), terms: z.array(z.looseObject({ name: z.string() })).nullish() })).nullish(),
  id: z.number().int(),
  /** With HTML character references ("&#8211;"). */
  name: z.string(),
  /** simple, variable, grouped, external, ... */
  type: z.string(),
  permalink: z.url(),
  sku: z.string().nullish(),
  prices: z.looseObject({
    /** Current price per unit; for a variable product, the lowest of its variations. */
    price: minorAmount,
    regular_price: minorAmount.nullish(),
    sale_price: minorAmount.nullish(),
    /** Set for variable products: the lowest and highest variation price. */
    price_range: z.looseObject({ min_amount: minorAmount, max_amount: minorAmount }).nullish(),
    currency_code: z.string().regex(/^[A-Z]{3}$/, "expected an ISO 4217 code"),
    currency_minor_unit: z.number().int().min(0).max(4),
  }),
  is_in_stock: z.boolean(),
  is_purchasable: z.boolean().nullish(),
  sold_individually: z.boolean().nullish(),
  /**
   * How many one order can take. Seen: the stock count ("9 adet stokta" with
   * maximum 9) for products whose stock the shop counts, and 9999 otherwise,
   * also for products out of stock.
   */
  add_to_cart: z.looseObject({
    minimum: z.number().int().nullish(),
    maximum: z.number().int().nullish(),
    multiple_of: z.number().int().nullish(),
  }),
  brands: z.array(z.looseObject({ name: z.string() })).nullish(),
  categories: z.array(z.looseObject({ name: z.string() })).nullish(),
});
export type RawWooProduct = z.infer<typeof RawWooProduct>;

/** The quantity limit sent for products whose stock is not counted (seen on both shops). */
export const WOO_UNCOUNTED_MAXIMUM = 9999;

/** What a product's details are read from, in the same answer. */
export const RawWooDetails = z.looseObject({
  name: z.string().nullish(),
  sku: z.string().nullish(),
  description: z.string().nullish(),
  short_description: z.string().nullish(),
  brands: z.array(z.looseObject({ name: z.string() })).nullish(),
  attributes: z.array(z.looseObject({ name: z.string(), terms: z.array(z.looseObject({ name: z.string() })).nullish() })).nullish(),
});
export type RawWooDetails = z.infer<typeof RawWooDetails>;

const CURRENCY_SYMBOLS: Record<string, string> = { "₺": "TRY", TL: "TRY", $: "USD", "€": "EUR" };

/** Devre Marketi puts the lira sign before the amount and the dollar sign after it. */
const pagePrice = z.string().transform((text, context) => {
  const value = text.trim();
  const normalized = value.endsWith("$") ? `$${value.slice(0, -1).trim()}` : value;
  const match = /^(₺|TL|\$|€)\s*(\d{1,3}(?:\.\d{3})*(?:,\d+)?|\d+(?:,\d+)?)$/.exec(normalized);
  if (!match) {
    context.addIssue({ code: "custom", message: "expected a price with its currency, written like ₺ 1.234,56" });
    return z.NEVER;
  }
  return { amount: Number(match[2]!.replace(/\./g, "").replace(",", ".")), currency: CURRENCY_SYMBOLS[match[1]!]! };
});

/** One card of a shop's search page, as read by the extractor. */
export const RawWooCard = z
  .object({
    id: z.string().regex(/^\d+$/, "expected the product's number"),
    name: z.string().min(1),
    url: z.url(),
    sku: z.string().nullable(),
    /** One price, or the lowest and highest of a product with variations. */
    prices: z.array(pagePrice).min(1).max(2),
    listPrices: z.array(pagePrice),
    discountPercent: z.number().nullable(),
    inStock: z.boolean(),
    outOfStock: z.boolean(),
    variable: z.boolean(),
  })
  .refine(({ prices, listPrices }) => [...prices, ...listPrices].every((price) => price.currency === prices[0]?.currency), {
    message: "expected all prices on a card to use one currency",
    path: ["prices"],
  });
export type RawWooCard = z.infer<typeof RawWooCard>;

/** One option of a variable product, from the product form's data-product_variations. */
export const RawWooVariation = z.looseObject({
  attributes: z.record(z.string(), z.string()).nullish(),
  sku: z.string().nullish(),
  display_price: z.number().nonnegative(),
  display_regular_price: z.number().nonnegative(),
  is_in_stock: z.boolean(),
  max_qty: z.union([z.number(), z.string()]).nullish(),
});
export type RawWooVariation = z.infer<typeof RawWooVariation>;
