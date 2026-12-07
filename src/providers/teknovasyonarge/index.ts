import { createIdeasoftProvider } from "@/platforms/ideasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "teknovasyonarge",
  name: "Teknovasyon Arge",
  homepage: "https://www.teknovasyonarge.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Suggestions + product pages", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.teknovasyonarge.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (priceWithCurrency - discountWithCurrency); the price with VAT comes from the shop as well.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 0, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.teknovasyonarge.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/teknovasyonarge.md",
  contract: { query: "inverter" },
};

export const teknovasyonargeProvider = createIdeasoftProvider({ meta, baseUrl: "https://www.teknovasyonarge.com" });
