import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "../core/http.js";
import { flightPayload, flightText, flightValue } from "../core/next-flight.js";
import { enerjimarProvider } from "../providers/enerjimar/index.js";
import { OfferSchema, ProductDetailsSchema } from "../providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-09T10:00:00.000Z");
const fixture = (name: string) => readFileSync(new URL(`./fixtures/akilliticaret/${name}`, import.meta.url), "utf8");
const PRODUCT_URL = "https://enerjimar.com/linetech-mc2420-20ah-mppt-sarj-kontrol-cihazi";

const shopWith = (html: string) => {
  const { impl, calls } = fakeFetch(() => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
  return {
    provider: enerjimarProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }),
    calls,
  };
};

describe("akıllıticaret platform", () => {
  it("reads Enerjimar's search page data: both VAT views, other currencies, the list price", async () => {
    const { provider, calls } = shopWith(fixture("enerjimar-search-mppt.html"));
    const answer = await provider.search("mppt", { limit: 10 });

    assert.equal(calls[0]!.url, "https://enerjimar.com/search?keyword=mppt");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const big = answer.offers.find((offer) => offer.sku === "MC2440")!;
    assert.equal(big.description, "Linetech MC2440 40Ah Mppt Şarj Kontrol Cihazı");
    assert.equal(big.manufacturer, "Linetech");
    assert.equal(big.stock, 99);
    assert.equal(big.url, "https://enerjimar.com/linetech-mc2440-40ah-mppt-sarj-kontrol-cihazi");
    assert.deepEqual(big.priceBreaks, [
      { quantity: 1, unitPrice: 5476.94, unitPriceExVat: 4564.12, unitPriceIncVat: 5476.94, currency: "TRY" },
    ]);
    assert.deepEqual(big.vat, { rate: 20, source: "provider" });
    assert.deepEqual(big.otherCurrencyPrices?.[0], { amount: 90.2, currency: "USD", vat: "excluded", listAmount: 110 });
    assert.equal(big.extra.listPrice, 6679.2);
    assert.equal(big.extra.productId, 23515);
    assert.equal(big.moq, null);
  });

  it("finds nothing when the page's list is empty", async () => {
    const empty = fixture("enerjimar-search-mppt.html").replace(/\\"products\\":\[[\s\S]*\]\}\}\]/, '\\"products\\":[]}}]');
    const { provider } = shopWith(empty);
    assert.deepEqual(await provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
  });

  it("calls a page without product data a format change", async () => {
    const { provider } = shopWith("<html><body>yeni</body></html>");
    await assert.rejects(provider.search("mppt", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });

  it("reads the page's own product description, not a related product's", async () => {
    const { provider } = shopWith(fixture("enerjimar-product-mc2420.html"));
    const { product } = await provider.getProduct!(PRODUCT_URL);
    ProductDetailsSchema.parse(product);
    assert.equal(product.sku, "MC2420");
    assert.equal(product.manufacturer, "Linetech");
    assert.deepEqual(product.extra.barcodes, ["756893781648"]);
    assert.equal(product.description, "Linetech MC2420 20Ah Mppt Şarj Kontrol Cihazı");
    const images = product.extra.descriptionImages as string[];
    assert.equal(images.length, 2, "the shop writes the specifications as pictures");
    assert.match(images[0]!, /^https:\/\/cdn\.kommerz\.io\/.+\/Products\/23513\//);
  });

  it("resolves a text row a value points to", () => {
    const payload = flightPayload(fixture("enerjimar-product-mc2420.html"));
    const related = flightValue(payload, "productDescription") as { description: string };
    assert.equal(related.description, "$64");
    const text = flightText(payload, related.description)!;
    assert.match(text, /^<p><span style="font-size:24px;"><strong>Lexron 80 Amper HV/);
    assert.match(text, /<\/p>$/);
    assert.equal(flightText(payload, "plain"), "plain");
    assert.equal(flightText(payload, "$99"), null);
  });

  it("names the platform", () => {
    assert.equal(enerjimarProvider.meta.platform, "akıllıticaret");
    assert.equal(enerjimarProvider.meta.capabilities.details, "yes");
  });
});
