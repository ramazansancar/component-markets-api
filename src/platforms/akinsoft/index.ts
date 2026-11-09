import { isNoBrand } from "@/core/brand.js";
import { ProviderSchemaError } from "@/core/errors.js";
import { decodeEntities } from "@/core/html.js";
import { rankByQuery } from "@/core/rank.js";
import { priceBreak, TR_STANDARD_VAT } from "@/core/vat.js";
import { detailsFromPage, type ProductPageShape } from "@/providers/details.js";
import { parseItems } from "@/providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule, Vat } from "@/providers/types.js";
import { CARD_START, PLATFORM_MARK, PRODUCT_PAGE_MARK, RawAkinsoftCard } from "./api.js";

export interface AkinsoftShop {
  meta: ProviderMeta;
  /** Origin of the storefront, e.g. https://bbcelektronik.com */
  baseUrl: string;
  /** Spacing between requests to the shop, in ms. Default 1500. */
  intervalMs?: number;
}

/** The description tab. */
const PRODUCT_PAGE: ProductPageShape = { description: ["nav-description"] };

const textOf = (html: string): string =>
  decodeEntities(html.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

/** The two meta elements that open a price block: amount, then currency. */
const statedPrice = (block: string) => {
  const [amount, currency] = [...block.matchAll(/<meta content="([^"]*)" \/>/g)].map((match) => match[1]!);
  return { price: amount ?? null, currency: currency ?? null };
};

/** Each card's fields as found; a card missing something is still returned, so the schema can say what changed. */
const cardsOf = (html: string): unknown[] => {
  const starts = [...html.matchAll(CARD_START)].map((match) => match.index);
  return starts.map((start, index) => {
    const card = html.slice(start, starts[index + 1] ?? start + 12000);
    const block = /<div class="productPrice">([\s\S]*?)<div class="d-table-row-group/.exec(card)?.[1] ?? "";
    const code = /<small class="productItemStockCode[^"]*">([\s\S]*?)<\/small>/.exec(card)?.[1];
    return {
      id: /\bdata-basket-id="(\d+)"/.exec(card)?.[1] ?? null,
      path: /<meta content="(\/[^"]*)" \/>/.exec(card)?.[1] ?? null,
      name: decodeEntities(/<strong title="([^"]*)"/.exec(card)?.[1] ?? "").trim() || null,
      brand: textOf(/<small class="productItemBrand[^"]*">([\s\S]*?)<\/small>/.exec(card)?.[1] ?? "") || null,
      code: code ? textOf(code).replace(/^Stok Kodu:\s*/, "") || null : null,
      ...statedPrice(block),
      shownPrice: textOf(/<p class="calcDisPrice">([\s\S]*?)<\/p>/.exec(block)?.[1] ?? "") || null,
      label: textOf(/<div class="row Etiket">([\s\S]*?)<\/div>\s*<\/div>/.exec(block)?.[1] ?? "") || null,
      soldOut: card.includes('<div class="notinStock">'),
      freeShipping: card.includes('<div class="freeCargo">'),
    };
  });
};

/** The product page's two stock words seen ("Stok Miktarı: Stokta Var" / "TÜKENDİ"); any other is passed on as written. */
const IN_STOCK = "Stokta Var";
const SOLD_OUT = "TÜKENDİ";

/** A "Label: value" line of the product page's information group. */
const infoLine = (html: string, label: string): string | null => {
  const line = new RegExp(`<b>\\s*${label}\\s*</b>\\s*</div>\\s*<div[^>]*>([\\s\\S]*?)</div>`).exec(html)?.[1];
  return line === undefined ? null : textOf(line) || null;
};

/** The product page a one-match search lands on, read as the card it stands for. */
const pageAsCard = (html: string, url: string): unknown => {
  const block =
    /<div class="[^"]*detailPriceBlock[^"]*" detail="priceArea">([\s\S]*?)<div class="col-md-12 p-0 detailInfoGroup">/.exec(html)?.[1] ??
    "";
  return {
    id: /\bdata-basket-id="(\d+)"/.exec(html)?.[1] ?? null,
    // The page names its own address; the redirect's target is the same.
    path: new URL(/<link rel="canonical" href="([^"]+)"/.exec(html)?.[1] ?? url).pathname,
    name: textOf(/<div class="[^"]*detailTitleBlock">\s*<strong>([\s\S]*?)<\/strong>/.exec(html)?.[1] ?? "") || null,
    brand: infoLine(html, "Markası:"),
    code: infoLine(html, "Stok Kodu:"),
    ...statedPrice(block),
    shownPrice: textOf(/<span class="[^"]*calcDisPrice[^"]*">([\s\S]*?)<\/span>/.exec(block)?.[1] ?? "") || null,
    label: textOf(/<div class="price-item"[^>]*>\s*<strong>([\s\S]*?)<\/strong>/.exec(block)?.[1] ?? "") || null,
    soldOut: infoLine(html, "Stok Miktarı:") === SOLD_OUT,
    // The product page has no free-shipping label of its own.
    freeShipping: false,
  };
};

