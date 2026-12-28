import { createWooPageProvider } from "@/platforms/woocommerce/search-page.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "devremarketi",
  name: "Devre Marketi",
  homepage: "https://devremarketi.com",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://devremarketi.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices include VAT: the cart's total with VAT equals the product price (checked by hand, 2026-11-09).
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/devremarketi.md",
  contract: { query: "role" },
};

export const devremarketiProvider = createWooPageProvider({ meta, baseUrl: "https://devremarketi.com", currency: "TRY" });
