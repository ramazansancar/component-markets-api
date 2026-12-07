import { createIdeasoftProvider } from "@/platforms/ideasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "entegredunyasi",
  name: "Entegre Dünyası",
  homepage: "https://www.entegredunyasi.com.tr",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Suggestions + product pages", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.entegredunyasi.com.tr" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (priceWithCurrency - discountWithCurrency); the price with VAT comes from the shop as well.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/entegredunyasi.md",
  contract: { query: "sensör" },
};

export const entegredunyasiProvider = createIdeasoftProvider({ meta, baseUrl: "https://www.entegredunyasi.com.tr" });
