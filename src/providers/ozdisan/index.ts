import { ResponseCache } from "@/core/cache.js";
import { ProviderSchemaError } from "@/core/errors.js";
import { nextDataOf } from "@/core/html.js";
import { priceBreak, TR_STANDARD_VAT } from "@/core/vat.js";
import { readProductPage } from "@/providers/details.js";
import { parseEnvelope, parseItems } from "@/providers/schema.js";
import type { Offer, ProductAnswer, ProviderContext, ProviderMeta, ProviderModule, ProviderWarning, Vat } from "@/providers/types.js";
import { type RawCategoryNode, RawCategoryPage, RawCategorySearch, RawVariant, REDIRECT_VARIANT_URL } from "./api.js";

export const meta: ProviderMeta = {
  id: "ozdisan",
  name: "Özdisan",
  homepage: "https://www.ozdisan.com",
  kind: "distributor",
  access: "public-endpoints",
  documentation: { access: "Category search + product tables", stock: "Count" },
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

/** The product table gives no VAT rate; the price-with-VAT view uses Turkey's standard rate. */
const VAT: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };

/** Categories searched per query, most matches first. */
const MAX_CATEGORIES = 3;

interface Leaf {
  sequenceId: number;
  slug: string;
  count: number;
  path: string[];
}

/** Leaf categories of a search's category tree that hold matches, most matches first. */
export const leafCategories = (nodes: readonly RawCategoryNode[], path: string[] = []): Leaf[] =>
  nodes
    .flatMap((node): Leaf[] => {
      const here = [...path, node.name];
      if (node.subCategories?.length) return leafCategories(node.subCategories, here);
      return (node.productCount ?? 0) > 0
        ? [{ sequenceId: node.sequenceId, slug: node.slug, count: node.productCount ?? 0, path: here }]
        : [];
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

// The storefront redirects a unique match to its product URL. Find that exact stock code
// in the public family listing, without returning any of the other variants.
const familyQueries = (query: string) => {
  const words = query.trim().split(/\s+/);
  if (words.length > 1) return [words.slice(0, -1).join(" ")];
  const model = /^([a-z]{2,})(\d{3,})$/i.exec(query);
  if (model) return [model[2]!, model[1]!];
  return [Array.from(query).slice(0, -1).join("")];
};

const redirectStatuses = [301, 302, 307, 308];

export const ozdisanProvider: ProviderModule = {
  meta,
  hostIntervals: { "www.ozdisan.com": 1500 },
  create: ({ http, now = () => new Date() }: ProviderContext) => {
    const details = new ResponseCache(15 * 60_000, 500);
    const readPage = readProductPage(http, meta, { description: [] }, now);

    const listing = async (slug: string, search: string, pageSize: number) => {
      const url = new URL(`/ps/${encodeURIComponent(slug)}`, BASE_URL);
      if (search) url.searchParams.set("s", search);
      url.searchParams.set("pageSize", String(pageSize));
      const response = await http.request(meta.id, url.href, {
        headers: { accept: "text/html", "accept-language": "tr" },
        redirect: "manual",
        okStatuses: redirectStatuses,
      });
      if (redirectStatuses.includes(response.status)) {
        await response.body?.cancel();
        const location = response.headers.get("location") ?? "";
        const product = URL.canParse(location, BASE_URL) ? new URL(location, BASE_URL) : null;
        const match =
          product?.origin === BASE_URL && product.pathname.startsWith("/p/") ? REDIRECT_VARIANT_URL.exec(product.pathname.slice(3)) : null;
        if (!match || match[1] !== slug)
          throw new ProviderSchemaError(meta.id, "category redirect", ["expected a product in the selected category"]);
        return { sku: match[2]!, list: null };
      }
      const page = parseEnvelope(
        meta.id,
        "product list response",
        RawCategoryPage,
        nextDataOf(await http.readText(meta.id, url.href, response))
      );
      const props = page.props.pageProps;
      if (props.search.trim().toLowerCase() !== search.trim().toLowerCase()) {
        throw new ProviderSchemaError(meta.id, "product list response", ["search: expected the requested filter"]);
      }
      return { sku: null, list: props.pageData };
    };

    return {
      meta,
      getProduct: (url) => details.resolve(url, () => readPage(url)),
      async search(query, { limit }) {
        const data = await http.json(meta.id, `${BASE_URL}/api/categories/categories`, {
          method: "POST",
          headers: { "content-type": "application/json", "accept-language": "tr" },
          body: JSON.stringify({ filters: { search: query } }),
          retries: 2,
        });
        const tree = parseEnvelope(meta.id, "category search response", RawCategorySearch, data);
        const redirect = tree.redirectVariantUrl ? REDIRECT_VARIANT_URL.exec(tree.redirectVariantUrl) : null;
        const leaves = redirect ? [{ slug: redirect[1]!, path: [] }] : leafCategories(tree.categories).slice(0, MAX_CATEGORIES);
        const offers = new Map<string, Offer>();
        const warnings: ProviderWarning[] = [];
        for (const leaf of leaves) {
          if (offers.size >= limit) break;
          const result = redirect ? { sku: redirect[2]!, list: null } : await listing(leaf.slug, query, limit - offers.size);
          let list = result.list;
          if (result.sku) {
            for (const family of familyQueries(query)) {
              list = (await listing(leaf.slug, family, 50)).list;
              if (list?.variantList.data.some((item) => (item as { erpRefId?: unknown })?.erpRefId === result.sku)) break;
            }
          }
          if (!list) continue;
          const path = leaf.path.length > 0 ? leaf.path : list.categoryTree ? [list.categoryTree.name] : [];
          const parsed = parseItems(meta.id, "product list item", RawVariant, list.variantList.data);
          warnings.push(...parsed.warnings);
          const labels = new Map(list.tableProperties?.map((p) => [p.propertyId, p.name]));
          const fetchedAt = now().toISOString();
          for (const item of parsed.items) {
            if (result.sku && item.erpRefId !== result.sku) continue;
            if (offers.has(item.erpRefId)) continue;
            const offer = toOffer(item, path, fetchedAt);
            offers.set(item.erpRefId, offer);
            const specs = (item.properties ?? [])
              .map((p) => ({ name: (labels.get(p.id) ?? p.key).trim(), value: p.value.trim() }))
              .filter(({ name, value }) => name && value && value !== "-" && value !== "N/A");
            details.set<ProductAnswer>(offer.url, {
              product: {
                provider: meta.id,
                url: offer.url,
                name: offer.mpn,
                description: offer.description,
                specs,
                sku: offer.sku,
                mpn: offer.mpn,
                manufacturer: offer.manufacturer,
                datasheetUrl: offer.datasheetUrl,
                priceBreaks: offer.priceBreaks,
                extra: {},
                fetchedAt,
              },
              warnings: [],
            });
            if (offers.size >= limit) break;
          }
        }
        return { offers: [...offers.values()], warnings };
      },
    };
  },
};
