import { createIkasProvider } from "@/platforms/ikas/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "samm",
  name: "Samm Market",
  homepage: "https://market.samm.com",
  kind: "distributor",
  access: "public-endpoints",
  documentation: { access: "Storefront API", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://market.samm.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // ikas shows prices with VAT; the price without VAT is worked out at the standard rate.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 1500, currency: "TRY" },
    flatShippingFee: null,
    source: "https://market.samm.com",
    checkedAt: "2026-11-08",
  },
  docs: "docs/providers/samm.md",
  contract: { query: "raspberry pi" },
};

export const sammProvider = createIkasProvider({
  meta,
  baseUrl: "https://market.samm.com",
  preferExactSearchMatches: true,
  // Samm indexes the Pi 5 board capacities with a space, while its SSDs and kits can use a joined capacity.
  storefrontQuery: (query) => query.replace(/^(raspberry pi 5 \d+)(gb)$/i, "$1 $2"),
});
