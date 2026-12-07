import { createIdeasoftProvider } from "@/platforms/ideasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "meonotomasyon",
  name: "Meon Robotik Otomasyon",
  homepage: "https://www.meonotomasyon.com",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Suggestions + product pages", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.meonotomasyon.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (priceWithCurrency - discountWithCurrency); the price with VAT comes from the shop as well.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/meonotomasyon.md",
  contract: { query: "sensör" },
};

export const meonotomasyonProvider = createIdeasoftProvider({ meta, baseUrl: "https://www.meonotomasyon.com" });
