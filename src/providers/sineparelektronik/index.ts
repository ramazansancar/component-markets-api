import { ProviderSchemaError } from "@/core/errors.js";
import { decodeEntities } from "@/core/html.js";
import { rankByQuery } from "@/core/rank.js";
import { priceBreak, UNKNOWN_VAT } from "@/core/vat.js";
import { detailsFromPage, type ProductPageShape } from "@/providers/details.js";
import { parseItems } from "@/providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule } from "@/providers/types.js";
import { CARD_START, RawSineparCard, SEARCH_MARK } from "./api.js";

export const meta: ProviderMeta = {
  id: "sineparelektronik",
  name: "Sinepar Elektronik",
  homepage: "https://www.sineparelektronik.com",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Search page", stock: "Not shown" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.sineparelektronik.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // No page says whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes", details: "yes" },
  terms: {
    freeShippingFrom: { amount: 2000, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.sineparelektronik.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/sineparelektronik.md",
  contract: { query: "sensör" },
};

const BASE_URL = "https://www.sineparelektronik.com";

/** The description tab; the next tab, with the same inner class, is the instalment table. */
const PRODUCT_PAGE: ProductPageShape = { description: ["product-desc"] };

const textOf = (html: string): string =>
  decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

const spanText = (html: string, className: string): string | null => {
  const span = new RegExp(`<span class="${className}">([\\s\\S]*?)</span>`).exec(html);
  return span ? textOf(span[1]!) : null;
};

/** Each card's fields as found; a card missing something is still returned, so the schema can say what changed. */
export const extractCards = (html: string): unknown[] => {
  const [, ...cards] = html.split(CARD_START);
  if (cards.length === 0 && !html.includes(SEARCH_MARK)) {
    throw new ProviderSchemaError(meta.id, "search page", [
      "product: no product cards and no result list; the shop's pages have probably changed",
    ]);
  }
  return cards.map((card) => {
    const link = /<h2 class="product-name"><a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(card);
    const prices = /<div class="product-price-box">([\s\S]*?)<\/div>/.exec(card)?.[1] ?? "";
    return {
      url: link ? decodeEntities(link[1]!) : null,
      name: link ? textOf(link[2]!) || null : null,
      price: spanText(prices, "product-price"),
      listPrice: spanText(prices, "old-price"),
    };
  });
};

export const toSineparOffer = (card: RawSineparCard, fetchedAt: string): Offer => ({
  provider: meta.id,
  sku: null,
  mpn: null,
  manufacturer: null,
  description: card.name,
  // Cards say nothing about stock; get_product reads the page's word.
  stock: null,
  moq: null,
  orderMultiple: null,
  packaging: null,
  priceBreaks: card.price > 0 ? [priceBreak(1, card.price, "TRY", meta.priceBasis, UNKNOWN_VAT)] : [],
  vat: UNKNOWN_VAT,
  leadTimeDays: null,
  lifecycle: null,
  datasheetUrl: null,
  url: card.url,
  shipping: meta.shipping,
  priceBasis: meta.priceBasis,
  extra: card.listPrice !== null && card.listPrice > card.price ? { listPrice: card.listPrice } : {},
  fetchedAt,
});

/** The product page's "Label : value" lines under the price. */
const availabilityLines = (html: string): Map<string, string> =>
  new Map(
    [...html.matchAll(/<p class="availability">([\s\S]*?)<\/p>/g)].map((match) => {
      const [label, ...value] = textOf(match[1]!).split(" : ");
      return [label!.trim(), value.join(" : ").trim()] as const;
    })
  );

/** Sinepar Elektronik, read from its search page; codes, stock word and description from the product page. */
export const sineparelektronikProvider: ProviderModule = {
  meta,
  hostIntervals: { "www.sineparelektronik.com": 1500 },
  create: ({ http, now = () => new Date() }: ProviderContext) => ({
    meta,
    async getProduct(url) {
      const { body } = await http.text(meta.id, url, { headers: { accept: "text/html", "accept-language": "tr" } });
      const product = detailsFromPage(meta, url, body, PRODUCT_PAGE, now().toISOString());
      const lines = availabilityLines(body);
      // "AL-AA139 (440)": what the number in brackets is, the page does not say (14 of 34 codes have one), so it stays in the text.
      const codeText = lines.get("Stok Kodu") || null;
      const code = codeText?.replace(/\s*\(\d+\)$/, "") || null;
      const stockText = lines.get("Stok Durumu") || null;
      const name = /<h1 class="product-name">([\s\S]*?)<\/h1>/.exec(body)?.[1];
      const price = /<div class="product-detail-info">[\s\S]*?<span class="product-price">([\s\S]*?)<\/span>/.exec(body)?.[1];
      const parsed = price === undefined ? null : RawSineparCard.shape.price.safeParse(textOf(price));
      return {
        product: {
          ...product,
          name: product.name ?? (name ? textOf(name) : null),
          sku: product.sku ?? code,
          priceBreaks: parsed?.success && parsed.data > 0 ? [priceBreak(1, parsed.data, "TRY", meta.priceBasis, UNKNOWN_VAT)] : [],
          extra: {
            ...product.extra,
            ...(codeText && codeText !== code ? { stockCodeText: codeText } : {}),
            // "Stok Yok" was only seen on pages with no name, no code and a zero price, products no search returns.
            ...(stockText ? { stockText, inStock: stockText === "Stokta Var" } : {}),
          },
        },
        warnings: [],
      };
    },
    async search(query, { limit }) {
      const { body } = await http.text(meta.id, `${BASE_URL}/arama-sonuclari?${new URLSearchParams({ s: query })}`, {
        headers: { accept: "text/html", "accept-language": "tr" },
      });
      const { items, warnings } = parseItems(meta.id, "search result card", RawSineparCard, extractCards(body));
      const ranked = rankByQuery(query, items, (card) => ({ text: card.name, available: card.price > 0 }));
      const fetchedAt = now().toISOString();
      return { offers: ranked.slice(0, limit).map((card) => toSineparOffer(card, fetchedAt)), warnings };
    },
  }),
};
