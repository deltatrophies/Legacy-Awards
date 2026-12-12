import { notFound } from "next/navigation";
import { getJournalArticle } from "@/data/journal";
import ClientApplication from "@/app/ClientApplication";

const privatePrefixes = ["/admin", "/sales", "/account", "/login", "/cart", "/compare", "/quote-success"];

export async function generateMetadata({ params }) {
  const resolved = await params;
  const pathname = `/${(resolved?.path || []).join("/")}`;
  const privatePage = privatePrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  if (privatePage) return { title: "Secure workspace", robots: { index: false, follow: false, nocache: true } };
  if (pathname === "/products") return { title: "Trophies, Medals, Plaques & Custom Awards", alternates: { canonical: "/products" } };
  if (pathname.startsWith("/products/category/")) return { title: "Award Collections", alternates: { canonical: pathname } };
  if (pathname.startsWith("/products/")) return { title: "Custom Award", alternates: { canonical: pathname } };
  if (pathname === "/about") return { title: "Our Story", alternates: { canonical: "/about" } };
  if (pathname === "/contact") return { title: "Talk to Our Awards Team", alternates: { canonical: "/contact" } };
  if (pathname.startsWith("/blogs/")) {
    const article = getJournalArticle(pathname.split("/")[2]);
    if (article) return { title: article.title + " — Journal", description: article.description, alternates: { canonical: pathname }, openGraph: { type: "article", title: article.title, description: article.description, url: pathname, images: [{ url: article.image, width: 1536, height: 1024, alt: article.imageAlt }] } };
  }
  if (pathname === "/blogs") return { title: "Award Insights", alternates: { canonical: "/blogs" } };
  return {};
}

export default async function Page({ params }) {
  const { path = [] } = await params;
  if (path[0] === "blogs" && path.length > 1 && (path.length !== 2 || !getJournalArticle(path[1]))) notFound();
  return <ClientApplication />;
}
