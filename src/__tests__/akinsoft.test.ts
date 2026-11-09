import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { bbcelektronikProvider } from "@/providers/bbcelektronik/index.js";
import { OfferSchema, ProductDetailsSchema } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-10T10:00:00.000Z");
const page = (name: string) => readFileSync(new URL(`./fixtures/akinsoft/${name}`, import.meta.url), "utf8");

const shopWith = (html: string) => {
  const { impl, calls } = fakeFetch(() => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
  return {
    provider: bbcelektronikProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }),
    calls,
  };
};

describe("AKINSOFT platform", () => {
  it("reads BBC Elektronik's cards: stated price with VAT, stock code, brand, sold out, free shipping", async () => {
    const { provider, calls } = shopWith(page("bbcelektronik-search-bakon.html"));
    const answer = await provider.search("bakon", { limit: 10 });

    assert.equal(calls[0]!.url, "https://bbcelektronik.com/arama/?src=bakon");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const station = answer.offers.find((offer) => offer.description?.startsWith("Bakon SBK936D+"))!;
    assert.deepEqual(station.priceBreaks, [
      { quantity: 1, unitPrice: 3541.31, unitPriceExVat: 2951.091667, unitPriceIncVat: 3541.31, currency: "TRY" },
    ]);
    assert.equal(station.manufacturer, "BAKON");
    assert.match(station.sku!, /^BBC\d{5}$/);
    assert.equal(station.mpn, null);
    assert.equal(station.extra.inStock, true);
    assert.equal(station.extra.freeShipping, true);
    assert.match(station.url, /^https:\/\/bbcelektronik\.com\/.+\/prd-/);

    const strap = answer.offers.find((offer) => offer.description?.startsWith("Antistatik Bileklik"))!;
    assert.equal(strap.stock, 0);
    assert.equal(strap.extra.inStock, false);
    assert.equal(strap.extra.freeShipping, undefined);
    assert.equal(answer.offers.at(-1), strap, "what can be bought comes first");
    assert.deepEqual(bbcelektronikProvider.meta.terms?.freeShippingFrom, { amount: 1500, currency: "TRY" });
  });

  it("reads the product page a one-match search is sent to as its one offer", async () => {
    const { provider } = shopWith(page("bbcelektronik-redirect-bc547.html"));
    const answer = await provider.search("bc547", { limit: 10 });
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 1);
    const [offer] = answer.offers;
    OfferSchema.parse(offer);
    assert.match(offer!.description!, /^BC547 Transistör/);
    assert.equal(offer!.url, "https://bbcelektronik.com/transistor-cesitleri/bc-bd-bdw-bdx/bc-serisi/prd-bc547b-transistor-to-92-bbc12441");
    assert.equal(offer!.sku, "BBC12441");
    assert.equal(offer!.priceBreaks[0]!.unitPrice, 1.7);
    assert.equal(offer!.manufacturer, null, "Diğer is no manufacturer");
    assert.equal(offer!.extra.inStock, true);
  });

  it("warns when the shown price disagrees with the stated one, and keeps the other cards", async () => {
    const { provider } = shopWith(page("bbcelektronik-search-bakon.html").replace("3.541,31 TL", "3.641,31 TL"));
    const answer = await provider.search("bakon", { limit: 10 });
    assert.equal(answer.offers.length, 2);
    assert.deepEqual(answer.warnings[0]!.issues, ["[].shownPrice: expected the shown price to equal the card's stated price"]);
  });

  it("warns about a price label it has not seen", async () => {
    const { provider } = shopWith(page("bbcelektronik-search-bakon.html").replace("<b>KDV Dahil</b>", "<b>KDV Hariç</b>"));
    const answer = await provider.search("bakon", { limit: 10 });
    assert.equal(answer.offers.length, 2);
    assert.equal(answer.warnings[0]!.subject, "search result card");
  });

  it("finds nothing on a page of the platform without cards; another page is a format change", async () => {
    const empty = shopWith('<meta name="author" content="AKINSOFT Yazılım" /><div class="row"></div>');
    assert.deepEqual(await empty.provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
    const other = shopWith("<html><body>yeni site</body></html>");
    await assert.rejects(other.provider.search("lm358", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });

  it("get_product: description, stock code, the stated VAT rate and stock word", async () => {
    const { provider } = shopWith(page("bbcelektronik-product.html"));
    const { product } = await provider.getProduct!(
      "https://bbcelektronik.com/entegre-cesitleri/lm-m-mc/lm-serisi/prd-lm358-smd-entegre-devre-soic-8-bbc04251"
    );
    ProductDetailsSchema.parse(product);
    assert.equal(product.sku, "BBC04251");
    assert.equal(product.mpn, null);
    assert.equal(product.extra.vatRate, 20);
    assert.equal(product.extra.stockText, "Stokta Var");
    assert.equal(product.extra.inStock, true);
  });

  it("names the platform", () => {
    assert.equal(bbcelektronikProvider.meta.platform, "AKINSOFT");
    assert.equal(bbcelektronikProvider.meta.capabilities.details, "yes");
  });
});
