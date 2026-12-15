import { expect, test } from "../fixtures/test.js";
import { resolve } from "node:path";

const product = { id: "acrylic-awards-ap-9502", name: "AP-9502", sku: "LA-PRIVATE-SKU", category: "acrylic-awards", image: "/images/AP-9502.jpg", images: [{ url: "/images/AP-9502.jpg" }], minOrder: 1, price: 0, description: "AP-9502 is available for customized awards and recognition requirements. Contact Award Arts for details." };

test("old browser list data cannot crash the catalogue", async ({ page }) => {
  await page.addInitScript(() => { for (const key of ["wishlist", "compareProducts", "recentlyViewed"]) localStorage.setItem(key, '{"old":"format"}'); });
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await page.goto("/products");
  await expect(page.locator(".product-tile")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("a blocked browser storage still allows a product to reach the cart", async ({ page }) => {
  await page.addInitScript(() => { for (const method of ["getItem", "setItem", "removeItem"]) Storage.prototype[method] = () => { throw new DOMException("Storage is blocked", "SecurityError"); }; });
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await page.goto(`/products/${product.id}`);
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.locator(".cart-page")).toContainText("Leadership Acrylic Award");
  expect(errors).toEqual([]);
});
test.beforeEach(async ({ page }) => {
  await page.route(/\/api\/v1\/products\?limit=1000$/, route => route.fulfill({ json: { success: true, data: [product] } }));
  await page.route(/\/api\/v1\/products\/acrylic-awards-ap-9502$/, route => route.fulfill({ json: { success: true, data: product } }));
  await page.route(/\/api\/v1\/categories(?:\?.*)?$/, route => route.fulfill({ json: { success: true, data: [{ slug: "acrylic-awards", name: "Acrylic Models" }] } }));
  await page.route("**/images/AP-9502.jpg", route => route.fulfill({ path: resolve("public/images/craft-ap-9502.webp"), contentType: "image/webp" }));
});

test("shows the verified common name on cards and preserves the code inside product details", async ({ page }) => {
  await page.goto("/products");
  const card = page.locator(".product-tile").first();
  await expect(card.getByRole("heading", { name: "Leadership Acrylic Award", exact: true })).toBeVisible();
  await expect(card).toContainText("Acrylic Models");
  await expect(card).not.toContainText("AP-9502");
  await expect(card).not.toContainText(product.sku);
  await card.getByRole("link", { name: "Leadership Acrylic Award", exact: true }).click();
  await expect(page).toHaveURL(/\/products\/acrylic-awards-ap-9502$/);
  await expect(page.getByRole("heading", { name: "Leadership Acrylic Award", exact: true })).toBeVisible();
  const modelRow = page.locator(".pdp-details dl>div").filter({ hasText: "Model code" });
  await expect(modelRow).toContainText("AP-9502");
  const enquiry = await page.getByRole("link", { name: "Ask about this award", exact: false }).getAttribute("href");
  expect(new URL(enquiry, "https://www.awardarts.in").searchParams.get("product")).toBe("Leadership Acrylic Award (AP-9502)");
});

test("search finds the same award by its common name or its model code", async ({ page }) => {
  await page.goto("/products");
  await expect(page.locator(".product-tile")).toHaveCount(1);
  const search = page.getByRole("textbox", { name: "Search products", exact: true });
  await search.fill("Leadership");
  await expect(page.locator(".product-tile")).toHaveCount(1);
  await search.fill("AP-9502");
  await expect(page.locator(".product-tile")).toHaveCount(1);
  await expect(page.locator(".product-tile h3")).toHaveText("Leadership Acrylic Award");
});

test("an existing cart gets the common name without changing its product or quantity", async ({ page }) => {
  await page.addInitScript(item => localStorage.setItem("cart", JSON.stringify([{ ...item, qty: 3 }])), product);
  await page.goto("/cart");
  await expect(page.getByRole("heading", { name: "Leadership Acrylic Award", exact: true })).toBeVisible();
  await expect(page.getByRole("spinbutton", { name: "Leadership Acrylic Award quantity", exact: true })).toHaveValue("3");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("cart"))[0]);
  expect(stored.id).toBe(product.id);
  expect(stored.modelCode).toBe("AP-9502");
  expect(stored.qty).toBe(3);
});
