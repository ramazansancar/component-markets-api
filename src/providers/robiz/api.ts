import { z } from "zod";

/**
 * Robiz's product file, published by the shop for dealers and bots:
 * https://robiz.net/veri/ (rules), https://robiz.net/veri/urunler.json (file,
 * format version 3, about 2000 products, renewed every 30 minutes; checked
 * 2026-11-15). The shop asks clients to use it instead of reading HTML pages:
 *
 *   - at most once every 15 minutes, as a conditional request
 *   - a User-Agent of the form <Name>Bot/1.0 (+https://<site>)
 *   - on 429 wait for Retry-After and try once; when it happens again double the wait, up to an hour
 */

export const FEED_URL = "https://robiz.net/veri/urunler.json";

export const RawRobizFeed = z.looseObject({
  urunler: z.array(z.unknown()),
});

const barcode = z.looseObject({ tur: z.string(), deger: z.string() });

/** "min_adet ve uzeri alimda birim fiyat": the unit price from that quantity up, as a guest sees it on the product page. */
const quantityPrice = z.looseObject({
  min_adet: z.number().int().min(2),
  kdv_dahil: z.number().positive(),
  kdv_haric: z.number().positive(),
});

export const RawRobizProduct = z
  .looseObject({
    id: z.number(),
    /** The shop's own code; barcodes of every type often just repeat it. */
    rbz_kodu: z.string().nullable(),
    barkodlar: z.array(barcode).nullish(),
    /** The shop's own name for the product in its accounts, not a maker's part number (format version 3). */
    model: z.string().nullish(),
    ad: z.string().min(1),
    marka: z.string().nullish(),
    kategoriler: z.array(z.string()).nullish(),
    /** null on a discontinued product. */
    adres: z.url().nullable(),
    /** Products the shop's site shows as nearly sold out are stok_yok here too. */
    durum: z.enum(["satista", "stok_yok", "kapali"]),
    /** "Stok Var", "Stok Yok", "10-15 Gün", "Ön Sipariş 15 Gün". */
    stok_metni: z.string().nullable(),
    /** What a guest sees for one piece; null on a discontinued product. */
    fiyat: z
      .looseObject({
        kdv_dahil: z.number().positive(),
        kdv_haric: z.number().positive(),
        para_birimi: z.string().regex(/^[A-Z]{3}$/),
      })
      .nullable(),
    /**
     * Quantity prices, an empty list when there are none (format version 3).
     * The shop: products from China get a discount for quantity, those from
     * the West do not.
     */
    adet_indirimi: z.array(quantityPrice).nullish(),
  })
  .superRefine((product, context) => {
    for (const [index, tier] of (product.adet_indirimi ?? []).entries()) {
      if (tier.kdv_dahil < tier.kdv_haric) {
        context.addIssue({
          code: "custom",
          path: ["adet_indirimi", index, "kdv_dahil"],
          message: "expected the price with VAT not to be below the one without",
        });
      }
    }
    if (product.durum === "kapali") return;
    if (!product.adres) context.addIssue({ code: "custom", path: ["adres"], message: "expected an address on a product on sale" });
    if (!product.fiyat) context.addIssue({ code: "custom", path: ["fiyat"], message: "expected a price on a product on sale" });
    if (product.fiyat && product.fiyat.kdv_dahil < product.fiyat.kdv_haric) {
      context.addIssue({
        code: "custom",
        path: ["fiyat", "kdv_dahil"],
        message: "expected the price with VAT not to be below the one without",
      });
    }
  });
export type RawRobizProduct = z.infer<typeof RawRobizProduct>;
