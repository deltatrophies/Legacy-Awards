import { collectionSeo, categorySeo } from "../../../shared/seo/seo.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "@/compat/navigation";
import Seo from "../components/common/Seo.jsx";
import ProductCard from "../components/products/ProductCard.jsx";
import CategoryRail from "../components/products/CategoryRail.jsx";
import RecentlyViewed from "../components/products/RecentlyViewed.jsx";
import { CATALOG_CHANGED_EVENT, CATALOG_CHANGED_STORAGE_KEY, catalogApi, categoryApi } from "../services/apiClient.js";
import { formatPrice } from "../utils/formatPrice.js";
import { orderFeaturedProducts } from "../utils/featuredCatalog.js";
import { readStorage, writeStorage } from "../utils/storage.js";
import "../styles/pages/commerce.css";

const COMPARE_STORAGE_KEY = "compareProducts";
const PAGE_SIZE = 24;

function formatCategory(value) {
  if (value === "all") return "All Products";
  return String(value).replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function ProductsPage({ initialData }) {
  const { categorySlug } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const category = categorySlug || searchParams.get("category") || "all";
  const [wishlist, setWishlist] = useState([]);
  const [compare, setCompare] = useState([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => Math.max(1, Number(searchParams.get("page")) || 1));
  const [catalog, setCatalog] = useState(initialData?.products || []);
  const [catalogCategories, setCatalogCategories] = useState(initialData?.categories || []);
  const [categoriesLoaded, setCategoriesLoaded] = useState(Boolean(initialData));
  const [catalogLoading, setCatalogLoading] = useState(!initialData);
  const [catalogError, setCatalogError] = useState("");
  const catalogRequest = useRef(0);
  const catalogReady = useRef(Boolean(initialData));

  const applyCatalog = useCallback((products, categoryItems) => {
    catalogReady.current = true;
    const nextProducts = products || [];
    const validIds = new Set(nextProducts.map((item) => item.id));
    setCatalog(nextProducts);
    setCatalogCategories(categoryItems || []);
    setCategoriesLoaded(true);
    setWishlist((current) => {
      const next = current.filter((id) => validIds.has(id));
      if (next.length !== current.length) writeStorage("wishlist", next);
      return next;
    });
    setCompare((current) => {
      const next = current.filter((id) => validIds.has(id));
      if (next.length !== current.length) writeStorage(COMPARE_STORAGE_KEY, next);
      return next;
    });
    const recent = readStorage("recentlyViewed", []);
    const validRecent = recent.filter((id) => validIds.has(id));
    if (validRecent.length !== recent.length) writeStorage("recentlyViewed", validRecent);
  }, []);

  const loadCatalog = useCallback(async () => {
    const request = ++catalogRequest.current;
    setCatalogLoading(!catalogReady.current);
    setCatalogError("");
    try {
      const [products, categoryItems] = await Promise.all([catalogApi.list(), categoryApi.list()]);
      if (request !== catalogRequest.current) return;
      applyCatalog(products, categoryItems);
    } catch {
      if (request === catalogRequest.current) setCatalogError("We couldn't load the catalogue. Please try again.");
    } finally {
      if (request === catalogRequest.current) setCatalogLoading(false);
    }
  }, [applyCatalog]);

  useEffect(() => {
    setWishlist(readStorage("wishlist", []));
    setCompare(readStorage(COMPARE_STORAGE_KEY, []).slice(0, 3));
    if (!initialData || initialData.fallback) loadCatalog();
    return () => { catalogRequest.current += 1; };
  }, [loadCatalog]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === CATALOG_CHANGED_STORAGE_KEY) loadCatalog();
    };
    window.addEventListener(CATALOG_CHANGED_EVENT, loadCatalog);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(CATALOG_CHANGED_EVENT, loadCatalog);
      window.removeEventListener("storage", handleStorage);
    };
  }, [loadCatalog]);

  const filtered = useMemo(() => {
    const result = catalog.filter((product) => {
      const text = `${product.name} ${product.modelCode || ""} ${product.tag} ${product.description} ${product.useCase} ${(product.searchTerms || []).join(" ")}`.toLowerCase();
      const categoryMatch = category === "all" || product.category === category || text.includes(category);
      return categoryMatch && text.includes(query.toLowerCase());
    });
    return orderFeaturedProducts(result);
  }, [catalog, query, category]);

  const suggestions = query.length > 1 ? catalog.filter((item) => `${item.name} ${item.modelCode || ""} ${item.tag} ${item.useCase}`.toLowerCase().includes(query.toLowerCase())).slice(0, 5) : [];
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visibleProducts = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const previousFilters = useRef({ query, category });
  useEffect(() => {
    const changed = previousFilters.current.query !== query || previousFilters.current.category !== category;
    previousFilters.current = { query, category };
    if (changed) {
      setCurrentPage(1);
      if (searchParams.has("page")) navigate(category === "all" ? "/products" : `/products/category/${category}`, { replace: true, preserveScroll: true, catalogFilter: true });
    }
    else setCurrentPage(Math.max(1, Number(searchParams.get("page")) || 1));
  }, [query, category, searchParams]);
  useEffect(() => { if (!catalogLoading && currentPage > pageCount) setCurrentPage(pageCount); }, [currentPage, pageCount, catalogLoading]);
  const toggleWishlist = (id) => setWishlist((current) => { const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]; writeStorage("wishlist", next); return next; });
  const updateCompare = (updater) => setCompare((current) => {
    const next = updater(current).slice(0, 3);
    writeStorage(COMPARE_STORAGE_KEY, next);
    return next;
  });
  const toggleCompare = (id) => updateCompare((current) => current.includes(id) ? current.filter((item) => item !== id) : current.length < 3 ? [...current, id] : current);
  const changePage = (nextPage) => {
    setCurrentPage(nextPage);
    window.requestAnimationFrame(() => {
      document.getElementById("catalog-products")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };
  const selectCategory = (nextCategory) => {
    navigate(nextCategory === "all" ? "/products" : `/products/category/${nextCategory}`, { preserveScroll: true, catalogFilter: true });
  };
  useEffect(() => {
    if (!categoriesLoaded || category === "all") return;
    const exists = catalogCategories.some((item) => (item.slug || item.id) === category);
    if (!exists) selectCategory("all");
  }, [catalogCategories, categoriesLoaded, category]);
  const compareProducts = compare.map((id) => catalog.find((item) => item.id === id)).filter(Boolean);
  const compareHref = `/compare?items=${compareProducts.map((item) => encodeURIComponent(item.id)).join(",")}`;
  const clearFilters = () => { setQuery(""); selectCategory("all"); };
  const categoryCounts = useMemo(() => {
    const counts = new Map([["all", catalog.length]]);
    catalog.forEach((product) => counts.set(product.category, (counts.get(product.category) || 0) + 1));
    return counts;
  }, [catalog]);
  const hasActiveFilters = query || category !== "all";
  const activeCategory = catalogCategories.find((item) => (item.slug || item.id) === category);
  const activeCategoryName = category === "all" ? "All Products" : activeCategory?.name || formatCategory(category);
  const seoPath = category === "all" ? "/products" : `/products/category/${category}`;

  return (
    <main className="commerce-page award-catalog-page">
      <Seo {...collectionSeo({ category, categoryName: activeCategoryName, page: currentPage, products: visibleProducts })} />
      <header className="catalog-hero">
        <div className="catalog-hero-copy">
          <span>Made for meaningful moments</span>
          <h1>Awards for every achievement</h1>
          <p>Explore premium trophies, plaques, medals and crystal awards with dependable customization and bulk pricing.</p>
          <div className="catalog-hero-actions">
            <a href="#catalog-products">Browse catalogue</a>
            <Link to="/custom">Build custom award</Link>
          </div>
        </div>
        <div className="catalog-hero-panel" aria-label="Catalogue highlights">
          <div><strong>{categoriesLoaded ? catalog.length : "—"}</strong><span>Products</span></div>
          <div><strong>{categoriesLoaded ? catalogCategories.length : "—"}</strong><span>Categories</span></div>
          <div><strong>3-10</strong><span>Day delivery</span></div>
        </div>
      </header>

      <section className="catalog-control-panel" aria-label="Product filters">
        <div className="catalog-control-head">
          <div>
            <span>Find the right award</span>
            <h2>{activeCategoryName}</h2>
            <p>{category === "all" ? "Browse the complete award catalogue." : categorySeo[category]?.purpose || activeCategory?.description || "Explore this award collection."}</p>
          </div>
          {hasActiveFilters ? <button type="button" onClick={clearFilters}>Clear filters</button> : null}
        </div>

        <section className="catalog-toolbar" aria-label="Search products">
          <div className="search-box">
            <input value={query} onChange={(event) => setQuery(event.target.value)} onFocus={() => setSearchFocused(true)} onBlur={() => setTimeout(() => setSearchFocused(false), 150)} placeholder="Search gold, medal, school..." aria-label="Search products" />
            {searchFocused && suggestions.length > 0 && <div className="search-suggestions">{suggestions.map((item) => <Link key={item.id} to={`/products/${item.id}`}><img src={item.image} alt="" /><span>{item.name}<small>{item.tag}</small></span></Link>)}</div>}
          </div>
        </section>

        <div className="catalog-collections-heading"><span>Browse by collection</span><span>{categoriesLoaded ? `${catalogCategories.length} ${catalogCategories.length === 1 ? "category" : "categories"}` : "Loading categories"} · Scroll to explore →</span></div>
        <CategoryRail categories={catalogCategories} category={category} counts={categoryCounts} loaded={categoriesLoaded} />
      </section>

      <div className="result-line" id="catalog-products">
        <span role="status">{catalogLoading ? "Loading awards…" : catalogError ? "Catalogue could not be refreshed" : `${filtered.length} products found`}</span>
        <span>{wishlist.length} saved</span>
      </div>
      {catalogError ? <div className="catalog-load-error" role="alert"><p>{catalogError}</p><button type="button" onClick={loadCatalog}>Try again</button></div> : null}
      {catalogLoading && !catalog.length ? (
        <section className="catalog-grid catalog-loading" aria-label="Loading awards" aria-busy="true">
          {Array.from({ length: 8 }, (_, index) => <div className="catalog-skeleton" key={index} aria-hidden="true"><div className="catalog-skeleton-image" /><div className="catalog-skeleton-line" /><div className="catalog-skeleton-line catalog-skeleton-short" /></div>)}
        </section>
      ) : catalogError && !catalog.length ? null : filtered.length ? <section className="catalog-grid">{visibleProducts.map((product, index) => <ProductCard priority={index < 4} key={product.id} product={product} categoryName={catalogCategories.find((entry) => (entry.slug || entry.id) === product.category)?.name} wishlisted={wishlist.includes(product.id)} onWishlist={toggleWishlist} />)}</section> : <div className="catalog-empty"><h2>{catalog.length ? "No matching awards" : "Catalogue is currently empty"}</h2><p>{catalog.length ? "Try a broader search or clear the current filters." : "New products added from the admin panel will appear here automatically."}</p>{catalog.length ? <button onClick={clearFilters}>Clear filters</button> : null}</div>}
      {pageCount > 1 ? <nav className="catalog-pagination" aria-label="Product pages">
        {currentPage === 1 ? <button className="catalog-pagination-prev" disabled><ChevronLeft size={16} aria-hidden="true" />Previous</button> : <Link className="catalog-pagination-prev" to={currentPage === 2 ? seoPath : `${seoPath}?page=${currentPage - 1}`} catalogFilter onClick={() => changePage(currentPage - 1)}><ChevronLeft size={16} aria-hidden="true" />Previous</Link>}
        <span className="catalog-page-count" aria-live="polite" aria-label={`Page ${currentPage} of ${pageCount}`}><strong>{currentPage}</strong><span>of {pageCount}</span></span>
        {currentPage === pageCount ? <button className="catalog-pagination-next" disabled>Next<ChevronRight size={16} aria-hidden="true" /></button> : <Link className="catalog-pagination-next" to={`${seoPath}?page=${currentPage + 1}`} catalogFilter onClick={() => changePage(currentPage + 1)}>Next<ChevronRight size={16} aria-hidden="true" /></Link>}
      </nav> : null}
      <RecentlyViewed products={catalog} compact />
      {compareProducts.length > 0 && <aside className="compare-tray">
        <div><strong>Compare awards</strong><span>{compareProducts.length}/3 selected</span></div>
        <div className="compare-items">{compareProducts.map((item) => <div key={item.id}><button onClick={() => toggleCompare(item.id)} aria-label={`Remove ${item.name}`}>x</button><strong>{item.name}</strong><span>{item.material}</span><span>{item.size}</span><span>{formatPrice(item.price)}</span><span>{item.delivery}</span></div>)}</div>
        <div className="compare-tray-actions">
          <Link className="compare-open" to={compareHref}>Open comparison</Link>
          <button className="clear-compare" onClick={() => updateCompare(() => [])}>Clear</button>
        </div>
      </aside>}
    </main>
  );
}
