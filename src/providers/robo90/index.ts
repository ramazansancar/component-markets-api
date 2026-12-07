import { createTsoftProvider } from "@/platforms/tsoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "robo90",
  name: "Robo90",
  homepage: "https://www.robo90.com",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Search pages", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.robo90.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (sale_price); the price with VAT comes from the shop as well.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/robo90.md",
  contract: { query: "esp32" },
};

export const robo90Provider = createTsoftProvider({
  meta,
  baseUrl: "https://www.robo90.com",
  preferExactSearchMatches: true,
  searchPagination: "pg",
});
