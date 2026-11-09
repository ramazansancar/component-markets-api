import { ProviderSchemaError } from "../../core/errors.js";
import { decodeEntities } from "../../core/html.js";
import { priceBreak, TR_STANDARD_VAT } from "../../core/vat.js";
import { type ProductPageShape, readProductPage } from "../../providers/details.js";
import { parseItems } from "../../providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule, Vat } from "../../providers/types.js";
import { CARD_STARTS, RawPlatinCard, RESULT_LIST_MARKER } from "./api.js";

export interface PlatinShop {
  meta: ProviderMeta;
  /** Origin of the storefront, e.g. https://www.komponentci.net */
  baseUrl: string;
  /** Spacing between requests to the shop, in ms. Default 1500. */
  intervalMs?: number;
}

/** The card shows the price with VAT, not the rate. */
const VAT: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };

const currencyCode = (text: string): string => {
  const upper = text.trim().toUpperCase();
  return upper === "TL" || upper === "YTL" || upper === "₺" ? "TRY" : upper;
};

const textOf = (html: string): string =>
  decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

/** "13,09 USD + KDV" or "790,16 TL" into its parts; null when the element is not on the card. */
const moneyIn = (card: string, className: string) => {
  const element = new RegExp(`<div class="${className}[^"]*">([\\s\\S]*?)</div>`).exec(card);
  if (!element) return null;
  const text = textOf(element[1]!);
  const match = /^([\d.,]+)\s*(\S+?)\s*(\+\s*KDV)?$/.exec(text);
  return match ? { amount: match[1]!, currency: match[2]!, plusVat: Boolean(match[3]) } : { amount: text, currency: "", plusVat: false };
};

/** Each card's fields as found; a card missing something is still returned, so the schema can say what changed. */
export const extractCards = (provider: string, html: string): unknown[] => {
  if (!html.includes(RESULT_LIST_MARKER)) {
    throw new ProviderSchemaError(provider, "search page", [
      `${RESULT_LIST_MARKER}: not found; the shop no longer renders search results the way PlatinMarket's theme did`,
    ]);
  }
  const matches = CARD_STARTS.map((pattern) => [...html.matchAll(pattern)].map((match) => match.index));
  const starts = matches.find((found) => found.length > 0) ?? [];
  return starts.map((start, index) => {
    const card = html.slice(start, starts[index + 1] ?? start + 8000);
    const title = /<a class="(?:[^"]*\s)?urun_ismi_(\d+)" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(card);
    const price = moneyIn(card, "urun_fiyati");
    const withVat = moneyIn(card, "urun_kdvdahil_fiyati");
    const listWithVat = moneyIn(card, "indirimsiz_urun_kdvdahil_fiyati");
    return {
      id: title?.[1] ?? null,
      name: title ? textOf(title[3]!) : null,
      path: title?.[2] ?? null,
      price,
      listPrice: moneyIn(card, "indirimsiz_urun_fiyati"),
      priceWithVat: withVat && { amount: withVat.amount, currency: withVat.currency },
      listPriceWithVat: listWithVat && { amount: listWithVat.amount, currency: listWithVat.currency },
      hasAddToCart: /class="(?:addToCart|urun_sepete_ekle)\b/.test(card),
      lowStock: card.includes("kitik_stok_urun_ikon") || card.includes("kritik_stok_urun_ikon"),
      sameDayShipping: card.includes("ayni_gun_kargo_urun_ikon"),
      freeShipping: card.includes("kargo_bedavali_urun_ikon"),
      outOfStock: card.includes('class="urun_stok_yok"'),
    };
  });
};

export const toPlatinOffer = (shop: PlatinShop, card: RawPlatinCard, fetchedAt: string): Offer => {
  const withVat = card.priceWithVat?.amount ?? 0;
  const own = card.price && {
    amount: card.price.amount,
    currency: currencyCode(card.price.currency),
    vat: card.price.plusVat ? "excluded" : "included",
  };
  return {
    provider: shop.meta.id,
    sku: null,
    mpn: null,
    manufacturer: null,
    description: card.name,
    // Search results list only products that can be ordered; the count is not on the card.
    stock: card.hasAddToCart ? null : 0,
    moq: null,
    orderMultiple: null,
    packaging: null,
    priceBreaks:
      card.priceWithVat && withVat > 0 ? [priceBreak(1, withVat, currencyCode(card.priceWithVat.currency), shop.meta.priceBasis, VAT)] : [],
    vat: VAT,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: new URL(card.path, shop.baseUrl).toString(),
    shipping: shop.meta.shipping,
    priceBasis: shop.meta.priceBasis,
    extra: {
      // The shop prices the product in this currency and converts it to TL at its own rate.
      ...(own ? { priceInProductCurrency: own } : {}),
      ...(own && card.listPrice && card.listPrice.amount > own.amount
        ? { listPriceInProductCurrency: { amount: card.listPrice.amount, currency: currencyCode(card.listPrice.currency), vat: own.vat } }
        : {}),
      ...(card.listPriceWithVat && card.listPriceWithVat.amount > withVat
        ? { listPriceWithVat: { amount: card.listPriceWithVat.amount, currency: currencyCode(card.listPriceWithVat.currency) } }
        : {}),
      inStock: card.hasAddToCart,
      ...(card.lowStock ? { lowStock: true } : {}),
      ...(card.sameDayShipping ? { sameDayShipping: true } : {}),
      ...(card.freeShipping ? { freeShipping: true } : {}),
      productId: card.id,
    },
    fetchedAt,
  };
};

/** Where a product page keeps its description. */
const PRODUCT_PAGE: ProductPageShape = { description: ["urun_aciklama"], specs: ["urun_ozellikler"] };

/**
 * A provider for one PlatinMarket storefront. The shop's provider folder only
 * passes its meta and address:
 *
 *   export const komponentciProvider = createPlatinProvider({ meta, baseUrl: "https://www.komponentci.net" });
 */
export const createPlatinProvider = (shop: PlatinShop): ProviderModule => {
  const withDetails: ProviderMeta = { ...shop.meta, platform: "PlatinMarket", capabilities: { ...shop.meta.capabilities, details: "yes" } };
  return {
    meta: withDetails,
    hostIntervals: { [new URL(shop.baseUrl).host]: shop.intervalMs ?? 1500 },
    create: ({ http, now = () => new Date() }: ProviderContext) => ({
      meta: withDetails,
      getProduct: readProductPage(http, shop.meta, PRODUCT_PAGE, now),
      async search(query, { limit }) {
        const params = new URLSearchParams({ tip: "1", kat: "0", word: query });
        const { body } = await http.text(shop.meta.id, `${shop.baseUrl}/arama?${params}`, {
          headers: { accept: "text/html", "accept-language": "tr" },
        });
        const { items, warnings } = parseItems(shop.meta.id, "search result card", RawPlatinCard, extractCards(shop.meta.id, body));
        const fetchedAt = now().toISOString();
        return { offers: items.slice(0, limit).map((card) => toPlatinOffer(shop, card, fetchedAt)), warnings };
      },
    }),
  };
};
