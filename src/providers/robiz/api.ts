import { z } from "zod";

/**
 * Robiz's product file, published by the shop for dealers and bots:
 * https://robiz.net/veri/ (rules), https://robiz.net/veri/urunler.json (file,
 * format version 2, about 2000 products, renewed every 30 minutes; checked
 * 2026-11-09). The shop asks clients to use it instead of reading HTML pages:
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

export const RawRobizProduct = z
  .looseObject({
    id: z.number(),
    /** The shop's own code; barcodes of every type often just repeat it. */
    rbz_kodu: z.string().nullable(),
    barkodlar: z.array(barcode).nullish(),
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
  })
  .superRefine((product, context) => {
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
