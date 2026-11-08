import { z } from "zod";

/**
 * What IdeaSoft storefronts send.
 *
 * IdeaSoft (https://www.ideasoft.com.tr) shops run custom themes, so their
 * search result pages differ from shop to shop and are not read. Two parts
 * come from the platform itself and are the same on every shop (storefront
 * 8.4.4.0, thirteen shops checked on 2026-11-08):
 *
 * 1. The search box's suggestions, `GET /catalog/search?q=<query>`: JSON
 *    (sent as text/json) with categories and up to ten products, each with
 *    its stock. No prices.
 *
 * 2. The product page, which declares the product for the shop's tracking
 *    scripts as a JavaScript object literal (keys without quotes):
 *
 *      pageParams = {product: {id: "11609026",sku: "44622",...,currency: "TRY",
 *        priceWithCurrency: 41.2083,...,salePrice: 49.44996,tax: 20,...}};
 *
 * robots.txt allows both (the IdeaSoft template disallows only account,
 * cart and checkout pages).
 */

const id = z.union([z.string().min(1), z.number()]).transform(String);

/** The suggestion list: anything else at the top level is a format change. */
export const RawCatalogSearch = z.array(z.unknown());

/** One product in the suggestion list. Entries of other types (categories, brands) are skipped before this. */
export const RawCatalogProduct = z.looseObject({
  type: z.literal("product"),
  id,
  /** Path of the product page, e.g. /urun/arduino-uno-r3 */
  url: z.string().min(1),
  name: z.string(),
  /** Units in stock; 0 when out of stock. */
  stockAmount: z.number().nonnegative(),
});
export type RawCatalogProduct = z.infer<typeof RawCatalogProduct>;

/** Relative difference allowed between salePrice and the price worked out from its parts: the shop rounds only for display. */
const PRICE_TOLERANCE = 0.005;

export const RawPageProduct = z
  .looseObject({
    id,
    /** The shop's stock code; free text on some shops. */
    sku: z.string(),
    fullName: z.string().nullish(),
    brandName: z.string().nullish(),
    categoryName: z.string().nullish(),
    variantName: z.string().nullish(),
    /** ISO code of the prices below, "TRY" on every shop seen. */
    currency: z.string().regex(/^[A-Z]{3}$/, "expected an ISO 4217 code"),
    /** Unit price without VAT, before any discount. */
    priceWithCurrency: z.number().nonnegative(),
    /** Discount off priceWithCurrency, without VAT; 0 when none. */
    discountWithCurrency: z.number().nonnegative(),
    /** What the buyer pays per unit: discounted, with VAT. */
    salePrice: z.number().nonnegative(),
    /** VAT rate in percent. */
    tax: z.number().nonnegative().max(100),
    /** 1 when the product can be ordered, 0 when not: a flag, not the stock count. */
    quantity: z.number().nullish(),
  })
  .superRefine((product, context) => {
    // The three prices must agree; if they stop doing so, one of them changed meaning
    // (another currency, VAT added twice, ...) and none of them can be trusted.
    const net = product.priceWithCurrency - product.discountWithCurrency;
    const expected = net * (1 + product.tax / 100);
    if (net < 0) {
      context.addIssue({ code: "custom", path: ["discountWithCurrency"], message: "expected a discount no larger than the price" });
    } else if (Math.abs(product.salePrice - expected) > Math.max(0.01, expected * PRICE_TOLERANCE)) {
      context.addIssue({
        code: "custom",
        path: ["salePrice"],
        message: "expected (priceWithCurrency - discountWithCurrency) x (1 + tax / 100)",
      });
    }
  });
export type RawPageProduct = z.infer<typeof RawPageProduct>;

/** Where the product declaration starts on a product page. */
const PAGE_PARAMS = /\bpageParams\s*=\s*\{\s*product\s*:/;

/**
 * The text of the object literal assigned to `pageParams`, braces included,
 * or null when the page has none.
 */
export const pageParamsLiteral = (html: string): string | null => {
  const match = PAGE_PARAMS.exec(html);
  if (!match) return null;
  const start = html.indexOf("{", match.index);
  let depth = 0;
  let quote: string | null = null;
  for (let i = start; i < html.length; i++) {
    const char = html[i];
    if (quote) {
      if (char === "\\") i++;
      else if (char === quote) quote = null;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === "{") {
      depth++;
    } else if (char === "}" && --depth === 0) {
      return html.slice(start, i + 1);
    }
  }
  return null;
};

/**
 * Turns a JavaScript object literal of plain values into JSON: quotes bare
 * keys and rewrites single-quoted strings. Nothing is evaluated.
 */
export const objectLiteralToJson = (source: string): string => {
  let out = "";
  /** Last character written that is not whitespace: a key can only follow "{" or ",". */
  let last = "";
  for (let i = 0; i < source.length; i++) {
    const char = source[i]!;
    if (char === '"' || char === "'") {
      let body = "";
      let j = i + 1;
      for (; j < source.length && source[j] !== char; j++) {
        if (source[j] === "\\") {
          const next = source[++j] ?? "";
          // JSON has no \' escape; a double quote inside a single-quoted string needs one.
          body += next === "'" ? "'" : `\\${next}`;
        } else if (source[j] === '"') {
          body += '\\"';
        } else if (source.charCodeAt(j) < 0x20) {
          // A raw tab or line break inside a name (Meon Otomasyon, 2026-11-08): fine for the browser, not for JSON.
          body += `\\u${source.charCodeAt(j).toString(16).padStart(4, "0")}`;
        } else {
          body += source[j];
        }
      }
      out += `"${body}"`;
      last = '"';
      i = j;
      continue;
    }
    if ((last === "{" || last === ",") && /[A-Za-z_$]/.test(char)) {
      let j = i;
      while (j < source.length && /[\w$]/.test(source[j]!)) j++;
      if (/^\s*:/.test(source.slice(j, j + 20))) {
        out += `"${source.slice(i, j)}"`;
        last = '"';
        i = j - 1;
        continue;
      }
    }
    out += char;
    if (!/\s/.test(char)) last = char;
  }
  return out;
};
