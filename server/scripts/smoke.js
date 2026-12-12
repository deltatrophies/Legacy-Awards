import request from "supertest";
import { app } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/config/database.js";
import { Quote } from "../src/modules/quotes/quote.model.js";
import { listInbox } from "../src/modules/admin/inbox.controller.js";

// Read-only operational check: never creates users, requests, payments or uploads.
try {
  await connectDatabase();
  const health = await request(app).get("/api/health");
  if (health.status !== 200) throw new Error("Health check failed");
  const catalog = await request(app).get("/api/v1/products?limit=5");
  if (catalog.status !== 200 || !Array.isArray(catalog.body.data)) throw new Error("Catalog check failed");
  let inbox;
  const res = { status(code) { if (code !== 200) throw new Error("Inbox check failed"); return this; }, json(body) { inbox = body.data; } };
  await listInbox({ query: { limit: "1" } }, res);
  if (!Array.isArray(inbox.records) || !Number.isFinite(inbox.total)) throw new Error("Inbox database check failed");
  const guest = await request(app).get("/api/v1/admin/inbox");
  if (guest.status !== 401) throw new Error("Admin access protection failed");
  for (const path of ["/api/v1/payments/orders", "/api/v1/quotes/public/TEST/accept"]) {
    const response = await request(app).post(path).send({});
    if (response.status !== 404) throw new Error(`Retired endpoint is still enabled: ${path}`);
  }
  // Keep legacy data readable; no migration or deletion is performed.
  await Quote.findOne().select("reference").lean();
  console.log("Smoke checks passed: database, catalog, unified inbox, admin protection and retired checkout.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
