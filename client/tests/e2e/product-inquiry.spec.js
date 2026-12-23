import { expect, test } from "../fixtures/test.js";
import { cdnAsset } from "../../../shared/media/assets.js";
import { resolve } from "node:path";

const award = { id: "acrylic-awards-ap-9502", name: "AP-9502", category: "acrylic-awards", sku: "LA-73C6620CF08C", image: "/images/AP-9502.jpg", images: [{ url: "/images/AP-9502.jpg" }], description: "Personalised recognition award", minOrder: 1, price: 0 };
const snapshot = { productId: "507f1f77bcf86cd799439012", slug: award.id, name: "Leadership Acrylic Award", modelCode: "AP-9502", sku: award.sku, image: award.image, category: award.category };
const enquiry = { _id: "507f1f77bcf86cd799439013", kind: "inquiry", reference: "LAI-PRODUCT-TEST", createdAt: "2026-12-14T09:00:00Z", handled: false, customer: { name: "Asha Singh", email: "asha@example.test", phone: "9876543210", organization: "Example School" }, type: "pricing", quantity: 12, message: "Please call me about personalisation.", product: snapshot, items: [] };

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route(/\/api\/v1\/products\?limit=1000$/, route => route.fulfill({ json: { success: true, data: [award] } }));
  await page.route(/\/api\/v1\/products\/acrylic-awards-ap-9502$/, route => route.fulfill({ json: { success: true, data: award } }));
  await page.route(/\/api\/v1\/categories(?:\?.*)?$/, route => route.fulfill({ json: { success: true, data: [{ slug: award.category, name: "Acrylic Models" }] } }));
  await page.route(/\/api\/v1\/settings$/, route => route.fulfill({ json: { success: true, data: {} } }));
  await page.route("**/images/AP-9502.jpg", route => route.fulfill({ path: resolve("public/images/craft-ap-9502.webp"), contentType: "image/webp" }));
});

test("product enquiry keeps its exact product when the customer edits the message", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("enquiries", "[null]"));
  let submitted = "";
  await page.route(/\/api\/v1\/inquiries$/, async route => {
    submitted = route.request().postDataBuffer().toString("utf8");
    await route.fulfill({ status: 201, json: { success: true, data: { reference: enquiry.reference, accessToken: "test-enquiry-access-token-123456789", status: "new", createdAt: enquiry.createdAt } } });
  });
  await page.goto(`/products/${award.id}`);
  await page.getByLabel("Choose quantity", { exact: true }).fill("12");
  await page.getByRole("link", { name: "Ask about this award", exact: true }).click();
  const selected = page.getByLabel("Product for this enquiry", { exact: true });
  await expect(selected).toContainText(snapshot.name);
  await expect(selected).toContainText(snapshot.modelCode);
  await page.locator('input[name="name"]').fill(enquiry.customer.name);
  await page.locator('input[name="email"]').fill(enquiry.customer.email);
  await page.locator('input[name="phone"]').fill("+91 98765-43210");
  await page.locator('input[name="organization"]').fill(enquiry.customer.organization);
  await page.locator('textarea[name="message"]').fill(enquiry.message);
  await page.locator('input[name="quantity"]').fill("100001");
  await page.getByRole("button", { name: "Submit enquiry", exact: true }).click();
  await expect(page.locator("#quantity-error")).toContainText("100,000");
  expect(submitted).toBe("");
  await page.locator('input[name="quantity"]').fill("12");
  await page.getByRole("button", { name: "Submit enquiry", exact: true }).click();
  await expect(page.getByText("Enquiry sent", { exact: true })).toBeVisible();
  expect(submitted).toMatch(new RegExp(`name="productId"\\r\\n\\r\\n${award.id}`));
  expect(submitted).toContain(enquiry.message);
  expect(submitted).toContain("+919876543210");
  expect(submitted).toMatch(/name="quantity"\r\n\r\n12/);
});

