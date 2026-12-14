import Link from "next/link";

export const metadata = { title: "Page not found | Award Arts", robots: { index: false, follow: true } };

export default function NotFound() {
  return <main style={{ maxWidth: 760, margin: "12vh auto", padding: 32 }}><p>Award Arts · 404</p><h1>This page could not be found.</h1><p>The link may have changed or the product may no longer be available.</p><p><Link href="/products">Explore the award catalogue</Link> · <Link href="/contact">Contact Award Arts</Link> · <Link href="/">Home</Link></p></main>;
}
