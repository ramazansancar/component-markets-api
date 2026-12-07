import { createQukasoftProvider } from "@/platforms/qukasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "ionbatech",
  name: "ionbatech",
  homepage: "https://market.ionbatech.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Every search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://market.ionbatech.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // No page says whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/ionbatech.md",
  contract: { query: "lifepo4" },
};

export const ionbatechProvider = createQukasoftProvider({ meta, baseUrl: "https://market.ionbatech.com" });
