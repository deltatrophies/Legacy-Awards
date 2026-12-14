import { getCatalog } from "@/lib/server/catalog";
import { journalArticles } from "@/data/journal";
import { absoluteUrl, staticSeo } from "../../../shared/seo/seo.js";

export const revalidate = 300;

export default async function sitemap() {
  const catalog = await getCatalog();
  const categories = catalog?.categories || [];
  const products = catalog?.products || [];
  return [
    ...[...Object.keys(staticSeo), "/products"].map(path => ({ url: absoluteUrl(path) })),
    ...categories.map(category => ({ url: absoluteUrl(`/products/category/${encodeURIComponent(category.slug || category.id)}`) })),
    ...journalArticles.map(article => ({ url: absoluteUrl(`/blogs/${article.slug}`), images: [absoluteUrl(article.image)] })),
    ...products.map(product => ({
      url: absoluteUrl(`/products/${encodeURIComponent(product.id)}`),
      ...(product.updatedAt && !Number.isNaN(Date.parse(product.updatedAt)) ? { lastModified: new Date(product.updatedAt) } : {}),
      images: [...new Set([product.image, ...(product.images || []).map(image => typeof image === "string" ? image : image.url)].filter(Boolean))].map(absoluteUrl),
    })),
  ];
}
