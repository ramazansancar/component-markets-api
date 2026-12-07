import { isNoBrand } from "@/core/brand.js";
import { ProviderSchemaError } from "@/core/errors.js";
import { decodeEntities } from "@/core/html.js";
import { rankByQuery } from "@/core/rank.js";
import { priceBreak, TR_STANDARD_VAT } from "@/core/vat.js";
import { detailsFromPage, type ProductPageShape } from "@/providers/details.js";
import { parseItems } from "@/providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule, Vat } from "@/providers/types.js";
import { CARD_START, RawGezegenCard, SEARCH_MARK } from "./api.js";

export const meta: ProviderMeta = {
  id: "gezegensolar",
  name: "Gezegen Solar",
  homepage: "https://www.gezegensolar.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.gezegensolar.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Product pages say "KDV dahil" beside the same price the cards show.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes", details: "yes" },
  // Its delivery terms name no threshold and no flat fee: by weight, carrier and address.
  terms: {
    freeShippingFrom: null,
    flatShippingFee: null,
    source: "https://www.gezegensolar.com/teslimat-ve-kargo-kosullari",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/gezegensolar.md",
  contract: { query: "invertör" },
};

const BASE_URL = "https://www.gezegensolar.com";
const VAT: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };

const PRODUCT_PAGE: ProductPageShape = { description: ["aciklama"] };

const amountIn = (html: string | undefined): string | null => /([\d.,]+)\s*TL/.exec(html ?? "")?.[1] ?? null;

export const extractCards = (html: string): unknown[] => {
  const [, ...cards] = html.split(CARD_START);
  if (cards.length === 0 && !html.includes(SEARCH_MARK)) {
    throw new ProviderSchemaError(meta.id, "search page", [
      "el-kart: no product cards and no result heading; the shop's pages have probably changed",
    ]);
  }
  return cards.map((card) => {
    const link = /<a class="el-kart-ad" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(card);
    const shown = /<div class="el-kart-fiyat[^"]*">([\s\S]*?)<\/div>/.exec(card)?.[1] ?? "";
    return {
      path: link ? decodeEntities(link[1]!) : null,
      name: link
        ? decodeEntities(link[2]!.replace(/<[^>]*>/g, " "))
            .replace(/\s+/g, " ")
            .trim()
        : null,
      brand: decodeEntities(/<span class="el-kart-etiket">([^<]*)</.exec(card)?.[1] ?? "").trim() || null,
      price: amountIn(/<ins\b[^>]*>([\s\S]*?)<\/ins>/.exec(shown)?.[1]),
      listPrice: amountIn(/<del>([\s\S]*?)<\/del>/.exec(shown)?.[1]),
      priceFrom: shown.includes("başlayan"),
      soldOut: card.includes('class="el-tukendi"'),
    };
  });
};

/**
 * A plain product's "Tükendi" matches its page. A product with a starting price
 * can say "Tükendi" on the card and "Stokta" on the page (2 of 2 seen), so the
 * card alone does not settle it: the offer says what the card says, and no more.
 */
const stockFrom = (card: RawGezegenCard): { stock: number | null; extra: Record<string, unknown> } => {
  if (card.soldOut && card.priceFrom) return { stock: null, extra: { soldOutOnCard: true } };
  return { stock: card.soldOut ? 0 : null, extra: { inStock: !card.soldOut } };
};

export const toGezegenOffer = (card: RawGezegenCard, fetchedAt: string): Offer => {
  const { stock, extra } = stockFrom(card);
  return {
    provider: meta.id,
    sku: null,
    mpn: null,
    manufacturer: card.brand && !isNoBrand(card.brand) ? card.brand : null,
    description: card.name,
    stock,
    moq: null,
    orderMultiple: null,
    packaging: null,
    priceBreaks: card.price > 0 ? [priceBreak(1, card.price, "TRY", meta.priceBasis, VAT)] : [],
    vat: VAT,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: new URL(card.path, BASE_URL).toString(),
    shipping: meta.shipping,
    priceBasis: meta.priceBasis,
    extra: {
      ...extra,
      ...(card.priceFrom ? { priceFrom: true } : {}),
      ...(card.listPrice !== null && card.listPrice > card.price ? { listPrice: card.listPrice } : {}),
    },
    fetchedAt,
  };
};

/** What the product page says about stock, in its own words, with the count when it gives one. */
const stockOnPage = (html: string): Record<string, unknown> => {
  const text = /<div class="ud-stok[^"]*"[^>]*>([^<]*)</.exec(html)?.[1]?.trim();
  if (!text) return {};
  const inStock = text.includes("Stokta") && !/stokta yok/i.test(text);
  const left = /son (\d+)\b/.exec(text)?.[1];
  return { inStock, stockText: text, ...(left ? { stock: Number(left) } : {}) };
};

/** Gezegen Solar, read from its search page; product details and the page's stock note from the product page. */
export const gezegensolarProvider: ProviderModule = {
  meta,
  hostIntervals: { "www.gezegensolar.com": 1500 },
  create: ({ http, now = () => new Date() }: ProviderContext) => ({
    meta,
    async getProduct(url) {
      const { body } = await http.text(meta.id, url, { headers: { accept: "text/html", "accept-language": "tr" } });
      const product = detailsFromPage(meta, url, body, PRODUCT_PAGE, now().toISOString());
      const price = amountIn(/id="udFiyat">([^<]*)</.exec(body)?.[1]);
      const value = price === null ? null : Number(price.replace(/\./g, "").replace(",", "."));
      return {
        product: {
          ...product,
          // Can be above the card's starting price: the same on 4 of 8 products compared, about 0.4 percent higher on 4.
          priceBreaks: value ? [priceBreak(1, value, "TRY", meta.priceBasis, VAT)] : [],
          extra: { ...product.extra, ...stockOnPage(body) },
        },
        warnings: [],
      };
    },
    async search(query, { limit }) {
      const { body } = await http.text(meta.id, `${BASE_URL}/arama?${new URLSearchParams({ q: query })}`, {
        headers: { accept: "text/html", "accept-language": "tr" },
      });
      const { items, warnings } = parseItems(meta.id, "search result card", RawGezegenCard, extractCards(body));
      const ranked = rankByQuery(query, items, (card) => ({
        text: `${card.name} ${card.brand ?? ""}`,
        available: !card.soldOut && card.price > 0,
      }));
      const fetchedAt = now().toISOString();
      return { offers: ranked.slice(0, limit).map((card) => toGezegenOffer(card, fetchedAt)), warnings };
    },
  }),
};
