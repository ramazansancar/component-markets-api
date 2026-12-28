import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { solaravmProvider } from "@/providers/solaravm/index.js";
import { OfferSchema } from "@/providers/types.js";
import { createService } from "@/service/service.js";
import { configFor, fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-09T10:00:00.000Z");
const answer = (): Record<string, unknown> =>
  JSON.parse(readFileSync(new URL("./fixtures/nopcommerce/solaravm-search-mppt.json", import.meta.url), "utf8"));

const shopWith = (body: unknown) => {
  const { impl, calls } = fakeFetch(() => Response.json(body));
  return { provider: solaravmProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }), calls };
};

describe("nopCommerce platform", () => {
  it("keeps a technical term found only in a description without returning the HTML", async () => {
    const data = JSON.parse(readFileSync(new URL("./fixtures/nopcommerce/solaravm-description.json", import.meta.url), "utf8"));
    const { impl, calls } = fakeFetch(() => Response.json(data));
    const service = createService(configFor({ cacheTtlMs: 60000 }), {
      http: new HttpClient({ fetch: impl, sleep: noSleep }),
      providers: [solaravmProvider],
    });
    for (const cached of [false, true]) {
      const result = await service.search({ query: "mppt", limit: 1 });
      const shop = result.results[0]!;
      assert.ok(shop.ok);
      assert.equal(shop.cached, cached);
      assert.equal(shop.offers[0]?.sku, "milen-EB70");
      assert.equal(shop.unmatchedHidden, undefined);
      assert.doesNotMatch(JSON.stringify(result), /FullDescription|Yenilikçi|matchedInDescription/);
    }
    assert.equal(calls.length, 1);
  });

  it("ignores scripts, markup, partial words and matches outside the requested limit", async () => {
    const data = JSON.parse(readFileSync(new URL("./fixtures/nopcommerce/solaravm-description.json", import.meta.url), "utf8"));
    const product = data.Products[0];
    data.Products.unshift({ ...product, FullDescription: '<p class="mppt">XMPPT</p><script>MPPT</script>', ShortDescription: null });
    const { impl } = fakeFetch(() => Response.json(data));
    const service = createService(configFor(), { http: new HttpClient({ fetch: impl, sleep: noSleep }), providers: [solaravmProvider] });
    const result = await service.search({ query: "mppt", limit: 1 });
    const shop = result.results[0]!;
    assert.ok(shop.ok);
    assert.equal(shop.unmatchedHidden, 1);
    assert.deepEqual(shop.offers, []);
  });

  it("reads SolarAVM's instant search: name, code, price as the shop writes it", async () => {
    const { provider, calls } = shopWith(answer());
    const result = await provider.search("mppt", { limit: 10 });

    assert.equal(calls[0]!.url, "https://solaravm.com/instantSearchFor?q=mppt");
    assert.equal((calls[0]!.init.headers as Record<string, string>)["x-requested-with"], "XMLHttpRequest");
    assert.deepEqual(result.warnings, []);
    assert.equal(result.offers.length, 3);
    for (const offer of result.offers) OfferSchema.parse(offer);

    const inverter = result.offers.find((offer) => offer.sku === "ep-SRT-1.5K-MPPT")!;
    assert.equal(inverter.description, "1.5KW HV MPPT AKILLI İNVERTER 12V SOROTEC");
    assert.equal(inverter.url, "https://solaravm.com/15kw-hv-mppt-akilli-inverter-12v-sorotec");
    assert.deepEqual(inverter.priceBreaks, [
      { quantity: 1, unitPrice: 12514.18, unitPriceExVat: null, unitPriceIncVat: null, currency: "TRY" },
    ]);
    assert.equal(inverter.priceBasis.vat, "unknown");
    assert.equal(inverter.stock, null);
    assert.equal(inverter.extra.buyable, undefined);
  });

  it("keeps the price before a discount, and marks a product the shop does not sell as it stands", async () => {
    const data = answer();
    const [first] = data.Products as Record<string, Record<string, unknown>>[];
    first!.ProductPrice = { ...first!.ProductPrice, OldPrice: "14.000,00 TL", DisableBuyButton: true };
    const { provider } = shopWith(data);
    const offer = (await provider.search("mppt", { limit: 10 })).offers.find((candidate) => candidate.extra.productId === first!.Id)!;
    assert.equal(offer.extra.listPrice, 14000);
    assert.equal(offer.extra.buyable, false);
  });

  it("finds nothing in an empty answer", async () => {
    const { provider } = shopWith({ Products: [], TotalProducts: 0, ShowAllButtonHtml: "" });
    assert.deepEqual(await provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
  });

  it("warns about a price it cannot read", async () => {
    const data = answer();
    const [first] = data.Products as Record<string, Record<string, unknown>>[];
    first!.ProductPrice = { ...first!.ProductPrice, Price: "12514.18 USD" };
    const { provider } = shopWith(data);
    const result = await provider.search("mppt", { limit: 10 });
    assert.equal(result.offers.length, 2);
    assert.equal(result.warnings[0]!.subject, "product");
  });

  it("calls an answer without the product list a format change", async () => {
    const { provider } = shopWith({ items: [] });
    await assert.rejects(provider.search("mppt", { limit: 5 }), (error: { subject?: string }) => error.subject === "instant search answer");
  });

  it("names the platform", () => {
    assert.equal(solaravmProvider.meta.platform, "nopCommerce");
    assert.equal(solaravmProvider.meta.capabilities.details, "yes");
  });
});
