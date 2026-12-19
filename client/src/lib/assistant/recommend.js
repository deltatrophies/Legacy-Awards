import { orderFeaturedProducts } from "../../utils/featuredCatalog.js";

// Normalise intent, not product names. The caller always gets the original records.
const aliases = new Map();
for (const line of [
  "trophy trophies trophys troophy trophi trofee ट्रॉफी ट्राफी ट्रॉफियां ट्रॉफियाँ",
  "award awards awarrds अवार्ड अवॉर्ड पुरस्कार सम्मान",
  "medal medals padak मेडल मेडल्स पदक", "cup cups कप", "plaque plaques प्लाक",
  "memento mementos momento momentos स्मारिका", "frame frames framed फ्रेम",
  "plate plates प्लेट", "metal metallic धातु मेटल", "plastic प्लास्टिक",
  "wooden wood lakdi लकड़ी वुडन", "acrylic एक्रेलिक एक्रिलिक ऐक्रेलिक",
  "gold golden sona sone गोल्ड सोना सुनहरा", "silver chandi सिल्वर चांदी चाँदी",
  "bronze कांस्य", "crystal क्रिस्टल", "fibre fiber फाइबर", "brass पीतल",
  "red लाल", "blue नीला", "black काला", "white सफेद",
  "corporate company office business कॉर्पोरेट कंपनी ऑफिस",
  "employee employees staff karmchari कर्मचारी स्टाफ एम्प्लॉयी",
  "best sarvashreshth सर्वश्रेष्ठ बेस्ट", "school schools skool स्कूल विद्यालय",
  "student students बच्चे बच्चों छात्र", "annual yearly saalana salana वार्षिक सालाना",
  "function समारोह उत्सव", "day दिवस", "sports sport games khel खेल स्पोर्ट्स",
  "cricket kriket क्रिकेट", "football soccer फुटबॉल", "hockey हॉकी",
  "basketball बास्केटबॉल", "badminton बैडमिंटन", "kabaddi kabadi कबड्डी",
  "competition contest प्रतियोगिता", "tournament टूर्नामेंट टूर्नामेन्ट",
  "winner winners vijeta विजेता", "championship championships चैंपियनशिप",
  "appreciation आभार", "custom personalised personalized customised customized कस्टम",
  "accessory accessories parts component", "base bases बेस", "badge badges बैज",
  "pin pins", "figure figures", "keyring keyrings", "ribbon ribbons रिबन",
]) {
  const terms = line.split(" ");
  for (const word of terms) aliases.set(word, terms[0]);
}
const ignore = new Set("a an and for of the in on to is it at with me i my are or you your show please also name model models day price prices quote order contact delivery".split(" "));
const parts = new Set("medal pin badge figure accessory base knob keyring".split(" "));
const specificTypes = new Set("cup plate plaque frame memento".split(" "));
const attributes = [
  new Set("gold silver bronze black white red blue".split(" ")),
  new Set("wooden acrylic metal plastic fibre brass crystal iron steel".split(" ")),
  new Set("cricket football volleyball chess basketball badminton kabaddi tennis hockey swimming".split(" ")),
];
const tokens = text => (String(text || "").toLowerCase().match(/[\p{L}\p{M}]+/gu) || [])
  .map(word => aliases.get(word) || word).filter(word => !ignore.has(word) && word.length > 1);
const unique = values => [...new Set(values)];

// Use the catalogue itself as the code dictionary. Longest first distinguishes
// PLASTIC MEDAL 01 from MEDAL 01, even inside sentences with other numbers.
const codeTokens = text => text.match(/[\p{L}\p{M}]+|\d+/gu) || [];
const units = new Set("piece pieces pc pcs units players students trophy trophies cups awards medals badges sets chahiye चाहिए नग पीस".split(" "));
function modelLookup(products) {
  const models = new Map(), prefixes = new Set(), numbered = new Set();
  let longest = 0;
  for (const product of products) {
    if (!product.modelCode) continue;
    const code = product.modelCode.toLowerCase();
    const words = codeTokens(code);
    models.set(words.join(" "), product);
    if (/^[a-z]+-\d+$/.test(code)) prefixes.add(words[0]);
    if (/^\d+$/.test(words.at(-1))) numbered.add(words.slice(0, -1).join(" "));
    longest = Math.max(longest, words.length);
  }
  return text => {
    const words = codeTokens(text), found = [];
    for (let i = 0; i < words.length; i++) {
      for (let end = Math.min(i + longest, words.length); end > i; end--) {
        const product = models.get(words.slice(i, end).join(" "));
        if (!product) continue;
        // "Crystal trophies" is a collection search, while "model CRYSTAL"
        // refers to the single accessory actually sold under that code.
        if (end === i + 1) {
          const explicit = ["code", "model"].includes(words[i - 1]);
          const quoted = ["price", "quote", "of", "for"].includes(words[i - 1]) && (!words[end] || ["for", "price"].includes(words[end]));
          if (!explicit && !quoted) continue;
        }
        // "cricket 10 trophies" is a quantity, not the CRICKET 10 figure.
        if (!prefixes.has(words[i]) && /^\d+$/.test(words[end - 1]) && units.has(words[end])) continue;
        found.push(product);
        i = end - 1;
        break;
      }
    }
    if (found.length) return unique(found);
    const askedCode = text.match(/\b(?:price of|model|code)\s+([a-z ]+?)\s+(\d+)\b(?:\s+(\w+))?/);
    if (askedCode && numbered.has(askedCode[1]) && !units.has(askedCode[3])) return [];
    const unknown = [...text.matchAll(/\b([a-z]{1,4})([ -]*)\d+\b/g)]
      .some(([, prefix, separator]) => prefixes.has(prefix) || separator.includes("-") || !separator);
    return unknown ? [] : null;
  };
}

