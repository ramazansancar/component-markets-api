import { createOpenCartProvider } from "@/platforms/opencart/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "gunesdukkan",
  name: "Güneş Dükkan",
  homepage: "https://www.gunesdukkan.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "Not shown" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.gunesdukkan.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 0, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.gunesdukkan.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/gunesdukkan.md",
  contract: { query: "mppt" },
};

export const gunesdukkanProvider = createOpenCartProvider({ meta, baseUrl: "https://www.gunesdukkan.com" });
