import { BUSINESS_MAP_URL, BUSINESS_POSTAL_ADDRESS } from "../business/location.js";
import { cdnAsset } from "../media/assets.js";

export const SITE_URL = "https://www.awardarts.in";
export const BRAND = "Award Arts";
export const DEFAULT_IMAGE = "/images/og-default.jpg";
export const PAGE_SIZE = 24;
export const INDEX_ROBOTS = "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1";
export const PRIVATE_PREFIXES = ["/admin", "/sales", "/account", "/login", "/cart", "/compare", "/quote-success"];
export const absoluteUrl = path => new URL(cdnAsset(path || "/"), SITE_URL).href;
export const isPrivatePath = path => PRIVATE_PREFIXES.some(prefix => path === prefix || path.startsWith(`${prefix}/`));

export const categorySeo = {
  "pc-models": { label: "Gold Trophy Cups", terms: ["trophy cups", "gold finish trophies", "sports trophies", "school competition trophies"], purpose: "Cup trophies for school competitions, sports tournaments and award ceremonies." },
  "mc-models": { label: "Metal Trophy Cups", terms: ["metal trophy cups", "championship trophies", "winner cups", "tournament awards"], purpose: "Metal cup trophies for tournaments, championships and formal award presentations." },
  "mp-models": { label: "Presentation Plates & Award Plates", terms: ["award plates", "presentation plates", "honour plates", "memento plates"], purpose: "Presentation plates with boxes for chief guests, appreciation and ceremonial recognition." },
  "pf-models": { label: "Achievement & Sports Trophies", terms: ["achievement trophies", "sports awards", "winner trophies", "school awards"], purpose: "Achievement trophies for sports, school events and individual recognition." },
  "wooden-awards": { label: "Mementos & Recognition Awards", terms: ["memento awards", "recognition plaques", "appreciation awards", "personalised mementos"], purpose: "Mementos, plaques and recognition awards for institutions, events and appreciation." },
  "acrylic-awards": { label: "Acrylic Awards & Mementos", terms: ["acrylic awards", "acrylic mementos", "corporate recognition awards", "personalised awards"], purpose: "Acrylic awards and mementos for corporate, institutional and leadership recognition." },
  "ca-models": { label: "Corporate & Employee Recognition Awards", terms: ["corporate awards", "employee recognition trophies", "best employee awards", "achievement awards"], purpose: "Corporate awards for employee recognition, achievement and business milestones." },
  "wa-02-models": { label: "Wooden Plaques & Awards", terms: ["wooden awards", "wooden plaques", "appreciation plaques", "presentation awards"], purpose: "Wooden awards and plaques for appreciation, presentation and institutional recognition." },
  "la-aca-ra-f-models": { label: "Designer Awards & Sculptural Trophies", terms: ["designer awards", "sculptural trophies", "resin awards", "custom recognition awards"], purpose: "Designer awards and sculptural recognition pieces for memorable presentations." },
  frames: { label: "Award Frames & Honour Frames", terms: ["award frames", "honour frames", "presentation frames", "recognition frames"], purpose: "Presentation frames for honours, appreciation and recognition." },
  "fc-models": { label: "Fibre Trophy Cups", terms: ["fibre trophy cups", "sports cup trophies", "school tournament trophies", "winner cups"], purpose: "Fibre cup trophies for school competitions, sports events and award ceremonies." },
  "ic-models": { label: "Designer Cup Trophies", terms: ["designer cup trophies", "tall trophies", "sports recognition awards", "winner trophies"], purpose: "Designer cup trophies for sporting achievements and recognition events." },
  "bases-and-accessories": { label: "Trophy Bases, Medals & Accessories", terms: ["trophy bases", "award medals", "trophy parts", "trophy accessories"], purpose: "Trophy bases, medals, figures and components for award assembly and presentation." },
};

