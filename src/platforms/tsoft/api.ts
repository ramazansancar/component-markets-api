import { z } from "zod";

/**
 * What T-Soft storefronts put in their search result page.
 *
 * T-Soft (https://www.tsoft.com.tr) shops render search results on the
 * server and, for their analytics, add one script per product:
 *
 *   window['PRODUCT_DATA'] = [];
 *   PRODUCT_DATA.push(JSON.parse('{"id":"21760","name":"...","sale_price":5.15,...}'));
 *
 * The page is `/arama?q=<query>`, which robots.txt allows. The JSON service
 * the storefront also has (`/srv/service/...`) and `ajax.php` are disallowed
 * there, so they are not used. Seen identically on Robotistan and Direnç.net,
 * 2026-11-08.
 */

/** The declaration every T-Soft page carries, results or not. */
export const PRODUCT_DATA_MARKER = /window\[\s*['"]PRODUCT_DATA['"]\s*\]\s*=\s*\[\s*\]/;

/** One `PRODUCT_DATA.push(JSON.parse('...'))`; group 1 is the JavaScript string literal's body. */
export const PRODUCT_DATA_PUSH = /PRODUCT_DATA\.push\(\s*JSON\.parse\(\s*'((?:[^'\\]|\\.)*)'\s*\)\s*\)/g;

/** Evaluates the escapes of a single-quoted JavaScript string literal's body. */
export const decodeJsString = (body: string): string =>
  body.replace(/\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[\s\S])/g, (_match, sequence: string) => {
    if (sequence.length > 1) return String.fromCharCode(Number.parseInt(sequence.slice(1), 16));
    switch (sequence) {
      case "n":
        return "\n";
      case "r":
        return "\r";
      case "t":
        return "\t";
      case "b":
        return "\b";
      case "f":
        return "\f";
      case "v":
        return "\v";
      case "0":
        return "\0";
      default:
        return sequence;
    }
  });

const id = z.union([z.string().min(1), z.number()]).transform(String);

/**
 * A price: a number, or a number written as a string with a dot, which
 * Robotistan sends for products whose own currency is TL ("sale_price":"10",
 * 2026-11-08). A comma decimal or anything else is still a format change.
 */
const price = z
  .union([z.number(), z.string().regex(/^\d+(\.\d+)?$/, "expected a number, or a number as text with a dot decimal")])
  .transform(Number)
  .pipe(z.number().nonnegative());

export const RawTsoftProduct = z
  .looseObject({
    id,
    name: z.string(),
    /** The shop's stock code. */
    code: z.string().min(1),
    /** Unit price without VAT, in currency_target. Left out for products out of stock (see below). */
    sale_price: price.nullish(),
    /** Unit price with VAT, in currency_target: what the page shows. Left out like sale_price. */
    total_sale_price: price.nullish(),
    /** Price with VAT before any discount. */
    total_base_price: price.nullish(),
    /** VAT rate in percent. */
    vat: z.number().nonnegative(),
    /** Units in stock. Shops enter 99999 for "plenty" (see TSOFT_UNCOUNTED_STOCK). */
    quantity: z.number(),
    /** Only some shops send it (Direnç.net does, Robotistan does not). */
    available: z.boolean().nullish(),
    /** Path of the product page, with or without a leading slash. */
    url: z.string().min(1),
    /** The product's own base currency; prices are already converted to currency_target. */
    currency: z.string().nullish(),
    /** The currency prices are in: "TL", "USD", "EUR". */
    currency_target: z.string().min(1),
    brand: z.string().nullish(),
    model: z.string().nullish(),
    category: z.string().nullish(),
    category_path: z.string().nullish(),
  })
  .superRefine((product, context) => {
    // Out-of-stock products come without any price (Robotistan, 2026-11-08);
    // a product in stock without one means the format changed.
    if (product.quantity <= 0) return;
    for (const field of ["sale_price", "total_sale_price"] as const) {
      if (product[field] == null) context.addIssue({ code: "custom", path: [field], message: "expected a price for a product in stock" });
    }
  });
export type RawTsoftProduct = z.infer<typeof RawTsoftProduct>;

/** Stock figures at or above this are a placeholder shops type for "in stock", not a count. */
export const TSOFT_UNCOUNTED_STOCK = 99999;
