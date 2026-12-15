import { cdnAsset } from "../../../shared/media/assets.js";
import { expect, test } from "../fixtures/test.js";

const award = {
  id: "presentation-award", name: "PC-117", category: "pc-models", sku: "LA-HIDDEN-123",
  description: "A detailed product description reserved for the dedicated award page.",
  price: 1250, minOrder: 5, material: "Metal", size: "12 inches", delivery: "Confirm delivery with our team", useCase: "Recognition events",
  badge: "Price on request", tag: "Personalized awards", image: "/images/craft-ap-9502.webp",
  images: [{ url: "/images/craft-ap-9502.webp" }, { url: "/images/craft-ca-8204.webp" }],
};
const reply = (route, data) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
test.beforeEach(async ({ page }) => {
  await page.route(/\/api\/v1\/products\?limit=1000$/, (route) => reply(route, [award]));
  await page.route(/\/api\/v1\/products\/presentation-award$/, (route) => reply(route, award));
  await page.route(/\/api\/v1\/categories(?:\?.*)?$/, (route) => reply(route, [{ slug: "pc-models", name: "PC Models" }]));
});

test("catalogue cards contain only the name and category, with a working detail link", async ({ page }) => {
  await page.goto("/products");
  const card = page.locator(".product-tile").first();
  await expect(card.getByRole("heading", { name: award.name, exact: true })).toBeVisible();
  await expect(card).toContainText("PC Models");
  await expect(card).not.toContainText(award.sku);
  await expect(card).not.toContainText(award.description);
  await expect(card).not.toContainText("Price on request");
  await expect(card).not.toContainText("Compare");
  await expect(page.locator(".award-catalog-page")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await card.getByRole("link", { name: `View ${award.name}`, exact: true }).click();
  await expect(page.getByRole("heading", { name: award.name, exact: true })).toBeVisible();
  await expect(page.locator(".pdp-description")).toHaveText(award.description);
  await expect(page.locator(".pdp-details")).toContainText("12 inches");
});

test("gallery, wishlist, comparison and quantity remain functional", async ({ page }) => {
  await page.goto(`/products/${award.id}`);
  await expect(page.getByLabel("Choose quantity", { exact: true })).toHaveValue("5");
  await expect(page.getByRole("button", { name: "Decrease quantity", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Show product image 2", exact: true }).click();
  await expect(page.locator(".pdp-image-button>img")).toHaveAttribute("src", cdnAsset(award.images[1].url));
  await page.getByRole("button", { name: `Enlarge ${award.name} image`, exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Close enlarged image", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Save for later", exact: true }).click();
  await expect(page.getByRole("button", { name: "Saved to wishlist", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Compare award", exact: true }).click();
  await expect(page.getByRole("link", { name: "View comparison", exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Increase quantity", exact: true }).click();
  await expect(page.getByLabel("Choose quantity", { exact: true })).toHaveValue("6");
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await expect(page).toHaveURL(/\/cart$/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cart"))[0].qty)).toBe(6);
});

test("an award enquiry carries its product and quantity to the contact form", async ({ page }) => {
  await page.goto(`/products/${award.id}`);
  await page.getByLabel("Choose quantity", { exact: true }).fill("12");
  await page.getByRole("link", { name: "Ask about this award", exact: true }).click();
  await expect(page.locator('textarea[name="message"]')).toHaveValue(`I am interested in ${award.name}. Please share the available options and pricing.`);
  await expect(page.locator('input[name="quantity"]')).toHaveValue("12");
  await expect(page.locator('select[name="type"]')).toHaveValue("pricing");
});

test("catalogue and product detail remain within the viewport on desktop and mobile", async ({ page }) => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    for (const path of ["/products", `/products/${award.id}`]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: path === "/products" ? "Awards for every achievement" : award.name, exact: true })).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    }
  }
});
