import { isNoBrand } from "@/core/brand.js";
import { elementMatching, firstPdfLink, specsFromText } from "@/core/product-page.js";
import { exactSearchMatch, rankByPriority } from "@/core/rank.js";
import { priceBreak, TR_STANDARD_VAT } from "@/core/vat.js";
import { separateSpecs } from "@/providers/details.js";
import { parseEnvelope, parseItems } from "@/providers/schema.js";
import type { Offer, ProviderMeta, ProviderModule, ProviderWarning, Vat } from "@/providers/types.js";
import { BASE_URL, RawCard, RawProduct, readCatalog, readProduct } from "./api.js";

export const meta: ProviderMeta = {
  id: "komponentstore",
  name: "Komponent Store",
  homepage: BASE_URL,
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: BASE_URL }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes", details: "yes" },
  terms: { freeShippingFrom: { amount: 2500, currency: "TRY" }, flatShippingFee: null, source: BASE_URL, checkedAt: "2026-12-07" },
  docs: "docs/providers/komponentstore.md",
  contract: { query: "sensör" },
};

const HEADERS = { accept: "text/html", "accept-language": "tr" };
const VAT: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };

const toOffer = (card: RawCard, fetchedAt: string): Offer => ({
  provider: meta.id,
  sku: null,
  mpn: null,
  manufacturer: null,
  description: card.name,
  stock: card.inStock === false ? 0 : null,
  moq: null,
  orderMultiple: null,
  packaging: null,
  priceBreaks: card.amount === null ? [] : [priceBreak(1, card.amount, "TRY", meta.priceBasis, VAT)],
  vat: VAT,
  leadTimeDays: null,
  lifecycle: null,
  datasheetUrl: null,
  url: new URL(card.path, BASE_URL).href,
  shipping: meta.shipping,
  priceBasis: meta.priceBasis,
  extra: {
    ...(card.category ? { category: card.category } : {}),
    ...(card.inStock === null ? {} : { inStock: card.inStock }),
    ...(card.amount === null ? { priceNotShown: true } : {}),
  },
  fetchedAt,
});

export const komponentstoreProvider: ProviderModule = {
  meta,
  hostIntervals: { [new URL(BASE_URL).host]: 1500 },
  create: ({ http, now = () => new Date() }) => ({
    meta,
    async search(query, { limit }) {
      let url: string | null = `${BASE_URL}/arama?${new URLSearchParams({ q: query })}`;
      const visited = new Set<string>();
      const cards = new Map<string, RawCard>();
      const warnings: ProviderWarning[] = [];
      while (url && !visited.has(url) && cards.size < limit) {
        visited.add(url);
        const { body } = await http.text(meta.id, url, { headers: HEADERS });
        const found = readCatalog(meta.id, body, query);
        const parsed = parseItems(meta.id, "search result product", RawCard, found.cards);
        for (const card of parsed.items) cards.set(card.path, card);
        warnings.push(...parsed.warnings);
        url = found.next;
      }
      const exactMatch = exactSearchMatch(query);
      const ranked = rankByPriority([...cards.values()], (card) => exactMatch(card.name));
      const fetchedAt = now().toISOString();
      return { offers: ranked.slice(0, limit).map((card) => toOffer(card, fetchedAt)), warnings };
    },
    async getProduct(url) {
      const { body } = await http.text(meta.id, url, { headers: HEADERS });
      const { name, description, facts, amount, net, inStock } = parseEnvelope(meta.id, "product page", RawProduct, readProduct(body));
      const { sku, brand, specs } = separateSpecs([...facts, ...specsFromText(description)]);
      return {
        product: {
          provider: meta.id,
          url,
          name,
          description: description || null,
          specs,
          sku,
          mpn: null,
          manufacturer: brand && !isNoBrand(brand) ? brand : null,
          datasheetUrl: firstPdfLink(elementMatching(body, "product-description-copy") ?? "", url),
          priceBreaks:
            amount === null ? [] : [{ quantity: 1, unitPrice: amount, unitPriceIncVat: amount, unitPriceExVat: net, currency: "TRY" }],
          extra: { inStock, ...(amount === null ? { priceNotShown: true } : {}) },
          fetchedAt: now().toISOString(),
        },
        warnings: [],
      };
    },
  }),
};
