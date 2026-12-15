"use client";
import Seo from "../components/common/Seo.jsx";

import Link from "next/link";
import CampaignHero from "../components/layout/CampaignHero.jsx";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { CATALOG_CHANGED_EVENT, catalogApi, categoryApi } from "../services/apiClient.js";
import { formatPrice } from "../utils/formatPrice.js";
import { Reveal } from "../components/common/Reveal.jsx";
import { StarMark } from "../components/layout/BrandMark.jsx";

const COLLECTION_COVERS = {
  "pc-models": "PC-302",
  "mc-models": "MC-132",
  "mp-models": "MP-05",
  "pf-models": "PF-172",
  "wooden-awards": "W-6814",
  "acrylic-awards": "AP-9503",
};

const FEATURED_IDS = [
  "pc-models-pc-309", "ca-models-ca-8301", "la-aca-ra-f-models-ra-403",
  "la-aca-ra-f-models-ra-404", "pf-models-pf-1129", "wooden-awards-w-4724",
];

const FALLBACK_CATEGORIES = [
  { slug: "trophies", name: "Trophies", imageUrl: "https://res.cloudinary.com/negr8ym5/image/upload/v1797318339/award-arts/site-assets/images/all-5cae24914d4d1a78.jpg" },
  { slug: "plaques", name: "Plaques", imageUrl: "https://res.cloudinary.com/negr8ym5/image/upload/v1797318420/award-arts/site-assets/images/plaques-0cf32c792e6e1f7f.jpg" },
  { slug: "medals", name: "Medals", imageUrl: "https://res.cloudinary.com/negr8ym5/image/upload/v1797318416/award-arts/site-assets/images/medals-11ac55e6caa71ae7.jpg" },
  { slug: "crystal-awards", name: "Crystal Awards", imageUrl: "https://res.cloudinary.com/negr8ym5/image/upload/v1797318362/award-arts/site-assets/images/crystal-c27bd910eedccdcd.jpg" },
];

function categoryKey(item) { return item?.slug || item?.id || "awards"; }

function ProductTile({ product, categoryName }) {
  return <Link href={`/products/${product.id}`} className="aa-product-tile">
    <div className="aa-product-image">
      <img src={product.image} alt={product.name} loading="lazy" decoding="async" />
      <span><ArrowUpRight size={17} /></span>
    </div>
    <div className="aa-product-copy">
      <div><p>{categoryName}</p><h3>{product.name}</h3></div>
      <strong>{Number(product.price) > 0 ? `From ${formatPrice(product.price)}` : "Price on request"}</strong>
    </div>
  </Link>;
}

