import { expect, test } from "../fixtures/test.js";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { blankDesign } from "../../src/data/customOptions.js";

test("a saved design with a hosted logo can be edited, downloaded and added to the cart", async ({ page }) => {
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await page.route("**/api/v1/**", route => route.fulfill({ json: { success: true, data: /products|categories/.test(route.request().url()) ? [] : {} } }));
  await page.route("https://example.test/logo.png", route => route.fulfill({ path: resolve("public/brand/award-arts-icon-64.png"), contentType: "image/png", headers: { "access-control-allow-origin": "*" } }));
  await page.addInitScript(design => localStorage.setItem("savedDesigns", JSON.stringify([design])), { ...blankDesign, id: "DES-TEST", text: "School Recognition", quantity: 12, logo: "https://example.test/logo.png" });
  await page.goto("/custom?design=DES-TEST");
  await expect(page.locator(".custom-text")).toHaveText("School Recognition");
  await page.locator(".wizard-steps").getByRole("button", { name: /Review/ }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Preview", exact: true }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("award-arts-preview.png");
  expect([...readFileSync(await download.path()).subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  await page.getByRole("button", { name: "Add to Quote Cart", exact: true }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.locator(".cart-page")).toContainText("Custom Fusion Trophy");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cart"))[0])).toMatchObject({ qty: 12, designId: "DES-TEST", design: { text: "School Recognition" } });
  expect(errors).toEqual([]);
});
