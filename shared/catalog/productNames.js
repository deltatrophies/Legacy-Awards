import verifiedNames from "./productNames.json" with { type: "json" };

const normalize = value => String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
function imageModel(value) {
  try { return normalize(decodeURIComponent(new URL(value, "https://www.awardarts.in").pathname.split("/").pop()).replace(/\.[^.]+$/, "")); }
  catch { return ""; }
}

// Enrich public catalogue responses without changing database IDs, URLs, SKUs
// or the admin catalogue. Custom names entered by an admin take precedence.
export function withProductName(product) {
  const match = verifiedNames[product?.id];
  if (!match || product.category !== match.category || imageModel(product.image) !== normalize(match.modelCode)) return product;
  const modelCode = product.modelCode || match.modelCode;
  if (normalize(product.name) !== normalize(match.modelCode)) return { ...product, modelCode };
  const description = String(product.description || "");
  const defaultDescription = `${product.name} is available for customized awards and recognition requirements.`;
  return { ...product, name: match.name, modelCode, description: description.startsWith(defaultDescription) ? match.name + description.slice(String(product.name).length) : product.description };
}
