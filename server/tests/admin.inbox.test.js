import request from "supertest";
import jwt from "jsonwebtoken";
import { afterEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import { env } from "../src/config/env.js";
import { User } from "../src/modules/auth/user.model.js";
import { Quote } from "../src/modules/quotes/quote.model.js";
import { Order } from "../src/modules/orders/order.model.js";
import { Inquiry } from "../src/modules/inquiries/inquiry.model.js";
import { Product } from "../src/modules/products/product.model.js";
import { Settings } from "../src/modules/settings/settings.model.js";
import { createQuote } from "../src/modules/quotes/quote.service.js";

const id = "507f1f77bcf86cd799439011";
const recordId = "507f1f77bcf86cd799439012";
function login(role = "admin") {
  vi.spyOn(User, "findById").mockReturnValue({ select: () => ({ lean: async () => ({ _id: id, role, isActive: true }) }) });
  return `Bearer ${jwt.sign({ role }, env.JWT_ACCESS_SECRET, { subject: id, algorithm: "HS256" })}`;
}
afterEach(() => vi.restoreAllMocks());

describe("simple admin inbox", () => {
  it("requires admin access to customer details and handled actions", async () => {
    const aggregate = vi.spyOn(Quote, "aggregate");
    const update = vi.spyOn(Quote, "findByIdAndUpdate");
    expect((await request(app).get("/api/v1/admin/inbox")).status).toBe(401);
    const auth = login("customer");
    expect((await request(app).get("/api/v1/admin/inbox").set("Authorization", auth)).status).toBe(403);
    expect((await request(app).patch(`/api/v1/admin/inbox/quote/${recordId}`).set("Authorization", auth).send({ handled: true })).status).toBe(403);
    expect(aggregate).not.toHaveBeenCalled(); expect(update).not.toHaveBeenCalled();
  });

  it("returns paginated requests with customer data, search, status and duplicate protection", async () => {
    const auth = login();
    const record = { _id: recordId, kind: "quote", reference: "LAQ-TEST", handled: false, customer: { name: "Asha", phone: "9999999999" }, items: [{ name: "Award", quantity: 10 }] };
    const aggregate = vi.spyOn(Quote, "aggregate").mockResolvedValue([{ records: [record], count: [{ total: 21 }] }]);
    const response = await request(app).get("/api/v1/admin/inbox?kind=order&status=new&search=Asha.&page=2").set("Authorization", auth);
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ records: [record], total: 21, page: 2 });
    const pipeline = aggregate.mock.calls[0][0];
    expect(pipeline[0].$lookup.foreignField).toBe("quote");
    expect(pipeline[1]).toEqual({ $match: { "existingOrder.0": { $exists: false } } });
    const filter = pipeline.at(-2).$match;
    expect(filter.kind).toEqual({ $in: ["quote", "order"] }); expect(filter.handled).toBe(false);
    expect(filter.$or[0].reference.$regex).toBe("Asha\\.");
    for (const field of ["product.name", "product.modelCode", "items.name", "items.modelCode", "items.sku"]) {
      expect(filter.$or).toContainEqual({ [field]: { $regex: "Asha\\.", $options: "i" } });
    }
    expect(pipeline.at(-1).$facet.records).toContainEqual({ $skip: 20 });
    const projections = [pipeline[2], pipeline[3].$unionWith.pipeline[0], pipeline[4].$unionWith.pipeline[0]];
    for (const projection of projections) {
      expect(projection.$project.accessTokenHash).toBeUndefined();
      expect(projection.$project.assignedTo).toBeUndefined();
      expect(projection.$project.internalNotes).toBeUndefined();
      expect(projection.$project.handled).toEqual({ $ifNull: ["$handled", false] });
    }
  });

  it.each(["quote", "order", "inquiry"])("can mark and reopen a %s without changing legacy workflow or payment data", async (kind) => {
    const auth = login(); const Model = { quote: Quote, order: Order, inquiry: Inquiry }[kind];
    const update = vi.spyOn(Model, "findByIdAndUpdate").mockImplementation((_id, changes) => ({ select: () => ({ lean: async () => ({ _id, reference: "TEST", ...changes.$set }) }) }));
    const done = await request(app).patch(`/api/v1/admin/inbox/${kind}/${recordId}`).set("Authorization", auth).send({ handled: true });
    expect(done.status).toBe(200); expect(done.body.data.handled).toBe(true);
    expect(update.mock.calls[0][1].$set).toEqual({ handled: true, handledAt: expect.any(Date), handledBy: id });
    const reopen = await request(app).patch(`/api/v1/admin/inbox/${kind}/${recordId}`).set("Authorization", auth).send({ handled: false });
    expect(reopen.status).toBe(200);
    expect(update.mock.calls[1][1].$set).toEqual({ handled: false, handledAt: null, handledBy: null });
  });

  it("rejects invalid updates, record kinds, missing records and invalid filters", async () => {
    const auth = login();
    const update = vi.spyOn(Quote, "findByIdAndUpdate").mockReturnValue({ select: () => ({ lean: async () => null }) });
    for (const body of [{ handled: "false" }, { handled: true, assignedTo: id }, {}]) {
      expect((await request(app).patch(`/api/v1/admin/inbox/quote/${recordId}`).set("Authorization", auth).send(body)).status).toBe(422);
    }
    expect(update).not.toHaveBeenCalled();
    for (const path of [`constructor/${recordId}`, "quote/invalid", `quote/${recordId}`]) {
      expect((await request(app).patch(`/api/v1/admin/inbox/${path}`).set("Authorization", auth).send({ handled: true })).status).toBe(404);
    }
    expect((await request(app).get("/api/v1/admin/inbox?status=paid").set("Authorization", auth)).status).toBe(422);
  });

  it.each([
    ["post", "/quotes/507f1f77bcf86cd799439012/claim"],
    ["patch", "/quotes/507f1f77bcf86cd799439012/assignment"],
    ["patch", "/quotes/507f1f77bcf86cd799439012/status"],
    ["patch", "/inquiries/507f1f77bcf86cd799439012/assignment"],
    ["patch", "/orders/507f1f77bcf86cd799439012"],
    ["post", "/admin/team"], ["get", "/admin/team"], ["get", "/sales/dashboard"],
    ["post", "/payments/orders"], ["post", "/payments/manual/507f1f77bcf86cd799439012/confirm"],
  ])("removes old privileged workflow: %s %s", async (method, path) => {
    const auth = login();
    const response = await request(app)[method](`/api/v1${path}`).set("Authorization", auth);
    expect(response.status).toBe(404);
  });

  it("stores a customer order request without assigning sales or starting payment", async () => {
    const customer = { name: "Asha", phone: "9999999999", email: "asha@example.com" };
    vi.spyOn(Product, "find").mockReturnValue({ lean: async () => [{ _id: recordId, slug: "award", name: "Award", sku: "A-01", price: 250, minOrder: 1 }] });
    vi.spyOn(Settings, "findOne").mockReturnValue({ lean: async () => ({ salesAssignmentMode: "round_robin" }) });
    const team = vi.spyOn(User, "find");
    const create = vi.spyOn(Quote, "create").mockImplementation(async (input) => new Quote(input));
    const result = await createQuote({ customer, items: [{ kind: "catalog", productId: "award", quantity: 3 }] });
    expect(result.created).toBe(true); expect(result.quote.handled).toBe(false);
    expect(result.quote.assignedTo).toBeUndefined(); expect(team).not.toHaveBeenCalled();
    expect(create.mock.calls[0][0]).toMatchObject({ customer, total: 750, items: [{ name: "Award", quantity: 3 }] });
    expect(result.quote.paymentStatus).toBe("unpaid"); expect(result.quote.convertedOrder).toBeUndefined();
  });

  it("keeps the verified common name and model in an order request snapshot", async () => {
    const customer = { name: "Asha", phone: "9999999999", email: "asha@example.test" };
    const product = { _id: recordId, slug: "acrylic-awards-ap-9502", name: "AP-9502", category: "acrylic-awards", sku: "LA-INTERNAL", price: 0, minOrder: 1, images: [{ url: "https://example.test/ap-9502.jpg" }] };
    vi.spyOn(Product, "find").mockReturnValue({ lean: async () => [product] });
    vi.spyOn(Quote, "create").mockImplementation(async input => new Quote(input));
    const result = await createQuote({ customer, items: [{ kind: "catalog", productId: product.slug, quantity: 12 }] });
    expect(result.quote.items[0]).toMatchObject({ name: "Leadership Acrylic Award", modelCode: "AP-9502", sku: product.sku, image: product.images[0].url, quantity: 12, unitPrice: 0, lineTotal: 0 });
    expect(result.quote.items[0].product.toString()).toBe(recordId);
    expect(result.quote.validateSync()).toBeUndefined();
  });
});
