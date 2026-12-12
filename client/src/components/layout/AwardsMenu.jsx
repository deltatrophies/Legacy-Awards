import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, ArrowUpRight } from "lucide-react";
import { Link, NavLink, useLocation } from "@/compat/navigation";
import { categoryApi, CATALOG_CHANGED_EVENT } from "../../services/apiClient.js";

export default function AwardsMenu() {
  const [open, setOpen] = useState(false);
  const [categories, setCategories] = useState([]);
  const [failed, setFailed] = useState(false);
  const wrap = useRef(null);
  const toggle = useRef(null);
  const id = useId();
  const location = useLocation();
  useEffect(() => {
    let alive = true;
    const load = () => categoryApi.list().then((items) => { if (alive) { setCategories(items || []); setFailed(false); } }).catch(() => { if (alive) setFailed(true); });
    load();
    window.addEventListener(CATALOG_CHANGED_EVENT, load);
    return () => { alive = false; window.removeEventListener(CATALOG_CHANGED_EVENT, load); };
  }, []);
  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (event) => { if (!wrap.current?.contains(event.target)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return <li className="nav-awards" ref={wrap} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onFocus={(event) => { if (event.target !== toggle.current) setOpen(true); }} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }} onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); toggle.current?.focus(); setOpen(false); } }}>
    <div className="nav-awards-trigger"><NavLink catalogFilter to="/products" onClick={() => setOpen(false)}>Awards</NavLink><button ref={toggle} type="button" aria-label="Browse award categories" aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)}><ChevronDown size={12} aria-hidden="true" /></button></div>
    <div className="awards-dropdown" id={id} hidden={!open}>
      <div className="awards-dropdown-surface">
        <div className="awards-dropdown-heading"><div><span>THE COLLECTIONS</span><h2>Recognition, beautifully made.</h2></div><Link catalogFilter to="/products" onClick={() => setOpen(false)}>View all awards <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
        <div className="awards-dropdown-grid">
          {categories.map((item) => { const key = item.slug || item.id; return <Link catalogFilter key={key} to={`/products/category/${key}`} onClick={() => setOpen(false)} aria-current={location.pathname === `/products/category/${key}` ? "page" : undefined}>{item.name || key.replaceAll("-", " ")}<span aria-hidden="true">↗</span></Link>; })}
          {!categories.length && <p role="status">{failed ? "Explore all awards to browse our collections." : "Loading collections…"}</p>}
        </div>
      </div>
    </div>
  </li>;
}
