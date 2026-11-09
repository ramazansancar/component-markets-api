import { createIdeasoftProvider } from "@/platforms/ideasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "komponentstore",
  name: "Komponent Store",
  homepage: "https://www.komponentstore.com",
  kind: "distributor",
  access: "scrape",
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.komponentstore.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices are read without VAT (priceWithCurrency - discountWithCurrency); the price with VAT comes from the shop as well.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/komponentstore.md",
  contract: { query: "sensör" },
};

export const komponentstoreProvider = createIdeasoftProvider({ meta, baseUrl: "https://www.komponentstore.com" });
