import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HttpClient } from "../core/http.js";
import { PROVIDERS } from "../providers/registry.js";
import { ProviderMetaSchema, type ProviderModule } from "../providers/types.js";
import { createService } from "../service/service.js";
import { configFor, noSleep } from "./helpers.js";

const shop = (terms?: ProviderModule["meta"]["terms"]): ProviderModule => {
  const meta = { ...PROVIDERS[0]!.meta, id: "shop", terms };
  return { meta, create: () => ({ meta, search: async () => ({ offers: [], warnings: [] }) }) };
};

describe("Shop terms", () => {
  it("are valid wherever a provider states them", () => {
    for (const module of PROVIDERS) ProviderMetaSchema.parse(module.meta);
    const merter = PROVIDERS.find((module) => module.meta.id === "merterelektronik")!;
    assert.deepEqual(merter.meta.terms?.freeShippingFrom, { amount: 1000, currency: "TRY" });
    const robot = PROVIDERS.find((module) => module.meta.id === "robotelektronik")!;
    assert.deepEqual(robot.meta.terms?.flatShippingFee, { amount: 275, currency: "TRY" });
  });

  it("come with a shop's search results, and are absent where not looked up", async () => {
    const terms = {
      freeShippingFrom: { amount: 1000, currency: "TRY" },
      flatShippingFee: null,
      source: "https://example.com/",
      checkedAt: "2026-11-09",
    };
    for (const [stated, expected] of [
      [terms, terms],
      [undefined, undefined],
    ] as const) {
      const service = createService(configFor(), { http: new HttpClient({ sleep: noSleep }), providers: [shop(stated)] });
      const [result] = (await service.search({ query: "x" })).results;
      assert.ok(result!.ok);
      assert.deepEqual(result!.terms, expected);
    }
  });
});
