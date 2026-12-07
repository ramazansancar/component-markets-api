import { createWooProvider } from "@/platforms/woocommerce/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "robotelektronik",
  name: "Robot Elektronik",
  homepage: "https://robotelektronik.com",
  kind: "maker-shop",
  access: "public-endpoints",
  documentation: { access: "Store API", stock: "Count, or in stock" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://robotelektronik.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are without VAT: the cart adds it as a line of its own.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: null,
    flatShippingFee: { amount: 275, currency: "TRY" },
    source: "https://robotelektronik.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/robotelektronik.md",
  contract: { query: "arduino" },
};

export const robotelektronikProvider = createWooProvider({
  meta,
  baseUrl: "https://robotelektronik.com",
  storeParams: { "wmc-currency": "TRY" },
});
