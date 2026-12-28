import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { devremarketiProvider } from "@/providers/devremarketi/index.js";
import { OfferSchema, ProductDetailsSchema } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-09T10:00:00.000Z");
const fixture = (name: string) => readFileSync(new URL(`./fixtures/woocommerce/${name}`, import.meta.url), "utf8");

const shopWith = (html: string) => {
  const { impl, calls } = fakeFetch(() => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
  return {
    provider: devremarketiProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }),
    calls,
  };
};

describe("WooCommerce search page reader", () => {
  it("reads Devre Marketi's cards: a price range, a discount, prices with VAT", async () => {
    const { provider, calls } = shopWith(fixture("devremarketi-search-arduino.html"));
    const answer = await provider.search("arduino", { limit: 10 });

    assert.equal(calls[0]!.url, "https://devremarketi.com/?s=arduino&post_type=product&currency=TRY");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const board = answer.offers.find((offer) => offer.description?.startsWith("Transistör Kartı"))!;
    assert.equal(board.url, "https://devremarketi.com/urun/transistor-karti/");
    assert.deepEqual(board.extra.priceRange, { min: 671.3, max: 1187.68 });
    assert.deepEqual(board.priceBreaks, [
      { quantity: 1, unitPrice: 671.3, unitPriceExVat: 559.416667, unitPriceIncVat: 671.3, currency: "TRY" },
    ]);
    assert.deepEqual(board.vat, { rate: 20, source: "standard-rate" });
    assert.equal(board.priceBasis.vat, "included");
    assert.equal(board.extra.discountPercent, 26);
    assert.equal(board.extra.hasVariations, true);
    assert.equal(board.stock, null);
    assert.equal(board.extra.inStock, true);
  });

  it("preserves the actual currency when the storefront returns a trailing dollar sign", async () => {
    const { provider } = shopWith(fixture("devremarketi-search-usd.html"));
    const { offers, warnings } = await provider.search("role", { limit: 5 });
    assert.deepEqual(warnings, []);
    assert.equal(offers.length, 2);
    assert.equal(offers[0]?.priceBreaks[0]?.currency, "USD");
    assert.deepEqual(offers[0]?.extra.priceRange, { min: 0.47, max: 2.33 });
  });

  it("rejects mixed currencies in one range", async () => {
    const { provider } = shopWith(fixture("devremarketi-search-usd.html").replace(/<bdi>0,47.*?<\/bdi>/, "<bdi>₺ 50,00</bdi>"));
    const { offers, warnings } = await provider.search("role", { limit: 5 });
    assert.equal(offers.length, 1);
    assert.equal(warnings[0]?.skipped, 1);
  });

  it("finds nothing on a page saying so", async () => {
    const { provider } = shopWith(fixture("devremarketi-search-empty.html"));
    assert.deepEqual(await provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
  });

  it("calls a page with neither cards nor that message a format change", async () => {
    const { provider } = shopWith("<html><body>yeni tema</body></html>");
    await assert.rejects(provider.search("role", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });

  it("warns about a price it cannot read instead of misreading it", async () => {
    const html = fixture("devremarketi-search-arduino.html").replace("671,30", "671.30.5");
    const { provider } = shopWith(html);
    const answer = await provider.search("arduino", { limit: 10 });
    assert.equal(answer.offers.length, 2);
    assert.equal(answer.warnings[0]!.subject, "search result card");
  });

  it("marks a card out of stock", async () => {
    const html = fixture("devremarketi-search-arduino.html").replace(" instock ", " outofstock ");
    const { provider } = shopWith(html);
    const offers = (await provider.search("arduino", { limit: 10 })).offers;
    const soldOut = offers.filter((offer) => offer.stock === 0);
    assert.equal(soldOut.length, 1);
    assert.equal(soldOut[0]!.extra.inStock, false);
  });

  it("get_product: description, attributes, each variation's code, price and stock", async () => {
    const { provider, calls } = shopWith(fixture("devremarketi-product.html"));
    const { product, warnings } = await provider.getProduct!("https://devremarketi.com/urun/sinyal-izolasyon-karti/");
    assert.equal(calls[0]!.url, "https://devremarketi.com/urun/sinyal-izolasyon-karti/?currency=TRY");
    assert.equal(product.url, "https://devremarketi.com/urun/sinyal-izolasyon-karti/");
    ProductDetailsSchema.parse(product);
    assert.deepEqual(warnings, []);
    assert.match(product.description!, /Sinyal İzolasyon Kartı/);
    assert.equal(product.specs.find((entry) => entry.name === "Çıkış Tipi")?.value, "Pnp Çıkış (+), Npn Çıkış (-)");
    assert.deepEqual(product.extra.variations, [
      { options: ["pnp-cikis"], sku: "V108", price: 902.42, listPrice: 1002.69, inStock: true, stock: 20 },
      { options: ["npn-cikis"], sku: "V109", price: 902.42, listPrice: 1002.69, inStock: true, stock: 20 },
    ]);
  });
});
