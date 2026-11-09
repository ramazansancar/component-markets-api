import { z } from "zod";

/**
 * What Radikal Solar's market sends (market.radikalsolar.com, its own Next.js
 * storefront; 2026-11-09).
 *
 * robots.txt disallows the search page (/arama) and /api/, but lists every
 * product in the sitemap and leaves product pages open, so a search matches
 * the query against the sitemap's product addresses and reads the best few
 * product pages. (It also allows /api/merchant-feed/, a feed whose address
 * was not found.)
 *
 * Each product page has a schema.org Product:
 *   { name, sku, brand: { name }, offers: { price: "4190.53", priceCurrency: "TRY", availability: ".../OutOfStock" },
 *     additionalProperty: [{ name: "Şarj akımı", value: "20 A" }, ...] }
 * Its price is with VAT: the page shows "₺3.492,11 + KDV", and 3.492,11 × 1.2 = 4.190,53.
 */

export const SITEMAP_URL = "https://market.radikalsolar.com/sitemap.xml";

/** Product addresses in the sitemap. */
export const PRODUCT_PATH = /^\/urun\/[a-z0-9-]+$/;

export const RawSitemap = z.string().refine((text) => text.includes("<urlset"), "expected a sitemap");

export const RawRadikalProduct = z.looseObject({
  name: z.string().min(1),
  sku: z.union([z.string(), z.number()]).nullish(),
  brand: z.looseObject({ name: z.string().nullish() }).nullish(),
  offers: z.looseObject({
    price: z.union([z.string(), z.number()]).transform((value, context) => {
      const amount = Number(value);
      if (!Number.isFinite(amount) || amount < 0) {
        context.addIssue({ code: "custom", message: "expected a price" });
        return z.NEVER;
      }
      return amount;
    }),
    priceCurrency: z.string().regex(/^[A-Z]{3}$/),
    availability: z.string().nullish(),
  }),
});
export type RawRadikalProduct = z.infer<typeof RawRadikalProduct>;
