import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { gezegensolarProvider } from "@/providers/gezegensolar/index.js";
import { OfferSchema, ProductDetailsSchema } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-09T10:00:00.000Z");
const page = (name: string) => readFileSync(new URL(`./fixtures/gezegensolar/${name}`, import.meta.url), "utf8");

const shopWith = (html: string) => {
  const { impl, calls } = fakeFetch(() => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
  return {
    provider: gezegensolarProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }),
    calls,
  };
};

const PRODUCT_URL = "https://www.gezegensolar.com/600-w-monokristal-hc-topcon-gunes-paneli-gazioglu-solar";

describe("Gezegen Solar", () => {
  it("reads the cards: brand, price with VAT, in stock", async () => {
    const { provider, calls } = shopWith(page("search-panel.html"));
    const answer = await provider.search("panel", { limit: 20 });

    assert.equal(calls[0]!.url, "https://www.gezegensolar.com/arama?q=panel");
    assert.deepEqual(answer.warnings, []);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const panel = answer.offers.find((offer) => offer.url === PRODUCT_URL)!;
    assert.equal(panel.manufacturer, "Gazioğlu Solar");
    assert.deepEqual(panel.priceBreaks, [
      { quantity: 1, unitPrice: 7877.75, unitPriceExVat: 6564.791667, unitPriceIncVat: 7877.75, currency: "TRY" },
    ]);
    assert.equal(panel.extra.inStock, true);
    assert.equal(panel.stock, null);
    assert.equal(panel.extra.priceFrom, undefined);
  });

  it("marks a starting price and keeps the price before a discount", async () => {
    const { provider } = shopWith(page("search-panel.html"));
    const { offers } = await provider.search("panel", { limit: 20 });
    const trailer = offers.find((offer) => offer.url.endsWith("/romorklu-gunes-paneli-mobil-sulama-sistemi"))!;
    assert.equal(trailer.priceBreaks[0]!.unitPrice, 238656.6);
    assert.equal(trailer.extra.listPrice, 255907.8);
    assert.equal(trailer.extra.priceFrom, true);
  });

  it("reads a sold-out card as its own card, with its price and no stock", async () => {
    const { provider } = shopWith(page("search-soldout.html"));
    const { offers, warnings } = await provider.search("hegel", { limit: 20 });
    assert.deepEqual(warnings, []);
    assert.equal(offers.length, 2);
    const plain = offers.find((offer) => offer.extra.priceFrom === undefined)!;
    assert.equal(plain.stock, 0);
    assert.equal(plain.extra.inStock, false);
    assert.equal(plain.priceBreaks.length, 1);
  });

  it("claims nothing when a product with a starting price says Tükendi on the card", async () => {
    const { provider } = shopWith(page("search-soldout.html"));
    const { offers } = await provider.search("hegel", { limit: 20 });
    const set = offers.find((offer) => offer.extra.priceFrom === true)!;
    assert.equal(set.stock, null);
    assert.equal(set.extra.inStock, undefined);
    assert.equal(set.extra.soldOutOnCard, true);
  });

  it("finds nothing on a page with the heading and no cards", async () => {
    const { provider } = shopWith(page("search-none.html"));
    assert.deepEqual(await provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
  });

  it("calls a page without cards or the heading a format change", async () => {
    const { provider } = shopWith("<html><body>yeni tasarım</body></html>");
    await assert.rejects(provider.search("panel", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });

  it("warns about a card whose price changed form", async () => {
    const { provider } = shopWith(page("search-panel.html").replace("7.877,75 TL", "yakında"));
    const { offers, warnings } = await provider.search("panel", { limit: 20 });
    assert.equal(warnings.length, 1);
    assert.ok(offers.every((offer) => offer.url !== PRODUCT_URL));
  });

  it("get_product: description, code, the page's price and stock note", async () => {
    const { provider } = shopWith(page("product-panel.html"));
    const { product } = await provider.getProduct!(PRODUCT_URL);
    ProductDetailsSchema.parse(product);
    assert.equal(product.sku, "GSE600HCTCG2G");
    assert.equal(product.manufacturer, "Gazioğlu Solar");
    assert.match(product.description!, /N-Type TOPCon/);
    assert.equal(product.priceBreaks[0]!.unitPriceIncVat, 7877.75);
    assert.equal(product.extra.inStock, true);
    assert.equal(product.extra.stockText, "✓ Stokta");
    assert.equal(product.extra.stock, undefined);
  });

  it("get_product: the count when the page states one, and out of stock", async () => {
    const few = shopWith(page("product-panel.html").replace("✓ Stokta", "✓ Stokta — son 2 ürün"));
    const { product } = await few.provider.getProduct!(PRODUCT_URL);
    assert.equal(product.extra.stock, 2);
    assert.equal(product.extra.inStock, true);

    const none = shopWith(page("product-panel.html").replace("✓ Stokta", "Bu ürün şu anda stokta yok."));
    const out = await none.provider.getProduct!(PRODUCT_URL);
    assert.equal(out.product.extra.inStock, false);
  });
});
