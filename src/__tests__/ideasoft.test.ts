import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { rankByQuery } from "@/core/rank.js";
import { objectLiteralToJson, pageParamsLiteral } from "@/platforms/ideasoft/api.js";
import { createIdeasoftProvider, extractPageProduct } from "@/platforms/ideasoft/index.js";
import { hatfonelektronikProvider } from "@/providers/hatfonelektronik/index.js";
import { kartalotomasyonProvider } from "@/providers/kartalotomasyon/index.js";
import { komponentstoreProvider } from "@/providers/komponentstore/index.js";
import { robotzadeProvider } from "@/providers/robotzade/index.js";
import { OfferSchema, type ProviderModule } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-08T10:00:00.000Z");
const file = (name: string) => readFileSync(new URL(`./fixtures/ideasoft/${name}`, import.meta.url), "utf8");

/** The shop's pages by path, for fixtures named <shop>-catalog-<query>.json and <shop>-product-<id>.html. */
const shopSite = (shop: string, catalog: string, overrides: Record<string, string | null> = {}) => {
  const entries = JSON.parse(file(catalog)) as { type: string; id: number; url: string }[];
  const pages = new Map<string, string | null>();
  for (const entry of entries) {
    if (entry.type === "product") pages.set(entry.url, file(`${shop}-product-${entry.id}.html`));
  }
  for (const [path, body] of Object.entries(overrides)) pages.set(path, body);
  // The shop sends the list with leading whitespace, as text/json.
  const catalogBody = overrides.catalog ?? `\n    \n${file(catalog)}`;
  return (url: string) => {
    const { pathname } = new URL(url);
    if (pathname === "/catalog/search") return new Response(catalogBody, { headers: { "content-type": "text/json;charset=UTF-8" } });
    const page = pages.get(pathname);
    if (page == null) return new Response("not found", { status: 404 });
    return new Response(page, { headers: { "content-type": "text/html; charset=UTF-8" } });
  };
};

const shopWith = (module: ProviderModule, site: (url: string) => Response) => {
  const { impl, calls } = fakeFetch(...Array.from({ length: 20 }, () => site));
  return { provider: module.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }), calls };
};

