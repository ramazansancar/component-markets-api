import { ProviderSchemaError } from "@/core/errors.js";
import { decodeEntities } from "@/core/html.js";
import { priceBreak, TR_STANDARD_VAT } from "@/core/vat.js";
import { type ProductPageShape, readProductPage } from "@/providers/details.js";
import { parseItems } from "@/providers/schema.js";
import type { Offer, ProductDetails, ProviderContext, ProviderMeta, ProviderModule, Vat } from "@/providers/types.js";
import { CARD_STARTS, RawPlatinCard, RawPlatinProduct, RESULT_LIST_MARKER } from "./api.js";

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
  // The class itself, maybe with others after it: "urun_fiyati" is not "urun_fiyati_yok".
  const element = new RegExp(`<div class="${className}(?:\\s[^"]*)?">([\\s\\S]*?)</div>`).exec(card);
  if (!element) return null;
  // A discount badge can sit in the same element ("20,00 USD + KDV -%25"), and a label before the price ("KDV Dahil 678.113,55 TL", SolarFırsat).
  const text = textOf(element[1]!)
    .replace(/\s*-?%[\d,]+$/, "")
    .replace(/^KDV Dahil\s*/i, "");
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
    const outOfStock = card.includes('class="urun_stok_yok"');
    // "Fiyat Sorunuz" in place of a price, and no cart button (Deneystore, Domirobot, 2026-11-15).
    const priceOnRequest = /class="urun_fiyati_yok[\s"]/.test(card);
    // A card marked out of stock shows no price; its tracking data keeps the same figure, with VAT, in TL.
    const tracked = /<span class="data-layer"[^>]*\bdata-price="([\d.,]+)"/.exec(card)?.[1];
    const hidden = !withVat && outOfStock && tracked ? tracked : null;
    return {
      id: title?.[1] ?? null,
      name: title ? textOf(title[3]!) : null,
      path: title?.[2] ?? null,
      price,
      listPrice: moneyIn(card, "indirimsiz_urun_fiyati"),
      priceWithVat: hidden ? { amount: hidden, currency: "TL" } : withVat && { amount: withVat.amount, currency: withVat.currency },
      priceHidden: Boolean(hidden),
      listPriceWithVat: listWithVat && { amount: listWithVat.amount, currency: listWithVat.currency },
      hasAddToCart: /class="(?:addToCart|urun_sepete_ekle)\b/.test(card),
      lowStock: card.includes("kitik_stok_urun_ikon") || card.includes("kritik_stok_urun_ikon"),
      sameDayShipping: card.includes("ayni_gun_kargo_urun_ikon"),
      freeShipping: card.includes("kargo_bedavali_urun_ikon"),
      outOfStock,
      priceOnRequest,
    };
  });
};

export const toPlatinOffer = (shop: PlatinShop, card: RawPlatinCard, fetchedAt: string): Offer => {
  const withVat = card.priceWithVat?.amount ?? 0;
  const own = card.price && {
    amount: card.price.amount,
    currency: currencyCode(card.price.currency),
    vat: card.price.plusVat ? ("excluded" as const) : ("included" as const),
  };
  return {
    provider: shop.meta.id,
    sku: null,
    mpn: null,
    manufacturer: null,
    description: card.name,
    // The count is not on the card; one without a cart button is sold out, unless it is sold by quote.
    stock: card.hasAddToCart || card.priceOnRequest ? null : 0,
    moq: null,
    orderMultiple: null,
    packaging: null,
    // The shop prices the product in this currency and converts it to TL at its own rate.
    ...(own
      ? {
          otherCurrencyPrices: [
            { ...own, listAmount: card.listPrice && card.listPrice.amount > own.amount ? card.listPrice.amount : null },
          ],
        }
      : {}),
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
      ...(card.listPriceWithVat && card.listPriceWithVat.amount > withVat
        ? { listPriceWithVat: { amount: card.listPriceWithVat.amount, currency: currencyCode(card.listPriceWithVat.currency) } }
        : {}),
      ...(card.priceOnRequest ? { priceOnRequest: true } : { inStock: card.hasAddToCart }),
      ...(card.priceHidden ? { priceNotShown: true } : {}),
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

/** What the shop's product endpoint adds to a product page. */
export const withPlatinStock = (product: ProductDetails, raw: RawPlatinProduct): ProductDetails => {
  const code = raw.pro_STOCK_CODE?.trim();
  const barcode = raw.pro_BARCODE?.trim();
  return {
    ...product,
    sku: product.sku ?? (code || null),
    otherCurrencyPrices: [{ amount: raw.pro_PRICE, currency: currencyCode(raw.pro_CURRENCY), vat: "excluded", listAmount: null }],
    extra: {
      ...product.extra,
      stock: Math.max(0, Math.floor(raw.pro_STOCK)),
      vatRate: raw.pro_KDV,
      // Often the manufacturer's part number here, not a barcode: only digits count as one.
      ...(barcode && /^\d{8,14}$/.test(barcode) ? { barcodes: [barcode] } : {}),
      ...(raw.pro_VARIANTS?.length ? { variantCount: raw.pro_VARIANTS.length } : {}),
    },
  };
};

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
      async getProduct(url) {
        const answer = await readProductPage(http, shop.meta, PRODUCT_PAGE, now)(url);
        const id = /-pmu(\d+)(?:$|[/?#])/.exec(url)?.[1];
        if (!id) return answer;
        const { body } = await http.text(shop.meta.id, `${shop.baseUrl}/ajax/product/${id}`, {
          headers: { accept: "application/json", "x-requested-with": "XMLHttpRequest", "accept-language": "tr" },
        });
        let data: unknown;
        try {
          data = JSON.parse(body);
        } catch {
          data = body;
        }
        const raw = parseItems(shop.meta.id, "product endpoint", RawPlatinProduct, [data]);
        const [product] = raw.items;
        return { product: product ? withPlatinStock(answer.product, product) : answer.product, warnings: raw.warnings };
      },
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
