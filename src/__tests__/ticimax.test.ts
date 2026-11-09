import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "../core/http.js";
import { ankaOnlineProvider } from "../providers/anka-online/index.js";
import { e2onlinemarketProvider } from "../providers/e2onlinemarket/index.js";
import { karakoydepoProvider } from "../providers/karakoydepo/index.js";
import { merterelektronikProvider } from "../providers/merterelektronik/index.js";
import { tlsrobotikProvider } from "../providers/tlsrobotik/index.js";
import { OfferSchema, type ProviderModule } from "../providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-09T10:00:00.000Z");
const fixture = (name: string): string => readFileSync(new URL(`./fixtures/ticimax/${name}`, import.meta.url), "utf8");

type RawList = { products: Record<string, unknown>[] } & Record<string, unknown>;

/** A fixture with its first product changed. */
const editedFirst = (name: string, edit: (product: Record<string, unknown>) => void): string => {
  const list = JSON.parse(fixture(name)) as RawList;
  edit(list.products[0]!);
  return JSON.stringify(list);
};

const shopWith = (module: ProviderModule, body: string) => {
  const { impl, calls } = fakeFetch(() => new Response(body, { headers: { "content-type": "application/json; charset=utf-8" } }));
  return { provider: module.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }), calls };
};

describe("Ticimax platform", () => {
  it("asks for the search the way the shop's own page does", async () => {
    const { provider, calls } = shopWith(tlsrobotikProvider, fixture("tlsrobotik-search.json"));
    await provider.search("arduino uno", { limit: 2 });

    const url = new URL(calls[0]!.url);
    assert.equal(url.origin + url.pathname, "https://www.tlsrobotik.com/api/product/GetProductList");
    assert.equal(JSON.parse(url.searchParams.get("FilterJson")!).SearchKeyword, "arduino uno");
    // More than asked for, to rank them here.
    assert.equal(JSON.parse(url.searchParams.get("PagingJson")!).PageItemCount, 40);
  });

  it("reads TLS Robotik: both VAT views, count, stock code, barcode; its own name is not a manufacturer", async () => {
    const { provider } = shopWith(tlsrobotikProvider, fixture("tlsrobotik-search.json"));
    const answer = await provider.search("arduino", { limit: 10 });

    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const [shield] = answer.offers;
    assert.equal(shield!.provider, "tlsrobotik");
    assert.equal(shield!.description, "Arduino Xbee Shield");
    assert.equal(shield!.url, "https://www.tlsrobotik.com/arduino-xbee-shield");
    assert.equal(shield!.sku, "AA-MK200");
    assert.equal(shield!.manufacturer, null);
    assert.equal(shield!.stock, 11);
    assert.equal(shield!.moq, 1);
    assert.deepEqual(shield!.priceBreaks, [
      { quantity: 1, unitPrice: 426.12, unitPriceExVat: 355.1, unitPriceIncVat: 426.12, currency: "TRY" },
    ]);
    assert.deepEqual(shield!.vat, { rate: 20, source: "provider" });
    assert.equal(shield!.priceBasis.vat, "included");
    assert.deepEqual(shield!.extra.barcodes, ["171020232128"]);
    assert.equal(shield!.extra.listPrice, undefined);
    assert.equal(shield!.extra.priceInProductCurrency, undefined);

    assert.equal(answer.offers[2]!.manufacturer, "Shelly");
  });

  it("ranks what mentions the query and can be bought first (Merter Elektronik)", async () => {
    const { provider } = shopWith(merterelektronikProvider, fixture("merterelektronik-search.json"));
    const { offers } = await provider.search("arduino", { limit: 10 });
    assert.deepEqual(
      offers.map((offer) => offer.sku),
      ["37631", "37625", "27904", "11960"]
    );
    assert.equal(offers[0]!.extra.freeShipping, true);

    const [, nano, soldOut, connector] = offers;
    assert.equal(nano!.priceBreaks[0]!.unitPriceIncVat, 333.27);
    assert.equal(soldOut!.stock, 0);
    assert.equal(soldOut!.manufacturer, null, '"Oem" names no manufacturer');
    assert.equal(connector!.manufacturer, "Powermaster");
  });

  it("applies the limit after ranking", async () => {
    const { provider } = shopWith(merterelektronikProvider, fixture("merterelektronik-search.json"));
    const { offers } = await provider.search("konnektor", { limit: 1 });
    assert.deepEqual(
      offers.map((offer) => offer.sku),
      ["11960"]
    );
  });

  it("keeps the price before a discount, rounded prices matching the page (Merter Elektronik)", async () => {
    const { provider } = shopWith(merterelektronikProvider, fixture("merterelektronik-search.json"));
    const { offers } = await provider.search("konnektor", { limit: 1 });
    // The shop shows ₺195,62 for 163.0125 + 32.6025.
    assert.deepEqual(offers[0]!.priceBreaks, [
      { quantity: 1, unitPrice: 195.62, unitPriceExVat: 163.01, unitPriceIncVat: 195.62, currency: "TRY" },
    ]);
    assert.deepEqual(offers[0]!.extra.listPrice, { amount: 167.03589, currency: "TRY", vat: "excluded" });
    assert.equal(offers[0]!.extra.discountPercent, 2);
  });

  it("reads e2onlinemarket: prices shown without VAT, products priced in euros, no price at 0", async () => {
    const { provider } = shopWith(e2onlinemarketProvider, fixture("e2onlinemarket-search.json"));
    const answer = await provider.search("telemecanique", { limit: 10 });
    assert.deepEqual(answer.warnings, []);
    for (const offer of answer.offers) OfferSchema.parse(offer);
    const bySku = new Map(answer.offers.map((offer) => [offer.sku, offer]));

    const euro = bySku.get("XZCPV0666L2")!;
    assert.equal(euro.priceBasis.vat, "excluded");
    assert.deepEqual(euro.priceBreaks, [
      { quantity: 1, unitPrice: 484.06, unitPriceExVat: 484.06, unitPriceIncVat: 580.87, currency: "TRY" },
    ]);
    assert.deepEqual(euro.extra.priceInProductCurrency, { amount: 8.65, currency: "EUR", vat: "excluded" });
    assert.deepEqual(euro.extra.listPrice, { amount: 17.3, currency: "EUR", vat: "excluded" });
    assert.equal(euro.manufacturer, "TELEMECANIQUE SENSORS");
    assert.equal(euro.extra.salesUnit, undefined, 'the code "02" is not a unit');

    const lira = bySku.get("ZCY45")!;
    assert.equal(lira.description, "Telemecanique Sensors. ZCY45, Nihayet Şalteri Manivelası ZCY");
    assert.equal(lira.manufacturer, null, '"Markasız" names no manufacturer');
    assert.equal(lira.priceBreaks[0]!.unitPrice, 107);
    assert.equal(lira.extra.priceInProductCurrency, undefined);

    const unpriced = bySku.get("ZCKJ2")!;
    assert.deepEqual(unpriced.priceBreaks, []);
    assert.deepEqual(unpriced.vat, { rate: null, source: null });
    assert.equal(unpriced.stock, 3);
  });

  it("puts a product without a price and one out of stock after what can be bought (Anka Online)", async () => {
    const { provider } = shopWith(ankaOnlineProvider, fixture("anka-online-search.json"));
    const { offers } = await provider.search("sensör", { limit: 10 });
    assert.deepEqual(
      offers.map((offer) => offer.sku),
      ["PH1435014", "CATA CT-9243", "PH1681538"]
    );
    assert.deepEqual(offers[1]!.priceBreaks, []);
    assert.equal(offers[1]!.extra.priceOnRequest, true);
    assert.equal(offers[1]!.stock, 3, "the stock is real: the shop quotes the price");
    assert.equal(offers[0]!.extra.priceOnRequest, undefined);
    assert.equal(offers[2]!.stock, 0);
  });

  it("reads Karaköy Depo: variants, a minimum order, an unset quantity box, an origin as brand", async () => {
    const { provider } = shopWith(karakoydepoProvider, fixture("karakoydepo-search.json"));
    const answer = await provider.search("sensör", { limit: 10 });
    assert.deepEqual(answer.warnings, []);
    const bySku = new Map(answer.offers.map((offer) => [offer.sku, offer]));

    const clamp = bySku.get("UNIT-UT-CS06A")!;
    assert.equal(clamp.extra.variantCount, 2);
    assert.equal(clamp.extra.salesUnit, "Adet");
    assert.equal(clamp.extra.barcodes, undefined, "an empty barcode is no barcode");

    const panel = bySku.get("ASM-1624")!;
    assert.equal(panel.moq, 5);
    assert.equal(panel.orderMultiple, null);

    assert.equal(bySku.get("WT-024")!.moq, null);
    assert.equal(bySku.get("B5050K-H")!.manufacturer, null, '"İTHAL" names no manufacturer');
  });

  it("takes each product's own VAT basis", async () => {
    const body = editedFirst("tlsrobotik-search.json", (product) => {
      product.kdvIncluded = false;
    });
    const { provider } = shopWith(tlsrobotikProvider, body);
    const [shield] = (await provider.search("arduino xbee", { limit: 1 })).offers;
    assert.equal(shield!.priceBasis.vat, "excluded");
    assert.equal(shield!.priceBreaks[0]!.unitPrice, 355.1);
  });

  it("shows a cart campaign when the product has one", async () => {
    const body = editedFirst("tlsrobotik-search.json", (product) => {
      product.productCampaignActive = true;
      product.productCampaignPriceStr = "₺99,00";
      product.productCampaignMinCartAmountStr = "₺2.000,00";
      product.productCampaignMaxQuantity = 1;
    });
    const { provider } = shopWith(tlsrobotikProvider, body);
    const [shield] = (await provider.search("arduino xbee", { limit: 1 })).offers;
    assert.deepEqual(shield!.extra.cartCampaign, { price: "₺99,00", minCartAmount: "₺2.000,00", maxQuantity: 1 });
  });

  it("finds nothing in an empty answer, and in one with no list", async () => {
    const { provider } = shopWith(ankaOnlineProvider, fixture("anka-online-search-empty.json"));
    assert.deepEqual(await provider.search("arduino", { limit: 5 }), { offers: [], warnings: [] });

    const noList = JSON.stringify({ products: null, isError: false, errorMessage: null });
    const second = shopWith(ankaOnlineProvider, noList);
    assert.deepEqual(await second.provider.search("arduino", { limit: 5 }), { offers: [], warnings: [] });
  });

  it("skips a product whose price moved and warns", async () => {
    const body = editedFirst("tlsrobotik-search.json", (product) => {
      delete product.productCartPrice;
    });
    const { provider } = shopWith(tlsrobotikProvider, body);
    const answer = await provider.search("arduino", { limit: 10 });
    assert.equal(answer.offers.length, 2);
    assert.equal(answer.warnings[0]!.code, "provider_schema_changed");
    assert.equal(answer.warnings[0]!.subject, "product");
    assert.ok(answer.warnings[0]!.issues.some((issue) => issue.startsWith("[].productCartPrice:")));
  });

  it("warns instead of quoting a price when the VAT no longer matches it", async () => {
    const body = editedFirst("tlsrobotik-search.json", (product) => {
      product.productCartPriceKDV = 5;
    });
    const { provider } = shopWith(tlsrobotikProvider, body);
    const answer = await provider.search("arduino", { limit: 10 });
    assert.equal(answer.offers.length, 2);
    assert.deepEqual(answer.warnings[0]!.issues, ["[].productCartPriceKDV: expected the VAT on productCartPrice at kdvRate"]);
  });

  it("warns instead of calling another currency TL", async () => {
    const body = editedFirst("tlsrobotik-search.json", (product) => {
      product.productCartPriceStr = "€426,12";
    });
    const { provider } = shopWith(tlsrobotikProvider, body);
    const answer = await provider.search("arduino", { limit: 10 });
    assert.equal(answer.offers.length, 2);
    assert.deepEqual(answer.warnings[0]!.issues, ["[].productCartPriceStr: expected a price in TL"]);
  });

  it("calls an answer without the list a format change", async () => {
    const { provider } = shopWith(tlsrobotikProvider, JSON.stringify({ items: [] }));
    await assert.rejects(provider.search("arduino", { limit: 5 }), (error: { subject?: string }) => error.subject === "product list");
  });

  it("reports the shop's own error", async () => {
    const { provider } = shopWith(tlsrobotikProvider, JSON.stringify({ products: null, isError: true, errorMessage: "Bakımdayız" }));
    await assert.rejects(provider.search("arduino", { limit: 5 }), /The shop answered with an error: Bakımdayız/);
  });

  it("names the platform and spaces requests to each shop", () => {
    assert.equal(tlsrobotikProvider.meta.platform, "Ticimax");
    assert.deepEqual(tlsrobotikProvider.hostIntervals, { "www.tlsrobotik.com": 1500 });
  });
});
