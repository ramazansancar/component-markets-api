import { createQukasoftProvider } from "@/platforms/qukasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "alpgenrobotics",
  name: "ALPGEN Robotics",
  homepage: "https://www.alpgenrobotics.com",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Every search page", stock: "Not shown" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.alpgenrobotics.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Prices include VAT: the cart's total with VAT equals the product price (checked by hand, 2026-11-09).
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/alpgenrobotics.md",
  contract: { query: "arduino" },
};

export const alpgenroboticsProvider = createQukasoftProvider({ meta, baseUrl: "https://www.alpgenrobotics.com" });
