import { createTsoftProvider } from "@/platforms/tsoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "robolinkmarket",
  name: "Robolink Market",
  homepage: "https://www.robolinkmarket.com",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Search pages", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.robolinkmarket.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (sale_price); the price with VAT comes from the shop as well.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/robolinkmarket.md",
  contract: { query: "arduino uno" },
};

export const robolinkmarketProvider = createTsoftProvider({
  meta,
  baseUrl: "https://www.robolinkmarket.com",
  preferExactSearchMatches: true,
  searchPagination: "pg",
});
