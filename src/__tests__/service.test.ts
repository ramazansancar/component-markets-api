import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ProviderApiError, ProviderSchemaError, ValidationError } from "@/core/errors.js";
import type { ProviderWarning } from "@/providers/types.js";
import { createService } from "@/service/service.js";
import { configFor, fakeModule, metaFor, offerFor } from "./helpers.js";

const keyed = metaFor("keyed", { env: [{ name: "KEYED_API_KEY", secret: true, description: "key" }], access: "official-api" });

describe("service.search", () => {
  it("asks every configured provider in parallel and keeps a failing one from hiding the rest", async () => {
    const good = fakeModule(metaFor("good"), () => ({ offers: [offerFor("good")], warnings: [] }));
    const broken = fakeModule(metaFor("broken"), () => {
      throw new ProviderApiError("broken", "GET https://broken.test returned 500", 500);
    });
    const service = createService(configFor(), { providers: [good, broken] });

    const result = await service.search({ query: "  NE555   timer " });
    assert.equal(result.query, "NE555 timer");
    assert.equal(result.results.length, 2);
    const [first, second] = result.results;
    assert.ok(first?.ok && first.offers.length === 1);
    assert.ok(second && !second.ok && second.error.code === "provider_error");
  });

  it("lists providers without their variables as skipped, naming what to set", async () => {
    const service = createService(configFor(), { providers: [fakeModule(keyed, () => ({ offers: [], warnings: [] }))] });
    const result = await service.search({ query: "NE555" });
    assert.deepEqual(result.results, []);
    assert.deepEqual(result.skipped, [{ provider: "keyed", reason: "not_configured", missingEnv: ["KEYED_API_KEY"] }]);
  });

  it("uses a provider once its variables are set", async () => {
    const module = fakeModule(keyed, () => ({ offers: [offerFor("keyed")], warnings: [] }));
    const service = createService(configFor({ credentials: { keyed: { KEYED_API_KEY: "k-123456" } } }), { providers: [module] });
    const result = await service.search({ query: "NE555" });
    assert.equal(result.results[0]!.ok, true);
  });

  it("leaves out disabled providers, and says so when one was asked for", async () => {
    const module = fakeModule(metaFor("off"), () => ({ offers: [], warnings: [] }));
    const service = createService(configFor({ disabledProviders: ["off"] }), { providers: [module] });
    assert.deepEqual((await service.search({ query: "timer" })).skipped, []);
    assert.deepEqual((await service.search({ query: "timer", providers: ["off"] })).skipped, [{ provider: "off", reason: "disabled" }]);
    assert.equal(module.calls(), 0);
  });

  it("searches only the providers PROVIDERS names, and every one when it is empty", async () => {
    const picked = fakeModule(metaFor("picked"), () => ({ offers: [], warnings: [] }));
    const other = fakeModule(metaFor("other"), () => ({ offers: [], warnings: [] }));
    const service = createService(configFor({ enabledProviders: ["picked"] }), { providers: [picked, other] });
    const result = await service.search({ query: "timer" });
    assert.deepEqual(
      result.results.map((r) => r.provider),
      ["picked"]
    );
    assert.equal(other.calls(), 0);
    assert.deepEqual((await service.search({ query: "timer", providers: ["other"] })).skipped, [{ provider: "other", reason: "disabled" }]);
    assert.deepEqual(
      service.providers().map(({ id, disabled, configured }) => ({ id, disabled, configured })),
      [
        { id: "picked", disabled: false, configured: true },
        { id: "other", disabled: true, configured: false },
      ]
    );

    const all = createService(configFor(), { providers: [picked, other] });
    assert.deepEqual(
      (await all.search({ query: "y" })).results.map((r) => r.provider),
      ["picked", "other"]
    );
  });

  it("inStockOnly leaves out offers known to be sold out, keeps unknown stock, and asks for the most offers", async () => {
    const seen: unknown[] = [];
    const module = fakeModule(metaFor("shop"), (_query, options) => {
      seen.push(options);
      return {
        offers: [
          offerFor("shop", { url: "https://shop.test/zero", stock: 0 }),
          offerFor("shop", { url: "https://shop.test/marked", stock: null, extra: { inStock: false } }),
          offerFor("shop", { url: "https://shop.test/unknown", stock: null }),
          offerFor("shop", { url: "https://shop.test/card", stock: null, extra: { soldOutOnCard: true } }),
          offerFor("shop", { url: "https://shop.test/many", stock: 12 }),
        ],
        warnings: [],
      };
    });
    const service = createService(configFor({ cacheTtlMs: 60_000 }), { providers: [module] });

    const filtered = await service.search({ query: "timer", limit: 2, inStockOnly: true });
    assert.equal(filtered.inStockOnly, true);
    const [result] = filtered.results;
    assert.ok(result?.ok);
    assert.deepEqual(
      result.offers.map((offer) => offer.url),
      ["https://shop.test/unknown", "https://shop.test/card"]
    );
    assert.equal(result.soldOutHidden, 2);
    assert.deepEqual(seen[0], { limit: 50, inStockOnly: true });

    // A plain search is a different question: not answered from the filtered one's cache.
    const plain = await service.search({ query: "timer", limit: 2 });
    assert.equal(plain.inStockOnly, false);
    assert.ok(plain.results[0]?.ok);
    assert.equal(plain.results[0].offers.length, 2);
    assert.equal(plain.results[0].soldOutHidden, undefined);
    assert.deepEqual(seen[1], { limit: 2 });
  });

  it("applies DISABLED_PROVIDERS after PROVIDERS", async () => {
    const a = fakeModule(metaFor("a"), () => ({ offers: [], warnings: [] }));
    const b = fakeModule(metaFor("b"), () => ({ offers: [], warnings: [] }));
    const service = createService(configFor({ enabledProviders: ["a", "b"], disabledProviders: ["b"] }), { providers: [a, b] });
    assert.deepEqual(
      (await service.search({ query: "timer" })).results.map((r) => r.provider),
      ["a"]
    );
  });

  it("refuses an unknown provider, an empty query and a bad limit", async () => {
    const service = createService(configFor(), { providers: [fakeModule(metaFor("a"), () => ({ offers: [], warnings: [] }))] });
    await assert.rejects(service.search({ query: "timer", providers: ["nope"] }), (error: ValidationError) =>
      error.message.includes("Known: a")
    );
    await assert.rejects(service.search({ query: "   " }), ValidationError);
    await assert.rejects(service.search({ query: "timer", limit: 0 }), ValidationError);
    await assert.rejects(service.search({ query: "timer", limit: 51 }), ValidationError);
  });

  it("caps offers at the limit", async () => {
    const offers = Array.from({ length: 8 }, (_, i) => offerFor("many", { sku: `S${i}` }));
    const service = createService(configFor(), { providers: [fakeModule(metaFor("many"), () => ({ offers, warnings: [] }))] });
    const [result] = (await service.search({ query: "timer", limit: 3 })).results;
    assert.ok(result?.ok && result.offers.length === 3);
  });

  it("answers a repeated search from the cache", async () => {
    const module = fakeModule(metaFor("c"), () => ({ offers: [offerFor("c")], warnings: [] }));
    const service = createService(configFor({ cacheTtlMs: 60_000 }), { providers: [module] });
    await service.search({ query: "NE555" });
    const second = await service.search({ query: "NE555" });
    assert.equal(module.calls(), 1);
    const [entry] = second.results;
    assert.ok(entry?.ok && entry.cached);
  });
});

