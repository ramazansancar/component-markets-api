import { createTsoftProvider } from "@/platforms/tsoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "direnc",
  name: "Direnç.net",
  homepage: "https://www.direnc.net",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Search pages", stock: "Count, or in stock" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.direnc.net" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (sale_price); the shown price with VAT is in extra.priceWithVat.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/direnc.md",
  contract: { query: "NE555" },
};

export const direncProvider = createTsoftProvider({ meta, baseUrl: "https://www.direnc.net", searchPagination: "ps" });
