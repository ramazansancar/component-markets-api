import { ProviderApiError, ProviderSchemaError } from "@/core/errors.js";
import { exactSearchMatch, rankByPriority } from "@/core/rank.js";
import { priceBreak, TR_STANDARD_VAT } from "@/core/vat.js";
import { type ProductPageShape, readProductPage } from "@/providers/details.js";
import { parseEnvelope, parseItems, schemaWarning } from "@/providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule, ProviderWarning, Vat } from "@/providers/types.js";
import {
  DEFAULT_IKAS_API_URL,
  nextDataOf,
  type RawIkasConfig,
  RawIkasProduct,
  type RawIkasVariant,
  RawNextData,
  RawSearchResponse,
  SEARCH_QUERY,
} from "./api.js";

export interface IkasShop {
  meta: ProviderMeta;
  /** Origin of the storefront, e.g. https://market.samm.com */
  baseUrl: string;
  /** Spacing between requests to the shop's own pages, in ms. Default 1500. */
  intervalMs?: number;
  /** Read a full first page so exact matches can be ranked before the caller's limit. */
  preferExactSearchMatches?: boolean;
  /** Adapt the query to a storefront's search spelling. */
  storefrontQuery?: (query: string) => string;
}

/** The storefront settings change rarely; the page that carries them weighs over a megabyte. */
const CONFIG_TTL_MS = 12 * 60 * 60 * 1000;

/** Spacing between requests to the ikas API, which every ikas shop shares. */
const API_INTERVAL_MS = 500;

/** Most results asked for in one search. */
const MAX_PER_PAGE = 50;

/** ikas shows prices with VAT and says nothing about the rate in search results. */
const VAT: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };

const AUTH_CODES = new Set(["UNAUTHENTICATED", "UNAUTHORIZED"]);

const clean = (value: string | null | undefined): string | null => {
  const text = value?.replace(/\s+/g, " ").trim();
  return text ? text : null;
};

/** The price list of the routing the storefront settings were read for, or null for base prices. */
export const priceListOf = (config: RawIkasConfig): string | null =>
  config.routings?.find((routing) => routing.id === config.storefrontRoutingId)?.priceListId ?? null;

/** The variant's price at the storefront's price list. */
const priceFor = (variant: RawIkasVariant, priceListId: string | null) =>
  variant.prices.find((price) => (price.priceListId ?? null) === priceListId);

/** Names of the variant's values ("Red", "10 cm"), in the product's variant type order. */
const variantLabel = (product: RawIkasProduct, variant: RawIkasVariant): string | null => {
  const names = (product.productVariantTypes ?? []).flatMap(({ variantType }) => {
    const chosen = variant.variantValues?.find((value) => value.variantTypeId === variantType.id);
    const name = chosen && variantType.values.find((value) => value.id === chosen.variantValueId)?.name;
    return name ? [name] : [];
  });
  return names.length ? names.join(" / ") : null;
};

export const toIkasOffers = (
  shop: IkasShop,
  config: RawIkasConfig,
  product: RawIkasProduct,
  fetchedAt: string
): { offers: Offer[]; unpriced: number } => {
  const priceListId = priceListOf(config);
  const locations = new Set(config.stockLocationIds ?? []);
  let unpriced = 0;
  const offers = product.variants
    .filter((variant) => variant.isActive !== false && variant.deleted !== true)
    .flatMap((variant): Offer[] => {
      const price = priceFor(variant, priceListId);
      if (!price) {
        unpriced++;
        return [];
      }
      const discounted = price.discountPrice != null && price.discountPrice < price.sellPrice;
      const withVat = discounted ? price.discountPrice! : price.sellPrice;
      const stock = (variant.stocks ?? [])
        .filter((entry) => locations.size === 0 || (entry.stockLocationId != null && locations.has(entry.stockLocationId)))
        .reduce((sum, entry) => sum + Math.max(0, entry.stockCount), 0);
      const label = variantLabel(product, variant);
      const brand = clean(product.brand?.name);
      return [
        {
          provider: shop.meta.id,
          sku: clean(variant.sku),
          mpn: null,
          manufacturer: brand,
          description: [clean(product.name), label].filter(Boolean).join(" - ") || null,
          stock: Math.floor(stock),
          moq: null,
          orderMultiple: null,
          packaging: null,
          // A price of 0 is how a shop hides the price.
          priceBreaks: withVat > 0 ? [priceBreak(1, withVat, price.currencyCode, shop.meta.priceBasis, VAT)] : [],
          vat: VAT,
          leadTimeDays: null,
          lifecycle: null,
          datasheetUrl: null,
          url: new URL(`/${product.metaData.slug.replace(/^\/+/, "")}`, shop.baseUrl).toString(),
          shipping: shop.meta.shipping,
          priceBasis: shop.meta.priceBasis,
          extra: {
            ...(discounted ? { listPriceWithVat: price.sellPrice } : {}),
            inStock: stock > 0,
            ...(variant.sellIfOutOfStock ? { soldWhenOutOfStock: true } : {}),
            ...(variant.barcodeList?.length ? { barcodes: variant.barcodeList } : {}),
            category: clean(product.categories?.[0]?.name),
            ...(label ? { variant: label } : {}),
            productId: product.id,
            variantId: variant.id,
          },
          fetchedAt,
        },
      ];
    });
  return { offers, unpriced };
};

interface Cached {
  config: RawIkasConfig;
  expires: number;
}

