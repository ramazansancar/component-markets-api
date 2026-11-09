import { z } from "zod";

/**
 * What OpenCart storefronts send.
 *
 * OpenCart (https://www.opencart.com) renders search results on the server at
 * `index.php?route=product/search&search=<query>&limit=<count>`. Themes differ,
 * but the three seen (Acil Komponent, Faz Nötr, LED Ürünleri; 2026-11-09) keep
 * the core's card and price classes:
 *
 *   <div class="product-layout ...">
 *     <h4><a href="...">Name</a></h4>   or   <div class="product-name"><a href="...">Name</a></div>
 *     <span class="price-new">₺212,50</span>     the price the shop leads with
 *     <span class="price-old">₺360,00</span>     before a discount
 *     <span class="price-tax">₺255,00</span>     the same price the other way round on VAT, if shown
 *     cart.add('155',this)  or  cart.add('46045', '2')   the product's number, and its minimum order
 *
 * price-tax is read by its amount, since the label around it varies: above
 * price-new it is the price with VAT (LED Ürünleri), below it the price without
 * (core), and equal to it when price-new is already without VAT (Faz Nötr).
 *
 * The Journal theme adds labels on the picture, <span class="product-label ...">:
 * "Tükendi" (Ankara Batarya Pil), "Out Of Stock" (Güneş Dükkan), "Ön sipariş" and
 * "Ücretsiz Kargo" (CKS Enerji, Spindlemotoru). The cart button stays on a
 * sold-out card, so the button alone does not mean in stock.
 */

/** Where each product card starts. */
export const CARD_START = /<div class="product-layout/g;

/** What a page with results says under them, whatever its theme: "Gösterilen: 1 ile 24 arası". */
export const SHOWING_RESULTS = /Gösterilen:\s*\d+\s*ile\s*[1-9]/;

/** On every page of the shop, with results or without; a page without it is not a search page. */
export const SEARCH_ROUTE = "route=product/search";

const CURRENCIES: Record<string, string> = { TL: "TRY", "₺": "TRY", $: "USD", USD: "USD", "€": "EUR", EUR: "EUR" };

/** "₺3.021,67", "$0,55", "3.332,32TL + KDV", "Vergiler Hariç: 563,40TL", "₺30,00 KDV Dahil". */
const MONEY =
  /^(?:[^\d$€₺]*:\s*)?(₺|\$|€)?\s*(\d{1,3}(?:\.\d{3})*(?:,\d+)?|\d+(?:,\d+)?)\s*(TL|₺|USD|EUR|\$|€)?\s*(\+\s*KDV)?(?:\s*KDV Dahil)?$/i;

const money = z.string().transform((text, context) => {
  const match = MONEY.exec(text.trim());
  const currency = match && CURRENCIES[(match[1] ?? match[3] ?? "").toUpperCase()];
  if (!match || !currency) {
    context.addIssue({ code: "custom", message: "expected an amount with its currency, written like ₺1.234,56" });
    return z.NEVER;
  }
  return { amount: Number(match[2]!.replace(/\./g, "").replace(",", ".")), currency, plusVat: Boolean(match[4]) };
});
export type RawMoney = z.output<typeof money>;

/** One card, as read by the adapter's extractor; fields the card lacks are null. */
export const RawOpenCartCard = z.object({
  name: z.string().min(1),
  url: z.string().min(1),
  price: money,
  listPrice: money.nullable(),
  otherPrice: money.nullable(),
  sku: z.string().nullable(),
  brand: z.string().nullable(),
  productId: z.string().nullable(),
  minimum: z.number().nullable(),
  hasCartButton: z.boolean(),
  outOfStock: z.boolean(),
  preOrder: z.boolean(),
  freeShipping: z.boolean(),
});
export type RawOpenCartCard = z.infer<typeof RawOpenCartCard>;
