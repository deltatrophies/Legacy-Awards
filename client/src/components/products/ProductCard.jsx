"use client";
import { Heart } from "lucide-react";
import { Link } from "@/compat/navigation";
import { responsiveImageProps } from "../../utils/cloudinaryImage.js";

export function categoryLabel(value = "Awards") {
  return String(value).replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function ProductCard({ product, categoryName, wishlisted, onWishlist, priority = false }) {
  return <article className="aa-catalog-card product-tile">
    <Link className="aa-catalog-card__image" to={`/products/${product.id}`} aria-label={`View ${product.name}`}>
      <img {...responsiveImageProps(product.image)} sizes="(max-width: 760px) 50vw, (max-width: 1100px) 33vw, 25vw" alt={product.name} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async" />
    </Link>
    {onWishlist && <button className={`aa-card-wishlist ${wishlisted ? "is-active" : ""}`} type="button" onClick={() => onWishlist(product.id)} aria-label={`${wishlisted ? "Remove" : "Add"} ${product.name} ${wishlisted ? "from" : "to"} wishlist`}><Heart size={16} strokeWidth={1.5} fill={wishlisted ? "currentColor" : "none"} /></button>}
    <div className="aa-catalog-card__copy"><div className="aa-catalog-card__title"><div><h3><Link to={`/products/${product.id}`} title={product.name}>{product.name}</Link></h3><p>{categoryName || categoryLabel(product.category)}</p></div></div></div>
  </article>;
}