describe("IdeaSoft platform", () => {
  it("reads Hatfon: stock from the suggestion list, prices and VAT from each product page", async () => {
    const { provider, calls } = shopWith(hatfonelektronikProvider, shopSite("hatfon", "hatfon-catalog-arduino.json"));
    const answer = await provider.search("arduino", { limit: 10 });

    assert.equal(calls[0]!.url, "https://www.hatfon.com/catalog/search?q=arduino");
    assert.equal((calls[0]!.init.headers as Record<string, string>)["x-requested-with"], "XMLHttpRequest");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 4, "the category entry is not an offer");
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const nabiz = answer.offers.find((offer) => offer.extra.productId === "11609026")!;
    assert.equal(nabiz.sku, "44622");
    assert.equal(nabiz.description, "Arduino Parmak Nabız Ölçer Sensörü Modülü");
    assert.equal(nabiz.manufacturer, "Hatfon");
    assert.equal(nabiz.stock, 3);
    assert.deepEqual(nabiz.priceBreaks, [
      { quantity: 1, unitPrice: 41.2083, unitPriceExVat: 41.2083, unitPriceIncVat: 49.44996, currency: "TRY" },
    ]);
    assert.deepEqual(nabiz.vat, { rate: 20, source: "provider" });
    assert.equal(nabiz.url, "https://www.hatfon.com/urun/arduino-kalp-atisi-ritim-algilama-sensoru-modulu-ky-039");
    assert.equal(nabiz.extra.category, "Arduino ve Iot");
    assert.equal(nabiz.mpn, null);
  });

  it("reads no more product pages than its detail limit or the caller's limit", async () => {
    const { provider, calls } = shopWith(hatfonelektronikProvider, shopSite("hatfon", "hatfon-catalog-arduino.json"));
    const answer = await provider.search("arduino", { limit: 2 });
    assert.equal(answer.offers.length, 2);
    assert.equal(calls.length, 3);
  });

  it("reads the best matching products first, those in stock before the rest", async () => {
    const { provider, calls } = shopWith(robotzadeProvider, shopSite("robotzade", "robotzade-catalog-sensor.json"));
    const answer = await provider.search("sensör", { limit: 10 });
    assert.deepEqual(
      calls.slice(1).map((call) => new URL(call.url).pathname.split("/")[2]!.slice(0, 12)),
      ["20-ila-20a-a", "100k-ntc-sen", "10-dof-imu-s"]
    );
    assert.deepEqual(
      answer.offers.map((offer) => offer.stock),
      [110, 499, 0]
    );
  });

  it("takes a discount off the price and keeps the price before it", async () => {
    const { provider } = shopWith(robotzadeProvider, shopSite("robotzade", "robotzade-catalog-sensor.json"));
    const [acs712] = (await provider.search("ACS712 sensör", { limit: 1 })).offers;
    // 242.25 - 133.2375 = 109.0125 without VAT; x 1.2 = 130.815, what the page shows.
    assert.deepEqual(acs712!.priceBreaks, [
      { quantity: 1, unitPrice: 109.0125, unitPriceExVat: 109.0125, unitPriceIncVat: 130.815, currency: "TRY" },
    ]);
    assert.equal(acs712!.extra.listPriceWithVat, 290.7);
    assert.equal(acs712!.manufacturer, null, "an empty brand is no manufacturer");
  });

  it("keeps out-of-stock products with their price", async () => {
    const recordedStore = createIdeasoftProvider({
      meta: { ...komponentstoreProvider.meta, priceBasis: { vat: "excluded", duties: "n/a" } },
      baseUrl: komponentstoreProvider.meta.homepage,
    });
    const { provider } = shopWith(recordedStore, shopSite("komponentstore", "komponentstore-catalog-sensor.json"));
    const answer = await provider.search("ultrasonik sis sensör", { limit: 10 });
    assert.deepEqual(answer.warnings, []);
    const [mist] = answer.offers;
    assert.equal(mist!.extra.productId, "4885");
    assert.equal(mist!.stock, 0);
    assert.equal(mist!.extra.inStock, false);
    assert.equal(mist!.priceBreaks[0]!.unitPriceExVat, 84.1216);
  });

  it("does not take a shop's 'other' brand for a manufacturer, and keeps a free-text stock code", async () => {
    const { provider } = shopWith(kartalotomasyonProvider, shopSite("kartalotomasyon", "kartalotomasyon-catalog-sensor.json"));
    const answer = await provider.search("sensör", { limit: 10 });
    const line = answer.offers.find((offer) => offer.extra.productId === "146205")!;
    assert.equal(line.manufacturer, null);
    const pressure = answer.offers.find((offer) => offer.extra.productId === "156915")!;
    assert.equal(pressure.sku, "1.5MPa Basınç Sensörü");
  });

  it("calls a suggestion list that is not a JSON array a format change", async () => {
    const { provider } = shopWith(
      hatfonelektronikProvider,
      shopSite("hatfon", "hatfon-catalog-arduino.json", { catalog: '{"products":[]}' })
    );
    await assert.rejects(
      provider.search("arduino", { limit: 5 }),
      (error: { code?: string; subject?: string }) =>
        error.code === "provider_schema_changed" && error.subject === "catalog search response"
    );
  });

  it("skips a product page without the product declaration and warns, keeping the others", async () => {
    const site = shopSite("hatfon", "hatfon-catalog-arduino.json", {
      "/urun/arduino-1-6-inc-nokia-5110-lcd-ekran": "<html><body>redesigned</body></html>",
    });
    const { provider } = shopWith(hatfonelektronikProvider, site);
    const answer = await provider.search("arduino", { limit: 10 });
    assert.equal(answer.offers.length, 3);
    assert.equal(answer.warnings.length, 1);
    assert.equal(answer.warnings[0]!.subject, "product page");
    assert.equal(answer.warnings[0]!.skipped, 1);
  });

  it("calls prices that no longer agree with each other a format change", async () => {
    // As if salePrice were sent in another currency or without VAT.
    const changed = file("hatfon-product-11609026.html").replace("salePrice: 49.44996", "salePrice: 41.2083");
    const site = shopSite("hatfon", "hatfon-catalog-arduino.json", {
      "/urun/arduino-kalp-atisi-ritim-algilama-sensoru-modulu-ky-039": changed,
    });
    const { provider } = shopWith(hatfonelektronikProvider, site);
    const answer = await provider.search("arduino", { limit: 10 });
    assert.equal(answer.offers.length, 3);
    assert.deepEqual(answer.warnings[0]!.issues, ["[].salePrice: expected (priceWithCurrency - discountWithCurrency) x (1 + tax / 100)"]);
  });

  it("drops a product page that is gone, and fails when every page fails", async () => {
    const gone = shopSite("hatfon", "hatfon-catalog-arduino.json", { "/urun/arduino-1-6-inc-nokia-5110-lcd-ekran": null });
    const one = await shopWith(hatfonelektronikProvider, gone).provider.search("arduino", { limit: 10 });
    assert.equal(one.offers.length, 3);
    assert.deepEqual(one.warnings, []);

    const allGone = Object.fromEntries(
      (JSON.parse(file("hatfon-catalog-arduino.json")) as { url: string }[]).map((entry) => [entry.url, null])
    );
    const { provider } = shopWith(hatfonelektronikProvider, shopSite("hatfon", "hatfon-catalog-arduino.json", allGone));
    await assert.rejects(provider.search("arduino", { limit: 10 }), (error: { status?: number }) => error.status !== undefined);
  });

  it("finds nothing when the suggestion list has no products", async () => {
    const { provider, calls } = shopWith(hatfonelektronikProvider, shopSite("hatfon", "hatfon-catalog-arduino.json", { catalog: "[]" }));
    assert.deepEqual(await provider.search("zzzz", { limit: 5 }), { offers: [], warnings: [] });
    assert.equal(calls.length, 1);
  });

  it("reads the product declaration without evaluating it", () => {
    const html = `<script>var a = 1,stockTypes = {'Piece': 'Adet'};pageParams = {product: {id: "7",fullName: "Kablo 0,96'' {x}",n: 1.50,q: 'it\\'s "ok"',$k: null}};</script>`;
    assert.equal(pageParamsLiteral(html), `{product: {id: "7",fullName: "Kablo 0,96'' {x}",n: 1.50,q: 'it\\'s "ok"',$k: null}}`);
    assert.deepEqual(extractPageProduct(html), { id: "7", fullName: "Kablo 0,96'' {x}", n: 1.5, q: `it's "ok"`, $k: null });
    assert.equal(objectLiteralToJson(`{a: "b: c", d: [1, {e: 2}]}`), `{"a": "b: c", "d": [1, {"e": 2}]}`);
    // Meon Otomasyon sends a raw tab at the end of a category name.
    const meon = extractPageProduct(file("meonotomasyon-product-8337.html")) as Record<string, unknown>;
    assert.equal(meon.categoryName, "Basınç Sensörleri-Transmitter\t");
    assert.equal(meon.sku, "sk1610");
    assert.equal(extractPageProduct("<html></html>"), "pageParams not found on the product page");
  });

  it("ranks by the words of the query, Turkish letters folded", () => {
    const listed = [
      { type: "product" as const, id: "1", url: "/urun/a", name: "Kablo", stockAmount: 5 },
      { type: "product" as const, id: "2", url: "/urun/b", name: "SENSÖR KARTI", stockAmount: 0 },
      { type: "product" as const, id: "3", url: "/urun/c", name: "Işık Sensörü Kartı", stockAmount: 2 },
    ];
    assert.deepEqual(
      rankByQuery("ışık sensor", listed, (product) => ({ text: product.name, available: product.stockAmount > 0 })).map(
        (product) => product.id
      ),
      ["3", "2", "1"]
    );
  });
});
