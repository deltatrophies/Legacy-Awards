import assert from "node:assert/strict";
import test from "node:test";
import snapshot from "../../src/data/catalogSnapshot.json" with { type: "json" };
import { withProductName } from "../../../shared/catalog/productNames.js";
import { withProductSearchTerms } from "../../../shared/seo/seo.js";
import { BUSINESS_ADDRESS, BUSINESS_MAP_URL } from "../../src/config/business.js";
import { createGuide } from "../../src/lib/assistant/conversation.js";
import { productEnquiryHref } from "../../src/utils/productEnquiry.js";

const guide = createGuide(snapshot.products.map(p => withProductSearchTerms(withProductName(p))), snapshot.categories);
const currentId = "acrylic-awards-ap-9502";

test("guided shopping remembers the occasion and keeps separate quantities per item", () => {
  const school = guide.reply("school ka function hai");
  assert.ok(school.options.includes("Sports day"));
  const day = guide.reply("Sports day", school.context);
  const pair = guide.reply("30 trophies aur 100 medals", day.context);
  assert.equal(pair.context.occasion, "sports day");
  assert.equal(pair.ids.length, 2);
  assert.equal(guide.reply("first", pair.context).quantity, 30);
  assert.equal(guide.reply("second", pair.context).quantity, 100);
  assert.equal(guide.reply("compare first and second", pair.context).compare, true);
  assert.equal(guide.reply("AP-9502", pair.context).quantity, undefined);
});

test("typos, explicit comparisons and unanswered questions are distinct", () => {
  for (const query of ["trofi", "trophey", "medel"]) assert.ok(guide.reply(query).ids.length);
  assert.deepEqual(guide.reply("compare AP-9502 vs PC-117").ids, [currentId, "pc-models-pc-117"]);
  assert.equal(guide.reply("tell me a joke").unanswered, true);
  assert.ok(!guide.reply("price of AP-9502").unanswered);
});

test("casual greetings lead to the catalogue without swallowing specific requests", () => {
  for (const input of ["hie", "Hiii 👋", "hey there!", "hlo bhai", "नमस्ते", "how are you?"]) {
    const response = guide.reply(input);
    assert.ok(response.browse, input);
    assert.ok(guide.reply(response.browse, response.context).categories.length);
  }
  assert.deepEqual(guide.reply("Hi, price of AP-9502?").ids, [currentId]);
  assert.ok(guide.reply("hi, show cricket trophies").ids.length);
});

test("browsing questions list real collections and selections stay in the chosen category", () => {
  for (const input of ["which categories do you have", "hello, what do you sell?", "what products are available?", "types of trophies", "how many categories?", "show me your catalogue", "aapke paas kya kya hai", "kaun kaun si category hai", "आपके पास क्या क्या है?", "कितनी कैटेगरी हैं?"]) {
    const response = guide.reply(input);
    assert.equal(response.categories?.length, snapshot.categories.length, input);
    assert.ok(response.message.includes(String(guide.byId.size)), input);
  }
  const menu = guide.reply("categories");
  for (const [i, item] of menu.categories.entries()) {
    const group = [...guide.byId.values()].filter(p => p.category === item.slug);
    assert.equal(item.count, group.length);
    const first = guide.reply(item.name, menu.context);
    const number = guide.reply(String(i + 1), menu.context);
    assert.deepEqual(first.ids, number.ids);
    assert.equal(number.quantity, undefined);
    const next = guide.reply("Show more", first.context);
    const combined = [...first.ids, ...next.ids];
    assert.equal(new Set(combined).size, Math.min(6, item.count));
    assert.ok(combined.every(id => guide.byId.get(id).category === item.slug), item.name);
  }
});

test("every published model, including multi-word accessories, resolves through the full chat", () => {
  for (const product of guide.byId.values()) {
    const reply = guide.reply("price of " + product.modelCode + " for 50 pieces");
    assert.deepEqual(reply.ids, [product.id], product.modelCode);
    assert.equal(reply.quantity, 50);
  }
});

