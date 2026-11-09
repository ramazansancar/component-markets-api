import { createWooProvider } from "@/platforms/woocommerce/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "entegreci",
  name: "Entegreci",
  homepage: "https://www.entegreci.com",
  kind: "distributor",
  access: "public-endpoints",
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.entegreci.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The shop shows prices with VAT ("KDV Dahil"); the price without VAT is worked out at the standard rate.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/entegreci.md",
  contract: { query: "arduino" },
};

export const entegreciProvider = createWooProvider({ meta, baseUrl: "https://www.entegreci.com" });
