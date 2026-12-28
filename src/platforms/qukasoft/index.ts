import { ProviderSchemaError } from "@/core/errors.js";
import { decodeEntities } from "@/core/html.js";
import { exactSearchMatch, rankByPriority, rankByQuery } from "@/core/rank.js";
import { priceBreak, TR_STANDARD_VAT, UNKNOWN_VAT } from "@/core/vat.js";
import { type ProductPageShape, readProductPage } from "@/providers/details.js";
import { parseItems } from "@/providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule } from "@/providers/types.js";
import { CARD_START, type NumberFormat, PLATFORM_MARK, qukasoftCard, type RawQukasoftCard } from "./api.js";

export interface QukasoftShop {
  meta: ProviderMeta;
  /** Origin of the storefront, e.g. https://www.akimla.com */
  baseUrl: string;
  /** Spacing between requests to the shop, in ms. Default 1500. */
  intervalMs?: number;
  /** How the shop writes amounts. Default "tr" (1.234,56 TL). */
  numberFormat?: NumberFormat;
  /** Put exact titles and plain capacity variants before the usual ranking. */
  preferExactSearchMatches?: boolean;
}

/** The first tab of the product page holds the description; its numbered class is on layout columns too, hence the pair. */
const PRODUCT_PAGE: ProductPageShape = { description: ["tab-pane p-g-b-c-0", "product-short-desc"] };

const textOf = (html: string): string =>
  decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

/** The unit after a card's price ("&nbsp;/ kilogram"), or null when it has none. */
const unitOf = (card: string): string | null => {
  const unit = /class="pp-kart-birim">([\s\S]*?)<\/span>/.exec(card)?.[1];
  const text =
    unit === undefined
      ? ""
      : textOf(unit)
          .replace(/^\/\s*/, "")
          .trim();
  return text || null;
};

/**
 * A shop's own card template (RobotDepom). Only what was seen is read: its
 * cards had no struck-out price, so a second amount in the price makes the
 * price unreadable and the schema says so; a cart button saying anything but
 * "Sepete Ekle" says nothing about stock.
 */
const ownTemplateCard = (card: string) => {
  const link = /<h4 class="product-title"[^>]*>\s*<a\b[^>]*\bhref="(https?:[^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(card);
  const price = /<div class="product-price"[^>]*>([\s\S]*?)<\/div>/.exec(card)?.[1];
  const button = /<button\b([^>]*\bclass="[^"]*\badd-btn\b[^"]*"[^>]*)>([\s\S]*?)<\/button>/.exec(card);
  const disabled = button ? /\sdisabled(?=[\s>=]|$)/.test(` ${button[1]!.replace(/"[^"]*"/g, '""')}`) : false;
  return {
    id: /\baddCart\((\d+)/.exec(card)?.[1] ?? null,
    name: link ? textOf(link[2]!) || null : null,
    url: link ? decodeEntities(link[1]!) : null,
    price: price === undefined ? null : textOf(price),
    listPrice: null,
    inStock: !button ? null : disabled ? false : textOf(button[2]!) === "Sepete Ekle" ? true : null,
    unit: unitOf(card),
  };
};

/** Akımla's theme puts availability in a label and uses separate elements for both prices. */
const nvCard = (card: string) => {
  const title = /<h3 class="nv-card-title">\s*<a\b[^>]*\bhref="(https?:[^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(card);
  const price = /<span class="nv-price-now(?:\s[^"]*)?">([\s\S]*?)<\/span>/.exec(card)?.[1];
  const list = /<s class="nv-price-old">([\s\S]*?)<\/s>/.exec(card)?.[1];
  const status = /<span class="nv-stock [^"]+">([\s\S]*?)<\/span>/.exec(card)?.[1]?.trim();
  return {
    id: /\bdata-product-card="(\d+)"/.exec(card)?.[1] ?? null,
    name: title ? textOf(title[2]!) : null,
    url: title ? decodeEntities(title[1]!) : null,
    price: price === undefined ? null : textOf(price),
    listPrice: list === undefined ? null : textOf(list),
    inStock: status === "Stokta" ? true : status === "Stokta yok" ? false : null,
    unit: null,
  };
};

/**
 * The pager's link to the page after `page`, or null on the last page. The
 * page a link leads to is the last sayfa= or pageing= in its address: Akımla
 * writes pageing twice ("pageing=1&...&pageing=2") and lists only the next
 * page; other shops list the first, nearby and last pages. A single page of
 * results has an empty pager.
 */
export const nextPageUrl = (html: string, page: number): string | null => {
  const pager = /<ul class="pagination">([\s\S]*?)<\/ul>/.exec(html)?.[1] ?? "";
  for (const [, href] of pager.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
    const url = decodeEntities(href!);
    const pages = [...url.matchAll(/[?&](?:sayfa|pageing)=(\d+)/g)];
    if (pages.length > 0 && Number(pages.at(-1)![1]) === page + 1) return url;
  }
  return null;
};

