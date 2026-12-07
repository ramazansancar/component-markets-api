import { isNoBrand } from "@/core/brand.js";
import { elementMatching, firstPdfLink } from "@/core/product-page.js";
import { priceBreak, TR_STANDARD_VAT } from "@/core/vat.js";
import { detailsFromPage } from "@/providers/details.js";
import { parseItems } from "@/providers/schema.js";
import type { Offer, ProviderMeta, ProviderModule, ProviderWarning, Vat } from "@/providers/types.js";
import { BASE_URL, productTiers, RawCard, RawTier, readCatalog } from "./api.js";

export const meta: ProviderMeta = {
  id: "entegreci",
  name: "Entegreci",
  homepage: BASE_URL,
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search pages", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: BASE_URL }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The shop shows prices with VAT ("KDV Dahil"); the price without VAT is worked out at the standard rate.
  priceBasis: { vat: "included", duties: "n/a" },
  platform: "WooCommerce",
  capabilities: { search: "yes", details: "yes" },
  terms: {
    freeShippingFrom: { amount: 2500, currency: "TRY" },
    flatShippingFee: { amount: 168, currency: "TRY" },
    source: BASE_URL,
    checkedAt: "2026-12-07",
  },
  docs: "docs/providers/entegreci.md",
  contract: { query: "lm358" },
};

const HEADERS = { accept: "text/html", "accept-language": "tr" };
const VAT: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };
const prices = (tiers: RawCard["tiers"]) =>
  tiers.map(({ quantity, amount }) => priceBreak(quantity, amount, "TRY", meta.priceBasis, VAT)).sort((a, b) => a.quantity - b.quantity);

const toOffer = (card: RawCard, fetchedAt: string): Offer => {
  const priceBreaks = prices(card.tiers);
  return {
    provider: meta.id,
    sku: card.sku,
    mpn: card.name,
    manufacturer: card.brand && !isNoBrand(card.brand) ? card.brand : null,
    description: card.name,
    stock: card.stock,
    moq: null,
    orderMultiple: null,
    packaging: null,
    priceBreaks,
    vat: VAT,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: card.datasheetUrl,
    url: card.url,
    shipping: meta.shipping,
    priceBasis: meta.priceBasis,
    extra: {
      inStock: card.stock > 0,
      ...(card.priceOnRequest ? { priceOnRequest: true } : {}),
      ...(card.stockNote ? { stockNote: card.stockNote } : {}),
    },
    fetchedAt,
  };
};

export const entegreciProvider: ProviderModule = {
  meta,
  hostIntervals: { [new URL(BASE_URL).host]: 1500 },
  create: ({ http, now = () => new Date() }) => ({
    meta,
    async search(query, { limit }) {
      const pending = [`${BASE_URL}/?${new URLSearchParams({ s: query, post_type: "product" })}`];
      const visited = new Set<string>();
      const cards = new Map<string, RawCard>();
      const warnings: ProviderWarning[] = [];
      for (const address of pending) {
        if (visited.has(address)) continue;
        const { body, url } = await http.text(meta.id, address, { headers: HEADERS });
        visited.add(address);
        visited.add(url);
        const found = readCatalog(meta.id, body, query);
        const parsed = parseItems(meta.id, "search result product", RawCard, found.cards);
        for (const card of parsed.items) cards.set(card.url, card);
        warnings.push(...parsed.warnings);
        if (cards.size >= limit) break;
        pending.push(...found.links);
      }
      const fetchedAt = now().toISOString();
      return { offers: [...cards.values()].slice(0, limit).map((card) => toOffer(card, fetchedAt)), warnings };
    },
    async getProduct(url) {
      const { body } = await http.text(meta.id, url, { headers: HEADERS });
      const product = detailsFromPage(meta, url, body, { description: [], specs: ["eg-urun__teknik"] }, now().toISOString());
      const { items, warnings } = parseItems(meta.id, "product price break", RawTier, productTiers(body));
      return {
        product: { ...product, datasheetUrl: firstPdfLink(elementMatching(body, "eg-belgeler") ?? "", url), priceBreaks: prices(items) },
        warnings,
      };
    },
  }),
};
