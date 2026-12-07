import { createAkinsoftProvider } from "@/platforms/akinsoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "bbcelektronik",
  name: "BBC Elektronik",
  homepage: "https://bbcelektronik.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://bbcelektronik.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Every card and product page labels the price "KDV Dahil".
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 1500, currency: "TRY" },
    flatShippingFee: null,
    source: "https://bbcelektronik.com",
    checkedAt: "2026-11-10",
  },
  docs: "docs/providers/bbcelektronik.md",
  contract: { query: "lm358" },
};

export const bbcelektronikProvider = createAkinsoftProvider({ meta, baseUrl: "https://bbcelektronik.com" });
