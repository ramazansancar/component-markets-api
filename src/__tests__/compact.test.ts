import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compactOffer, compactSearch } from "@/service/compact.js";
import type { SearchResult } from "@/service/service.js";
import { offerFor } from "./helpers.js";

const unknownVat = { vat: "unknown", duties: "n/a" } as const;

describe("compact answers", () => {
  it("keeps seller, name, price with VAT, stock and address", () => {
    assert.deepEqual(compactOffer(offerFor("shop", { description: "Raspberry Pi 5 - 8GB", stock: 29 })), {
      provider: "shop",
      name: "Raspberry Pi 5 - 8GB",
      price: 15,
      stock: 29,
      url: "https://shop.test/p/1",
    });
  });

  it("gives the shop's own figure where VAT is unknown, a stated currency, inStock without a count, and only meaningful flags", () => {
    const offer = offerFor("shop", {
      stock: null,
      priceBasis: unknownVat,
      priceBreaks: [{ quantity: 1, unitPrice: 230, unitPriceExVat: null, unitPriceIncVat: null, currency: "USD" }],
      extra: { inStock: true, priceFrom: true, productId: "42", barcodes: ["869"] },
    });
    assert.deepEqual(compactOffer(offer), {
      provider: "shop",
      name: "Timer IC",
      price: 230,
      currency: "USD",
      inStock: true,
      url: "https://shop.test/p/1",
      extra: { priceFrom: true },
    });
  });

  it("leaves out the price of a product sold by quote, and rounds to cents", () => {
    assert.equal(compactOffer(offerFor("shop", { priceBreaks: [] })).price, undefined);
    const odd = offerFor("shop", {
      priceBreaks: [{ quantity: 1, unitPrice: 11431.490581, unitPriceExVat: 9526.242151, unitPriceIncVat: 11431.490581, currency: "TRY" }],
    });
    assert.equal(compactOffer(odd).price, 11431.49);
  });

  it("states per-shop facts once, lists providers with nothing, and shortens errors", () => {
    const result: SearchResult = {
      query: "x",
      limit: 10,
      inStockOnly: true,
      keepUnmatched: false,
      skipped: [],
      warnings: [],
      results: [
        {
          provider: "a",
          ok: true,
          cached: false,
          offers: [offerFor("a"), offerFor("a", { url: "https://a.test/p/2" })],
          soldOutHidden: 3,
          terms: {
            freeShippingFrom: { amount: 1500, currency: "TRY" },
            flatShippingFee: null,
            source: "https://a.test",
            checkedAt: "2026-11-10",
          },
        },
        { provider: "b", ok: true, cached: false, offers: [] },
        { provider: "c", ok: false, error: { code: "provider_unavailable", message: "timed out" } },
      ],
    };
    const compact = compactSearch(result);
    assert.equal(compact.offers.length, 2);
    assert.deepEqual(compact.shops.a, {
      vat: "included",
      vatRate: 20,
      duties: "n/a",
      shipsFrom: "TR",
      customs: "LOCAL",
      terms: {
        freeShippingFrom: { amount: 1500, currency: "TRY" },
        flatShippingFee: null,
        source: "https://a.test",
        checkedAt: "2026-11-10",
      },
      soldOutHidden: 3,
    });
    assert.deepEqual(compact.noOffers, ["b"]);
    assert.deepEqual(compact.errors, [{ provider: "c", code: "provider_unavailable", message: "timed out" }]);
  });

  it("is a fraction of the full answer's size", () => {
    const offers = Array.from({ length: 20 }, (_, i) => offerFor("shop", { url: `https://shop.test/p/${i}` }));
    const result: SearchResult = {
      query: "x",
      limit: 20,
      inStockOnly: false,
      keepUnmatched: false,
      skipped: [],
      warnings: [],
      results: [{ provider: "shop", ok: true, cached: false, offers }],
    };
    const full = JSON.stringify(result, null, 2).length;
    const compact = JSON.stringify(compactSearch(result)).length;
    assert.ok(compact < full / 5, `compact ${compact} vs full ${full}`);
  });

  it("ranks exact codes, titles and plain capacity variants across shops", () => {
    const accessory = offerFor("a", { description: "Raspberry Pi 5 - 4 GB Case" });
    const variant = offerFor("a", { description: "Raspberry Pi 5 - 4 GB", sku: "MP02569" });
    const exact = offerFor("b", { description: "Raspberry Pi 5" });
    const result: SearchResult = {
      query: "raspberry pi 5",
      limit: 5,
      inStockOnly: false,
      keepUnmatched: false,
      skipped: [],
      warnings: [],
      results: [
        { provider: "a", ok: true, cached: false, offers: [accessory, variant] },
        { provider: "b", ok: true, cached: false, offers: [exact] },
      ],
    };

    assert.deepEqual(compactSearch(result).offers, [exact, variant, accessory].map(compactOffer));
    assert.deepEqual(compactSearch({ ...result, query: "mp02569" }).offers, [variant, accessory, exact].map(compactOffer));
    assert.deepEqual(compactSearch({ ...result, query: "raspberry pi 5 4gb case" }).offers, [accessory, variant, exact].map(compactOffer));
    assert.deepEqual(result.results[0], { provider: "a", ok: true, cached: false, offers: [accessory, variant] });
  });
});
