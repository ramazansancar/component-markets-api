import { createQukasoftProvider } from "@/platforms/qukasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "filamentmarketim",
  name: "Filament Marketim",
  homepage: "https://www.filamentmarketim.com",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Every search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.filamentmarketim.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // No page says whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 1500, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.filamentmarketim.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/filamentmarketim.md",
  contract: { query: "pla" },
};

export const filamentmarketimProvider = createQukasoftProvider({ meta, baseUrl: "https://www.filamentmarketim.com" });
