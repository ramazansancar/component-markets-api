import { createWooPageProvider } from "../../platforms/woocommerce/search-page.js";
import type { ProviderMeta } from "../types.js";

export const meta: ProviderMeta = {
  id: "devremarketi",
  name: "Devre Marketi",
  homepage: "https://devremarketi.com",
  kind: "maker-shop",
  access: "scrape",
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://devremarketi.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The pages do not say whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/devremarketi.md",
  contract: { query: "role" },
};

export const devremarketiProvider = createWooPageProvider({ meta, baseUrl: "https://devremarketi.com" });
