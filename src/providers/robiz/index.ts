import { foldBrand, isNoBrand } from "@/core/brand.js";
import { ProviderApiError, ProviderSchemaError } from "@/core/errors.js";
import { REPO_URL, SERVICE_NAME } from "@/core/project.js";
import { rankByQuery } from "@/core/rank.js";
import { priceBreak, TR_STANDARD_VAT } from "@/core/vat.js";
import { detailsFromPage, type ProductPageShape } from "@/providers/details.js";
import { parseEnvelope, parseItems } from "@/providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule, ProviderWarning } from "@/providers/types.js";
import { FEED_URL, RawRobizFeed, RawRobizProduct } from "./api.js";

export const meta: ProviderMeta = {
  id: "robiz",
  name: "Robiz",
  homepage: "https://robiz.net",
  kind: "maker-shop",
  access: "official-api",
  documentation: { access: "Shop's product file", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://robiz.net" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes", details: "yes" },
  platform: "OpenCart",
  docs: "docs/providers/robiz.md",
  contract: { query: "arduino" },
};

/** Like every other request of this project, plus what the shop's rules require: "Bot" in the name. */
const USER_AGENT = `${SERVICE_NAME}-Bot (+${REPO_URL})`;

/** The shop's rule: at most one request every 15 minutes. */
const REFRESH_MS = 15 * 60_000;
/** The shop's rule: double the wait on repeated failures, up to an hour. */
const MAX_BACKOFF_MS = 60 * 60_000;
/** Old content beats none while the shop is unreachable, but not for long: these are prices. */
const MAX_STALE_MS = 6 * 60 * 60_000;

interface Feed {
  products: RawRobizProduct[];
  warnings: ProviderWarning[];
  etag: string | null;
  lastModified: string | null;
  /** When the shop last confirmed this content. */
  fetchedAt: string;
}

const clean = (value: string | null | undefined): string | null => {
  const text = value?.replace(/\s+/g, " ").trim();
  return text ? text : null;
};

const wordsOf = (text: string): string[] =>
  foldBrand(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** Everything a search may find a product by. */
const searchableText = (product: RawRobizProduct): string =>
  [
    product.ad,
    product.model,
    product.marka,
    product.rbz_kodu,
    ...(product.barkodlar ?? []).map((code) => code.deger),
    ...(product.kategoriler ?? []),
  ]
    .filter(Boolean)
    .join(" ");

/** The days in "10-15 Gün" or "Ön Sipariş 15 Gün", the longer end of a range. */
const leadDays = (stockText: string | null): number | null => {
  const days = /(\d+)\s*G[üu]n/i.exec(stockText ?? "");
  return days ? Number(days[1]) : null;
};

export const toRobizOffer = (product: RawRobizProduct, fetchedAt: string): Offer => {
  const price = product.fiyat!;
  const inStock = product.durum === "satista";
  const stockText = clean(product.stok_metni);
  const brand = clean(product.marka);
  const codes = product.barkodlar ?? [];
  // Most entries repeat the shop's code, whatever type they are labelled with.
  const ownCodes = codes.filter((code) => code.deger !== product.rbz_kodu);
  const days = inStock ? null : leadDays(stockText);
  const name = clean(product.ad);
  const model = clean(product.model);
  // Half the products' model only repeats the name.
  const ownModel = model && foldBrand(model) !== foldBrand(name ?? "") ? model : null;
  const tiers = [...(product.adet_indirimi ?? [])].sort((a, b) => a.min_adet - b.min_adet);
  return {
    provider: meta.id,
    sku: clean(product.rbz_kodu),
    mpn: ownCodes.find((code) => code.tur === "MPN")?.deger ?? null,
    manufacturer: brand && !isNoBrand(brand) ? brand : null,
    description: name,
    // On sale says nothing about how many.
    stock: inStock ? null : 0,
    moq: null,
    orderMultiple: null,
    packaging: null,
    priceBreaks: [
      {
        quantity: 1,
        unitPrice: price.kdv_dahil,
        unitPriceExVat: price.kdv_haric,
        unitPriceIncVat: price.kdv_dahil,
        currency: price.para_birimi,
      },
      ...tiers.map((tier) => ({
        quantity: tier.min_adet,
        unitPrice: tier.kdv_dahil,
        unitPriceExVat: tier.kdv_haric,
        unitPriceIncVat: tier.kdv_dahil,
        currency: price.para_birimi,
      })),
    ],
    vat: { rate: Math.round((price.kdv_dahil / price.kdv_haric - 1) * 100), source: "provider" },
    leadTimeDays: days,
    lifecycle: null,
    datasheetUrl: null,
    url: product.adres!,
    shipping: meta.shipping,
    priceBasis: meta.priceBasis,
    extra: {
      productId: product.id,
      inStock,
      // The shop's own name in its accounts; other shops may use a similar one, there is no standard.
      ...(ownModel ? { model: ownModel } : {}),
      ...(stockText ? { stockText } : {}),
      ...(/ön sipariş/i.test(stockText ?? "") ? { preorder: true } : {}),
      ...(ownCodes.some((code) => code.tur !== "MPN")
        ? { barcodes: ownCodes.filter((code) => code.tur !== "MPN").map((code) => code.deger) }
        : {}),
    },
    fetchedAt,
  };
};

/** The description tab, and the facts under the price: brand, model, stock code. */
const PRODUCT_PAGE: ProductPageShape = { description: ["product-extra-description"], specs: ["product-stats"] };

/** "10 adet ve üzeri 126,23TL": with VAT, as the price above it. Not every product has one. */
const QUANTITY_PRICE = /<div class="product-discount">\s*(\d+) adet ve üzeri\s*([\d.]*\d(?:,\d+)?)\s*TL\s*<\/div>/gi;

export const quantityPrices = (html: string) =>
  [...html.matchAll(QUANTITY_PRICE)].map((match) =>
    priceBreak(Number(match[1]), Number(match[2]!.replace(/\./g, "").replace(",", ".")), "TRY", meta.priceBasis, {
      rate: TR_STANDARD_VAT,
      source: "standard-rate",
    })
  );

/**
 * Robiz publishes its whole catalogue as one file and asks clients to use it
 * instead of its pages, so searches run here, on a copy refreshed no more
 * often than the shop allows.
 */
export const robizProvider: ProviderModule = {
  meta,
  hostIntervals: { "robiz.net": 1000 },
  create: ({ http, now = () => new Date() }: ProviderContext) => {
    let feed: Feed | null = null;
    let notBefore = 0;
    let failures = 0;
    let lastError: unknown = null;
    let refreshing: Promise<void> | null = null;

    const refresh = async () => {
      const response = await http.request(meta.id, FEED_URL, {
        headers: {
          "user-agent": USER_AGENT,
          ...(feed?.etag ? { "if-none-match": feed.etag } : {}),
          ...(feed?.lastModified ? { "if-modified-since": feed.lastModified } : {}),
        },
        okStatuses: [304],
        retries: 1,
        timeoutMs: 60_000,
      });
      if (response.status === 304 && feed) {
        feed.fetchedAt = now().toISOString();
        return;
      }
      let body: unknown;
      try {
        body = JSON.parse(await response.text());
      } catch {
        throw new ProviderApiError(meta.id, "The product file is not JSON", response.status);
      }
      const { urunler } = parseEnvelope(meta.id, "product file", RawRobizFeed, body);
      const { items, warnings } = parseItems(meta.id, "product", RawRobizProduct, urunler);
      feed = {
        products: items.filter((product) => product.durum !== "kapali"),
        warnings,
        etag: response.headers.get("etag"),
        lastModified: response.headers.get("last-modified"),
        fetchedAt: now().toISOString(),
      };
    };

    /** The copy to search, refreshed first when the shop's rules allow it. */
    const load = async (): Promise<Feed> => {
      if (now().getTime() >= notBefore) {
        refreshing ??= refresh()
          .then(() => {
            failures = 0;
            lastError = null;
            notBefore = now().getTime() + REFRESH_MS;
          })
          .catch((error: unknown) => {
            failures++;
            lastError = error;
            notBefore = now().getTime() + Math.min(REFRESH_MS * 2 ** (failures - 1), MAX_BACKOFF_MS);
            // A new format has to be noticed, not hidden behind the old copy.
            if (error instanceof ProviderSchemaError) feed = null;
          })
          .finally(() => {
            refreshing = null;
          });
      }
      if (refreshing) await refreshing;
      if (feed && now().getTime() - Date.parse(feed.fetchedAt) <= MAX_STALE_MS) return feed;
      throw lastError ?? new ProviderApiError(meta.id, "The product file could not be read", 0);
    };

    return {
      meta,
      /**
       * The file has no description, and the shop's rules leave product pages
       * open for what the file does not hold, one page at a time.
       */
      async getProduct(url) {
        const { body } = await http.text(meta.id, url, {
          headers: { "user-agent": USER_AGENT, accept: "text/html", "accept-language": "tr" },
        });
        const product = detailsFromPage(meta, url, body, PRODUCT_PAGE, now().toISOString());
        return { product: { ...product, priceBreaks: quantityPrices(body) }, warnings: [] };
      },
      async search(query, { limit }) {
        const { products, warnings, fetchedAt } = await load();
        const words = wordsOf(query);
        const found = products.filter((product) => {
          const text = foldBrand(searchableText(product));
          return words.every((word) => text.includes(word));
        });
        const ranked = rankByQuery(query, found, (product) => ({
          text: `${product.ad} ${product.rbz_kodu ?? ""}`,
          available: product.durum === "satista",
        }));
        return { offers: ranked.slice(0, limit).map((product) => toRobizOffer(product, fetchedAt)), warnings };
      },
    };
  },
};
