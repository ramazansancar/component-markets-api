import { createQukasoftProvider } from "@/platforms/qukasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "akimla",
  name: "Akımla",
  homepage: "https://www.akimla.com",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Every search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.akimla.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices include VAT: the cart's total with VAT equals the product price (checked by hand, 2026-11-09).
  priceBasis: { vat: "included", duties: "n/a" },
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

export const akimlaProvider = createQukasoftProvider({ meta, baseUrl: "https://www.akimla.com" });
