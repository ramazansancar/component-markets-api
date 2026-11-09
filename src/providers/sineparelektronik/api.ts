import { z } from "zod";

/**
 * What Sinepar Elektronik sends: its own PHP storefront (2026-11-09). The
 * search page `/arama-sonuclari?s=<query>` lists 24 products a page as cards:
 *
 *   <div class="product">
 *     <div class="product-label"><span class="discount"> %-90</span></div>
 *     <h2 class="product-name"><a href="https://shop/urun/..." title="Name">Name</a></h2>
 *     <div class="product-price-box"><span class="old-price">9,99 ₺</span>   before a discount
 *       <span class="product-price">170,98 ₺</span></div>
 *     <a href="https://shop/uye-giris" class="addtocart"> Sepete Ekle </a>   on every card, to the sign-in page
 *
 * Cards say nothing about stock. The product page does, in
 * <p class="availability">: "Stok Kodu : AL-AA139 (440)" and
 * "Stok Durumu : Stokta Var". Its search matches letters exactly: "direnc"
 * finds nothing, "direnç" 35 pages.
 */

/** On the search page with results or without (an empty list). */
export const SEARCH_MARK = '<ul class="products-grid';

export const CARD_START = '<div class="product">';

const amount = z
  .string()
  .regex(/^\d{1,3}(?:\.\d{3})*,\d{2} ₺$/, "expected an amount written like 1.234,56 ₺")
  .transform((text) => Number(text.replace(" ₺", "").replace(/\./g, "").replace(",", ".")));

export const RawSineparCard = z.object({
  url: z.url(),
  name: z.string().min(1),
  price: amount,
  listPrice: amount.nullable(),
});
export type RawSineparCard = z.infer<typeof RawSineparCard>;
