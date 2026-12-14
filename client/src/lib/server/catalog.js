import { cache } from "react";
import snapshot from "../../data/catalogSnapshot.json";
import { withProductName } from "../../../../shared/catalog/productNames.js";
import { withProductSearchTerms } from "../../../../shared/seo/seo.js";

const publicProduct = product => withProductSearchTerms(withProductName(product));
const origin = () => process.env.AWARD_ARTS_API_ORIGIN || (process.env.NODE_ENV === "development" ? "http://127.0.0.1:5000" : "https://award-arts-api.onrender.com");
async function request(path) {
  const response = await fetch(`${origin()}/api/v1${path}`, { next: { revalidate: 300, tags: ["catalog"] }, signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error(`Catalogue request failed: ${response.status}`);
  const payload = await response.json();
  if (!Array.isArray(payload.data)) throw new Error("Invalid public catalogue response");
  return payload.data;
}

// A successful empty response is authoritative. The checked-in public catalogue
// only keeps existing pages available during an API outage or cold start.
export const getCatalog = cache(async () => {
  if (process.env.AWARD_ARTS_SSR_DATA_MODE === "client") return null;
  const [products, categories] = await Promise.allSettled([request("/products?limit=1000"), request("/categories")]);
  const items = products.status === "fulfilled" ? products.value : snapshot.products;
  const groups = categories.status === "fulfilled" ? categories.value : snapshot.categories;
  return { products: items.filter(product => product.isActive !== false).map(publicProduct), categories: groups.filter(category => category.isActive !== false), fallback: products.status !== "fulfilled" };
});

export async function findProduct(slug, catalog) {
  if (!catalog) return null;
  const existing = catalog.products.find(product => product.id === slug);
  if (existing) return existing;
  // A new product can exist before the five-minute list cache refreshes.
  // Confirm a cache miss against its public endpoint before returning 404.
  const response = await fetch(`${origin()}/api/v1/products/${encodeURIComponent(slug)}`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Catalogue temporarily unavailable; please retry");
  const payload = await response.json();
  if (!payload.data || payload.data.isActive === false) return null;
  return publicProduct(payload.data);
}
