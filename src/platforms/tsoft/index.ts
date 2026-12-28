import { foldBrand } from "@/core/brand.js";
import { ProviderSchemaError } from "@/core/errors.js";
import { decodeEntities } from "@/core/html.js";
import { elementMatching, htmlToText } from "@/core/product-page.js";
import { exactSearchMatch, rankByPriority, searchTitle } from "@/core/rank.js";
import { type ProductPageShape, readProductPage } from "@/providers/details.js";
import { parseItems, schemaWarning } from "@/providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule, ProviderWarning } from "@/providers/types.js";
import { decodeJsString, PRODUCT_DATA_MARKER, PRODUCT_DATA_PUSH, RawTsoftProduct, TSOFT_UNCOUNTED_STOCK, unpricedInStock } from "./api.js";

export interface TsoftShop {
  meta: ProviderMeta;
  /** Origin of the storefront, e.g. https://www.robotistan.com */
  baseUrl: string;
  /** Spacing between requests to the shop, in ms. Search pages are heavy; default 1500. */
  intervalMs?: number;
  /** Put exact codes, titles and plain capacity variants before the other results. */
  preferExactSearchMatches?: boolean;
  /** Fetch exact matches from one narrower page before filling the remaining places from the original search. */
  priorityQuery?: (query: string) => string | null;
  /** Also prefer titles that start with the query phrase in these shop categories. */
  preferTitlePrefixesInCategories?: readonly string[];
  /** How this shop's search theme moves to the next page. */
  searchPagination?: "pg" | "ps";
  /**
   * false for a shop whose quantity is only an in-stock flag (e-komponent
   * sends 1 for every product): stock is then null and extra.inStock says
   * whether it is available. Default true.
   */
  stockIsCounted?: boolean;
  /**
   * Quantities at or above this are the shop's placeholder for "in stock",
   * not a count. Default TSOFT_UNCOUNTED_STOCK (99999); Görsu uses 9999 and 10000.
   */
  uncountedStockFrom?: number;
}

/** T-Soft writes the lira as "TL". */
const currencyCode = (value: string): string => {
  const upper = value.trim().toUpperCase();
  return upper === "TL" || upper === "YTL" ? "TRY" : upper;
};

const nonEmpty = (value: string | null | undefined): string | null => (value?.trim() ? value.trim() : null);

const rankSearchProducts = (query: string, products: RawTsoftProduct[], preferredCategories: ReadonlySet<string>): RawTsoftProduct[] => {
  const exactMatch = exactSearchMatch(query);
  const title = searchTitle(query);
  const prefix = `${title} `;
  const isPhrase = title.includes(" ");
  return rankByPriority(products, (product) => {
    const exact = exactMatch(product.name, product.code, product.model);
    if (exact > 0) return exact;
    if (isPhrase && product.category && preferredCategories.has(product.category) && searchTitle(product.name).startsWith(prefix)) return 1;
    return 0;
  });
};

/** Products from a search page, each decoded on its own; one that will not decode is kept as text so the schema reports it. */
export const extractProducts = (provider: string, html: string): unknown[] => {
  if (!PRODUCT_DATA_MARKER.test(html)) {
    throw new ProviderSchemaError(provider, "search page", [
      "window['PRODUCT_DATA']: declaration not found; the storefront no longer embeds product data the way T-Soft did",
    ]);
  }
  return [...html.matchAll(PRODUCT_DATA_PUSH)].map((match) => {
    const text = decodeJsString(match[1]!);
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  });
};

/** Infinite-scroll themes show a result count instead of a link to the next page. */
const searchTotal = (html: string): number | null => {
  const info = htmlToText(elementMatching(html, /^(?:pagination-info-bar|ttl-pro)$/) ?? "");
  const total =
    /^Toplam ([\d.]+) ürün bulunmaktadır\.$/.exec(info)?.[1] ??
    /ile ilgili\s*<span\b[^>]*>([\d.]+)<\/span>\s*ürün bulundu\s*<\/div>\s*<\/div>\s*<input\b[^>]*\bdata-toggle="product-loader"/.exec(
      html
    )?.[1];
  return total ? Number(total.replaceAll(".", "")) : null;
};

const nextSearchPage = (id: string, pagination: "pg" | "ps", html: string, url: URL, seen: number): URL | null => {
  const page = Number(url.searchParams.get(pagination) ?? 1);
  const link = /<a\b[^>]*\sclass="(?:(?:[^"]*\s)?pagination-next(?=\s|")[^"]*|next)"[^>]*>/i.exec(html)?.[0];
  const href = decodeEntities(/\bhref="([^"]+)"/.exec(link ?? "")?.[1] ?? "");
  if (href) {
    const target = URL.canParse(href, url.href) ? new URL(href, url.href) : null;
    if (
      !target ||
      target.origin !== url.origin ||
      target.pathname !== url.pathname ||
      foldBrand(target.searchParams.get("q") ?? "") !== foldBrand(url.searchParams.get("q") ?? "") ||
      Number(target.searchParams.get(pagination)) !== page + 1
    ) {
      throw new ProviderSchemaError(id, "search page", ["pagination-next: expected the next page on the same storefront search"]);
    }
  } else if (pagination !== "ps" || (searchTotal(html) ?? 0) <= seen) {
    return null;
  }
  // Keep the original query and filters. Older themes repeat q as Arama in the pager.
  const next = new URL(url);
  next.searchParams.set(pagination, String(page + 1));
  return next;
};

