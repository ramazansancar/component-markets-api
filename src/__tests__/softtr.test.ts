import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "../core/http.js";
import { jetsolarProvider } from "../providers/jetsolar/index.js";
import { OfferSchema } from "../providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-09T10:00:00.000Z");
const page = () => readFileSync(new URL("./fixtures/softtr/jetsolar-search-mppt.html", import.meta.url), "utf8");

const shopWith = (html: string) => {
  const { impl, calls } = fakeFetch(() => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
  return { provider: jetsolarProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }), calls };
};

describe("softtr platform", () => {
  it("reads Jet Solar's cards: full names, English-format prices with VAT, a product sold by quote", async () => {
    const { provider, calls } = shopWith(page());
    const answer = await provider.search("mppt", { limit: 10 });

    assert.equal(calls[0]!.url, "https://www.jetsolar.com.tr/index.php?pagename=search&q=mppt");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const inverter = answer.offers.find((offer) => offer.extra.productId === "33201")!;
    assert.equal(inverter.description, "Max 4.2 Kw Mppt Akıllı İnverter");
    assert.equal(inverter.url, "https://www.jetsolar.com.tr/max-42-kw-mppt-akilli-inverter-vm-ii-premium--42k");
    assert.deepEqual(inverter.priceBreaks, [
      { quantity: 1, unitPrice: 18500, unitPriceExVat: 15416.666667, unitPriceIncVat: 18500, currency: "TRY" },
    ]);
    assert.equal(inverter.extra.badge, "Aynı Gün Kargo");

    const victron = answer.offers.find((offer) => offer.description?.includes("SCC115085411"))!;
    assert.equal(victron.priceBreaks[0]!.unitPrice, 27849, "the alt text has the full name, the title is cut");

    const quoted = answer.offers.find((offer) => offer.extra.priceOnRequest === true)!;
    assert.deepEqual(quoted.priceBreaks, []);
    assert.equal(answer.offers.at(-1), quoted);
  });

  it("finds nothing on a page of the platform without cards", async () => {
    const { provider } = shopWith('<a href="index.php?pagename=search">Arama</a>');
    assert.deepEqual(await provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
  });

  it("calls a page that is not the platform's a format change", async () => {
    const { provider } = shopWith("<html><body>yeni</body></html>");
    await assert.rejects(provider.search("mppt", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });

  it("warns about a price it cannot read", async () => {
    const { provider } = shopWith(page().replace("18,500.00&nbsp;TL", "18.500,00 USD"));
    const answer = await provider.search("mppt", { limit: 10 });
    assert.equal(answer.offers.length, 2);
    assert.equal(answer.warnings[0]!.subject, "search result card");
  });

  it("names the platform", () => {
    assert.equal(jetsolarProvider.meta.platform, "softtr");
  });
});