/** Where a product page keeps its description: a text block whose class differs by theme, repeated on the page. */
const PRODUCT_PAGE: ProductPageShape = { description: ["prose", "tab-content"], longestDescription: true };

/**
 * A provider for one ikas storefront. The shop's provider folder only passes
 * its meta and address:
 *
 *   export const sammProvider = createIkasProvider({ meta, baseUrl: "https://market.samm.com" });
 */
export const createIkasProvider = (shop: IkasShop): ProviderModule => ({
  meta: { ...shop.meta, platform: "ikas", capabilities: { ...shop.meta.capabilities, details: "yes" } },
  hostIntervals: { [new URL(shop.baseUrl).host]: shop.intervalMs ?? 1500, [new URL(DEFAULT_IKAS_API_URL).host]: API_INTERVAL_MS },
  create: ({ http, now = () => new Date() }: ProviderContext) => {
    const id = shop.meta.id;
    let cached: Cached | null = null;
    let loading: Promise<RawIkasConfig> | null = null;

    const loadConfig = async (): Promise<RawIkasConfig> => {
      const { body } = await http.text(id, `${shop.baseUrl}/search`, { headers: { accept: "text/html", "accept-language": "tr" } });
      const data = nextDataOf(body);
      if (data === null)
        throw new ProviderSchemaError(id, "storefront page", [
          "__NEXT_DATA__: not found; the shop no longer looks like an ikas storefront",
        ]);
      return parseEnvelope(id, "storefront page", RawNextData, data).props.pageProps.configJson;
    };

    const config = async (fresh = false): Promise<RawIkasConfig> => {
      if (!fresh && cached && cached.expires > now().getTime()) return cached.config;
      loading ??= loadConfig()
        .then((value) => {
          cached = { config: value, expires: now().getTime() + CONFIG_TTL_MS };
          return value;
        })
        .finally(() => {
          loading = null;
        });
      return loading;
    };

    const ask = async (settings: RawIkasConfig, query: string, perPage: number) => {
      const { body } = await http.text(id, `${settings.apiUrl ?? DEFAULT_IKAS_API_URL}?op=searchProducts`, {
        method: "POST",
        retries: 2,
        // The API explains a query it rejects (a field that was removed or renamed) in a 400's body.
        okStatuses: [400],
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "x-api-key": settings.apiKey,
          "x-sfid": settings.storefrontId,
          "x-sfrid": settings.storefrontRoutingId,
        },
        body: JSON.stringify({
          query: SEARCH_QUERY,
          variables: {
            input: { query, page: 1, perPage, salesChannelId: settings.salesChannelId, priceListId: priceListOf(settings), locale: "tr" },
          },
        }),
      });
      let data: unknown;
      try {
        data = JSON.parse(body);
      } catch {
        throw new ProviderApiError(id, "the ikas storefront API returned something other than JSON", 502);
      }
      return parseEnvelope(id, "search response", RawSearchResponse, data);
    };

    return {
      meta: { ...shop.meta, platform: "ikas", capabilities: { ...shop.meta.capabilities, details: "yes" } },
      getProduct: readProductPage(http, shop.meta, PRODUCT_PAGE, now),
      async search(query, { limit }) {
        const perPage = shop.preferExactSearchMatches ? MAX_PER_PAGE : Math.min(limit, MAX_PER_PAGE);
        const storefrontQuery = shop.storefrontQuery?.(query) ?? query;
        let settings = await config();
        let answer = await ask(settings, storefrontQuery, perPage);
        const codes = (answer.errors ?? []).map((error) => error.extensions?.code ?? "UNKNOWN");
        if (codes.some((code) => AUTH_CODES.has(code))) {
          // The storefront key may have been rotated: read the settings again, once.
          settings = await config(true);
          answer = await ask(settings, storefrontQuery, perPage);
        }
        if (answer.errors?.length) {
          const validation = answer.errors.filter((error) => error.extensions?.code === "GRAPHQL_VALIDATION_FAILED");
          // Validation messages name fields and types only, never the values sent.
          if (validation.length)
            throw new ProviderSchemaError(
              id,
              "search response",
              validation.map((error) => `searchProducts: ${error.message}`)
            );
          const failed = answer.errors.map((error) => error.extensions?.code ?? "UNKNOWN");
          throw new ProviderApiError(
            id,
            `the ikas storefront API refused the search (${[...new Set(failed)].join(", ")})`,
            failed.some((code) => AUTH_CODES.has(code)) ? 401 : 502
          );
        }
        const results = answer.data?.searchProducts?.results;
        if (!results) throw new ProviderSchemaError(id, "search response", ["data.searchProducts: missing"]);

        const parsed = parseItems(id, "search result product", RawIkasProduct, results);
        const fetchedAt = now().toISOString();
        let unpriced = 0;
        const offers = parsed.items.flatMap((product) => {
          const mapped = toIkasOffers(shop, settings, product, fetchedAt);
          unpriced += mapped.unpriced;
          return mapped.offers;
        });
        const warnings: ProviderWarning[] = [...parsed.warnings];
        if (unpriced > 0) {
          warnings.push(
            schemaWarning(
              "provider_schema_changed",
              id,
              "search result price",
              ["variants[].prices: no price for the storefront's price list"],
              unpriced
            )
          );
        }
        const exactMatch = exactSearchMatch(query);
        const ranked = shop.preferExactSearchMatches
          ? rankByPriority(offers, (offer) => exactMatch(offer.description ?? "", offer.sku))
          : offers;
        return { offers: ranked.slice(0, limit), warnings };
      },
    };
  },
});
