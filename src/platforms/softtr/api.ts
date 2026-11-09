import { z } from "zod";

/**
 * What softtr storefronts send (Jet Solar, 2026-11-09; PHP).
 *
 * The search page `index.php?pagename=search&q=<query>` lists products as cards:
 *
 *   <div class="column4 column-left urun-list">
 *     <div class="ucretsiz-kargo ...">Aynı Gün Kargo</div>              a badge
 *     <div onclick="HemenAL(33201 , 'Name' , 1 , 'tr'); ...">Sepete Ekle</div>
 *     <a href="../../<slug>"><img alt="Full name" ...></a>
 *     <a href="../../<slug>" class="... urun-title ...">Name, cut to fit…</a>
 *     <div class="... urun-fiyat ..."> 18,500.00&nbsp;TL </div>          English number format
 *
 * A card without the cart button and price is sold by quote ("Özel Teklif").
 * The product page shows the price "Kdv Dahil" and a schema.org Product.
 */

export const CARD_START = /<div class="column4 column-left urun-list">/g;

/** On every page of the platform's storefront. */
export const PLATFORM_MARK = "pagename=";

/** "18,500.00 TL" as the page writes it. */
const money = z
  .string()
  .regex(/^\d{1,3}(?:,\d{3})*(?:\.\d+)?\s*(?:TL|₺)$/, "expected an amount in TL, written like 18,500.00 TL")
  .transform((text) => Number(text.replace(/\s*(?:TL|₺)$/, "").replace(/,/g, "")));

export const RawSofttrCard = z
  .object({
    id: z.string().nullable(),
    name: z.string().min(1),
    path: z.string().min(1),
    price: money.nullable(),
    hasCartButton: z.boolean(),
    badge: z.string().nullable(),
  })
  .superRefine((card, context) => {
    if (card.price === null && card.hasCartButton) {
      context.addIssue({ code: "custom", path: ["price"], message: "expected a price on a card with a cart button" });
    }
  });
export type RawSofttrCard = z.infer<typeof RawSofttrCard>;
