import { isNoBrand } from "@/core/brand.js";
import { ProviderSchemaError } from "@/core/errors.js";
import { decodeEntities } from "@/core/html.js";
import { rankByQuery } from "@/core/rank.js";
import { priceBreak, TR_STANDARD_VAT } from "@/core/vat.js";
import { type ProductPageShape, readProductPage } from "@/providers/details.js";
import { parseItems } from "@/providers/schema.js";
import type { Offer, PriceBasis, PriceBreak, ProviderContext, ProviderMeta, ProviderModule, Vat } from "@/providers/types.js";
import { CARD_START, RawOpenCartCard, SEARCH_ROUTE, SHOWING_RESULTS } from "./api.js";

export interface OpenCartShop {
  meta: ProviderMeta;
  /** Origin of the storefront, e.g. https://www.acilkomponent.com */
  baseUrl: string;
  /** Spacing between requests to the shop, in ms. Default 1500. */
  intervalMs?: number;
}

/** Results asked for per search, ranked here before the limit applies. */
const CANDIDATES = 40;

const textOf = (html: string): string =>
  decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

const spanText = (card: string, className: string): string | null => {
  const span = new RegExp(`<span class="${className}"[^>]*>([\\s\\S]*?)</span>`).exec(card);
  return span ? textOf(span[1]!) : null;
};

/** The price element's own text, when it holds no spans of its own. */
const plainPrice = (card: string): string | null => {
  const element = /<(p|div) class="price">([^<]*)<\/\1>/.exec(card);
  const text = element ? textOf(element[2]!) : "";
  return text ? text : null;
};

/**
 * The labels on a card's picture, which the Journal theme writes as
 * <span class="product-label ..."><b>Tükendi</b></span>. Only these: a card can
 * also carry the product's description, and a menu can say "Tükendi" too.
 */
const labelsOf = (card: string): string[] =>
  [...card.matchAll(/<span class="product-label\b[^"]*"[^>]*>([\s\S]*?)<\/span>/g)].map((match) => textOf(match[1]!));

/** Each card's fields as found; a card missing something is still returned, so the schema can say what changed. */
export const extractCards = (provider: string, html: string): unknown[] => {
  // Results are in the content column; product modules elsewhere on the page (Güneş Dükkan) are not results.
  const content = html.indexOf('id="content"');
  const starts = [...html.matchAll(CARD_START)].map((match) => match.index).filter((at) => at > content);
  // A shop with its own search addresses (/arama/...) keeps the route only as the body's class.
  const isSearchPage = html.includes(SEARCH_ROUTE) || html.includes("route-product-search");
  if (starts.length === 0 && (SHOWING_RESULTS.test(html) || !isSearchPage)) {
    throw new ProviderSchemaError(provider, "search page", [
      "product-layout: no cards found on a page with results, or the page is not a search page; the shop's theme has probably changed",
    ]);
  }
  return starts.map((start, index) => {
    // The last card ends where the result list does, so what follows it is not read as part of it.
    const after = [html.indexOf("Gösterilen", start), html.indexOf('class="pagination"', start)].filter((at) => at >= 0);
    const card = html.slice(start, starts[index + 1] ?? (after.length ? Math.min(...after) : start + 9000));
    const title = /<(?:h4|div class="(?:product-)?name")[^>]*>\s*<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(card);
    const cart = /cart\.add\('(\d+)'(?:,\s*'(\d+)')?/.exec(card);
    // LED Ürünleri: <div class="product-card-meta"><span>LEDLEN</span><b>·</b><span>LED.02017</span></div>
    const metaSpans = /<div class="product-card-meta">([\s\S]*?)<\/div>/.exec(card)?.[1]?.match(/<span>[^<]*<\/span>/g) ?? [];
    const labels = labelsOf(card);
    return {
      name: title ? textOf(title[2]!) : null,
      url: title ? decodeEntities(title[1]!) : null,
      // The Journal theme writes an undiscounted price as price-normal (Enerji Burada, SolarSeti).
      // An older theme writes the price straight into the price element (Atakale: <p class="price"> 5.190,24₺ </p>).
      price: spanText(card, "price-new") ?? spanText(card, "price-normal") ?? spanText(card, "single-price") ?? plainPrice(card),
      listPrice: spanText(card, "price-old"),
      otherPrice: spanText(card, "price-tax"),
      // Faz Nötr: <div class="img-wrap" data-id="3RU1116-0HB0" ...>
      sku: (/\bdata-id="([^"]+)"/.exec(card)?.[1] ?? (metaSpans[1] ? textOf(metaSpans[1]) : null)) || null,
      brand: spanText(card, "product-brand") ?? (metaSpans[0] ? textOf(metaSpans[0]) : null),
      productId: cart?.[1] ?? /[?&]product_id=(\d+)/.exec(title?.[1] ?? "")?.[1] ?? null,
      minimum: cart?.[2] ? Number(cart[2]) : null,
      hasCartButton: Boolean(cart),
      outOfStock: /stokta yok|outofstock/i.test(card) || labels.some((label) => /^(?:tükendi|out of stock)$/i.test(label)),
      preOrder: labels.some((label) => /^ön sipariş$/i.test(label)),
      freeShipping: labels.some((label) => /^ücretsiz kargo$/i.test(label)),
    };
  });
};

/** Both VAT views of a card, from the price it leads with and the other one it may show. */
const pricesOf = (shop: OpenCartShop, card: RawOpenCartCard): { basis: PriceBasis; vat: Vat; prices: PriceBreak[] } => {
  const { price, otherPrice } = card;
  const duties = shop.meta.priceBasis.duties;
  const both = (exVat: number, incVat: number, vat: PriceBasis["vat"]) => ({
    basis: { vat, duties },
    vat: { rate: Math.round((incVat / exVat - 1) * 100), source: "provider" as const },
    prices: [{ quantity: 1, unitPrice: price.amount, unitPriceExVat: exVat, unitPriceIncVat: incVat, currency: price.currency }],
  });
  if (otherPrice && otherPrice.amount > price.amount) return both(price.amount, otherPrice.amount, "excluded");
  if (otherPrice && otherPrice.amount < price.amount) return both(otherPrice.amount, price.amount, "included");

  // One figure: either marked as without VAT, or on the shop's usual basis. The rate is assumed.
  const without = price.plusVat || otherPrice != null;
  const basis: PriceBasis = without ? { vat: "excluded", duties } : shop.meta.priceBasis;
  const vat: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };
  return { basis, vat, prices: [priceBreak(1, price.amount, price.currency, basis, vat)] };
};

