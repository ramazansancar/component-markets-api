import { parseEnvelope, parseItems } from "../../providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule, ProviderWarning } from "../../providers/types.js";
import { objectLiteralToJson, pageParamsLiteral, RawCatalogProduct, RawCatalogSearch, RawPageProduct } from "./api.js";

export interface IdeasoftShop {
  meta: ProviderMeta;
  /** Origin of the storefront, e.g. https://www.hatfon.com */
  baseUrl: string;
  /** Spacing between requests to the shop, in ms. Default 1000. */
  intervalMs?: number;
  /**
   * Product pages read per search. Prices are only on product pages, so each
   * offer costs one page; the suggestion list holds ten products at most.
   * Default 5.
   */
  detailLimit?: number;
}

const DEFAULT_DETAIL_LIMIT = 5;

/** Key added to each parsed product page to pair it with the listed product it was read for. */
const LISTED_INDEX = "__listedIndex";

/** Brand names shops use for "no brand"; not a manufacturer. */
const NO_BRAND = new Set(["diğer", "diger", "other", "markasız", "markasiz", "genel"]);

const clean = (value: string | null | undefined): string | null => {
  const text = value?.replace(/\s+/g, " ").trim();
  return text ? text : null;
};

const round = (value: number): number => Math.round(value * 1e6) / 1e6;

/** Lower case the Turkish way, without diacritics, for matching a query against product names. */
const fold = (text: string): string => text.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu, "").replace(/ı/g, "i");

/**
 * The suggestion list comes in the shop's own order (alphabetical on the
 * shops seen), so the products that mention more of the query are read
 * first, and among those the ones in stock.
 */
export const rankByQuery = (query: string, products: readonly RawCatalogProduct[]): RawCatalogProduct[] => {
  const words = fold(query)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const score = (product: RawCatalogProduct) => {
    const name = fold(product.name);
    return words.filter((word) => name.includes(word)).length;
  };
  return products
    .map((product, index) => ({ product, index, score: score(product), inStock: product.stockAmount > 0 }))
    .sort((a, b) => b.score - a.score || Number(b.inStock) - Number(a.inStock) || a.index - b.index)
    .map(({ product }) => product);
};

/** The product declared on a product page; text the parser cannot read is returned as is, so the schema reports it. */
export const extractPageProduct = (html: string): unknown => {
  const literal = pageParamsLiteral(html);
  if (literal === null) return "pageParams not found on the product page";
  try {
    return (JSON.parse(objectLiteralToJson(literal)) as { product?: unknown }).product;
  } catch {
    return literal;
  }
};

export const toIdeasoftOffer = (shop: IdeasoftShop, listed: RawCatalogProduct, page: RawPageProduct, fetchedAt: string): Offer => {
  const exVat = round(page.priceWithCurrency - page.discountWithCurrency);
  const incVat = round(page.salePrice);
  const brand = clean(page.brandName);
  return {
    provider: shop.meta.id,
    sku: clean(page.sku),
    mpn: null,
    manufacturer: brand && !NO_BRAND.has(brand.toLocaleLowerCase("tr")) ? brand : null,
    description: clean(listed.name) ?? clean(page.fullName),
    stock: Math.floor(listed.stockAmount),
    moq: null,
    orderMultiple: null,
    packaging: null,
    // A price of 0 is how a shop hides the price ("ask for a quote").
    priceBreaks:
      incVat > 0 ? [{ quantity: 1, unitPrice: exVat, unitPriceExVat: exVat, unitPriceIncVat: incVat, currency: page.currency }] : [],
    vat: { rate: page.tax, source: "provider" },
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: new URL(listed.url, shop.baseUrl).toString(),
    shipping: shop.meta.shipping,
    priceBasis: shop.meta.priceBasis,
    extra: {
      ...(page.discountWithCurrency > 0 ? { listPriceWithVat: round(page.priceWithCurrency * (1 + page.tax / 100)) } : {}),
      inStock: listed.stockAmount > 0,
      category: clean(page.categoryName),
      ...(clean(page.variantName) ? { variant: clean(page.variantName) } : {}),
      productId: listed.id,
    },
    fetchedAt,
  };
};

/**
 * A provider for one IdeaSoft storefront. The shop's provider folder only
 * passes its meta and address:
 *
 *   export const hatfonelektronikProvider = createIdeasoftProvider({ meta, baseUrl: "https://www.hatfon.com" });
 *
 * A search reads the suggestion list (stock) and then the pages of the best
 * matching products (price, VAT, stock code, brand).
 */
export const createIdeasoftProvider = (shop: IdeasoftShop): ProviderModule => ({
  meta: shop.meta,
  hostIntervals: { [new URL(shop.baseUrl).host]: shop.intervalMs ?? 1000 },
  create: ({ http, now = () => new Date() }: ProviderContext) => ({
    meta: shop.meta,
    async search(query, { limit }) {
      const { body } = await http.text(shop.meta.id, `${shop.baseUrl}/catalog/search?${new URLSearchParams({ q: query })}`, {
        headers: { accept: "application/json", "accept-language": "tr", "x-requested-with": "XMLHttpRequest" },
      });
      let data: unknown;
      try {
        data = JSON.parse(body);
      } catch {
        data = body.trim().slice(0, 1);
      }
      const entries = parseEnvelope(shop.meta.id, "catalog search response", RawCatalogSearch, data);
      const listedProducts = entries.filter(
        (entry) => typeof entry === "object" && entry !== null && (entry as { type?: unknown }).type === "product"
      );
      const listed = parseItems(shop.meta.id, "catalog search product", RawCatalogProduct, listedProducts);
      const chosen = rankByQuery(query, listed.items).slice(0, Math.min(limit, shop.detailLimit ?? DEFAULT_DETAIL_LIMIT));

      const pages = await Promise.allSettled(
        chosen.map(async (product) => {
          const page = await http.text(shop.meta.id, new URL(product.url, shop.baseUrl).toString(), {
            headers: { accept: "text/html", "accept-language": "tr" },
          });
          return extractPageProduct(page.body);
        })
      );
      const failed = pages.filter((page) => page.status === "rejected");
      // One product page that fails (removed meanwhile) must not hide the others; all failing is the shop failing.
      if (chosen.length > 0 && failed.length === chosen.length) throw failed[0]!.reason;

      // parseItems drops what does not parse, so each page carries the position of its listed product.
      const raws = pages.flatMap((page, index) => {
        if (page.status === "rejected") return [];
        const raw = page.value;
        return [typeof raw === "object" && raw !== null ? { ...raw, [LISTED_INDEX]: index } : raw];
      });
      const parsed = parseItems(shop.meta.id, "product page", RawPageProduct, raws);
      const fetchedAt = now().toISOString();
      const offers = parsed.items.map((page) =>
        toIdeasoftOffer(shop, chosen[(page as Record<string, unknown>)[LISTED_INDEX] as number]!, page, fetchedAt)
      );
      const warnings: ProviderWarning[] = [...listed.warnings, ...parsed.warnings];
      return { offers, warnings };
    },
  }),
});
