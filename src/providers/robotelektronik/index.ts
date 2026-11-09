import { createWooProvider } from "../../platforms/woocommerce/index.js";
import type { ProviderMeta } from "../types.js";

export const meta: ProviderMeta = {
  id: "robotelektronik",
  name: "Robot Elektronik",
  homepage: "https://robotelektronik.com",
  kind: "maker-shop",
  access: "public-endpoints",
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://robotelektronik.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The shop says nowhere whether its prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/robotelektronik.md",
  contract: { query: "arduino" },
};

export const robotelektronikProvider = createWooProvider({
  meta,
  baseUrl: "https://robotelektronik.com",
  storeParams: { "wmc-currency": "TRY" },
});
