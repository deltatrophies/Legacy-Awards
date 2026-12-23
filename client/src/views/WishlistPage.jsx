import { useEffect, useMemo, useState } from "react";
import { Link } from "@/compat/navigation";
import { catalogApi, CATALOG_CHANGED_EVENT } from "../services/apiClient.js";
import { formatPrice } from "../utils/formatPrice.js";
import { useWishlist } from "../context/WishlistContext.jsx";
import "../styles/pages/account.css";

export default function WishlistPage() {
  const { wishlist, toggleWishlist, owner, loading, error, retry } = useWishlist();
  const [catalogState, setCatalogState] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  const [catalog, setCatalog] = useState([]);
  const savedProducts = useMemo(() => catalog.filter((product) => wishlist.includes(product.id)), [catalog, wishlist]);
  const categoryCount = useMemo(() => new Set(savedProducts.map((product) => product.category).filter(Boolean)).size, [savedProducts]);

  useEffect(() => {
    document.title = "Wishlist - Award Arts";
    let active = true;
    const load = () => catalogApi.list().then(items => {
      if (active) { setCatalog(items || []); setCatalogState("ready"); }
    }).catch(() => { if (active) setCatalogState("error"); });
    setCatalogState("loading");
    load();
    window.addEventListener(CATALOG_CHANGED_EVENT, load);
    return () => { active = false; window.removeEventListener(CATALOG_CHANGED_EVENT, load); };
  }, [attempt]);
  const waiting = loading || catalogState === "loading";
  const failed = error || catalogState === "error";

  return (
    <main className="account-page wishlist-page">
      <section className="wishlist-hero">
        <div>
          <p className="account-label">Wishlist</p>
          <h1>Saved awards</h1>
          {!loading && (owner
            ? <span>View your favourites on any device when you sign in.</span>
            : <span>Saved in this browser. <Link to="/login?from=wishlist" style={{ textDecoration: "underline" }}>Sign in</Link> to keep your favourites across devices.</span>)}
        </div>
        <div className="wishlist-summary" aria-label="Wishlist summary">
          <div><strong>{waiting || failed ? "–" : savedProducts.length}</strong><span>Saved</span></div>
          <div><strong>{waiting || failed ? "–" : categoryCount}</strong><span>Categories</span></div>
          <div><strong>{waiting || failed ? "–" : savedProducts.length ? "Ready" : "Empty"}</strong><span>Quote list</span></div>
        </div>
      </section>

      {failed && <div className="wishlist-toolbar" role="alert">
        <span>We couldn’t refresh your wishlist. Some changes may still be waiting to sync.</span>
        <button type="button" onClick={() => { retry(); setAttempt(n => n + 1); }}>Try again</button>
      </div>}
      {waiting ? <p role="status">Loading saved awards…</p> : savedProducts.length ? (
        <>
          <div className="wishlist-toolbar">
            <div>
              <strong>{savedProducts.length} saved product{savedProducts.length === 1 ? "" : "s"}</strong>
              <span>Review, compare, and open any product to choose quantity before adding it to cart.</span>
            </div>
            <Link to="/products">Browse more</Link>
          </div>

          <section className={`wishlist-grid ${savedProducts.length === 1 ? "is-single" : ""}`}>
            {savedProducts.map((product) => (
              <article className="wishlist-card" key={product.id}>
                <Link className="wishlist-media" to={`/products/${product.id}`} aria-label={`View ${product.name}`}>
                  <span>{product.badge || product.category}</span>
                  <img src={product.image} alt={product.name} />
                </Link>
                <div className="wishlist-card-body">
                  <div className="wishlist-card-kicker">
                    <span>{product.category}</span>
                    <span>{product.delivery}</span>
                  </div>
                  <h2>{product.name}</h2>
                  <p>{product.description}</p>
                  <div className="wishlist-specs">
                    <div><span>Material</span><strong>{product.material || "-"}</strong></div>
                    <div><span>Min Qty</span><strong>{product.minOrder || 1}</strong></div>
                  </div>
                  <div className="wishlist-price-row">
                    <div>
                      <span>Starting from</span>
                      <strong>{formatPrice(product.price)}</strong>
                    </div>
                    <small>{product.tag}</small>
                  </div>
                </div>
                <div className="wishlist-actions">
                  <Link to={`/products/${product.id}`}>View product</Link>
                  <button type="button" onClick={() => toggleWishlist(product.id)}>Remove</button>
                </div>
              </article>
            ))}
          </section>
        </>
      ) : failed ? null : (
        <section className="account-empty wishlist-empty">
          <div>♡</div>
          <h2>Your wishlist is empty</h2>
          <p>Tap the heart on any product to save it here for later.</p>
          <Link to="/products">Explore products</Link>
        </section>
      )}
    </main>
  );
}