export const toOpenCartOffer = (shop: OpenCartShop, card: RawOpenCartCard, fetchedAt: string): Offer => {
  const { basis, vat, prices } = pricesOf(shop, card);
  const url = new URL(card.url, shop.baseUrl);
  // The link repeats the search that found the product.
  url.searchParams.delete("search");
  url.searchParams.delete("limit");
  // Without a cart button or a sold-out mark the card says nothing about stock. Pre-order is neither in stock nor gone.
  const inStock = card.outOfStock ? false : card.preOrder ? null : card.hasCartButton ? true : null;
  return {
    provider: shop.meta.id,
    sku: card.sku,
    mpn: null,
    manufacturer: card.brand && !isNoBrand(card.brand) ? card.brand : null,
    description: card.name,
    stock: card.outOfStock ? 0 : null,
    moq: card.minimum && card.minimum > 0 ? card.minimum : null,
    orderMultiple: null,
    packaging: null,
    priceBreaks: prices,
    vat,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: url.toString(),
    shipping: shop.meta.shipping,
    priceBasis: basis,
    extra: {
      ...(card.productId ? { productId: card.productId } : {}),
      ...(inStock === null ? {} : { inStock }),
      ...(card.preOrder ? { stockText: "Ön sipariş" } : {}),
      ...(card.freeShipping ? { freeShipping: true } : {}),
      ...(card.listPrice && card.listPrice.amount > card.price.amount
        ? {
            listPrice: {
              amount: card.listPrice.amount,
              currency: card.listPrice.currency,
              // Beside a price with a VAT figure above it, the shop writes the old price with VAT.
              vat: card.otherPrice && card.otherPrice.amount > card.price.amount ? "included" : basis.vat,
            },
          }
        : {}),
    },
    fetchedAt,
  };
};

/** Where a product page keeps its description. */
const PRODUCT_PAGE: ProductPageShape = {
  description: ["pm-description-content", "tab-pane"],
  specs: ["product-box-desc", "product-description"],
};

/**
 * A provider for one OpenCart storefront. The shop's provider folder only
 * passes its meta and address:
 *
 *   export const acilkomponentProvider = createOpenCartProvider({ meta, baseUrl: "https://www.acilkomponent.com" });
 */
export const createOpenCartProvider = (shop: OpenCartShop): ProviderModule => {
  const meta: ProviderMeta = { ...shop.meta, platform: "OpenCart", capabilities: { ...shop.meta.capabilities, details: "yes" } };
  return {
    meta,
    hostIntervals: { [new URL(shop.baseUrl).host]: shop.intervalMs ?? 1500 },
    create: ({ http, now = () => new Date() }: ProviderContext) => ({
      meta,
      getProduct: readProductPage(http, shop.meta, PRODUCT_PAGE, now),
      async search(query, { limit }) {
        const params = new URLSearchParams({ route: "product/search", search: query, limit: String(Math.max(limit, CANDIDATES)) });
        const { body } = await http.text(shop.meta.id, `${shop.baseUrl}/index.php?${params}`, {
          headers: { accept: "text/html", "accept-language": "tr" },
        });
        const { items, warnings } = parseItems(shop.meta.id, "search result card", RawOpenCartCard, extractCards(shop.meta.id, body));
        const ranked = rankByQuery(query, items, (card) => ({ text: `${card.name} ${card.sku ?? ""}`, available: !card.outOfStock }));
        const fetchedAt = now().toISOString();
        return { offers: ranked.slice(0, limit).map((card) => toOpenCartOffer(shop, card, fetchedAt)), warnings };
      },
    }),
  };
};
