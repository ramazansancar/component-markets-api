import { createIdeasoftProvider } from "@/platforms/ideasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "kartalotomasyon",
  name: "Kartal Otomasyon",
  homepage: "https://www.kartalotomasyon.com.tr",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Suggestions + product pages", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.kartalotomasyon.com.tr" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (priceWithCurrency - discountWithCurrency); the price with VAT comes from the shop as well.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/kartalotomasyon.md",
  contract: { query: "sensör" },
};

export const kartalotomasyonProvider = createIdeasoftProvider({ meta, baseUrl: "https://www.kartalotomasyon.com.tr" });
