import { createPlatinProvider } from "@/platforms/platinmarket/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "komponentci",
  name: "Komponentci",
  homepage: "https://www.komponentci.net",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.komponentci.net" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The card's TL price is with VAT; the price without VAT is worked out at the standard rate.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/komponentci.md",
  contract: { query: "arduino" },
};

export const komponentciProvider = createPlatinProvider({ meta, baseUrl: "https://www.komponentci.net" });