const distinct = values => [...new Set(values.map(value => String(value || "").trim()).filter(Boolean))];
const cleanSentence = value => String(value || "").replace(/\s+/g, " ").trim();
const shorten = (value, limit) => value.length <= limit ? value : value.slice(0, limit - 1).trimEnd() + "…";
export function productSearchTerms(product) {
  const name = cleanSentence(product.name).toLowerCase();
  const terms = [name];
  const sport = name.match(/\b(basketball|cricket|football|hockey|badminton|kabaddi|volleyball|handball|chess|esports|gaming|dance|swimming|tennis|golf)\b/)?.[1];
  if (sport) terms.push(`${sport} trophy`, `${sport} award`);
  if (/\bemployee\b/.test(name)) terms.push("employee recognition award", "staff appreciation trophy");
  if (/\bleadership\b/.test(name)) terms.push("leadership recognition award", "corporate leadership trophy");
  if (/\bappreciation\b/.test(name)) terms.push("appreciation award", "thank you memento");
  if (/\bm[eo]mento\b/.test(name)) terms.push(name.replace(/momento/g, "memento"), "personalised memento");
  if (product.category === "bases-and-accessories") {
    const model = `${product.modelCode || ""} ${name}`.toLowerCase();
    if (/\bmedal\b/.test(model)) terms.push("award medal", "recognition medal");
    else if (/\bbase\b/.test(model)) terms.push("trophy base", "award base");
    else if (/\b(?:lapel|pin|badge)\b/.test(model)) terms.push("award badge", "lapel pin");
    else terms.push("trophy accessory", "trophy component");
  } else terms.push(...(categorySeo[product.category]?.terms.slice(0, 2) || ["personalised award"]));
  return distinct(terms).slice(0, 7);
}
export const withProductSearchTerms = product => product ? { ...product, searchTerms: productSearchTerms(product) } : product;

