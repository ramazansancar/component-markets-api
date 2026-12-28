import { createCubeEntegreProvider } from "@/platforms/cubeentegre/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "tuncenerji",
  name: "Tunç Enerji",
  homepage: "https://tuncenerji.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Every search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://tuncenerji.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // No page says whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 2000, currency: "TRY" },
    flatShippingFee: null,
    source: "https://tuncenerji.com",
    checkedAt: "2026-12-28",
  },
  docs: "docs/providers/tuncenerji.md",
  contract: { query: "inverter" },
};

export const tuncenerjiProvider = createCubeEntegreProvider(meta);
