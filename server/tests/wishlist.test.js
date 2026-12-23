import { afterEach, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import request from "supertest";
import { env } from "../src/config/env.js";
import { app } from "../src/app.js";
import { User } from "../src/modules/auth/user.model.js";
import { Product } from "../src/modules/products/product.model.js";

const owner = "507f1f77bcf86cd799439011";
const url = "/api/v1/auth/me/wishlist";
const result = value => ({ select: () => ({ lean: async () => value }) });
function login(role = "customer") {
  vi.spyOn(User, "findById").mockReturnValueOnce(result({ _id: owner, role, isActive: true }));
  return "Bearer " + jwt.sign({ role }, env.JWT_ACCESS_SECRET, { subject: owner, algorithm: "HS256" });
}
afterEach(() => vi.restoreAllMocks());

it("requires a customer and rejects changes after account switching", async () => {
  await request(app).get(url).expect(401);
  await request(app).get(url).set("Authorization", login("admin")).expect(403);
  await request(app).patch(url).set("Authorization", login()).send({ owner: "507f1f77bcf86cd799439012", saved: true, ids: ["pc-117"] }).expect(403);
  await request(app).patch(url).set("Authorization", login()).send({ owner, saved: true, ids: ["bad/id"] }).expect(422);
});

it("returns only the signed-in customer's saved IDs", async () => {
  const token = login();
  User.findById.mockReturnValueOnce(result({ wishlist: ["pc-117"] }));
  const response = await request(app).get(url).set("Authorization", token).expect(200);
  expect(response.body.data).toEqual({ owner, ids: ["pc-117"] });
});

it("merges active catalogue slugs as a set and removes only requested IDs", async () => {
  const products = vi.spyOn(Product, "distinct").mockResolvedValue(["pc-117"]);
  const update = vi.spyOn(User, "findByIdAndUpdate").mockReturnValue(result({ wishlist: ["pc-117", "pc-22"] }));
  const ids = ["pc-117", "pc-117", "retired"];
  await request(app).patch(url).set("Authorization", login()).send({ owner, saved: true, ids }).expect(200);
  expect(products).toHaveBeenCalledWith("slug", { slug: { $in: ids }, isActive: true });
  expect(update).toHaveBeenCalledWith(owner, { $addToSet: { wishlist: { $each: ["pc-117"] } } }, expect.anything());
  await request(app).patch(url).set("Authorization", login()).send({ owner, saved: false, ids: ["pc-22"] }).expect(200);
  expect(update).toHaveBeenLastCalledWith(owner, { $pull: { wishlist: { $in: ["pc-22"] } } }, expect.anything());
});
