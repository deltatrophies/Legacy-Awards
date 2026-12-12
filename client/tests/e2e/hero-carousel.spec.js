import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route(/\/api\/v1\/(?:categories|products)(?:\?.*)?$/, (route) => route.fulfill({ json: { success: true, data: [] } }));
});

test("all ten scenes retain their images, matching copy and working manual controls", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const hero = page.locator(".aa-campaign-carousel");
  await expect(hero).toHaveAttribute("data-slide", "1");
  await expect(page.getByRole("status", { name: "Loading Award Arts" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Play hero slideshow", exact: true })).toBeVisible();
  await expect(hero.locator("h1")).toContainText("Recognition,");
  await expect(hero.locator(".is-active img")).toHaveAttribute("src", "/images/recognition-studio-1536.webp");
  const titles = new Set();
  for (let index = 1; index <= 10; index += 1) {
    await expect(hero).toHaveAttribute("data-slide", String(index));
    await expect.poll(() => hero.locator(".is-active img").evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    titles.add(await hero.locator("h1").innerText());
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await hero.evaluate(el => Math.abs(el.clientHeight - innerHeight))).toBeLessThan(2);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.getByRole("button", { name: "Next hero image", exact: true }).click();
  }
  expect(titles.size).toBe(10);
  await expect(hero).toHaveAttribute("data-slide", "1");
  await page.getByRole("button", { name: "Previous hero image", exact: true }).click();
  await expect(hero).toHaveAttribute("data-slide", "10");
});

test("autoplay advances after five seconds and pause stops it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const hero = page.locator(".aa-campaign-carousel");
  await expect(hero).toHaveAttribute("data-slide", "1");
  await expect(hero).toHaveAttribute("data-slide", "2", { timeout: 7500 });
  await expect(hero.locator(".is-previous")).toHaveCSS("opacity", "1");
  expect(await hero.locator(".is-active").evaluate(el => el.getAnimations().some(animation => Number(animation.effect.getTiming().duration) >= 1400))).toBe(true);
  await page.getByRole("button", { name: "Pause hero slideshow", exact: true }).click();
  // Move focus away so this verifies the explicit pause button, not focus pausing.
  await page.locator(".site-nav .logo").focus();
  await page.waitForTimeout(5300);
  await expect(hero).toHaveAttribute("data-slide", "2");
  await expect(page.getByRole("button", { name: "Play hero slideshow", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Play hero slideshow", exact: true }).click();
  await expect(hero).toHaveAttribute("data-slide", "3", { timeout: 6500 });
});

test("mobile scenes fit the viewport and the WhatsApp shortcut does not cover the controls", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("status", { name: "Loading Award Arts" })).toHaveCount(0);
  const hero = page.locator(".aa-campaign-carousel");
  await expect(hero).toBeVisible();
  await expect(page.getByRole("button", { name: "Play hero slideshow", exact: true })).toBeVisible();
  for (let index = 1; index <= 10; index += 1) {
    await expect(hero).toHaveAttribute("data-slide", String(index));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect.poll(() => hero.locator(".campaign-controls button").evaluateAll(buttons => buttons.length === 3 && buttons.every(button => { const box = button.getBoundingClientRect(); return button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)); }))).toBe(true);
    await page.getByRole("button", { name: "Next hero image", exact: true }).click();
  }
});
