import { isNoBrand } from "@/core/brand.js";
import { ProviderSchemaError } from "@/core/errors.js";
import { flightPayload, flightValue } from "@/core/next-flight.js";
import { rankByQuery } from "@/core/rank.js";
import { detailsFromPage, type ProductPageShape } from "@/providers/details.js";
import { parseItems } from "@/providers/schema.js";
import type { Offer, ProductDetails, ProviderContext, ProviderMeta, ProviderModule, ProviderWarning } from "@/providers/types.js";
import { RawRadikalProduct } from "./api.js";

export const meta: ProviderMeta = {
  id: "radikalsolar",
  name: "Radikal Solar",
  homepage: "https://market.radikalsolar.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://market.radikalsolar.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Each product states whether its price includes VAT; on the ones seen it does.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes", details: "yes" },
  docs: "docs/providers/radikalsolar.md",
  contract: { query: "mppt" },
};

const BASE_URL = "https://market.radikalsolar.com";

/** The page's description is its schema.org text; the technical table is schema.org additionalProperty. */
const PRODUCT_PAGE: ProductPageShape = { description: [] };

const round = (value: number): number => Math.round(value * 1e6) / 1e6;

export const toRadikalOffer = (raw: RawRadikalProduct, fetchedAt: string): Offer => {
  const { currency, sellingPrice, taxRatePct, priceIncludesTax } = raw.pricing;
  const factor = 1 + taxRatePct / 100;
  const brand = raw.brandName?.trim() || null;
  return {
    provider: meta.id,
    sku: raw.sku?.trim() || null,
    mpn: null,
    manufacturer: brand && !isNoBrand(brand) ? brand : null,
    description: raw.name.trim(),
    stock: raw.inStock === false ? 0 : null,
    moq: null,
    orderMultiple: null,
    packaging: null,
    // Both views from the shop's own rate; the price is in the product's currency, as the shop keeps it.
    priceBreaks:
      sellingPrice > 0
        ? [
            {
              quantity: 1,
              unitPrice: sellingPrice,
              unitPriceExVat: priceIncludesTax ? round(sellingPrice / factor) : sellingPrice,
              unitPriceIncVat: priceIncludesTax ? sellingPrice : round(sellingPrice * factor),
              currency,
            },
          ]
        : [],
    vat: { rate: taxRatePct, source: "provider" },
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: `${BASE_URL}/urun/${raw.slug}`,
    shipping: meta.shipping,
    priceBasis: { vat: priceIncludesTax ? "included" : "excluded", duties: "n/a" },
    extra: {
      ...(raw.inStock == null ? {} : { inStock: raw.inStock }),
      ...(raw.categoryName ? { category: raw.categoryName } : {}),
      ...(raw.salesUnit ? { salesUnit: raw.salesUnit } : {}),
    },
    fetchedAt,
  };
};

/** Radikal Solar, read from its search page's flight data; details from the product page. */
export const radikalsolarProvider: ProviderModule = {
  meta,
  hostIntervals: { "market.radikalsolar.com": 1500 },
  create: ({ http, now = () => new Date() }: ProviderContext) => ({
    meta,
    async getProduct(url): Promise<{ product: ProductDetails; warnings: ProviderWarning[] }> {
      const { body } = await http.text(meta.id, url, { headers: { accept: "text/html", "accept-language": "tr" } });
      return { product: detailsFromPage(meta, url, body, PRODUCT_PAGE, now().toISOString()), warnings: [] };
    },
    async search(query, { limit }) {
      const { body } = await http.text(meta.id, `${BASE_URL}/arama?${new URLSearchParams({ q: query })}`, {
        headers: { accept: "text/html", "accept-language": "tr" },
      });
      const payload = flightPayload(body);
      if (!payload)
        throw new ProviderSchemaError(meta.id, "search page", ["self.__next_f: no page data; the storefront has probably changed"]);
      const products = flightValue(payload, "products");
      // A search with no results has no product list at all.
      const list = Array.isArray(products) ? products : [];
      const { items, warnings } = parseItems(meta.id, "product", RawRadikalProduct, list);
      const ranked = rankByQuery(query, items, (product) => ({
        text: `${product.name} ${product.sku ?? ""}`,
        available: product.inStock !== false,
      }));
      const fetchedAt = now().toISOString();
      return { offers: ranked.slice(0, limit).map((product) => toRadikalOffer(product, fetchedAt)), warnings };
    },
  }),
};