export default function HomePage({ initialData }) {
  const [products, setProducts] = useState(initialData?.products || []);
  const [categories, setCategories] = useState(initialData?.categories || []);
  useEffect(() => {
    let active = true;
    const refresh = () => Promise.all([catalogApi.list(), categoryApi.list()]).then(([items, groups]) => { if (active) { setProducts(items || []); setCategories(groups || []); } }).catch(() => {});
    if (!initialData) refresh();
    window.addEventListener(CATALOG_CHANGED_EVENT, refresh);
    return () => { active = false; window.removeEventListener(CATALOG_CHANGED_EVENT, refresh); };
  }, []);
  const displayCategories = categories.length ? categories.slice(0, 6) : FALLBACK_CATEGORIES;
  const categoryCards = useMemo(() => displayCategories.map((category) => {
    const key = categoryKey(category);
    const items = products.filter((product) => product.category === key);
    const cover = items.find((product) => (product.modelCode || product.name) === COLLECTION_COVERS[key]);
    return { ...category, slug: key, image: cover?.image || category.imageUrl || items[0]?.image || "https://res.cloudinary.com/negr8ym5/image/upload/v1797318339/award-arts/site-assets/images/all-5cae24914d4d1a78.jpg", count: category.productCount ?? items.length };
  }), [displayCategories, products]);
  const featured = FEATURED_IDS.map(id => products.find(product => product.id === id)).filter(Boolean);
  return <main className="aa-home">
    <Seo path="/" /><CampaignHero />
    <section className="aa-marquee" aria-label="Award services"><div>Custom Engraving <StarMark /> Corporate Awards <StarMark /> Sports Trophies <StarMark /> School Medals <StarMark /> Bulk Orders <StarMark /> Pan-India Delivery <StarMark /> Custom Engraving <StarMark /> Corporate Awards <StarMark /></div></section>
    <section className="aa-intro" aria-labelledby="philosophy-heading">
      <div className="container-aa">
        <Reveal className="aa-philosophy">
          <p className="eyebrow">The Philosophy</p>
          <h2 id="philosophy-heading">Some achievements deserve more than a <em>moment of applause.</em></h2>
          <div className="aa-philosophy-divider" aria-hidden="true"><StarMark /></div>
          <p className="aa-philosophy-copy">A trophy is not decoration — it is the physical form of a memory. Every piece is selected, finished and personalised with the same care, whether it honours one person or ten thousand.</p>
        </Reveal>
      </div>
    </section>
    <section id="collections" className="aa-categories" aria-labelledby="collection-heading"><div className="container-aa"><Reveal><div className="aa-section-head"><div><p className="eyebrow">Browse the Collection</p><h2 id="collection-heading">Find the perfect form of <em>honour.</em></h2></div><Link href="/products">View all pieces <ArrowRight size={16} /></Link></div></Reveal>
      <div className="aa-category-grid">{categoryCards.map((category, index) => <Reveal key={category.slug} delay={(index % 3) * .06} className="aa-category-wrap"><Link href={`/products/category/${category.slug}`} className="aa-category-card"><img src={category.image} alt="" loading="lazy" decoding="async" /><div><span><strong>{category.name}</strong><small>{category.count ? `${category.count} ${category.count === 1 ? "style" : "styles"}` : "Explore collection"}</small></span><ArrowRight size={17} /></div></Link></Reveal>)}</div>
    </div></section>
    {featured.length ? <section className="aa-featured"><div className="container-aa"><Reveal><div className="aa-section-head"><div><p className="eyebrow">Featured Pieces</p><h2>The pieces our clients <em>reach for.</em></h2></div><Link href="/products">View the collection <ArrowRight size={16} /></Link></div></Reveal><div className="aa-featured-grid">{featured.map((product, index) => <Reveal key={product.id} delay={(index % 3) * .07}><ProductTile product={product} categoryName={categories.find(category => category.slug === product.category)?.name || product.category} /></Reveal>)}</div></div></section> : null}
    <section className="aa-story"><div className="container-aa aa-story-grid"><Reveal className="aa-story-image"><img src="https://res.cloudinary.com/negr8ym5/image/upload/v1797318422/award-arts/site-assets/images/our-craft-trophies-f7cc60803d435cab.webp" alt="Gold winged star, ballerina and handshake trophies on tiered display plinths" width="1375" height="1144" loading="lazy" decoding="async" /></Reveal><div><Reveal><p className="eyebrow aa-lined-label"><span />Our Craft</p><h2>Made to honour <em>what matters.</em></h2></Reveal><Reveal delay={.12}><p>Behind every award is a moment someone will keep for life — the raised trophy, the engraved name and the photograph treasured for years.</p><p>From a single retirement memento to thousands of medals, every order receives the same care and scrutiny.</p></Reveal><Reveal delay={.2}><div className="aa-craft-sign"><StarMark className="h-3 w-3" /> Award Arts · Premium Trophy Makers · Since 2001</div><Link className="btn-primary" href="/about">Our story <ArrowRight size={16} /></Link></Reveal></div></div></section>
    <section className="aa-enquiry"><div className="container-aa aa-enquiry-grid"><Reveal><p className="eyebrow aa-lined-label"><span />Enquiries</p><h2>Looking for the <em>right award?</em></h2><p>Tell us about your occasion, quantity or preferred design. Our team will help with options, artwork and a detailed quote.</p></Reveal><Reveal delay={.15} className="aa-enquiry-actions"><Link className="btn-light" href="/contact#enquiry-form">Make an enquiry <ArrowRight size={16} /></Link><Link className="btn-outline-light" href="/products">Browse catalogue</Link><a href="mailto:orders@awardarts.in">orders@awardarts.in</a></Reveal></div></section>
  </main>;
}
