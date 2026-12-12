import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Heart, Minus, Plus, ZoomIn, X, GitCompareArrows } from "lucide-react";
import { Link, useNavigate, useParams } from "@/compat/navigation";
import RecentlyViewed from "../components/products/RecentlyViewed.jsx";
import { categoryLabel } from "../components/products/ProductCard.jsx";
import NotFoundPage from "./NotFoundPage.jsx";
import { CATALOG_CHANGED_EVENT, CATALOG_CHANGED_STORAGE_KEY, catalogApi, categoryApi } from "../services/apiClient.js";
import { formatPrice } from "../utils/formatPrice.js";
import { readStorage, writeStorage } from "../utils/storage.js";
import { optimizedImage, responsiveImageProps } from "../utils/cloudinaryImage.js";
import Seo, { absoluteUrl, breadcrumbSchema } from "../components/common/Seo.jsx";
import "../styles/pages/commerce.css";

const MAX_QUANTITY = 10000;
const storedList = (key) => { const value = readStorage(key, []); return Array.isArray(value) ? value : []; };
function normalizeQuantity(value, minimum) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) ? Math.min(MAX_QUANTITY, Math.max(minimum, number)) : minimum;
}

function ProductImageViewer({ image, name, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { element.close(); document.body.style.overflow = before; };
  }, []);
  return <dialog className="product-image-viewer" ref={dialog} aria-label={`${name} enlarged image`} onClose={(event) => { if (!event.currentTarget.open) onClose(); }} onClick={(event) => { if (event.target === dialog.current) onClose(); }}><button type="button" autoFocus onClick={onClose} aria-label="Close enlarged image"><X size={20} /></button><img src={optimizedImage(image, 1800)} alt={name} /></dialog>;
}

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [categories, setCategories] = useState([]);
  const [qty, setQty] = useState(1);
  const [selectedImage, setSelectedImage] = useState("");
  const [notice, setNotice] = useState("");
  const [wishlist, setWishlist] = useState([]);
  const [compare, setCompare] = useState([]);
  const [zoomOpen, setZoomOpen] = useState(false);
  const requestVersion = useRef(0);
  const loadProduct = useCallback(async () => {
    const version = ++requestVersion.current;
    setLoading(true); setError(""); setNotFound(false);
    try {
      const item = await catalogApi.get(slug);
      if (version !== requestVersion.current) return;
      if (!item) { setNotFound(true); return; }
      setProduct(item); setQty(Math.max(1, Number(item.minOrder) || 1));
      setSelectedImage(item.images?.[0]?.url || item.image || "");
    } catch (err) {
      if (version !== requestVersion.current) return;
      if (err.status === 404) setNotFound(true);
      else setError("We couldn't load this award. Please try again.");
    } finally { if (version === requestVersion.current) setLoading(false); }
  }, [slug]);
  useEffect(() => {
    setProduct(null); setNotice(""); setZoomOpen(false);
    loadProduct();
    const refresh = () => loadProduct();
    const onStorage = (event) => { if (event.key === CATALOG_CHANGED_STORAGE_KEY) loadProduct(); };
    window.addEventListener(CATALOG_CHANGED_EVENT, refresh); window.addEventListener("storage", onStorage);
    return () => { requestVersion.current += 1; window.removeEventListener(CATALOG_CHANGED_EVENT, refresh); window.removeEventListener("storage", onStorage); };
  }, [loadProduct]);
  useEffect(() => {
    let active = true;
    categoryApi.list().then((items) => { if (active) setCategories(items || []); }).catch(() => {});
    const sync = () => { setWishlist(storedList("wishlist")); setCompare(storedList("compareProducts")); };
    sync(); window.addEventListener("legacy-storage", sync); window.addEventListener("storage", sync);
    return () => { active = false; window.removeEventListener("legacy-storage", sync); window.removeEventListener("storage", sync); };
  }, []);
  useEffect(() => {
    if (!product) return;
    const recent = storedList("recentlyViewed").filter((id) => id !== product.id);
    writeStorage("recentlyViewed", [product.id, ...recent].slice(0, 8));
  }, [product]);

  if (notFound) return <NotFoundPage />;
  if (!product || product.id !== slug) return <main className="commerce-page product-focus-page"><div className="pdp-container"><Link className="pdp-back" to="/products"><ArrowLeft size={15} />All awards</Link>{error ? <div className="catalog-load-error" role="alert"><p>{error}</p><button type="button" onClick={loadProduct}>Try again</button></div> : <div className="pdp-loading" role="status" aria-label="Loading award"><div /><div><span /><span /><span /></div></div>}</div></main>;
  const minimum = Math.max(1, Number(product.minOrder) || 1);
  const gallery = [...new Set((product.images?.length ? product.images.map((image) => typeof image === "string" ? image : image.url) : [product.image]).filter(Boolean))].slice(0, 4);
  const activeImage = selectedImage || gallery[0] || product.image;
  const name = categories.find((entry) => (entry.slug || entry.id) === product.category)?.name || categoryLabel(product.category);
  const saved = wishlist.includes(product.id), compared = compare.includes(product.id);
  const path = `/products/${product.id}`;
  const inquiryHref = `/contact?product=${encodeURIComponent(product.name)}&quantity=${normalizeQuantity(qty, minimum)}#enquiry-form`;
  const schemas = [{ "@context": "https://schema.org", "@type": "Product", name: product.name, description: product.description, sku: product.sku, image: gallery, category: name, brand: { "@type": "Brand", name: "Award Arts" }, url: absoluteUrl(path), ...(Number(product.price) > 0 ? { offers: { "@type": "Offer", priceCurrency: "INR", price: Number(product.price).toFixed(2), availability: "https://schema.org/InStock", url: absoluteUrl(path) } } : {}) }, breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Awards", path: "/products" }, { name: product.name, path }])];
  const adjustQuantity = (value) => {
    const next = normalizeQuantity(value, minimum);
    if (Number(value) < minimum || !Number.isFinite(Number(value))) setNotice(`Minimum order: ${minimum} ${minimum === 1 ? "piece" : "pieces"}.`);
    else if (Number(value) > MAX_QUANTITY) setNotice(`For quantities above ${MAX_QUANTITY.toLocaleString("en-IN")}, please contact our team.`);
    else setNotice("");
    setQty(next);
  };
  const addToCart = () => {
    const count = normalizeQuantity(qty, minimum);
    const cart = storedList("cart");
    const exists = cart.some((item) => item.id === product.id);
    const next = exists ? cart.map((item) => item.id === product.id ? { ...item, qty: normalizeQuantity(Number(item.qty) + count, minimum) } : item) : [...cart, { ...product, qty: count }];
    writeStorage("cart", next); navigate("/cart");
  };
  const toggleSaved = () => { const current = storedList("wishlist"); const next = current.includes(product.id) ? current.filter((id) => id !== product.id) : [...current, product.id]; writeStorage("wishlist", next); setWishlist(next); };
  const toggleCompared = () => {
    const current = storedList("compareProducts");
    if (!current.includes(product.id) && current.length >= 3) { setNotice("You can compare up to 3 awards. Remove one from your comparison first."); return; }
    const next = current.includes(product.id) ? current.filter((id) => id !== product.id) : [...current, product.id];
    writeStorage("compareProducts", next); setCompare(next); setNotice("");
  };
  return <main className="commerce-page product-focus-page">
    <Seo title={`${product.name} — ${name} | Award Arts`} description={String(product.description || `Explore ${product.name} from Award Arts.`).slice(0, 300)} path={path} image={activeImage} type="product" schemas={schemas} />
    <div className="pdp-container">
      <nav className="pdp-breadcrumbs" aria-label="Breadcrumb"><Link to="/products"><ArrowLeft size={14} strokeWidth={1.5} />All awards</Link><span>/</span><Link to={`/products/category/${product.category}`}>{name}</Link><span>/</span><span>{product.name}</span></nav>
      {error && <div className="catalog-load-error" role="alert"><p>{error}</p><button type="button" disabled={loading} onClick={loadProduct}>Try again</button></div>}
      <div className="pdp-layout">
        <section className="pdp-gallery" aria-label="Product gallery"><div className="pdp-image-wrap"><button className="pdp-save" type="button" aria-label={saved ? "Remove from wishlist" : "Save to wishlist"} aria-pressed={saved} onClick={toggleSaved}><Heart size={19} strokeWidth={1.4} fill={saved ? "currentColor" : "none"} /></button><button className="pdp-image-button" type="button" aria-label={`Enlarge ${product.name} image`} onClick={() => setZoomOpen(true)}><img {...responsiveImageProps(activeImage, [640, 960, 1400])} sizes="(max-width: 800px) 100vw, 55vw" alt={product.name} decoding="async" /><span className="pdp-zoom"><ZoomIn size={16} strokeWidth={1.5} />View closer</span></button></div>
          {gallery.length > 1 && <div className="pdp-thumbnails" aria-label="Product images">{gallery.map((image, index) => <button key={image} type="button" onClick={() => setSelectedImage(image)} aria-label={`Show product image ${index + 1}`} aria-pressed={activeImage === image}><img src={optimizedImage(image, 180)} alt="" /></button>)}</div>}
        </section>
        <section className="pdp-information" aria-labelledby="product-title"><p className="pdp-category">{name}</p><h1 id="product-title">{product.name}</h1><p className="pdp-description">{product.description || "A considered piece for meaningful recognition. Speak with our team about your preferred finish and personalization."}</p>
          <div className="pdp-pricing"><strong>{formatPrice(product.price)}</strong>{Number(product.price) > 0 && <span>per piece</span>}<p>{Number(product.price) > 0 ? "Final estimate depends on quantity and personalization." : "Tell us your quantity and personalization for a tailored estimate."}</p></div>
          <div className="pdp-order"><div className="pdp-quantity-heading"><label htmlFor="pdp-quantity">Choose quantity</label><span>Minimum {minimum} {minimum === 1 ? "piece" : "pieces"}</span></div><div className="pdp-order-row"><div className="pdp-stepper"><button type="button" aria-label="Decrease quantity" disabled={Number(qty) <= minimum} onClick={() => adjustQuantity(Number(qty) - 1)}><Minus size={16} strokeWidth={1.5} /></button><input id="pdp-quantity" type="number" min={minimum} max={MAX_QUANTITY} step="1" value={qty} onChange={(event) => setQty(event.target.value)} onBlur={() => adjustQuantity(qty)} /><button type="button" aria-label="Increase quantity" disabled={Number(qty) >= MAX_QUANTITY} onClick={() => adjustQuantity(Number(qty) + 1)}><Plus size={16} strokeWidth={1.5} /></button></div><button className="pdp-add" type="button" onClick={addToCart}>Add to cart<ArrowRight size={18} strokeWidth={1.5} /></button></div><Link className="pdp-enquire" to={inquiryHref}>Ask about this award<ArrowUpRight size={17} strokeWidth={1.5} /></Link><p className="pdp-order-note">Send your selection. Our team will contact you directly.</p>{notice && <p className="pdp-notice" role="status">{notice}</p>}</div>
          <div className="pdp-tools"><button type="button" onClick={toggleSaved} aria-pressed={saved}><Heart size={15} strokeWidth={1.5} fill={saved ? "currentColor" : "none"} />{saved ? "Saved to wishlist" : "Save for later"}</button><button type="button" onClick={toggleCompared} aria-pressed={compared}>{compared ? <Check size={15} /> : <GitCompareArrows size={15} strokeWidth={1.5} />}{compared ? "Added to comparison" : "Compare award"}</button>{compared && <Link to={`/compare?items=${compare.map(encodeURIComponent).join(",")}`}>View comparison ↗</Link>}</div>
          <div className="pdp-details"><details open><summary>Product details<Plus size={15} strokeWidth={1.5} /></summary><dl>{[["Collection", name], ["Material", product.material || "Options available on enquiry"], ["Size", product.size || "Contact us for available sizes"], ["Minimum order", `${minimum} ${minimum === 1 ? "piece" : "pieces"}`], ["Ideal for", product.useCase]].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></details><details><summary>Personalization<Plus size={15} strokeWidth={1.5} /></summary><p>Share the recipient names, award text and your logo with our team. We’ll discuss the layout, suitable finish and available customization for this piece.</p>{product.tag && <p>{product.tag}</p>}</details><details><summary>Delivery & ordering<Plus size={15} strokeWidth={1.5} /></summary><p>{product.delivery || "Delivery timing is confirmed with our team for your quantity and destination."}</p><p>Include the date you need the awards in hand when sending your enquiry. Contact and payment arrangements are handled directly with our team.</p></details></div>
        </section>
      </div>
      <div className="pdp-help"><span>Award Arts</span><p>A piece for the occasion.<br />Details that make it yours.</p><Link to={inquiryHref}>Let’s talk about your event<ArrowUpRight size={18} strokeWidth={1.4} /></Link></div>
      <RecentlyViewed exclude={product.id} compact />
    </div>{zoomOpen && <ProductImageViewer image={activeImage} name={product.name} onClose={() => setZoomOpen(false)} />}
  </main>;
}
