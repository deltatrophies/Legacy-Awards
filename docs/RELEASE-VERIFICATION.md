# Release verification — 14 December 2026

Verified locally on Node.js 24 before pushing the release to `main`.

| Check | Result |
| --- | --- |
| Production Next.js build | Passed |
| JavaScript project compiler check | Passed |
| Backend tests | 89 passed across 17 files |
| Catalogue, SEO and browser-storage unit tests | 16 passed |
| Chromium browser tests | 34 passed |
| Product HTTP pages and identity/schema checks | All 625 passed |
| Public/private/error/pagination HTTP checks | 40 passed |
| Sitemap URLs | 654 unique public URLs |
| Production dependency audit | No reported vulnerabilities |
| Literal local image/font references | No missing runtime assets; the example image URL is an input placeholder |

## Fixes included

- Preserve verified product common names across cards, carts, enquiry snapshots and new order-request snapshots, retaining model codes and original product identity.
- Refresh default enquiry text/quantity when changing products without discarding customer edits.
- Search both enquiry products and order-request line items in the admin inbox.
- Handle malformed/full/blocked browser storage without crashing catalogue, authentication bootstrap or cart navigation. When persistent storage is blocked, the cart remains available only in the current tab.
- Refresh a server fallback catalogue in the browser and reset product error state when changing products.
- Read the WhatsApp shortcut number from configured public business settings.
- Export custom design previews with hosted logos using CORS-enabled image loading; report export failures without an uncaught exception.
- Supply server-rendered public content, route-specific SEO metadata, JSON-LD, crawlable pagination, accurate 404/noindex responses and a complete sitemap.
- Remove the extra hardcoded Award Arts Google-account verification token. Keep using the existing Award Arts property in the owner's `deltatrophies88` Search Console account; no duplicate indexing request was submitted.

## Scope and deployment

Browser tests use mock business API responses and do not submit real customer enquiries, orders or payments. Backend tests use isolated mocks. These checks do not certify hosted service uptime, external account verification, email/phone ownership or field Core Web Vitals.

Deploy both client and API, including the repository's `shared/` directory. The client uses Next.js output, not a `dist` directory. API credentials and exact business contact details remain environment/admin settings, not hardcoded guesses. Check the hosting deployment result after Git push before treating the release as live.

Commands are documented in [README](../README.md) and [SEO setup](SEO.md). Generated SEO evidence is under `output/seo/`; local screenshots and duplicate source-photo downloads are excluded from new commits.
