import { createQukasoftProvider } from "@/platforms/qukasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "ankarobot",
  name: "Ankarobot",
  homepage: "https://www.ankarobot.com",
  kind: "maker-shop",
  access: "scrape",
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.ankarobot.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // No page says whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 2500, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.ankarobot.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/ankarobot.md",
  contract: { query: "arduino" },
};

export const ankarobotProvider = createQukasoftProvider({ meta, baseUrl: "https://www.ankarobot.com" });
