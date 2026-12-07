import { createIdeasoftProvider } from "@/platforms/ideasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "ekomobilsolar",
  name: "Ekomobil Solar",
  homepage: "https://www.ekomobilsolar.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Suggestions + product pages", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.ekomobilsolar.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (priceWithCurrency - discountWithCurrency); the price with VAT comes from the shop as well.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 15000, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.ekomobilsolar.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/ekomobilsolar.md",
  contract: { query: "mppt" },
};

export const ekomobilsolarProvider = createIdeasoftProvider({ meta, baseUrl: "https://www.ekomobilsolar.com" });
