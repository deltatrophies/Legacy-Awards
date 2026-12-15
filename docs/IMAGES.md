# Cloudinary originals and backend-independent browsing

All 94 checked-in website image files have been uploaded to Cloudinary. Each delivered original was downloaded and its SHA-256 compared with the source file; all matched byte for byte. The 625 existing product image URLs already point directly to Cloudinary. All 719 unique URLs passed the delivery audit in `output/cloudinary-image-audit.json`.

`shared/media/cloudinaryAssets.json` maps original local paths to versioned Cloudinary URLs and records their hashes, sizes and dimensions. Source images remain in `client/public` as originals/backups. Existing local asset URLs redirect to the corresponding CDN file, including old saved cart data. Credentials stay in the server environment and are never included in the manifest or frontend bundle.

## Quality and delivery

Images use the original Cloudinary URLs, with no `q_auto`, `f_auto`, resize, crop or recompression transformation. Product zoom and thumbnails use the same original file. Desktop hero photographs use the highest existing desktop asset; mobile heroes retain the intentionally composed mobile originals. Logo transparency and colours are preserved.

Speed comes from direct CDN delivery, content-versioned URLs, browser caching, CDN preconnect, lazy-loaded catalogue photographs, 24-item pagination, priority loading for the first hero and pre-decoding the next hero before its dissolve. These settings preserve the original image bytes; original file sizes and a visitor's connection still affect download time.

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

`node client/scripts/verify-images.mjs` checks original URL delivery. After a normal production build, `node client/scripts/verify-media-offline.mjs` blocks browser API access, makes the server API unavailable, checks public routes and category filtering, and verifies real CDN image downloads. It does not send enquiries or mutate production data.
