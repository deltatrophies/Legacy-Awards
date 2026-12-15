import { expect, test } from "../fixtures/test.js";

const productRoute = /\/api\/v1\/products\?limit=1000$/;
const product = {
  id: "loading-check-award", name: "Loading check award", category: "trophies",
  price: 1250, minOrder: 1, image: "/images/craft-ap-9502.webp",
  description: "Personalized award", tag: "Award", useCase: "Recognition",
};
const fulfillProducts = (route, products = [product]) => route.fulfill({
  status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: products }),
});

test.beforeEach(async ({ page }) => {
  await page.route(/\/api\/v1\/categories(?:\?.*)?$/, (route) => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: [] }),
  }));
});

test("a slow catalogue shows loading until products arrive, never a false empty state", async ({ page }) => {
  let release;
  const pending = new Promise((resolve) => { release = resolve; });
  await page.route(productRoute, async (route) => { await pending; await fulfillProducts(route); });
  try {
    await page.goto("/products");
    await expect(page.getByRole("region", { name: "Loading awards", exact: true })).toBeVisible();
    await expect(page.getByText("Loading awards…", { exact: true })).toBeVisible();
    await expect(page.getByText("Catalogue is currently empty", { exact: true })).toHaveCount(0);
    await expect(page.getByText("0 products found", { exact: true })).toHaveCount(0);
    release();
    await expect(page.getByRole("heading", { name: product.name, exact: true })).toBeVisible();
    await expect(page.getByText("1 products found", { exact: true })).toBeVisible();
    await expect(page.locator(".catalog-loading")).toHaveCount(0);
    await expect(page.getByText("Catalogue is currently empty", { exact: true })).toHaveCount(0);
  } finally { release(); }
});

test("a failed catalogue shows a retry action and can recover", async ({ page }) => {
  let failing = true;
  await page.route(productRoute, (route) => {
    return failing ? route.fulfill({
      status: 503, contentType: "application/json", body: JSON.stringify({ success: false, error: { message: "Unavailable" } }),
    }) : fulfillProducts(route);
  });
  await page.goto("/products");
  await expect(page.locator('.catalog-load-error[role="alert"]')).toContainText("couldn't load the catalogue");
  await expect(page.getByText("Catalogue is currently empty", { exact: true })).toHaveCount(0);
  failing = false;
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page.getByRole("heading", { name: product.name, exact: true })).toBeVisible();
  await expect(page.locator('.catalog-load-error[role="alert"]')).toHaveCount(0);
});

test("empty catalogue is shown only after a successful empty response", async ({ page }) => {
  await page.route(productRoute, (route) => fulfillProducts(route, []));
  await page.goto("/products");
  await expect(page.getByRole("heading", { name: "Catalogue is currently empty", exact: true })).toBeVisible();
  await expect(page.locator(".catalog-loading")).toHaveCount(0);
  await expect(page.getByText("0 products found", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again", exact: true })).toHaveCount(0);
});
