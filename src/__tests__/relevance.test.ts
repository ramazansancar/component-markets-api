import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isUnmatchedAnswer, mentionsQuery, queryKeywords } from "@/core/relevance.js";
import { createService } from "@/service/service.js";
import { compactSearch } from "@/service/compact.js";
import { configFor, fakeModule, metaFor, offerFor } from "./helpers.js";

const named = (description: string, url = "https://shop.test/p") => offerFor("shop", { description, url });

describe("relevance", () => {
  it("keeps the words that name something, without numbers with a unit", () => {
    assert.deepEqual(queryKeywords("Raspberry Pi 5 8GB"), ["raspber", "pi"]);
    assert.deepEqual(queryKeywords("18650 pil"), ["18650", "pil"]);
    assert.deepEqual(queryKeywords("güneş paneli 100w"), ["gunes", "pane"]);
    assert.deepEqual(queryKeywords("5 8gb"), []);
  });

  it("matches Turkish endings, part numbers inside longer ones, and short words only whole", () => {
    assert.ok(mentionsQuery(queryKeywords("mesafe sensörü"), named("HC-SR04 Ultrasonik Sensör Ölçüm Modülü")));
    assert.ok(mentionsQuery(queryKeywords("lm358"), named("LM358N DIP-8")));
    assert.ok(mentionsQuery(queryKeywords("raspberry pi 5"), named("Pi 5 Kasa")));
    assert.ok(!mentionsQuery(queryKeywords("pi"), named("Şarjlı Pil 18650")));
  });

  it("reads the part number from the address when the name does not carry it", () => {
    const amplifier = named(
      "General Purpose Amplifier 2 Circuit 8-SOIC",
      "https://www.e-komponent.com/general-purpose-amplifier-lm358n-nopb"
    );
    assert.ok(mentionsQuery(queryKeywords("lm358"), amplifier));
  });

  it("calls an answer unmatched only when not one offer mentions the query", () => {
    const keywords = queryKeywords("raspberry pi 5");
    assert.ok(isUnmatchedAnswer(keywords, [named("100 gr 0.75 mm 60/40 Lehim Teli"), named("Solar Kablo 6mm")]));
    assert.ok(!isUnmatchedAnswer(keywords, [named("Solar Kablo 6mm"), named("Raspberry Pi 5 8GB")]));
    assert.ok(!isUnmatchedAnswer(keywords, []));
    assert.ok(!isUnmatchedAnswer(queryKeywords("8gb"), [named("Solar Kablo 6mm")]), "nothing to judge by");
  });

  it("leaves out a shop's unrelated answer, counts it, and keeps it on request", async () => {
    const solder = fakeModule(metaFor("solder"), () => ({
      offers: [offerFor("solder", { description: "Lehim Teli 0.75 mm", url: "https://solder.test/lehim" })],
      warnings: [],
    }));
    const boards = fakeModule(metaFor("boards"), () => ({
      offers: [
        offerFor("boards", { description: "Raspberry Pi 5 8GB", url: "https://boards.test/pi5" }),
        offerFor("boards", { description: "Soğutucu Fan", url: "https://boards.test/fan" }),
      ],
      warnings: [],
    }));
    const service = createService(configFor(), { providers: [solder, boards] });

    const result = await service.search({ query: "raspberry pi 5", limit: 5 });
    const [left, kept] = result.results;
    assert.ok(left?.ok && kept?.ok);
    assert.deepEqual(left.offers, []);
    assert.equal(left.unmatchedHidden, 1);
    assert.equal(kept.offers.length, 2, "a shop where one offer matches is kept whole");
    assert.equal(kept.unmatchedHidden, undefined);
    assert.equal(result.keepUnmatched, false);

    const compact = compactSearch(result);
    assert.deepEqual(compact.unmatched, ["solder"]);
    assert.ok(!compact.noOffers.includes("solder"));

    const everything = await service.search({ query: "raspberry pi 5", limit: 5, keepUnmatched: true });
    assert.equal(everything.keepUnmatched, true);
    const [solderAgain] = everything.results;
    assert.ok(solderAgain?.ok);
    assert.equal(solderAgain.offers.length, 1);
  });
});
