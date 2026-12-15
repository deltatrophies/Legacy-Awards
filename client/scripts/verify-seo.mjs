import { journalArticles } from "../src/data/journal.js";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import { spawn } from "node:child_process";
import { chromium, expect } from "@playwright/test";
import { withProductName } from "../../shared/catalog/productNames.js";
import { productSeo, productSearchTerms, staticSeo } from "../../shared/seo/seo.js";

const root = process.cwd();
fs.mkdirSync("output/seo", { recursive: true });
const catalog = JSON.parse(fs.readFileSync("client/src/data/catalogSnapshot.json"));
const records = catalog.products.map(raw => {
  const product = withProductName(raw), seo = productSeo(product, catalog.categories);
  return { id: product.id, name: product.name, model: product.modelCode, category: product.category, title: seo.title, description: seo.description, url: `https://www.awardarts.in${seo.path}`, searchTerms: productSearchTerms(product) };
});
fs.writeFileSync("output/seo/product-seo-audit.json", JSON.stringify(records, null, 2));
const api = http.createServer((request, response) => {
  response.setHeader("Content-Type", "application/json");
  if (request.url.startsWith("/api/v1/products?")) return response.end(JSON.stringify({ success: true, data: catalog.products }));
  if (request.url === "/api/v1/products/fresh-not-yet-listed") return response.end(JSON.stringify({ success: true, data: { ...catalog.products[0], id: "fresh-not-yet-listed", name: "Fresh Recognition Award" } }));
  if (request.url === "/api/v1/categories") return response.end(JSON.stringify({ success: true, data: catalog.categories }));
  response.statusCode = 404; response.end(JSON.stringify({ success: false }));
});
await new Promise(resolve => api.listen(4175, "127.0.0.1", resolve));
const log = fs.openSync("output/seo/local-server.log", "w");
const app = spawn(process.execPath, ["../node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "4174"], { cwd: `${root}/client`, env: { ...process.env, AWARD_ARTS_API_ORIGIN: "http://127.0.0.1:4175", AWARD_ARTS_SSR_DATA_MODE: "server" }, stdio: ["ignore", log, log], windowsHide: true });
let browser;
try {
  for (let attempt = 0; attempt < 60; attempt++) {
    try { await fetch("http://127.0.0.1:4174/privacy"); break; } catch { await new Promise(resolve => setTimeout(resolve, 500)); }
  }
  const paths = ["/", "/about", "/products", "/products?page=2", ...catalog.categories.map(category => `/products/category/${category.slug}`), "/products/acrylic-awards-ap-9502", "/products/fresh-not-yet-listed", "/custom", "/blogs", ...journalArticles.map(article => `/blogs/${article.slug}`), "/contact", "/shipping", "/returns", "/privacy", "/login", "/account/enquiries", "/admin/orders", "/missing-seo-page", "/blogs/no-such-article", "/products/no-such-product", "/products/category/no-such-category", "/products?page=9999"];
  const results = [];
  for (const path of paths) {
    const response = await fetch(`http://127.0.0.1:4174${path}`, { headers: { "User-Agent": "Googlebot" } });
    const html = await response.text();
    const invalid = /missing-seo|no-such|9999/.test(path);
    assert.equal(response.status, invalid ? 404 : 200, path);
    const title = html.match(/<title>(.*?)<\/title>/s)?.[1]; assert.ok(title, path);
    const head = html.slice(0, html.indexOf("</head>"));
    assert.ok(head.includes("<title>"), `Metadata must be in initial head: ${path}`);
    if (!invalid && !/^\/(?:login|account|admin)/.test(path)) {
      const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
      assert.equal(new URL(canonical).href, `https://www.awardarts.in${path}`, `canonical: ${path}`);
      assert.match(head, /name="description" content="[^"]+"/);
      const schemas = [...html.matchAll(/<script type="application\/ld\+json" data-seo-schema="true">(.*?)<\/script>/gs)].map(match => JSON.parse(match[1]));
      assert.ok(schemas.length >= 3, `schemas: ${path}`);
    } else assert.match(html, /noindex/);
    if (path === "/products/acrylic-awards-ap-9502") assert.match(html, /<h1[^>]*>Leadership Acrylic Award<\/h1>/);
    if (path === "/products") { assert.match(html, /class="aa-catalog-card product-tile"/); assert.match(html, /href="\/products\?page=2"/); }
    if (path === "/products?page=2") assert.match(html, /href="\/products\?page=3"/);
    results.push({ path, status: response.status, title, bytes: Buffer.byteLength(html) });
  }
  const xml = await (await fetch("http://127.0.0.1:4174/sitemap.xml")).text();
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  const expectedUrls = Object.keys(staticSeo).length + 1 + catalog.categories.length + journalArticles.length + catalog.products.length;
  assert.equal(urls.length, expectedUrls); assert.equal(new Set(urls).size, expectedUrls);
  assert.ok(urls.includes("https://www.awardarts.in/blogs/choose-the-right-award"));
  assert.ok(!urls.some(url => /^\/(?:account|login|cart|admin)(?:\/|$)/.test(new URL(url).pathname)));
  let verifiedProducts = 0;
  for (let offset = 0; offset < records.length; offset += 10) {
    await Promise.all(records.slice(offset, offset + 10).map(async record => {
      const response = await fetch('http://127.0.0.1:4174/products/' + record.id);
      assert.equal(response.status, 200, record.id);
      const html = await response.text();
      const schemas = [...html.matchAll(/<script type="application\/ld\+json" data-seo-schema="true">(.*?)<\/script>/gs)].map(match => JSON.parse(match[1]));
      assert.equal(schemas.find(item => item['@type'] === 'Product')?.name, record.name, record.id);
      assert.ok(html.includes('href="' + record.url + '"'), record.id);
      verifiedProducts++;
    }));
  }
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  await context.route("**/api/v1/**", route => {
    const url = route.request().url();
    if (url.includes("/categories")) return route.fulfill({ json: { success: true, data: catalog.categories } });
    if (url.includes("/products?")) return route.fulfill({ json: { success: true, data: catalog.products } });
    return route.fulfill({ json: { success: true, data: {} } });
  });
  const page = await context.newPage();
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await page.goto("http://127.0.0.1:4174/products?page=2", { waitUntil: "domcontentloaded" });
  await page.locator(".first-load-loader").waitFor({ state: "hidden" });
  assert.match(await page.title(), /Page 2/);
  assert.equal(await page.locator(".product-tile").count(), 24);
  const oldFirst = await page.locator(".product-tile h3").first().innerText();
  await page.getByRole("link", { name: "Next", exact: true }).click();
  await page.waitForURL("**/products?page=3");
  assert.match(await page.title(), /Page 3/);
  assert.notEqual(await page.locator(".product-tile h3").first().innerText(), oldFirst);
  await page.getByRole("textbox", { name: "Search products", exact: true }).fill("Leadership");
  await page.waitForURL("**/products");
  await expect(page).not.toHaveTitle(/Page 3/);
  await page.getByRole("textbox", { name: "Search products", exact: true }).fill("");
  const railLink = page.locator('.catalog-control-panel a[href="/products/category/acrylic-awards"]');
  await railLink.click();
  await page.waitForURL("**/products/category/acrylic-awards");
  await expect(page.locator(".product-tile")).toHaveCount(11);
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), "https://www.awardarts.in/products/category/acrylic-awards");
  await page.goto("http://127.0.0.1:4174/products/acrylic-awards-ap-9502", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Leadership Acrylic Award", exact: true }).waitFor();
  assert.match(await page.title(), /AP-9502/);
  assert.equal(await page.locator('script[type="application/ld+json"]').count(), 3);
  await page.locator(".first-load-loader").waitFor({ state: "hidden" });
  await page.screenshot({ path: "output/seo/product-desktop.png", fullPage: true });
  const noJS = await browser.newContext({ javaScriptEnabled: false });
  const plain = await noJS.newPage();
  await plain.goto("http://127.0.0.1:4174/products/acrylic-awards-ap-9502", { waitUntil: "domcontentloaded" });
  assert.ok(await plain.getByRole("heading", { name: "Leadership Acrylic Award", exact: true }).isVisible());
  assert.equal(await plain.locator(".first-load-loader").isVisible(), false);
  for (const path of ["/", "/about", "/products", "/custom", "/blogs", ...journalArticles.map(article => `/blogs/${article.slug}`), "/contact", "/shipping", "/returns", "/privacy"]) {
    await plain.goto(`http://127.0.0.1:4174${path}`, { waitUntil: "domcontentloaded" });
    assert.ok(await plain.locator("main h1").first().isVisible(), `No-JS heading: ${path}`);
  }
  assert.deepEqual(errors, [], "browser errors");
  fs.writeFileSync("output/seo/after-audit.json", JSON.stringify({ pages: results, sitemapUrls: urls.length, productMetadata: records.length, productHttpPages: verifiedProducts, browserErrors: errors, checks: ["HTTP status", "initial HTML metadata and product content", "self canonicals", "JSON-LD", "all category pages", "pagination and hydration", "client category filters", "no-JavaScript product accessibility", "private noindex", `${expectedUrls} unique sitemap URLs`] }, null, 2));
  console.log(`PASS: ${results.length} HTTP pages, ${urls.length} sitemap URLs, ${records.length} product metadata records, ${verifiedProducts} product HTTP pages, browser navigation and no-JS rendering`);
} finally {
  await browser?.close(); app.kill(); api.close(); fs.closeSync(log);
}
