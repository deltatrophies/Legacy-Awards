import { expect, test } from "../fixtures/test.js";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { BUSINESS_ADDRESS, BUSINESS_MAP_URL } from "../../../shared/business/location.js";
import { cdnAsset } from "../../../shared/media/assets.js";

const snapshot = JSON.parse(readFileSync(resolve("src/data/catalogSnapshot.json"), "utf8"));
const products = snapshot.products.filter(item => ["acrylic-awards-ap-9502", "pc-models-pc-309", "ca-models-ca-8301"].includes(item.id));
const categories = snapshot.categories.filter(group => products.some(item => item.category === group.slug));

test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/**", route => {
    const url = new URL(route.request().url());
    if (route.request().method() !== "GET") return route.fulfill({ status: 400, json: { success: false, error: { message: "Unexpected write in read-only smoke test" } } });
    let data = {};
    if (url.pathname.endsWith("/categories")) data = categories;
    else if (url.pathname.endsWith("/products")) data = products;
    else if (url.pathname.includes("/products/")) data = products.find(item => url.pathname.endsWith('/' + item.id));
    return route.fulfill({ json: { success: true, data } });
  });
  await page.route("https://res.cloudinary.com/**/legacy-trophies/**", route => route.fulfill({ path: resolve("public/images/craft-ap-9502.webp"), contentType: "image/webp" }));
  const productPhotos = new Set(products.map(product => cdnAsset(product.image)));
  await page.route("https://res.cloudinary.com/**/award-arts/lossless/**", route => productPhotos.has(route.request().url()) ? route.fulfill({ path: resolve("public/images/craft-ap-9502.webp"), contentType: "image/webp" }) : route.fallback());
});

test("the WhatsApp shortcut uses the number configured in public business settings", async ({ page }) => {
  await page.route(/\/api\/v1\/settings$/, route => route.fulfill({ json: { success: true, data: { whatsapp: "919876543210" } } }));
  await page.goto("/products");
  await expect(page.getByRole("link", { name: "Get a quote on WhatsApp", exact: true })).toHaveAttribute("href", /^https:\/\/wa\.me\/919876543210\?text=/);
});

test("contact and footer show the full confirmed address even with old saved settings", async ({ page }) => {
  await page.route(/\/api\/v1\/settings$/, route => route.fulfill({ json: { success: true, data: { address: "Jalandhar, Punjab, India", mapUrl: "" } } }));
  await page.goto("/contact");
  await expect(page.locator(".contact-page")).toContainText(BUSINESS_ADDRESS);
  await expect(page.locator(`.contact-page a[href="${BUSINESS_MAP_URL}"]`)).toBeVisible();
  await expect(page.locator(`footer a[href="${BUSINESS_MAP_URL}"]`)).toHaveText(BUSINESS_ADDRESS);
});

test("direct private links hydrate and send guests to the correct login", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.route("**/admin/dashboard", async (route) => {
    if (!route.request().isNavigationRequest()) return route.continue();
    const response = await route.fetch();
    const html = (await response.text()).replace("<body>", '<body cz-shortcut-listen="true">');
    await route.fulfill({ response, body: html });
  });
  for (const [path, login] of [
    ["/admin/dashboard", "/admin/login"],
    ["/sales/dashboard", "/admin/login"],
    ["/account/profile", "/login"],
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`${login}$`));
  }
  await page.goto("/account/orders");
  await expect(page.getByRole("heading", { name: /Your order requests/i })).toBeVisible();
  expect(errors).toEqual([]);
});

test("public catalogue flow loads without console errors", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto("/");
  await expect(page.locator(".site-nav")).toBeVisible();

  await page.goto("/products");
  await expect(page.getByRole("heading", { name: /Awards for every achievement/i })).toBeVisible();
  await expect(page.locator(".aa-catalog-card").first()).toBeVisible();

  await page.goto("/custom");
  await expect(page.getByRole("heading", { name: /Custom Trophy Studio/i })).toBeVisible();

  await expect(errors).toEqual([]);
});

test("client-side navigation never leaves public page content hidden", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".site-nav")).toBeVisible();

  const routes = [
    { link: "Our Story", page: ".legacy-page-about", content: ".legacy-page-about section" },
    { link: "Awards", page: ".commerce-page", content: ".commerce-page > section" },
    { link: "Custom Studio", page: ".customizer-page", content: ".customizer-head" },
    { link: "Journal", page: ".journal-page", content: ".journal-page section" },
    { link: "Talk to Us", page: ".contact-page", content: ".contact-page section" },
  ];

  for (const route of routes) {
    await page.locator(".site-nav").getByRole("link", { name: route.link, exact: true }).click();
    await expect(page.locator(route.page)).toBeVisible();
    await expect(page.locator(route.content).first()).toBeVisible();
    await expect.poll(() => page.locator(route.content).first().evaluate((element) => ({
      opacity: getComputedStyle(element).opacity,
      visibility: getComputedStyle(element).visibility,
    }))).toEqual({ opacity: "1", visibility: "visible" });
  }
});

