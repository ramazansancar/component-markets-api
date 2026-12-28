import { createTsoftProvider } from "@/platforms/tsoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "e-komponent",
  name: "e-komponent",
  homepage: "https://www.e-komponent.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search pages", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.e-komponent.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (sale_price); the price with VAT comes from the shop as well.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/e-komponent.md",
  contract: { query: "arduino nano" },
};

export const eKomponentProvider = createTsoftProvider({
  meta,
  baseUrl: "https://www.e-komponent.com",
  searchPagination: "pg",
  stockIsCounted: false,
});
