import { z } from "zod";

/**
 * What Gezegen Solar sends: its own PHP storefront (2026-11-09). The search
 * page `/arama?q=<query>` lists 24 products a page as cards:
 *
 *   <div class="el-kart"> or <div class="el-kart el-kart-tukendi">
 *   <span class="el-kart-etiket">Carspa</span>                      brand
 *   <a class="el-kart-ad" href="/600-watt-...">600 WATT ...</a>
 *   <span class="el-tukendi">Tükendi</span>
 *   <del>255.907,80 TL</del> <ins class="el-indirimli">238.656,60 TL
 *     <small>&rsquo;den başlayan</small></ins>                      a starting price
 *
 * The search box's own `/ajax/arama?q=` gives the total and eight products at
 * most, without brand or stock, so the page is read.
 *
 * The product page says "KDV dahil" beside the price (`id="udFiyat"`), and its
 * stock in `<div class="ud-stok ...">`: "✓ Stokta", "✓ Stokta — son 2 ürün",
 * "Bu ürün şu anda stokta yok."
 */

/** The start of a card, in either form. Other classes (`el-kart-ic`) have more after the name. */
export const CARD_START = /<div class="el-kart(?: [^"]*)?">/;

/** On the search page with results or without. */
export const SEARCH_MARK = 'class="liste-baslik"';

const amount = z
  .string()
  .regex(/^\d{1,3}(?:\.\d{3})*(?:,\d+)?$|^\d+(?:,\d+)?$/, "expected an amount written like 1.234,56")
  .transform((text) => Number(text.replace(/\./g, "").replace(",", ".")));

export const RawGezegenCard = z.object({
  path: z.string().startsWith("/"),
  name: z.string().min(1),
  brand: z.string().nullable(),
  price: amount,
  listPrice: amount.nullable(),
  priceFrom: z.boolean(),
  soldOut: z.boolean(),
});
export type RawGezegenCard = z.infer<typeof RawGezegenCard>;
