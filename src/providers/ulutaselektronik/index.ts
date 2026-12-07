import { createIdeasoftProvider } from "@/platforms/ideasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "ulutaselektronik",
  name: "Ulutaş Elektronik",
  homepage: "https://www.ulutaselektronik.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Suggestions + product pages", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.ulutaselektronik.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (priceWithCurrency - discountWithCurrency); the price with VAT comes from the shop as well.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/ulutaselektronik.md",
  contract: { query: "sensör" },
};

export const ulutaselektronikProvider = createIdeasoftProvider({ meta, baseUrl: "https://www.ulutaselektronik.com" });
