import { z } from "zod";

/**
 * What superKET storefronts send.
 *
 * superKET (https://www.superket.com.tr) shops render search results on the
 * server at \`/arama?k=<query>\` (Akımla, ALPGEN Robotics; 2026-11-09). Themes
 * differ but keep these:
 *
 *   <div class="card-product">
 *     <a href="https://shop/product" class="c-p-i-link" title="Name">
 *     <s class="list-price">1.331,18 TL</s>         before a discount (a div on some themes)
 *     <div class="sale-price">1.277,30 TL</div>     the price
 *     <a onclick="addCart(9282, 'card')" class="btn btn-cart disabled"> Stokta Yok </a>
 *
 * Some themes have no cart button on the card, and then it says nothing about
 * stock. Product pages have a schema.org Product.
 */

export const CARD_START = /<div class="card-product">/g;

/** In every page's asset addresses, with results or without: a page without it is not this platform's. */
export const PLATFORM_MARK = "/template/smart";

/** "1.277,30 TL" as written on the page. */
const money = z
  .string()
  .regex(/^\d{1,3}(?:\.\d{3})*(?:,\d+)?\s*TL$|^\d+(?:,\d+)?\s*TL$/, "expected an amount in TL, written like 1.234,56 TL")
  .transform((text) =>
    Number(
      text
        .replace(/\s*TL$/, "")
        .replace(/\./g, "")
        .replace(",", ".")
    )
  );

/** One card, as read by the adapter's extractor; fields the card lacks are null. */
export const RawSuperketCard = z.object({
  id: z.string().nullable(),
  name: z.string().min(1),
  url: z.url(),
  price: money,
  listPrice: money.nullable(),
  /** null: the card has no cart button, and says nothing about stock. */
  inStock: z.boolean().nullable(),
});
export type RawSuperketCard = z.infer<typeof RawSuperketCard>;
