import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { acilkomponentProvider } from "@/providers/acilkomponent/index.js";
import { ankarabataryapilProvider } from "@/providers/ankarabataryapil/index.js";
import { atakaleProvider } from "@/providers/atakale/index.js";
import { cksenerjiProvider } from "@/providers/cksenerji/index.js";
import { faznotralgoturProvider } from "@/providers/faznotralgotur/index.js";
import { enerjiburadaProvider } from "@/providers/enerjiburada/index.js";
import { gunesdukkanProvider } from "@/providers/gunesdukkan/index.js";
import { ledurunleriProvider } from "@/providers/ledurunleri/index.js";
import { spindlemotoruProvider } from "@/providers/spindlemotoru/index.js";
import { OfferSchema, type ProviderModule } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-09T10:00:00.000Z");
const page = (name: string) => readFileSync(new URL(`./fixtures/opencart/${name}`, import.meta.url), "utf8");

const shopWith = (module: ProviderModule, html: string) => {
  const { impl, calls } = fakeFetch(() => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
  return { provider: module.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }), calls };
};

describe("OpenCart platform", () => {
  it("reads Acil Komponent: dollar prices with VAT, the minimum order on the cart button", async () => {
    const { provider, calls } = shopWith(acilkomponentProvider, page("acilkomponent-search-arduino.html"));
    const answer = await provider.search("arduino", { limit: 10 });

    assert.equal(calls[0]!.url, "https://www.acilkomponent.com/index.php?route=product%2Fsearch&search=arduino&limit=40");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const [sensor] = answer.offers;
    assert.equal(sensor!.description, "100K NTC Sensör / Termistör Arduino");
    assert.equal(
      sensor!.url,
      "https://www.acilkomponent.com/index.php?route=product%2Fproduct&product_id=46045",
      "without the search that found it"
    );
    assert.equal(sensor!.moq, 2);
    assert.equal(sensor!.stock, null);
    assert.equal(sensor!.extra.inStock, true);
    assert.equal(sensor!.extra.productId, "46045");
    assert.equal(sensor!.priceBasis.vat, "included");
    assert.deepEqual(sensor!.vat, { rate: 20, source: "standard-rate" });
    assert.deepEqual(sensor!.priceBreaks, [
      { quantity: 1, unitPrice: 0.55, unitPriceExVat: 0.458333, unitPriceIncVat: 0.55, currency: "USD" },
    ]);
  });

  it("reads Faz Nötr's undiscounted single-price cards without counting the tax line as a discount", async () => {
    const { provider } = shopWith(faznotralgoturProvider, page("faznotralgotur-single-price.html"));
    const { offers, warnings } = await provider.search("siemens", { limit: 5 });
    assert.deepEqual(warnings, []);
    assert.deepEqual(
      offers.map(({ sku, priceBreaks, extra }) => [sku, priceBreaks[0]?.unitPriceExVat, priceBreaks[0]?.unitPriceIncVat, extra.listPrice]),
      [
        ["5SL6116-6YA", 435, 522, undefined],
        ["3UG5511-1BR20", 9718, 11661.6, undefined],
      ]
    );
  });

  it("reads Faz Nötr: prices marked without VAT, the price before a discount, model and brand", async () => {
    const { provider } = shopWith(faznotralgoturProvider, page("faznotralgotur-search-role.html"));
    const { offers, warnings } = await provider.search("role", { limit: 10 });
    assert.deepEqual(warnings, []);
    for (const offer of offers) OfferSchema.parse(offer);

    const relay = offers.find((offer) => offer.sku === "3RU1116-0HB0")!;
    assert.equal(relay.description, "3RU 0.55-0.8 A KONTAKTÖR GEÇMELİ TERMİK RÖLE");
    assert.equal(relay.manufacturer, "SIEMENS");
    assert.equal(relay.url, "https://www.faznotralgotur.net/3ru-055-08-a-kontaktor-gecmeli-termik-role-3ru1116-0hb0");
    assert.equal(relay.priceBasis.vat, "excluded");
    assert.deepEqual(relay.vat, { rate: 20, source: "standard-rate" });
    assert.deepEqual(relay.priceBreaks, [
      { quantity: 1, unitPrice: 563.4, unitPriceExVat: 563.4, unitPriceIncVat: 676.08, currency: "TRY" },
    ]);
    assert.deepEqual(relay.extra.listPrice, { amount: 3756, currency: "TRY", vat: "excluded" });
    assert.equal(relay.extra.inStock, undefined, "no cart button and no sold-out mark say nothing");

    const plc = offers.find((offer) => offer.manufacturer === "GEMO")!;
    assert.equal(plc.description, 'Gemo AR2-A-230VAC-8D-RTC Ray Tipi "Ladder Logic" ile Programlanabilir Akıllı Röle / PLC');
    assert.equal(plc.priceBreaks[0]!.unitPrice, 3332.32);
  });

  it("reads LED Ürünleri: both VAT views from the shop, a discount, a product out of stock last", async () => {
    const { provider } = shopWith(ledurunleriProvider, page("ledurunleri-search-direnc.html"));
    const { offers, warnings } = await provider.search("led", { limit: 10 });
    assert.deepEqual(warnings, []);
    assert.equal(offers.length, 8);
    for (const offer of offers) OfferSchema.parse(offer);

    const socket = offers.find((offer) => offer.sku === "LED.02017")!;
    assert.equal(socket.manufacturer, "LEDLEN");
    assert.equal(socket.priceBasis.vat, "excluded");
    assert.deepEqual(socket.vat, { rate: 20, source: "provider" });
    assert.deepEqual(socket.priceBreaks, [{ quantity: 1, unitPrice: 25, unitPriceExVat: 25, unitPriceIncVat: 30, currency: "TRY" }]);
    assert.equal(socket.moq, null);
    assert.equal(socket.extra.inStock, true);
    assert.equal(socket.extra.listPrice, undefined);

    const torch = offers.find((offer) => offer.description?.startsWith("T6 10 Watt"))!;
    assert.equal(torch.priceBreaks[0]!.unitPriceIncVat, 255);
    assert.deepEqual(torch.extra.listPrice, { amount: 360, currency: "TRY", vat: "included" });

    const soldOut = offers.filter((offer) => offer.stock === 0);
    assert.ok(soldOut.length > 0);
    assert.equal(soldOut[0]!.extra.inStock, false);
    const soldOutFlags = offers.filter((offer) => /led/i.test(offer.description ?? "")).map((offer) => offer.stock === 0);
    assert.deepEqual(soldOutFlags, [...soldOutFlags].sort(), "among matches, what can be bought comes first");
  });

  it("reads the Journal theme's undiscounted price (Enerji Burada)", async () => {
    const { provider } = shopWith(enerjiburadaProvider, page("enerjiburada-search-mppt.html"));
    const { offers, warnings } = await provider.search("mppt", { limit: 10 });
    assert.deepEqual(warnings, []);
    assert.equal(offers.length, 2);
    for (const offer of offers) OfferSchema.parse(offer);
    assert.deepEqual(offers.find((offer) => offer.priceBreaks[0]!.unitPrice === 171821.93)!.priceBreaks[0], {
      quantity: 1,
      unitPrice: 171821.93,
      unitPriceExVat: 143184.94,
      unitPriceIncVat: 171821.93,
      currency: "TRY",
    });
  });

  it("reads a price written straight into the price element (Atakale)", async () => {
    const { provider } = shopWith(atakaleProvider, page("atakale-search-mppt.html"));
    const { offers, warnings } = await provider.search("mppt", { limit: 10 });
    assert.deepEqual(warnings, []);
    assert.equal(offers.length, 2);
    for (const offer of offers) OfferSchema.parse(offer);
    assert.ok(offers.every((offer) => offer.priceBreaks[0]!.currency === "TRY" && offer.priceBreaks[0]!.unitPrice > 0));
  });

  it("takes a sold-out label over the cart button (Ankara Batarya Pil, Güneş Dükkan)", async () => {
    const anka = shopWith(ankarabataryapilProvider, page("ankarabataryapil-search-aku.html"));
    const { offers, warnings } = await anka.provider.search("akü", { limit: 10 });
    assert.deepEqual(warnings, []);
    assert.equal(offers.length, 2);
    const soldOut = offers.find((offer) => offer.description?.includes("Ttec 12V 9Ah"))!;
    assert.equal(soldOut.stock, 0);
    assert.equal(soldOut.extra.inStock, false);
    const panel = offers.find((offer) => offer.description?.includes("110 Watt Monokristal"))!;
    assert.equal(panel.extra.inStock, true);

    const gunes = shopWith(gunesdukkanProvider, page("gunesdukkan-search-inverter.html"));
    const answer = await gunes.provider.search("inverter", { limit: 10 });
    assert.ok(answer.offers.some((offer) => offer.extra.inStock === false && offer.stock === 0));
    assert.ok(answer.offers.some((offer) => offer.extra.inStock === true));
  });

  it("reads free shipping from the label, not from words in the description", async () => {
    const spindle = shopWith(spindlemotoruProvider, page("spindlemotoru-search-spindle.html"));
    const { offers } = await spindle.provider.search("spindle", { limit: 10 });
    assert.ok(offers.length > 0);
    assert.ok(offers.every((offer) => offer.extra.freeShipping === true));

    // This card's description says "Ücretsiz Kargo !!!"; its only label says "Tükendi".
    const anka = shopWith(ankarabataryapilProvider, page("ankarabataryapil-search-aku.html"));
    const answer = await anka.provider.search("akü", { limit: 10 });
    const described = answer.offers.find((offer) => offer.description?.includes("Ttec 12V 9Ah"))!;
    assert.equal(described.extra.freeShipping, undefined);
  });

  it("gives a pre-order as the shop's word, neither in stock nor gone (CKS Enerji)", async () => {
    const { provider } = shopWith(cksenerjiProvider, page("cksenerji-search-inverter.html"));
    const { offers } = await provider.search("inverter", { limit: 10 });
    const pre = offers.find((offer) => offer.extra.stockText === "Ön sipariş")!;
    assert.equal(pre.extra.inStock, undefined);
    assert.equal(pre.stock, null);
  });

  it("reads only the content column, not product modules beside it", async () => {
    const module =
      '<div class="product-layout"><h4><a href="https://www.acilkomponent.com/x">Modül ürünü</a></h4><span class="price-new">$9,99</span></div>';
    const html = page("acilkomponent-search-arduino.html").replace("<body>", `<body>${module}`);
    const { provider } = shopWith(acilkomponentProvider, html);
    const { offers } = await provider.search("arduino", { limit: 10 });
    assert.equal(offers.length, 3);
    assert.ok(!offers.some((offer) => offer.description === "Modül ürünü"));
  });

  it("takes a lower second figure as the price without VAT", async () => {
    const html = page("ledurunleri-search-direnc.html").replace(
      '<span class="price-new">₺25,00</span>',
      '<span class="price-new">₺36,00</span>'
    );
    const { provider } = shopWith(ledurunleriProvider, html);
    const { offers } = await provider.search("led", { limit: 10 });
    const socket = offers.find((offer) => offer.sku === "LED.02017")!;
    assert.equal(socket.priceBasis.vat, "included");
    assert.deepEqual(socket.priceBreaks[0], { quantity: 1, unitPrice: 36, unitPriceExVat: 30, unitPriceIncVat: 36, currency: "TRY" });
  });

  it("reads thousands separators", async () => {
    const html = page("faznotralgotur-search-role.html");
    const { provider } = shopWith(faznotralgoturProvider, html);
    const plc = (await provider.search("gemo", { limit: 1 })).offers[0]!;
    assert.deepEqual(plc.extra.listPrice, { amount: 6058.76, currency: "TRY", vat: "excluded" });
  });

  it("applies the limit after ranking", async () => {
    const { provider } = shopWith(faznotralgoturProvider, page("faznotralgotur-search-role.html"));
    const { offers } = await provider.search("siemens 3RU", { limit: 1 });
    assert.equal(offers[0]!.sku, "3RU1116-0HB0");
  });

  it("finds nothing on a page with no results", async () => {
    const { provider } = shopWith(faznotralgoturProvider, page("faznotralgotur-search-empty.html"));
    assert.deepEqual(await provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
  });

  it("skips a card whose price is no longer where it was and warns", async () => {
    const html = page("faznotralgotur-search-role.html").replace(
      '<span class="price-new">563,40TL + KDV</span>',
      '<span class="fiyat">563,40TL</span>'
    );
    const { provider } = shopWith(faznotralgoturProvider, html);
    const answer = await provider.search("role", { limit: 10 });
    assert.equal(answer.offers.length, 1);
    assert.equal(answer.warnings[0]!.subject, "search result card");
    assert.ok(answer.warnings[0]!.issues.some((issue) => issue.startsWith("[].price:")));
  });

  it("warns about an amount it cannot read instead of misreading it", async () => {
    const html = page("faznotralgotur-search-role.html").replace("563,40TL + KDV", "1,563.40 USD");
    const { provider } = shopWith(faznotralgoturProvider, html);
    const answer = await provider.search("role", { limit: 10 });
    assert.equal(answer.offers.length, 1);
    assert.deepEqual(answer.warnings[0]!.issues, ["[].price: expected an amount with its currency, written like ₺1.234,56"]);
  });

  it("calls a page with results but no cards a format change", async () => {
    const html =
      '<html><body><a href="index.php?route=product/search">Arama</a><div class="urun">yeni tema</div><div>Gösterilen: 1 ile 24 arası, toplam: 24 (1 Sayfa)</div></body></html>';
    const { provider } = shopWith(faznotralgoturProvider, html);
    await assert.rejects(provider.search("role", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });

  it("calls a page that is not a search page a format change", async () => {
    const { provider } = shopWith(faznotralgoturProvider, "<html><body>Bakımdayız</body></html>");
    await assert.rejects(provider.search("role", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });

  it("names the platform and spaces requests to each shop", () => {
    assert.equal(acilkomponentProvider.meta.platform, "OpenCart");
    assert.deepEqual(acilkomponentProvider.hostIntervals, { "www.acilkomponent.com": 1500 });
  });
});
