import { createTsoftProvider } from "@/platforms/tsoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "elektrix",
  name: "Elektrix",
  homepage: "https://www.elektrix.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search pages", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.elektrix.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (sale_price); the price with VAT comes from the shop as well.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/elektrix.md",
  contract: { query: "sensor" },
};

export const elektrixProvider = createTsoftProvider({ meta, baseUrl: "https://www.elektrix.com", searchPagination: "ps" });