/** Each card's fields as found; a card missing something is still returned, so the schema can say what changed. */
export const extractCards = (provider: string, html: string): unknown[] => {
  const starts = [...html.matchAll(CARD_START)];
  if (starts.length === 0 && !html.includes(PLATFORM_MARK)) {
    throw new ProviderSchemaError(provider, "search page", [
      "card-product: no cards, and this is not a page of the platform's templates; the shop has probably changed",
    ]);
  }
  return starts.map((start, index) => {
    const card = html.slice(start.index, starts[index + 1]?.index ?? start.index + 6000);
    if (start[1] === "nv-card") return nvCard(card.split("</article>")[0]!);
    // Its style sheet follows each card and names classes of its own (old-price, add-btn:disabled).
    if (start[1] === "product-card") return ownTemplateCard(card.split(/<style\b/)[0]!);
    const link = /<a\b[^>]*\bhref="(https?:[^"]+)"[^>]*\bclass="c-p-i-link"[^>]*\btitle="([^"]*)"/.exec(card);
    // A link on some themes, a button on others (Pil Paketi); a button may be disabled by its attribute.
    const button = /<(?:a|button)\b[^>]*\bclass="([^"]*\bbtn-cart\b[^"]*)"[^>]*>/.exec(card);
    const soldOut = button ? /\bdisabled\b/.test(button[1]!) || /\sdisabled(?=[\s>=])/.test(button[0].replace(/"[^"]*"/g, '""')) : false;
    const sale = /<[a-z]+ class="sale-price[^"]*">([\s\S]*?)<\/[a-z]+>/.exec(card)?.[1];
    const list = /<[a-z]+ class="list-price[^"]*">([\s\S]*?)<\/[a-z]+>/.exec(card)?.[1];
    const price = sale === undefined ? null : textOf(sale);
    const comingSoon = soldOut && price === "Yakında" && /\bpp-price-soon\b/.test(card) && /\bpp-soon-btn\b/.test(button?.[1] ?? "");
    return {
      id: /\baddCart\((\d+)/.exec(card)?.[1] ?? /\bdata-favourite-product-id="(\d+)"/.exec(card)?.[1] ?? null,
      name: link ? decodeEntities(link[2]!).replace(/\s+/g, " ").trim() : null,
      url: link ? decodeEntities(link[1]!) : null,
      price: comingSoon ? { comingSoon: true } : price,
      listPrice: list === undefined ? null : textOf(list),
      inStock: button ? !soldOut : null,
      unit: unitOf(card),
    };
  });
};

export const toQukasoftOffer = (shop: QukasoftShop, card: RawQukasoftCard, fetchedAt: string): Offer => {
  const vat = shop.meta.priceBasis.vat === "unknown" ? UNKNOWN_VAT : ({ rate: TR_STANDARD_VAT, source: "standard-rate" } as const);
  return {
    provider: shop.meta.id,
    sku: null,
    mpn: null,
    manufacturer: null,
    description: card.name,
    stock: card.inStock === false ? 0 : null,
    moq: null,
    orderMultiple: null,
    packaging: null,
    priceBreaks: card.price != null && card.price > 0 ? [priceBreak(1, card.price, "TRY", shop.meta.priceBasis, vat)] : [],
    vat,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: card.url,
    shipping: shop.meta.shipping,
    priceBasis: shop.meta.priceBasis,
    extra: {
      ...(card.id ? { productId: card.id } : {}),
      ...(card.inStock === null ? {} : { inStock: card.inStock }),
      ...(card.price === null ? { stockText: "Yakında" } : {}),
      ...(card.listPrice && card.price != null && card.listPrice > card.price ? { listPrice: card.listPrice } : {}),
      // The price is per this unit (a kilogram of nickel strip), not per piece.
      ...(card.unit ? { salesUnit: card.unit } : {}),
    },
    fetchedAt,
  };
};

/**
 * A provider for one Qukasoft storefront. The shop's provider folder only
 * passes its meta and address:
 *
 *   export const akimlaProvider = createQukasoftProvider({ meta, baseUrl: "https://www.akimla.com" });
 */
export const createQukasoftProvider = (shop: QukasoftShop): ProviderModule => {
  const meta: ProviderMeta = { ...shop.meta, platform: "Qukasoft", capabilities: { ...shop.meta.capabilities, details: "yes" } };
  const card = qukasoftCard(shop.numberFormat ?? "tr");
  const { host } = new URL(shop.baseUrl);
  return {
    meta,
    hostIntervals: { [host]: shop.intervalMs ?? 1500 },
    create: ({ http, now = () => new Date() }: ProviderContext) => ({
      meta,
      getProduct: readProductPage(http, shop.meta, PRODUCT_PAGE, now),
      async search(query, { limit, inStockOnly }) {
        // Every result page: the shop lists its newest matches first, 24 a page, and has no relevance order.
        const cards: unknown[] = [];
        const seen = new Set<string>();
        // The shop's own "Sadece stoktakileri göster": fewer pages, and its page links keep it (2026-11-10).
        const params = new URLSearchParams({ k: query, ...(inStockOnly ? { list: "stoktakiler" } : {}) });
        let url: string | null = `${shop.baseUrl}/arama?${params}`;
        for (let page = 1; url; page++) {
          const { body } = await http.text(shop.meta.id, url, { headers: { accept: "text/html", "accept-language": "tr" } });
          let added = 0;
          for (const found of extractCards(shop.meta.id, body)) {
            const key = (found as { url?: unknown }).url;
            if (typeof key === "string") {
              if (seen.has(key)) continue;
              seen.add(key);
            }
            cards.push(found);
            added++;
          }
          // A page with nothing new would only lead round again.
          if (added === 0) break;
          url = nextPageUrl(body, page);
          if (url && new URL(url).host !== host) {
            throw new ProviderSchemaError(shop.meta.id, "search page", ["pagination: the next page's link leads off the shop"]);
          }
        }
        const { items, warnings } = parseItems(shop.meta.id, "search result card", card, cards);
        const byRelevance = rankByQuery(query, items, (card) => ({ text: card.name, available: card.inStock !== false }));
        const exactMatch = exactSearchMatch(query);
        const ranked = shop.preferExactSearchMatches ? rankByPriority(byRelevance, (card) => exactMatch(card.name)) : byRelevance;
        const fetchedAt = now().toISOString();
        return { offers: ranked.slice(0, limit).map((card) => toQukasoftOffer(shop, card, fetchedAt)), warnings };
      },
    }),
  };
};
