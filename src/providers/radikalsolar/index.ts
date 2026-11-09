import { foldBrand, isNoBrand } from "../../core/brand.js";
import { ProviderSchemaError } from "../../core/errors.js";
import { priceBreak, TR_STANDARD_VAT } from "../../core/vat.js";
import { detailsFromPage, type ProductPageShape } from "../details.js";
import { parseEnvelope, parseItems, schemaWarning } from "../schema.js";
import type { Offer, ProductDetails, ProviderContext, ProviderMeta, ProviderModule, ProviderWarning, Vat } from "../types.js";
import { PRODUCT_PATH, RawRadikalProduct, RawSitemap, SITEMAP_URL } from "./api.js";

export const meta: ProviderMeta = {
  id: "radikalsolar",
  name: "Radikal Solar",
  homepage: "https://market.radikalsolar.com",
  kind: "distributor",
  access: "scrape",
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://market.radikalsolar.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The product page's schema.org price is with VAT; the page itself shows it without ("+ KDV").
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes", details: "yes" },
  docs: "docs/providers/radikalsolar.md",
  contract: { query: "mppt" },
};

const BASE_URL = "https://market.radikalsolar.com";
const VAT: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };
/** The sitemap changes when products do; half a day is fresh enough for a list of addresses. */
const SITEMAP_TTL_MS = 12 * 60 * 60_000;
/** Each offer is a product page: a search reads this many at most. */
const PAGES_PER_SEARCH = 5;

/** The page's description is its schema.org text; the technical table is schema.org additionalProperty. */
const PRODUCT_PAGE: ProductPageShape = { description: [] };

const wordsOf = (text: string): string[] =>
  foldBrand(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** Product addresses whose words hold every word of the query, those naming more of it first. */
export const matchPaths = (query: string, paths: readonly string[]): string[] => {
  const words = wordsOf(query);
  return paths
    .map((path, index) => {
      const slug = path.replace("/urun/", "").split("-");
      const joined = slug.join("");
      const hits = words.filter((word) => slug.includes(word) || joined.includes(word)).length;
      return { path, index, hits, exact: words.filter((word) => slug.includes(word)).length };
    })
    .filter((entry) => entry.hits === words.length && words.length > 0)
    .sort((a, b) => b.exact - a.exact || a.index - b.index)
    .map((entry) => entry.path);
};

/** The schema.org Product block as parsed JSON, or null. */
export const productBlock = (html: string): unknown => {
  for (const [, raw] of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      // A single object, a list (as here), or an object with a @graph list.
      const items = [JSON.parse(raw!) as unknown]
        .flat()
        .flatMap((item) => [item, ...((item as { "@graph"?: unknown[] } | null)?.["@graph"] ?? [])]);
      const found = items.find((item) => (item as { "@type"?: string } | null)?.["@type"] === "Product");
      if (found) return found;
    } catch {}
  }
  return null;
};

export const toRadikalOffer = (url: string, raw: RawRadikalProduct, fetchedAt: string): Offer => {
  const inStock = raw.offers.availability ? /InStock|LimitedAvailability/i.test(raw.offers.availability) : null;
  const brand = raw.brand?.name?.trim() || null;
  return {
    provider: meta.id,
    sku: raw.sku == null ? null : String(raw.sku),
    mpn: null,
    manufacturer: brand && !isNoBrand(brand) ? brand : null,
    description: raw.name.trim(),
    stock: inStock === false ? 0 : null,
    moq: null,
    orderMultiple: null,
    packaging: null,
    priceBreaks: raw.offers.price > 0 ? [priceBreak(1, raw.offers.price, raw.offers.priceCurrency, meta.priceBasis, VAT)] : [],
    vat: VAT,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url,
    shipping: meta.shipping,
    priceBasis: meta.priceBasis,
    extra: { ...(inStock === null ? {} : { inStock }) },
    fetchedAt,
  };
};

/** Radikal Solar: its sitemap as the catalogue, product pages for prices and stock. */
export const radikalsolarProvider: ProviderModule = {
  meta,
  hostIntervals: { "market.radikalsolar.com": 1000 },
  create: ({ http, now = () => new Date() }: ProviderContext) => {
    let catalogue: { paths: string[]; until: number } | null = null;
    const page = (url: string) => http.text(meta.id, url, { headers: { accept: "text/html", "accept-language": "tr" } });

    const productPaths = async (): Promise<string[]> => {
      if (catalogue && catalogue.until > now().getTime()) return catalogue.paths;
      const { body } = await http.text(meta.id, SITEMAP_URL, { headers: { accept: "application/xml" } });
      const xml = parseEnvelope(meta.id, "sitemap", RawSitemap, body);
      const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
        .map((match) => new URL(match[1]!).pathname)
        .filter((path) => PRODUCT_PATH.test(path));
      if (paths.length === 0) throw new ProviderSchemaError(meta.id, "sitemap", ["loc: no product addresses (/urun/...) in the sitemap"]);
      catalogue = { paths, until: now().getTime() + SITEMAP_TTL_MS };
      return paths;
    };

    return {
      meta,
      async getProduct(url): Promise<{ product: ProductDetails; warnings: ProviderWarning[] }> {
        const { body } = await page(url);
        return { product: detailsFromPage(meta, url, body, PRODUCT_PAGE, now().toISOString()), warnings: [] };
      },
      async search(query, { limit }) {
        const chosen = matchPaths(query, await productPaths()).slice(0, Math.min(limit, PAGES_PER_SEARCH));
        const urls = chosen.map((path) => new URL(path, BASE_URL).toString());
        const pages = await Promise.all(
          urls.map(async (url) => {
            try {
              return { url, block: productBlock((await page(url)).body) };
            } catch {
              // A product gone since the sitemap was read; the others still answer.
              return { url, block: undefined };
            }
          })
        );
        const fetchedAt = now().toISOString();
        const offers: Offer[] = [];
        const problems: string[] = [];
        let skipped = 0;
        for (const { url, block } of pages) {
          if (block === undefined) continue;
          const parsed = parseItems(meta.id, "product page", RawRadikalProduct, [block]);
          const [raw] = parsed.items;
          if (raw) offers.push(toRadikalOffer(url, raw, fetchedAt));
          else {
            skipped++;
            for (const issue of parsed.warnings[0]?.issues ?? []) if (!problems.includes(issue)) problems.push(issue);
          }
        }
        const warnings = skipped ? [schemaWarning("provider_schema_changed", meta.id, "product page", problems, skipped)] : [];
        return { offers, warnings };
      },
    };
  },
};
