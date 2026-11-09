import { z } from "zod";

/**
 * What AKINSOFT E-Ticaret storefronts send (BBC Elektronik, 2026-11-10;
 * ASP.NET, theme `standartv2`).
 *
 * The search page `/arama/?src=<query>` lists 24 products as cards:
 *
 *   <div class="p-0 productItem col-xl-4 ...">
 *     <meta content="/category/prd-lm358-smd-entegre-devre-soic-8-bbc04251" />    the address
 *     <strong title="LM358 SMD Entegre Devre SOIC-8">...</strong>
 *     <small class="productItemBrand text-center">Diğer</small>
 *     <small class="productItemStockCode text-center">Stok Kodu: BBC04251</small>
 *     <div class="productPrice"> <meta content="12.12" /> <meta content="TRY" />
 *       <div class="row Etiket"> <b>KDV Dahil</b>
 *       <p class="calcDisPrice">12,12 TL</p>
 *     <button class="basket-add" data-basket-add="true" data-basket-id="2882"> Sepete Ekle
 *
 * A sold-out card has <div class="notinStock"><span>TÜKENDİ</span></div>
 * and its cart button hidden; <div class="freeCargo"> marks free shipping.
 * A search with one match answers with a redirect to that product's page.
 * The product page has a schema.org Product, the price with its label, the
 * VAT rate ("KDV : %20") and a stock word ("Stok Miktarı: Stokta Var").
 */

export const CARD_START = /<div class="p-0 productItem /g;

/** In every page of the platform's storefront. */
export const PLATFORM_MARK = 'content="AKINSOFT';

/** A product page, as a search with one match lands on. */
export const PRODUCT_PAGE_MARK = 'detail="priceArea"';

/** The price label a card or product page carries. Only this one has been seen. */
export const PRICE_LABEL = "KDV Dahil";

const shown = z
  .string()
  .regex(/^\d{1,3}(?:\.\d{3})*,\d{2} TL$/, "expected an amount written like 1.234,56 TL")
  .transform((text) => Number(text.replace(" TL", "").replace(/\./g, "").replace(",", ".")));

export const RawAkinsoftCard = z
  .object({
    id: z.string().regex(/^\d+$/).nullable(),
    path: z.string().startsWith("/"),
    name: z.string().min(1),
    brand: z.string().nullable(),
    code: z.string().min(1).nullable(),
    /** The machine-readable price the card states in a meta element. */
    price: z.coerce.number().positive(),
    currency: z.literal("TRY"),
    /** The same price as shown, which must agree. */
    shownPrice: shown,
    label: z.literal(PRICE_LABEL),
    /** <div class="notinStock"><span>TÜKENDİ</span></div>, the cart button hidden. */
    soldOut: z.boolean(),
    /** <div class="freeCargo"><span> Ücretsiz Kargo </span></div>. */
    freeShipping: z.boolean(),
  })
  .superRefine((card, context) => {
    if (Math.abs(card.price - card.shownPrice) >= 0.005) {
      context.addIssue({ code: "custom", path: ["shownPrice"], message: "expected the shown price to equal the card's stated price" });
    }
  });
export type RawAkinsoftCard = z.infer<typeof RawAkinsoftCard>;
