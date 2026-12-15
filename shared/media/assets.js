import assets from "./cloudinaryAssets.json" with { type: "json" };

// These are versioned, byte-verified originals, never transformation URLs.
export function cdnAsset(url) {
  return typeof url === "string" ? assets[url]?.url || url : url;
}

export function withCdnImages(product) {
  if (!product) return product;
  return { ...product, image: cdnAsset(product.image), images: product.images?.map(image => typeof image === "string" ? cdnAsset(image) : { ...image, url: cdnAsset(image.url) }) };
}
