import { createOpenCartProvider } from "@/platforms/opencart/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "cksenerji",
  name: "CKS Enerji",
  homepage: "https://cksenerji.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "Not shown" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://cksenerji.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 750, currency: "TRY" },
    flatShippingFee: null,
    source: "https://cksenerji.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/cksenerji.md",
  contract: { query: "mppt" },
};

export const cksenerjiProvider = createOpenCartProvider({ meta, baseUrl: "https://cksenerji.com" });
