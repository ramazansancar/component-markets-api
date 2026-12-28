import { createTsoftProvider } from "@/platforms/tsoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "gorsuelektronik",
  name: "Görsu Elektronik",
  homepage: "https://gorsuelektronik.com",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Search pages", stock: "Count, or in stock" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://gorsuelektronik.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (sale_price); the price with VAT comes from the shop as well.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/gorsuelektronik.md",
  contract: { query: "esp32" },
};

export const gorsuelektronikProvider = createTsoftProvider({
  meta,
  baseUrl: "https://gorsuelektronik.com",
  searchPagination: "pg",
  uncountedStockFrom: 9999,
});
