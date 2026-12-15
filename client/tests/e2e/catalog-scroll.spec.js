import { expect, test } from "../fixtures/test.js";

const award = { id: "scroll-test-award", name: "Scroll test award", category: "pc-models", image: "/images/craft-ap-9502.webp", price: 0, description: "An award", tag: "Awards", useCase: "Recognition", minOrder: 1 };
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route(/\/api\/v1\/products\?limit=1000$/, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: [award] }) }));
  await page.route(/\/api\/v1\/categories(?:\?.*)?$/, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: [{ slug: "pc-models", name: "PC Models" }] }) }));
});

test("switching category and returning to All Products preserves the viewport", async ({ page }) => {
  await page.goto("/products");
  await expect(page.locator(".product-tile").first()).toBeVisible();
  await expect(page.getByRole("status", { name: "Loading Award Arts" })).toHaveCount(0);
  await page.evaluate(() => window.scrollTo({ top: 350, behavior: "instant" }));
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(200);
  await page.locator('.category-tabs a[href="/products/category/pc-models"]').click();
  await expect(page).toHaveURL(/\/products\/category\/pc-models$/);
  await expect(page.locator(".product-tile").first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(before, 0);
  await page.locator('.category-tabs a[href="/products"]').click();
  await expect(page).toHaveURL(/\/products$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(before, 0);
});

test("ordinary navbar navigation still starts the next page at the top", async ({ page }) => {
  await page.goto("/products/category/pc-models");
  await expect(page.locator(".product-tile").first()).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: 350, behavior: "instant" }));
  await page.locator(".site-nav .nav-links").getByRole("link", { name: "Journal", exact: true }).click();
  await expect(page).toHaveURL(/\/blogs$/);
  await expect(page.locator(".journal-masthead")).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("category filters reuse the mounted page and loaded catalogue", async ({ page }) => {
  let catalogueRequests = 0;
  page.on("request", (request) => { if (/\/api\/v1\/products\?limit=1000$/.test(request.url())) catalogueRequests += 1; });
  await page.goto("/products");
  await expect(page.locator(".product-tile").first()).toBeVisible();
  await expect(page.getByRole("status", { name: "Loading Award Arts" })).toHaveCount(0);
  await page.getByRole("textbox", { name: "Search products", exact: true }).fill("Scroll");
  await page.getByRole("heading", { name: "All Products", exact: true }).click();
  await expect(page.locator(".search-suggestions")).toHaveCount(0);
  await page.evaluate(() => {
    window.__catalogShell = document.querySelector(".catalog-control-panel");
    window.__catalogNavbar = document.querySelector(".site-nav");
  });
  const before = catalogueRequests;
  await page.locator('.category-tabs a[href="/products/category/pc-models"]').click();
  await expect(page).toHaveURL(/\/products\/category\/pc-models$/);
  await expect(page.getByRole("textbox", { name: "Search products", exact: true })).toHaveValue("Scroll");
  await expect(page.locator(".product-tile").first()).toBeVisible();
  expect(await page.evaluate(() => window.__catalogShell === document.querySelector(".catalog-control-panel") && window.__catalogNavbar === document.querySelector(".site-nav"))).toBe(true);
  expect(catalogueRequests).toBe(before);
  await page.locator('.category-tabs a[href="/products"]').click();
  await expect(page).toHaveURL(/\/products$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/products\/category\/pc-models$/);
  await expect(page.getByRole("textbox", { name: "Search products", exact: true })).toHaveValue("Scroll");
  expect(await page.evaluate(() => window.__catalogShell === document.querySelector(".catalog-control-panel"))).toBe(true);
  expect(catalogueRequests).toBe(before);
});
