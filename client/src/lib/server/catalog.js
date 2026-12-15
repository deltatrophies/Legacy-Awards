import { cache } from "react";
import snapshot from "../../data/catalogSnapshot.json";
import { withProductName } from "../../../../shared/catalog/productNames.js";
import { withProductSearchTerms } from "../../../../shared/seo/seo.js";
import { withCdnImages } from "../../../../shared/media/assets.js";

const publicProduct = product => withCdnImages(withProductSearchTerms(withProductName(product)));
const origin = () => process.env.AWARD_ARTS_API_ORIGIN || (process.env.NODE_ENV === "development" ? "http://127.0.0.1:5000" : "https://award-arts-api.onrender.com");
// Existing product photographs and SEO render immediately from the published
// public catalogue. Render is never contacted on this critical rendering path.
// Browser-side live refreshes can update this data without blocking images.
export const getCatalog = cache(async () => {
  if (process.env.AWARD_ARTS_SSR_DATA_MODE === "client") return null;
  return { products: snapshot.products.filter(product => product.isActive !== false).map(publicProduct), categories: snapshot.categories.filter(category => category.isActive !== false), fallback: false, published: true };
});

// Only unpublished category/page misses consult Render. Existing public pages
// always use the published catalogue without waiting for a sleeping API.
export const getLiveCatalog = cache(async () => {
  const paths = ["products?limit=1000", "categories"];
  const [products, categories] = await Promise.all(paths.map(async path => {
    const response = await fetch(`${origin()}/api/v1/${path}`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error("Catalogue temporarily unavailable; please retry");
    const payload = await response.json();
    if (!Array.isArray(payload.data)) throw new Error("Invalid public catalogue");
    return payload.data.filter(item => item.isActive !== false);
  }));
  return { products: products.map(publicProduct), categories, fallback: false };
});

export async function findProduct(slug, catalog) {
  if (!catalog) return null;
  const existing = catalog.products.find(product => product.id === slug);
  if (existing) return existing;
  // A new product can exist before the next published catalogue deployment.
  // Confirm a cache miss against its public endpoint before returning 404.
  const response = await fetch(`${origin()}/api/v1/products/${encodeURIComponent(slug)}`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Catalogue temporarily unavailable; please retry");
  const payload = await response.json();
  if (!payload.data || payload.data.isActive === false) return null;
  return publicProduct(payload.data);
}
