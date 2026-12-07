import { createPlatinProvider } from "@/platforms/platinmarket/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "enerjipaneli",
  name: "Enerji Paneli",
  homepage: "https://www.enerjipaneli.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.enerjipaneli.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The card's TL price is with VAT; the price without VAT is worked out at the standard rate.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/enerjipaneli.md",
  contract: { query: "panel" },
};

export const enerjipaneliProvider = createPlatinProvider({ meta, baseUrl: "https://www.enerjipaneli.com" });
