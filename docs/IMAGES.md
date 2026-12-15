# Cloudinary originals and backend-independent browsing

All 94 checked-in website image files have been uploaded to Cloudinary. Each delivered original was downloaded and its SHA-256 compared with the source file; all matched byte for byte. The 625 existing product image URLs already point directly to Cloudinary. All 719 selected delivery URLs passed the audit in `output/cloudinary-image-audit.json`.

`shared/media/cloudinaryAssets.json` maps original local paths to versioned Cloudinary URLs and records their hashes, sizes and dimensions. Source images remain in `client/public` as originals/backups. Existing local asset URLs redirect to the corresponding CDN file, including old saved cart data. Credentials stay in the server environment and are never included in the manifest or frontend bundle.

## Quality and delivery

Original Cloudinary files remain intact. Delivery uses a smaller, separately uploaded lossless WebP only when it passes a full-resolution browser pixel comparison and is smaller than its source. `shared/media/losslessAssets.json` records source/delivery sizes, dimensions, the rendered RGBA hash and the delivered-file SHA-256. Files that cannot pass or cannot become smaller keep their original URL. There is no `q_auto`, downscaling, cropping or lossy re-encoding. Product zoom and thumbnails retain full resolution. Desktop hero photographs retain the highest existing desktop asset; mobile heroes retain the intentionally composed mobile originals.

Many original product JPEGs contain approximately 1.83 MB ICC profiles. Simply letting an image library convert those profiles can alter colours compared with the browser. The publishing script therefore reads the original through Chromium's colour-managed sRGB canvas, encodes those exact pixels losslessly, decodes the result through the same browser and requires identical RGBA hashes and dimensions. The Cloudinary download must also match the encoded file's SHA-256. Alpha differences fail the check and keep the original. Original archival bytes are not overwritten.

Speed comes from smaller lossless delivery files, direct CDN delivery, versioned URLs, caching, CDN preconnect, lazy-loaded photographs and 24-item pagination. The first product row, main product photograph and first hero get loading priority. The next hero downloads only after the visible photograph has loaded, then decodes before its dissolve. Connection speed still affects download time.

The owner's Delta Trophies site was checked both locally (`frontend/src/utils/getImageUrl.js`) and in its live JavaScript bundle. It uses `c_limit,f_auto,fl_progressive,q_auto:best` and 700×700 card limits, plus priority/lazy loading and a static catalogue. Those quality/size transformations are not copied here because the owner explicitly requires unchanged full-resolution image quality.

The completed batch has 630 smaller, pixel-verified delivery copies and 89 retained originals. Total source bytes were 1,384,935,974; selected delivery bytes are 185,308,794 (about 87% less across the dataset, not a promised page-load-time reduction). PC-309 changes from 2,239,215 to 205,208 bytes while retaining 409×735 pixels. The audit is `output/lossless-delivery-audit.json`. The original Delta live card settings delivered the same model at 202,560 bytes in the comparison request. A production test with browser API access blocked and the server API unavailable confirmed that public browsing and actual CDN images work with zero server-side backend requests.

## Render independence

The server renders existing public product/category pages from the published catalogue snapshot. The browser reads `/catalog/public.json` from the frontend host immediately. Render is only an optional, non-blocking background catalogue refresh. Existing catalogue pages and Cloudinary images therefore work while Render is unavailable. Newly added product/category URLs that have not been published yet can consult the live API on a cache miss. Login, enquiries, admin actions and other live business operations still require the backend.

The public catalogue contains only public product/category information. Successful live changes, including an empty catalogue, update the open browser when available. To include permanent catalogue changes in initial HTML, SEO and the sitemap, refresh and deploy the published snapshot:

```powershell
node client/scripts/refresh-seo-catalog.mjs
npm run catalog:publish
```

Commit the updated snapshot and deploy the client. `npm run dev` and `npm run build` in `client` automatically publish the static catalogue. `NEXT_PUBLIC_CATALOG_MODE=api` and `AWARD_ARTS_SSR_DATA_MODE=client` are test-only settings; leave both unset in production.

## Adding assets and verification

From the repository root, `npm run images:upload` uploads new/changed local files without overwriting older versions, verifies original bytes and updates the manifest. Use `cdnAsset(localPath)` for new references, or the exact URL from the manifest. Replace existing hardcoded CDN references when changing their source asset. Cloudinary upload credentials are read from `server/.env` or the server environment.

`node client/scripts/publish-lossless-images.mjs` creates and verifies delivery copies. Optional command-line directories can supply original catalogue files locally; each candidate must match the original Cloudinary ETag/MD5 before use, otherwise the actual original is downloaded. This avoids downloading unchanged multi-megabyte source files repeatedly. `LOSSLESS_WORKERS` can select 1–32 concurrent jobs (default 8). Jobs resume from verified `browser-pixels-v1` manifest entries. Local encoded caches are ignored by Git. Run `npm run catalog:publish` and deploy after updating the manifest. Credentials are server-side only.

`node client/scripts/verify-images.mjs` checks original URL delivery. After a normal production build, `node client/scripts/verify-media-offline.mjs` blocks browser API access, makes the server API unavailable, checks public routes and category filtering, and verifies real CDN image downloads. It does not send enquiries or mutate production data.
