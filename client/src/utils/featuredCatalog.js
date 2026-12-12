import { submittedProductIds } from "../data/submittedProducts.js";

// Start with complete awards and rotate through collections instead of letting
// alphabetically early accessories occupy the entire first catalogue page.
const collectionOrder = [
  "pc-models", "mc-models", "acrylic-awards", "ca-models",
  "wooden-awards", "wa-02-models", "bases-and-accessories",
  "mp-models", "pf-models", "la-aca-ra-f-models", "fc-models", "ic-models", "frames",
];

// Actual catalogue products, including the pieces used in the site's imagery.
const selectedProducts = [
  "pc-models-pc-117", "mc-models-mc-148", "acrylic-awards-ap-9502",
  "ca-models-ca-8204", "wooden-awards-w-6814", "wa-02-models-wa-02",
  "bases-and-accessories-lion-01", "bases-and-accessories-medal-07",
  "mp-models-mp-04", "pf-models-pf-90", "la-aca-ra-f-models-aca-204",
  "fc-models-fc-33", "ic-models-ic-02", "frames-f-05",
];
const productRank = new Map([...new Set([...submittedProductIds, ...selectedProducts])].map((id, index) => [id, index]));
const submitted = new Set(submittedProductIds);
const categoryRank = new Map(collectionOrder.map((id, index) => [id, index]));
const alphabetical = (a, b) => String(a.name || "").localeCompare(String(b.name || ""), "en", { numeric: true }) || String(a.id).localeCompare(String(b.id));

export function orderFeaturedProducts(products) {
  const groups = new Map();
  for (const product of products) {
    const category = product.category || "uncategorized";
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(product);
  }
  const categories = [...groups.keys()].sort((a, b) =>
    (categoryRank.get(a) ?? Infinity) - (categoryRank.get(b) ?? Infinity) || a.localeCompare(b));
  for (const bucket of groups.values()) bucket.sort((a, b) =>
    (productRank.get(a.id) ?? Infinity) - (productRank.get(b.id) ?? Infinity) || alphabetical(a, b));
  const ordered = [];
  const included = new Set();
  const append = (product) => {
    if (!product || included.has(product.id)) return;
    included.add(product.id);
    ordered.push(product);
  };
  // Keep every collection represented before showing the rest of the supplied
  // selection. This puts all 29 exact submitted models in the first two pages.
  for (const category of categories) append(groups.get(category)[0]);
  const spotlight = categories.map((category) => groups.get(category).filter((product) => submitted.has(product.id) && !included.has(product.id)));
  const spotlightRounds = Math.max(0, ...spotlight.map((bucket) => bucket.length));
  for (let index = 0; index < spotlightRounds; index += 1) {
    for (const bucket of spotlight) append(bucket[index]);
  }
  const rounds = Math.max(0, ...[...groups.values()].map((bucket) => bucket.length));
  for (let index = 0; index < rounds; index += 1) {
    for (const category of categories) {
      const product = groups.get(category)[index];
      append(product);
    }
  }
  return ordered;
}
