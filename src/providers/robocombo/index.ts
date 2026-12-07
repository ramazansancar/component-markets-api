import { createIkasProvider } from "@/platforms/ikas/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "robocombo",
  name: "Robocombo",
  homepage: "https://robocombo.com",
  kind: "maker-shop",
  access: "public-endpoints",
  documentation: { access: "Storefront API", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://robocombo.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // ikas shows prices with VAT ("Fiyatlarımıza KDV dahildir"); the price without VAT is worked out at the standard rate.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 2000, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.robocombo.com",
    checkedAt: "2026-11-08",
  },
  docs: "docs/providers/robocombo.md",
  contract: { query: "arduino" },
};

export const robocomboProvider = createIkasProvider({ meta, baseUrl: "https://robocombo.com" });
