import assert from "node:assert/strict";
import test from "node:test";
import verified from "../../../shared/catalog/productNames.json" with { type: "json" };
import { withProductName } from "../../src/utils/productNames.js";

const original = { id: "acrylic-awards-ap-9502", name: "AP-9502", sku: "LA-INTERNAL-123", category: "acrylic-awards", image: "https://example.test/catalog/ap-9502.jpg", description: "AP-9502 is available for customized awards and recognition requirements. Contact Award Arts for details." };

test("uses the exact Delta common name while retaining the model and internal identifiers", () => {
  const named = withProductName(original);
  assert.equal(named.name, "Leadership Acrylic Award");
  assert.equal(named.modelCode, "AP-9502");
  assert.equal(named.id, original.id);
  assert.equal(named.sku, original.sku);
  assert.equal(named.image, original.image);
  assert.equal(named.category, original.category);
  assert.match(named.description, /^Leadership Acrylic Award is available/);
  assert.equal(original.name, "AP-9502");
});

test("all 625 audited products resolve without dropping their model codes", () => {
  assert.equal(Object.keys(verified).length, 625);
  for (const [id, item] of Object.entries(verified)) {
    const named = withProductName({ id, name: item.modelCode, category: item.category, image: `https://example.test/${encodeURIComponent(item.modelCode)}.jpg` });
    assert.equal(named.name, item.name, id);
    assert.equal(named.modelCode, item.modelCode, id);
  }
});

test("does not guess a name when the product identity, category or image differs", () => {
  for (const changed of [{ ...original, id: "unknown-product" }, { ...original, category: "mc-models" }, { ...original, image: "https://example.test/ap-9503.jpg" }]) assert.strictEqual(withProductName(changed), changed);
  assert.equal(withProductName(null), null);
});

test("preserves custom admin names, descriptions and already enriched products", () => {
  const custom = { ...original, name: "Our custom leadership award", description: "A hand-written product description." };
  assert.equal(withProductName(custom).name, custom.name);
  assert.equal(withProductName(custom).description, custom.description);
  const named = withProductName(original);
  assert.deepEqual(withProductName(named), named);
});

test("handles spaced model codes and the historically verified replacement photo", () => {
  const lion = verified["bases-and-accessories-lion-01"];
  assert.equal(withProductName({ id: "bases-and-accessories-lion-01", name: "LION  01", category: "bases-and-accessories", image: "https://example.test/lion-01.jpg" }).name, lion.name);
  assert.equal(withProductName({ id: "bases-and-accessories-single-base-02", name: "SINGLE BASE 02", category: "bases-and-accessories", image: "https://example.test/single-base-02.jpg" }).name, "Plastic Trophy Base");
});
