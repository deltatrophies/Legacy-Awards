import { BUSINESS_EMAIL, BUSINESS_PHONE, resolveBusinessLocation } from "../../config/business.js";

// The assistant can only reply from the public policies below and the active
// catalogue. Keep these short answers in sync with the linked source pages.
const topics = [
  {
    id: "about", phrases: "about award arts|about your company|your story|about your business|who is award arts|company ke baare|कंपनी के बारे",
    link: ["/about", "Our story"],
    answers: [
      "Award Arts has been making trophies, medals, plaques and personalised awards since 2001. We’re based in Jalandhar, Punjab, and serve customers across India.",
      "Award Arts 2001 se trophies, medals, plaques aur personalised awards bana raha hai. Hum Jalandhar, Punjab mein hain aur poore India mein deliver karte hain.",
      "अवॉर्ड आर्ट्स 2001 से ट्रॉफी, मेडल, प्लाक और व्यक्तिगत अवॉर्ड बना रहा है। हम जालंधर, पंजाब से पूरे भारत में डिलीवरी करते हैं।",
    ],
  },
  {
    id: "tracking", phrases: "track|tracking|status|my order|my enquiry|mera order|मेरी इन्क्वायरी|ऑर्डर स्टेटस|ट्रैक",
    link: ["/account/enquiries", "My enquiries"],
    answers: [
      "You can check saved enquiries on this device or in your account. For a shipment update, share your reference with our team.",
      "Apni saved enquiries yahan check karo. Shipment ki update ke liye team ko apna reference do.",
      "इस डिवाइस या अपने अकाउंट में सेव की हुई पूछताछ यहाँ देखें। शिपमेंट की जानकारी के लिए टीम को अपना रेफ़रेंस दें।",
    ],
  },
  {
    id: "returns", phrases: "return|returns|refund|replace|replacement|broken|damaged|cancel|exchange|wapas|वापस|खराब|रिटर्न|रिफंड",
    link: ["/returns", "Returns policy"],
    answers: [
      "Request a return within 7 days for unopened, undamaged stock items. Approved custom pieces are generally final once made. For damage, contact our team.",
      "Unopened aur undamaged stock items ke liye 7 din mein return request karo. Approved custom awards banne ke baad usually return nahi hote. Damage ho to team se baat karo.",
      "बिना खोले, सही हालत वाले स्टॉक आइटम के लिए 7 दिन में रिटर्न माँगें। मंज़ूरी के बाद बने कस्टम अवॉर्ड आम तौर पर वापस नहीं होते। नुकसान हो तो टीम से बात करें।",
    ],
  },
  {
    id: "location", phrases: "address|location|directions|map|visit|showroom|where are you|where is your shop|kahan ho|kaha hai shop|kidhar|pata kya|पता|कहाँ|दुकान|लोकेशन",
    answers: ["Visit us at ", "Hamara address hai ", "हमारा पता है "],
  },
  {
    id: "contact", phrases: "contact|whatsapp|phone|call|email|human|talk to someone|talk to your team|agent|support|baat karni|बात करनी|संपर्क|फ़ोन|फोन|नंबर|timings|opening hours|open today|kab khula|कब खुला",
    link: ["/contact", "Contact our team"],
    answers: ["Reach our team at ", "Hamari team se yahan baat karo — ", "हमारी टीम से संपर्क करें — "],
  },
  {
    id: "delivery", phrases: "shipping|delivery|deliver|dispatch|courier|express|urgent|rush order|arrive|how long|how soon|by tomorrow|kitne din|kab tak|jaldi|kab milega|कब मिलेगा|कितने दिन|डिलीवरी|जल्दी",
    link: ["/shipping", "Shipping policy"],
    answers: [
      "Standard delivery takes 5–10 business days depending on location. Share your city and event date in the enquiry so our team can confirm production time and rush options.",
      "Standard delivery mein location ke hisaab se 5–10 working days lagte hain. Enquiry mein city aur event date likho. Production time aur express options team confirm karegi.",
      "जगह के हिसाब से सामान्य डिलीवरी में 5–10 कार्यदिवस लगते हैं। शहर और इवेंट की तारीख पूछताछ में लिखें। टीम बनाने का समय और एक्सप्रेस विकल्प बताएगी।",
    ],
  },
  {
    id: "price", phrases: "price|prices|pricing|quote|quotation|rate|cost|how much|budget|discount|cheap|affordable|rupees|kitne ka|kitna hai|kitne ki|kitna padega|kitna hoga|daam|paisa|paise|kimat|कीमत|दाम|कितने का|रेट|भाव|प्राइस",
    link: ["/contact#enquiry-form", "Request a quote"],
    answers: [
      "Our team quotes for the design, quantity and personalisation you choose. Select an award and send an enquiry for an exact price.",
      "Price design, quantity aur customisation par depend karta hai. Award select karke enquiry bhejo, team exact quote degi.",
      "कीमत डिज़ाइन, मात्रा और कस्टमाइज़ेशन पर निर्भर करती है। अवॉर्ड चुनकर पूछताछ भेजें, टीम सही कीमत बताएगी।",
    ],
  },
  {
    id: "custom", phrases: "logo|engrave|engraving|personalise|personalize|customise|customize|customisation|customization|custom design|printing|inscription|naam|लोगो|नाम|प्रिंट|खुदाई",
    link: ["/custom", "Custom Studio"],
    answers: [
      "We can personalise awards with names, logos and messages. Send your artwork and the model you like so the team can confirm the finish.",
      "Naam, logo aur message add karwa sakte ho. Enquiry mein artwork aur model bhejo, team finish confirm karegi.",
      "नाम, लोगो और संदेश जुड़वा सकते हैं। मॉडल के साथ अपनी डिज़ाइन फ़ाइल भेजें, टीम फ़िनिश की पुष्टि करेगी।",
    ],
  },
  {
    id: "details", phrases: "size|height|dimension|dimensions|material|stock|available|availability|minimum order|minimum quantity|moq|bulk order|payment|enquiry|inquiry|order now|buy|order karna|खरीदना|साइज़|साइज|स्टॉक|भुगतान",
    link: ["/contact#enquiry-form", "Make an enquiry"],
    answers: [
      "Choose Enquire on an award and include your requirements. Our team will confirm sizes, availability and ordering details with you.",
      "Award par Enquire dabao aur apni requirements likho. Size, availability aur order details team confirm karegi.",
      "अवॉर्ड पर Enquire चुनें और अपनी ज़रूरत लिखें। हमारी टीम साइज़, उपलब्धता और ऑर्डर की जानकारी देगी।",
    ],
  },
];

