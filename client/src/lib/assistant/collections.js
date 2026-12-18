import { orderFeaturedProducts } from "../../utils/featuredCatalog.js";

const clean = text => text.toLowerCase().replace(/[^\p{L}\p{M}\d]+/gu, " ").trim();
const hello = /^(?:hi+e*|he+y+|he+l+o+|hlo|hy|hiiya|hiya|namaste|namaskar|नमस्ते|हैलो|हेलो|good (?:morning|afternoon|evening))(?: (?:there|ji|bhai|sir|buddy|bot|जी))?(?: |$)/;

export function conversationalText(text) {
  return clean(text).replace(hello, "");
}

// Match broad browsing requests only. Specific terms like "cricket", a
// model number or "delivery" must still reach product search and FAQs.
export function wantsCollections(words) {
  if (/^(?:(?:what|which) (?:all )?(?:awards|trophies)(?: do you (?:have|sell|offer|make)| are available)?|(?:show me |list )?all (?:awards|trophies)|(?:what|which) (?:all )?is available|what s available|(?:aapke |apke )?(?:paas |pas )?kya kya (?:available )?(?:h|hai|hain|hia)?)$/.test(words)) return true;
  if (/^(?:what (?:all )?do you (?:have|sell|offer|make|stock)|(?:aapke |apke |tumhare |aap |ap )?(?:paas |pas )?kya (?:kya )?(?:hai|hain|hia|milta hai|milta h|bechte ho|banate ho)|(?:आपके पास |आप )?क्या (?:क्या )?(?:है|हैं|मिलता है|बेचते हैं))$/.test(words)) return true;
  const topic = words.split(" ").filter(word => !/^(?:what|which|how|many|all|the|do|does|you|your|we|i|can|have|offer|sell|are|is|there|available|in|of|for|show|see|me|please|tell|give|share|send|browse|explore|list|different|any|full|total|a|aap|aapke|apke|aapki|paas|pas|ke|ki|ka|kaun|kon|konsi|kaunsi|si|se|kya|kitni|kitne|sab|saari|sari|hai|hain|h|hia|ho|dikhao|batao|mujhe|bhai|milti|milte|आपके|पास|कौन|सी|से|क्या|कितनी|कितने|है|हैं|सभी|दिखाओ|बताओ|की|के|में|उपलब्ध)$/.test(word)).join(" ");
  return /^(?:(?:product|award|trophy|trophies|products|awards|ट्रॉफी|अवार्ड) )?(?:cat[ae]gor(?:y|ies|ys)|catgories|collections?|catalog(?:ue)?|range|types?|kinds?|options?|varieties|designs?|products?|कैटेगरी|कैटेगरीज|श्रेणियाँ|कैटलॉग|प्रोडक्ट|प्रकार)(?: (?:awards|trophies|products|ट्रॉफी))?$/.test(topic);
}

export function buildCollections(categories, byId) {
  const groups = new Map();
  for (const product of orderFeaturedProducts([...byId.values()])) {
    if (!groups.has(product.category)) groups.set(product.category, []);
    groups.get(product.category).push(product);
  }
  const items = categories.map(c => ({ slug: c.slug || c.id, name: c.name, count: groups.get(c.slug || c.id)?.length }))
    .filter(item => item.name && item.count);
  const names = new Map();
  for (const item of items) {
    names.set(clean(item.name), item.slug);
    names.set(clean(item.name.replace(/\s*\([^)]+\)$/, "")), item.slug);
  }
  function select(words, previous, ordinal) {
    const label = words.replace(/^(?:show (?:me )?|browse |dikhao )/, "").replace(/ (?:please|dikhao)$/, "");
    if (names.has(label)) return names.get(label);
    if (!previous.categoryChoices) return;
    const number = label.match(/^(?:category )?(\d{1,2})(?:st|nd|rd|th)?$/);
    const index = number ? Number(number[1]) - 1 : /^(?:\S+)(?: one| category| wala)?$/.test(label) ? ordinal : -1;
    return previous.categoryChoices[index];
  }
  return { items, groups, select };
}
