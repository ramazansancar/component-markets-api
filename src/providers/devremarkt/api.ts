import { z } from "zod";

/**
 * What Devremarkt (https://www.devremarkt.com) sends: its own PHP storefront,
 * pages rendered on the server.
 *
 * The search page, `/arama/?s=1&q=<query>` (10 to 12 products a page, `&p=2`
 * for the next), lists each product as a card:
 *
 *   <div class="cat-detail-products-box">
 *     <div class="cat-detail-products-box-h"><a href="arduino-uno-r3-...-P3">Arduino Uno R3 ...</a></div>
 *     <div class="cat-detail-products-box-fiyat-eski"><span id="item-price">863.88</span> TL</div>    before a discount
 *     <div class="cat-detail-products-box-fiyat-mevcut"><span id="item-price">777.50</span> TL</div>  current
 *     or, out of stock: <div class="cat-detail-products-box-fiyat-out button-red ...">Stokta Yok</div>
 *
 * Card prices are without VAT: the product page shows the same 777.50 as
 * "İndirimli Fiyatı" and 933.00 (= 777.50 x 1.20) in its table headed
 * "Toplam fiyat (KDV Dahil)". The same table gives quantity discounts that
 * were the same on every product checked (2026-11-08): 7 % from 10, 10 % from
 * 50, 15 % from 100 units.
 *
 * The live search (`POST /includes/template/helper/live_search.php`) gives
 * names and links only, so it is not used. robots.txt disallows `/*?s=`;
 * this project reads search pages anyway, politely (see the guide).
 */

/** Where the result list sits, on every search page. */
export const RESULT_LIST_MARKER = '<div class="cat-detail-products">';

/** Where each product card starts. */
export const CARD_START = /<div class="cat-detail-products-box">/g;

/** "777.50" or "1,372.22" as written on the cards. */
const amount = z
  .string()
  .regex(/^\d{1,3}(?:,\d{3})*(?:\.\d+)?$|^\d+(?:\.\d+)?$/, "expected an amount written like 1,234.56")
  .transform((text) => Number(text.replace(/,/g, "")));

export const RawDevremarktCard = z
  .object({
    /** Path of the product page relative to the site root, ending in -P<id>. */
    path: z.string().regex(/-P\d+$/, "expected a product path ending in -P<number>"),
    name: z.string().min(1),
    price: amount.nullable(),
    listPrice: amount.nullable(),
    currency: z.string().nullable(),
    outOfStock: z.boolean(),
  })
  .superRefine((card, context) => {
    if (!card.outOfStock && card.price == null)
      context.addIssue({ code: "custom", path: ["price"], message: "expected a price on a card that is not out of stock" });
  });
export type RawDevremarktCard = z.infer<typeof RawDevremarktCard>;

/** Quantity discounts off the unit price, from the product pages' "TOPTAN AVANTAJI" table. */
export const QUANTITY_DISCOUNTS: readonly { from: number; off: number }[] = [
  { from: 10, off: 0.07 },
  { from: 50, off: 0.1 },
  { from: 100, off: 0.15 },
];
