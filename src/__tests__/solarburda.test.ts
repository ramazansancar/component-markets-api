import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { solarburdaProvider } from "@/providers/solarburda/index.js";
import { OfferSchema, ProductDetailsSchema } from "@/providers/types.js";
import { fakeFetch, fixture, noSleep } from "./helpers.js";

const { products } = fixture("solarburda.json") as { products: Record<string, unknown>[] };
const shop = (items = products) => {
  const { impl, calls } = fakeFetch(() => Response.json({ products: items }));
  const provider = solarburdaProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {} });
  return { provider, calls };
};

describe("SolarBurda public catalogue", () => {
  it("shares a catalogue across searches and details and keeps the shop's two currencies on their own VAT bases", async () => {
    const { provider, calls } = shop();
    const [byName, byCode] = await Promise.all(["gunes paneli", "ts-m364-12w"].map((q) => provider.search(q, { limit: 1 })));
    assert.deepEqual(byName, byCode);
    assert.deepEqual(byName!.warnings, []);
    const offer = OfferSchema.parse(byName!.offers[0]);
    assert.equal(offer.url, "https://solarburda.com.tr/urun/12w-12v-monokristal-gunes-paneli-ts-m364-12w-ts-m364-12w-541");
    assert.deepEqual(offer.vat, { rate: 20, source: "provider" });
    assert.deepEqual(offer.priceBreaks, [
      { quantity: 1, currency: "TRY", unitPrice: 1360.9, unitPriceIncVat: 1360.9, unitPriceExVat: 1134.083333 },
    ]);
    assert.deepEqual(offer.otherCurrencyPrices, [{ amount: 22, currency: "USD", vat: "excluded", listAmount: null }]);
    const { product } = await provider.getProduct!(offer.url);
    ProductDetailsSchema.parse(product);
    assert.equal(product.sku, "TS-M364-12W");
    assert.match(product.description!, /^Teknik Solar TSM 12W/);
    assert.deepEqual(product.otherCurrencyPrices, offer.otherCurrencyPrices);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.url, "https://solarburda.com.tr/api/index.php?action=public");
  });

  it("never returns a hidden amount and leaves stock inquiries undecided", async () => {
    const { provider } = shop([{ ...products[0], price: 123, sourcePriceEntry: 5, sourceCurrency: "USD" }, ...products.slice(1)]);
    const { offers, warnings } = await provider.search("mppt", { limit: 5 });
    assert.deepEqual(warnings, []);
    assert.equal(offers.length, 2);
    for (const offer of offers) {
      assert.deepEqual(offer.priceBreaks, []);
      assert.equal(offer.otherCurrencyPrices, undefined);
      assert.equal(offer.extra.priceOnRequest, true);
      assert.equal(offer.stock, null);
    }
    assert.equal(offers[0]!.extra.inStock, true);
    assert.equal(offers[1]!.extra.inStock, undefined);
    assert.equal(offers[1]!.extra.stockText, "Stok için bilgi alın");
    const { product } = await provider.getProduct!(offers[0]!.url);
    assert.deepEqual(product.priceBreaks, []);
    assert.equal(product.otherCurrencyPrices, undefined);
  });

  it("preserves specifications and ignores unpublished, archived and inactive products", async () => {
    const { provider } = shop([
      ...products,
      ...[{ active: false }, { published: false }, { archived: true }].map((flags) => ({ ...products[2], ...flags })),
    ]);
    const { offers } = await provider.search("40mm", { limit: 5 });
    assert.equal(offers.length, 1);
    assert.equal(offers[0]!.priceBreaks[0]!.unitPrice, 8.5);
    assert.equal(offers[0]!.otherCurrencyPrices, undefined);
    const { product } = await provider.getProduct!(offers[0]!.url);
    assert.deepEqual(product.specs, [{ name: "Panel Kalınlığı", value: "40mm" }]);
    await assert.rejects(provider.getProduct!("https://solarburda.com.tr/urun/missing"), { code: "not_found" });
  });

  it("warns when a visible price is missing and keeps the other results", async () => {
    const { provider } = shop([{ ...products[0], priceHidden: false, price: null }, products[1]!]);
    const { offers, warnings } = await provider.search("mppt", { limit: 5 });
    assert.equal(offers.length, 1);
    assert.equal(warnings[0]?.code, "provider_schema_changed");
    assert.equal(warnings[0]?.skipped, 1);
    assert.ok(warnings[0]?.issues.some((line) => line.includes("price")));
  });
});
