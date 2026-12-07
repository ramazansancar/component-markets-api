import { createWooProvider } from "@/platforms/woocommerce/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "sunlinemarket",
  name: "Sunline Market",
  homepage: "https://sunlinemarket.com",
  kind: "distributor",
  access: "public-endpoints",
  documentation: { access: "Store API", stock: "Count, or in stock" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://sunlinemarket.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The shop does not say whether its prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 2000, currency: "TRY" },
    flatShippingFee: null,
    source: "https://sunlinemarket.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/sunlinemarket.md",
  contract: { query: "inverter" },
};

export const sunlinemarketProvider = createWooProvider({ meta, baseUrl: "https://sunlinemarket.com" });
