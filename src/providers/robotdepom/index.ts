import { createQukasoftProvider } from "@/platforms/qukasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "robotdepom",
  name: "RobotDepom",
  homepage: "https://www.robotdepom.com",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Every search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.robotdepom.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // No page says so, but the cart does; see the guide.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 1000, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.robotdepom.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/robotdepom.md",
  contract: { query: "arduino" },
};

export const robotdepomProvider = createQukasoftProvider({ meta, baseUrl: "https://www.robotdepom.com" });
