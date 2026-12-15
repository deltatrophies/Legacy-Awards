import { cdnAsset } from "../../../shared/media/assets.js";

export function optimizedImage(url) { return cdnAsset(url); }

export function squareThumbnail(url) { return cdnAsset(url); }

// No resize or lossy quality transformation, including in zoom and thumbnails.
// Verified lossless files discard bulky metadata without losing image detail.
export function responsiveImageProps(url) { return { src: cdnAsset(url) }; }
