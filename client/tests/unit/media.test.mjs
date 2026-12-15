import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { createHash } from "node:crypto";
import assets from "../../../shared/media/cloudinaryAssets.json" with { type: "json" };
import lossless from "../../../shared/media/losslessAssets.json" with { type: "json" };
import { cdnAsset } from "../../../shared/media/assets.js";
import { optimizedImage, squareThumbnail, responsiveImageProps } from "../../src/utils/cloudinaryImage.js";

test("all 94 uploaded originals retain their exact local bytes and original CDN delivery", () => {
  assert.equal(Object.keys(assets).length, 94);
  for (const [local, asset] of Object.entries(assets)) {
    const bytes = fs.readFileSync(new URL(`../../public${local}`, import.meta.url));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), asset.sha256, local);
    assert.equal(bytes.length, asset.bytes, local);
    assert.equal(asset.verified, true);
    assert.match(asset.url, /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/v\d+\//);
  }
});

test("product rendering never inserts lossy quality compression or resizing", () => {
  const original = "https://res.cloudinary.com/negr8ym5/image/upload/v123/catalog/ap-9502.jpg";
  assert.equal(optimizedImage(original, 180), original);
  assert.equal(squareThumbnail(original, 112), original);
  assert.deepEqual(responsiveImageProps(original), { src: original });
  assert.equal(optimizedImage("/brand/award-arts-logo.png"), cdnAsset("/brand/award-arts-logo.png"));
});

test("smaller delivery copies have verified browser-identical pixels at full resolution", () => {
  assert.equal(Object.keys(lossless).length, 719);
  for (const [original, item] of Object.entries(lossless)) {
    assert.equal(item.algorithm, "browser-pixels-v1", original);
    assert.equal(item.verified, true, original);
    assert.equal(cdnAsset(original), item.url, original);
    if (item.unchanged) { assert.equal(item.url, original); continue; }
    assert.equal(item.pixelIdentical, true, original);
    assert.ok(item.width > 0 && item.height > 0);
    assert.match(item.hash, /^[a-f0-9]{64}$/);
    assert.ok(item.bytes < item.originalBytes);
  }
});

test("public catalogue snapshot contains direct product images without Render proxy URLs", () => {
  const catalog = JSON.parse(fs.readFileSync(new URL("../../public/catalog/public.json", import.meta.url)));
  assert.equal(catalog.products.length, 625);
  for (const product of catalog.products) assert.equal(new URL(product.image).hostname, "res.cloudinary.com");
});

test("a sleeping live API cannot delay the static catalogue; successful live updates still propagate", async () => {
  const previous = globalThis.fetch;
  const { readPublicCatalog, refreshPublicCatalog, onPublicCatalogChanged } = await import("../../src/services/publicCatalog.js");
  const snapshot = { products: [{ id: "ready" }], categories: [{ slug: "awards" }] };
  globalThis.fetch = async () => ({ ok: true, json: async () => snapshot });
  try {
    assert.deepEqual(await readPublicCatalog(), snapshot);
    let release, updates = 0;
    onPublicCatalogChanged(() => updates++);
    const live = refreshPublicCatalog(() => new Promise(resolve => { release = resolve; }), { force: true });
    assert.deepEqual(await readPublicCatalog(), snapshot);
    release({ products: [], categories: [] });
    await live;
    assert.deepEqual(await readPublicCatalog(), { products: [], categories: [] });
    assert.equal(updates, 1);
  } finally { globalThis.fetch = previous; }
});
