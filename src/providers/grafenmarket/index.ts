import { createWooProvider } from "@/platforms/woocommerce/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "grafenmarket",
  name: "Grafen Market",
  homepage: "https://grafenmarket.com",
  kind: "distributor",
  access: "public-endpoints",
  documentation: { access: "Store API", stock: "Count, or in stock" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://grafenmarket.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The shop does not say whether its prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/grafenmarket.md",
  contract: { query: "inverter" },
};

export const grafenmarketProvider = createWooProvider({ meta, baseUrl: "https://grafenmarket.com" });
