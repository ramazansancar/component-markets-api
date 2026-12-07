import { ProviderSchemaError } from "@/core/errors.js";
import { decodeEntities } from "@/core/html.js";
import { rankByQuery } from "@/core/rank.js";
import { priceBreak, TR_STANDARD_VAT } from "@/core/vat.js";
import { detailsFromPage, type ProductPageShape } from "@/providers/details.js";
import { parseItems } from "@/providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule, Vat } from "@/providers/types.js";
import { CARD_START, RawRobotikCard, SEARCH_MARK } from "./api.js";

export const meta: ProviderMeta = {
  id: "robotikprogramlama",
  name: "Robotik Programlama",
  homepage: "https://www.robotikprogramlama.com",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.robotikprogramlama.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The product page labels the price "Kdv Dahil Toplam Fiyat".
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes", details: "yes" },
  terms: {
    freeShippingFrom: { amount: 500, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.robotikprogramlama.com",
    checkedAt: "2026-11-10",
  },
  docs: "docs/providers/robotikprogramlama.md",
  contract: { query: "sensör" },
};

const BASE_URL = "https://www.robotikprogramlama.com";
const VAT: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };

/** The description tab. */
const PRODUCT_PAGE: ProductPageShape = { description: ["desc"] };

const textOf = (html: string): string =>
  decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

/** "120<sup ...>,00</sup>" as "120,00"; null when the price box is not in that shape. */
const amountOf = (box: string | undefined): string | null => {
  const parts = /(\d[\d.]*)\s*<sup\b[^>]*>\s*(,\d+)\s*<\/sup>/.exec(box ?? "");
  return parts ? `${parts[1]}${parts[2]}` : box === undefined ? null : textOf(box);
};

/** Each card's fields as found; a card missing something is still returned, so the schema can say what changed. */
export const extractCards = (html: string): unknown[] => {
  const [, ...cards] = html.split(CARD_START);
  if (cards.length === 0 && !html.includes(SEARCH_MARK)) {
    throw new ProviderSchemaError(meta.id, "search page", [
      "product-item-card: no product cards and no result count; the shop's pages have probably changed",
    ]);
  }
  return cards.map((card) => {
    const button = /<button\b[^>]*\bbtn-add-cart\b[^>]*>/.exec(card)?.[0] ?? "";
    return {
      id: /<a href="\/Product\/Details\/(\d+)"/.exec(card)?.[1] ?? null,
      name: textOf(/<h6 class="[^"]*\bproduct-title\b[^"]*">([\s\S]*?)<\/h6>/.exec(card)?.[1] ?? "") || null,
      price: amountOf(/<div class="price-box">([\s\S]*?)<\/div>/.exec(card)?.[1]),
      soldOut: /\sdisabled\s*>$/.test(button),
    };
  });
};

export const toRobotikOffer = (card: RawRobotikCard, fetchedAt: string): Offer => ({
  provider: meta.id,
  sku: null,
  mpn: null,
  manufacturer: null,
  description: card.name,
  stock: card.soldOut ? 0 : null,
  moq: null,
  orderMultiple: null,
  packaging: null,
  priceBreaks: card.price > 0 ? [priceBreak(1, card.price, "TRY", meta.priceBasis, VAT)] : [],
  vat: VAT,
  leadTimeDays: null,
  lifecycle: null,
  datasheetUrl: null,
  url: `${BASE_URL}/Product/Details/${card.id}`,
  shipping: meta.shipping,
  priceBasis: meta.priceBasis,
  // A disabled cart button: the product page says "BU ÜRÜNÜN STOĞU TÜKENMİŞTİR".
  extra: { productId: card.id, inStock: !card.soldOut },
  fetchedAt,
});

/** Robotik Programlama, read from its search page; the description, and the model it names, from the product page. */
export const robotikprogramlamaProvider: ProviderModule = {
  meta,
  hostIntervals: { "www.robotikprogramlama.com": 1500 },
  create: ({ http, now = () => new Date() }: ProviderContext) => ({
    meta,
    async getProduct(url) {
      const { body } = await http.text(meta.id, url, { headers: { accept: "text/html", "accept-language": "tr" } });
      const product = detailsFromPage(meta, url, body, PRODUCT_PAGE, now().toISOString());
      const name = /<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(body)?.[1];
      const soldOut = body.includes("BU ÜRÜNÜN STOĞU TÜKENMİŞTİR");
      return {
        product: { ...product, name: product.name ?? (name ? textOf(name) : null), extra: { ...product.extra, inStock: !soldOut } },
        warnings: [],
      };
    },
    async search(query, { limit }) {
      const { body } = await http.text(meta.id, `${BASE_URL}/ara?${new URLSearchParams({ query })}`, {
        headers: { accept: "text/html", "accept-language": "tr" },
      });
      const { items, warnings } = parseItems(meta.id, "search result card", RawRobotikCard, extractCards(body));
      const ranked = rankByQuery(query, items, (card) => ({ text: card.name, available: !card.soldOut }));
      const fetchedAt = now().toISOString();
      return { offers: ranked.slice(0, limit).map((card) => toRobotikOffer(card, fetchedAt)), warnings };
    },
  }),
};
