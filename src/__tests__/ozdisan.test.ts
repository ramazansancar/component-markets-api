import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { ProviderSchemaError } from "@/core/errors.js";
import { HttpClient } from "@/core/http.js";
import { datasheetUrl, leafCategories, ozdisanProvider } from "@/providers/ozdisan/index.js";
import { OfferSchema, ProductDetailsSchema } from "@/providers/types.js";
import { fakeFetch, fixture, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-08T10:00:00.000Z");
const categories = fixture("ozdisan/categories-ne555.json");
const list = fixture("ozdisan/list-211-ne555.json") as { variantList: { data: Record<string, unknown>[] } };
const emptyList = { variantList: { totalCount: 0, data: [] } };

const providerWith = (...bodies: unknown[]) => {
  const { impl, calls } = fakeFetch(
    ...bodies.map((body, index) => (url: string) => {
      if (body instanceof Response) return body;
      if (index === 0) return Response.json(body);
      if (typeof body === "string") return new Response(body);
      const search = new URL(url).searchParams.get("s") ?? "";
      return new Response(`<script id="__NEXT_DATA__">${JSON.stringify({ props: { pageProps: { search, pageData: body } } })}</script>`);
    })
  );
  const provider = ozdisanProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW });
  const sent = () => calls.map((call) => ({ url: call.url, body: call.init.body && JSON.parse(String(call.init.body)) }));
  return { provider, sent };
};

