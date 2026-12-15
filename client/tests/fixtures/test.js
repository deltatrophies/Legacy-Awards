import { test as base, expect } from "@playwright/test";
import { resolve } from "node:path";
import assets from "../../../shared/media/cloudinaryAssets.json" with { type: "json" };
import { cdnAsset } from "../../../shared/media/assets.js";

// CDN transport uses the exact byte-verified source files in browser tests.
const originals = new Map(Object.entries(assets).flatMap(([file, asset]) => [[asset.url, file], [cdnAsset(asset.url), file]]));
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route("**/award-arts/**", route => {
      const local = originals.get(route.request().url());
      if (!local) return route.continue();
      return route.fulfill({ path: resolve("public", local.slice(1)), headers: { "access-control-allow-origin": "*" } });
    });
    await use(page);
  },
});
export { expect };
