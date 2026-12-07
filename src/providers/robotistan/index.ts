import { createTsoftProvider } from "@/platforms/tsoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "robotistan",
  name: "Robotistan",
  homepage: "https://www.robotistan.com",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Search pages", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.robotistan.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (sale_price); the shown price with VAT is in extra.priceWithVat.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/robotistan.md",
  contract: { query: "arduino uno" },
};

export const robotistanProvider = createTsoftProvider({
  meta,
  baseUrl: "https://www.robotistan.com",
  preferExactSearchMatches: true,
  searchPagination: "ps",
});
