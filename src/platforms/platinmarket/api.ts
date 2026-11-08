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
 * robots.txt disallows `/arama` for every crawler; the user's decision for
 * this project is that search pages are read anyway, politely (see the
 * provider guides).
 */

/** Where the result list sits; on every search page, with results or without. */
export const RESULT_LIST_MARKER = 'class="urunler_main"';

/** Where each product card starts. */
export const CARD_START = /<div class="position-relative urun_ic card[^"]*">/g;

/** "1.234,56" as written on the page. */
const turkishAmount = z
  .string()
  .regex(/^\d{1,3}(?:\.\d{3})*(?:,\d+)?$|^\d+(?:,\d+)?$/, "expected an amount written like 1.234,56")
  .transform((text) => Number(text.replace(/\./g, "").replace(",", ".")));

const money = z.object({ amount: turkishAmount, currency: z.string().min(1) });

/** One card, as read by the adapter's extractor; fields the card lacks are null. */
export const RawPlatinCard = z.object({
  id: z.string().regex(/^\d+$/, "expected the product's number"),
  name: z.string().min(1),
  /** Path of the product page, ending in -pmu<id>. */
  path: z.string().startsWith("/"),
  /** The price in the product's own currency, as the card shows it. */
  price: money.extend({ plusVat: z.boolean() }),
  /** The price before a discount, same currency and basis as price. */
  listPrice: money.extend({ plusVat: z.boolean() }).nullable(),
  /** The price with VAT, in TL. */
  priceWithVat: money,
  hasAddToCart: z.boolean(),
  lowStock: z.boolean(),
  sameDayShipping: z.boolean(),
});
export type RawPlatinCard = z.infer<typeof RawPlatinCard>;