describe("ozdisan", () => {
  it("lists matches from the busiest category, mapped to the offer contract", async () => {
    const { provider, sent } = providerWith(categories, list);
    const answer = await provider.search("NE555", { limit: 3 });

    const [tree, products] = sent();
    assert.equal(tree!.url, "https://www.ozdisan.com/api/categories/categories");
    assert.deepEqual(tree!.body, { filters: { search: "NE555" } });
    assert.equal(products!.url, "https://www.ozdisan.com/ps/programlanabilir-zamanlayici-ve-osilator-entegreleri-211?s=NE555&pageSize=3");
    assert.equal(sent().length, 2, "stops once it has enough");

    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const first = answer.offers[0]!;
    assert.equal(first.provider, "ozdisan");
    assert.equal(first.sku, "502896");
    assert.equal(first.mpn, "NE555G-S08-R");
    assert.equal(first.manufacturer, "UTC");
    assert.equal(first.stock, 16293);
    assert.equal(first.moq, 1);
    assert.equal(first.orderMultiple, 1);
    assert.equal(first.packaging, "TAPE&REEL");
    assert.deepEqual(first.priceBreaks[0], {
      quantity: 1,
      unitPrice: 4.97463,
      unitPriceExVat: 4.97463,
      unitPriceIncVat: 5.969556,
      currency: "TRY",
    });
    assert.deepEqual(first.vat, { rate: 20, source: "standard-rate" });
    assert.equal(first.url, "https://www.ozdisan.com/p/programlanabilir-zamanlayici-ve-osilator-entegreleri-211/utc-ne555g-s08-r-502896");
    assert.equal(first.datasheetUrl, "https://cdn.ozdisan.com/public/product/assets/NE555.pdf");
    assert.deepEqual(first.priceBasis, { vat: "excluded", duties: "n/a" });
    assert.equal(first.extra.mpq, 2500);
    assert.match(String(first.extra.category), /Zamanlama Entegreleri/);
  });

  it("moves on to the next categories while it has too few, and merges duplicates", async () => {
    const { provider, sent } = providerWith(
      categories,
      list,
      { variantList: { totalCount: 1, data: [list.variantList.data[0]] } },
      emptyList
    );
    const answer = await provider.search("NE555", { limit: 10 });
    assert.deepEqual(
      sent()
        .slice(1)
        .map((call) => new URL(call.url).pathname.split("-").at(-1)),
      ["211", "613", "618"]
    );
    assert.equal(answer.offers.length, 3);
  });

  it("finds nothing without a request to the list when no category matches", async () => {
    const { provider, sent } = providerWith({ totalCount: 0, categories: [] });
    const answer = await provider.search("no-such-part-xyz", { limit: 5 });
    assert.deepEqual(answer.offers, []);
    assert.equal(sent().length, 1);
  });

  it("follows the category of the one product a search names exactly", async () => {
    const { provider, sent } = providerWith(fixture("ozdisan/categories-redirect-pi5-8gb.json"), fixture("ozdisan/list-866-pi5-8gb.json"));
    const answer = await provider.search("raspberry pi 5 8gb", { limit: 5 });

    assert.deepEqual(answer.warnings, []);
    const [, products] = sent();
    assert.equal(products!.url, "https://www.ozdisan.com/ps/tek-kart-bilgisayarlar-866?s=raspberry+pi+5&pageSize=50");
    assert.equal(answer.offers.length, 1);
    const [board] = answer.offers;
    OfferSchema.parse(board);
    assert.equal(board!.sku, "1199995");
    assert.equal(board!.mpn, "RASPBERRY PI 5-8GB");
    assert.equal(board!.priceBreaks[0]!.unitPriceExVat, 11006.84);
    assert.equal(board!.extra.category, "Tek Kart Bilgisayarlar");
    assert.equal(board!.url, "https://www.ozdisan.com/p/tek-kart-bilgisayarlar-866/raspberry-raspberry-pi-5-8gb-1199995");
  });

  it("matches only the redirected code and reuses the public product table's technical details", async () => {
    const html = readFileSync(new URL("./fixtures/ozdisan/page-ch340.html", import.meta.url), "utf8");
    const { provider, sent } = providerWith(
      { categories: [], redirectVariantUrl: "arayuz-kontrolor-entegreleri-227/wch-ch340g-469466" },
      html
    );
    const { offers, warnings } = await provider.search("CH340G", { limit: 5 });
    assert.deepEqual(warnings, []);
    assert.deepEqual(
      offers.map((o) => o.sku),
      ["469466"]
    );
    const { product } = await provider.getProduct!(offers[0]!.url);
    ProductDetailsSchema.parse(product);
    assert.equal(product.specs.find((s) => s.name === "Kılıf / Kasa")?.value, "SOIC16");
    assert.deepEqual(product.priceBreaks, offers[0]!.priceBreaks);
    assert.equal(sent().length, 2);
  });

  it("keeps only the selected product when the category itself redirects", async () => {
    const redirect = new Response(null, {
      status: 301,
      headers: { location: "/p/programlanabilir-zamanlayici-ve-osilator-entegreleri-211/utc-ne555g-s08-r-502896?catSequenceId=211" },
    });
    const { provider } = providerWith(categories, redirect, list);
    const { offers } = await provider.search("NE555G", { limit: 1 });
    assert.deepEqual(
      offers.map((o) => o.sku),
      ["502896"]
    );
  });

  it("rejects a redirect to another site and a listing that ignored the query", async () => {
    for (const body of [
      new Response(null, { status: 301, headers: { location: "https://example.org/p/other-1/item-12" } }),
      '<script id="__NEXT_DATA__">{"props":{"pageProps":{"search":"","pageData":{"variantList":{"totalCount":0,"data":[]}}}}}</script>',
    ]) {
      const { provider } = providerWith(categories, body);
      await assert.rejects(provider.search("NE555", { limit: 5 }), { code: "provider_schema_changed" });
    }
  });

  it("calls a category answer with neither a count nor a product address a format change", async () => {
    const { provider } = providerWith({ categories: [] });
    await assert.rejects(provider.search("raspberry pi 5 8gb", { limit: 5 }), (error: ProviderSchemaError) => {
      assert.equal(error.subject, "category search response");
      assert.deepEqual(error.issues, ["totalCount: expected a number, or a redirectVariantUrl"]);
      return true;
    });
  });

  it("hides price and stock when the shop does", async () => {
    const hidden = structuredClone(list.variantList.data[0]!) as { availability: Record<string, unknown> };
    hidden.availability.isShowPrice = false;
    hidden.availability.isShowStock = false;
    const { provider } = providerWith(categories, { variantList: { totalCount: 1, data: [hidden] } }, emptyList, emptyList);
    const [offer] = (await provider.search("NE555", { limit: 5 })).offers;
    assert.deepEqual(offer!.priceBreaks, []);
    assert.equal(offer!.stock, null);
  });

  it("takes a product without prices as hidden-price when the site says so, not as a format change", async () => {
    const hiddenPrice = fixture("ozdisan/list-218-stm32-hidden-price.json");
    const { provider } = providerWith(categories, hiddenPrice, emptyList, emptyList);
    const answer = await provider.search("STM32F103C8T6", { limit: 5 });
    assert.deepEqual(answer.warnings, []);
    const tape = answer.offers.find((offer) => offer.mpn === "STM32F103C8T6TR")!;
    assert.deepEqual(tape.priceBreaks, []);
    assert.equal(tape.stock, 0);
  });

  it("still calls missing prices a format change when the site says prices are shown", async () => {
    const changed = structuredClone(list) as typeof list;
    delete changed.variantList.data[0]!.prices;
    const { provider } = providerWith(categories, changed, emptyList, emptyList);
    const answer = await provider.search("NE555", { limit: 5 });
    assert.equal(answer.offers.length, 2);
    assert.deepEqual(answer.warnings[0]!.issues, ["[].prices: expected an array when availability.isShowPrice is not false"]);
  });

  it("skips a product whose types changed and warns, keeping the others", async () => {
    const changed = structuredClone(list) as typeof list;
    (changed.variantList.data[1]!.prices as { price: unknown }[])[0]!.price = "3,14";
    delete changed.variantList.data[2]!.availability;
    const { provider } = providerWith(categories, changed, emptyList, emptyList);
    const answer = await provider.search("NE555", { limit: 5 });

    assert.deepEqual(
      answer.offers.map((offer) => offer.sku),
      ["502896"]
    );
    const [warning] = answer.warnings;
    assert.equal(warning!.code, "provider_schema_changed");
    assert.equal(warning!.subject, "product list item");
    assert.equal(warning!.skipped, 2);
    assert.ok(warning!.issues.some((issue) => issue.startsWith("[].prices.0.price")));
    assert.ok(warning!.issues.some((issue) => issue.startsWith("[].availability")));
    assert.match(warning!.reportIssueUrl, /provider=ozdisan/);
  });

  it("raises a format change when the list envelope is gone", async () => {
    const { provider } = providerWith(categories, { products: [] });
    await assert.rejects(
      provider.search("NE555", { limit: 3 }),
      (error: ProviderSchemaError) => error.code === "provider_schema_changed" && error.subject === "product list response"
    );
  });

  it("orders leaf categories by matches and skips empty ones", () => {
    const leaves = leafCategories([
      { sequenceId: 1, slug: "slug-1", name: "A", subCategories: [{ sequenceId: 2, slug: "slug-2", name: "B", productCount: 1 }] },
      { sequenceId: 3, slug: "slug-3", name: "C", productCount: 9 },
      { sequenceId: 4, slug: "slug-4", name: "D", productCount: 0 },
    ]);
    assert.deepEqual(
      leaves.map((leaf) => [leaf.sequenceId, leaf.path.join(">")]),
      [
        [3, "C"],
        [2, "A>B"],
      ]
    );
  });

  it("builds datasheet links from every path form the site uses", () => {
    assert.equal(
      datasheetUrl("NA555, NE555, SA555, SE555.pdf"),
      "https://cdn.ozdisan.com/public/product/assets/NA555%2C%20NE555%2C%20SA555%2C%20SE555.pdf"
    );
    assert.equal(datasheetUrl("public/product/assets/X.pdf"), "https://cdn.ozdisan.com/public/product/assets/X.pdf");
    assert.equal(datasheetUrl("https://www.ti.com/lit/ds/ne555.pdf"), "https://www.ti.com/lit/ds/ne555.pdf");
    assert.equal(datasheetUrl(""), null);
  });
});
