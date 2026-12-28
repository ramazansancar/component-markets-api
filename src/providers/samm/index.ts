import { createTsoftProvider } from "@/platforms/tsoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "samm",
  name: "Samm Market",
  homepage: "https://market.samm.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search pages", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://market.samm.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 1500, currency: "TRY" },
    flatShippingFee: null,
    source: "https://market.samm.com",
    checkedAt: "2026-12-28",
  },
  docs: "docs/providers/samm.md",
  contract: { query: "raspberry pi" },
};

export const sammProvider = createTsoftProvider({
  meta,
  baseUrl: "https://market.samm.com",
  preferExactSearchMatches: true,
  searchPagination: "pg",
  // The standalone boards can be many pages behind cases and displays in the broad search.
  priorityQuery: (query) => (/^raspberry pi 5$/i.test(query) ? `${query} gb` : null),
});
