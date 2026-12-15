import assets from "./cloudinaryAssets.json" with { type: "json" };
import lossless from "./losslessAssets.json" with { type: "json" };

// Lossless copies retain the original dimensions and verified decoded pixels.
// Originals stay available; unknown/new images fall back to their source URL.
export function cdnAsset(url) {
  if (typeof url !== "string") return url;
  const original = assets[url]?.url || url;
  const copy = lossless[original];
  return copy?.algorithm === "browser-pixels-v1" && copy.verified ? copy.url : original;
}

export function withCdnImages(product) {
  if (!product) return product;
  return { ...product, image: cdnAsset(product.image), images: product.images?.map(image => typeof image === "string" ? cdnAsset(image) : { ...image, url: cdnAsset(image.url) }) };
}
