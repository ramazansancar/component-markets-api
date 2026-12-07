import { createPlatinProvider } from "@/platforms/platinmarket/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "deneystore",
  name: "Deneystore",
  homepage: "https://www.deneystore.com",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.deneystore.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The card's TL price is with VAT; the price without VAT is worked out at the standard rate.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/deneystore.md",
  contract: { query: "sensor" },
};

export const deneystoreProvider = createPlatinProvider({ meta, baseUrl: "https://www.deneystore.com" });
