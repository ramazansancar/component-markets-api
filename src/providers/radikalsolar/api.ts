import { z } from "zod";

/**
 * What Radikal Solar's market sends (market.radikalsolar.com, its own Next.js
 * storefront; 2026-11-09).
 *
 * The search page `/arama?q=<query>` renders on the server and carries its
 * products in the page's flight data (`self.__next_f.push`), as "products":
 *
 *   { id, sku: "ELZ-1411001", slug, name, brandName, categoryName,
 *     pricing: { currency: "USD", sellingPrice: 81.25, taxRatePct: 20, priceIncludesTax: true },
 *     salesUnit: "adet", attributes: { maxChargeCurrentA: 20, ... }, inStock: false }
 *
 * Prices are kept in the product's currency (USD); the product page shows the
 * shop's TL conversion. inStock is left out on some products.
 */

export const RawRadikalProduct = z.looseObject({
  sku: z.string().nullish(),
  slug: z.string().min(1),
  name: z.string().min(1),
  brandName: z.string().nullish(),
  categoryName: z.string().nullish(),
  pricing: z.looseObject({
    currency: z.string().regex(/^[A-Z]{3}$/),
    sellingPrice: z.number().nonnegative(),
    taxRatePct: z.number().min(0).max(100),
    priceIncludesTax: z.boolean(),
  }),
  salesUnit: z.string().nullish(),
  inStock: z.boolean().nullish(),
});
export type RawRadikalProduct = z.infer<typeof RawRadikalProduct>;
