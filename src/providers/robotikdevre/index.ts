import { createWooProvider } from "../../platforms/woocommerce/index.js";
import type { ProviderMeta } from "../types.js";

export const meta: ProviderMeta = {
  id: "robotikdevre",
  name: "Robotik Devre",
  homepage: "https://robotikdevre.com",
  kind: "maker-shop",
  access: "public-endpoints",
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://robotikdevre.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Taken to be with VAT, as consumer prices in Turkey are; the shop does not say (see the guide).
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/robotikdevre.md",
  contract: { query: "arduino" },
};

export const robotikdevreProvider = createWooProvider({ meta, baseUrl: "https://robotikdevre.com" });
