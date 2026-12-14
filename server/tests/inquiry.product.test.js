import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import { Product } from "../src/modules/products/product.model.js";
import { Inquiry } from "../src/modules/inquiries/inquiry.model.js";
import { inboxProjection } from "../src/modules/admin/inbox.controller.js";

const product = { _id: "507f1f77bcf86cd799439012", slug: "acrylic-awards-ap-9502", name: "AP-9502", sku: "LA-73C6620CF08C", category: "acrylic-awards", images: [{ url: "https://example.test/ap-9502.jpg" }] };
const body = { name: "Asha Singh", email: "asha@example.test", phone: "9876543210", organization: "Example School", type: "pricing", quantity: 12, message: "Please call me to discuss this." };
afterEach(() => vi.restoreAllMocks());

describe("product enquiries", () => {
  it("stores the canonical product separately even if the customer edits or removes the product from the message", async () => {
    const lookup = vi.spyOn(Product, "findOne").mockReturnValue({ select: () => ({ lean: async () => product }) });
    const save = vi.spyOn(Inquiry, "create").mockImplementation(async input => ({ ...input, status: "new", createdAt: new Date() }));
    const response = await request(app).post("/api/v1/inquiries").send({ ...body, productId: product.slug });
    expect(response.status).toBe(201);
    expect(lookup).toHaveBeenCalledWith({ slug: product.slug, isActive: true });
    expect(save.mock.calls[0][0]).toMatchObject({ message: body.message, quantity: 12, product: { productId: product._id, slug: product.slug, name: "Leadership Acrylic Award", modelCode: "AP-9502", sku: product.sku, category: product.category, image: product.images[0].url } });
    expect(save.mock.calls[0][0].productId).toBeUndefined();
    const persisted = new Inquiry(save.mock.calls[0][0]);
    expect(persisted.validateSync()).toBeUndefined();
    expect(persisted.product.toObject()).toMatchObject({ slug: product.slug, name: "Leadership Acrylic Award", modelCode: "AP-9502", image: product.images[0].url });
    expect(inboxProjection("inquiry").$project.product).toBe(1);
  });

  it("rejects unavailable or removed products without saving an ambiguous enquiry", async () => {
    vi.spyOn(Product, "findOne").mockReturnValue({ select: () => ({ lean: async () => null }) });
    const save = vi.spyOn(Inquiry, "create");
    const response = await request(app).post("/api/v1/inquiries").send({ ...body, productId: "removed-award" });
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("INQUIRY_PRODUCT_UNAVAILABLE");
    expect(save).not.toHaveBeenCalled();
  });

  it("retains ordinary general enquiries without requiring a product", async () => {
    const lookup = vi.spyOn(Product, "findOne");
    const save = vi.spyOn(Inquiry, "create").mockImplementation(async input => ({ ...input, status: "new", createdAt: new Date() }));
    const response = await request(app).post("/api/v1/inquiries").send({ ...body, type: "general" });
    expect(response.status).toBe(201);
    expect(lookup).not.toHaveBeenCalled();
    expect(save.mock.calls[0][0].product).toBeUndefined();
  });

  it("does not accept forged product snapshots or names from the browser", async () => {
    const save = vi.spyOn(Inquiry, "create");
    const response = await request(app).post("/api/v1/inquiries").send({ ...body, productId: product.slug, product: { name: "Different trophy", image: "https://example.test/wrong.jpg" } });
    expect(response.status).toBe(422);
    expect(save).not.toHaveBeenCalled();
  });
});
