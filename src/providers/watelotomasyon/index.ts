import { createWooProvider } from "@/platforms/woocommerce/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "watelotomasyon",
  name: "Watel Otomasyon",
  homepage: "https://watelotomasyon.com.tr",
  kind: "distributor",
  access: "public-endpoints",
  documentation: { access: "Store API", stock: "Count, or in stock" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://watelotomasyon.com.tr" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The shop shows the TL price with VAT and the dollar price beside it as "+ KDV".
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/watelotomasyon.md",
  contract: { query: "sensor" },
};

export const watelotomasyonProvider = createWooProvider({ meta, baseUrl: "https://watelotomasyon.com.tr" });
