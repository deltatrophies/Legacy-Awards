import test from "node:test";
import assert from "node:assert/strict";
import { cdnAsset } from "../../../shared/media/assets.js";
import fs from "node:fs";
import { withProductName } from "../../../shared/catalog/productNames.js";
import { articleSeo, collectionSeo, productSearchTerms, productSeo, staticPageSeo, staticSeo } from "../../../shared/seo/seo.js";
import { journalArticles } from "../../src/data/journal.js";

const catalog = JSON.parse(fs.readFileSync(new URL("../../src/data/catalogSnapshot.json", import.meta.url)));

test("every verified product has unique canonical metadata and truthful product schema", () => {
  const titles = new Set(), paths = new Set();
  for (const raw of catalog.products) {
    const original = structuredClone(raw);
    const product = withProductName(raw);
    const seo = productSeo(product, catalog.categories);
    assert.ok(seo.title.includes(product.modelCode || product.sku));
    assert.ok(seo.description.includes(product.name));
    assert.ok(!titles.has(seo.title), seo.title);
    assert.ok(!paths.has(seo.path), seo.path);
    titles.add(seo.title); paths.add(seo.path);
    const schema = seo.schemas.find(item => item["@type"] === "Product");
    assert.equal(schema.name, product.name);
    assert.equal(schema.image[0], cdnAsset(product.image));
    assert.equal(schema.offers, undefined);
    assert.equal(schema.aggregateRating, undefined);
    assert.equal(schema.review, undefined);
    assert.ok(productSearchTerms(product).length >= 2);
    assert.deepEqual(raw, original);
  }
  assert.equal(paths.size, catalog.products.length);
});

test("collection pagination is self-canonical and offsets list positions", () => {
  const seo = collectionSeo({ category: "acrylic-awards", page: 2, products: catalog.products.slice(0, 3) });
  assert.equal(seo.path, "/products/category/acrylic-awards?page=2");
  assert.match(seo.title, /Page 2/);
  assert.equal(seo.schemas.at(-1).mainEntity.itemListElement[0].position, 25);
});

test("every static page and journal article has its own metadata and schema", () => {
  const paths = new Set();
  for (const path of Object.keys(staticSeo)) {
    const seo = staticPageSeo(path); assert.ok(seo.title && seo.description && seo.schemas.length);
    assert.equal(seo.path, path); paths.add(seo.path);
  }
  for (const article of journalArticles) {
    const seo = articleSeo(article); assert.ok(!paths.has(seo.path)); paths.add(seo.path);
    assert.equal(seo.schemas.at(-1).headline, article.title);
    assert.equal(seo.schemas.at(-1).datePublished, undefined);
  }
  assert.equal(staticPageSeo("/missing"), null);
});
