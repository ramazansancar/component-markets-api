import { priceBreak, TR_STANDARD_VAT } from "@/core/vat.js";
import { readProductPage } from "@/providers/details.js";
import { parseEnvelope, parseItems } from "@/providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule, Vat } from "@/providers/types.js";
import { type RawCategoryNode, RawCategorySearch, RawListResponse, RawVariant, REDIRECT_VARIANT_URL } from "./api.js";

export const meta: ProviderMeta = {
  id: "ozdisan",
  name: "Özdisan",
  homepage: "https://www.ozdisan.com",
  kind: "distributor",
  access: "public-endpoints",
  documentation: { access: "Site endpoints", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.ozdisan.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Guest list prices, without VAT; business accounts may see other prices.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes", byMpn: "planned", bySku: "planned", details: "yes" },
  docs: "docs/providers/ozdisan.md",
  contract: { query: "NE555", mpn: "NE555DR" },
};

const BASE_URL = "https://www.ozdisan.com";
const CDN_URL = "https://cdn.ozdisan.com/public";

/** The list endpoint gives no VAT rate; the price-with-VAT view uses Turkey's standard rate. */
const VAT: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };

/** Categories searched per query, most matches first. Each one is a request. */
const MAX_CATEGORIES = 3;

interface Leaf {
  sequenceId: number;
  count: number;
  path: string[];
}

/** Leaf categories of a search's category tree that hold matches, most matches first. */
export const leafCategories = (nodes: readonly RawCategoryNode[], path: string[] = []): Leaf[] =>
  nodes
    .flatMap((node): Leaf[] => {
      const here = [...path, node.name];
      if (node.subCategories?.length) return leafCategories(node.subCategories, here);
      return (node.productCount ?? 0) > 0 ? [{ sequenceId: node.sequenceId, count: node.productCount ?? 0, path: here }] : [];
    })
    .sort((a, b) => b.count - a.count);

/** Datasheet paths come as full URLs, paths under the CDN, or bare file names. */
export const datasheetUrl = (path: string | null | undefined): string | null => {
  const value = path?.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  const trimmed = value.replace(/^\/+/, "");
  if (trimmed.startsWith("public/")) return `${CDN_URL}/${encodeURI(trimmed.slice("public/".length))}`;
  if (trimmed.includes("/")) return `${CDN_URL}/${encodeURI(trimmed)}`;
  return `${CDN_URL}/product/assets/${encodeURIComponent(trimmed)}`;
};

const wholePositive = (value: number | null | undefined): number | null =>
  value != null && Number.isFinite(value) && value >= 1 ? Math.floor(value) : null;

const nonEmpty = (value: string | null | undefined): string | null => (value?.trim() ? value.trim() : null);

export const toOffer = (raw: RawVariant, category: string[], fetchedAt: string): Offer => {
  const { availability } = raw;
  const showStock = availability.isShowStock !== false && availability.totalStock != null;
  const showPrice = availability.isShowPrice !== false;
  return {
    provider: meta.id,
    sku: raw.erpRefId,
    mpn: raw.sku.trim(),
    manufacturer: nonEmpty(raw.manufacturer?.name),
    description: nonEmpty(raw.description),
    stock: showStock ? Math.max(0, Math.floor(availability.totalStock!)) : null,
    moq: wholePositive(availability.minimumOrderQuantity),
    orderMultiple: wholePositive(availability.orderQuantityMultiplier),
    packaging: nonEmpty(raw.variantPackageType),
    priceBreaks: showPrice
      ? (raw.prices ?? [])
          .map((price) => priceBreak(price.breakQuantity, price.price, (price.currencyCode ?? "TRY").toUpperCase(), meta.priceBasis, VAT))
          .sort((a, b) => a.quantity - b.quantity)
      : [],
    vat: VAT,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: datasheetUrl(raw.medias?.pdfPath),
    url: raw.fullPath ? `${BASE_URL}/p/${raw.fullPath.replace(/^\/+/, "")}` : `${BASE_URL}/p/urun/urun-${encodeURIComponent(raw.erpRefId)}`,
    shipping: meta.shipping,
    priceBasis: meta.priceBasis,
    extra: {
      category: category.join(" > "),
      mpq: wholePositive(availability.mpq),
      upcomingStock: raw.upcomingStock ?? null,
      rohs: raw.isRohs ?? null,
      packagingOptions: raw.packagingOptions ?? [],
    },
    fetchedAt,
  };
};

/**
 * Özdisan, read through the endpoints its own site uses. A search asks for
 * the categories that hold matches, then lists the matches in the busiest
 * few of them; the list is the only endpoint with prices and stock.
 */
export const ozdisanProvider: ProviderModule = {
  meta,
  // ozdisan-mcp keeps to two requests at a time; one every half second is gentler still.
  hostIntervals: { "www.ozdisan.com": 500 },
  create: ({ http, now = () => new Date() }: ProviderContext) => {
    const post = (path: string, body: unknown) =>
      http.json(meta.id, `${BASE_URL}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", "accept-language": "tr" },
        body: JSON.stringify(body),
        // Reads, though sent as POST: safe to retry.
        retries: 2,
      });

    return {
      meta,
      // The product page's schema.org data holds the parametric table; there is no description element to read.
      getProduct: readProductPage(http, meta, { description: [] }, now),
      async search(query, { limit }) {
        const tree = parseEnvelope(
          meta.id,
          "category search response",
          RawCategorySearch,
          await post("/api/categories/categories", { filters: { search: query } })
        );

        // A search naming one product exactly is answered with that product's address instead of a tree.
        const redirect = tree.redirectVariantUrl ? REDIRECT_VARIANT_URL.exec(tree.redirectVariantUrl) : null;
        const leaves: Leaf[] = redirect
          ? [{ sequenceId: Number(redirect[1]), count: 1, path: [] }]
          : leafCategories(tree.categories).slice(0, MAX_CATEGORIES);

        const raw: { item: unknown; category: string[] }[] = [];
        for (const leaf of leaves) {
          if (raw.length >= limit) break;
          const list = parseEnvelope(
            meta.id,
            "product list response",
            RawListResponse,
            await post("/api/ps", {
              type: "GetListData",
              catSequenceId: String(leaf.sequenceId),
              pagination: { currentPage: 1, pageSize: limit - raw.length },
              sort: {},
              currencyCode: "TRY",
              search: query,
            })
          );
          const path = leaf.path.length > 0 ? leaf.path : list.categoryTree ? [list.categoryTree.name] : [];
          for (const item of list.variantList.data) raw.push({ item, category: path });
        }

        const { items, warnings } = parseItems(
          meta.id,
          "product list item",
          RawVariant,
          raw.map((entry) => entry.item)
        );
        // parseItems keeps order but drops failures, so match categories back by product code.
        const categoryOf = new Map(raw.map((entry) => [(entry.item as { erpRefId?: unknown })?.erpRefId, entry.category] as const));
        const fetchedAt = now().toISOString();
        // A product listed under two matching categories is one offer.
        const offers = new Map<string, Offer>();
        for (const item of items) {
          if (!offers.has(item.erpRefId)) offers.set(item.erpRefId, toOffer(item, categoryOf.get(item.erpRefId) ?? [], fetchedAt));
        }
        return { offers: [...offers.values()].slice(0, limit), warnings };
      },
    };
  },
};
