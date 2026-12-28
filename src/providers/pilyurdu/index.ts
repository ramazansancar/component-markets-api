import { createWooProvider } from "@/platforms/woocommerce/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "pilyurdu",
  name: "Pil Yurdu",
  homepage: "https://pilyurdu.com",
  kind: "distributor",
  access: "public-endpoints",
  documentation: { access: "Store API", stock: "Count, or in stock" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://pilyurdu.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The shop shows prices with VAT.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 3000, currency: "TRY" },
    flatShippingFee: null,
    source: "https://pilyurdu.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/pilyurdu.md",
  contract: { query: "lifepo4" },
};

export const pilyurduProvider = {
  ...createWooProvider({ meta, baseUrl: meta.homepage }),
  linuxHttpsGet: true,
};
