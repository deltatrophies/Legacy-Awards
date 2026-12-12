import assert from "node:assert/strict";
import test from "node:test";
import { orderFeaturedProducts } from "../../src/utils/featuredCatalog.js";
import { submittedProductIds } from "../../src/data/submittedProducts.js";

const product = (id, category, name = id) => ({ id, category, name });

test("All Products rotates categories even when accessories greatly outnumber awards", () => {
  const accessories = Array.from({ length: 118 }, (_, i) => product(`base-${i}`, "bases-and-accessories"));
  const cups = Array.from({ length: 10 }, (_, i) => product(`cup-${i}`, "pc-models"));
  const plaques = Array.from({ length: 8 }, (_, i) => product(`plaque-${i}`, "wooden-awards"));
  const results = orderFeaturedProducts([...accessories, ...cups, ...plaques]);
  assert.deepEqual(results.slice(0, 3).map((item) => item.category), ["pc-models", "wooden-awards", "bases-and-accessories"]);
  assert.equal(results.slice(0, 24).filter((item) => item.category === "bases-and-accessories").length, 8);
  assert.equal(results.length, 136);
  assert.equal(new Set(results.map((item) => item.id)).size, 136);
});

test("real selected products lead their collections, regardless of incoming order", () => {
  const input = [product("pc-models-pc-20", "pc-models", "PC-20"), product("base-01", "bases-and-accessories"), product("pc-models-pc-117", "pc-models", "PC-117"), product("bases-and-accessories-lion-01", "bases-and-accessories"), product("bases-and-accessories-medal-07", "bases-and-accessories")];
  const result = orderFeaturedProducts(input);
  assert.deepEqual(result.slice(0, 2).map((item) => item.id), ["pc-models-pc-117", "bases-and-accessories-lion-01"]);
  assert.equal(result[3].id, "bases-and-accessories-medal-07");
});

test("every collection fits into the first 24 products in the actual 13-category layout", () => {
  const categories = ["pc-models", "mc-models", "acrylic-awards", "ca-models", "wooden-awards", "wa-02-models", "bases-and-accessories", "mp-models", "pf-models", "la-aca-ra-f-models", "fc-models", "ic-models", "frames"];
  const input = categories.flatMap((category) => Array.from({ length: 8 }, (_, index) => product(`${category}-${index}`, category)));
  assert.equal(new Set(orderFeaturedProducts(input).slice(0, 24).map((item) => item.category)).size, 13);
});

test("ordering is deterministic, includes future collections and does not mutate the input", () => {
  const input = [product("b", "new-collection", "Piece 10"), product("a", "new-collection", "Piece 2"), product("c", "pc-models")];
  const original = input.slice();
  assert.deepEqual(orderFeaturedProducts(input).map((item) => item.id), ["c", "a", "b"]);
  assert.deepEqual(orderFeaturedProducts(input.slice().reverse()), orderFeaturedProducts(input));
  assert.deepEqual(input, original);
  assert.deepEqual(orderFeaturedProducts([]), []);
});

test("all 29 supplied models appear in the first two pages without losing collection variety", () => {
  const categories = ["pc-models", "mc-models", "acrylic-awards", "ca-models", "wooden-awards", "wa-02-models", "bases-and-accessories", "mp-models", "pf-models", "la-aca-ra-f-models", "fc-models", "ic-models", "frames"];
  const supplied = submittedProductIds.map((id) => product(id, categories.find((category) => id.startsWith(`${category}-`))));
  const others = categories.flatMap((category) => Array.from({ length: 10 }, (_, index) => product(`${category}-other-${index}`, category)));
  const input = [...others, ...supplied].reverse();
  const ordered = orderFeaturedProducts(input);
  assert.equal(new Set(ordered.slice(0, 24).map((item) => item.category)).size, 13);
  assert.equal(submittedProductIds.length, 29);
  for (const id of submittedProductIds) assert.ok(ordered.slice(0, 48).some((item) => item.id === id), id);
  assert.equal(ordered.length, input.length);
  assert.equal(new Set(ordered.map((item) => item.id)).size, input.length);
});
