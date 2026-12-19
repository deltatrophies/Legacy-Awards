import mongoose from "mongoose";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { asyncHandler } from "../../common/middleware/asyncHandler.js";
import { authenticate, authorize } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import { sendData } from "../../common/utils/response.js";

const questionSchema = new mongoose.Schema({
  question: { type: String, required: true, unique: true },
  count: { type: Number, required: true },
  lastAsked: { type: Date, expires: "90d" },
});
const Question = mongoose.model("GuideQuestion", questionSchema);
export const questionInput = z.object({
  question: z.string().trim().min(2).max(360).transform(text => text.toLowerCase()
    .replace(/\S+@\S+|https?:\/\/\S+|\+?\p{N}(?:[\s().-]*\p{N}){6,}/gu, "[removed]")
    .replace(/\s+/g, " ").trim()).refine(text => /\p{L}/u.test(text.replaceAll("[removed]", ""))),
}).strict();

export const questionRouter = Router();
questionRouter.post("/", rateLimit({ windowMs: 60000, limit: 10 }), validate(questionInput), asyncHandler(async (req, res) => {
  await Question.updateOne({ question: req.body.question }, { $inc: { count: 1 }, $set: { lastAsked: new Date() } }, { upsert: true });
  return sendData(res, { received: true }, 201);
}));
questionRouter.get("/", authenticate, authorize("admin"), asyncHandler(async (req, res) => {
  const page = Math.max(1, Math.min(10000, parseInt(req.query.page, 10) || 1));
  const rows = await Question.find().sort({ lastAsked: -1, _id: -1 }).skip((page - 1) * 25).limit(26).lean();
  return sendData(res, { rows: rows.slice(0, 25), more: rows.length > 25 });
}));
