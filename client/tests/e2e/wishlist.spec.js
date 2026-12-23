import { expect, test } from "../fixtures/test.js";
import { readFileSync } from "node:fs";

const catalog = JSON.parse(readFileSync("src/data/catalogSnapshot.json", "utf8"));
const user = { id: "507f1f77bcf86cd799439011", role: "customer", firstName: "Sam", lastName: "Visitor", email: "sam@example.test" };
const first = "acrylic-awards-ap-9502";
const second = "pc-models-pc-117";

async function mock(page, saved, offline = () => false) {
  await page.route("**/api/v1/**", async route => {
    const req = route.request();
    const url = new URL(req.url()).pathname;
    let data = {};
    if (url.endsWith("/products")) data = catalog.products;
    if (url.includes("/products/")) data = catalog.products.find(p => url.endsWith("/" + p.id));
    if (url.endsWith("/categories")) data = catalog.categories;
    if (/\/auth\/(login|refresh)$/.test(url)) data = { user, accessToken: "test-access" };
    if (url.endsWith("/me/wishlist")) {
      expect(req.headers().authorization).toBe("Bearer test-access");
      if (req.method() === "PATCH") {
        if (offline()) return route.abort();
        const body = req.postDataJSON();
        expect(body.owner).toBe(user.id);
        for (const id of body.ids) body.saved ? saved.add(id) : saved.delete(id);
      }
      data = { owner: user.id, ids: [...saved] };
    }
    return route.fulfill({ json: { success: true, data } });
  });
}

async function signIn(page) {
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await page.locator("#email").fill(user.email);
  await page.locator("#password").fill("Example123");
  await page.locator("#signupForm button[type=submit]").click();
  await expect(page).toHaveURL(/\/account\/wishlist$/);
}

test("guest favourites merge with the account, sync to another browser and stay private on logout", async ({ page, browser }) => {
  const saved = new Set([second]);
  await mock(page, saved);
  await page.goto("/products/" + first);
  await page.locator(".pdp-save").click();
  await expect(page.locator(".pdp-save")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Open account menu" }).click();
  await page.getByRole("link", { name: "Wishlist", exact: true }).click();
  await expect(page.locator(".wishlist-card")).toHaveCount(1);
  await signIn(page);
  await expect(page.locator(".wishlist-card")).toHaveCount(2);
  expect(saved.has(first)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem("wishlist"))).toBe("[]");
  const other = await browser.newPage({ baseURL: new URL(page.url()).origin });
  await mock(other, saved);
  await other.goto("/account/wishlist");
  await signIn(other);
  await expect(other.locator(".wishlist-card")).toHaveCount(2);
  await other.locator(".wishlist-card").first().getByText("Remove").click();
  await expect.poll(() => saved.size).toBe(1);
  await other.close();
  await page.reload();
  await expect(page.locator(".wishlist-card")).toHaveCount(1);
  await page.getByRole("button", { name: /Open account menu for/ }).click();
  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page.getByRole("button", { name: "Open account menu", exact: true })).toBeVisible();
  await page.goto("/account/wishlist");
  await expect(page.getByText("Your wishlist is empty")).toBeVisible();
});

test("mobile guest menu and failed merge retry", async ({ page }) => {
  const saved = new Set([second]);
  let offline = true;
  await mock(page, saved, () => offline);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/products");
  await page.locator(".aa-card-wishlist").first().click();
  const id = await page.evaluate(() => JSON.parse(localStorage.getItem("wishlist"))[0]);
  await page.locator(".menu-toggle").click();
  await page.locator(".mobile-menu").getByRole("link", { name: /^Wishlist/ }).click();
  await expect(page.locator(".wishlist-card")).toHaveCount(1);
  await signIn(page);
  const retry = page.getByRole("button", { name: "Try again", exact: true });
  await expect(retry).toBeVisible();
  expect(saved.has(id)).toBe(false);
  offline = false;
  await retry.click();
  await expect(page.locator(".wishlist-toolbar[role=alert]")).toHaveCount(0);
  expect(saved.has(id)).toBe(true);
  await expect(page.locator(".wishlist-card")).toHaveCount(new Set([second, id]).size);
});
