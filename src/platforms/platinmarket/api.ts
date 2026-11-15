import { z } from "zod";

/**
 * What PlatinMarket storefronts send.
 *
 * PlatinMarket (https://www.platinmarket.com) shops render search results on
 * the server, in ISO-8859-9, with the platform's default theme ("sirius-rui"
 * on Komponentci and Domirobot, 2026-11-08). The page is
 * `/arama?tip=1&kat=0&word=<query>`, 20 products a page. Each product is a
 * card:
 *
 *   <div class="position-relative urun_ic card ...">
 *     <a class="... urun_ismi urun_ismi_46490" href="/ardumoto-...-pmu46490" title="ArduMoto ...">
 *     <div class="urun_fiyati">13,09&nbsp;<span>USD + KDV<span></div>       price in the product's currency
 *     <div class="indirimsiz_urun_fiyati ..."><strike>18,48 USD + KDV</strike></div>   before a discount
 *     <div class="urun_kdvdahil_fiyati">790,16&nbsp;<span>TL</span></div>   with VAT, in TL
 *     <a class="addToCart ...">Sepete Ekle</a>
 *
 * Another theme (Enerji Paneli, 2026-11-09) wraps each product in a plain
 * <div class="urun">, links it as `urun_ismi_280`, and shows only TL prices with
 * VAT: `urun_kdvdahil_fiyati`, and `indirimsiz_urun_kdvdahil_fiyati` before a
 * discount. Its cart button is `urun_sepete_ekle`, and a
 * product out of stock has `urun_stok_yok` and no price.
 *
 * robots.txt disallows `/arama` for every crawler; the user's decision for
 * this project is that search pages are read anyway, politely (see the
 * provider guides).
 */

/** Where the result list sits; on every search page, with results or without. */
export const RESULT_LIST_MARKER = 'class="urunler_main"';

/** Where each product card starts: the default theme first, since it nests its cards in the other theme's wrapper. */
export const CARD_STARTS = [/<div class="position-relative urun_ic card[^"]*">/g, /<div class="urun">/g];

/** "1.234,56" as written on the page. */
const turkishAmount = z
  .string()
  .regex(/^\d{1,3}(?:\.\d{3})*(?:,\d+)?$|^\d+(?:,\d+)?$/, "expected an amount written like 1.234,56")
  .transform((text) => Number(text.replace(/\./g, "").replace(",", ".")));

const money = z.object({ amount: turkishAmount, currency: z.string().min(1) });

/** One card, as read by the adapter's extractor; fields the card lacks are null. */
export const RawPlatinCard = z
  .object({
    id: z.string().regex(/^\d+$/, "expected the product's number"),
    name: z.string().min(1),
    /** Path of the product page, ending in -pmu<id>. */
    path: z.string().startsWith("/"),
    /** The price in the product's own currency, as the card shows it; absent from some themes. */
    price: money.extend({ plusVat: z.boolean() }).nullable(),
    /** The price before a discount, same currency and basis as price. */
    listPrice: money.extend({ plusVat: z.boolean() }).nullable(),
    /** The price with VAT, in TL. A card marked out of stock shows none (Enerji Paneli). */
    priceWithVat: money.nullable(),
    /** The price with VAT before a discount, on themes that show it instead of listPrice. */
    listPriceWithVat: money.nullable(),
    hasAddToCart: z.boolean(),
    lowStock: z.boolean(),
    sameDayShipping: z.boolean(),
    freeShipping: z.boolean(),
    outOfStock: z.boolean(),
    /** The card shows no price, and this one comes from its tracking data. */
    priceHidden: z.boolean(),
    /** "Fiyat Sorunuz" (urun_fiyati_yok) where the price would be: sold by quote. */
    priceOnRequest: z.boolean(),
  })
  .superRefine((card, context) => {
    if (!card.priceWithVat && !card.outOfStock && !card.priceOnRequest) {
      context.addIssue({ code: "custom", path: ["priceWithVat"], message: "expected a price on a card not marked out of stock" });
    }
  });
export type RawPlatinCard = z.infer<typeof RawPlatinCard>;

/**
 * GET /ajax/product/<id>, which the shop's product page calls: the product's
 * own price without VAT, and the stock count no card or page shows. Served in
 * ISO-8859-9. Only what the adapter reads.
 */
export const RawPlatinProduct = z.looseObject({
  pro_STOCK_CODE: z.string().nullish(),
  pro_MARKA: z.string().nullish(),
  pro_PRICE: z.number().nonnegative(),
  pro_STOCK: z.number(),
  pro_CURRENCY: z.string().min(1),
  pro_KDV: z.number().min(0).max(100),
  pro_BARCODE: z.string().nullish(),
  pro_VARIANTS: z.array(z.unknown()).nullish(),
});
export type RawPlatinProduct = z.infer<typeof RawPlatinProduct>;
