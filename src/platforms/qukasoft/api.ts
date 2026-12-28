import { z } from "zod";

/**
 * What Qukasoft storefronts send.
 *
 * Qukasoft (https://www.qukasoft.com) shops render search results on the
 * server at /arama?k=<query> (Akımla, ALPGEN Robotics; 2026-11-09), 24 cards a
 * page. Themes differ but keep these:
 *
 *   <div class="card-product">
 *     <a href="https://shop/product" class="c-p-i-link" title="Name">
 *     <s class="list-price">1.331,18 TL</s>         before a discount (a div on some themes)
 *     <div class="sale-price">1.277,30 TL</div>     the price
 *     <a onclick="addCart(9282, 'card')" class="btn btn-cart disabled"> Stokta Yok </a>
 *
 * Some themes have no cart button on the card, and then it says nothing about
 * stock. A shop can write its own card template instead (RobotDepom), each
 * card followed by its own <style> block:
 *
 *   <div class="product-card">
 *     <h4 class="product-title"><a href="https://shop/product">Name</a></h4>
 *     <div class="product-price"> 110,00 TL </div>
 *     <button class="add-btn" onclick="addCart(53, 'card')"> Sepete Ekle </button>
 *
 * Results come newest first; the other orders (best sellers, name, price) are
 * no closer to the query. The pager links the next pages (2026-11-10):
 *
 *   <ul class="pagination">
 *     <li class="page-item active "><a class="page-link" href="javascript:;">1</a></li>
 *     <li class="page-item "><a class="page-link" href="https://shop/tumu-c-0?k=sensör&amp;sayfa=2">2</a></li>
 *     ... the last page (Voltaj "sensör": 41)
 *
 * Akımla, scrolling for more, lists only the next page and writes its number
 * as pageing, twice: "?fiyat=hepsi&amp;siralama=en-yeniler&amp;pageing=1&amp;list=0&amp;k=arduino&amp;pageing=2".
 *
 * Product pages have a schema.org Product.
 */

/** Match the card class as a whole token, including shops with additional theme classes. */
export const CARD_START = /<(?:div|article)\b[^>]*\sclass="(?:[^"]*\s)?(card-product|product-card|nv-card)(?=\s|")[^"]*"[^>]*>/g;

/** In every page's asset addresses, with results or without: a page without it is not this platform's. */
export const PLATFORM_MARK = "/template/smart";

/**
 * How a shop writes its amounts: "tr" is "1.277,30 TL", "en" is "1,277.30 TL"
 * (Voltaj, Pil Dünyası). The shop's setting, not guessed: "1.234 TL" reads
 * either way.
 */
export type NumberFormat = "tr" | "en";

const MONEY: Record<NumberFormat, { pattern: RegExp; example: string; group: RegExp; decimal: string }> = {
  tr: { pattern: /^\d{1,3}(?:\.\d{3})*(?:,\d+)?\s*TL$|^\d+(?:,\d+)?\s*TL$/, example: "1.234,56 TL", group: /\./g, decimal: "," },
  en: { pattern: /^\d{1,3}(?:,\d{3})*(?:\.\d+)?\s*TL$|^\d+(?:\.\d+)?\s*TL$/, example: "1,234.56 TL", group: /,/g, decimal: "." },
};

const priceExpectation = (format: NumberFormat) => `expected an amount in TL, written like ${MONEY[format].example}`;

const money = (format: NumberFormat) => {
  const { pattern, group, decimal } = MONEY[format];
  return z
    .string()
    .regex(pattern, priceExpectation(format))
    .transform((text) =>
      Number(
        text
          .replace(/\s*TL$/, "")
          .replace(group, "")
          .replace(decimal, ".")
      )
    );
};

/** One card, as read by the adapter's extractor; fields the card lacks are null. */
export const qukasoftCard = (format: NumberFormat) =>
  z.object({
    id: z.string().nullable(),
    name: z.string().min(1),
    url: z.url(),
    // Only a recognised, disabled coming-soon card can have no price.
    price: z.union([money(format), z.object({ comingSoon: z.literal(true) }).transform(() => null)], { error: priceExpectation(format) }),
    listPrice: money(format).nullable(),
    /** null: the card has no cart button, and says nothing about stock. */
    inStock: z.boolean().nullable(),
    /** What the price is for, when the card says ("1.905,61 TL / kilogram"): "kilogram". */
    unit: z.string().min(1).nullable(),
  });
export const RawQukasoftCard = qukasoftCard("tr");
export type RawQukasoftCard = z.infer<typeof RawQukasoftCard>;
