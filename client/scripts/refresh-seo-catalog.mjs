import fs from "node:fs/promises";

const origin = process.env.AWARD_ARTS_API_ORIGIN || "https://award-arts-api.onrender.com";
const read = async path => {
  const response = await fetch(`${origin}/api/v1${path}`, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Public API returned ${response.status}`);
  const payload = await response.json();
  if (!Array.isArray(payload.data) || !payload.data.length) throw new Error("Empty or invalid response: snapshot was not changed");
  return payload.data;
};
const [items, groups] = await Promise.all([read("/products?limit=1000"), read("/categories")]);
const fields = ["id", "sku", "name", "category", "price", "tag", "description", "image", "images", "material", "size", "delivery", "useCase", "minOrder", "isActive", "updatedAt"];
const products = items.filter(item => item.isActive !== false).map(item => Object.fromEntries(fields.filter(key => item[key] !== undefined).map(key => [key, item[key]])));
if (!products.every(item => item.id && item.name && item.image && item.category) || new Set(products.map(item => item.id)).size !== products.length) throw new Error("Incomplete or duplicate products: snapshot was not changed");
const categories = groups.filter(item => item.isActive !== false).map(item => ({ slug: item.slug || item.id, name: item.name, ...(item.description ? { description: item.description } : {}) }));
await fs.writeFile(new URL("../src/data/catalogSnapshot.json", import.meta.url), JSON.stringify({ products, categories }));
console.log(`Refreshed published public catalogue: ${products.length} products, ${categories.length} categories.`);
