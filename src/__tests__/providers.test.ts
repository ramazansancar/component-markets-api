import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";
import type { ProviderSchemaError } from "../core/errors.js";
import { HttpClient } from "../core/http.js";
import { templateProvider } from "../providers/_template/index.js";
import { PROVIDERS } from "../providers/registry.js";
import { checkOffers, parseEnvelope, parseItems } from "../providers/schema.js";
import { OfferSchema, ProviderMetaSchema } from "../providers/types.js";
import { fakeFetch, fixture, noSleep, offerFor } from "./helpers.js";

const NOW = () => new Date("2026-11-08T10:00:00.000Z");

const templateWith = (body: unknown) => {
  const { impl, calls } = fakeFetch(() => Response.json(body));
  const provider = templateProvider.create({
    http: new HttpClient({ fetch: impl, sleep: noSleep }),
    credentials: { EXAMPLE_API_KEY: "example-key" },
    now: NOW,
  });
  return { provider, calls };
};

describe("provider registry", () => {
  it("every provider meta, and the template's, satisfies the meta schema", () => {
    for (const module of [...PROVIDERS, templateProvider]) {
      const result = ProviderMetaSchema.safeParse(module.meta);
      assert.ok(result.success, `${module.meta.id}: ${result.success ? "" : result.error.message}`);
    }
  });

  it("ids are unique and the template is not registered", () => {
    const ids = PROVIDERS.map((module) => module.meta.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(!ids.includes(templateProvider.meta.id));
  });

  it("every registered provider documents itself", async () => {
    const { existsSync } = await import("node:fs");
    for (const module of PROVIDERS) {
      assert.ok(existsSync(new URL(`../../${module.meta.docs}`, import.meta.url)), `${module.meta.docs} is missing`);
    }
  });
});

describe("template provider", () => {
  it("maps a saved response to offers that satisfy the contract", async () => {
    const { provider, calls } = templateWith(fixture("_template/search.json"));
    const answer = await provider.search("NE555", { limit: 5 });

    assert.match(calls[0]!.url, /\/search\?q=NE555&limit=5$/);
    assert.equal((calls[0]!.init.headers as Record<string, string>)["x-api-key"], "example-key");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 2);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const [first, second] = answer.offers;
    assert.equal(first!.url, "https://parts.example.com/urun/ne555p");
    assert.deepEqual(
      first!.priceBreaks.map((price) => price.quantity),
      [1, 10]
    );
    assert.equal(first!.priceBreaks[0]!.currency, "TRY");
    assert.equal(first!.fetchedAt, "2026-11-08T10:00:00.000Z");
    // Not given is null, not left out.
    assert.equal(second!.mpn, null);
    assert.equal(second!.manufacturer, null);
    assert.equal(second!.stock, null);
    assert.equal(second!.moq, null);
  });

  it("skips items whose types changed, keeps the rest, and warns with an issue link", async () => {
    const { provider } = templateWith(fixture("_template/search-item-changed.json"));
    const answer = await provider.search("NE555", { limit: 5 });

    assert.deepEqual(
      answer.offers.map((offer) => offer.sku),
      ["EX-1003"]
    );
    assert.equal(answer.warnings.length, 1);
    const [warning] = answer.warnings;
    assert.equal(warning!.code, "provider_schema_changed");
    assert.equal(warning!.skipped, 2);
    assert.match(warning!.message, /^Type change: example/);
    assert.ok(warning!.issues.some((issue) => issue.startsWith("[].prices.0.price")));
    assert.ok(warning!.issues.some((issue) => issue.startsWith("[].code")));
    assert.match(warning!.reportIssueUrl, /issues\/new\?template=provider-change\.yml/);
  });

  it("raises ProviderSchemaError when the envelope changed", async () => {
    const { provider } = templateWith(fixture("_template/search-envelope-changed.json"));
    await assert.rejects(
      provider.search("NE555", { limit: 5 }),
      (error: ProviderSchemaError) => error.code === "provider_schema_changed" && error.issues.some((issue) => issue.startsWith("products"))
    );
  });
});

describe("schema helpers", () => {
  const Item = z.looseObject({ id: z.string(), price: z.number() });

  it("parseEnvelope never echoes values into its issues", () => {
    assert.throws(
      () => parseEnvelope("x", "search response", z.object({ token: z.number() }), { token: "secret-looking-value" }),
      (error: ProviderSchemaError) => !JSON.stringify(error.details).includes("secret-looking-value")
    );
  });

  it("parseItems reports each distinct problem once however many items break", () => {
    const items = Array.from({ length: 30 }, (_, id) => ({ id: String(id), price: "1,00" }));
    const { items: parsed, warnings } = parseItems("x", "search item", Item, items);
    assert.equal(parsed.length, 0);
    assert.equal(warnings[0]!.skipped, 30);
    assert.deepEqual(warnings[0]!.issues, ["[].price: Invalid input: expected number, received string"]);
  });

  it("checkOffers drops adapter output that breaks the contract and calls it an adapter bug", () => {
    const good = offerFor("x");
    const badCurrency = offerFor("x", {
      priceBreaks: [{ quantity: 1, unitPrice: 1, unitPriceExVat: 1, unitPriceIncVat: 1.2, currency: "tl" }],
    });
    const vatBelowNet = offerFor("x", {
      priceBreaks: [{ quantity: 1, unitPrice: 2, unitPriceExVat: 2, unitPriceIncVat: 1, currency: "TRY" }],
    });
    const missingKey = { ...offerFor("x") } as Record<string, unknown>;
    delete missingKey.stock;
    const wrongProvider = offerFor("y");

    const { offers, warnings } = checkOffers("x", [good, badCurrency, vatBelowNet, missingKey, wrongProvider]);
    assert.equal(offers.length, 1);
    assert.equal(warnings[0]!.code, "adapter_output_invalid");
    assert.equal(warnings[0]!.skipped, 4);
    assert.ok(warnings[0]!.issues.some((issue) => issue.includes("unitPriceIncVat must not be below unitPriceExVat")));
    assert.ok(warnings[0]!.issues.some((issue) => issue.startsWith("[].stock")));
    assert.ok(warnings[0]!.issues.some((issue) => issue.includes('expected "x"')));
  });
});
