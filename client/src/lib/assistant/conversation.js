import { publicAnswer } from "./guide.js";
import { compareProducts, fixTypos, shoppingStep } from "./shopping.js";
import { buildCollections, conversationalText, wantsCollections } from "./collections.js";
import { trainRecommendations } from "./recommend.js";

function languageFor(text, previous) {
  if (/[\u0900-\u097f]/.test(text)) return 2;
  if (/\b(bhai|namaste|shukriya|kaun|kya|kaise|hai|hain|hia|mujhe|muje|chahiye|chaiye|chahie|chiaye|kar do|liye|dikhao|dikha|aur|wale|wala|kitn\w*|batao|kaha\w*|naam|ka|ki|iska|iski|iske|mera|mein|daam)\b/.test(text)) return 1;
  return /\b(the|show|please|for|need|what|how|my|where|can|when)\b/.test(text) ? 0 : previous ?? 0;
}

// Only copy a count into the enquiry when the visitor supplied one. Don't
// turn model numbers, dates, phone numbers or budgets into order quantities.
function withoutCodesAndPrices(text) {
  return text.replace(/\b[a-z]{1,4}[-–—]\d+\b|\b(?:pc|pf|ap|ca|fc|wpw|mc|ic|w|medal)\s+\d+\b|(?:₹|rs\.?|inr|under|below|budget)\s*[\d,]+/g, " ");
}
function readCount(text) {
  const clean = withoutCodesAndPrices(text);
  const match = clean.match(/(?:^|\s)([1-9]\d{0,4})\s*(?:(?:gold|silver|bronze|cricket|school|custom|corporate|wooden|acrylic|metal|plastic|sports?|annual day)\s+){0,3}(?:troph(?:y|ies)|awards?|medals?|cups?|plaques?|mementos?|पीस|ट्रॉफी|मेडल|अवॉर्ड|pieces?\b|pcs?\b|units?\b|nos\b)/u)
    || clean.match(/(?:qty|quantity|count)\s*[:=]?\s*([1-9]\d{0,4})\b/)
    || clean.match(/(?:^|\s)([1-9]\d{0,4})\s*(?:chahiye|chaiye|chahie|chiaye|kar do|kardo|चाहिए|कर दो)(?:$|[.!?\s])/)
    || clean.match(/\b(?:i need|we need|mujhe|i want|we want)\s+([1-9]\d{0,4})\s+for\b/)
    || clean.match(/^\s*([1-9]\d{0,4})\s*$/);
  return match ? Number(match[1]) : undefined;
}

const choices = [/\b(first|1st|pehl[aei])\b|पहल[ाीे]/, /\b(second|2nd|(?:dus|doos)r[aei])\b|दूसर[ाीे]/, /\b(third|3rd|teesr[aei])\b|तीसर[ाीे]/];
const showMore = /^(?:show (?:me )?more(?: options)?|more(?: options)?|others|aur(?: bhi)?(?: dikhao| batao| options)?|और(?: दिखाओ)?)[.?! ]*$/;
const greeting = /^(?:help|can you help me|i need (?:some )?help|who are you|what are you|what can you do|what is your name|how are you|how r u|tum kaun ho|kaise ho|कैसे हो)$/;
const refinement = /^(gold(?:en)?|silver|bronze|red|blue|black|white|wooden|metal|acrylic|plastic|गोल्ड|सिल्वर|लकड़ी)(?: wale| wala| only| mein| ones| वाले)?[.?! ]*$/;
const finish = /\b(?:gold(?:en)?|silver|bronze|red|blue|black|white)\b|गोल्ड|सिल्वर/g;
const material = /\b(?:wooden|wood|metal|acrylic|plastic)\b|लकड़ी/g;
const noMatch = [
  "I couldn’t match that to our catalogue. Try an occasion, a material or a model code, like “cricket trophies” or “AP-9502”.",
  "Catalogue mein match nahi mila. Occasion, material ya model batao, jaise “cricket trophies” ya “AP-9502”.",
  "कैटलॉग में मेल नहीं मिला। अवसर, सामग्री या मॉडल लिखें, जैसे “क्रिकेट ट्रॉफी” या “AP-9502”।",
];

