import { createSofttrProvider } from "@/platforms/softtr/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "robotronik",
  name: "Robotronik",
  homepage: "https://www.robotronik.com.tr",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.robotronik.com.tr" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The product page shows the price "(KDV Dahil)".
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 2000, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.robotronik.com.tr",
    checkedAt: "2026-11-10",
  },
  docs: "docs/providers/robotronik.md",
  contract: { query: "esp32" },
};

// Its product codes are its own (A0819), not manufacturers' part numbers.
export const robotronikProvider = createSofttrProvider({ meta, baseUrl: "https://www.robotronik.com.tr", codeIsPartNumber: false });