export const toTsoftOffer = (shop: TsoftShop, raw: RawTsoftProduct, fetchedAt: string): Offer => {
  const currency = currencyCode(raw.currency_target);
  const uncounted = shop.stockIsCounted === false || raw.quantity >= (shop.uncountedStockFrom ?? TSOFT_UNCOUNTED_STOCK);
  return {
    provider: shop.meta.id,
    sku: raw.code,
    // Maker shops rarely give a manufacturer part number; "model" is empty on both shops seen.
    mpn: nonEmpty(raw.model),
    manufacturer: nonEmpty(raw.brand),
    description: nonEmpty(raw.name),
    stock: uncounted ? null : Math.max(0, Math.floor(raw.quantity)),
    moq: null,
    orderMultiple: null,
    packaging: null,
    // Both views come from the shop itself: no rate arithmetic, no rounding drift.
    // Out-of-stock products come without prices.
    priceBreaks:
      raw.sale_price != null && raw.sale_price > 0
        ? [
            {
              quantity: 1,
              unitPrice: raw.sale_price,
              unitPriceExVat: raw.sale_price,
              unitPriceIncVat: raw.total_sale_price ?? null,
              currency,
            },
          ]
        : [],
    vat: { rate: raw.vat, source: "provider" },
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: new URL(raw.url.replace(/^\/*/, "/"), shop.baseUrl).toString(),
    shipping: shop.meta.shipping,
    priceBasis: shop.meta.priceBasis,
    extra: {
      ...(raw.total_base_price != null && raw.total_sale_price != null && raw.total_base_price > raw.total_sale_price
        ? { listPriceWithVat: raw.total_base_price }
        : {}),
      inStock: raw.available ?? raw.quantity > 0,
      ...(uncounted && raw.quantity > 0 ? { stockNote: "the shop lists this as in stock without a count" } : {}),
      category: [raw.category_path?.replace(/\s*>\s*$/, ""), raw.category].filter(Boolean).join(" > ") || null,
      productId: raw.id,
    },
    fetchedAt,
  };
};

/** Where a product page keeps its description: themes have a numbered features tab, or a features block. */
const PRODUCT_PAGE: ProductPageShape = { description: [/^tab-features-\d+$/, "product-fullbody", "product-features"] };

/**
 * A provider for one T-Soft storefront. The shop's provider folder only
 * passes its meta and address:
 *
 *   export const robotistanProvider = createTsoftProvider({ meta, baseUrl: "https://www.robotistan.com" });
 */
export const createTsoftProvider = (shop: TsoftShop): ProviderModule => {
  const withDetails: ProviderMeta = { ...shop.meta, platform: "T-Soft", capabilities: { ...shop.meta.capabilities, details: "yes" } };
  const preferredCategories = new Set(shop.preferTitlePrefixesInCategories);
  return {
    meta: withDetails,
    hostIntervals: { [new URL(shop.baseUrl).host]: shop.intervalMs ?? 1500 },
    create: ({ http, now = () => new Date() }: ProviderContext) => ({
      meta: withDetails,
      getProduct: readProductPage(http, shop.meta, PRODUCT_PAGE, now),
      async search(query, { limit, inStockOnly }) {
        const searchUrl = (q: string) =>
          new URL(`/arama?${new URLSearchParams({ q, ...(inStockOnly ? { stock: "1" } : {}) })}`, shop.baseUrl);
        const products: RawTsoftProduct[] = [];
        const seen = new Set<string>();
        const warnings: ProviderWarning[] = [];
        let offerCount = 0;
        const readPage = async (url: URL) => {
          const { body } = await http.text(shop.meta.id, url.href, { headers: { accept: "text/html", "accept-language": "tr" } });
          const parsed = parseItems(shop.meta.id, "search result product", RawTsoftProduct, extractProducts(shop.meta.id, body));
          warnings.push(...parsed.warnings);
          return { body, items: parsed.items };
        };
        const add = (product: RawTsoftProduct) => {
          if (seen.has(product.id)) return;
          seen.add(product.id);
          products.push(product);
          if (!unpricedInStock(product)) offerCount++;
        };
        const priority = shop.priorityQuery?.(query);
        if (priority) {
          const matches = exactSearchMatch(query);
          const { items } = await readPage(searchUrl(priority));
          for (const product of items) {
            if (matches(product.name, product.code, product.model)) add(product);
          }
        }
        // The original search has its own page count, even if its first page overlaps the narrower query.
        const pageIds = priority ? new Set<string>() : seen;
        let url: URL | null = searchUrl(query);
        while (url && offerCount < limit) {
          const { body, items } = await readPage(url);
          const size = pageIds.size;
          for (const product of items) {
            add(product);
            pageIds.add(product.id);
          }
          if (!shop.searchPagination || offerCount >= limit || pageIds.size === size) break;
          url = nextSearchPage(shop.meta.id, shop.searchPagination, body, url, pageIds.size);
        }
        // A product in stock the shop has not priced is not for sale; it is left out. When no
        // product in stock has a price, the format changed instead.
        const unpriced = products.filter(unpricedInStock);
        const inStock = products.filter((item) => item.quantity > 0);
        if (unpriced.length > 0 && unpriced.length === inStock.length) {
          const issues = (["sale_price", "total_sale_price"] as const)
            .filter((field) => unpriced.some((item) => item[field] == null))
            .map((field) => `[].${field}: expected a price on some product in stock`);
          warnings.push(schemaWarning("provider_schema_changed", shop.meta.id, "search result product", issues, unpriced.length));
        }
        const items = products.filter((item) => !unpricedInStock(item));
        const ranked =
          shop.preferExactSearchMatches || preferredCategories.size > 0 ? rankSearchProducts(query, items, preferredCategories) : items;
        const fetchedAt = now().toISOString();
        return { offers: ranked.slice(0, limit).map((item) => toTsoftOffer(shop, item, fetchedAt)), warnings };
      },
    }),
  };
};
