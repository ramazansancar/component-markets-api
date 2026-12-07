import { createIdeasoftProvider } from "@/platforms/ideasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "hatfonelektronik",
  name: "Hatfon Elektronik",
  homepage: "https://www.hatfon.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Suggestions + product pages", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.hatfon.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (priceWithCurrency - discountWithCurrency); the price with VAT comes from the shop as well.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 2500, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.hatfon.com",
    checkedAt: "2026-11-08",
  },
  docs: "docs/providers/hatfonelektronik.md",
  contract: { query: "sensör" },
};

export const hatfonelektronikProvider = createIdeasoftProvider({ meta, baseUrl: "https://www.hatfon.com" });