/** The search page's cards, or the one product a search with one match was sent to. */
export const extractCards = (provider: string, html: string, url: string): unknown[] => {
  // A search page has no product price area, a product page no result cards (both checked).
  if (html.includes(PRODUCT_PAGE_MARK)) return [pageAsCard(html, url)];
  const cards = cardsOf(html);
  if (cards.length === 0 && !html.includes(PLATFORM_MARK)) {
    throw new ProviderSchemaError(provider, "search page", [
      "productItem: no product cards, and not a page of this platform; the shop has probably changed",
    ]);
  }
  return cards;
};

/** The VAT rate the product page states ("KDV : %20"), or null. */
const statedVatRate = (html: string): number | null => {
  const rate = /<div class="taxitem">\s*<strong>KDV :<\/strong>\s*<span[^>]*>%(\d+)<\/span>/.exec(html)?.[1];
  return rate === undefined ? null : Number(rate);
};

// Cards do not state the rate; the product pages checked all said 20 percent.
const CARD_VAT: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };

export const toAkinsoftOffer = (shop: AkinsoftShop, card: RawAkinsoftCard, fetchedAt: string): Offer => ({
  provider: shop.meta.id,
  // The shop's stock code (BBC04251), not a manufacturer's part number.
  sku: card.code,
  mpn: null,
  manufacturer: card.brand && !isNoBrand(card.brand) ? card.brand : null,
  description: card.name,
  // Sold-out cards matched "TÜKENDİ" on their pages (6 of 6), the others "Stokta Var" (10 of 10). No count.
  stock: card.soldOut ? 0 : null,
  moq: null,
  orderMultiple: null,
  packaging: null,
  priceBreaks: [priceBreak(1, card.price, card.currency, shop.meta.priceBasis, CARD_VAT)],
  vat: CARD_VAT,
  leadTimeDays: null,
  lifecycle: null,
  datasheetUrl: null,
  url: new URL(card.path, shop.baseUrl).toString(),
  shipping: shop.meta.shipping,
  priceBasis: shop.meta.priceBasis,
  extra: {
    ...(card.id ? { productId: card.id } : {}),
    inStock: !card.soldOut,
    // BBC Elektronik: exactly the cards priced at its free-shipping threshold or above (63 of 63; none below, none unmarked above).
    ...(card.freeShipping ? { freeShipping: true } : {}),
  },
  fetchedAt,
});

/**
 * A provider for one AKINSOFT E-Ticaret storefront:
 *
 *   export const bbcelektronikProvider = createAkinsoftProvider({ meta, baseUrl: "https://bbcelektronik.com" });
 */
export const createAkinsoftProvider = (shop: AkinsoftShop): ProviderModule => {
  const meta: ProviderMeta = { ...shop.meta, platform: "AKINSOFT", capabilities: { ...shop.meta.capabilities, details: "yes" } };
  return {
    meta,
    hostIntervals: { [new URL(shop.baseUrl).host]: shop.intervalMs ?? 1500 },
    create: ({ http, now = () => new Date() }: ProviderContext) => ({
      meta,
      async getProduct(url) {
        const { body } = await http.text(shop.meta.id, url, { headers: { accept: "text/html", "accept-language": "tr" } });
        const product = detailsFromPage(shop.meta, url, body, PRODUCT_PAGE, now().toISOString());
        const stockText = infoLine(body, "Stok Miktarı:");
        const vatRate = statedVatRate(body);
        return {
          product: {
            ...product,
            sku: product.sku ?? infoLine(body, "Stok Kodu:"),
            // The schema.org sku is the shop's stock code; no part number is stated.
            mpn: null,
            extra: {
              ...product.extra,
              ...(vatRate === null ? {} : { vatRate }),
              ...(stockText ? { stockText } : {}),
              ...(stockText === IN_STOCK || stockText === SOLD_OUT ? { inStock: stockText === IN_STOCK } : {}),
            },
          },
          warnings: [],
        };
      },
      async search(query, { limit }) {
        const { body, url } = await http.text(shop.meta.id, `${shop.baseUrl}/arama/?${new URLSearchParams({ src: query })}`, {
          headers: { accept: "text/html", "accept-language": "tr" },
        });
        const { items, warnings } = parseItems(shop.meta.id, "search result card", RawAkinsoftCard, extractCards(shop.meta.id, body, url));
        const ranked = rankByQuery(query, items, (card) => ({ text: `${card.name} ${card.code ?? ""}`, available: !card.soldOut }));
        const fetchedAt = now().toISOString();
        return { offers: ranked.slice(0, limit).map((card) => toAkinsoftOffer(shop, card, fetchedAt)), warnings };
      },
    }),
  };
};
