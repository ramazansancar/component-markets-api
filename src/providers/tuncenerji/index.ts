import { createQukasoftProvider } from "@/platforms/qukasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "tuncenerji",
  name: "Tunç Enerji",
  homepage: "https://www.tuncenerji.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Every search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.tuncenerji.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // No page says whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 2000, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.tuncenerji.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/tuncenerji.md",
  contract: { query: "inverter" },
};

export const tuncenerjiProvider = createQukasoftProvider({ meta, baseUrl: "https://www.tuncenerji.com" });