test("cart rejects letters and sends a formatted Indian number as digits", async ({ page }) => {
  let submitted;
  await page.addInitScript(product => {
    localStorage.setItem("cart", JSON.stringify([{ ...product, qty: 5 }]));
    localStorage.setItem("guestQuotes", "[null]");
  }, award);
  await page.route(/\/api\/v1\/quotes$/, route => {
    submitted = route.request().postDataJSON();
    return route.fulfill({ json: { success: true, data: { ...submitted, reference: "LAQ-TEST" } } });
  });
  await page.goto("/cart");
  await page.locator('input[name="name"]').fill(enquiry.customer.name);
  await page.locator('input[name="email"]').fill(enquiry.customer.email);
  const phone = page.locator('input[name="phone"]');
  const send = page.getByRole("button", { name: "Send Order Request" });
  await phone.fill("abc9876543210");
  await send.click();
  await expect(phone).toHaveAttribute("aria-invalid", "true");
  expect(submitted).toBeUndefined();
  await phone.fill("+91 98765-43210");
  await send.click();
  await expect(page).toHaveURL(/\/quote-success/);
  await expect(page.getByText("LAQ-TEST")).toBeVisible();
  await expect(page.getByText(/view this guest request in My Orders on this browser/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Open My Orders" })).toHaveAttribute("href", "/account/orders");
  expect(submitted.customer.phone).toBe("+919876543210");
  expect(submitted.items[0].productId).toBe(award.id);
  await page.route("**/api/v1/auth/login", route => route.fulfill({ json: { success: true, data: { user: { id: "123", firstName: "Asha", role: "customer" }, accessToken: "test-token" } } }));
  await page.route("**/api/v1/auth/me/wishlist", route => route.fulfill({ json: { success: true, data: { owner: "123", ids: [] } } }));
  await page.route("**/api/v1/quotes/mine?limit=100", route => route.fulfill({ json: { success: true, data: [] } }));
  await page.route("**/api/v1/orders/mine*", route => route.fulfill({ json: { success: true, data: [] } }));
  await page.getByRole("link", { name: "Sign in to My Orders" }).click();
  await expect(page.getByRole("heading", { name: "Welcome Back" })).toBeVisible();
  await page.locator("#email").fill(enquiry.customer.email);
  await page.locator("#password").fill("Example123");
  await page.locator("#signupForm button[type=submit]").click();
  await expect(page).toHaveURL(/\/account\/orders$/);
});

test("enquiry summary matches handled requests and shows the product", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("enquiries", JSON.stringify([
    { reference: "LAI-TEST-1", handled: true, product: { name: "Leadership Acrylic Award", modelCode: "AP-9502" } },
    { reference: "LAI-TEST-2", handled: false, createdAt: "invalid" },
  ])));
  await page.goto("/account/enquiries");
  const summary = page.locator(".enquiries-overview");
  await expect(summary.locator("strong")).toHaveText(["2", "1", "1"]);
  await expect(summary).toContainText("Handled");
  await expect(page.locator(".enquiry-details").first()).toContainText("Leadership Acrylic Award (AP-9502)");
});

test("changing the selected product updates default enquiry details but preserves customer edits", async ({ page }) => {
  await page.route(/\/api\/v1\/products\/second-award$/, route => route.fulfill({ json: { success: true, data: { ...award, id: "second-award", name: "Victory Cup" } } }));
  await page.goto(`/contact?product=Leadership%20Acrylic%20Award&productId=${award.id}&quantity=12`);
  const message = page.locator('textarea[name="message"]');
  await expect(message).toHaveValue(/Leadership Acrylic Award/);
  await page.locator('input[name="name"]').fill("Asha Singh");
  await page.evaluate(() => window.history.pushState(null, "", "/contact?product=Victory%20Cup&productId=second-award&quantity=30"));
  await expect(message).toHaveValue(/Victory Cup/);
  await expect(page.locator('input[name="quantity"]')).toHaveValue("30");
  await expect(page.locator('input[name="name"]')).toHaveValue("Asha Singh");
  await message.fill("Please engrave our school logo.");
  await page.locator('input[name="quantity"]').fill("42");
  await page.evaluate(id => window.history.pushState(null, "", `/contact?product=Leadership%20Acrylic%20Award&productId=${id}&quantity=7`), award.id);
  await expect(page.getByLabel("Product for this enquiry", { exact: true })).toContainText(snapshot.name);
  await expect(message).toHaveValue("Please engrave our school logo.");
  await expect(page.locator('input[name="quantity"]')).toHaveValue("42");
});

test("admin sees the product name, model, photo and link alongside the customer", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("legacyHasAuthSession", "true"));
  await page.route(/\/api\/v1\/auth\/refresh$/, route => route.fulfill({ json: { success: true, data: { accessToken: "test-access-token", user: { id: "507f1f77bcf86cd799439011", role: "admin", firstName: "Test", lastName: "Admin" } } } }));
  await page.route(/\/api\/v1\/admin\/inbox(?:\?.*)?$/, route => route.fulfill({ json: { success: true, data: { records: [enquiry], total: 1, page: 1, limit: 20 } } }));
  await page.goto("/admin/dashboard");
  await expect(page.locator(".inbox-product-summary")).toContainText(snapshot.name);
  await expect(page.locator(".inbox-product-summary")).toContainText(snapshot.modelCode);
  await page.getByRole("button", { name: "View details", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Product enquired about");
  await expect(dialog).toContainText(snapshot.name);
  await expect(dialog).toContainText("Model: AP-9502");
  await expect(dialog).toContainText(enquiry.customer.name);
  await expect(dialog).toContainText(enquiry.customer.phone);
  await expect(dialog).toContainText("12");
  await expect(dialog.getByRole("img", { name: snapshot.name, exact: true })).toHaveAttribute("src", cdnAsset(award.image));
  await expect(dialog.getByRole("link", { name: "Open product", exact: false })).toHaveAttribute("href", `/products/${award.id}`);
});
