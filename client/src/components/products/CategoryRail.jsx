import { useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "@/compat/navigation";

export default function CategoryRail({ categories, category, counts, loaded }) {
  const rail = useRef(null);
  const id = useId();
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const element = rail.current;
    const update = () => setEdges({ left: element.scrollLeft > 2, right: element.scrollLeft + element.clientWidth < element.scrollWidth - 2 });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    element.addEventListener("scroll", update, { passive: true });
    return () => { observer.disconnect(); element.removeEventListener("scroll", update); };
  }, [categories]);
  useEffect(() => {
    const element = rail.current;
    const active = element.querySelector('[aria-current="page"]');
    if (!active) return;
    if (active.offsetLeft < element.scrollLeft) element.scrollLeft = active.offsetLeft;
    else if (active.offsetLeft + active.offsetWidth > element.scrollLeft + element.clientWidth) element.scrollLeft = active.offsetLeft + active.offsetWidth - element.clientWidth;
  }, [category, categories]);
  const move = (direction) => rail.current.scrollBy({ left: direction * rail.current.clientWidth * .75, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  return <nav className="category-tabs category-strip" aria-label="Categories">
    <Link className={`category-all ${category === "all" ? "active" : ""}`} aria-current={category === "all" ? "page" : undefined} to="/products" preserveScroll catalogFilter><span>All Products</span><strong>{loaded ? counts.get("all") || 0 : "—"}</strong></Link>
    <div className="category-capsule">
      <div className="category-rail" id={id} ref={rail}>
        {categories.map((item) => { const key = item.slug || item.id; return <Link key={key} className={category === key ? "active" : ""} aria-current={category === key ? "page" : undefined} to={`/products/category/${key}`} preserveScroll catalogFilter><span>{item.name || key.replaceAll("-", " ")}</span><strong>{loaded ? counts.get(key) || 0 : "—"}</strong></Link>; })}
      </div>
      <div className="category-arrows"><button type="button" aria-label="Previous categories" aria-controls={id} disabled={!edges.left} onClick={() => move(-1)}><ChevronLeft size={17} aria-hidden="true" /></button><button type="button" aria-label="Next categories" aria-controls={id} disabled={!edges.right} onClick={() => move(1)}><ChevronRight size={17} aria-hidden="true" /></button></div>
    </div>
  </nav>;
}
