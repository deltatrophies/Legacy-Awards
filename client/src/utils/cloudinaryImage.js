import { cdnAsset } from "../../../shared/media/assets.js";

export function optimizedImage(url) { return cdnAsset(url); }

export function squareThumbnail(url) { return cdnAsset(url); }

// Keep the original bytes and resolution, including in zoom and thumbnails.
// Speed comes from direct CDN delivery, caching and lazy loading, not q_auto.
export function responsiveImageProps(url) { return { src: cdnAsset(url) }; }
