import { useEffect, useMemo, useState } from "react";
import { Link } from "@/compat/navigation";
import ProductCard from "./ProductCard.jsx";
import { catalogApi } from "../../services/apiClient.js";
import { readStorage, writeStorage } from "../../utils/storage.js";

export default function RecentlyViewed({ exclude, products, compact = false }) {
  const [fetchedCatalog, setCatalog] = useState([]);
  const catalog = products ?? fetchedCatalog;
  const viewedIds = useMemo(() => readStorage("recentlyViewed", []).filter((id) => id !== exclude), [exclude]);
  const viewed = useMemo(() => viewedIds.map((id) => catalog.find((item) => item.id === id)).filter(Boolean).slice(0, 4), [catalog, viewedIds]);
  useEffect(() => {
    if (products !== undefined) return undefined;
    let active = true;
    catalogApi.list().then((items) => {
      if (!active) return;
      setCatalog(items || []);
      const validIds = new Set((items || []).map((item) => item.id));
      const stored = readStorage("recentlyViewed", []);
      const next = stored.filter((id) => validIds.has(id));
      if (next.length !== stored.length) writeStorage("recentlyViewed", next);
    }).catch(() => {});
    return () => { active = false; };
  }, [products]);
  if (!viewed.length) return null;
  if (compact) return <section className="product-recent"><div className="product-section-heading"><h2>Recently viewed</h2><Link to="/products">Explore all awards ↗</Link></div><div className="product-recent-grid">{viewed.map((item) => <ProductCard key={item.id} product={item} />)}</div></section>;
  return (
    <section className="recent-section">
      <div className="section-heading"><div><span>Continue browsing</span><h2>Recently Viewed</h2></div></div>
      <div className="recent-grid">{viewed.map((item) => <Link to={`/products/${item.id}`} key={item.id}><img src={item.image} alt="" /><span>{item.name}</span><strong>{`Rs. ${item.price.toLocaleString("en-IN")}`}</strong></Link>)}</div>
    </section>
  );
}
