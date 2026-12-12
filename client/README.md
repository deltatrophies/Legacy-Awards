# Client

Next.js 16 and React 19 storefront for Award Arts.

## Structure

- `src/components` — reusable UI grouped by feature
- `src/app` — Next.js App Router entry points and metadata
- `src/views` — route-level client screens used by the Next.js router
- `src/compat` — navigation adapters for migrated screens
- `src/layouts` — page shells
- `src/services` — backend API clients
- `src/data` — client-side fallback and customization data
- `src/content` — migrated page content and page scripts
- `src/styles` — global, layout, component, and page styles
- `src/hooks` and `src/utils` — shared client behavior
- `public/images` — static storefront assets

## Commands

Run from this folder or through the root workspace:

```bash
npm run dev
npm run build
npm run preview
npm run typecheck
npm run test:e2e
```

To start only the frontend in this checkout:

```powershell
cd D:\AwardsArts\client
npm run dev
```

The frontend opens at `http://127.0.0.1:3000`. Start the API separately by running `npm run dev` inside `server` in a second terminal. Each terminal controls its own application. Running `npm run dev` from the repository root remains available to start both together.

Leave `NEXT_PUBLIC_API_URL` empty to use the Next.js `/api` proxy. `AWARD_ARTS_API_ORIGIN` optionally overrides the proxy target; development defaults to `http://127.0.0.1:5000` and production defaults to the Render API. See `.env.example` for optional public development login fields.

Install the test browser once with `npm exec -- playwright install chromium`. Browser tests start the API and a production frontend on port 4173; the server environment must contain a working MongoDB connection. The compiler command checks this JavaScript project's configured files; full JavaScript type checking is not enabled.
