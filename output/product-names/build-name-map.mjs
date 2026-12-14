import fs from "node:fs";
import crypto from "node:crypto";

const sourcePath = "D:/Website/deltatrophies/frontend/public/catalogue.json";
const backupPath = "D:/Website/deltatrophies/backend/.catalog-backups/catalog-2026-09-09T07-25-16-055Z.json";
const source = fs.readFileSync(sourcePath);
const delta = JSON.parse(source).products;
const awards = JSON.parse(fs.readFileSync("output/product-names/award-arts-before.json")).data;
const historical = JSON.parse(fs.readFileSync(backupPath)).products;
const normalize = value => String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const imageModel = value => normalize(decodeURIComponent(new URL(value).pathname.split("/").pop()).replace(/\.[^.]+$/, ""));
const categories = {
  "pc-models": ["plastic-cups"], "mc-models": ["metal-cups"], "mp-models": ["metal-plates-with-box"],
  "pf-models": ["plastic-fitted"], "wooden-awards": ["wooden-models"], "acrylic-awards": ["acrylic-models"],
  "ca-models": ["corporate-awards"], "wa-02-models": ["wooden-awards"], "la-aca-ra-f-models": ["la-aca-ra-f-models"],
  frames: ["la-aca-ra-f-models"], "fc-models": ["fibre-cups"], "ic-models": ["ic-models"],
  "bases-and-accessories": ["trophy-bases", "medals", "trophy-accessories"],
};
const byModel = new Map();
for (const product of delta) {
  const key = normalize(product.sku);
  if (byModel.has(key)) throw new Error(`Ambiguous Delta model: ${product.sku}`);
  byModel.set(key, product);
}
const map = {}, audit = [];
for (const product of awards) {
  const match = byModel.get(normalize(product.name));
  if (!match || !match.name || normalize(match.name) === normalize(match.sku)) throw new Error(`No verified common name: ${product.id}`);
  if (!categories[product.category]?.includes(match.category_slug)) throw new Error(`Category mismatch: ${product.id}`);
  const imageMatches = imageModel(product.image) === imageModel(match.images[0]);
  // Delta replaced this photo under the same product ID. Its earlier export
  // connects that exact SKU and ID to the image still used by Award Arts.
  const oldImage = !imageMatches && historical.find(item => item._id === match.id && normalize(item.sku) === normalize(product.name) && item.images?.some(image => imageModel(image.url) === imageModel(product.image)));
  if (!imageMatches && !oldImage) throw new Error(`Image mismatch: ${product.id}`);
  if (imageModel(product.image) !== normalize(product.name)) throw new Error(`Award Arts model/image mismatch: ${product.id}`);
  map[product.id] = { name: match.name.trim(), modelCode: product.name.trim().replace(/\s+/g, " "), category: product.category };
  audit.push({ awardsId: product.id, modelCode: product.name, commonName: match.name, deltaId: match.id, deltaSku: match.sku, awardsCategory: product.category, deltaCategory: match.category_slug, awardsImage: product.image, deltaImage: match.images[0], verifiedBy: imageMatches ? "exact normalized model code + category + image filename" : "exact normalized model code + category + same Delta product ID and historical image", ...(oldImage ? { historicalImage: oldImage.images[0].url } : {}) });
}
fs.writeFileSync("shared/catalog/productNames.json", JSON.stringify(map, null, 2) + "\n");
fs.writeFileSync("output/product-names/verified-matches.json", JSON.stringify({ sourcePath, sourceSha256: crypto.createHash("sha256").update(source).digest("hex"), sourceGeneratedAt: JSON.parse(source).generated_at, checkedProducts: awards.length, matchedProducts: audit.length, ambiguous: 0, unmatched: 0, products: audit }, null, 2) + "\n");
console.log(`Verified ${audit.length} names using model code, category and image provenance.`);