// Fit a nearest-example classifier on short intent phrases. Character trigrams
// handle misspellings (e.g. "delivry"). Short or ambiguous words need an exact hit.
const words = text => text.toLowerCase().match(/[\p{L}\p{M}]+/gu) || [];
const grams = word => {
  const padded = " " + word + " ";
  return new Set(Array.from({ length: word.length }, (_, i) => padded.slice(i, i + 3)));
};
const examples = topics.flatMap(topic => topic.phrases.split("|").map(example => ({
  topic, example, features: /^[a-z]{6,}$/.test(example) ? grams(example) : null,
})));

function classify(text) {
  const tokens = words(text);
  const padded = " " + tokens.join(" ") + " ";
  const exact = examples.find(({ example }) => padded.includes(" " + example + " "));
  if (exact) return exact.topic;
  let best = 0.68, match;
  for (const token of tokens) {
    if (!/^[a-z]{6,}$/.test(token)) continue;
    const features = grams(token);
    for (const example of examples) {
      if (!example.features || Math.abs(token.length - example.example.length) > 2) continue;
      const common = [...example.features].filter(gram => features.has(gram)).length;
      const score = 2 * common / (example.features.size + features.size);
      if (score > best) { best = score; match = example.topic; }
    }
  }
  return match;
}

export function publicAnswer(text, language, settings = {}) {
  const topic = classify(text);
  if (!topic) return null;
  let message = topic.answers[language];
  let link = topic.link;
  if (topic.id === "location") {
    const { address, mapUrl } = resolveBusinessLocation(settings);
    message += address;
    link = /^https:\/\//.test(mapUrl) ? [mapUrl, "Open map"] : ["/contact", "Directions"];
  }
  if (topic.id === "contact") {
    message += [BUSINESS_PHONE, settings.email || BUSINESS_EMAIL, settings.timings].filter(Boolean).join(" · ");
  }
  return { topic: topic.id, message, link };
}
