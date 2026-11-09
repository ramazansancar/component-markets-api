import { z } from "zod";

/**
 * What Türkiye Solar Market sends: an estorepark (ASP.NET) shop, 2026-11-09.
 *
 * `GET /arama/ara?key=<query>&count=<n>` with `x-requested-with: XMLHttpRequest`
 * answers JSON, every match in the shop's order: name, brand, stock, stock code,
 * address. Its `SiralamaFiyat` is a sort key, not a price: mostly without VAT
 * and with VAT on some products, and nothing in the list says which. It is used
 * only to see that a product has a price at all.
 *
 * The same address without that header is the page people see, 32 cards a page
 * (`&page=2`), the same products in nearly the same order (measured: not
 * identical, and a product can appear on two pages): `28.180,20 TL` beside
 * `+ KDV`, or "Stokta yok" and no price. Those cards are where search prices
 * come from.
 *
 * The product page carries the whole product in `this.modelData = {...}`, which
 * Vue draws in the browser: the amount in the currency it is priced in, the VAT
 * rate, the price with VAT even when the product is out of stock.
 */

export const CARDS_PER_PAGE = 32;

export const RawProduct = z.looseObject({
  UrunAdi: z.string().min(1),
  SefUrl: z.string().min(1),
  Marka: z.string().nullable(),
  Stok: z.number(),
  /** Often the maker's code, sometimes the product's name again. */
  StokKodu: z.string().nullable(),
  OlcuBirimi: z.string().nullable(),
  SiralamaFiyat: z.number(),
});
export type RawProduct = z.infer<typeof RawProduct>;

export const RawSearchList = z.array(z.unknown());

const amount = z
  .string()
  .regex(/^\d{1,3}(?:\.\d{3})*(?:,\d+)?$|^\d+(?:,\d+)?$/, "expected an amount written like 1.234,56")
  .transform((text) => Number(text.replace(/\./g, "").replace(",", ".")));

export const RawCard = z
  .object({
    path: z.string().startsWith("/urunler/"),
    price: amount.nullable(),
    vatLabel: z.string().nullable(),
    outOfStock: z.boolean(),
  })
  .superRefine((card, context) => {
    if (card.price === null && !card.outOfStock) {
      context.addIssue({ code: "custom", path: ["price"], message: 'expected a price, or the "Stokta yok" note' });
    }
    if (card.price !== null && card.vatLabel !== "+ KDV") {
      context.addIssue({ code: "custom", path: ["vatLabel"], message: 'expected "+ KDV" beside the price' });
    }
  });
export type RawCard = z.infer<typeof RawCard>;

/** The parts of `modelData` this adapter reads. */
export const RawModel = z.looseObject({
  UrunAdi: z.string().min(1),
  SefUrl: z.string().min(1),
  Marka: z.string().nullable(),
  StokKodu: z.string().nullable(),
  UrunDetay: z.string().nullable(),
  /** Without VAT, in `DovizCinsi`. */
  BizdekiFiyati: z.number().nonnegative(),
  PiyasaFiyati: z.number().nonnegative(),
  DovizCinsi: z.string().nullable(),
  /** In TL. */
  KDVDahilFiyati: z.number().nonnegative(),
  KDVOrani: z.number().nonnegative(),
  Stok: z.number(),
  Ozellikler: z.array(z.looseObject({ Ozellik: z.string(), Deger: z.string() })).nullable(),
  UrunStokDurumu: z.array(z.looseObject({ StokDurumu: z.string() })).nullable(),
});
export type RawModel = z.infer<typeof RawModel>;
