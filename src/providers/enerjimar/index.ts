import { createAkilliProvider } from "@/platforms/akilliticaret/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "enerjimar",
  name: "Enerjimar",
  homepage: "https://enerjimar.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://enerjimar.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Each product carries its price with and without VAT; the page shows the one with it.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/enerjimar.md",
  contract: { query: "mppt" },
};

export const enerjimarProvider = createAkilliProvider({ meta, baseUrl: "https://enerjimar.com" });
