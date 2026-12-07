import { ProviderSchemaError } from "@/core/errors.js";
import { decodeEntities } from "@/core/html.js";
import { TR_STANDARD_VAT } from "@/core/vat.js";
import { type ProductPageShape, readProductPage } from "@/providers/details.js";
import { parseItems } from "@/providers/schema.js";
import type { Offer, PriceBreak, ProviderMeta, ProviderModule, Vat } from "@/providers/types.js";
import { CARD_START, QUANTITY_DISCOUNTS, RawDevremarktCard, RESULT_LIST_MARKER } from "./api.js";

const BASE_URL = "https://www.devremarkt.com";

export const meta: ProviderMeta = {
  id: "devremarkt",
  name: "Devremarkt",
  homepage: BASE_URL,
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: BASE_URL }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Search cards show prices without VAT; product pages show the same price with 20 % VAT added.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes", details: "yes" },
  terms: {
    freeShippingFrom: { amount: 1500, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.devremarkt.com",
    checkedAt: "2026-11-08",
  },
  docs: "docs/providers/devremarkt.md",
  contract: { query: "arduino" },
};

/** The shop's tables show 20 % VAT on top of the card price; the rate itself is not printed. */
const VAT: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };

const round2 = (value: number): number => Math.round(value * 100) / 100;

const textOf = (html: string): string =>
  decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

const priceIn = (card: string, className: string): { amount: string; currency: string } | null => {
  const match = new RegExp(`<div class="${className}"[^>]*>\\s*<span id="item-price">([^<]*)</span>\\s*([^<\\s]*)`).exec(card);
  return match ? { amount: match[1]!.trim(), currency: match[2]!.trim() } : null;
};

export const extractCards = (html: string): unknown[] => {
  if (!html.includes(RESULT_LIST_MARKER)) {
    throw new ProviderSchemaError(meta.id, "search page", [
      `${RESULT_LIST_MARKER}: not found; the search page no longer lists products the way it did`,
    ]);
  }
  const starts = [...html.matchAll(CARD_START)].map((match) => match.index);
  return starts.map((start, index) => {
    const card = html.slice(start, starts[index + 1] ?? start + 6000);
    const title = /<div class="cat-detail-products-box-h">\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(card);
    const current = priceIn(card, "cat-detail-products-box-fiyat-mevcut");
    const before = priceIn(card, "cat-detail-products-box-fiyat-eski");
    return {
      path: title?.[1] ?? null,
      name: title ? textOf(title[2]!) : null,
      price: current?.amount ?? null,
      listPrice: before?.amount ?? null,
      currency: current?.currency || null,
      outOfStock: /cat-detail-products-box-fiyat-out button-red[^>]*>\s*Stokta Yok/.test(card),
    };
  });
};

/** Unit prices for 1, 10, 50 and 100 units, without and with VAT, rounded the way the shop's table rounds them. */
const priceBreaks = (exVat: number, currency: string): PriceBreak[] => {
  const incVat = round2(exVat * (1 + TR_STANDARD_VAT / 100));
  const first: PriceBreak = { quantity: 1, unitPrice: exVat, unitPriceExVat: exVat, unitPriceIncVat: incVat, currency };
  return [
    first,
    ...QUANTITY_DISCOUNTS.map(({ from, off }) => {
      const discountedInc = round2(incVat * (1 - off));
      const discountedEx = round2(exVat * (1 - off));
      return { quantity: from, unitPrice: discountedEx, unitPriceExVat: discountedEx, unitPriceIncVat: discountedInc, currency };
    }),
  ];
};

export const toDevremarktOffer = (card: RawDevremarktCard, fetchedAt: string): Offer => {
  const currency = !card.currency || /^(TL|YTL|₺)$/i.test(card.currency) ? "TRY" : card.currency.toUpperCase();
  const url = new URL(`/${card.path.replace(/^\/+/, "")}`, BASE_URL).toString();
  return {
    provider: meta.id,
    sku: null,
    mpn: null,
    manufacturer: null,
    description: card.name,
    stock: card.outOfStock ? 0 : null,
    moq: null,
    orderMultiple: null,
    packaging: null,
    priceBreaks: card.price != null && card.price > 0 ? priceBreaks(card.price, currency) : [],
    vat: VAT,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url,
    shipping: meta.shipping,
    priceBasis: meta.priceBasis,
    extra: {
      ...(card.listPrice != null && card.price != null && card.listPrice > card.price ? { listPrice: card.listPrice } : {}),
      inStock: !card.outOfStock,
      // The 10/50/100 breaks come from the shop-wide table on its product pages, not from this product's own page.
      quantityBreaks: "shop-wide table",
      productId: /-P(\d+)$/.exec(card.path)?.[1] ?? null,
    },
    fetchedAt,
  };
};

/** The description tab, then the summary beside the price; the stock code is in the facts under it. */
const PRODUCT_PAGE: ProductPageShape = {
  description: ["tabs-aciklama", "urun-detay-sag-alan-no-stok"],
  specs: ["urun-detay-sag-alan-d-bilgiler"],
};

export const devremarktProvider: ProviderModule = {
  meta,
  hostIntervals: { "www.devremarkt.com": 1500 },
  create: ({ http, now = () => new Date() }) => ({
    meta,
    getProduct: readProductPage(http, meta, PRODUCT_PAGE, now),
    async search(query, { limit }) {
      const { body } = await http.text(meta.id, `${BASE_URL}/arama/?${new URLSearchParams({ s: "1", q: query })}`, {
        headers: { accept: "text/html", "accept-language": "tr" },
      });
      const { items, warnings } = parseItems(meta.id, "search result card", RawDevremarktCard, extractCards(body));
      const fetchedAt = now().toISOString();
      return { offers: items.slice(0, limit).map((card) => toDevremarktOffer(card, fetchedAt)), warnings };
    },
  }),
};