test("a follow-up can refine the medal finish without losing the event or quantity", () => {
  const request = guide.reply("I need 30 medals for school");
  const silver = guide.reply("silver wale", request.context);
  assert.equal(silver.quantity, 30);
  assert.equal(silver.ids.length, 1);
  assert.equal(guide.byId.get(silver.ids[0]).name, "Silver Medal");
  const gold = guide.reply("gold wale", silver.context);
  assert.ok(gold.ids.length && !gold.ids.includes(silver.ids[0]));
  const more = guide.reply("40 kar do", gold.context);
  assert.equal(more.quantity, 40);
  assert.deepEqual(more.ids, gold.ids);
});

test("multi-turn shopping carries the right model and quantity, never the chat, to the enquiry form", () => {
  const first = guide.reply("school annual day ke liye 50 medals");
  assert.equal(first.quantity, 50);
  assert.equal(first.ids.length, 3);
  assert.equal(first.context.lang, 1);
  const next = guide.reply("aur dikhao", first.context);
  assert.ok(next.ids.length && next.ids.every(id => !first.ids.includes(id)));
  assert.equal(next.quantity, 50);
  const second = guide.reply("second wala", next.context);
  assert.deepEqual(second.ids, [next.ids[1]]);
  const price = guide.reply("iska price kya hai?", second.context);
  assert.deepEqual(price.ids, second.ids);
  assert.doesNotMatch(price.message, /₹|\d/);
  const revised = guide.reply("75 pcs", price.context);
  const url = new URL(productEnquiryHref(guide.byId.get(revised.ids[0]), revised.quantity), "https://www.awardarts.in");
  assert.equal(url.pathname, "/contact");
  assert.equal(url.hash, "#enquiry-form");
  assert.equal(url.searchParams.get("quantity"), "75");
  assert.equal(url.searchParams.get("productId"), next.ids[1]);
  assert.match(url.searchParams.get("product"), /Medal/);
  assert.deepEqual([...url.searchParams.keys()], ["product", "quantity", "productId"]);
  assert.equal(guide.reply("AP-9502", revised.context).quantity, undefined);
});

test("product context works on detail pages and never replaces an unknown model", () => {
  for (const question of ["Get a quote for this award", "Can you engrave our logo?", "How long does delivery take?", "What is the price?"]) {
    assert.deepEqual(guide.reply(question, {}, { currentId }).ids, [currentId]);
  }
  assert.deepEqual(guide.reply("Price of AP-99999", {}, { currentId }).ids, []);
  assert.deepEqual(guide.reply("PC 309 price", {}, { currentId }).ids, ["pc-models-pc-309"]);
  const old = guide.reply("AP-9502");
  assert.deepEqual(createGuide([]).reply("price?", old.context).ids, []);
});

test("quantities are distinct from prices, models and contact information", () => {
  for (const question of ["AP-9502", "PC 309", "under 1200 trophies", "trophies ₹500", "trophies 9876543210", "trophies on 25 Dec"]) {
    assert.equal(guide.reply(question).quantity, undefined, question);
  }
  const order = guide.reply("Price of AP-9502 for 50 pieces");
  assert.equal(order.quantity, 50);
  assert.deepEqual(order.ids, [currentId]);
  const hindi = guide.reply("मुझे क्रिकेट टूर्नामेंट के लिए २५ ट्रॉफी चाहिए");
  assert.equal(hindi.quantity, 25);
  assert.equal(hindi.context.lang, 2);
  assert.deepEqual(guide.reply("दूसरा", hindi.context).ids, [hindi.ids[1]]);
});

test("answers are grounded in linked public information, even when catalogue loading failed", () => {
  const offline = createGuide();
  const location = offline.reply("Where are you located?");
  assert.ok(location.message.includes(BUSINESS_ADDRESS));
  assert.equal(location.link[0], BUSINESS_MAP_URL);
  assert.match(offline.reply("delivery kitne din mein?").message, /5–10/);
  assert.equal(offline.reply("shipping").link[0], "/shipping");
  assert.match(offline.reply("return policy").message, /7 days/);
  assert.equal(offline.reply("order status").link[0], "/account/enquiries");
  assert.equal(offline.reply("can I add a logo").link[0], "/custom");
  assert.equal(offline.reply("cricket trophies").link[0], "/contact");
  assert.deepEqual(guide.reply("tell me a joke").ids, []);
  assert.deepEqual(guide.reply("How long does delivery take?").ids, []);
});
