import request from "supertest";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { afterEach, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import { env } from "../src/config/env.js";
import { User } from "../src/modules/auth/user.model.js";

const Question = mongoose.model("GuideQuestion");
const url = "/api/v1/guide-questions";
afterEach(() => vi.restoreAllMocks());

it("groups redacted questions and rejects extra fields", async () => {
  const save = vi.spyOn(Question, "updateOne").mockResolvedValue({});
  await request(app).post(url).send({ question: "Call 9876543210 or test@example.com" }).expect(201);
  expect(save.mock.calls[0][0]).toEqual({ question: "call [removed] or [removed]" });
  await request(app).post(url).send({ question: "test", email: "private" }).expect(422);
  expect(save).toHaveBeenCalledTimes(1);
});

it("only an admin can read the reports", async () => {
  const id = "507f1f77bcf86cd799439011";
  await request(app).get(url).expect(401);
  const find = vi.spyOn(User, "findById");
  const query = { sort: () => query, skip: () => query, limit: () => query, lean: async () => [] };
  vi.spyOn(Question, "find").mockReturnValue(query);
  for (const role of ["customer", "admin"]) {
    find.mockReturnValue({ select: () => ({ lean: async () => ({ _id: id, role, isActive: true }) }) });
    const token = jwt.sign({ role }, env.JWT_ACCESS_SECRET, { subject: id, algorithm: "HS256" });
    await request(app).get(url).set("Authorization", "Bearer " + token).expect(role === "admin" ? 200 : 403);
  }
});
