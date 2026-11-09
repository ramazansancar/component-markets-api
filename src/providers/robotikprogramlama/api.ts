import { z } from "zod";

/**
 * What Robotik Programlama sends: its own ASP.NET Core storefront
 * (2026-11-10). The search page `/ara?query=<query>` lists 12 products a page
 * (more through its "DAHA FAZLA ÜRÜN GÖR" button, `&page=2`) as cards:
 *
 *   <div class="col-6 col-md-4 col-lg-3 product-item-card">
 *     <a href="/Product/Details/827" class="product-link-wrapper">
 *     <h6 class="... product-title">TTP223 Dokunmatik Buton Sensörü ...</h6>
 *     <div class="price-box"> <span ...> 120<sup ...>,00</sup> </span> <span ...>TL</span> </div>
 *     <button onclick="addToCart(827)" class="btn btn-turuncu btn-add-cart shadow-sm" disabled>   sold out
 *
 * The page heads its results with "<n> Ürün Bulundu", 0 included. The product
 * page says "Kdv Dahil Toplam Fiyat", and "BU ÜRÜNÜN STOĞU TÜKENMİŞTİR" on a
 * sold-out product; it has no schema.org data and no product code.
 */

export const CARD_START = '<div class="col-6 col-md-4 col-lg-3 product-item-card">';

/** On the search page with results or without. */
export const SEARCH_MARK = "Ürün Bulundu";

export const RawRobotikCard = z.object({
  id: z.string().regex(/^\d+$/),
  name: z.string().min(1),
  /** "120,00" or "1.250,00", put together from the whole part and the <sup> decimals. */
  price: z
    .string()
    .regex(/^\d{1,3}(?:\.\d{3})*,\d{2}$/, "expected an amount written like 1.234,56")
    .transform((text) => Number(text.replace(/\./g, "").replace(",", "."))),
  soldOut: z.boolean(),
});
export type RawRobotikCard = z.infer<typeof RawRobotikCard>;
