export function productLabel(product) {
  return product.modelCode ? `${product.name} (${product.modelCode})` : product.name;
}

export function productEnquiryHref(product, quantity) {
  return `/contact?product=${encodeURIComponent(productLabel(product))}&quantity=${quantity || ""}&productId=${encodeURIComponent(product.id)}#enquiry-form`;
}