export function createGuide(products = [], categories = []) {
  const recommend = trainRecommendations(products, categories);
  const inactive = new Set(categories.filter(c => c.isActive === false).map(c => c.slug || c.id));
  const byId = new Map(products.filter(p => p.isActive !== false && !inactive.has(p.category)).map(p => [p.id, p]));
  const collections = buildCollections(categories, byId);

  function reply(input, previous = {}, { settings, currentId } = {}) {
    const raw = fixTypos(input.trim().toLowerCase());
    const lang = languageFor(raw, previous.lang);
    const text = raw.replace(/[०-९]/g, digit => String(digit.charCodeAt(0) - 0x0966));
    const context = { ...previous, lang };
    const answer = (message, link) => ({ message, link, context, ids: [] });
    const words = conversationalText(text);
    if ((!words && /\p{L}/u.test(text)) || greeting.test(words)) return { ...answer([
      "Hi, I’m the Award Arts guide. I can find awards and help with engraving, delivery and enquiries. What’s the occasion?",
      "Namaste! Kis occasion ke liye award chahiye? Jaise school ke liye medals ya office ke liye trophies.",
      "नमस्ते! किस अवसर के लिए अवॉर्ड चाहिए? जैसे स्कूल के लिए मेडल या ऑफिस के लिए ट्रॉफी।",
    ][lang]), browse: ["Show categories", "Categories dikhao", "कैटेगरी दिखाओ"][lang] };
    if (/^(?:thanks?|thank you|shukriya|धन्यवाद)[!?. ]*$/.test(text)) return answer([
      "You’re welcome! I’m here if you’d like to explore more designs.",
      "Khushi hui! Aur designs dekhne ho toh batao.",
      "खुशी हुई! और डिज़ाइन देखने हों तो बताइए।",
    ][lang]);

    const more = showMore.test(text);
    const index = choices.findIndex(pattern => pattern.test(text));
    const category = more ? previous.category : collections.select(words, previous, index);
    if (!category && !more && wantsCollections(words)) {
      const items = collections.items;
      if (!items.length) return answer(["The catalogue is unavailable right now.", "Abhi catalogue available nahi hai.", "अभी कैटलॉग उपलब्ध नहीं है।"][lang], ["/products", "Browse awards"]);
      const total = items.reduce((sum, item) => sum + item.count, 0);
      const message = [
        "We have " + total + " designs across " + items.length + " categories. Pick a category to see its designs.",
        "Hamare paas " + items.length + " categories mein " + total + " designs hain. Designs dekhne ke liye category chuno.",
        "हमारे पास " + items.length + " श्रेणियों में " + total + " डिज़ाइन हैं। डिज़ाइन देखने के लिए कोई श्रेणी चुनें।",
      ][lang];
      return { message, categories: items, ids: [], context: { lang, ids: [], categoryChoices: items.map(item => item.slug) } };
    }
    const info = category ? null : publicAnswer(text, lang, settings);
    const count = category ? undefined : readCount(text);
    const shown = previous.ids || (currentId ? [currentId] : []);
    if (index !== -1 && shown.length && !shown[index]) return answer(noMatch[lang], ["/products", "Browse awards"]);
    const thisOne = /\b(this one|this award|this trophy|this product|iska|iski|iske|ye wala)\b|इसका/.test(text);
    const models = category ? null : recommend(text, { modelsOnly: true, limit: 4 });
    const comparison = compareProducts(text, models, previous, byId, lang);
    if (comparison) return comparison;
    if (info && !["price", "custom", "details", "delivery"].includes(info.topic)) return answer(info.message, info.link);

    const step = !info && !models && !category && !more ? shoppingStep(text, previous, count, lang) : {};
    if (step.reply) return step.reply;
    const quantities = previous.quantities || {};
    if (!info && !models && /\b(trophy|trophies)\b|ट्रॉफी/.test(text) && /\bmedals?\b|मेडल/.test(text)) {
      const groups = ["trophy", "medal"].map((kind, i) => {
        const match = withoutCodesAndPrices(text).match(i ? /(?:^|\s)(\d{1,5})\s*(?:medals?\b|मेडल)/ : /(?:^|\s)(\d{1,5})\s*(?:trophy|trophies|ट्रॉफी)/);
        const quantity = Number(match?.[1]) || undefined;
        const products = recommend((step.occasion || "") + " " + kind, { quantity, limit: 1 });
        return { id: products[0]?.id, quantity };
      });
      if (groups.every(g => g.id)) {
        const ids = groups.map(g => g.id);
        const amounts = Object.fromEntries(groups.map(g => [g.id, g.quantity]));
        return { ids, quantities: amounts, context: { lang, ids, quantities: amounts, occasion: step.occasion },
          message: ["One of each for your event. Choose a design to request its quote.", "Dono options dekho. Quote ke liye design chuno.", "दोनों विकल्प देखें। कीमत जानने के लिए डिज़ाइन चुनें।"][lang] };
      }
    }
    const filter = previous.query && refinement.exec(text)?.[1];
    let query = more ? previous.query : step.query || text;
    if (filter) {
      const replace = filter.match(finish) ? finish : material;
      query = previous.query.replace(replace, "").trim() + " " + filter;
    }
    const excluded = more ? previous.seen : [];
    const named = /\b(troph\w+|awards?|medals?|cups?|plaques?|mementos?|cricket|sports?|corporate|acrylic|employee|wooden|school)\b|ट्रॉफी|मेडल|कप|अवॉर्ड/.test(text);
    const results = category
      ? (collections.groups.get(category) || []).filter(product => !excluded?.includes(product.id)).slice(0, 4)
      : models ?? (query && (more || !info || named) ? recommend(query, { excludeIds: excluded, limit: 4, quantity: more || filter ? previous.quantity : step.quantity }) : []);
    const useContext = !category && !more && models === null && shown.length && (
      thisOne || index !== -1 || (!results.length && !named && (count || info))
    );
    const ids = useContext
      ? (index === -1 ? shown : [shown[index]]).filter(id => byId.has(id))
      : results.slice(0, 3).map(p => p.id);
    if (!ids.length) {
      if (models && byId.size) return { ...answer(noMatch[lang], ["/products", "Browse awards"]), unanswered: true, context: { lang, ids: [] } };
      if (info) return answer(info.message, info.link);
      if (count) context.quantity = count;
      if (more && previous.query) return answer(["Those are all the matches. Try another design or occasion.", "Ye sabhi matches the. Koi aur design ya occasion batao.", "ये सभी मिलान थे। कोई और डिज़ाइन या अवसर बताएँ।"][lang], ["/products", "Browse awards"]);
      if (!byId.size) return answer(["The catalogue is unavailable right now. Please try again or contact our team.", "Abhi catalogue load nahi hua. Dobara try karo ya team se baat karo.", "अभी कैटलॉग नहीं खुला। फिर कोशिश करें या टीम से बात करें।"][lang], ["/contact", "Talk to our team"]);
      if (count && !shown.length) return answer(["Which award or occasion is this for?", "Kis occasion ke liye chahiye?", "किस अवसर के लिए चाहिए?"][lang]);
      return { ...answer(["I’m not sure about that yet. I can help you pick an award or compare two designs.", "Iska jawab abhi nahi mila. Award choose karne mein help karun?", "अभी इसका जवाब नहीं मिला। क्या अवॉर्ड चुनने में मदद करूँ?"][lang]), unanswered: true, options: ["Help me choose", "Show categories"] };
    }

    const quantity = count ?? (useContext && ids.length === 1 ? quantities[ids[0]] : undefined) ?? step.quantity ?? ((more || filter || useContext || !previous.ids || previous.ids.some(id => ids.includes(id))) ? previous.quantity : undefined);
    const occasion = more || filter || useContext || previous.guiding ? step.occasion || previous.occasion : step.occasion;
    const hasMore = useContext ? previous.hasMore && index === -1 : results.length > 3;
    const message = info?.message || [
      ids.length === 1 ? "Here’s the design. Open it for details or request a quote." : "These are my closest matches. Pick one to see details or request a quote.",
      ids.length === 1 ? "Ye design dekho. Enquire se iska quote maang sakte ho." : "Ye options dekho. Jo pasand aaye, us par Enquire se quote maang sakte ho.",
      ids.length === 1 ? "यह डिज़ाइन देखें। कीमत जानने के लिए Enquire चुनें।" : "ये विकल्प देखें। कीमत जानने के लिए डिज़ाइन के पास Enquire चुनें।",
    ][lang];
    return {
      ids, message: !info && !quantity && !more && occasion ? [
        "These could work for your event. How many do you need? You can also pick a design below.",
        "Ye designs aapke event ke liye kaise rahenge? Kitne pieces chahiye?",
        "आपके कार्यक्रम के लिए ये डिज़ाइन कैसे रहेंगे? कितने पीस चाहिए?",
      ][lang] : message, quantity, quantities: useContext && !count ? previous.quantities : undefined,
      link: info && ["delivery", "custom"].includes(info.topic) ? info.link : undefined,
      hasMore,
      context: {
        lang, ids, quantity, occasion, quantities: useContext && !count ? previous.quantities : undefined, query: useContext ? previous.query : query,
        category: useContext ? previous.category : category,
        seen: useContext ? previous.seen : [...(excluded || []), ...ids],
        hasMore,
      },
    };
  }
  return { reply, byId, labels: new Map(categories.map(c => [c.slug || c.id, c.name])) };
}
