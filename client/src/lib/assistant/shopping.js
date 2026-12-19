const events = [
  ["sports day", /sports? day|खेल दिवस/],
  ["annual day", /annual day|वार्षिक/],
  ["corporate", /\b(office|company|corporate|employee)\b|ऑफिस|कंपनी/],
  ["school", /\bschool\b|स्कूल/],
  ["cricket", /\bcricket\b|क्रिकेट/],
];
const kinds = /(?:\b(?:troph(?:y|ies)|medals?|cups?|awards?|plaques?|mementos?|frames?)\b|ट्रॉफी|मेडल|अवार्ड)/g;

export function fixTypos(text) {
  return text.replace(/\b(?:trophey|trofi|trofy|trophee|torphy|tropies|tropihes|trohpies)\b(?![- ]?\d)/g, "trophy")
    .replace(/\bmed(?:el|le|al[l])s?\b(?![- ]?\d)/g, "medal");
}

export function shoppingStep(text, previous, count, lang) {
  const event = events.find(([, pattern]) => pattern.test(text))?.[0];
  const types = text.match(kinds);
  const start = /^(?:help me (?:choose|decide|pick)|find me an award|suggest something|kuch suggest karo|मदद करो)[.!?]*$/.test(text);
  const occasion = start ? undefined : event || (previous.occasion && (types || count || previous.guiding) ? previous.occasion : undefined);
  const quantity = count ?? (previous.guiding || !previous.ids || (!event && occasion) ? previous.quantity : undefined);
  const prompt = (messages, options) => ({
    reply: { message: messages[lang], options, ids: [], context: { lang, occasion, quantity, guiding: true, ids: [] } },
  });
  if (start) return prompt(["Let’s narrow it down. What are you celebrating?", "Kis event ke liye awards chahiye?", "किस अवसर के लिए अवॉर्ड चाहिए?"], ["School function", "Sports day", "Corporate event"]);
  if (event && !types && !/best|winner|employee|custom|wood|metal|acrylic|gold|silver|crystal|plastic/.test(text)) {
    if (event === "school") return prompt(["A school event! Is it annual day or sports day?", "School mein annual day hai ya sports day?", "स्कूल में वार्षिक समारोह है या खेल दिवस?"], ["Annual day", "Sports day"]);
    return prompt(["What would you like to present? You can include quantities too.", "Kya dena chahoge? Quantity bhi bata sakte ho.", "आप क्या देना चाहेंगे? संख्या भी बता सकते हैं।"],
      event === "corporate" ? ["Employee awards", "Plaques", "Trophies"] : ["Trophies", "Medals", "Trophies and medals"]);
  }
  const query = occasion && !event && types ? occasion + " " + text : text;
  return { occasion, quantity, query };
}

export function compareProducts(text, models, previous, byId, lang) {
  if (!/\b(compare|comparison|vs|versus|difference|better|farak|fark)\b|तुलना|अंतर/.test(text)) return;
  const shown = previous.ids || [];
  const positions = [...text.matchAll(/\b(first|second|third|1st|2nd|3rd|[123]|pehla|dusra|teesra)\b/g)]
    .map(([word]) => shown[/^(first|1|pehla)/.test(word) ? 0 : /^(second|2|dusra)/.test(word) ? 1 : 2]);
  const picks = models?.map(p => p.id) ?? (positions.length ? positions : shown.slice(0, 2));
  const ids = [...new Set(picks.filter(id => byId.has(id)))];
  if (ids.length !== 2) return { ids: [], context: { ...previous, lang }, message: [
    "Which two designs? Send both model codes together, or say “compare first and second” after a search.",
    "Dono model codes saath bhejo, ya results ke baad “compare first and second” likho.",
    "दोनों मॉडल कोड साथ भेजें या नतीजों के बाद “compare first and second” लिखें।",
  ][lang] };
  const quantity = ids.every(id => shown.includes(id)) ? previous.quantity : undefined;
  const quantities = ids.every(id => shown.includes(id)) ? previous.quantities : undefined;
  return { ids, quantity, quantities, compare: true, context: { lang, ids, quantity, quantities, occasion: previous.occasion }, message: [
    "Here’s how the two designs compare. Our team can confirm exact sizes and finishes.",
    "Dono designs dekho. Exact size aur finish team confirm kar degi.",
    "दोनों डिज़ाइन देखें। सही आकार और फ़िनिश की पुष्टि हमारी टीम करेगी।",
  ][lang] };
}
