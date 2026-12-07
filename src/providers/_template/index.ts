import { priceBreak, TR_STANDARD_VAT } from "@/core/vat.js";
import { parseEnvelope, parseItems } from "@/providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule, Vat } from "@/providers/types.js";
import { RawProduct, RawSearchResponse } from "./api.js";

/**
 * A provider to copy. Not in the registry.
 *
 *   1. Copy this folder to src/providers/<id>/ and fill in `meta`.
 *   2. Describe the raw response in api.ts (only the fields you read).
 *   3. Map raw → Offer in `toOffer`. Unknown values are null, never left out.
 *   4. Add the module to PROVIDERS in src/providers/registry.ts.
 *   5. Save real responses under src/__tests__/fixtures/<id>/ (strip anything
 *      personal) and test the mapping against them.
 *   6. Write docs/providers/<id>.md: access, limits, keys, price basis, with
 *      links to the provider's own documentation and the date you checked.
 */
export const meta: ProviderMeta = {
  id: "example",
  name: "Example Parts",
  homepage: "https://parts.example.com",
  kind: "distributor",
  access: "official-api",
  documentation: { access: "Official API", stock: "Count" },
  env: [{ name: "EXAMPLE_API_KEY", secret: true, description: "API key from https://parts.example.com/account/api" }],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://parts.example.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: { min: 1, max: 3 } },
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes", byMpn: "planned" },
  docs: "docs/providers/example.md",
  contract: { query: "NE555", mpn: "NE555P" },
};

const BASE_URL = "https://parts.example.com/api/v1";

/**
 * The VAT rate behind the with/without-VAT prices. Use the provider's own rate
 * per product when it gives one ({ rate, source: "provider" }); otherwise the
 * country's standard rate, marked as assumed.
 */
const VAT: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };

const nonEmpty = (value: string | null | undefined): string | null => (value?.trim() ? value.trim() : null);

/** Relative links made absolute against the shop; anything unparseable becomes null. */
const absolute = (value: string | null | undefined): string | null => {
  if (!value) return null;
  try {
    return new URL(value, meta.homepage).toString();
  } catch {
    return null;
  }
};

const toOffer = (raw: RawProduct, currency: string, fetchedAt: string): Offer => ({
  provider: meta.id,
  sku: raw.code,
  mpn: nonEmpty(raw.mpn),
  manufacturer: nonEmpty(raw.brand),
  description: nonEmpty(raw.name),
  stock: raw.stock == null ? null : Math.max(0, raw.stock),
  moq: raw.prices.length ? Math.min(...raw.prices.map((price) => price.qty)) : null,
  orderMultiple: null,
  packaging: null,
  // priceBreak fills in the price with and without VAT from the quoted one.
  priceBreaks: raw.prices
    .map((price) => priceBreak(price.qty, price.price, currency.toUpperCase(), meta.priceBasis, VAT))
    .sort((a, b) => a.quantity - b.quantity),
  vat: VAT,
  leadTimeDays: null,
  lifecycle: null,
  datasheetUrl: absolute(raw.datasheet),
  url: absolute(raw.url) ?? meta.homepage,
  shipping: meta.shipping,
  priceBasis: meta.priceBasis,
  extra: {},
  fetchedAt,
});

export const templateProvider: ProviderModule = {
  meta,
  // Spacing for a site that is not built for API traffic. An official API
  // with a published rate limit can say so here instead.
  hostIntervals: { "parts.example.com": 1000 },
  create: ({ http, credentials, now = () => new Date() }: ProviderContext) => ({
    meta,
    async search(query, { limit }) {
      const url = `${BASE_URL}/search?${new URLSearchParams({ q: query, limit: String(limit) })}`;
      const data = await http.json(meta.id, url, { headers: { "x-api-key": credentials.EXAMPLE_API_KEY! } });
      const envelope = parseEnvelope(meta.id, "search response", RawSearchResponse, data);
      const { items, warnings } = parseItems(meta.id, "search item", RawProduct, envelope.products);
      const fetchedAt = now().toISOString();
      return { offers: items.map((item) => toOffer(item, envelope.currency, fetchedAt)), warnings };
    },
  }),
};
