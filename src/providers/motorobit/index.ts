import { createTsoftProvider } from "@/platforms/tsoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "motorobit",
  name: "Motorobit",
  homepage: "https://www.motorobit.com",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Search pages", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.motorobit.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (sale_price); the price with VAT comes from the shop as well.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/motorobit.md",
  contract: { query: "arduino" },
};

export const motorobitProvider = createTsoftProvider({
  meta,
  baseUrl: "https://www.motorobit.com",
  searchPagination: "ps",
  preferTitlePrefixesInCategories: ["Raspberry Pi Modelleri"],
});
