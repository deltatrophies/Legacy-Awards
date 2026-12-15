import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import { spawn } from "node:child_process";
import { chromium, expect } from "@playwright/test";

// Run after a normal production build, never the API-mocked Playwright build.
const root = process.cwd();
let backendRequests = 0;
const unavailableApi = http.createServer((request, response) => {
  backendRequests++;
  response.writeHead(503).end("Simulated unavailable Render API");
});
await new Promise(resolve => unavailableApi.listen(4178, "127.0.0.1", resolve));
fs.mkdirSync("output", { recursive: true });
const log = fs.openSync("output/cloudinary-offline-server.log", "w");
const app = spawn(process.execPath, ["../node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "4177"], {
  cwd: `${root}/client`, env: { ...process.env, AWARD_ARTS_API_ORIGIN: "http://127.0.0.1:4178", AWARD_ARTS_SSR_DATA_MODE: "server" }, stdio: ["ignore", log, log], windowsHide: true,
});
let browser;
try {
  for (let attempt = 0; attempt < 60; attempt++) {
    try { await fetch("http://127.0.0.1:4177/privacy"); break; } catch { await new Promise(resolve => setTimeout(resolve, 500)); }
  }
  const catalog = await (await fetch("http://127.0.0.1:4177/catalog/public.json")).json();
  assert.equal(catalog.products.length, 625);
  assert.equal(catalog.categories.length, 13);
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await page.route("**/api/v1/**", route => route.abort("failed"));
  const checks = [];
  for (const path of ["/", "/products", "/products/category/pc-models", "/products/acrylic-awards-ap-9502", "/blogs", "/about", "/login"]) {
    const response = await page.goto(`http://127.0.0.1:4177${path}`, { waitUntil: "domcontentloaded" });
    assert.equal(response.status(), 200, path);
    await expect(page.getByRole("status", { name: "Loading Award Arts" })).toHaveCount(0);
    const photo = page.locator(path === "/" ? ".campaign-scene.is-active img" : path.startsWith("/products/") && !path.includes("/category/") ? ".pdp-image-wrap img" : path.startsWith("/products") ? ".product-tile img" : ".aa-brand__logo").first();
    await expect(photo).toHaveAttribute("src", /^https:\/\/res\.cloudinary\.com\//);
    await expect.poll(() => photo.evaluate(image => image.complete && image.naturalWidth > 0), { timeout: 45000 }).toBe(true);
    checks.push({ path, status: response.status(), image: await photo.getAttribute("src"), naturalWidth: await photo.evaluate(image => image.naturalWidth) });
    console.log(`Verified backend-independent page and original CDN photo: ${path}`);
  }
  await page.goto("http://127.0.0.1:4177/products", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".catalog-grid .product-tile")).toHaveCount(24);
  await page.locator('.category-tabs a[href="/products/category/pc-models"]').click();
  await expect(page).toHaveURL(/\/products\/category\/pc-models$/);
  await expect(page.locator(".product-tile").first()).toBeVisible();
  await page.locator('.category-tabs a[href="/products"]').click();
  await expect(page.locator(".catalog-grid .product-tile")).toHaveCount(24);
  assert.equal(backendRequests, 0, "Published public browsing must not wait on a server-side API request");
  const report = { backendRequests, browserApiBlocked: true, productCount: catalog.products.length, checks };
  fs.writeFileSync("output/cloudinary-offline-audit.json", JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report));
} finally {
  await browser?.close();
  app.kill();
  await new Promise(resolve => unavailableApi.close(resolve));
  fs.closeSync(log);
}
