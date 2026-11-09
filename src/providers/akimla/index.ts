import { createSuperketProvider } from "../../platforms/superket/index.js";
import type { ProviderMeta } from "../types.js";

export const meta: ProviderMeta = {
  id: "akimla",
  name: "Akımla",
  homepage: "https://www.akimla.com",
  kind: "maker-shop",
  access: "scrape",
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.akimla.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The pages do not say whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 1000, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.akimla.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/akimla.md",
  contract: { query: "arduino" },
};

export const akimlaProvider = createSuperketProvider({ meta, baseUrl: "https://www.akimla.com" });
