import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { robocomboProvider } from "@/providers/robocombo/index.js";
import { sammProvider } from "@/providers/samm/index.js";
import { OfferSchema, type ProviderModule } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

let clock = new Date("2026-11-08T10:00:00.000Z").getTime();
const NOW = () => new Date(clock);
const file = (name: string) => readFileSync(new URL(`./fixtures/ikas/${name}`, import.meta.url), "utf8");

type Answer = string | { status: number; body: unknown };

/** The shop's page and the ikas API, answering from fixtures; API answers are taken in order. */
const shopSite =
  (page: string, ...apiAnswers: Answer[]) =>
  (url: string, init: RequestInit) => {
    if (url.startsWith("https://api.myikas.com/")) {
      const next = apiAnswers.shift();
      if (next === undefined) throw new Error("unexpected API call");
      const { status, body } =
        typeof next === "string" ? { status: 200, body: file(next) } : { status: next.status, body: JSON.stringify(next.body) };
      return new Response(body as string, { status, headers: { "content-type": "application/json" } });
    }
    if (init.method && init.method !== "GET") throw new Error(`unexpected ${init.method} ${url}`);
    return new Response(file(page), { headers: { "content-type": "text/html; charset=utf-8" } });
  };

const shopWith = (module: ProviderModule, site: (url: string, init: RequestInit) => Response) => {
  const { impl, calls } = fakeFetch(...Array.from({ length: 10 }, () => site));
  return { provider: module.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }), calls };
};

const sentBody = (init: RequestInit) => JSON.parse(String(init.body)) as { query: string; variables: { input: Record<string, unknown> } };

