import { expect, test } from "../fixtures/test.js";

const categories = Array.from({ length: 13 }, (_, i) => ({ slug: `collection-${i}`, name: `Award Collection ${i + 1}` }));
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route(/\/api\/v1\/categories(?:\?.*)?$/, (route) => route.fulfill({ json: { success: true, data: categories } }));
  await page.route(/\/api\/v1\/products\?limit=1000$/, (route) => route.fulfill({ json: { success: true, data: categories.map((category, i) => ({ id: `award-${i}`, name: `Award ${i}`, category: category.slug, image: "/images/craft-ap-9502.webp" })) } }));
});

test("category arrows move only the rail and All Products stays pinned", async ({ page }) => {
  await page.goto("/products");
  const rail = page.locator(".category-rail");
  await expect(rail.locator("a")).toHaveCount(13);
  await page.evaluate(() => window.scrollTo({ top: 350, behavior: "instant" }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(350);
  const pinned = await page.locator(".category-all").boundingBox();
  const top = await page.evaluate(() => window.scrollY);
  await expect(page.getByRole("button", { name: "Previous categories", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Next categories", exact: true }).click();
  await expect.poll(() => rail.evaluate(el => el.scrollLeft)).toBeGreaterThan(100);
  expect((await page.locator(".category-all").boundingBox()).x).toBe(pinned.x);
  expect(await page.evaluate(() => window.scrollY)).toBe(top);
  await page.getByRole("button", { name: "Previous categories", exact: true }).click();
  await expect.poll(() => rail.evaluate(el => el.scrollLeft)).toBeLessThanOrEqual(2);
  await expect(page.getByRole("button", { name: "Previous categories", exact: true })).toBeDisabled();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("Awards flyout opens on hover, follows category links and supports keyboard dismissal", async ({ page }) => {
  await page.goto("/products");
  await page.locator(".nav-awards-trigger>a").hover();
  const panel = page.locator(".awards-dropdown");
  await expect(panel).toBeVisible();
  await expect(panel.locator(".awards-dropdown-grid>a")).toHaveCount(13);
  await panel.getByRole("link", { name: "Award Collection 3" }).click();
  await expect(page).toHaveURL(/\/products\/category\/collection-2$/);
  await expect(panel).toBeHidden();
  await page.mouse.move(0, 500);
  const toggle = page.getByRole("button", { name: "Browse award categories" });
  await toggle.focus();
  await toggle.press("Enter");
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(toggle).toBeFocused();
});
