import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { getJournalArticle } from "@/data/journal";
import ClientApplication from "@/app/ClientApplication";
import { getCatalog, getLiveCatalog, findProduct } from "@/lib/server/catalog";
import { orderFeaturedProducts } from "@/utils/featuredCatalog";
import { absoluteUrl, articleSeo, collectionSeo, isPrivatePath, productSeo, staticPageSeo, PAGE_SIZE } from "../../../../shared/seo/seo.js";

const resolve = cache(async (pathname, pageValue, legacyCategory) => {
  if (isPrivatePath(pathname)) return { private: true };
  if (pathname === "/products" && legacyCategory && legacyCategory !== "all") permanentRedirect('/products/category/' + encodeURIComponent(legacyCategory) + (pageValue ? '?page=' + encodeURIComponent(pageValue) : ''));
  if (pathname === "/products" || /^\/products\/category\/[^/]+$/.test(pathname)) {
    let catalog = await getCatalog();
    const category = pathname.split("/")[3] || "all";
    const page = pageValue ? Number(pageValue) : 1;
    if (!Number.isSafeInteger(page) || page < 1) notFound();
    if (catalog && ((category !== "all" && !catalog.categories.some(item => (item.slug || item.id) === category)) || page > Math.max(1, Math.ceil(catalog.products.filter(item => category === "all" || item.category === category).length / PAGE_SIZE)))) catalog = await getLiveCatalog();
    const group = catalog?.categories.find(item => (item.slug || item.id) === category);
    if (catalog && category !== "all" && !group) notFound();
    const products = orderFeaturedProducts((catalog?.products || []).filter(item => category === "all" || item.category === category));
    if (catalog && page > Math.max(1, Math.ceil(products.length / PAGE_SIZE))) notFound();
    return { seo: collectionSeo({ category, categoryName: group?.name, page, products: products.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) }), initialData: catalog };
  }
  if (/^\/products\/[^/]+$/.test(pathname)) {
    const catalog = await getCatalog();
    const product = await findProduct(decodeURIComponent(pathname.split("/")[2]), catalog);
    if (catalog && !product) notFound();
    return product ? { seo: productSeo(product, catalog.categories), initialData: { product, categories: catalog.categories, fallback: catalog.fallback } } : { seo: { title: "Awards | Award Arts", description: "Explore personalised awards from Award Arts.", path: pathname } };
  }
  if (/^\/blogs\/[^/]+$/.test(pathname)) {
    const article = getJournalArticle(pathname.split("/")[2]);
    if (!article) notFound();
    return { seo: articleSeo(article) };
  }
  const seo = staticPageSeo(pathname);
  if (!seo) notFound();
  if (pathname === "/") {
    const catalog = await getCatalog();
    const featuredIds = new Set(["pc-models-pc-309", "ca-models-ca-8301", "la-aca-ra-f-models-ra-403", "la-aca-ra-f-models-ra-404", "pf-models-pf-1129", "wooden-awards-w-4724"]);
    const covers = new Set(["PC-302", "MC-132", "MP-05", "PF-172", "W-6814", "AP-9503"]);
    return { seo, initialData: catalog ? { products: catalog.products.filter(item => featuredIds.has(item.id) || covers.has(item.modelCode)), categories: catalog.categories.map(group => ({ ...group, productCount: catalog.products.filter(item => item.category === (group.slug || group.id)).length })) } : null };
  }
  return { seo };
});
async function route(params, searchParams) {
  const [resolved, search] = await Promise.all([params, searchParams]);
  return resolve('/' + (resolved?.path || []).join('/'), Array.isArray(search?.page) ? "invalid" : search?.page || "", Array.isArray(search?.category) ? "" : search?.category || "");
}
export async function generateMetadata({ params, searchParams }) {
  const result = await route(params, searchParams);
  if (result.private) return { title: "Secure workspace", robots: { index: false, follow: false, nocache: true } };
  const seo = result.seo;
  return {
    title: { absolute: seo.title }, description: seo.description, alternates: { canonical: absoluteUrl(seo.path) },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
    openGraph: { type: seo.type || "website", title: seo.title, description: seo.description, url: absoluteUrl(seo.path), siteName: "Award Arts", locale: "en_IN", images: [{ url: absoluteUrl(seo.image), alt: seo.imageAlt || seo.title }] },
    twitter: { card: "summary_large_image", title: seo.title, description: seo.description, images: [absoluteUrl(seo.image)] },
  };
}
export default async function Page({ params, searchParams }) {
  const result = await route(params, searchParams);
  return <ClientApplication initialData={result.initialData} />;
}
