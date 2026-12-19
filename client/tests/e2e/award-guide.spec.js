import { expect, test } from "../fixtures/test.js";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const snapshot = JSON.parse(readFileSync(resolve("src/data/catalogSnapshot.json"), "utf8"));
const id = "acrylic-awards-ap-9502";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/v1/**", route => {
    const url = new URL(route.request().url());
    if (route.request().method() !== "GET") return route.abort();
    let data = {};
    if (url.pathname.endsWith("/categories")) data = snapshot.categories;
    if (url.pathname.endsWith("/products")) data = snapshot.products;
    if (url.pathname.endsWith("/" + id)) data = snapshot.products.find(p => p.id === id);
    if (url.pathname.endsWith("/settings")) data = { whatsapp: "919876543210" };
    return route.fulfill({ json: { success: true, data } });
  });
  await page.route("https://res.cloudinary.com/**/award-arts/lossless/**", route => {
    if (!route.request().url().includes("/ap-9502.")) return route.fallback();
    return route.fulfill({ path: resolve("public/images/craft-ap-9502.webp"), contentType: "image/webp" });
  });
});

test("guided chat submits the selected product and shares only an explicit question", async ({ page }) => {
  const writes = [];
  await page.route("**/api/v1/{inquiries,guide-questions}", route => {
    writes.push(route.request().postData());
    return route.fulfill({ json: { success: true, data: { reference: "LAI-TEST", accessToken: "test-only-token-123" } } });
  });
  await page.goto("/shipping");
  await page.getByRole("button", { name: "Ask Award Arts AI" }).click();
  const dialog = page.locator(".aa-chat");
  const ask = async text => {
    await dialog.getByRole("textbox").fill(text);
    await dialog.getByRole("textbox").press("Enter");
  };
  await dialog.getByText("Help me choose").click();
  await dialog.getByText("Sports day", { exact: true }).click();
  await ask("30 trophies and 100 medals");
  await dialog.getByText("Request quote here × 100").click();
  await expect(dialog.getByLabel("Quantity")).toHaveValue("100");
  await dialog.getByLabel("Name", { exact: true }).fill("Test Visitor");
  await dialog.getByLabel("Email").fill("test@example.com");
  await dialog.getByLabel(/Organisation/).fill("School");
  expect(writes).toHaveLength(0);
  await dialog.getByText("Send enquiry to Award Arts").click();
  await expect(dialog).toContainText("LAI-TEST");
  expect(writes[0]).toContain("bases-and-accessories-medal");
  await dialog.getByText("Back to chat", { exact: false }).click();
  await ask("tell me a joke");
  await dialog.getByText("Share this question with our team").click();
  await expect(dialog).toContainText("review this question");
  expect(JSON.parse(writes[1])).toEqual({ question: "tell me a joke" });
});

test("chat opens from the mascot, supports follow-ups and keeps the enquiry explicit", async ({ page }) => {
  const writes = [];
  page.on("request", request => { if (request.method() === "POST") writes.push(request.url()); });
  await page.goto("/shipping");
  const launcher = page.getByRole("button", { name: "Ask Award Arts AI" });
  await expect(page.locator(".whatsapp-cta")).toHaveCount(0);
  await expect(launcher.locator(".aa-mascot")).toBeVisible();
  await launcher.click();
  const dialog = page.getByRole("dialog", { name: "Award Arts" });
  const input = dialog.getByRole("textbox");
  await input.fill("AP-9502");
  await dialog.getByRole("button", { name: "Send question" }).click();
  const results = dialog.getByRole("link", { name: /View Leadership Acrylic Award/ });
  await expect(results.first()).toHaveAttribute("href", "/products/" + id);
  await input.fill("50 pieces");
  await input.press("Enter");
  await expect(dialog).toContainText("Enquiry quantity · 50");
  await page.keyboard.press("Escape");
  await expect(launcher).toBeFocused();
  await launcher.click();
  const handoff = dialog.getByRole("link", { name: "Talk to our team" });
  expect(decodeURIComponent(await handoff.getAttribute("href"))).toContain("Leadership Acrylic Award (AP-9502) × 50");
  await dialog.getByRole("link", { name: /Enquire about Leadership/ }).last().click();
  await expect(page.getByLabel("Product for this enquiry", { exact: true })).toContainText("AP-9502");
  await expect(page.locator("input[name=quantity]")).toHaveValue("50");
  expect(new URL(page.url()).searchParams.get("productId")).toBe(id);
  expect(writes).toEqual([]);
});

test("opening chat keeps the mascot in place and fully outside the panel", async ({ page }) => {
  await page.goto("/shipping");
  const mascot = page.locator(".aa-ask");
  const panel = page.getByRole("dialog", { name: "Award Arts" });
  for (const [width, height] of [[1366, 768], [568, 320], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await mascot.click({ trial: true });
    const before = await mascot.boundingBox();
    await mascot.click();
    await expect(panel.getByRole("textbox")).toBeVisible();
    expect(await mascot.boundingBox()).toEqual(before);
    const box = await panel.boundingBox();
    expect(box.x + box.width <= before.x || box.y + box.height <= before.y).toBe(true);
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  }
});

test("mobile product context and reset work without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/products/" + id);
  await page.getByRole("button", { name: "Ask Award Arts AI" }).click();
  const dialog = page.getByRole("dialog", { name: "Award Arts" });
  await dialog.getByRole("button", { name: "Get a quote for this award" }).click();
  await expect(dialog.getByRole("link", { name: /Enquire about Leadership/ })).toBeVisible();
  await expect(dialog.getByRole("textbox")).toBeInViewport();
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth)).toBe(true);
  await dialog.getByRole("button", { name: "Start over" }).click();
  await expect(dialog.getByText("What’s the occasion?")).toBeVisible();
  await dialog.getByRole("button", { name: "Close award guide" }).click();
  await expect(dialog).not.toBeVisible();
});
