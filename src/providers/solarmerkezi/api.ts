import { z } from "zod";

/**
 * What Solar Merkezi sends: its own Next.js storefront, rendered on the server
 * (2026-11-09). The search page `/arama?q=<query>` lists products as cards,
 * each twice (two layouts), in an <article>:
 *
 *   <span ...>Stokta</span>                                 stock badge
 *   <span class="... text-brand-700 ...">Mexxsun</span>     brand
 *   <h3><a href="/mexxsun/mpk8-60a-mppt-12-24-48v">Mexxsun (MPK8) 60A MPPT ...</a></h3>
 *   Model: <span>RG060.18MPMX.006</span>                    the maker's model, also the page's mpn
 *   <span class="tabular ...">7.733<span>,18 TL</span></span> <span>KDV Dahil</span>
 *   or <p>Fiyat için arayınız</p>                          price on request
 *
 * robots.txt allows search and product pages and disallows /api/, which is
 * not used.
 */

export const CARD_START = /<article class="group relative flex h-full[^"]*">/g;

/** On the search page with results or without. */
export const SEARCH_MARK = 'action="/arama"';

const amount = z
  .string()
  .regex(/^\d{1,3}(?:\.\d{3})*(?:,\d+)?$|^\d+(?:,\d+)?$/, "expected an amount written like 1.234,56")
  .transform((text) => Number(text.replace(/\./g, "").replace(",", ".")));

export const RawSolarMerkeziCard = z
  .object({
    path: z.string().startsWith("/"),
    name: z.string().min(1),
    brand: z.string().nullable(),
    model: z.string().nullable(),
    price: amount.nullable(),
    listPrice: amount.nullable(),
    /** "KDV Dahil" beside the price. */
    vatLabel: z.string().nullable(),
    priceOnRequest: z.boolean(),
    stockBadge: z.string().nullable(),
  })
  .superRefine((card, context) => {
    if (card.price === null && !card.priceOnRequest) {
      context.addIssue({ code: "custom", path: ["price"], message: "expected a price, or the price-on-request note" });
    }
    if (card.price !== null && card.vatLabel !== "KDV Dahil") {
      context.addIssue({ code: "custom", path: ["vatLabel"], message: 'expected "KDV Dahil" beside the price' });
    }
  });
export type RawSolarMerkeziCard = z.infer<typeof RawSolarMerkeziCard>;
