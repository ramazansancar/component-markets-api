import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "../core/http.js";
import { devremarktProvider } from "../providers/devremarkt/index.js";
import { OfferSchema } from "../providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-08T10:00:00.000Z");
const page = () => readFileSync(new URL("./fixtures/devremarkt/search-arduino-uno.html", import.meta.url), "utf8");

const shopWith = (html: string) => {
  const { impl, calls } = fakeFetch(() => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
  return {
    provider: devremarktProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }),
    calls,
  };
};

describe("Devremarkt", () => {
  it("reads search cards: prices without VAT, the shop's quantity discounts, the price before a discount", async () => {
    const { provider, calls } = shopWith(page());
    const answer = await provider.search("arduino uno", { limit: 10 });

    assert.equal(calls[0]!.url, "https://www.devremarkt.com/arama/?s=1&q=arduino+uno");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 4);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const [set] = answer.offers;
    assert.equal(set!.description, "Arduino Uno R3 Başlangıç Seti 70 Parça Eğitim ve Proje Kit");
    assert.equal(set!.url, "https://www.devremarkt.com/arduino-uno-r3-baslangic-seti-70-parca-P3");
    assert.equal(set!.extra.productId, "3");
    assert.equal(set!.extra.listPrice, 863.88);
    // The product page's table: 933.00, 867.69, 839.70, 793.05 TL with VAT for 1, 10, 50 and 100 units.
    assert.deepEqual(
      set!.priceBreaks.map((price) => [price.quantity, price.unitPriceIncVat]),
      [
        [1, 933],
        [10, 867.69],
        [50, 839.7],
        [100, 793.05],
      ]
    );
    assert.equal(set!.priceBreaks[0]!.unitPriceExVat, 777.5);
    assert.equal(set!.stock, null);
    assert.equal(set!.extra.inStock, true);
  });

  it("keeps an out-of-stock product without a price", async () => {
    const { provider } = shopWith(page());
    const answer = await provider.search("arduino uno", { limit: 10 });
    const gone = answer.offers.find((offer) => offer.extra.productId === "76")!;
    assert.equal(gone.stock, 0);
    assert.equal(gone.extra.inStock, false);
    assert.deepEqual(gone.priceBreaks, []);
  });

  it("reads a thousands separator", async () => {
    const { provider } = shopWith(page().replace('<span id="item-price">777.50</span>', '<span id="item-price">1,777.50</span>'));
    const [set] = (await provider.search("arduino uno", { limit: 1 })).offers;
    assert.equal(set!.priceBreaks[0]!.unitPriceExVat, 1777.5);
  });

  it("skips a card that lost its price and warns", async () => {
    const { provider } = shopWith(page().replace('<span id="item-price">777.50</span>', '<span id="item-price">777,50</span>'));
    const answer = await provider.search("arduino uno", { limit: 10 });
    assert.equal(answer.offers.length, 3);
    assert.deepEqual(answer.warnings[0]!.issues, ["[].price: expected an amount written like 1,234.56"]);
  });

  it("calls a page without the result list a format change", async () => {
    const { provider } = shopWith("<html><body>bakım</body></html>");
    await assert.rejects(provider.search("arduino", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });
});
