import { isNoBrand } from "@/core/brand.js";
import { ResponseCache } from "@/core/cache.js";
import { ProviderApiError } from "@/core/errors.js";
import { htmlToText } from "@/core/product-page.js";
import { exactSearchMatch, rankByPriority, searchTitle } from "@/core/rank.js";
import { priceBreak } from "@/core/vat.js";
import { parseEnvelope, parseItems } from "@/providers/schema.js";
import type { Offer, ProviderMeta, ProviderModule, Vat } from "@/providers/types.js";
import { BASE_URL, CATALOG_URL, productPath, RawCatalog, RawProduct } from "./api.js";

export const meta: ProviderMeta = {
  id: "solarburda",
  name: "SolarBurda",
  homepage: BASE_URL,
  kind: "distributor",
  access: "public-endpoints",
  documentation: { access: "Public JSON catalogue", stock: "Availability or inquiry" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: BASE_URL }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes", details: "yes" },
  docs: "docs/providers/solarburda.md",
  contract: { query: "mppt" },
};

const toOffer = (item: RawProduct, fetchedAt: string): Offer => {
  const vat: Vat = { rate: item.vatRate, source: "provider" };
  const otherPrice =
    !item.priceHidden && item.sourceCurrency !== "TRY" && item.sourcePriceEntry !== null
      ? { amount: item.sourcePriceEntry, currency: item.sourceCurrency, vat: item.sourcePriceVatMode, listAmount: null }
      : null;
  return {
    provider: meta.id,
    sku: item.code,
    mpn: null,
    manufacturer: item.brand && !isNoBrand(item.brand) ? item.brand : null,
    description: item.name,
    stock: item.stock === "unavailable" ? 0 : null,
    moq: null,
    orderMultiple: null,
    packaging: null,
    // The storefront always displays the main price in lira, even for a dollar-denominated product.
    priceBreaks: item.priceHidden ? [] : [priceBreak(1, item.price, "TRY", meta.priceBasis, vat)],
    ...(otherPrice && { otherCurrencyPrices: [otherPrice] }),
    vat,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: BASE_URL + productPath(item),
    shipping: meta.shipping,
    priceBasis: meta.priceBasis,
    extra: {
      stockText: item.stockLabel,
      ...(item.stock !== "inquiry" && { inStock: item.stock === "available" }),
      ...(item.priceHidden && { priceOnRequest: true }),
    },
    fetchedAt,
  };
};

export const solarburdaProvider: ProviderModule = {
  meta,
  hostIntervals: { [new URL(BASE_URL).host]: 1500 },
  create: ({ http, now = () => new Date() }) => {
    // The storefront downloads one catalogue for all searches and details.
    const cache = new ResponseCache(5 * 60_000, 1);
    const catalogue = () =>
      cache.resolve(CATALOG_URL, async () => {
        const data = await http.json(meta.id, CATALOG_URL, { headers: { accept: "application/json" } });
        const { products } = parseEnvelope(meta.id, "public catalogue", RawCatalog, data);
        const { items, warnings } = parseItems(meta.id, "catalogue product", RawProduct, products);
        const visible = items.filter((item) => item.active && item.published && !item.archived);
        return { visible, warnings, fetchedAt: now().toISOString() };
      });
    return {
      meta,
      async search(query, { limit }) {
        const words = searchTitle(query).split(" ").filter(Boolean);
        if (!words.length) return { offers: [], warnings: [] };
        const { visible, warnings, fetchedAt } = await catalogue();
        const matches = visible.filter((item) => {
          const text = searchTitle(`${item.name} ${item.code} ${item.brand}`);
          return words.every((word) => text.includes(word));
        });
        const exact = exactSearchMatch(query);
        const ranked = rankByPriority(matches, (item) => 2 * exact(item.name, item.code) + Number(item.stock === "available"));
        return { offers: ranked.slice(0, limit).map((item) => toOffer(item, fetchedAt)), warnings };
      },
      async getProduct(url) {
        const { visible, warnings, fetchedAt } = await catalogue();
        const path = new URL(url).pathname;
        const item = visible.find((product) => productPath(product) === path);
        if (!item) throw new ProviderApiError(meta.id, "Product not found in the public catalogue", 404);
        const offer = toOffer(item, fetchedAt);
        return {
          product: {
            provider: meta.id,
            url: offer.url,
            name: item.name,
            description: htmlToText(item.description || item.short) || null,
            specs: Object.entries(item.specs).map(([name, value]) => ({ name, value })),
            sku: offer.sku,
            manufacturer: offer.manufacturer,
            mpn: null,
            datasheetUrl: null,
            priceBreaks: offer.priceBreaks,
            ...(offer.otherCurrencyPrices && { otherCurrencyPrices: offer.otherCurrencyPrices }),
            extra: offer.extra,
            fetchedAt,
          },
          warnings,
        };
      },
    };
  },
};
