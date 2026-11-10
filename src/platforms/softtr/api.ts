import { z } from "zod";

/**
 * What softtr storefronts send (Jet Solar, 2026-11-09; Robotronik, 2026-11-10; PHP).
 *
 * The search page `index.php?pagename=search&q=<query>` lists products as cards:
 *
 *   <div class="column4 column-left urun-list">
 *     <div class="ucretsiz-kargo ...">Aynı Gün Kargo</div>              a badge
 *     <div class="urun-indirim ...">%25</div>                           a discount
 *     <div class="urun-tukendi ...">Tükendi</div>                       sold out (Robotronik)
 *     <div onclick="HemenAL(33201 , 'Name' , 1 , 'tr'); ...">Sepete Ekle</div>
 *     <a href="../../<slug>"><img alt="Full name" ...></a>
 *     <a href="../../<slug>" class="... urun-title ...">Name, cut to fit…</a>
 *     <div class="... urun-fiyat1 ..."> 210,747.60&nbsp;TL </div>       before the discount
 *     <div class="... urun-fiyat ..."> 18,500.00&nbsp;TL </div>          English number format
 *
 * Robomil's cards start `<div class="column3 column-left urun-list">` (100 a
 * page; 2026-11-10), otherwise the same.
 *
 * Robotronik writes the sign first ("₺&nbsp;236.34"). A sold-out card keeps
 * its cart button, so only the badge says it is sold out. A card without the
 * cart button and price is sold by quote ("Özel Teklif"). The product page
 * shows the price "Kdv Dahil" and a schema.org Product; Robotronik's also
 * "Kalan Stok Miktarı: <span class="kalan-stok-sayi">9 </span>".
 */

export const CARD_START = /<div class="column[34] column-left urun-list">/g;

/** On every page of the platform's storefront. */
export const PLATFORM_MARK = "pagename=";

/** "18,500.00 TL", or "₺ 236.34", as the page writes it. */
const money = z
  .string()
  .regex(
    /^\d{1,3}(?:,\d{3})*(?:\.\d+)?\s*(?:TL|₺)$|^₺\s*\d{1,3}(?:,\d{3})*(?:\.\d+)?$/,
    "expected an amount in TL, written like 18,500.00 TL"
  )
  .transform((text) => Number(text.replace(/\s*(?:TL|₺)\s*/g, "").replace(/,/g, "")));

export const RawSofttrCard = z
  .object({
    id: z.string().nullable(),
    name: z.string().min(1),
    path: z.string().min(1),
    price: money.nullable(),
    listPrice: money.nullable(),
    hasCartButton: z.boolean(),
    soldOut: z.boolean(),
    badge: z.string().nullable(),
  })
  .superRefine((card, context) => {
    if (card.price === null && card.hasCartButton) {
      context.addIssue({ code: "custom", path: ["price"], message: "expected a price on a card with a cart button" });
    }
  });
export type RawSofttrCard = z.infer<typeof RawSofttrCard>;
