import assert from "node:assert/strict";
import test from "node:test";
import snapshot from "../../src/data/catalogSnapshot.json" with { type: "json" };
import { withProductName } from "../../../shared/catalog/productNames.js";
import { withProductSearchTerms } from "../../../shared/seo/seo.js";
import { trainRecommendations } from "../../src/lib/assistant/recommend.js";

const products = snapshot.products.map(item => withProductSearchTerms(withProductName(item)));
const recommend = trainRecommendations(products, snapshot.categories);

test("recognises exact model codes in conversation, without turning order quantities into models", () => {
  for (const product of products) {
    const result = recommend(`price of ${product.modelCode.toLowerCase().replace("-", " ")} for 50 pieces`);
    assert.equal(result.length, 1, product.modelCode);
    assert.equal(result[0], product);
  }
  assert.equal(recommend("price of MEDAL 02 for 50 pieces")[0].name, "Annual Day Medal");
  assert.equal(recommend("Need 50 pieces of plastic medal 01")[0].modelCode, "PLASTIC MEDAL 01");
  assert.equal(recommend("Compare MEDAL 01 and MEDAL 02").length, 2);
  assert.ok(recommend("cricket 10 trophies").every(p => p.category !== "bases-and-accessories"));
  assert.equal(recommend("cricket 10 trophies").length, 3);
  assert.equal(recommend("MEDAL 10 pieces").length, 3);
  assert.equal(recommend("50 medals").length, 3);
  assert.equal(recommend("Award Arts AP-9502, 50 pieces")[0].name, "Leadership Acrylic Award");
  assert.equal(recommend("Delta Trophies PC 309")[0].modelCode, "PC-309");
  assert.deepEqual(recommend("AP-99999 acrylic award"), []);
  assert.deepEqual(recommend("price of MEDAL 99 for 50 pieces"), []);
  assert.deepEqual(recommend("Give me ZZ-500 cricket trophies"), []);
});

test("paging through the same request never leaks into other sports or repeats exhausted matches", () => {
  const query = "mujhe cricket tournament ke liye 25 trophies chahiye";
  const seen = new Set();
  for (;;) {
    const page = recommend(query, { excludeIds: [...seen] });
    if (!page.length) break;
    for (const product of page) {
      assert.match(product.name, /cricket/i);
      assert.ok(!seen.has(product.id));
      seen.add(product.id);
    }
  }
  assert.ok(seen.size > 3);
  assert.deepEqual(recommend("show more", { excludeIds: [...seen] }), []);
});

test("Hindi, Hinglish and misspellings select complete cricket awards instead of topper parts", () => {
  for (const query of ["mujhe cricket tournament ke liye 25 trophies chahiye", "मुझे क्रिकेट टूर्नामेंट के लिए २५ ट्रॉफी चाहिए", "crickte trophys"]) {
    const result = recommend(query);
    assert.equal(result.length, 3, query);
    assert.ok(result.every(p => /cricket/i.test(p.name) && p.category !== "bases-and-accessories"));
  }
});

test("finds real medals within accessories and honours explicit finishes", () => {
  const medals = recommend("school annual day ke liye 50 medals");
  assert.match(medals[0].name, /annual day/i);
  assert.ok(medals.every(p => /medal/i.test(p.name)));
  assert.match(recommend("स्कूल के लिए गोल्ड मेडल")[0].name, /gold.*medal/i);
  assert.deepEqual(recommend("silver medals").map(p => p.name), ["Silver Medal"]);
  assert.deepEqual(recommend("brass medal"), []);
});

test("matches catalogue categories, names and branded discovery", () => {
  assert.equal(recommend("corporate awards")[0].category, "ca-models");
  assert.match(recommend("best employee")[0].name, /best employee/i);
  assert.equal(recommend("Best Employee Trophy")[0].name, "Best Employee Trophy");
  assert.equal(recommend("metal cups").filter(p => p.category === "mc-models").length, 3);
  for (const brand of ["Award Arts", "Delta Trophies"]) {
    const result = recommend(brand);
    assert.equal(result.length, 3);
    assert.ok(result.every(p => products.includes(p) && p.category !== "bases-and-accessories"));
  }
});

test("respects exclusions and unavailable items without guessing answers to unrelated questions", () => {
  const first = recommend("cricket", { limit: 2 });
  assert.equal(first.length, 2);
  const next = recommend("cricket", { excludeIds: first.map(p => p.id), limit: 2 });
  assert.equal(next.length, 2);
  assert.ok(next.every(p => !first.includes(p)));
  assert.deepEqual(recommend("AP-9502", { excludeIds: ["acrylic-awards-ap-9502"] }), []);
  for (const query of ["", "price kya hai?", "weather in Delhi", "tell me a joke"]) assert.deepEqual(recommend(query), []);
  const unavailable = trainRecommendations([{ ...first[0], isActive: false }, first[1]], [{ slug: first[1].category, isActive: false }]);
  assert.deepEqual(unavailable("cricket"), []);
});
