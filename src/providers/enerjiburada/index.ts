import { createOpenCartProvider } from "@/platforms/opencart/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "enerjiburada",
  name: "Enerji Burada",
  homepage: "https://www.enerjiburada.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "Not shown" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.enerjiburada.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/enerjiburada.md",
  contract: { query: "mppt" },
};

export const enerjiburadaProvider = createOpenCartProvider({ meta, baseUrl: "https://www.enerjiburada.com" });