test("navbar route changes always open at the top of the next page", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".site-nav")).toBeVisible();

  for (const linkName of ["Our Story", "Awards", "Journal", "Talk to Us", "Home"]) {
    await page.evaluate(() => window.__lenis?.scrollTo(700, { immediate: true, force: true }));
    await page.locator(".site-nav").getByRole("link", { name: linkName, exact: true }).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(1);
  }
});

test("navbar enquiry anchor and catalogue back navigation preserve intent", async ({ page }) => {
  await page.goto("/");
  await page.locator(".site-nav").getByRole("link", { name: "Send Enquiry", exact: true }).click();
  await expect(page).toHaveURL(/\/contact#enquiry-form$/);
  await expect(page.locator("#enquiry-form")).toBeVisible();
  await expect.poll(() => page.locator("#enquiry-form").evaluate((element) => {
    const top = element.getBoundingClientRect().top;
    return top >= 0 && top < window.innerHeight;
  })).toBe(true);

  await page.goto("/products");
  const category = page.locator(".category-tabs a").nth(1);
  const categoryPath = await category.getAttribute("href");
  await category.click();
  await expect(page).toHaveURL(new RegExp(`${categoryPath}$`));
  await expect(category).toHaveClass(/active/);
  await page.locator(".aa-catalog-card").first().getByRole("link", { name: /^View / }).click();
  await expect(page.getByRole("button", { name: /Add to cart/i })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${categoryPath}$`));
});

test("account and admin entry points are reachable", async ({ page }) => {
  await page.goto("/account/orders");
  await expect(page.getByRole("heading", { name: /Your order requests/i })).toBeVisible();

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: /Create an Account|Welcome Back/i })).toBeVisible();

  await page.goto("/admin/login");
  await expect(page.getByRole("heading", { name: /Admin Login/i })).toBeVisible();

  await page.goto("/sales/login");
  await expect(page.getByRole("heading", { name: /Admin Login/i })).toBeVisible();
});

test("catalogue item can reach cart and invalid quote details are blocked", async ({ page }) => {
  await page.goto("/products");
  const firstProduct = page.locator(".aa-catalog-card").first();
  await expect(firstProduct).toBeVisible();
  await firstProduct.getByRole("link", { name: /^View / }).click();

  await expect(page.getByRole("button", { name: /Add to cart/i })).toBeVisible();
  await page.getByRole("button", { name: /Add to cart/i }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByRole("button", { name: /Send Order Request/i })).toBeVisible();

  await page.getByRole("button", { name: /Send Order Request/i }).click();
  await expect(page.getByText("Please enter your full name.")).toBeVisible();
  await expect(page.getByText("Please enter your phone number.")).toBeVisible();
  await expect(page.getByText("Please enter your email address.")).toBeVisible();
  await expect(page.locator('input[name="name"]')).toBeFocused();
});

test("main screens do not overflow and the mobile navigation stays usable", async ({ page }) => {
  const routes = ["/", "/products", "/custom", "/cart", "/login", "/admin/login", "/sales/login"];
  const viewports = [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ];

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator("body")).not.toContainText("Loading Award Arts");
      const dimensions = await page.evaluate(() => ({
        viewportWidth: document.documentElement.clientWidth,
        contentWidth: document.documentElement.scrollWidth,
      }));
      expect(dimensions.contentWidth, `${route} overflows at ${viewport.width}px`).toBeLessThanOrEqual(dimensions.viewportWidth + 1);
    }
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  const mobileMenu = page.locator(".mobile-menu");
  await expect(mobileMenu).toBeVisible();
  await expect(mobileMenu.getByRole("link", { name: "Awards" })).toBeVisible();
  await expect(mobileMenu.getByRole("link", { name: "Custom Studio" })).toBeVisible();
  await expect(mobileMenu.getByRole("link", { name: "Talk to Us" })).toBeVisible();
});

test("retired sales login redirects to admin at mobile and desktop widths", async ({ page }) => {
  await page.goto("/sales/login");
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/sales/login");
    await expect(page.getByRole("heading", { name: /Admin Login/i })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Log in to admin" })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  }
});
