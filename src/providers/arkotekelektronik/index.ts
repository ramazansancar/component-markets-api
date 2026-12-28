import { createTsoftProvider } from "@/platforms/tsoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "arkotekelektronik",
  name: "Arkotek Elektronik",
  homepage: "https://arkotekelektronik.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search pages", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://arkotekelektronik.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (sale_price); the price with VAT comes from the shop as well.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/arkotekelektronik.md",
  contract: { query: "arduino" },
};

export const arkotekelektronikProvider = createTsoftProvider({ meta, baseUrl: "https://arkotekelektronik.com", searchPagination: "ps" });