export function organizationGraph() {
  return { "@context": "https://schema.org", "@graph": [
    { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: BRAND, url: SITE_URL, address: BUSINESS_POSTAL_ADDRESS, location: { "@type": "Place", address: BUSINESS_POSTAL_ADDRESS, hasMap: BUSINESS_MAP_URL }, logo: { "@type": "ImageObject", url: absoluteUrl("/brand/award-arts-logo-640.png") } },
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: BRAND, url: SITE_URL, inLanguage: "en-IN", publisher: { "@id": `${SITE_URL}/#organization` } },
  ] };
}
export function breadcrumbSchema(items) {
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: absoluteUrl(item.path) })) };
}
export function productSeo(product, categories = []) {
  const path = `/products/${encodeURIComponent(product.id)}`;
  const collection = categories.find(item => (item.slug || item.id) === product.category)?.name || categorySeo[product.category]?.label || "Awards";
  const model = product.modelCode || product.sku;
  const suffix = `${model ? ` (${model})` : ""} | ${BRAND}`;
  const title = shorten(cleanSentence(product.name), Math.max(30, 78 - suffix.length)) + suffix;
  const terms = productSearchTerms(product);
  const subject = terms.find(term => term !== product.name.toLowerCase()) || "personalised award";
  const accessory = product.category === "bases-and-accessories";
  const description = shorten(`${product.name}${product.modelCode ? ` (${product.modelCode})` : ""} from Award Arts. ${accessory ? "Explore this award component" : `Discuss ${subject}`} and enquire for ${accessory ? "sizes, finish and quantities" : "personalisation, quantities and delivery"}.`, 165);
  const image = product.image || DEFAULT_IMAGE;
  const images = distinct([image, ...(product.images || []).map(item => typeof item === "string" ? item : item.url)]).map(absoluteUrl);
  const schema = { "@context": "https://schema.org", "@type": "Product", "@id": absoluteUrl(path) + "#product", name: product.name, description: product.description || description, image: images, url: absoluteUrl(path), category: collection, ...(product.sku ? { sku: product.sku } : {}), ...(product.modelCode ? { mpn: product.modelCode } : {}), brand: { "@type": "Brand", name: BRAND } };
  // Quote-only products have no fabricated zero-price Offer, stock or reviews.
  const schemas = [organizationGraph(), breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Awards", path: "/products" }, { name: collection, path: `/products/category/${product.category}` }, { name: product.name, path }]), schema];
  return { title, description, path, image, imageAlt: `${product.name} — ${collection}`, type: "website", robots: INDEX_ROBOTS, schemas, terms };
}
export function collectionSeo({ category, categoryName, page = 1, products = [] } = {}) {
  const all = !category || category === "all";
  const base = all ? "/products" : `/products/category/${category}`;
  const path = page > 1 ? `${base}?page=${page}` : base;
  const label = all ? "Trophies, Medals & Custom Awards" : categorySeo[category]?.label || categoryName || "Awards";
  const title = `${label}${page > 1 ? ` — Page ${page}` : ""} | ${BRAND}`;
  const description = `${all ? "Browse trophies, medals, plaques, mementos and corporate awards from Award Arts." : categorySeo[category]?.purpose || `Explore ${label.toLowerCase()} from Award Arts.`} ${page > 1 ? `Page ${page}. ` : ""}Enquire for customisation and quantities.`;
  return { title, description, path, image: products[0]?.image || DEFAULT_IMAGE, robots: INDEX_ROBOTS, schemas: [organizationGraph(), breadcrumbSchema(all ? [{ name: "Home", path: "/" }, { name: "Awards", path: base }] : [{ name: "Home", path: "/" }, { name: "Awards", path: "/products" }, { name: categoryName || label, path: base }]), { "@context": "https://schema.org", "@type": "CollectionPage", "@id": absoluteUrl(path) + "#page", name: label, description, url: absoluteUrl(path), mainEntity: { "@type": "ItemList", itemListElement: products.map((product, index) => ({ "@type": "ListItem", position: (page - 1) * PAGE_SIZE + index + 1, name: product.name, url: absoluteUrl(`/products/${product.id}`) })) } }] };
}
export const staticSeo = {
  "/": { title: "Trophies & Custom Awards in Jalandhar | Award Arts", description: "Explore personalised trophies, medals, plaques and corporate awards from Award Arts in Jalandhar. Discuss engraving, event requirements and bulk orders." },
  "/about": { title: "Our Story & Award Craftsmanship | Award Arts", description: "Meet Award Arts and discover our approach to personalised trophies, plaques, medals and recognition products for schools, businesses and events." },
  "/contact": { title: "Contact Award Arts | Trophies in Suranussi, Jalandhar", description: "Visit Award Arts on Grand Trunk Road, Suranussi, Jalandhar 144008. Enquire about personalised trophies, medals, corporate awards and bulk orders." },
  "/custom": { title: "Custom Trophy Design & Personalisation | Award Arts", description: "Plan a custom trophy with Award Arts. Explore design choices, finishes, award text and logo placement, then send your requirements for a production quote." },
  "/blogs": { title: "Trophy Buying Guides & Award Ideas | Award Arts Journal", description: "Practical guides to choosing trophies, medals, plaques and corporate awards. Explore engraving, materials, event planning and thoughtful recognition ideas." },
  "/privacy": { title: "Privacy Policy | Award Arts", description: "Read the Award Arts privacy policy covering customer enquiries, account information, data use and your privacy choices." },
  "/returns": { title: "Returns & Order Support | Award Arts", description: "Read Award Arts guidance on returns, personalised awards, product issues and getting support for your order." },
  "/shipping": { title: "Shipping & Delivery Information | Award Arts", description: "Find Award Arts shipping and delivery information for trophies, medals and custom awards. Confirm the timeline for your quantity and event date." },
};
export function staticPageSeo(path) {
  const entry = staticSeo[path];
  if (!entry) return null;
  const label = ({ "/": "Home", "/about": "Our Story", "/contact": "Contact", "/custom": "Custom Trophy Studio", "/blogs": "Journal", "/privacy": "Privacy Policy", "/returns": "Returns", "/shipping": "Shipping" })[path];
  return { ...entry, path, image: DEFAULT_IMAGE, robots: INDEX_ROBOTS, schemas: [organizationGraph(), breadcrumbSchema(path === "/" ? [{ name: "Home", path }] : [{ name: "Home", path: "/" }, { name: label, path }]), { "@context": "https://schema.org", "@type": path === "/contact" ? "ContactPage" : path === "/about" ? "AboutPage" : "WebPage", "@id": absoluteUrl(path) + "#page", name: entry.title, description: entry.description, url: absoluteUrl(path), isPartOf: { "@id": `${SITE_URL}/#website` } }] };
}
export function articleSeo(article) {
  const path = `/blogs/${article.slug}`;
  return { title: `${article.title} | Award Arts Journal`, description: article.description, path, image: article.image, imageAlt: article.imageAlt, type: "article", robots: INDEX_ROBOTS, schemas: [organizationGraph(), breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Journal", path: "/blogs" }, { name: article.title, path }]), { "@context": "https://schema.org", "@type": "Article", "@id": absoluteUrl(path) + "#article", headline: article.title, description: article.description, image: absoluteUrl(article.image), author: { "@id": `${SITE_URL}/#organization` }, publisher: { "@id": `${SITE_URL}/#organization` }, mainEntityOfPage: absoluteUrl(path), inLanguage: "en-IN" }] };
}
