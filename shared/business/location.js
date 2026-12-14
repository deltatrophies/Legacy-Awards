export const BUSINESS_ADDRESS = "Street No. 4, Grand Trunk Rd, Janta Colony, Suranussi, Jalandhar, Punjab 144008";
export const BUSINESS_MAP_URL = "https://maps.app.goo.gl/ATQng1wMTxU9D1wc9";
export const BUSINESS_POSTAL_ADDRESS = Object.freeze({
  "@type": "PostalAddress",
  streetAddress: "Street No. 4, Grand Trunk Rd, Janta Colony, Suranussi",
  addressLocality: "Jalandhar",
  addressRegion: "Punjab",
  postalCode: "144008",
  addressCountry: "IN",
});

const previousDefaults = new Set(["", "Jalandhar, Punjab, India", "B-14, Okhla Phase II, New Delhi - 110020"]);

// Upgrade old saved defaults as well as new installations. Deliberate future
// address changes in admin settings keep their corresponding map link.
export function resolveBusinessLocation(settings = {}) {
  const address = String(settings.address || "").trim();
  if (previousDefaults.has(address)) return { address: BUSINESS_ADDRESS, mapUrl: BUSINESS_MAP_URL };
  return { address, mapUrl: settings.mapUrl || (address === BUSINESS_ADDRESS ? BUSINESS_MAP_URL : "") };
}
