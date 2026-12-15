# Award Arts SEO

Implemented for the canonical website **https://www.awardarts.in**. Deploy both the client and server from the repository, including the shared/ directory. The Git commit contains the application changes; live release status must be checked separately.

## Coverage

- All 625 current products retain the verified Delta common names and original image/model identity. Unique metadata includes the common name and model; cards still show the common name only.
- All 13 collections, the catalogue, homepage, story, contact, custom studio, seven journal articles and three policy pages have canonical URLs, relevant titles, descriptions and sharing metadata.
- Public product/catalogue content and JSON-LD render on the server. Public screens do not wait behind a React streaming fallback. A no-JavaScript stylesheet exposes existing animation content and removes the loading overlay.
- JSON-LD: Organization, WebSite, WebPage/AboutPage/ContactPage, BreadcrumbList, Product, CollectionPage/ItemList and Article, where appropriate. There are no invented prices, offers, stock claims, ratings, reviews or publication dates.
- Product aliases use the actual name, relevant sport/occasion and collection. They support catalogue search and naturally phrased metadata. There are no hidden keyword paragraphs or keyword meta tags. The per-product audit is `output/seo/product-seo-audit.json`.
- Each paginated catalogue page has crawlable previous/next anchors and its own canonical/title. Category filters continue to reuse the mounted catalogue without resetting the viewport.
- Invalid public routes, missing products/categories/articles and out-of-range pages return HTTP 404. If the API is unavailable, an unknown product returns a temporary error rather than a false cached 404.
- `/sitemap.xml` is served by Next, includes all 654 current public URLs and product/article images, and refreshes every five minutes. Private/account/cart/admin URLs are excluded. `lastmod` appears only when a real product update date exists.
- `/robots.txt` allows public pages/assets, excludes API endpoints and points to the sitemap. Private routes have both noindex metadata and an X-Robots-Tag header. They remain crawlable so search engines can see noindex.
- The apex `awardarts.in` permanently redirects to the canonical www hostname. Existing legacy-domain redirects remain.
- The owner-confirmed address is Street No. 4, Grand Trunk Rd, Janta Colony, Suranussi, Jalandhar, Punjab 144008. Contact, footer, admin defaults, API defaults and Organization/Place structured data share this location and the supplied Google Maps link. Old saved city-only/Delhi defaults are upgraded when read; deliberate future admin address changes remain supported. Phone and business hours are not invented for structured data.

## Catalogue freshness

Server rendering uses the checked-in public catalogue snapshot so existing pages and image URLs never wait for Render. Browser catalogue loading starts from the frontend-hosted public JSON, then optionally refreshes from the live API without blocking photographs. A successful empty live response stays empty in the browser. Unpublished product/category/page misses can consult the API before returning 404. The initial HTML and sitemap reflect the published snapshot until its next deployment. No admin/authentication data is stored in this snapshot. See `docs/IMAGES.md` for the media delivery architecture.

After catalogue updates, refresh the published snapshot before the next deployment:

```powershell
node client/scripts/refresh-seo-catalog.mjs
npm run catalog:publish
```

The optional `AWARD_ARTS_API_ORIGIN` selects a different public API origin. Leave `AWARD_ARTS_SSR_DATA_MODE` and `NEXT_PUBLIC_CATALOG_MODE` unset in production: their client/api overrides exist only for Playwright tests that mock browser API requests.

## Google Search Console — use the existing Delta Trophies account

The owner confirmed that Award Arts is already managed/indexed through the **deltatrophies88** Google account. Continue using that existing property. A second property was only opened under the Award Arts Google account; no indexing request or sitemap submission was made there, and verification was not completed. Its extra hardcoded verification token has been removed before deployment. `GOOGLE_SITE_VERIFICATION` accepts the existing owner’s token if their verification method needs an HTML tag; no token is guessed or automatically assigned to another account.

Once this code is live:

1. Open the existing Award Arts property in the **deltatrophies88** Search Console account.
2. Retain its current ownership-verification method. If it uses an HTML tag, configure that account’s real token as `GOOGLE_SITE_VERIFICATION` and verify it remains in the live homepage head.
3. Submit `https://www.awardarts.in/sitemap.xml` in Sitemaps.
4. Inspect the homepage and representative product/category/article URLs; request indexing where appropriate.
5. Review indexing exclusions, crawl errors, search queries, clicks/impressions and Core Web Vitals after Google has collected data. Local browser tests are not field Core Web Vitals measurements.

The optional `BING_SITE_VERIFICATION` setting supports a real Bing ownership token if provided. No Bing property has been claimed or verified by this work.

## Google Business Profile — pending actual business details

The setup screen was opened. A public listing was **not created or verified**. The owner has now supplied the exact address/PIN and the existing Delta Trophies Maps location: https://maps.app.goo.gl/ATQng1wMTxU9D1wc9. Any profile setup still needs the public phone, opening hours, and confirmation whether Award Arts is a separately signed business or the same operation as Delta Trophies. Search for an existing profile before creating one to avoid a duplicate. Complete Google's offered verification method using the real premises/contact information.

Use the real business name, the appropriate trophy/award business category, the canonical website, accurate contact details and original shop/product photographs. Ask actual customers for honest reviews; do not fabricate reviews or mass-create directory links. Add social/profile links to Organization metadata only after ownership and the URLs are confirmed.

## Validation

```powershell
npm run build
npm run typecheck
npm run test:unit
npm test
npm run seo:verify
```

The local SEO audit starts temporary servers on ports 4174/4175, uses a read-only public catalogue fixture and closes them afterwards. It verifies initial HTML/head metadata, canonical URLs, JSON-LD, HTTP statuses, private noindex, all product pages, the sitemap, browser pagination/category changes and no-JavaScript visibility. It does not submit real enquiries or modify production data.

Evidence: `output/seo/before-audit.json`, `after-audit.json`, `product-seo-audit.json`, and `product-desktop.png`. Browser regression tests cover loading, scroll preservation, category navigation, product names/details, carts, hosted-logo preview downloads, configured WhatsApp links and admin product-enquiry identity. Ranking and indexing remain Google's decisions; no placement or indexing deadline is promised.

References: [Google JavaScript SEO](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics), [pagination](https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading), [product structured data](https://developers.google.com/search/docs/appearance/structured-data/product-snippet), [spam policies](https://developers.google.com/search/docs/essentials/spam-policies).
