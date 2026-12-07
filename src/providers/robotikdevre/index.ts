import { createWooProvider } from "@/platforms/woocommerce/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "robotikdevre",
  name: "Robotik Devre",
  homepage: "https://robotikdevre.com",
  kind: "maker-shop",
  access: "public-endpoints",
  documentation: { access: "Store API", stock: "Count, or in stock" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://robotikdevre.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // With VAT: prices carry no label, and the cart adds no VAT line on top of them (see the guide).
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/robotikdevre.md",
  contract: { query: "arduino" },
};

export const robotikdevreProvider = createWooProvider({ meta, baseUrl: "https://robotikdevre.com" });
