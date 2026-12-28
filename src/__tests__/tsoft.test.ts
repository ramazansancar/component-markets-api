import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { ProviderSchemaError } from "@/core/errors.js";
import { HttpClient } from "@/core/http.js";
import { decodeJsString } from "@/platforms/tsoft/api.js";
import { extractProducts } from "@/platforms/tsoft/index.js";
import { arkotekelektronikProvider } from "@/providers/arkotekelektronik/index.js";
import { direncProvider } from "@/providers/direnc/index.js";
import { eKomponentProvider } from "@/providers/e-komponent/index.js";
import { elektrixProvider } from "@/providers/elektrix/index.js";
import { gorsuelektronikProvider } from "@/providers/gorsuelektronik/index.js";
import { motorobitProvider } from "@/providers/motorobit/index.js";
import { robo90Provider } from "@/providers/robo90/index.js";
import { robotikdepoProvider } from "@/providers/robotikdepo/index.js";
import { robotistanProvider } from "@/providers/robotistan/index.js";
import { sammProvider } from "@/providers/samm/index.js";
import { OfferSchema, type ProviderModule } from "@/providers/types.js";
import { createService } from "@/service/service.js";
import { configFor, fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-08T10:00:00.000Z");
const page = (name: string) => readFileSync(new URL(`./fixtures/tsoft/${name}`, import.meta.url), "utf8");

const shopWith = (module: ProviderModule, html: string, requests = 1) => {
  const respond = () => new Response(html, { headers: { "content-type": "text/html" } });
  const { impl, calls } = fakeFetch(...Array.from({ length: requests }, () => respond));
  const http = new HttpClient({ fetch: impl, sleep: noSleep });
  return { provider: module.create({ http, credentials: {}, now: NOW }), http, calls };
};

describe("T-Soft platform", () => {
  it("reads Direnç.net search results: prices without VAT in TRY, placeholder stock as unknown", async () => {
    const { provider, calls } = shopWith(direncProvider, page("direnc-search-ne555.html"));
    const answer = await provider.search("NE555 timer", { limit: 10 });

    assert.equal(calls[0]!.url, "https://www.direnc.net/arama?q=NE555+timer");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 4);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const first = answer.offers[0]!;
    assert.equal(first.sku, "T21760");
    assert.equal(first.description, "NE555G SMD SOP8 Zamanlayıcı Entegresi");
    assert.equal(first.manufacturer, "UTC");
    // Both views straight from the shop: 6.18 is what the page shows.
    assert.deepEqual(first.priceBreaks, [
      { quantity: 1, unitPrice: 5.151902, unitPriceExVat: 5.151902, unitPriceIncVat: 6.18, currency: "TRY" },
    ]);
    assert.deepEqual(first.vat, { rate: 20, source: "provider" });
    assert.equal(first.stock, null, "99999 is the shop's 'in stock', not a count");
    assert.equal(first.extra.inStock, true);
    assert.equal(first.url, "https://www.direnc.net/ne555g-sop8-zamanlayici-entegresi");
    assert.equal(first.mpn, null);

    const counted = answer.offers.find((offer) => offer.sku === "T12953")!;
    assert.equal(counted.stock, 261);
  });

  it("reads Robotistan, whose product paths have no leading slash and which sends no availability flag", async () => {
    const { provider } = shopWith(robotistanProvider, page("robotistan-search-arduino-uno.html"));
    const answer = await provider.search("arduino uno", { limit: 2 });
    assert.equal(answer.offers.length, 2);
    const [first] = answer.offers;
    assert.equal(first!.url, "https://www.robotistan.com/arduino-uno-q-2-gb");
    assert.equal(first!.stock, 25);
    assert.equal(first!.extra.inStock, true);
    assert.match(String(first!.extra.category), /Geliştirme Kartları > Arduino/);
  });

  it("puts plain board variants before accessories and kits at the search limit", async () => {
    const { http, calls } = shopWith(robotistanProvider, page("robotistan-search-raspberry-pi-5.html"), 2);
    const service = createService(configFor(), { http, providers: [robotistanProvider] });
    const query = "raspberry pi 5";

    const answer = await service.search({ query });
    const first = answer.results[0]!;
    assert.ok(first.ok);
    assert.deepEqual(
      first.offers.map((offer) => offer.sku),
      ["23323", "24115", "23116", "22561", "22562", "23146", "22919", "23492", "22769", "22771"]
    );
    assert.deepEqual(answer.warnings, []);
    assert.equal(calls.length, 1);

    const inStock = await service.search({ query, inStockOnly: true });
    const available = inStock.results[0]!;
    assert.ok(available.ok);
    assert.equal(available.offers[0]?.sku, "23323");
    assert.equal(available.offers.length, 10);
    assert.equal(available.soldOutHidden, 5);
    assert.equal(calls.length, 2);
    assert.equal(calls[1]!.url, "https://www.robotistan.com/arama?q=raspberry+pi+5&stock=1");
  });

  it("finds exact accessory titles, capacities and stock codes before the limit", async () => {
    const cases = [
      ["raspberry pi 5 fanlı muhafaza kutusu kırmızı beyaz", "24142"],
      ["raspberry pi 5 8 GB", "22562"],
      ["22561", "22561"],
    ] as const;
    const { provider } = shopWith(robotistanProvider, page("robotistan-search-raspberry-pi-5.html"), cases.length);
    for (const [query, sku] of cases) {
      const answer = await provider.search(query, { limit: 1 });
      assert.equal(answer.offers[0]?.sku, sku, query);
    }
  });

  it("puts Motorobit's Pico models before expansion boards and cases at the search limit", async () => {
    const { provider } = shopWith(motorobitProvider, page("motorobit-search-raspberry-pi-pico.html"), 2);
    const boards = await provider.search("raspberry pi pico", { limit: 2 });
    assert.deepEqual(boards.warnings, []);
    assert.deepEqual(
      boards.offers.map((offer) => offer.sku),
      ["RSP.MDL.01.000015", "RSP.MDL.01.000014"]
    );

    const accessory = await provider.search("raspberry pi pico klemens shield / screw expansion", { limit: 1 });
    assert.equal(accessory.offers[0]?.sku, "RSP.AKS.01.000011");
  });

  it("uses both the category and the leading phrase when promoting Motorobit titles", async () => {
    const { provider } = shopWith(motorobitProvider, page("motorobit-search-raspberry-pi.html"));
    const answer = await provider.search("raspberry pi", { limit: 5 });
    assert.deepEqual(
      answer.offers.map((offer) => offer.sku),
      ["RSP.MDL.01.000015", "RSP.MDL.01.000011", "RSP.MUH.01.000021", "RSP.ELK.01.000033", "RSP.MDL.01.000013"]
    );
  });

  it("treats e-komponent's quantity as an in-stock flag, not a count", async () => {
    const { provider } = shopWith(eKomponentProvider, page("e-komponent-search-arduino.html"));
    const answer = await provider.search("arduino", { limit: 3 });
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) {
      assert.equal(offer.stock, null);
      assert.equal(offer.extra.inStock, true);
      assert.ok(offer.priceBreaks[0]!.unitPriceIncVat! > offer.priceBreaks[0]!.unitPriceExVat!);
    }
  });

  it("finds nothing on a page with no results", async () => {
    const { provider } = shopWith(robotistanProvider, page("robotistan-search-empty.html"));
    assert.deepEqual(await provider.search("NE555", { limit: 5 }), { offers: [], warnings: [] });
  });

  it("recognises the older themes' declaration (var PRODUCT_DATA = [], seen on Robo90)", () => {
    const html = `<script>var PRODUCT_DATA = [] , CATEGORY_DATA = {};</script><script>PRODUCT_DATA.push(JSON.parse('{\\"id\\":\\"1\\"}'));</script>`;
    assert.deepEqual(extractProducts("robo90", html), [{ id: "1" }]);
  });

  it("reads Robotistan's next page when the total exceeds the offers read so far", async () => {
    const { impl, calls } = fakeFetch(
      () => new Response(page("robotistan-esp32-1.html")),
      () => new Response(page("robotistan-esp32-2.html"))
    );
    const provider = robotistanProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW });
    const answer = await provider.search("esp32", { limit: 2 });

    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 2);
    assert.equal(new Set(answer.offers.map((offer) => offer.extra.productId)).size, 2);
    assert.deepEqual(
      calls.map(({ url }) => url),
      ["https://www.robotistan.com/arama?q=esp32", "https://www.robotistan.com/arama?q=esp32&ps=2"]
    );
  });

  it("follows Robo90's pager and stops at the last page or the requested limit", async () => {
    const { impl, calls } = fakeFetch(
      () => new Response(page("robo90-esp32-1.html")),
      () => new Response(page("robo90-esp32-2.html"))
    );
    const provider = robo90Provider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW });
    const answer = await provider.search("esp32", { limit: 5 });

    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 2);
    assert.equal(calls.length, 2);
    assert.equal(calls[1]!.url, "https://www.robo90.com/arama?q=esp32&pg=2");

    const first = shopWith(robo90Provider, page("robo90-esp32-1.html"));
    assert.equal((await first.provider.search("esp32", { limit: 1 })).offers.length, 1);
    assert.equal(first.calls.length, 1);
  });

  it("recognises the search controls of the other T-Soft themes and stops at the last page", async () => {
    const loader = `<div><div><b>esp32</b> ile ilgili <span class='text-primary font-bold text-sm'>98</span> ürün bulundu</div></div><input type="hidden" data-toggle="product-loader">`;
    const legacy = '<a class="next" href="/arama?q=esp32&Arama=esp32&pg=2" title="İleri" rel="next">';
    const link = '<a href="/arama?q=esp32&amp;ps=2" class="focus:outline-none pagination-next" aria-label="Sonraki">';
    const cases = [
      [arkotekelektronikProvider, '<div class="col-12 ttl-pro mb-2">Toplam 130 ürün bulunmaktadır.</div>', "ps"],
      [direncProvider, link, "ps"],
      [elektrixProvider, link, "ps"],
      [motorobitProvider, loader, "ps"],
      [robotikdepoProvider, loader, "ps"],
      [eKomponentProvider, legacy, "pg"],
      [gorsuelektronikProvider, legacy, "pg"],
    ] as const;
    const first = page("robo90-esp32-1.html").split("<a ")[0]!;
    for (const [shop, pager, param] of cases) {
      const { impl, calls } = fakeFetch(
        () => new Response(first + pager),
        () => new Response(page("robo90-esp32-2.html"))
      );
      const provider = shop.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {} });
      const answer = await provider.search("esp32", { limit: 5 });
      assert.deepEqual(answer.warnings, []);
      assert.equal(answer.offers.length, 2, shop.meta.id);
      assert.equal(calls.length, 2);
      assert.equal(calls[1]!.url, `${shop.meta.homepage}/arama?q=esp32&${param}=2`);
    }
  });

  it("stops on a repeated page and does not count duplicate products towards the limit", async () => {
    const html = page("robo90-esp32-1.html");
    const { provider, calls } = shopWith(robo90Provider, html + html, 2);
    const answer = await provider.search("esp32", { limit: 2 });
    assert.equal(answer.offers.length, 1);
    assert.equal(calls.length, 2);
  });

  it("rejects next links that switch shops, queries or page numbers", async () => {
    for (const href of ["https://example.org/arama?q=esp32&pg=2", "/arama?q=led&pg=2", "/arama?q=esp32&pg=4"]) {
      const { provider, calls } = shopWith(eKomponentProvider, page("robo90-esp32-1.html").replace("/arama?q=esp32&amp;pg=2", href));
      await assert.rejects(provider.search("esp32", { limit: 5 }), { code: "provider_schema_changed" });
      assert.equal(calls.length, 1);
    }
  });

  it("keeps the stock filter across linked and infinite-scroll pages even when the link omits it", async () => {
    for (const [shop, param] of [
      [robo90Provider, "pg"],
      [robotistanProvider, "ps"],
    ] as const) {
      const { impl, calls } = fakeFetch(
        () => new Response(page(`${shop.meta.id}-esp32-1.html`)),
        () => new Response(page(`${shop.meta.id}-esp32-2.html`))
      );
      const provider = shop.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {} });
      const answer = await provider.search("esp32", { limit: 2, inStockOnly: true });
      assert.equal(answer.offers.length, 2);
      assert.deepEqual(
        calls.map(({ url }) => url),
        [`${shop.meta.homepage}/arama?q=esp32&stock=1`, `${shop.meta.homepage}/arama?q=esp32&stock=1&${param}=2`]
      );
    }
  });

  it("finds Samm's standalone Pi 5 boards and keeps the shop's prices even for sold-out boards", async () => {
    const { provider, calls } = shopWith(sammProvider, page("samm-pi5-gb.html"));
    const answer = await provider.search("raspberry pi 5", { limit: 5 });
    assert.equal(provider.meta.platform, "T-Soft");
    assert.deepEqual(answer.warnings, []);
    assert.deepEqual(
      calls.map(({ url }) => url),
      ["https://market.samm.com/arama?q=raspberry+pi+5+gb"]
    );
    assert.deepEqual(
      answer.offers.map((o) => o.sku),
      ["MP03152", "MP02570", "MP02569", "MP03014", "MP03786"]
    );
    for (const offer of answer.offers) {
      OfferSchema.parse(offer);
      assert.equal(offer.stock, 0);
      assert.equal(offer.extra.inStock, false);
    }
    const board = answer.offers[1]!;
    assert.deepEqual(board.vat, { rate: 20, source: "provider" });
    assert.equal(board.priceBasis.vat, "excluded");
    assert.deepEqual(board.priceBreaks, [
      { quantity: 1, unitPrice: 10624.91066, unitPriceExVat: 10624.91066, unitPriceIncVat: 12749.89, currency: "TRY" },
    ]);
  });

  it("fills the remaining places from Samm's original search and ignores unrelated products from the narrower search", async () => {
    const { impl, calls } = fakeFetch(
      () => new Response(page("samm-pi5-8gb.html")),
      () => new Response(page("samm-pi5.html"))
    );
    const provider = sammProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {} });
    const answer = await provider.search("Raspberry Pi 5", { limit: 3 });
    assert.deepEqual(
      answer.offers.map((o) => o.sku),
      ["MP02570", "MP03289", "MP03258"]
    );
    assert.equal(calls[1]!.url, "https://market.samm.com/arama?q=Raspberry+Pi+5");
  });

  it("keeps the original query for a specific capacity, accessory or SKU on Samm", async () => {
    const { provider, calls } = shopWith(sammProvider, page("samm-pi5-8gb.html"), 4);
    for (const query of ["Raspberry Pi 5 8GB", "raspberry pi 5 8 gb", "MP02570", "raspberry pi 5 8gb kombo set"]) {
      const answer = await provider.search(query, { limit: 1 });
      assert.equal(answer.offers[0]!.sku, query.endsWith("set") ? "MP03062" : "MP02570");
      assert.equal(new URL(calls.at(-1)!.url).searchParams.get("q"), query);
    }
  });

  it("falls back to the original in-stock search when Samm has no standalone boards left", async () => {
    const { impl, calls } = fakeFetch(
      () => new Response(page("robotistan-search-empty.html")),
      () => new Response(page("samm-pi5.html"))
    );
    const provider = sammProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {} });
    const answer = await provider.search("raspberry pi 5", { limit: 2, inStockOnly: true });
    assert.equal(answer.offers.length, 2);
    assert.ok(calls.every(({ url }) => new URL(url).searchParams.get("stock") === "1"));
  });

  it("calls a page without the product data declaration a format change", async () => {
    const { provider } = shopWith(direncProvider, "<html><body>redesigned</body></html>");
    await assert.rejects(
      provider.search("NE555", { limit: 5 }),
      (error: ProviderSchemaError) => error.code === "provider_schema_changed" && error.subject === "search page"
    );
  });

  it("skips a product whose fields changed type and warns", async () => {
    const html = page("direnc-search-ne555.html").replace('\\"sale_price\\":5.151902', '\\"sale_price\\":\\"5,15\\"');
    const { provider } = shopWith(direncProvider, html);
    const answer = await provider.search("NE555", { limit: 10 });
    assert.equal(answer.offers.length, 3);
    assert.equal(answer.warnings[0]!.subject, "search result product");
    assert.equal(answer.warnings[0]!.skipped, 1);
    assert.ok(answer.warnings[0]!.issues.every((issue) => issue.startsWith("[].sale_price")));
  });

  it("takes a price written as text, and no price on an out-of-stock product, as the shop's normal output", async () => {
    const { provider } = shopWith(robotistanProvider, page("robotistan-search-arduino-uno-odd.html"));
    const answer = await provider.search("arduino uno", { limit: 10 });
    assert.deepEqual(answer.warnings, []);
    const [label, box] = answer.offers;
    assert.deepEqual(label!.priceBreaks, [{ quantity: 1, unitPrice: 10, unitPriceExVat: 10, unitPriceIncVat: 12, currency: "TRY" }]);
    assert.equal(box!.stock, 0);
    assert.deepEqual(box!.priceBreaks, []);
    assert.equal(box!.extra.inStock, false);
  });

  it("leaves out a product in stock the shop has not priced, without a warning", async () => {
    const html = page("robotistan-search-arduino-uno.html").replace('\\"sale_price\\":3029.588835,', "");
    const { provider } = shopWith(robotistanProvider, html);
    const answer = await provider.search("arduino uno", { limit: 10 });
    assert.equal(answer.offers.length, 3);
    assert.deepEqual(answer.warnings, []);
    assert.ok(answer.offers.every((offer) => offer.priceBreaks.length > 0 || offer.stock === 0));
  });

  it("still calls a page where no product in stock has a price a format change", async () => {
    const html = page("robotistan-search-arduino-uno.html").replace(/\\"(?:total_)?sale_price\\":[\d.]+,/g, "");
    const { provider } = shopWith(robotistanProvider, html);
    const answer = await provider.search("arduino uno", { limit: 10 });
    assert.equal(answer.warnings[0]!.code, "provider_schema_changed");
    assert.ok(answer.warnings[0]!.issues.includes("[].sale_price: expected a price on some product in stock"));
  });

  it("decodes JavaScript string escapes the way the browser does", () => {
    // One layer: the JavaScript literal. The JSON escapes inside it are left for JSON.parse.
    assert.equal(
      decodeJsString(String.raw`{\"a\":\"Zamanlay\\u0131c\\u0131\",\"b\":\"https:\\/\\/x\",\"c\":\"it\'s\"}`),
      String.raw`{"a":"Zamanlay\u0131c\u0131","b":"https:\/\/x","c":"it's"}`
    );
    assert.equal(decodeJsString(String.raw`®\x41\n`), "®A\n");
    assert.deepEqual(extractProducts("x", `window['PRODUCT_DATA'] = []; PRODUCT_DATA.push(JSON.parse('{\\"n\\":\\"\\\\u00ae\\"}'));`), [
      { n: "®" },
    ]);
  });
});