describe("format-change warnings", () => {
  it("pass item-level warnings through, next to the offers that could be read", async () => {
    const warning: ProviderWarning = {
      code: "provider_schema_changed",
      provider: "w",
      subject: "search item",
      message: "Type change",
      issues: ["[].price: expected number"],
      skipped: 2,
      reportIssueUrl: "https://github.com/ramazansancar/component-markets-api/issues/new",
    };
    const logged: ProviderWarning[] = [];
    const service = createService(configFor(), {
      providers: [fakeModule(metaFor("w"), () => ({ offers: [offerFor("w")], warnings: [warning] }))],
      onWarning: (w) => logged.push(w),
    });
    const result = await service.search({ query: "timer" });
    assert.ok(result.results[0]!.ok);
    assert.deepEqual(result.warnings, [warning]);
    assert.equal(logged.length, 1);
  });

  it("turn an unreadable response into this provider's error plus a warning with an issue link", async () => {
    const service = createService(configFor(), {
      providers: [
        fakeModule(metaFor("changed"), () => {
          throw new ProviderSchemaError("changed", "search response", ["products: expected array, received undefined"]);
        }),
        fakeModule(metaFor("fine"), () => ({ offers: [offerFor("fine")], warnings: [] })),
      ],
      onWarning: () => {},
    });
    const result = await service.search({ query: "timer" });
    const [changed, fine] = result.results;
    assert.ok(changed && !changed.ok && changed.error.code === "provider_schema_changed");
    assert.ok(fine!.ok);
    assert.equal(result.warnings.length, 1);
    assert.equal(result.warnings[0]!.skipped, "all");
    assert.match(result.warnings[0]!.message, /^Type change: changed/);
    assert.match(result.warnings[0]!.reportIssueUrl, /provider=changed/);
  });

  it("drop offers that break the contract and warn about the adapter", async () => {
    const service = createService(configFor(), {
      providers: [
        fakeModule(metaFor("buggy"), () => ({
          offers: [offerFor("buggy"), { ...offerFor("buggy"), url: "not a url" }],
          warnings: [],
        })),
      ],
      onWarning: () => {},
    });
    const result = await service.search({ query: "timer" });
    const [entry] = result.results;
    assert.ok(entry?.ok && entry.offers.length === 1);
    assert.equal(result.warnings[0]!.code, "adapter_output_invalid");
  });
});

describe("service.providers", () => {
  it("shows which variables are set without their values", () => {
    const service = createService(configFor({ credentials: { keyed: { KEYED_API_KEY: "k-123456" } } }), {
      providers: [fakeModule(keyed, () => ({ offers: [], warnings: [] }))],
    });
    const [info] = service.providers();
    assert.equal(info!.configured, true);
    assert.deepEqual(info!.env, [{ name: "KEYED_API_KEY", secret: true, description: "key", set: true }]);
    assert.ok(!JSON.stringify(info).includes("k-123456"));
    assert.ok(!("contract" in info!));
  });
});
