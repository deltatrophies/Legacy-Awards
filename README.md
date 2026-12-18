# Award Arts

Production-oriented React storefront and Node.js API. The API owns authentication, catalog data, quote pricing, enquiries, file uploads, and order requests.

## Stack

- React 19 + Next.js 16 (App Router)
- Node.js + Express 5
- MongoDB Atlas + Mongoose
- Cloudinary for artwork and inquiry attachments
- Signed Razorpay callbacks for historical payments only; new checkout is disabled
- Zod 4 validation, JWT rotation, Helmet, CORS, rate limiting, request IDs, and structured logs

## Local setup

1. Install Node.js 20.19 or newer (Node.js 24 is used for local verification).
2. From the repository root, copy `server/.env.example` to `server/.env` if it does not already exist, and configure MongoDB and JWT secrets. Never commit `.env`.
3. Install packages with `npm install` (or `npm ci` for a clean install from the lockfile).
4. Run both applications with `npm run dev`.

The storefront runs on `http://127.0.0.1:3000`; Next.js proxies `/api` to the API on `http://127.0.0.1:5000`. Keep the terminal open; press `Ctrl+C` to stop both services. Existing configured environment files can be reused without copying the examples over them.

For this Windows checkout:

```powershell
cd D:\AwardsArts
npm install
npm run dev
```

Leave `NEXT_PUBLIC_API_URL` empty to use the same-origin API proxy. Set `AWARD_ARTS_API_ORIGIN` in the client environment only when using a different backend. The development proxy defaults to the local API; production defaults to the Render API.

To run each application independently, open two terminals:

```powershell
# Terminal 1: backend
cd D:\AwardsArts\server
npm run dev
```

```powershell
# Terminal 2: frontend
cd D:\AwardsArts\client
npm run dev
```

The backend listens on port 5000 and the frontend opens at `http://127.0.0.1:3000`. Each terminal controls only its own application. Start both to use the catalogue and account features.

## Award Arts guide

Click the waving character at the bottom right and try “school annual day ke liye 50 medals”, then “silver wale”. The guide matches the public catalogue in the browser using product names, model codes, categories and search terms. It loads on first use and can search the published catalogue while the API is asleep. New public products are picked up on catalogue refresh. Refresh the published snapshot for the same coverage when the API is offline.

The guide uses local search and preset responses. It does not need an AI provider account or store transcripts. Update public policy answers and language examples in `client/src/lib/assistant/guide.js` when the linked pages change. Keep private data out of this client code. The Enquire link opens the regular contact form with the product and quantity for the customer to review. Only submitting the form sends the enquiry to the team.

## Commands

```bash
npm run dev          # frontend and API
npm run dev:client   # frontend only
npm run dev:server   # API only
npm run build        # production frontend bundle
npm start            # API only (also used by Render)
npm run preview      # built Next.js frontend; run the API separately
npm run seed         # idempotent default coupon seed
npm test             # backend automated tests
npm run test:unit    # catalogue, award guide, SEO and browser-storage unit checks
npm run typecheck    # compiler check using the JavaScript project config
npm run test:e2e     # browser checks; starts API and built frontend
npm run smoke        # read-only database, catalog and inbox checks
npm run seo:verify   # public-page/SEO checks against temporary local servers
npm run seo:refresh  # refresh the public fallback catalogue snapshot
```

Before the first browser test run, install its browser with `npm exec --workspace client -- playwright install chromium`. Browser tests use ports 5000 and 4173 and require the configured MongoDB connection. `npm run smoke` is read-only; it does not create business records or uploads.

Create the first admin without saving its password in a file:

```powershell
$env:ADMIN_EMAIL="admin@example.com"
$env:ADMIN_PASSWORD="a-strong-one-time-password"
npm run admin:create
Remove-Item Env:ADMIN_PASSWORD
```

## Project structure

```text
client/
  public/        static storefront assets
  src/           React components, pages, services, data, and styles
  package.json   frontend-only dependencies and commands
server/
  scripts/       operational smoke checks
  src/common/    shared errors, middleware, and utilities
  src/config/    environment, MongoDB, logging, and providers
  src/database/  catalog seed and controlled admin bootstrap
  src/modules/   auth, products, quotes, inquiries, uploads, payments, orders
  tests/         backend tests
  package.json   backend-only dependencies and commands
shared/          verified product names and SEO builders used across the app
docs/            SEO setup and release verification notes
package.json     workspace orchestration and verification commands
```

## API overview

All business endpoints are under `/api/v1`.

- Auth: register, login, refresh, logout, and current user
- Public catalog plus admin catalog management
- Public order-request submission with server-calculated estimates
- Enquiry submission with attachments and customer history
- Cloudinary artwork uploads
- Signed webhooks only for historical pending payments
- Read-only customer history and an admin inbox with New/Handled actions

Access tokens are short-lived. Refresh tokens are rotated, stored hashed in MongoDB, and sent only as `HttpOnly` cookies. Quote totals and custom-design prices are recomputed by the API; client-supplied prices are never trusted.

## Simple request workflow

Customers send an enquiry or submit the cart as an order request. Admin sees both in the inbox at /admin/dashboard, opens the corresponding customer and requirement details, and marks the request Handled after taking action. The request can be reopened as New. Contact and payment are arranged directly outside the website.

Cart requests continue to use the existing Quote collection and /quotes submission API for compatibility. Historical paid orders are included once, without duplicating their original request. Existing data is preserved; a missing handled flag means New. Sales, manager, assignment, quote acceptance, payment selection and new online checkout routes are disabled. Only customer and admin accounts can sign in. Product, category, coupon and site-setting management remain available.

The old signed Razorpay webhook remains solely to reconcile historical pending transactions; the website cannot start a new payment. Gateway credentials are not required for new enquiries or order requests.

## Production

Set `NODE_ENV=production`, `COOKIE_SECURE=true`, a precise HTTPS `APP_ORIGIN`, and production secrets in the server environment. Deploy the frontend on Vercel and run the Node API on Render with the commands defined in `render.yaml`.

Rotate any credential shared through chat or another non-secret channel before launch.

The client and server both import files from `shared/`. Include this folder when deploying either application; keep source files outside the `client` root available to the Vercel build. Use the Next.js framework preset, the client build command, and Next.js’s default output directory (not `dist`). See [SEO setup](docs/SEO.md) for sitemap and existing Search Console ownership configuration.
