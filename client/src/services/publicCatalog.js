// Public browsing starts from a Vercel-hosted snapshot. Render is only an
// optional background refresh, never a prerequisite for showing photographs.
let catalog;
let loading;
let liveRefresh;
let checkedAt = 0;
let changed = () => {};
const REFRESH_INTERVAL = 5 * 60 * 1000;
export const apiCatalogMode = process.env.NEXT_PUBLIC_CATALOG_MODE === "api";

export function onPublicCatalogChanged(callback) { changed = callback; }

export async function readPublicCatalog() {
  if (catalog) return catalog;
  if (!loading) loading = fetch("/catalog/public.json", { cache: "default" })
    .then(response => { if (!response.ok) throw new Error("Public catalogue unavailable"); return response.json(); })
    .then(value => {
      if (!Array.isArray(value.products) || !Array.isArray(value.categories)) throw new Error("Invalid public catalogue");
      if (!catalog) catalog = value;
      return catalog;
    }).finally(() => { loading = undefined; });
  return loading;
}

export function refreshPublicCatalog(loadLive, { force = false } = {}) {
  if (liveRefresh) return liveRefresh;
  if (!force && Date.now() - checkedAt < REFRESH_INTERVAL) return Promise.resolve(catalog);
  checkedAt = Date.now();
  liveRefresh = Promise.resolve().then(loadLive).then(value => {
    if (!Array.isArray(value.products) || !Array.isArray(value.categories)) throw new Error("Invalid live catalogue");
    const different = JSON.stringify(value) !== JSON.stringify(catalog);
    catalog = value;
    if (different) changed();
    return catalog;
  }).catch(() => catalog).finally(() => { liveRefresh = undefined; });
  return liveRefresh;
}