describe("ikas platform", () => {
  it("reads Samm through the storefront API, at the price list of its Turkish storefront", async () => {
    const { provider, calls } = shopWith(sammProvider, shopSite("samm-search-page.html", "samm-search-raspberry-pi-5.json"));
    const answer = await provider.search("raspberry pi 5", { limit: 10 });

    assert.equal(calls[0]!.url, "https://market.samm.com/search");
    const api = calls[1]!;
    assert.equal(api.url, "https://api.myikas.com/api/sf/graphql?op=searchProducts");
    const headers = api.init.headers as Record<string, string>;
    assert.equal(headers["x-api-key"], "test-storefront-key");
    assert.equal(headers["x-sfrid"], "c7bf7af3-f2ea-444a-9141-b7a119357027");
    const { variables } = sentBody(api.init);
    assert.deepEqual(variables.input, {
      query: "raspberry pi 5",
      page: 1,
      perPage: 50,
      salesChannelId: "c5be4476-f3cc-4896-8fa5-20fa1d289890",
      priceListId: "e587ef45-0673-4015-9e1f-ea2c55026ee3",
      locale: "tr",
    });

    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 5);
    for (const offer of answer.offers) OfferSchema.parse(offer);
    const [pi500] = answer.offers;
    assert.equal(pi500!.description, "Raspberry Pi 500");
    assert.equal(pi500!.sku, "MP03147");
    assert.equal(pi500!.manufacturer, "Raspberry Pi");
    assert.equal(pi500!.stock, 25);
    // 12,798.07 TL is what the page shows; the base price of 255.24 "TRY" underneath is dollars.
    assert.deepEqual(pi500!.priceBreaks, [
      { quantity: 1, unitPrice: 12798.067513595111, unitPriceExVat: 10665.056261, unitPriceIncVat: 12798.067513595111, currency: "TRY" },
    ]);
    assert.deepEqual(pi500!.vat, { rate: 20, source: "standard-rate" });
    assert.equal(pi500!.url, "https://market.samm.com/raspberry-pi-500");
    assert.deepEqual(pi500!.extra.barcodes, ["5056561804248"]);
    assert.equal(pi500!.extra.category, "Raspberry Pi Modeller");
    assert.equal(answer.offers[1]!.stock, 0);
    assert.equal(answer.offers[1]!.extra.inStock, false);
  });

  it("promotes Samm's matching model from beyond the requested limit", async () => {
    const results = JSON.parse(file("samm-search-raspberry-pi-5.json"));
    const products = results.data.searchProducts.results;
    const [first] = products;
    products.push({ ...first, name: "Raspberry Pi 5 - 4 GB", variants: [{ ...first.variants[0], sku: "MP02569" }] });
    const { provider, calls } = shopWith(sammProvider, shopSite("samm-search-page.html", { status: 200, body: results }));

    const answer = await provider.search("raspberry pi 5", { limit: 1 });

    assert.deepEqual(answer.warnings, []);
    assert.deepEqual(
      answer.offers.map((offer) => offer.sku),
      ["MP02569"]
    );
    assert.equal(sentBody(calls[1]!.init).variables.input.perPage, 50);
    assert.equal(calls.length, 2);
  });

  it("spaces Samm's Pi 5 board capacities and preserves other search terms", async () => {
    const fixture = "samm-search-raspberry-pi-5.json";
    const { provider, calls } = shopWith(sammProvider, shopSite("samm-search-page.html", fixture, fixture, fixture, fixture));
    const cases = [
      ["Raspberry Pi 5 8GB", "Raspberry Pi 5 8 GB"],
      ["raspberry pi 5 8gb kombo set", "raspberry pi 5 8gb kombo set"],
      ["raspberry pi ssd 512gb", "raspberry pi ssd 512gb"],
      ["MP02570", "MP02570"],
    ] as const;
    for (const [query] of cases) await provider.search(query, { limit: 1 });
    assert.deepEqual(
      calls.slice(1).map(({ init }) => sentBody(init).variables.input.query),
      cases.map(([, expected]) => expected)
    );
  });

  it("reads Robocombo at base prices, with a discount and a product without stock entries", async () => {
    const { provider, calls } = shopWith(robocomboProvider, shopSite("robocombo-search-page.html", "robocombo-search-arduino-uno.json"));
    const answer = await provider.search("arduino uno", { limit: 4 });
    assert.equal(sentBody(calls[1]!.init).variables.input.priceListId, null);
    assert.equal(answer.offers.length, 4);
    const rfid = answer.offers[3]!;
    assert.equal(rfid.manufacturer, "Robocombo");
    assert.equal(rfid.stock, 0, "no stock entry is no stock");
    assert.deepEqual(rfid.priceBreaks, [
      { quantity: 1, unitPrice: 1327, unitPriceExVat: 1105.833333, unitPriceIncVat: 1327, currency: "TRY" },
    ]);
    assert.equal(rfid.extra.listPriceWithVat, 1411.5);
  });

  it("reads the storefront settings once and keeps them", async () => {
    const { provider, calls } = shopWith(
      robocomboProvider,
      shopSite("robocombo-search-page.html", "robocombo-search-arduino-uno.json", "robocombo-search-jumper-kablo.json")
    );
    await provider.search("arduino uno", { limit: 2 });
    await provider.search("jumper kablo", { limit: 2 });
    assert.deepEqual(
      calls.map((call) => new URL(call.url).host),
      ["robocombo.com", "api.myikas.com", "api.myikas.com"]
    );
  });

  it("reads the settings again when the storefront key is refused", async () => {
    const refused = { status: 200, body: { errors: [{ message: "Unauthorized", extensions: { code: "UNAUTHENTICATED" } }] } };
    const { provider, calls } = shopWith(
      robocomboProvider,
      shopSite("robocombo-search-page.html", refused, "robocombo-search-jumper-kablo.json")
    );
    const answer = await provider.search("jumper kablo", { limit: 10 });
    assert.equal(answer.offers.length, 4);
    assert.deepEqual(
      calls.map((call) => new URL(call.url).host),
      ["robocombo.com", "api.myikas.com", "robocombo.com", "api.myikas.com"]
    );
  });

  it("names each variant and gives it its own offer", async () => {
    const results = JSON.parse(file("robocombo-search-jumper-kablo.json"));
    const [set] = results.data.searchProducts.results;
    set.productVariantTypes = [
      {
        variantType: {
          id: "vt-length",
          name: "Uzunluk",
          values: [
            { id: "v10", name: "10 cm" },
            { id: "v20", name: "20 cm" },
          ],
        },
      },
    ];
    const [first] = set.variants;
    set.variants = [
      { ...first, variantValues: [{ variantTypeId: "vt-length", variantValueId: "v10" }] },
      { ...first, id: "second", sku: "1801010017", variantValues: [{ variantTypeId: "vt-length", variantValueId: "v20" }] },
      { ...first, id: "gone", isActive: false },
    ];
    results.data.searchProducts.results = [set];
    const { provider } = shopWith(robocomboProvider, shopSite("robocombo-search-page.html", { status: 200, body: results }));
    const answer = await provider.search("jumper", { limit: 10 });
    assert.deepEqual(
      answer.offers.map((offer) => [offer.sku, offer.description, offer.extra.variant]),
      [
        ["1801010016", "Jumper Seti - 240 ADET - 10 cm", "10 cm"],
        ["1801010017", "Jumper Seti - 240 ADET - 20 cm", "20 cm"],
      ]
    );
  });

  it("warns when a product has no price at the storefront's price list, keeping the rest", async () => {
    const results = JSON.parse(file("samm-search-raspberry-pi-5.json"));
    results.data.searchProducts.results[0].variants[0].prices.pop();
    const { provider } = shopWith(sammProvider, shopSite("samm-search-page.html", { status: 200, body: results }));
    const answer = await provider.search("raspberry pi 5", { limit: 10 });
    assert.equal(answer.offers.length, 4);
    assert.equal(answer.warnings[0]!.subject, "search result price");
    assert.equal(answer.warnings[0]!.skipped, 1);
  });

  it("calls a query the API no longer accepts a format change", async () => {
    const rejected = {
      status: 400,
      body: {
        errors: [{ message: 'Cannot query field "stocks" on type "ProductVariant".', extensions: { code: "GRAPHQL_VALIDATION_FAILED" } }],
      },
    };
    const { provider } = shopWith(sammProvider, shopSite("samm-search-page.html", rejected));
    await assert.rejects(
      provider.search("raspberry pi", { limit: 5 }),
      (error: { code?: string; subject?: string; issues?: string[] }) =>
        error.code === "provider_schema_changed" && error.subject === "search response" && /stocks/.test(error.issues![0]!)
    );
  });

  it("skips a product whose fields changed type and warns", async () => {
    const results = JSON.parse(file("samm-search-raspberry-pi-5.json"));
    results.data.searchProducts.results[2].variants[0].prices[1].sellPrice = "962,71";
    const { provider } = shopWith(sammProvider, shopSite("samm-search-page.html", { status: 200, body: results }));
    const answer = await provider.search("raspberry pi 5", { limit: 10 });
    assert.equal(answer.offers.length, 4);
    assert.equal(answer.warnings[0]!.subject, "search result product");
    assert.deepEqual(answer.warnings[0]!.issues, ["[].variants.0.prices.1.sellPrice: Invalid input: expected number, received string"]);
  });

  it("calls a shop page without the storefront settings a format change", async () => {
    const { impl } = fakeFetch(() => new Response("<html><body>moved</body></html>"));
    const provider = sammProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW });
    await assert.rejects(
      provider.search("raspberry pi", { limit: 5 }),
      (error: { subject?: string }) => error.subject === "storefront page"
    );
  });

  it("reads the settings again after they expire", async () => {
    const { provider, calls } = shopWith(
      robocomboProvider,
      shopSite("robocombo-search-page.html", "robocombo-search-jumper-kablo.json", "robocombo-search-jumper-kablo.json")
    );
    await provider.search("jumper", { limit: 1 });
    clock += 13 * 60 * 60 * 1000;
    await provider.search("jumper", { limit: 1 });
    assert.equal(calls.filter((call) => call.url.startsWith("https://robocombo.com/")).length, 2);
  });
});