// One missing, extra, substituted or transposed letter. Never fuzz model numbers.
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i + (a.length > b.length)) === b.slice(i + (b.length > a.length));
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

export function trainRecommendations(products, categories = []) {
  const groups = new Map(categories.map(group => [group.slug || group.id, group]));
  const active = products.filter(p => p.isActive !== false && groups.get(p.category)?.isActive !== false);
  const counts = new Map(), lookup = modelLookup(active);
  const docs = orderFeaturedProducts(active).map(product => {
    const accessory = product.category === "bases-and-accessories";
    const weights = new Map();
    const add = (value, weight) => {
      for (const word of tokens(value)) weights.set(word, Math.max(weight, weights.get(word) || 0));
    };
    add(product.name, 4);
    if (!accessory) add(groups.get(product.category)?.name?.replace(/\(.*?\)/g, ""), 3);
    add(product.searchTerms?.join(" "), 1);
    for (const word of weights.keys()) counts.set(word, (counts.get(word) || 0) + 1);
    return { product, weights, accessory, title: tokens(product.name).join(" ") };
  });

  // Fit inverse document frequency once per catalogue. A specific term such as
  // "cricket" carries more information than words common to hundreds of awards.
  const idf = new Map([...counts].map(([word, count]) => [word, 1 + Math.log((docs.length + 1) / (count + 1))]));
  const vocabulary = [...idf.keys()].filter(word => /^[a-z]{4,}$/.test(word));
  const correct = word => idf.has(word) ? word : /^[a-z]{5,}$/.test(word) && vocabulary.find(candidate => near(word, candidate));
  return (query, { excludeIds = [], limit = 3, modelsOnly = false, quantity } = {}) => {
    const text = String(query || "").trim().toLowerCase().replace(/[–—‑]/g, "-");
    const excluded = new Set(excludeIds);
    const allowed = product => product && !excluded.has(product.id);
    if (!text || limit <= 0) return [];
    const models = lookup(text);
    if (models) return models.filter(allowed).slice(0, limit);
    // null distinguishes ordinary conversation from a specific, unknown code ([]).
    if (modelsOnly) return null;

    const unbranded = text.replace(/\b(?:awards? arts|delta trophies)\b/g, "").trim();
    const words = tokens(unbranded);
    const terms = unique(words.map(correct).filter(Boolean));
    if (!terms.length && (unbranded === text || words.length > 0)) return [];
    const hasPart = terms.some(word => parts.has(word)) || (terms.includes("ribbon") && !terms.includes("cup"));
    const types = terms.filter(word => (hasPart ? parts : specificTypes).has(word));
    if (hasPart && !types.length) types.push("ribbon");
    // A silver medal request must never be padded with gold or bronze medals.
    const filters = [types, ...attributes.map(group => terms.filter(word => group.has(word)))].filter(group => group.length);
    const eligible = docs.filter(({ product, weights, accessory }) => allowed(product) && (!quantity || !(product.minOrder > quantity)) &&
      (hasPart || !accessory) && filters.every(group => group.some(word => weights.has(word))));
    if (terms.every(word => word === "award" || word === "trophy")) {
      return eligible.filter(doc => !terms.includes("trophy") || doc.weights.has("trophy")).slice(0, limit).map(doc => doc.product);
    }
    const ranked = [];
    const phrase = terms.join(" ");
    for (const { product, weights, title } of eligible) {
      let score = 0;
      for (const term of terms) score += (weights.get(term) || 0) * idf.get(term);
      if (title === phrase) score *= 1.5;
      if (score > 0) ranked.push({ product, score });
    }
    return ranked.sort((a, b) => b.score - a.score).slice(0, limit).map(row => row.product);
  };
}
